// AUTO PARTS STORE — API (Cloudflare Pages Functions + D1)
// Привязки: D1 → переменная DB. Секрет ADMIN_PASSWORD — пароль владельца (логин «owner»).
// Необязательно: TG_TOKEN и TG_CHAT — уведомления о заказах и заявках в Telegram.

import { SEED, CATALOG_V } from "../../lib/seed.js";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS brands (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, slug TEXT UNIQUE, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS models (id INTEGER PRIMARY KEY AUTOINCREMENT, brand_id INTEGER NOT NULL, name TEXT NOT NULL, slug TEXT, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS generations (id INTEGER PRIMARY KEY AUTOINCREMENT, model_id INTEGER NOT NULL, name TEXT NOT NULL, year_from INTEGER, year_to INTEGER, body TEXT DEFAULT '', sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER, name TEXT NOT NULL, slug TEXT UNIQUE, icon TEXT DEFAULT '', sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS locations (id INTEGER PRIMARY KEY AUTOINCREMENT, city TEXT NOT NULL, kind TEXT DEFAULT 'partner', name TEXT DEFAULT '', address TEXT DEFAULT '', phone TEXT DEFAULT '', hours TEXT DEFAULT '', note TEXT DEFAULT '', sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS parts (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, oem TEXT DEFAULT '', oem_norm TEXT DEFAULT '', search TEXT DEFAULT '', brand_id INTEGER, model_id INTEGER, generation_id INTEGER, year_from INTEGER, year_to INTEGER, category_id INTEGER, condition TEXT DEFAULT 'new', price INTEGER DEFAULT 0, availability TEXT DEFAULT 'on_request', stock TEXT DEFAULT '{}', qty_total INTEGER DEFAULT 0, compat_verified INTEGER DEFAULT 0, compat_note TEXT DEFAULT '', description TEXT DEFAULT '', images TEXT DEFAULT '[]', status TEXT DEFAULT 'active', views INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS ix_parts_model ON parts(model_id, generation_id)`,
  `CREATE INDEX IF NOT EXISTS ix_parts_cat ON parts(category_id)`,
  `CREATE INDEX IF NOT EXISTS ix_parts_oem ON parts(oem_norm)`,
  `CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT, data BLOB, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, phone TEXT, city TEXT, country TEXT, comment TEXT, items TEXT, total INTEGER, status TEXT DEFAULT 'new', note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS leads (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, name TEXT, phone TEXT, vin TEXT, car TEXT, items TEXT, text TEXT, page TEXT, status TEXT DEFAULT 'new', note TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, login TEXT UNIQUE, name TEXT, role TEXT, salt TEXT, hash TEXT, active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS hits (ip TEXT, ts INTEGER)`,
];
let ready = false;
const SCHEMA_V = "13";
async function init(db) {
  if (ready) return;
  // Быстрый путь: схема актуальна — один запрос (лимит запросов к D1 на бесплатном тарифе)
  try { const v = await db.prepare("SELECT value FROM settings WHERE key='schema_v'").first(); if (v?.value === SCHEMA_V) { ready = true; return; } } catch { }
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  const b = await db.prepare("SELECT COUNT(*) n FROM brands").first();
  if (!b.n) await seed(db);
  else await splitModels(db);
  await addColumns(db);
  await addConsumables(db);
  await regroupCats(db);
  await dataFixes(db);
  await syncCatalog(db);
  await linkByCode(db);
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('schema_v', ?)").bind(SCHEMA_V).run();
  ready = true;
}
// Группы как в каталоге Hyundai/Kia (elcats): Отделка кузова, Двигатель, Кузов, Трансмиссия, Шасси, Электрика.
// Подкатегории и товары сохраняются — меняются только верхние группы. Один раз (флаг mig_cat_groups).
async function regroupCats(db) {
  if ((await db.prepare("SELECT value FROM settings WHERE key='mig_cat_groups'").first())) return;
  const top = "parent_id IS NULL";
  await db.batch([
    db.prepare(`UPDATE categories SET slug='otdelka', name='Внутренняя и внешняя отделка кузова', icon='seat', sort=0, active=1 WHERE ${top} AND slug='kuzov'`),
    db.prepare(`UPDATE categories SET slug='kuzov', name='Кузов', icon='body', sort=2, active=1 WHERE ${top} AND slug='krupnye'`),
    db.prepare(`UPDATE categories SET name='Двигатель', icon='engine', sort=1, active=1 WHERE ${top} AND slug='dvigatel'`),
    db.prepare(`UPDATE categories SET slug='transmissiya', name='Трансмиссия', icon='gear', sort=3, active=1 WHERE ${top} AND slug='hodovaya'`),
    db.prepare(`UPDATE categories SET slug='shassi', name='Шасси', icon='wheel', sort=4, active=1 WHERE ${top} AND slug='salon'`),
    db.prepare(`UPDATE categories SET name='Электрика', icon='chip', sort=5, active=1 WHERE ${top} AND slug='elektrika'`),
  ]);
  const G = { otdelka: ["moldingi", "reshetki", "zerkala", "dekor", "nakladki", "plastik", "klipsy", "zaglushki", "krepleniya", "obshivki", "torpedo", "sidenya", "konsoli", "paneli", "salon-drugoe", "prochee"], dvigatel: ["dvigateli", "dvigateli-v-sbore", "gbc", "bloki", "navesnoe", "radiatory", "kondensory", "interkulery", "teploobmenniki", "ventilyatory", "patrubki", "filtry", "masla", "svechi", "remni", "salniki"], kuzov: ["dveri", "bampery", "krylya", "kapoty", "kryshki-bagazhnika", "kryshi", "chetverti", "lonzherony", "usiliteli-kuzova", "usiliteli-bamperov", "televizory", "kronshteyny-kuzova", "kronshteyny", "stekla", "krupnye-drugoe"], transmissiya: ["korobki", "kpp", "razdatki", "differencialy", "privody"], shassi: ["amortizatory", "rychagi", "stupicy", "kulaki", "rulevoe", "tormoza", "podshipniki", "podramniki", "hodovaya-drugoe", "rul"], elektrika: ["bloki-upravleniya", "provodka", "datchiki", "kamery", "parktroniki", "elektronika-drugoe", "fary", "fonari", "moduli-far", "schetki"] };
  await db.batch(Object.entries(G).map(([g, subs]) => db.prepare(`UPDATE categories SET parent_id=(SELECT id FROM categories WHERE ${top} AND slug=?) WHERE parent_id IS NOT NULL AND slug IN (${subs.map(() => "?").join(",")})`).bind(g, ...subs)));
  await db.batch(Object.values(G).map(subs => db.prepare(`UPDATE categories SET sort=CASE slug ${subs.map((x, i) => `WHEN '${x}' THEN ${i}`).join(" ")} END WHERE parent_id IS NOT NULL AND slug IN (${subs.map(x => `'${x}'`).join(",")})`)));
  // старые группы без подкатегорий скрываем; товары, привязанные прямо к ним, переносим в «Отделку»
  await db.prepare(`UPDATE parts SET category_id=(SELECT id FROM categories WHERE ${top} AND slug='otdelka') WHERE category_id IN (SELECT id FROM categories WHERE ${top} AND slug IN ('melkie','to'))`).run();
  await db.prepare(`UPDATE categories SET active=0, sort=90 WHERE ${top} AND slug IN ('melkie','to')`).run();
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_cat_groups','1')").run();
}
// Мелкие правки данных: иконки групп, адрес склада в Шымкенте (один раз)
async function dataFixes(db) {
  if ((await db.prepare("SELECT value FROM settings WHERE key='mig_fix1'").first())) return;
  await db.batch([
    db.prepare("UPDATE categories SET icon='door' WHERE parent_id IS NULL AND slug='otdelka'"),
    db.prepare("UPDATE categories SET icon='bolt' WHERE parent_id IS NULL AND slug='elektrika'"),
    db.prepare("UPDATE locations SET address='Баканас, 26' WHERE kind='warehouse' AND city='Шымкент' AND (address IS NULL OR address='')"),
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_fix1','1')"),
  ]);
}
// Группа «ТО и расходники» — для реальных остатков (фильтры, колодки, щётки и т.д.)
async function addConsumables(db) {
  if (await db.prepare("SELECT id FROM categories WHERE slug='to'").first()) return;
  const n = (await db.prepare("SELECT COUNT(*) n FROM categories WHERE parent_id IS NULL").first()).n;
  const g = await db.prepare("INSERT INTO categories (parent_id, name, slug, icon, sort) VALUES (NULL,'ТО и расходники','to','engine',?) RETURNING id").bind(n).first();
  const items = [["Фильтры", "filtry"], ["Тормозная система", "tormoza"], ["Щётки стеклоочистителя", "schetki"], ["Масла и жидкости", "masla"], ["Свечи и катушки зажигания", "svechi"], ["Ремни, ролики, натяжители", "remni"], ["Сальники, прокладки, уплотнители", "salniki"], ["Подшипники", "podshipniki"], ["Рулевое управление", "rulevoe"]];
  await db.batch(items.filter(([, s]) => s).map(([name, slug], i) => db.prepare("INSERT OR IGNORE INTO categories (parent_id, name, slug, sort) VALUES (?,?,?,?)").bind(g.id, name, slug, i)));
}
async function seed(db) {
  const st = [];
  for (const [bi, br] of SEED.brands.entries()) {
    const r = await db.prepare("INSERT INTO brands (name, slug, sort) VALUES (?,?,?) RETURNING id").bind(br.name, slugify(br.name), bi).first();
    for (const [mi, m] of br.models.entries()) {
      const mr = await db.prepare("INSERT INTO models (brand_id, name, slug, sort) VALUES (?,?,?,?) RETURNING id").bind(r.id, m.name, slugify(m.name), mi).first();
      m.gens.forEach(([name, y1, y2, body], gi) => st.push(db.prepare("INSERT INTO generations (model_id, name, year_from, year_to, body, sort) VALUES (?,?,?,?,?,?)").bind(mr.id, name, y1, y2 || null, body || "", gi)));
    }
  }
  for (const [gi, g] of SEED.categories.entries()) {
    const r = await db.prepare("INSERT INTO categories (parent_id, name, slug, icon, sort) VALUES (NULL,?,?,?,?) RETURNING id").bind(g.name, g.slug, g.icon, gi).first();
    g.items.forEach(([name, slug], i) => st.push(db.prepare("INSERT INTO categories (parent_id, name, slug, sort) VALUES (?,?,?,?)").bind(r.id, name, slug, i)));
  }
  SEED.locations.forEach(([city, kind], i) => st.push(db.prepare("INSERT INTO locations (city, kind, sort) VALUES (?,?,?)").bind(city, kind, i)));
  await db.batch(st);
}

// Разделение объединённых моделей («K5 / Optima» → K5 и Optima и т.д.). Выполняется один раз, товары переносятся по поколению.
const SPLITS = [
  { old: "K5 / Optima", keep: "K5", keepGens: ["DL3"], add: "Optima", addGens: [["JF", "JF", 2015, 2020]] },
  { old: "K3 / Cerato", keep: "Cerato", keepGens: ["YD", "BD"], add: "K3", addGens: [["YD", null, 2015, 2018], ["BD", null, 2018, null]] },
  { old: "K7 / K8", keep: "K8", keepGens: ["GL3 (K8)"], add: "K7", addGens: [["YG", "YG (K7)", 2016, 2021]] },
];
async function splitModels(db) {
  const done = await db.prepare("SELECT value FROM settings WHERE key='mig_split_models'").first();
  if (done) return;
  for (const s of SPLITS) {
    const m = await db.prepare("SELECT * FROM models WHERE name=?").bind(s.old).first();
    if (!m) continue;
    await db.prepare("UPDATE models SET name=?, slug=? WHERE id=?").bind(s.keep, slugify(s.keep), m.id).run();
    await db.prepare("UPDATE generations SET name=REPLACE(REPLACE(name,' (K8)',''),' (K7)','') WHERE model_id=?").bind(m.id).run();
    const nm = await db.prepare("INSERT INTO models (brand_id, name, slug, sort, active) VALUES (?,?,?,?,1) RETURNING id").bind(m.brand_id, s.add, slugify(s.add), m.sort).first();
    for (const [name, moveFrom, y1, y2] of s.addGens) {
      const old = moveFrom && await db.prepare("SELECT id FROM generations WHERE model_id=? AND name=?").bind(m.id, moveFrom.replace(/ \(K[78]\)$/, "")).first();
      if (old) { // поколение и его товары переходят в новую модель
        await db.prepare("UPDATE generations SET model_id=?, name=?, year_to=COALESCE(?, year_to) WHERE id=?").bind(nm.id, name, y2, old.id).run();
        await db.prepare("UPDATE parts SET model_id=? WHERE generation_id=?").bind(nm.id, old.id).run();
      } else await db.prepare("INSERT INTO generations (model_id, name, year_from, year_to) VALUES (?,?,?,?)").bind(nm.id, name, y1, y2).run();
    }
  }
  const kia = await db.prepare("SELECT id FROM brands WHERE slug='kia'").first();
  if (kia) { const order = ["K5", "Optima", "K3", "Cerato", "K7", "K8", "Sportage", "Sorento", "Seltos", "Carnival", "Mohave"]; await db.batch(order.map((n, i) => db.prepare("UPDATE models SET sort=? WHERE brand_id=? AND name=?").bind(i, kia.id, n))); }
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_split_models','1')").run();
}

// Полный справочник моделей и поколений из SEED: добавляет недостающее, обновляет годы, сортирует (модели — по алфавиту,
// поколения — по году, рестайлинг сразу после своего поколения). Несколько запросов, без цикла по строкам (лимиты D1).
async function syncCatalog(db) {
  if ((await db.prepare("SELECT value FROM settings WHERE key='mig_catalog'").first())?.value === CATALOG_V) return;
  const q = v => v == null ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
  const brands = (await db.prepare("SELECT id, name FROM brands").all()).results;
  const mrows = [], grows = [];
  for (const b of SEED.brands) {
    const br = brands.find(x => x.name === b.name); if (!br) continue;
    for (const m of b.models) { mrows.push(`(${br.id},${q(m.name)},${q(slugify(m.name))})`); for (const [g, y1, y2] of m.gens) grows.push(`(${br.id},${q(m.name)},${q(g)},${q(y1)},${q(y2 ?? null)})`); }
  }
  if (mrows.length) await db.prepare(`WITH v(b,n,s) AS (VALUES ${mrows.join(",")}) INSERT INTO models (brand_id, name, slug, sort, active) SELECT v.b, v.n, v.s, 0, 1 FROM v WHERE NOT EXISTS (SELECT 1 FROM models m WHERE m.brand_id=v.b AND m.name=v.n)`).run();
  if (grows.length) {
    const V = `WITH v(b,m,g,y1,y2) AS (VALUES ${grows.join(",")})`;
    await db.prepare(`${V} INSERT INTO generations (model_id, name, year_from, year_to, active) SELECT mo.id, v.g, v.y1, v.y2, 1 FROM v JOIN models mo ON mo.brand_id=v.b AND mo.name=v.m WHERE NOT EXISTS (SELECT 1 FROM generations x WHERE x.model_id=mo.id AND x.name=v.g)`).run();
    await db.prepare(`${V} UPDATE generations SET year_from=u.y1, year_to=u.y2 FROM (SELECT mo.id mid, v.g, v.y1, v.y2 FROM v JOIN models mo ON mo.brand_id=v.b AND mo.name=v.m) u WHERE generations.model_id=u.mid AND generations.name=u.g`).run();
  }
  await db.prepare("UPDATE models SET sort=0").run();
  await db.prepare("UPDATE generations SET sort=COALESCE(year_from,0)*10 + (CASE WHEN name LIKE '%рестайлинг%' THEN 5 ELSE 0 END)").run();
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_catalog', ?)").bind(CATALOG_V).run();
}

// Код автомобиля в оригинальном номере Hyundai/Kia (6-й и 7-й символы): 86511-N9000 → N9 = Tucson NX4.
// Только проверенные коды; неизвестные не угадываем.
const OEM_CODES = { N9: ["Tucson", "NX4"], N7: ["Tucson", "NX4"], D3: ["Tucson", "TL"], D7: ["Tucson", "TL"], L1: ["Sonata", "DN8"], C1: ["Sonata", "LF"], AA: ["Elantra", "CN7"], F2: ["Elantra", "AD"], S1: ["Santa Fe", "TM"], "2W": ["Santa Fe", "DM"], P6: ["Santa Fe", "MX5"], S8: ["Palisade", "LX2"], P9: ["Palisade", "LX3"], G8: ["Grandeur", "IG"], J9: ["Kona", "OS"], BE: ["Kona", "SX2"], CG: ["Staria", "US4"], F1: ["Sportage", "QL"], P1: ["Sportage", "NQ5"], P2: ["Sorento", "MQ4"], C5: ["Sorento", "UM"], Q5: ["Seltos", "SP2"], L2: ["K5", "DL3"], L3: ["K5", "DL3"], D4: ["Optima", "JF"], R0: ["Carnival", "KA4"], A9: ["Carnival", "YP"], F6: ["K7", "YG"], "2J": ["Mohave", "HM"], Q0: ["Bayon", "BC3"], GI: ["Ioniq 5", "NE"], O3: ["Custin", "KU"], MA: ["Mufasa", "NU2"], A0: ["Creta", "GS"], BV: ["Creta", "SU2"], H5: ["Accent", "HC"], G4: ["i30", "PD"], "J5": ["Stinger", "CK"], "CV": ["EV6", "CV"], "K5": ["Santa Cruz", "NX4A"], "4H": ["Grand Starex", "TQ"] };
const CODES_V = "5";
// Привязка товаров без модели (или без поколения) к модели/поколению по коду в артикуле. Один раз на версию списка кодов.
async function linkByCode(db) {
  if ((await db.prepare("SELECT value FROM settings WHERE key='mig_oem_codes'").first())?.value === CODES_V) return;
  const gens = (await db.prepare("SELECT g.id gid, g.name gname, m.id mid, m.name mname, m.brand_id bid FROM generations g JOIN models m ON m.id=g.model_id").all()).results;
  const st = [];
  for (const [code, [mn, gn]] of Object.entries(OEM_CODES)) {
    const g = gens.find(x => x.mname === mn && x.gname === gn); if (!g) continue;
    st.push(db.prepare("UPDATE parts SET brand_id=?, model_id=?, generation_id=? WHERE length(oem_norm)>=10 AND substr(oem_norm,1,5) GLOB '[0-9][0-9][0-9][0-9][0-9]' AND upper(substr(oem_norm,6,2))=? AND (model_id IS NULL OR (model_id=? AND generation_id IS NULL))").bind(g.bid, g.mid, g.gid, code, g.mid));
  }
  if (st.length) await db.batch(st);
  await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_oem_codes', ?)").bind(CODES_V).run();
}

// Новые поля товара для площадок (Авито, Дром)
const EXTRA = { cost: "INTEGER DEFAULT 0", price_loc: "INTEGER", sup_qty: "INTEGER DEFAULT 0", sup_tag: "TEXT DEFAULT ''", price_src: "TEXT DEFAULT ''", src: "TEXT DEFAULT ''", import_tag: "TEXT DEFAULT ''", export_avito: "INTEGER DEFAULT 1", export_drom: "INTEGER DEFAULT 1", cross_oem: "TEXT DEFAULT ''", lr: "TEXT DEFAULT ''", fr: "TEXT DEFAULT ''", ud: "TEXT DEFAULT ''", color: "TEXT DEFAULT ''" };
async function addColumns(db) {
  const have = new Set((await db.prepare("PRAGMA table_info(parts)").all()).results.map(c => c.name));
  for (const [c, t] of Object.entries(EXTRA)) if (!have.has(c)) await db.prepare(`ALTER TABLE parts ADD COLUMN ${c} ${t}`).run();
  const lh = new Set((await db.prepare("PRAGMA table_info(locations)").all()).results.map(c => c.name));
  if (!lh.has("lead_days")) await db.prepare("ALTER TABLE locations ADD COLUMN lead_days INTEGER DEFAULT 0").run();
  if (!lh.has("markup")) await db.prepare("ALTER TABLE locations ADD COLUMN markup TEXT DEFAULT ''").run();
  if (!(await db.prepare("SELECT id FROM locations WHERE kind='supplier'").first())) await db.prepare("INSERT INTO locations (city, kind, name, lead_days, sort) VALUES ('Шымкент','supplier','Региональный склад',3,99)").run();
  // v6: региональный склад — Шымкент; цены поставщика показываются как в прайсе (наценка по умолчанию 0)
  await db.prepare("UPDATE locations SET city='Шымкент' WHERE kind='supplier' AND city='Астана' AND name='Региональный склад'").run();
  if (!(await db.prepare("SELECT value FROM settings WHERE key='sup_markup'").first())?.value) await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('sup_markup','0')").run();
  await db.prepare("UPDATE parts SET price=cost WHERE price_src='sup' AND price=0 AND cost>0").run();
  // v11: наценка у каждого склада поставщика; склад Kia (ULEX) — отдельно от регионального склада Hyundai
  if (!(await db.prepare("SELECT value FROM settings WHERE key='mig_kia_sup'").first())) {
    const first = await db.prepare("SELECT id FROM locations WHERE kind='supplier' ORDER BY id LIMIT 1").first();
    if (first) {
      await db.prepare("UPDATE locations SET name='Региональный склад Hyundai' WHERE id=? AND name='Региональный склад'").bind(first.id).run();
      await db.prepare("UPDATE parts SET price_loc=? WHERE price_src='sup' AND price_loc IS NULL").bind(first.id).run();
    }
    await db.prepare("INSERT INTO locations (city, kind, name, lead_days, sort, markup) VALUES ('Шымкент','supplier','Региональный склад Kia',3,100,'20')").run();
    await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('mig_kia_sup','1')").run();
  }
}

// Наличие: свои магазины/склады — «в наличии», склады поставщика — «под заказ»
function split(stock, locs) {
  const sup = new Set(locs.filter(l => l.kind === "supplier").map(l => String(l.id))); let own = 0, s = 0;
  for (const [k, v] of Object.entries(stock || {})) { if (sup.has(String(k))) s += +v || 0; else own += +v || 0; }
  return { own, sup: s };
}

// ---------- утилиты ----------
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...h } });
const err = (m, s = 400) => json({ error: m }, s);
const normOem = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const clean = (s, n = 500) => String(s ?? "").trim().slice(0, n);
const money = n => (Number(n) || 0).toLocaleString("ru-RU") + " ₸";
const TR = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };
const slugify = s => String(s || "").toLowerCase().split("").map(c => TR[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const COND = ["new", "used"];

async function refs(db, all) {
  const a = all ? "" : " WHERE active=1";
  const [b, m, g, c, l] = await db.batch([
    db.prepare(`SELECT * FROM brands${a} ORDER BY sort, name`), db.prepare(`SELECT * FROM models${a} ORDER BY sort, name COLLATE NOCASE`),
    db.prepare(`SELECT * FROM generations${a} ORDER BY sort, year_from`), db.prepare(`SELECT * FROM categories${a} ORDER BY sort, name`),
    db.prepare(`SELECT * FROM locations${a} ORDER BY sort, id`),
  ]);
  return { brands: b.results, models: m.results, generations: g.results, categories: c.results, locations: all ? l.results : l.results.map(({ markup, ...x }) => x) };
}

function partOut(r, admin) {
  if (!r) return r;
  const o = { ...r };
  if (!admin) { delete o.cost; delete o.price_src; delete o.src; delete o.import_tag; delete o.sup_tag; }
  try { o.stock = JSON.parse(r.stock || "{}"); } catch { o.stock = {}; }
  try { o.images = JSON.parse(r.images || "[]"); } catch { o.images = []; }
  o.slug = slugify(r.title);
  delete o.oem_norm; delete o.search;
  return o;
}
async function partIn(db, b, R) {
  const stock = {}; for (const [k, v] of Object.entries(b.stock || {})) if (+v > 0) stock[+k] = Math.floor(+v);
  const locs = R ? R.locations : (await db.prepare("SELECT id, kind FROM locations").all()).results;
  const { own: qty, sup: supQty } = split(stock, locs);
  const fromR = R && (() => { const c = R.categories.find(x => x.id == b.category_id); return [R.brands.find(x => x.id == b.brand_id), R.models.find(x => x.id == b.model_id), c && { name: c.name, pn: R.categories.find(x => x.id == c.parent_id)?.name }]; })();
  const [br, md, cat] = fromR || await Promise.all([
    b.brand_id ? db.prepare("SELECT name FROM brands WHERE id=?").bind(+b.brand_id).first() : null,
    b.model_id ? db.prepare("SELECT name FROM models WHERE id=?").bind(+b.model_id).first() : null,
    b.category_id ? db.prepare("SELECT c.name, p.name pn FROM categories c LEFT JOIN categories p ON p.id=c.parent_id WHERE c.id=?").bind(+b.category_id).first() : null,
  ]);
  const title = clean(b.title, 300);
  return {
    title, oem: clean(b.oem, 120), oem_norm: normOem(b.oem),
    search: [title, b.oem, normOem(b.oem), b.cross_oem, normOem(b.cross_oem), br?.name, md?.name, cat?.name, cat?.pn].filter(Boolean).join(" ").toLowerCase().replace(/ё/g, "е"),
    brand_id: +b.brand_id || null, model_id: +b.model_id || null, generation_id: +b.generation_id || null,
    year_from: +b.year_from || null, year_to: +b.year_to || null, category_id: +b.category_id || null,
    condition: COND.includes(b.condition) ? b.condition : "new", price: Math.max(0, Math.round(+b.price || 0)),
    availability: qty > 0 ? "in_stock" : "on_request", stock: JSON.stringify(stock), qty_total: qty, sup_qty: supQty,
    compat_verified: b.compat_verified ? 1 : 0, compat_note: clean(b.compat_note, 1000), description: clean(b.description, 5000),
    images: JSON.stringify(Array.isArray(b.images) ? b.images.slice(0, 20).map(x => clean(x, 500)) : []), status: b.status === "hidden" ? "hidden" : "active",
    export_avito: b.export_avito === false || b.export_avito === 0 || b.export_avito === "0" ? 0 : 1, export_drom: b.export_drom === false || b.export_drom === 0 || b.export_drom === "0" ? 0 : 1,
    cross_oem: clean(b.cross_oem, 500), lr: ["L", "R"].includes(b.lr) ? b.lr : "", fr: ["F", "R"].includes(b.fr) ? b.fr : "", ud: ["U", "D"].includes(b.ud) ? b.ud : "", color: clean(b.color, 60),
  };
}
const PCOLS = ["title", "oem", "oem_norm", "search", "brand_id", "model_id", "generation_id", "year_from", "year_to", "category_id", "condition", "price", "availability", "stock", "qty_total", "compat_verified", "compat_note", "description", "images", "status", "sup_qty", "export_avito", "export_drom", "cross_oem", "lr", "fr", "ud", "color"];
const insPart = (db, p) => db.prepare(`INSERT INTO parts (${PCOLS.join(",")}) VALUES (${PCOLS.map(() => "?").join(",")}) RETURNING id`).bind(...PCOLS.map(c => p[c]));

// ---------- поиск ----------
async function listParts(db, q, admin) {
  const w = [], a = [];
  if (!admin) w.push("p.status='active'");
  else if (q.get("status")) { w.push("p.status=?"); a.push(q.get("status")); }
  const s = (q.get("q") || "").trim();
  if (s) for (const word of s.toLowerCase().replace(/ё/g, "е").split(/\s+/).filter(Boolean).slice(0, 6)) {
    const n = normOem(word);
    if (n.length >= 4) { w.push("(p.search LIKE ? OR p.oem_norm LIKE ?)"); a.push(`%${word}%`, `%${n}%`); }
    else { w.push("p.search LIKE ?"); a.push(`%${word}%`); }
  }
  const num = k => q.get(k) && /^\d+$/.test(q.get(k)) ? +q.get(k) : null;
  if (q.get("brand")) { w.push("p.brand_id IN (SELECT id FROM brands WHERE slug=? OR id=?)"); a.push(q.get("brand"), num("brand") || -1); }
  if (q.get("model")) { w.push("p.model_id IN (SELECT id FROM models WHERE slug=? OR id=?)"); a.push(q.get("model"), num("model") || -1); }
  if (num("gen")) {
    const g = num("gen");
    w.push("(p.generation_id IN (SELECT x.id FROM generations x, generations s WHERE s.id=? AND x.model_id=s.model_id AND replace(x.name,' рестайлинг','')=replace(s.name,' рестайлинг','')) OR (p.generation_id IS NULL AND (p.year_from IS NULL OR p.year_from<=(SELECT COALESCE(year_to,2100) FROM generations WHERE id=?)) AND (p.year_to IS NULL OR p.year_to>=(SELECT year_from FROM generations WHERE id=?))))");
    a.push(g, g, g);
  }
  if (num("year")) { const y = num("year"); w.push("(p.year_from IS NULL OR p.year_from<=?) AND (p.year_to IS NULL OR p.year_to>=?) AND (p.generation_id IS NULL OR p.generation_id IN (SELECT x.id FROM generations x JOIN generations s ON x.model_id=s.model_id AND replace(x.name,' рестайлинг','')=replace(s.name,' рестайлинг','') WHERE s.year_from<=? AND COALESCE(s.year_to,2100)>=?))"); a.push(y, y, y, y); }
  if (q.get("cat")) { w.push("p.category_id IN (SELECT id FROM categories WHERE slug=? OR parent_id=(SELECT id FROM categories WHERE slug=?))"); a.push(q.get("cat"), q.get("cat")); }
  if (COND.includes(q.get("cond"))) { w.push("p.condition=?"); a.push(q.get("cond")); }
  const wNoAvail = w.length, aNoAvail = a.length; // для счётчиков фильтра «Наличие»
  if (q.get("avail") === "in_stock") w.push("p.qty_total>0");
  if (q.get("avail") === "fast") w.push("(p.qty_total>0 OR p.sup_qty>0)");
  if (q.get("avail") === "sup") w.push("(p.qty_total<=0 AND p.sup_qty>0)");
  if (num("loc")) w.push(`CAST(json_extract(p.stock, '$."${num("loc")}"') AS INTEGER) > 0`);
  if (num("min")) { w.push("p.price>=?"); a.push(num("min")); }
  if (num("max")) { w.push("p.price<=? AND p.price>0"); a.push(num("max")); }
  const where = w.length ? "WHERE " + w.join(" AND ") : "";
  const per = Math.min(+q.get("per") || 24, admin ? 200 : 48), page = Math.max(+q.get("page") || 1, 1);
  const order = { cheap: "CASE WHEN p.price=0 THEN 1 ELSE 0 END, p.price ASC", exp: "p.price DESC", stock: "p.qty_total DESC, p.sup_qty DESC, p.id DESC" }[q.get("sort")] || "p.id DESC";
  const loc = num("loc"), wa = w.slice(0, wNoAvail).filter(x => !x.startsWith("CAST(json_extract(p.stock")), whereA = wa.length ? "WHERE " + wa.join(" AND ") : "";
  const [items, cnt, fc, fd, fa] = await db.batch([
    db.prepare(`SELECT p.* FROM parts p ${where} ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...a, per, (page - 1) * per),
    db.prepare(`SELECT COUNT(*) n FROM parts p ${where}`).bind(...a),
    db.prepare(`SELECT p.category_id k, COUNT(*) n FROM parts p ${where} GROUP BY p.category_id`).bind(...a),
    db.prepare(`SELECT p.condition k, COUNT(*) n FROM parts p ${where} GROUP BY p.condition`).bind(...a),
    db.prepare(`SELECT COUNT(*) total, SUM(CASE WHEN p.qty_total>0 THEN 1 ELSE 0 END) now, SUM(CASE WHEN p.qty_total>0 OR p.sup_qty>0 THEN 1 ELSE 0 END) fast, SUM(CASE WHEN p.qty_total<=0 AND p.sup_qty>0 THEN 1 ELSE 0 END) sup FROM parts p ${whereA}`).bind(...a.slice(0, aNoAvail)),
  ]);
  const mp = r => Object.fromEntries(r.results.map(x => [x.k, x.n]));
  return { items: items.results.map(x => partOut(x, admin)), total: cnt.results[0].n, page, per, facets: { cat: mp(fc), cond: mp(fd), avail: fa.results[0] } };
}

// ---------- доступ ----------
const enc = new TextEncoder();
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(key, msg) { const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return b64u(await crypto.subtle.sign("HMAC", k, enc.encode(msg))); }
async function pbkdf2(pass, salt) { const k = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]); return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256)); }
const ROLES = { owner: "Владелец", admin: "Администратор", manager: "Менеджер продаж", content: "Контент-менеджер" };
const CAN = {
  parts: ["owner", "admin", "content", "manager"], parts_edit: ["owner", "admin", "content"], stock_edit: ["owner", "admin", "content", "manager"],
  refs: ["owner", "admin", "content"], leads: ["owner", "admin", "manager"], locations: ["owner", "admin"], settings: ["owner", "admin"], users: ["owner"],
};
const utf8b64 = s => b64u(enc.encode(s));
const fromb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
async function sign(env, u) { const body = utf8b64(JSON.stringify({ ...u, exp: Date.now() + 864e5 * 14 })); return body + "." + await hmac(env.ADMIN_PASSWORD, body); }
async function auth(env, req, db) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""); const [body, sig] = t.split(".");
  if (!body || !sig || sig !== await hmac(env.ADMIN_PASSWORD, body)) return null;
  let u; try { u = JSON.parse(fromb64(body)); } catch { return null; }
  if (!u.exp || u.exp < Date.now()) return null;
  if (u.role !== "owner") { const r = await db.prepare("SELECT id, login, name, role, active FROM users WHERE id=?").bind(u.id).first(); if (!r || !r.active) return null; return r; }
  return u;
}

// ---------- антиспам ----------
async function spam(db, req, b) {
  if (b.website) return "Заявка отклонена"; // скрытое поле-ловушка для ботов
  if (b.t && Date.now() - +b.t < 2500) return "Слишком быстро — попробуйте ещё раз";
  const ip = req.headers.get("cf-connecting-ip") || "local", now = Date.now();
  await db.prepare("DELETE FROM hits WHERE ts<?").bind(now - 36e5).run();
  const n = await db.prepare("SELECT COUNT(*) n FROM hits WHERE ip=? AND ts>?").bind(ip, now - 6e5).first();
  if (n.n >= 8) return "Слишком много заявок подряд. Попробуйте через несколько минут или напишите в WhatsApp";
  await db.prepare("INSERT INTO hits (ip, ts) VALUES (?,?)").bind(ip, now).run();
  return null;
}
async function tg(env, text) {
  if (!env.TG_TOKEN || !env.TG_CHAT) return;
  try { await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: env.TG_CHAT, text, disable_web_page_preview: true }) }); } catch { }
}
const validPhone = p => String(p || "").replace(/\D/g, "").length >= 10;

// ---------- маршрутизатор ----------
export async function onRequest({ request, env, params, waitUntil }) {
  const url = new URL(request.url), M = request.method, path = "/" + [].concat(params.path || []).join("/");
  const db = env.DB;
  if (!db) return err("База данных не подключена (binding DB)", 503);
  try {
    let mi;
    if (path === "/health" && M === "GET") return json({ ok: true, db: !!env.DB, photos: env.IMG ? "kv" : "d1" }, 200, { "cache-control": "no-store" });
    if ((mi = path.match(/^\/img\/([\w-]+?)(?:\.(?:jpg|jpeg|png|webp))?$/)) && M === "GET") return await serveImg(env, db, mi[1], waitUntil);
    await init(db);
    let m;
    if (path === "/meta" && M === "GET") {
      const [r, s, c] = await Promise.all([refs(db), db.prepare("SELECT key, value FROM settings").all(), db.prepare("SELECT category_id c, model_id m, COUNT(*) n FROM parts WHERE status='active' GROUP BY category_id, model_id").all()]);
      return json({ ...r, settings: Object.fromEntries(s.results.filter(x => !/^(feed_|avito_|drom_|mig_|api_|sup_|import_)/.test(x.key)).map(x => [x.key, x.value])), counts: c.results }, 200, { "cache-control": "public, max-age=30" });
    }
    if (path === "/parts" && M === "GET") return json(await listParts(db, url.searchParams, false));
    if ((m = path.match(/^\/parts\/(\d+)$/)) && M === "GET") {
      const r = await db.prepare("SELECT * FROM parts WHERE id=? AND status='active'").bind(+m[1]).first();
      if (!r) return err("Не найдено", 404);
      waitUntil(db.prepare("UPDATE parts SET views=views+1 WHERE id=?").bind(+m[1]).run());
      return json(partOut(r));
    }
    if ((m = path.match(/^\/feeds\/(avito\.xml|drom\.csv)$/)) && M === "GET") return await feed(db, m[1], url);
    if (path === "/orders" && M === "POST") {
      const b = await request.json(); const sp = await spam(db, request, b); if (sp) return err(sp, 429);
      if (!validPhone(b.phone)) return err("Укажите номер телефона");
      if (!Array.isArray(b.items) || !b.items.length) return err("Корзина пуста");
      const items = b.items.slice(0, 50).map(i => ({ id: +i.id, qty: Math.max(1, Math.min(99, +i.qty || 1)) }));
      const rows = (await db.prepare(`SELECT id, title, oem, price, condition FROM parts WHERE id IN (${items.map(() => "?").join(",")})`).bind(...items.map(i => i.id)).all()).results;
      const full = items.map(i => { const p = rows.find(r => r.id === i.id); return p && { id: p.id, title: p.title, oem: p.oem, condition: p.condition, price: p.price, qty: i.qty, url: `${url.origin}/p/${p.id}-${slugify(p.title)}` }; }).filter(Boolean);
      if (!full.length) return err("Товары не найдены — возможно, их уже продали");
      const total = full.reduce((a, i) => a + i.price * i.qty, 0);
      const r = await db.prepare("INSERT INTO orders (name, phone, city, country, comment, items, total) VALUES (?,?,?,?,?,?,?) RETURNING id")
        .bind(clean(b.name, 100), clean(b.phone, 40), clean(b.city, 80), clean(b.country, 60), clean(b.comment, 1000), JSON.stringify(full), total).first();
      waitUntil(tg(env, `🛒 Заказ №${r.id}\n${full.map(i => `• ${i.title}\n  OEM ${i.oem || "—"} × ${i.qty} — ${i.price ? money(i.price * i.qty) : "цена по запросу"}\n  ${i.url}`).join("\n")}\nИтого: ${money(total)}\n👤 ${clean(b.name, 100)} ${clean(b.phone, 40)}\n📍 ${[b.country, b.city].filter(Boolean).map(x => clean(x, 80)).join(", ")}${b.comment ? "\n💬 " + clean(b.comment, 1000) : ""}`));
      return json({ ok: true, id: r.id, items: full, total });
    }
    if (path === "/leads" && M === "POST") {
      const b = await request.json(); const sp = await spam(db, request, b); if (sp) return err(sp, 429);
      const kind = ["vin", "oem", "callback", "compat"].includes(b.kind) ? b.kind : "vin";
      if (!validPhone(b.phone)) return err("Укажите номер телефона");
      const vin = clean(b.vin, 17).toUpperCase();
      if ((kind === "vin" || (kind === "compat" && vin)) && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return err("VIN должен состоять из 17 символов: латинские буквы (без I, O, Q) и цифры");
      const items = Array.isArray(b.items) ? b.items.slice(0, 50).map(i => ({ oem: clean(i.oem, 60), name: clean(i.name, 200), qty: Math.max(1, Math.min(999, +i.qty || 1)) })).filter(i => i.oem || i.name) : [];
      if (kind === "oem" && !items.length) return err("Добавьте хотя бы один артикул");
      if (kind === "vin" && !clean(b.text) && !items.length) return err("Укажите, какая деталь нужна");
      const r = await db.prepare("INSERT INTO leads (kind, name, phone, vin, car, items, text, page) VALUES (?,?,?,?,?,?,?,?) RETURNING id")
        .bind(kind, clean(b.name, 100), clean(b.phone, 40), vin, clean(b.car, 120), JSON.stringify(items), clean(b.text, 2000), clean(b.page, 300)).first();
      const title = { vin: "🔎 Подбор по VIN", oem: "📋 Запрос по артикулам", callback: "📞 Обратный звонок", compat: "✅ Уточнить совместимость" }[kind];
      waitUntil(tg(env, `${title} №${r.id}\n👤 ${clean(b.name, 100)} ${clean(b.phone, 40)}${vin ? "\nVIN: " + vin : ""}${b.car ? "\n🚗 " + clean(b.car, 120) : ""}${items.length ? "\n" + items.map(i => `• ${i.oem} ${i.name} × ${i.qty}`).join("\n") : ""}${b.text ? "\n💬 " + clean(b.text, 2000) : ""}${b.page ? "\n" + clean(b.page, 300) : ""}`));
      return json({ ok: true, id: r.id });
    }

    if (path.startsWith("/admin")) {
      if (!env.ADMIN_PASSWORD) return err("Не задан секрет ADMIN_PASSWORD в Cloudflare", 500);
      if (path === "/admin/login" && M === "POST") {
        const b = await request.json(); await new Promise(r => setTimeout(r, 300));
        const login = clean(b.login, 60).toLowerCase();
        if ((!login || login === "owner") && b.password === env.ADMIN_PASSWORD) { const u = { id: 0, login: "owner", name: "Владелец", role: "owner" }; return json({ token: await sign(env, u), user: u }); }
        const u = login && await db.prepare("SELECT * FROM users WHERE login=? AND active=1").bind(login).first();
        if (!u || await pbkdf2(String(b.password || ""), u.salt) !== u.hash) return err("Неверный логин или пароль", 401);
        const pub = { id: u.id, login: u.login, name: u.name, role: u.role };
        return json({ token: await sign(env, pub), user: pub });
      }
      const user = await auth(env, request, db);
      if (!user) return err("Нужно войти", 401);
      return await admin(path, M, request, url, db, user, env);
    }
    return err("Не найдено", 404);
  } catch (e) { return err("Ошибка сервера: " + e.message, 500); }
}

async function admin(path, M, request, url, db, user, env) {
  const can = k => CAN[k].includes(user.role);
  const deny = () => err("Недостаточно прав для этого действия", 403);
  let m;
  if (path === "/admin/me") return json({ user, roles: ROLES, can: Object.fromEntries(Object.keys(CAN).map(k => [k, can(k)])) });
  if (path === "/admin/stats") {
    const [p, o, l, top] = await db.batch([
      db.prepare("SELECT COUNT(*) n, SUM(status='active') active, SUM(qty_total>0) instock, SUM(condition='new') nnew, SUM(condition='used') nused FROM parts"),
      db.prepare("SELECT COUNT(*) n, SUM(status='new') fresh FROM orders"),
      db.prepare("SELECT COUNT(*) n, SUM(status='new') fresh FROM leads"),
      db.prepare("SELECT id, title, views FROM parts ORDER BY views DESC LIMIT 6"),
    ]);
    return json({ parts: p.results[0], orders: o.results[0], leads: l.results[0], top: top.results });
  }
  if (path === "/admin/refs" && M === "GET") return json(await refs(db, true));

  // товары
  if (path === "/admin/parts" && M === "GET") { if (!can("parts")) return deny(); return json(await listParts(db, url.searchParams, true)); }
  if (path === "/admin/parts" && M === "POST") {
    if (!can("parts_edit")) return deny();
    const p = await partIn(db, await request.json()); if (!p.title) return err("Укажите название");
    return json({ ok: true, id: (await insPart(db, p).first()).id });
  }
  if ((m = path.match(/^\/admin\/parts\/(\d+)$/))) {
    const id = +m[1];
    if (M === "GET") { if (!can("parts")) return deny(); return json(partOut(await db.prepare("SELECT * FROM parts WHERE id=?").bind(id).first(), true)); }
    if (M === "PUT") {
      const b = await request.json();
      if (!can("parts_edit")) {
        if (!can("stock_edit")) return deny();
        const cur = partOut(await db.prepare("SELECT * FROM parts WHERE id=?").bind(id).first(), true); // менеджер меняет только цену и наличие
        const locs = (await db.prepare("SELECT id, kind FROM locations").all()).results; const st = { ...(b.stock || {}) }; for (const l of locs) if (l.kind === "supplier" && cur.stock[l.id]) st[l.id] = cur.stock[l.id];
        const p = await partIn(db, { ...cur, price: b.price, stock: st });
        await db.prepare("UPDATE parts SET price=?, stock=?, qty_total=?, sup_qty=?, availability=?, price_src=CASE WHEN ?<>price THEN 'manual' ELSE price_src END, updated_at=datetime('now') WHERE id=?").bind(p.price, p.stock, p.qty_total, p.sup_qty, p.availability, p.price, id).run();
        return json({ ok: true });
      }
      const old = await db.prepare("SELECT stock, price FROM parts WHERE id=?").bind(id).first();
      const locs = (await db.prepare("SELECT id, kind FROM locations").all()).results, supIds = locs.filter(l => l.kind === "supplier").map(l => String(l.id));
      const os = JSON.parse(old?.stock || "{}"); b.stock = { ...(b.stock || {}) }; for (const k of supIds) if (os[k] && b.stock[k] == null) b.stock[k] = os[k];
      const p = await partIn(db, b); if (!p.title) return err("Укажите название");
      await db.prepare(`UPDATE parts SET ${PCOLS.map(c => c + "=?").join(",")}, price_src=CASE WHEN ?<>price THEN 'manual' ELSE price_src END, updated_at=datetime('now') WHERE id=?`).bind(...PCOLS.map(c => p[c]), p.price, id).run();
      return json({ ok: true });
    }
    if (M === "DELETE") {
      if (!can("parts_edit")) return deny();
      const r = await db.prepare("SELECT images FROM parts WHERE id=?").bind(id).first();
      const imgs = JSON.parse(r?.images || "[]").filter(x => !/^(https?:|\/)/.test(x));
      await db.batch([db.prepare("DELETE FROM parts WHERE id=?").bind(id), ...imgs.map(i => db.prepare("DELETE FROM images WHERE id=?").bind(i))]);
      return json({ ok: true });
    }
  }
  if (path === "/admin/parts/bulk" && M === "POST") {
    if (!can("parts_edit")) return deny();
    const { ids = [], action, value } = await request.json(); if (!ids.length) return err("Не выбраны товары");
    const ph = ids.map(() => "?").join(",");
    if (action === "delete") await db.prepare(`DELETE FROM parts WHERE id IN (${ph})`).bind(...ids).run();
    else if (action === "status") await db.prepare(`UPDATE parts SET status=? WHERE id IN (${ph})`).bind(value === "hidden" ? "hidden" : "active", ...ids).run();
    else if (action === "price_pct") await db.prepare(`UPDATE parts SET price=CAST(ROUND(price*(1+?/100.0)/100)*100 AS INTEGER) WHERE id IN (${ph})`).bind(+value || 0, ...ids).run();
    else return err("Неизвестное действие");
    return json({ ok: true });
  }
  if (path === "/admin/import" && M === "POST") {
    if (!can("parts_edit")) return deny();
    const { rows = [], mode, tag, loc, status, skip_zero_new } = await request.json();
    if (rows.length > 40) return err("Не более 40 строк за один запрос");
    const R = await refs(db, true);
    let added = 0, updated = 0;
    if (mode === "sync") { // остатки из 1С: обновить цену и наличие на складе, новые — добавить
      const L = +loc, LOC = R.locations.find(l => l.id === L); if (!LOC) return err("Выберите склад для загрузки");
      if (LOC.kind === "supplier") return await supplierImport(db, R, rows, L, tag, status);
      const chunk = []; for (const r of rows) { const p = await partIn(db, { ...r, condition: "new", stock: { [L]: r.qty }, status }, R); if (p.title && p.oem_norm) chunk.push({ p, qty: Math.max(0, Math.floor(+r.qty || 0)) }); }
      { const uniq = dedupe(chunk, L); chunk.length = 0; chunk.push(...uniq); }
      const norms = [...new Set(chunk.map(x => x.p.oem_norm))];
      const ex = norms.length ? (await db.prepare(`SELECT id, oem_norm, stock FROM parts WHERE condition='new' AND oem_norm IN (${norms.map(() => "?").join(",")})`).bind(...norms).all()).results : [];
      const st = [];
      for (const { p, qty } of chunk) {
        const hit = ex.find(e => e.oem_norm === p.oem_norm);
        if (hit && !hit.id) continue;
        if (hit) {
          const s = JSON.parse(hit.stock || "{}"); if (qty > 0) s[L] = qty; else delete s[L];
          const { own: tot, sup } = split(s, R.locations);
          st.push(db.prepare("UPDATE parts SET price=CASE WHEN ?>0 AND price_src<>'manual' THEN ? ELSE price END, price_src=CASE WHEN ?>0 AND price_src<>'manual' THEN 'own' ELSE price_src END, stock=?, qty_total=?, sup_qty=?, availability=?, src=CASE WHEN src='sup' THEN '1c' ELSE '1c' END, import_tag=?, updated_at=datetime('now') WHERE id=?").bind(p.price, p.price, p.price, JSON.stringify(s), tot, sup, tot > 0 ? "in_stock" : "on_request", clean(tag, 40), hit.id));
          hit.stock = JSON.stringify(s); updated++;
        } else if (!(skip_zero_new && qty === 0)) {
          st.push(db.prepare(`INSERT INTO parts (${PCOLS.join(",")}, src, import_tag, price_src) VALUES (${PCOLS.map(() => "?").join(",")}, '1c', ?, 'own')`).bind(...PCOLS.map(c => p[c]), clean(tag, 40)));
          ex.push({ oem_norm: p.oem_norm, stock: p.stock }); added++;
        }
      }
      if (st.length) await db.batch(st);
      return json({ ok: true, added, updated });
    }
    for (let i = 0; i < rows.length; i += 40) {
      const chunk = []; for (const r of rows.slice(i, i + 40)) { const p = await partIn(db, r, R); if (p.title) chunk.push(p); }
      if (mode === "upsert") {
        const norms = chunk.map(p => p.oem_norm).filter(Boolean);
        const ex = norms.length ? (await db.prepare(`SELECT id, oem_norm, model_id, condition FROM parts WHERE oem_norm IN (${norms.map(() => "?").join(",")})`).bind(...norms).all()).results : [];
        const st = chunk.map(p => { const hit = p.oem_norm && ex.find(e => e.oem_norm === p.oem_norm && e.condition === p.condition && e.model_id === p.model_id); if (hit) { updated++; return db.prepare("UPDATE parts SET price=?, stock=?, qty_total=?, availability=?, updated_at=datetime('now') WHERE id=?").bind(p.price, p.stock, p.qty_total, p.availability, hit.id); } added++; return insPart(db, p); });
        if (st.length) await db.batch(st);
      } else { if (chunk.length) await db.batch(chunk.map(p => insPart(db, p))); added += chunk.length; }
    }
    return json({ ok: true, added, updated });
  }
  if (path === "/admin/feeds" && M === "GET") {
    if (!can("settings")) return deny();
    const S = await feedSettings(db, true);
    const stat = {};
    for (const k of ["avito", "drom"]) { const r = await feedRows(db, k, S); stat[k] = { total: r.length, noPhoto: r.filter(x => !JSON.parse(x.images || "[]").length).length, noPrice: r.filter(x => !x.price).length, noOem: r.filter(x => !x.oem).length }; }
    return json({ key: S.feed_key, stat, base: url.origin });
  }
  if (path === "/admin/feeds/key" && M === "POST") { if (!can("settings")) return deny(); const k = crypto.randomUUID().replace(/-/g, "").slice(0, 16); await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('feed_key', ?)").bind(k).run(); return json({ key: k }); }
  if (path === "/admin/import/finish" && M === "POST") {
    if (!can("parts_edit")) return deny();
    const { tag, loc } = await request.json(); const L = +loc;
    const locs = (await db.prepare("SELECT id, kind FROM locations").all()).results, isSup = locs.find(l => l.id === L)?.kind === "supplier";
    const rows = (await db.prepare(`SELECT id, stock FROM parts WHERE ${isSup ? "sup_tag" : "import_tag"}<>? AND ${isSup ? "1=1" : "src='1c'"} AND CAST(json_extract(stock, '$."${L}"') AS INTEGER) > 0 LIMIT 40`).bind(clean(tag, 40)).all()).results;
    const st = rows.map(r => { const s = JSON.parse(r.stock || "{}"); delete s[L]; const { own: tot, sup } = split(s, locs); return db.prepare("UPDATE parts SET stock=?, qty_total=?, sup_qty=?, availability=?, updated_at=datetime('now') WHERE id=?").bind(JSON.stringify(s), tot, sup, tot > 0 ? "in_stock" : "on_request", r.id); });
    if (st.length) await db.batch(st);
    return json({ ok: true, zeroed: st.length, more: rows.length === 40 });
  }
  if (path === "/admin/sup/reprice" && M === "POST") {
    if (!can("settings")) return deny();
    const { markup, loc } = await request.json(); const raw = String(markup ?? "").trim().replace(",", "."), mk = parseFloat(raw) || 0, L = +loc || 0;
    if (L) await db.prepare("UPDATE locations SET markup=? WHERE id=? AND kind='supplier'").bind(raw === "" ? "" : String(mk), L).run();
    else await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('sup_markup', ?)").bind(String(mk)).run();
    // пересчёт: товары, цена которых взята из прайса этого склада (или всех складов без своей наценки — для общей)
    const sups = (await db.prepare("SELECT id, markup FROM locations WHERE kind='supplier'").all()).results;
    const ids = L ? [L] : sups.filter(x => x.markup === "" || x.markup == null).map(x => x.id);
    let n = 0;
    for (const id of ids) {
      const m = await supMarkup(db, id);
      const r = m ? await db.prepare("UPDATE parts SET price=CAST(ROUND(cost*(1+?/100.0)/100.0)*100 AS INTEGER) WHERE price_src='sup' AND price_loc=? AND cost>0").bind(m, id).run()
        : await db.prepare("UPDATE parts SET price=CAST(ROUND(cost) AS INTEGER) WHERE price_src='sup' AND price_loc=? AND cost>0").bind(id).run();
      n += r.meta?.changes || 0;
    }
    return json({ ok: true, updated: n });
  }
  if (path === "/admin/parts/photo-by-oem" && M === "POST") {
    if (!can("parts_edit")) return deny();
    const { oem, image } = await request.json(); const n = normOem(oem);
    if (!n || !image) return err("Нет артикула или фото");
    const rows = (await db.prepare("SELECT id, images FROM parts WHERE oem_norm=? LIMIT 10").bind(n).all()).results;
    if (!rows.length) return err("Товар с артикулом " + oem + " не найден", 404);
    await db.batch(rows.map(r => { const im = JSON.parse(r.images || "[]"); if (!im.includes(image)) im.push(image); return db.prepare("UPDATE parts SET images=?, updated_at=datetime('now') WHERE id=?").bind(JSON.stringify(im.slice(0, 20)), r.id); }));
    return json({ ok: true, parts: rows.length });
  }
  if (path === "/admin/export" && M === "GET") { if (!can("parts")) return deny(); return json((await db.prepare("SELECT * FROM parts ORDER BY id").all()).results.map(x => partOut(x, true))); }
  if (path === "/admin/images" && M === "POST") {
    if (!can("parts_edit") && !can("settings")) return deny();
    // Фото приходит готовым файлом (без base64) — сервер не тратит процессорное время на перекодирование
    const mime = (request.headers.get("content-type") || "").split(";")[0];
    if (!/^image\/(webp|jpeg|png)$/.test(mime)) return err("Поддерживаются только изображения JPG, PNG, WebP");
    const buf = await request.arrayBuffer();
    if (buf.byteLength > 1.8 * 1024 * 1024) return err("Файл слишком большой (макс. 1.8 МБ после сжатия)");
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    if (env.IMG) await env.IMG.put(id, buf, { metadata: { mime } });
    else await db.prepare("INSERT INTO images (id, mime, data) VALUES (?,?,?)").bind(id, mime, new Uint8Array(buf)).run();
    return json({ ok: true, id });
  }

  // справочники и точки
  const REF = {
    brands: { cols: ["name", "slug", "sort", "active"], perm: "refs" },
    models: { cols: ["brand_id", "name", "slug", "sort", "active"], perm: "refs" },
    generations: { cols: ["model_id", "name", "year_from", "year_to", "body", "sort", "active"], perm: "refs" },
    categories: { cols: ["parent_id", "name", "slug", "icon", "sort", "active"], perm: "refs" },
    locations: { cols: ["city", "kind", "name", "address", "phone", "hours", "note", "sort", "active", "lead_days"], perm: "locations" },
  };
  if ((m = path.match(/^\/admin\/ref\/(\w+)(?:\/(\d+))?$/)) && REF[m[1]]) {
    const t = m[1], R = REF[t]; if (!can(R.perm)) return deny();
    if (M === "DELETE") {
      const id = +m[2];
      const used = { brands: "brand_id", models: "model_id", generations: "generation_id", categories: "category_id" }[t];
      if (used) { const n = await db.prepare(`SELECT COUNT(*) n FROM parts WHERE ${used}=?`).bind(id).first(); if (n.n) return err(`Нельзя удалить: используется в товарах (${n.n}). Скройте вместо удаления.`); }
      if (t === "brands" && (await db.prepare("SELECT COUNT(*) n FROM models WHERE brand_id=?").bind(id).first()).n) return err("Сначала удалите модели этой марки");
      if (t === "models" && (await db.prepare("SELECT COUNT(*) n FROM generations WHERE model_id=?").bind(id).first()).n) return err("Сначала удалите поколения модели");
      if (t === "categories" && (await db.prepare("SELECT COUNT(*) n FROM categories WHERE parent_id=?").bind(id).first()).n) return err("Сначала удалите подкатегории");
      await db.prepare(`DELETE FROM ${t} WHERE id=?`).bind(id).run(); return json({ ok: true });
    }
    const b = await request.json();
    if (!clean(b.name || b.city)) return err("Заполните название");
    if (["brands", "models", "categories"].includes(t)) b.slug = slugify(b.slug || b.name) || "x" + Date.now();
    if (t === "locations" && !["store", "warehouse", "partner", "supplier"].includes(b.kind)) b.kind = "partner";
    const vals = R.cols.map(c => { const v = b[c]; if (["sort", "brand_id", "model_id", "parent_id", "year_from", "year_to", "lead_days"].includes(c)) return v === "" || v == null ? (c === "sort" ? 0 : null) : +v; if (c === "active") return v === false || v === 0 || v === "0" ? 0 : 1; return clean(v, 500); });
    try {
      if (M === "POST") { const r = await db.prepare(`INSERT INTO ${t} (${R.cols.join(",")}) VALUES (${R.cols.map(() => "?").join(",")}) RETURNING id`).bind(...vals).first(); return json({ ok: true, id: r.id }); }
      if (M === "PUT") { await db.prepare(`UPDATE ${t} SET ${R.cols.map(c => c + "=?").join(",")} WHERE id=?`).bind(...vals, +m[2]).run(); return json({ ok: true }); }
    } catch (e) { if (/UNIQUE/.test(e.message)) return err("Такой адрес (slug) уже существует — измените название"); throw e; }
  }

  // заказы и заявки
  for (const t of ["orders", "leads"]) {
    if (path === `/admin/${t}` && M === "GET") {
      if (!can("leads")) return deny();
      const w = [], a = []; const st = url.searchParams.get("status"), kind = url.searchParams.get("kind");
      if (st) { w.push("status=?"); a.push(st); } if (kind && t === "leads") { w.push("kind=?"); a.push(kind); }
      const wh = w.length ? "WHERE " + w.join(" AND ") : "", page = Math.max(+url.searchParams.get("page") || 1, 1);
      const [rows, cnt] = await db.batch([db.prepare(`SELECT * FROM ${t} ${wh} ORDER BY id DESC LIMIT 50 OFFSET ?`).bind(...a, (page - 1) * 50), db.prepare(`SELECT COUNT(*) n FROM ${t} ${wh}`).bind(...a)]);
      return json({ items: rows.results.map(r => ({ ...r, items: JSON.parse(r.items || "[]") })), total: cnt.results[0].n });
    }
    if ((m = path.match(new RegExp(`^/admin/${t}/(\\d+)$`)))) {
      if (!can("leads")) return deny();
      if (M === "PUT") { const b = await request.json(); await db.prepare(`UPDATE ${t} SET status=?, note=? WHERE id=?`).bind(clean(b.status, 20), clean(b.note, 2000), +m[1]).run(); return json({ ok: true }); }
      if (M === "DELETE") { if (!["owner", "admin"].includes(user.role)) return deny(); await db.prepare(`DELETE FROM ${t} WHERE id=?`).bind(+m[1]).run(); return json({ ok: true }); }
    }
  }

  // Авито API: подключение, переписка, отчёт автозагрузки
  if (path.startsWith("/admin/avito")) return await avitoAdmin(path, M, request, url, db, env, can, deny);

  // настройки
  if (path === "/admin/settings") {
    if (M === "GET") return json(Object.fromEntries((await db.prepare("SELECT key, value FROM settings WHERE key NOT LIKE 'api_%'").all()).results.map(r => [r.key, r.value])));
    if (M === "PUT") {
      if (!can("settings")) return deny();
      const b = await request.json();
      await db.batch(Object.entries(b).filter(([k]) => !k.startsWith("api_")).slice(0, 60).map(([k, v]) => db.prepare("INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(clean(k, 50), String(v ?? "").slice(0, 5000))));
      return json({ ok: true });
    }
  }

  // сотрудники
  if ((m = path.match(/^\/admin\/users(?:\/(\d+))?$/))) {
    if (!can("users")) return deny();
    if (M === "GET") return json((await db.prepare("SELECT id, login, name, role, active, created_at FROM users ORDER BY id").all()).results);
    if (M === "DELETE") { await db.prepare("DELETE FROM users WHERE id=?").bind(+m[1]).run(); return json({ ok: true }); }
    const b = await request.json();
    const login = clean(b.login, 40).toLowerCase(), role = ["admin", "manager", "content"].includes(b.role) ? b.role : "manager";
    if (!/^[a-z0-9._-]{3,40}$/.test(login) || login === "owner") return err("Логин: латиница, цифры, точка, дефис — от 3 символов");
    if (M === "POST") {
      if (String(b.password || "").length < 8) return err("Пароль — минимум 8 символов");
      const salt = crypto.randomUUID();
      try { await db.prepare("INSERT INTO users (login, name, role, salt, hash) VALUES (?,?,?,?,?)").bind(login, clean(b.name, 80), role, salt, await pbkdf2(b.password, salt)).run(); }
      catch (e) { if (/UNIQUE/.test(e.message)) return err("Такой логин уже есть"); throw e; }
      return json({ ok: true });
    }
    if (M === "PUT") {
      if (b.password && String(b.password).length < 8) return err("Пароль — минимум 8 символов");
      await db.prepare("UPDATE users SET login=?, name=?, role=?, active=? WHERE id=?").bind(login, clean(b.name, 80), role, b.active ? 1 : 0, +m[1]).run();
      if (b.password) { const salt = crypto.randomUUID(); await db.prepare("UPDATE users SET salt=?, hash=? WHERE id=?").bind(salt, await pbkdf2(b.password, salt), +m[1]).run(); }
      return json({ ok: true });
    }
  }
  return err("Не найдено", 404);
}


// ---------- выгрузки на площадки ----------
async function feedSettings(db, create) {
  const S = Object.fromEntries((await db.prepare("SELECT key, value FROM settings WHERE key LIKE 'feed_%' OR key LIKE 'avito_%' OR key LIKE 'drom_%' OR key IN ('phone','hours')").all()).results.map(r => [r.key, r.value]));
  if (!S.feed_key && create) { S.feed_key = crypto.randomUUID().replace(/-/g, "").slice(0, 16); await db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('feed_key', ?)").bind(S.feed_key).run(); }
  return S;
}
async function feedRows(db, kind, S) {
  const w = ["p.status='active'", kind === "avito" ? "p.export_avito=1" : "p.export_drom=1"];
  if (S.feed_only_stock === "1") w.push("p.qty_total>0");
  if (S.feed_only_price !== "0") w.push("p.price>0");
  if (S.feed_only_photo === "1") w.push("p.images NOT IN ('[]','')");
  return (await db.prepare(`SELECT p.*, b.name brand, m.name model, g.name gen, g.body body, g.year_from gy1, g.year_to gy2, c.name cat, pc.name pcat FROM parts p
    LEFT JOIN brands b ON b.id=p.brand_id LEFT JOIN models m ON m.id=p.model_id LEFT JOIN generations g ON g.id=p.generation_id
    LEFT JOIN categories c ON c.id=p.category_id LEFT JOIN categories pc ON pc.id=c.parent_id WHERE ${w.join(" AND ")} ORDER BY p.id LIMIT 20000`).all()).results;
}
const xml = s => String(s ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cdata = s => "<![CDATA[" + String(s ?? "").replace(/]]>/g, "]]]]><![CDATA[>") + "]]>";
function feedPrice(p, S) {
  const rate = parseFloat(String(S.feed_rate || "").replace(",", ".")), mk = parseFloat(String(S.feed_markup || "0").replace(",", ".")) || 0;
  let v = p.price * (1 + mk / 100); if (rate > 0) v = v / rate;
  return Math.max(0, Math.round(v / 10) * 10);
}
const years = p => p.year_from ? `${p.year_from}-${p.year_to || ""}` : p.gy1 ? `${p.gy1}-${p.gy2 || ""}` : "";
const LR = { L: "Левый", R: "Правый" }, FR = { F: "Передний", R: "Задний" }, UD = { U: "Верхний", D: "Нижний" };
function describe(p, S) {
  const lines = [p.title, p.condition === "used" ? "Оригинальная деталь, снята с автомобиля." : "Новая оригинальная деталь."];
  const car = [p.brand, p.model, p.gen, years(p) && `(${years(p).replace(/-$/, "-н.в.")})`].filter(Boolean).join(" ");
  if (car) lines.push("Применимость: " + car + (p.compat_verified ? "" : ". Перед покупкой уточните совместимость по VIN."));
  if (p.oem) lines.push("OEM-номер: " + p.oem); if (p.cross_oem) lines.push("Номера замен: " + p.cross_oem);
  if (p.description) lines.push(p.description);
  if (S.feed_footer) lines.push(S.feed_footer);
  return lines.join("\n");
}
async function feed(db, file, url) {
  const S = await feedSettings(db, false);
  if (!S.feed_key || url.searchParams.get("key") !== S.feed_key) return new Response("Неверный ключ выгрузки", { status: 403 });
  const kind = file.startsWith("avito") ? "avito" : "drom";
  const rows = await feedRows(db, kind, S), base = url.origin;
  const imgs = p => JSON.parse(p.images || "[]").slice(0, 10).map(x => /^https?:/.test(x) ? x : `${base}/api/img/${x}.jpg`);
  const link = p => `${base}/p/${p.id}-${slugify(p.title)}`;
  if (kind === "avito") {
    const ads = rows.map(p => `  <Ad>
    <Id>APS-${p.id}</Id>
    <Address>${xml(S.avito_address)}</Address>
    ${S.avito_manager ? `<ManagerName>${xml(S.avito_manager)}</ManagerName>` : ""}
    <ContactPhone>${xml(S.avito_phone || S.phone || "+7 701 802 6661")}</ContactPhone>
    <Category>${xml(S.avito_category || "Запчасти и аксессуары")}</Category>
    <GoodsType>${xml(S.avito_goods_type || "Запчасти")}</GoodsType>
    <ProductType>${xml(S.avito_product_type || "Для автомобилей")}</ProductType>
    <AdType>${xml(S.avito_ad_type || "Товар приобретен на продажу")}</AdType>
    <Title>${xml(p.title.slice(0, 50))}</Title>
    <Description>${cdata(describe(p, S) + "\n" + link(p))}</Description>
    <Price>${feedPrice(p, S)}</Price>
    <Condition>${p.condition === "used" ? "Б/у" : "Новое"}</Condition>
    <Availability>${p.qty_total > 0 ? "В наличии" : "Под заказ"}</Availability>
    ${p.oem ? `<OEM>${xml(p.oem)}</OEM>` : ""}
    <Brand>${xml(p.brand || "")}</Brand>
    ${imgs(p).length ? `<Images>${imgs(p).map(u => `<Image url="${xml(u)}"/>`).join("")}</Images>` : ""}
  </Ad>`).join("\n");
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<Ads formatVersion="3" target="Avito.ru">\n${ads}\n</Ads>\n`, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store" } });
  }
  const H = ["Артикул", "Наименование товара", "Новый/б.у.", "Марка", "Модель", "Кузов", "Номер", "Производитель", "Двигатель", "Год", "L/R", "F/R", "U/D", "Цвет", "Номера замен", "Примеч.", "Кол-во", "Цена", "Наличие", "Сроки доставки", "Фотография", "Поставщик", "ИНН поставщика", "Адрес склада"];
  const q = v => { const t = String(v ?? "").replace(/\r?\n/g, " "); return /[;"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const lines = rows.map(p => [p.oem || `APS-${p.id}`, p.title, p.condition === "used" ? "б/у" : "новый", p.brand, p.model, p.body || p.gen, p.oem, p.brand, "", years(p), LR[p.lr] || "", FR[p.fr] || "", UD[p.ud] || "", p.color, p.cross_oem,
    describe(p, S).replace(/\n/g, " ") + " " + link(p), p.qty_total > 0 ? p.qty_total : 1, feedPrice(p, S), p.qty_total > 0 ? "в наличии" : "под заказ", p.qty_total > 0 ? "" : (S.drom_days || ""),
    imgs(p).join(","), S.drom_supplier || "AUTO PARTS STORE", S.drom_inn || "", S.drom_address || ""].map(q).join(";"));
  return new Response("﻿" + [H.join(";"), ...lines].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": url.searchParams.get("dl") ? 'attachment; filename="drom-price.csv"' : "inline", "cache-control": "no-store" } });
}

// ---------- фото ----------
// Хранилище: Workers KV (привязка IMG) — быстро и без нагрузки на процессор. Старые фото из D1 переносятся в KV при первом показе.
async function serveImg(env, db, id, waitUntil) {
  const head = mime => ({ "content-type": mime || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" });
  if (env.IMG) {
    const r = await env.IMG.getWithMetadata(id, { type: "stream" });
    if (r.value) return new Response(r.value, { headers: head(r.metadata?.mime) });
  }
  const row = await db.prepare("SELECT mime, data FROM images WHERE id=?").bind(id).first();
  if (!row) return new Response("not found", { status: 404 });
  const bytes = new Uint8Array(row.data);
  if (env.IMG) waitUntil(env.IMG.put(id, bytes, { metadata: { mime: row.mime } }));
  return new Response(bytes, { headers: head(row.mime) });
}

// ---------- Авито API ----------
// Официальный API Авито для бизнеса: токен по client_id/client_secret, мессенджер, отчёты автозагрузки.
const AV = "https://api.avito.ru";
async function aesKey(env) { const h = await crypto.subtle.digest("SHA-256", enc.encode(env.ADMIN_PASSWORD + ":avito-api")); return crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]); }
const toB64 = u8 => btoa(String.fromCharCode(...u8));
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function seal(env, text) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(env), enc.encode(text))); return toB64(iv) + "." + toB64(ct); }
async function unseal(env, v) { const [iv, ct] = String(v || "").split("."); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await aesKey(env), fromB64(ct))); }
async function apiSettings(db) { return Object.fromEntries((await db.prepare("SELECT key, value FROM settings WHERE key LIKE 'api_avito_%'").all()).results.map(r => [r.key, r.value])); }
const setKV = (db, o) => db.batch(Object.entries(o).map(([k, v]) => db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?,?)").bind(k, String(v ?? ""))));
async function avitoToken(env, id, secret) {
  const r = await fetch(AV + "/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error("Авито не выдал доступ: проверьте client_id и client_secret" + (d.error_description ? ` (${d.error_description})` : ""));
  return d;
}
async function avitoCall(db, env, method, path, body, retry = true) {
  const S = await apiSettings(db);
  if (!S.api_avito_client_id) throw new Error("Аккаунт Авито не подключён");
  let tok = S.api_avito_token;
  if (!tok || +S.api_avito_token_exp < Date.now() + 60000) {
    const d = await avitoToken(env, S.api_avito_client_id, await unseal(env, S.api_avito_secret));
    tok = d.access_token; await setKV(db, { api_avito_token: tok, api_avito_token_exp: Date.now() + (d.expires_in || 3600) * 1000 });
  }
  const r = await fetch(AV + path.replace("{user_id}", S.api_avito_user_id), { method, headers: { authorization: "Bearer " + tok, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && retry) { await setKV(db, { api_avito_token: "" }); return avitoCall(db, env, method, path, body, false); }
  const d = await r.json().catch(() => null);
  if (r.status === 402 || r.status === 403) throw new Error("Авито не даёт доступ к этому разделу API (код " + r.status + "). Проверьте, что у приложения включён доступ к «Мессенджеру»/«Автозагрузке» и тариф это позволяет.");
  if (!r.ok) throw new Error("Авито ответил ошибкой " + r.status + (d?.error?.message ? ": " + d.error.message : d?.message ? ": " + d.message : ""));
  return d;
}
const msgText = m => m?.content?.text || (m?.type === "image" || m?.content?.image ? "📷 Фото" : m?.content?.item ? "📦 Объявление: " + (m.content.item.title || "") : m?.content?.link ? m.content.link.text || m.content.link.url : m?.type === "voice" ? "🎤 Голосовое — откройте чат в Авито" : m?.type === "system" ? (m?.content?.flow_id ? "Системное сообщение" : m?.content?.text || "Системное сообщение") : m?.type === "call" ? "📞 Звонок" : "Сообщение");
const msgImg = m => { const s = m?.content?.image?.sizes; return s ? s["640x480"] || s["1280x960"] || Object.values(s)[0] : null; };
async function avitoAdmin(path, M, request, url, db, env, can, deny) {
  let m;
  try {
    if (path === "/admin/avito/status") { const S = await apiSettings(db); return json({ connected: !!S.api_avito_client_id, name: S.api_avito_name || "", user_id: S.api_avito_user_id || "", client_id: S.api_avito_client_id ? S.api_avito_client_id.slice(0, 6) + "…" : "" }); }
    if (path === "/admin/avito/connect" && M === "POST") {
      if (!can("settings")) return deny();
      const b = await request.json(); const id = clean(b.client_id, 200), sec = clean(b.client_secret, 300);
      if (!id || !sec) return err("Укажите client_id и client_secret");
      const t = await avitoToken(env, id, sec);
      const me = await (await fetch(AV + "/core/v1/accounts/self", { headers: { authorization: "Bearer " + t.access_token } })).json().catch(() => ({}));
      if (!me.id) return err("Токен получен, но не удалось узнать аккаунт Авито");
      await setKV(db, { api_avito_client_id: id, api_avito_secret: await seal(env, sec), api_avito_user_id: me.id, api_avito_name: me.name || me.email || String(me.id), api_avito_token: t.access_token, api_avito_token_exp: Date.now() + (t.expires_in || 3600) * 1000 });
      return json({ ok: true, name: me.name || me.email, user_id: me.id });
    }
    if (path === "/admin/avito/disconnect" && M === "POST") { if (!can("settings")) return deny(); await db.prepare("DELETE FROM settings WHERE key LIKE 'api_avito_%'").run(); return json({ ok: true }); }

    if (!can("leads") && !can("settings")) return deny();
    if (path === "/admin/avito/chats" && M === "GET") {
      const off = Math.max(0, +url.searchParams.get("offset") || 0), S = await apiSettings(db), me = +S.api_avito_user_id;
      const [all, unread] = await Promise.all([avitoCall(db, env, "GET", `/messenger/v2/accounts/{user_id}/chats?limit=50&offset=${off}`), avitoCall(db, env, "GET", `/messenger/v2/accounts/{user_id}/chats?limit=100&unread_only=true`).catch(() => ({ chats: [] }))]);
      const un = new Set((unread.chats || []).map(c => c.id));
      return json({ chats: (all.chats || []).map(c => { const v = c.context?.value || {}, u = (c.users || []).find(x => +x.id !== me) || {}; return { id: c.id, title: v.title || "", item_url: v.url || "", price: v.price_string || "", item_id: v.id || null, image: v.images?.main?.["140x105"] || null, user: u.name || "Покупатель", avatar: u.public_user_profile?.avatar?.default || null, last: msgText(c.last_message), last_out: c.last_message?.direction === "out", updated: c.updated || c.last_message?.created || c.created, unread: un.has(c.id) }; }), more: (all.chats || []).length === 50 });
    }
    if ((m = path.match(/^\/admin\/avito\/chats\/([\w~:-]+)$/)) && M === "GET") {
      const id = encodeURIComponent(m[1]);
      const [d, chat] = await Promise.all([avitoCall(db, env, "GET", `/messenger/v3/accounts/{user_id}/chats/${id}/messages/?limit=100`), avitoCall(db, env, "GET", `/messenger/v2/accounts/{user_id}/chats/${id}`).catch(() => null)]);
      avitoCall(db, env, "POST", `/messenger/v1/accounts/{user_id}/chats/${id}/read`).catch(() => { });
      const list = Array.isArray(d) ? d : d?.messages || [];
      const v = chat?.context?.value || {};
      return json({ item: { title: v.title || "", url: v.url || "", price: v.price_string || "" }, messages: list.map(x => ({ id: x.id, out: x.direction === "out", text: msgText(x), image: msgImg(x), created: x.created, read: x.is_read ?? x.isRead })).sort((a, b) => a.created - b.created) });
    }
    if ((m = path.match(/^\/admin\/avito\/chats\/([\w~:-]+)\/send$/)) && M === "POST") {
      const b = await request.json(), text = clean(b.text, 1000);
      if (!text) return err("Пустое сообщение");
      await avitoCall(db, env, "POST", `/messenger/v1/accounts/{user_id}/chats/${encodeURIComponent(m[1])}/messages`, { type: "text", message: { text } });
      return json({ ok: true });
    }
    if (path === "/admin/avito/report" && M === "GET") {
      let rep = null;
      for (const p of ["/autoload/v3/reports/last_completed_report", "/autoload/v2/reports/last_completed_report"]) { try { rep = await avitoCall(db, env, "GET", p); break; } catch (e) { if (!/404/.test(e.message)) throw e; } }
      if (!rep) return json({ report: null });
      const rid = rep.report_id || rep.id;
      let items = [];
      for (const p of [`/autoload/v2/reports/${rid}/items?per_page=200&page=1&sections=error,problem,not_publish`, `/autoload/v2/reports/${rid}/items?per_page=200&page=1`]) { try { const d = await avitoCall(db, env, "GET", p); items = d.items || d.ads || []; break; } catch (e) { if (!/40[04]/.test(e.message)) throw e; } }
      const bad = items.filter(i => i.status && i.status !== "success").slice(0, 200).map(i => ({ ad_id: i.ad_id, avito_id: i.avito_id, url: i.url || (i.avito_id ? `https://www.avito.ru/${i.avito_id}` : ""), status: i.status, detail: i.status_detail || "", errors: (i.messages || i.errors || []).map(e => e.description || e.title || e.message || String(e.code || "")).filter(Boolean), part_id: /^APS-(\d+)$/.test(i.ad_id || "") ? +i.ad_id.slice(4) : null }));
      return json({ report: { id: rid, status: rep.status, started_at: rep.started_at, finished_at: rep.finished_at, section_stats: rep.section_stats || rep.sections || null, listing_fees: rep.listing_fees || null }, total: items.length, bad });
    }
    return err("Не найдено", 404);
  } catch (e) { return err(e.message, 502); }
}

// ---------- прайс поставщика: «под заказ» с его склада ----------
// Один артикул несколько раз в файле (в разных группах) — складываем остаток в одну позицию, иначе D1 получает пустой id
function dedupe(chunk, L) {
  const m = new Map();
  for (const x of chunk) {
    const k = x.p.oem_norm, f = k && m.get(k);
    if (!f) { m.set(k || Symbol(), x); continue; }
    f.qty = (f.qty || 0) + (x.qty || 0); f.p.stock = JSON.stringify({ [L]: f.qty });
    if (f.p.sup_qty > 0) f.p.sup_qty = f.qty; else f.p.qty_total = f.qty;
    if (f.p.qty_total > 0) f.p.availability = "in_stock";
  }
  return [...m.values()];
}
// Наценка склада поставщика: своя у склада, иначе общая (settings.sup_markup)
async function supMarkup(db, L) {
  const l = await db.prepare("SELECT markup FROM locations WHERE id=?").bind(L).first();
  if (l && l.markup !== "" && l.markup != null && !isNaN(parseFloat(l.markup))) return parseFloat(l.markup);
  return parseFloat((await db.prepare("SELECT value FROM settings WHERE key='sup_markup'").first())?.value || "0") || 0;
}
async function supplierImport(db, R, rows, L, tag, status) {
  const mk = await supMarkup(db, L), salePrice = cost => cost > 0 ? (mk ? Math.round(cost * (1 + mk / 100) / 100) * 100 : Math.round(cost)) : 0; // по умолчанию — цена из прайса
  const chunk = []; for (const r of rows) { const p = await partIn(db, { ...r, price: 0, condition: "new", stock: { [L]: r.qty }, status }, R); if (p.title && p.oem_norm) chunk.push({ p, qty: Math.max(0, Math.floor(+r.qty || 0)), cost: Math.max(0, Math.round(+r.price || 0)) }); }
  const uniq = dedupe(chunk, L); chunk.length = 0; chunk.push(...uniq);
  const norms = [...new Set(chunk.map(x => x.p.oem_norm))];
  const ex = norms.length ? (await db.prepare(`SELECT id, oem_norm, stock, price, price_src FROM parts WHERE condition='new' AND oem_norm IN (${norms.map(() => "?").join(",")})`).bind(...norms).all()).results : [];
  const st = []; let added = 0, updated = 0;
  for (const { p, qty, cost } of chunk) {
    const hit = ex.find(e => e.oem_norm === p.oem_norm);
    if (hit && !hit.id) continue;
    if (hit) {
      const s = JSON.parse(hit.stock || "{}"); if (qty > 0) s[L] = qty; else delete s[L];
      const { own, sup } = split(s, R.locations), keep = hit.price_src && hit.price_src !== "sup" && hit.price > 0;
      st.push(db.prepare("UPDATE parts SET stock=?, qty_total=?, sup_qty=?, availability=?, cost=?, price=?, price_src=?, price_loc=?, sup_tag=?, updated_at=datetime('now') WHERE id=?")
        .bind(JSON.stringify(s), own, sup, own > 0 ? "in_stock" : "on_request", cost, keep ? hit.price : salePrice(cost), keep ? hit.price_src : "sup", keep ? null : L, String(tag).slice(0, 40), hit.id));
      hit.stock = JSON.stringify(s); updated++;
    } else if (qty > 0) {
      p.price = salePrice(cost);
      st.push(db.prepare(`INSERT INTO parts (${PCOLS.join(",")}, src, sup_tag, price_src, cost, price_loc) VALUES (${PCOLS.map(() => "?").join(",")}, 'sup', ?, 'sup', ?, ?)`).bind(...PCOLS.map(c => p[c]), String(tag).slice(0, 40), cost, L));
      ex.push({ oem_norm: p.oem_norm, stock: p.stock, price: p.price, price_src: "sup" }); added++;
    }
  }
  if (st.length) await db.batch(st);
  return json({ ok: true, added, updated });
}
