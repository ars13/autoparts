// Cloudflare Pages Function — весь API сайта.
// Привязки (Settings → Bindings): D1 база с именем переменной DB.
// Переменные окружения: ADMIN_PASSWORD (обязательно), TG_TOKEN и TG_CHAT (необязательно, уведомления в Telegram).

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, oem TEXT DEFAULT '', oem_norm TEXT DEFAULT '', search TEXT DEFAULT '', brand TEXT DEFAULT '', model TEXT DEFAULT '', year_from INTEGER, year_to INTEGER, category TEXT DEFAULT 'other', side TEXT DEFAULT '', condition TEXT DEFAULT 'new_orig', price INTEGER DEFAULT 0, old_price INTEGER DEFAULT 0, stock TEXT DEFAULT '{}', stock_total INTEGER DEFAULT 0, description TEXT DEFAULT '', images TEXT DEFAULT '[]', status TEXT DEFAULT 'active', views INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS ix_p_bm ON products(brand, model)`,
  `CREATE INDEX IF NOT EXISTS ix_p_cat ON products(category)`,
  `CREATE INDEX IF NOT EXISTS ix_p_oem ON products(oem_norm)`,
  `CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT, data BLOB, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT, city TEXT, vin TEXT, comment TEXT, items TEXT, total INTEGER, status TEXT DEFAULT 'new', note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT, vin TEXT, brand TEXT, model TEXT, text TEXT, status TEXT DEFAULT 'new', note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
];
let ready = false;
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }

const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...h } });
const err = (m, s = 400) => json({ error: m }, s);
const normOem = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const CAT_RU = { bumper: "бампер", headlight: "фара", taillight: "фонарь", hood: "капот", fender: "крыло", door: "дверь", mirror: "зеркало", grille: "решетка решётка", glass: "стекло", fog: "противотуманка птф", reinforcement: "усилитель", cooling: "радиатор", interior: "салон", suspension: "подвеска", other: "" };
const CITIES = ["Шымкент", "Алматы", "Астана", "Караганда", "Павлодар"];

function rowOut(r) {
  if (!r) return r;
  const o = { ...r };
  try { o.stock = JSON.parse(r.stock || "{}"); } catch { o.stock = {}; }
  try { o.images = JSON.parse(r.images || "[]"); } catch { o.images = []; }
  delete o.oem_norm; delete o.search;
  return o;
}
function prodIn(b) {
  const stock = {}; for (const [k, v] of Object.entries(b.stock || {})) if (+v > 0) stock[k] = +v;
  const title = String(b.title || "").trim().slice(0, 300);
  return {
    search: [title, b.oem, normOem(b.oem), b.brand, b.model, CAT_RU[b.category] || ""].join(" ").toLowerCase().replace(/ё/g, "е"),
    title, oem: String(b.oem || "").trim(), oem_norm: normOem(b.oem),
    brand: b.brand || "", model: b.model || "", year_from: +b.year_from || null, year_to: +b.year_to || null,
    category: b.category || "other", side: b.side || "", condition: b.condition || "new_orig",
    price: Math.round(+b.price || 0), old_price: Math.round(+b.old_price || 0),
    stock: JSON.stringify(stock), stock_total: Object.values(stock).reduce((a, c) => a + c, 0),
    description: String(b.description || ""), images: JSON.stringify(Array.isArray(b.images) ? b.images : []), status: b.status === "hidden" ? "hidden" : "active",
  };
}
const COLS = ["title", "oem", "oem_norm", "search", "brand", "model", "year_from", "year_to", "category", "side", "condition", "price", "old_price", "stock", "stock_total", "description", "images", "status"];
const insertStmt = (db, p) => db.prepare(`INSERT INTO products (${COLS.join(",")}) VALUES (${COLS.map(() => "?").join(",")})`).bind(...COLS.map(c => p[c]));

// ---------- поиск товаров ----------
function where(q, admin) {
  const w = [], a = [];
  if (!admin) w.push("status='active'");
  else if (q.get("status")) { w.push("status=?"); a.push(q.get("status")); }
  const s = (q.get("q") || "").trim();
  if (s) {
    for (const word of s.toLowerCase().replace(/ё/g, "е").split(/\s+/).filter(Boolean).slice(0, 6)) {
      const n = normOem(word);
      w.push(n.length >= 4 ? "(search LIKE ? OR oem_norm LIKE ?)" : "search LIKE ?");
      a.push(`%${word}%`); if (n.length >= 4) a.push(`%${n}%`);
    }
  }
  for (const k of ["brand", "model"]) if (q.get(k)) { w.push(`${k}=?`); a.push(q.get(k)); }
  if (q.get("year")) { w.push("(year_from IS NULL OR year_from<=?) AND (year_to IS NULL OR year_to>=?)"); a.push(+q.get("year"), +q.get("year")); }
  for (const [k, col] of [["cat", "category"], ["cond", "condition"]]) if (q.get(k)) { const v = q.get(k).split(",").slice(0, 20); w.push(`${col} IN (${v.map(() => "?").join(",")})`); a.push(...v); }
  if (q.get("city") && CITIES.includes(q.get("city"))) { w.push(`CAST(json_extract(stock, '$."${q.get("city")}"') AS INTEGER) > 0`); }
  if (q.get("instock")) w.push("stock_total>0");
  if (q.get("min")) { w.push("price>=?"); a.push(+q.get("min")); }
  if (q.get("max")) { w.push("price<=?"); a.push(+q.get("max")); }
  return { sql: w.length ? "WHERE " + w.join(" AND ") : "", args: a };
}
async function listProducts(db, q, admin) {
  const per = Math.min(+q.get("per") || 24, 200), page = Math.max(+q.get("page") || 1, 1);
  const { sql, args } = where(q, admin);
  const order = { cheap: "price ASC", exp: "price DESC", old: "id ASC" }[q.get("sort")] || "id DESC";
  const [items, cnt, fc, fd] = await db.batch([
    db.prepare(`SELECT * FROM products ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...args, per, (page - 1) * per),
    db.prepare(`SELECT COUNT(*) n FROM products ${sql}`).bind(...args),
    db.prepare(`SELECT category k, COUNT(*) n FROM products ${sql} GROUP BY category`).bind(...args),
    db.prepare(`SELECT condition k, COUNT(*) n FROM products ${sql} GROUP BY condition`).bind(...args),
  ]);
  const toMap = r => Object.fromEntries(r.results.map(x => [x.k, x.n]));
  return { items: items.results.map(rowOut), total: cnt.results[0].n, page, per, facets: { cat: toMap(fc), cond: toMap(fd) } };
}

// ---------- авторизация ----------
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function makeToken(env) { const exp = Date.now() + 1000 * 60 * 60 * 24 * 14; return exp + "." + await hmac(env.ADMIN_PASSWORD, "adm." + exp); }
async function checkToken(env, req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const [exp, sig] = t.split(".");
  if (!exp || !sig || +exp < Date.now()) return false;
  return sig === await hmac(env.ADMIN_PASSWORD, "adm." + exp);
}

async function tg(env, text) {
  if (!env.TG_TOKEN || !env.TG_CHAT) return;
  try { await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: env.TG_CHAT, text, disable_web_page_preview: true }) }); } catch { }
}
const money = n => (Number(n) || 0).toLocaleString("ru-RU") + " ₸";
const clean = (s, n = 500) => String(s ?? "").trim().slice(0, n);

// ---------- маршрутизатор ----------
export async function onRequest({ request, env, params, waitUntil }) {
  const url = new URL(request.url), M = request.method;
  const path = "/" + [].concat(params.path || []).join("/");
  const db = env.DB;
  if (!db) return json({ error: "База D1 не подключена (binding DB). Сайт работает в демо-режиме.", demo: true }, 503);
  await init(db);

  try {
    // ---- публичное ----
    if (path === "/meta" && M === "GET") {
      const s = await db.prepare("SELECT key, value FROM settings").all();
      return json({ settings: Object.fromEntries(s.results.map(r => [r.key, r.value])) }, 200, { "cache-control": "public, max-age=60" });
    }
    if (path === "/products" && M === "GET") {
      const d = await listProducts(db, url.searchParams, false);
      if (!d.total && !url.searchParams.toString().replace(/sort=\w+&?/, "")) {
        const any = await db.prepare("SELECT COUNT(*) n FROM products").first();
        if (!any.n) return json({ error: "Каталог пуст", demo: true }, 503); // пустая база — витрина покажет демо
      }
      return json(d);
    }
    let m;
    if ((m = path.match(/^\/products\/(\d+)$/)) && M === "GET") {
      const r = await db.prepare("SELECT * FROM products WHERE id=? AND status='active'").bind(+m[1]).first();
      if (!r) return err("Не найдено", 404);
      waitUntil(db.prepare("UPDATE products SET views=views+1 WHERE id=?").bind(+m[1]).run());
      return json(rowOut(r));
    }
    if ((m = path.match(/^\/img\/([\w-]+)$/)) && M === "GET") {
      const r = await db.prepare("SELECT mime, data FROM images WHERE id=?").bind(m[1]).first();
      if (!r) return new Response("not found", { status: 404 });
      return new Response(new Uint8Array(r.data), { headers: { "content-type": r.mime || "image/webp", "cache-control": "public, max-age=31536000, immutable" } });
    }
    if (path === "/orders" && M === "POST") {
      const b = await request.json();
      if (!clean(b.phone) || !Array.isArray(b.items) || !b.items.length) return err("Укажите телефон и товары");
      const items = b.items.slice(0, 50).map(i => ({ id: +i.id, qty: Math.max(1, +i.qty || 1) }));
      const rows = (await db.prepare(`SELECT id, title, oem, price FROM products WHERE id IN (${items.map(() => "?").join(",")})`).bind(...items.map(i => i.id)).all()).results;
      const full = items.map(i => { const p = rows.find(r => r.id === i.id); return p ? { ...p, qty: i.qty } : null; }).filter(Boolean);
      const total = full.reduce((a, i) => a + i.price * i.qty, 0);
      const r = await db.prepare("INSERT INTO orders (name, phone, city, vin, comment, items, total) VALUES (?,?,?,?,?,?,?) RETURNING id")
        .bind(clean(b.name, 100), clean(b.phone, 40), clean(b.city, 60), clean(b.vin, 17).toUpperCase(), clean(b.comment, 1000), JSON.stringify(full), total).first();
      waitUntil(tg(env, `🛒 Новый заказ №${r.id}\n${full.map(i => `• ${i.title} (${i.oem}) × ${i.qty} — ${money(i.price * i.qty)}`).join("\n")}\nИтого: ${money(total)}\n👤 ${clean(b.name, 100)} ${clean(b.phone, 40)}\n📍 ${clean(b.city, 60)}${b.vin ? "\nVIN: " + clean(b.vin, 17) : ""}${b.comment ? "\n💬 " + clean(b.comment, 1000) : ""}`));
      return json({ ok: true, id: r.id });
    }
    if (path === "/requests" && M === "POST") {
      const b = await request.json();
      if (!clean(b.phone)) return err("Укажите телефон");
      const r = await db.prepare("INSERT INTO requests (name, phone, vin, brand, model, text) VALUES (?,?,?,?,?,?) RETURNING id")
        .bind(clean(b.name, 100), clean(b.phone, 40), clean(b.vin, 17).toUpperCase(), clean(b.brand, 30), clean(b.model, 40), clean(b.text, 2000)).first();
      waitUntil(tg(env, `🔎 Запрос по VIN №${r.id}\nVIN: ${clean(b.vin, 17) || "—"} ${clean(b.brand, 30)} ${clean(b.model, 40)}\nНужно: ${clean(b.text, 2000)}\n👤 ${clean(b.name, 100)} ${clean(b.phone, 40)}`));
      return json({ ok: true, id: r.id });
    }

    // ---- админка ----
    if (path.startsWith("/admin")) {
      if (!env.ADMIN_PASSWORD) return err("Задайте переменную ADMIN_PASSWORD в настройках Cloudflare Pages", 500);
      if (path === "/admin/login" && M === "POST") {
        const b = await request.json();
        await new Promise(r => setTimeout(r, 400));
        if (b.password !== env.ADMIN_PASSWORD) return err("Неверный пароль", 401);
        return json({ token: await makeToken(env) });
      }
      if (!(await checkToken(env, request))) return err("Нужно войти", 401);
      return await admin(path, M, request, url, db);
    }
    return err("Не найдено", 404);
  } catch (e) {
    return err("Ошибка сервера: " + e.message, 500);
  }
}

async function admin(path, M, request, url, db) {
  let m;
  if (path === "/admin/stats") {
    const [p, o, r, s, top] = await db.batch([
      db.prepare("SELECT COUNT(*) n, SUM(status='active') active, SUM(stock_total>0) instock, SUM(price*stock_total) value FROM products"),
      db.prepare("SELECT COUNT(*) n, SUM(status='new') fresh, SUM(CASE WHEN status='done' THEN total ELSE 0 END) sold FROM orders"),
      db.prepare("SELECT COUNT(*) n, SUM(status='new') fresh FROM requests"),
      db.prepare("SELECT brand, COUNT(*) n FROM products GROUP BY brand"),
      db.prepare("SELECT id, title, views FROM products ORDER BY views DESC LIMIT 5"),
    ]);
    return json({ products: p.results[0], orders: o.results[0], requests: r.results[0], brands: s.results, top: top.results });
  }
  if (path === "/admin/products" && M === "GET") return json(await listProducts(db, url.searchParams, true));
  if (path === "/admin/products" && M === "POST") {
    const p = prodIn(await request.json());
    if (!p.title) return err("Укажите название");
    const r = await db.prepare(`INSERT INTO products (${COLS.join(",")}) VALUES (${COLS.map(() => "?").join(",")}) RETURNING id`).bind(...COLS.map(c => p[c])).first();
    return json({ ok: true, id: r.id });
  }
  if ((m = path.match(/^\/admin\/products\/(\d+)$/))) {
    const id = +m[1];
    if (M === "GET") return json(rowOut(await db.prepare("SELECT * FROM products WHERE id=?").bind(id).first()));
    if (M === "PUT") {
      const p = prodIn(await request.json());
      await db.prepare(`UPDATE products SET ${COLS.map(c => c + "=?").join(",")}, updated_at=datetime('now') WHERE id=?`).bind(...COLS.map(c => p[c]), id).run();
      return json({ ok: true });
    }
    if (M === "DELETE") {
      const r = await db.prepare("SELECT images FROM products WHERE id=?").bind(id).first();
      const imgs = JSON.parse(r?.images || "[]").filter(x => !/^(https?:|\/)/.test(x));
      await db.batch([db.prepare("DELETE FROM products WHERE id=?").bind(id), ...imgs.map(i => db.prepare("DELETE FROM images WHERE id=?").bind(i))]);
      return json({ ok: true });
    }
  }
  if (path === "/admin/products/bulk" && M === "POST") {
    const { ids = [], action, value } = await request.json();
    if (!ids.length) return err("Не выбраны товары");
    const ph = ids.map(() => "?").join(",");
    if (action === "delete") await db.prepare(`DELETE FROM products WHERE id IN (${ph})`).bind(...ids).run();
    else if (action === "status") await db.prepare(`UPDATE products SET status=? WHERE id IN (${ph})`).bind(value === "hidden" ? "hidden" : "active", ...ids).run();
    else if (action === "price_pct") await db.prepare(`UPDATE products SET price=CAST(ROUND(price*(1+?/100.0)/100)*100 AS INTEGER) WHERE id IN (${ph})`).bind(+value || 0, ...ids).run();
    else return err("Неизвестное действие");
    return json({ ok: true });
  }
  if (path === "/admin/import" && M === "POST") {
    const { rows = [], mode } = await request.json();
    if (mode === "replace") await db.prepare("DELETE FROM products").run();
    let added = 0, updated = 0;
    for (let i = 0; i < rows.length; i += 50) {
      const chunk = rows.slice(i, i + 50).map(prodIn).filter(p => p.title);
      if (mode === "upsert") {
        const norms = chunk.map(p => p.oem_norm).filter(Boolean);
        const ex = norms.length ? (await db.prepare(`SELECT id, oem_norm, brand, model, condition FROM products WHERE oem_norm IN (${norms.map(() => "?").join(",")})`).bind(...norms).all()).results : [];
        const stmts = chunk.map(p => {
          const hit = p.oem_norm && ex.find(e => e.oem_norm === p.oem_norm && e.condition === p.condition && e.model === p.model);
          if (hit) { updated++; return db.prepare("UPDATE products SET price=?, old_price=?, stock=?, stock_total=?, title=?, search=?, updated_at=datetime('now') WHERE id=?").bind(p.price, p.old_price, p.stock, p.stock_total, p.title, p.search, hit.id); }
          added++; return insertStmt(db, p);
        });
        if (stmts.length) await db.batch(stmts);
      } else { if (chunk.length) await db.batch(chunk.map(p => insertStmt(db, p))); added += chunk.length; }
    }
    return json({ ok: true, added, updated });
  }
  if (path === "/admin/images" && M === "POST") {
    const { data, mime } = await request.json();
    const bin = Uint8Array.from(atob(String(data).replace(/^data:[^,]+,/, "")), c => c.charCodeAt(0));
    if (bin.length > 1.5 * 1024 * 1024) return err("Файл слишком большой (макс. 1.5 МБ после сжатия)");
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    await db.prepare("INSERT INTO images (id, mime, data) VALUES (?,?,?)").bind(id, mime || "image/webp", bin).run();
    return json({ ok: true, id });
  }
  if ((m = path.match(/^\/admin\/images\/([\w-]+)$/)) && M === "DELETE") { await db.prepare("DELETE FROM images WHERE id=?").bind(m[1]).run(); return json({ ok: true }); }

  for (const t of ["orders", "requests"]) {
    if (path === `/admin/${t}` && M === "GET") {
      const st = url.searchParams.get("status"), page = Math.max(+url.searchParams.get("page") || 1, 1);
      const w = st ? "WHERE status=?" : "", a = st ? [st] : [];
      const [rows, cnt] = await db.batch([db.prepare(`SELECT * FROM ${t} ${w} ORDER BY id DESC LIMIT 50 OFFSET ?`).bind(...a, (page - 1) * 50), db.prepare(`SELECT COUNT(*) n FROM ${t} ${w}`).bind(...a)]);
      return json({ items: rows.results.map(r => (r.items ? { ...r, items: JSON.parse(r.items) } : r)), total: cnt.results[0].n });
    }
    if ((m = path.match(new RegExp(`^/admin/${t}/(\\d+)$`)))) {
      if (M === "PUT") { const b = await request.json(); await db.prepare(`UPDATE ${t} SET status=?, note=? WHERE id=?`).bind(clean(b.status, 20), clean(b.note, 2000), +m[1]).run(); return json({ ok: true }); }
      if (M === "DELETE") { await db.prepare(`DELETE FROM ${t} WHERE id=?`).bind(+m[1]).run(); return json({ ok: true }); }
    }
  }
  if (path === "/admin/settings") {
    if (M === "GET") { const s = await db.prepare("SELECT key, value FROM settings").all(); return json(Object.fromEntries(s.results.map(r => [r.key, r.value]))); }
    if (M === "PUT") {
      const b = await request.json();
      await db.batch(Object.entries(b).slice(0, 50).map(([k, v]) => db.prepare("INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(clean(k, 50), String(v ?? "").slice(0, 5000))));
      return json({ ok: true });
    }
  }
  if (path === "/admin/export" && M === "GET") {
    const r = await db.prepare("SELECT * FROM products ORDER BY id").all();
    return json(r.results.map(rowOut));
  }
  return err("Не найдено", 404);
}
