import { MODELS, CATS, CAT, COND, CITIES, icon } from "/assets/consts.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => (Number(n) || 0).toLocaleString("ru-RU") + " ₸";
const imgUrl = s => !s ? "" : /^(https?:|\/|data:)/.test(s) ? s : "/api/img/" + s;
const root = $("#root");
let TOKEN = localStorage.getItem("khp_adm") || "";

function toast(t, bad) { const el = $("#toast"); el.textContent = t; el.style.background = bad ? "var(--red)" : ""; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
async function api(path, opts = {}) {
  const r = await fetch("/api/admin" + path, { ...opts, headers: { "content-type": "application/json", authorization: "Bearer " + TOKEN, ...(opts.headers || {}) }, body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body });
  let d = null; try { d = await r.json(); } catch { }
  if (r.status === 401 && path !== "/login") { TOKEN = ""; localStorage.removeItem("khp_adm"); login(); throw new Error("auth"); }
  if (!r.ok) { const m = d?.error || (r.status === 404 ? "API недоступен — сайт открыт без Cloudflare Functions" : "Ошибка " + r.status); toast(m, true); throw new Error(m); }
  return d;
}

// ---------- вход ----------
function login(msg) {
  root.innerHTML = `<div class="login"><form class="box" id="lf">
    <div class="logo" style="margin-bottom:16px"><span class="mark"><img src="/assets/logo-mark-white.png" alt=""></span><span class="nm">Auto Parts Store<small>Админ-панель</small></span></div>
    <div class="fld"><label>Пароль</label><input type="password" name="password" required autofocus></div>
    <button class="btn block">Войти</button><p class="note" id="lmsg">${esc(msg || "")}</p></form></div>`;
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    try { const d = await api("/login", { method: "POST", body: { password: e.target.password.value } }); TOKEN = d.token; localStorage.setItem("khp_adm", TOKEN); shell(); }
    catch (er) { $("#lmsg").textContent = er.message; }
  };
}

// ---------- каркас ----------
const NAV = [["dash", "Обзор"], ["products", "Товары"], ["orders", "Заказы"], ["requests", "Заявки VIN"], ["import", "Импорт / экспорт"], ["settings", "Настройки"]];
function shell() {
  root.innerHTML = `<div class="mob-top"><button class="hbtn" id="mb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><b>Админ-панель</b></div>
  <div class="adm"><aside class="side" id="side"><div class="logo"><span class="mark" style="background:#222"><img src="/assets/logo-mark-white.png" alt=""></span><span class="nm">Auto Parts<small style="color:#8b98ab">админка</small></span></div>
    ${NAV.map(([k, t]) => `<a data-nav="${k}">${t}<span class="n hide" id="n-${k}"></span></a>`).join("")}
    <span class="sp"></span><a href="/" target="_blank">Открыть сайт ↗</a><a id="logout">Выйти</a></aside>
  <main class="main" id="main"></main></div>`;
  $$("[data-nav]").forEach(a => a.onclick = () => { location.hash = a.dataset.nav; });
  $("#logout").onclick = () => { localStorage.removeItem("khp_adm"); TOKEN = ""; login(); };
  $("#mb").onclick = () => $("#side").classList.toggle("on");
  onhashchange = nav; nav(); counters();
}
async function counters() {
  try { const s = await api("/stats"); [["orders", s.orders.fresh], ["requests", s.requests.fresh]].forEach(([k, n]) => { const el = $("#n-" + k); if (el) { el.textContent = n; el.classList.toggle("hide", !n); } }); } catch { }
}
function nav() {
  const k = location.hash.slice(1) || "dash";
  $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === k));
  $("#side").classList.remove("on");
  const main = $("#main");
  ({ dash, products, orders: o => leads(o, "orders"), requests: o => leads(o, "requests"), import: imp, settings }[k] || dash)(main);
}

// ---------- обзор ----------
async function dash(m) {
  m.innerHTML = `<h1>Обзор</h1><div class="kpis" id="k"></div><div class="g2"><div class="panel"><h3 style="margin-top:0">Популярные товары</h3><div id="top"></div></div><div class="panel"><h3 style="margin-top:0">Последние заказы</h3><div id="lo"></div></div></div>`;
  const [s, o] = await Promise.all([api("/stats"), api("/orders")]);
  $("#k").innerHTML = [["Товаров на сайте", s.products.active || 0], ["В наличии", s.products.instock || 0], ["Новых заказов", s.orders.fresh || 0], ["Новых заявок VIN", s.requests.fresh || 0], ["Всего заказов", s.orders.n], ["Продано (выполнено)", money(s.orders.sold)], ["Склад в ценах сайта", money(s.products.value)], ["Hyundai / Kia", s.brands.map(b => b.n).join(" / ") || "0"]].map(([t, v]) => `<div class="kpi"><small>${t}</small><b>${v}</b></div>`).join("");
  $("#top").innerHTML = s.top.length ? s.top.map(p => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span class="lnk" data-edit="${p.id}">${esc(p.title)}</span><b>${p.views} 👁</b></div>`).join("") : '<p class="note">Пока нет данных</p>';
  $("#lo").innerHTML = o.items.slice(0, 6).map(x => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--line)"><span>№${x.id} · ${esc(x.name)} · ${esc(x.phone)}</span><b>${money(x.total)}</b></div>`).join("") || '<p class="note">Заказов пока нет</p>';
  $$("[data-edit]", m).forEach(b => b.onclick = () => editProduct(+b.dataset.edit));
  if (!s.products.n) m.insertAdjacentHTML("afterbegin", `<div class="panel" style="background:var(--accent-soft)"><b>Каталог пуст.</b> Пока товаров нет, сайт показывает демо-товары. Добавьте товары вручную, импортируйте CSV или <span class="lnk" id="seed">загрузите демо-товары в базу</span>.</div>`);
  $("#seed")?.addEventListener("click", seedDemo);
}
async function seedDemo() {
  if (!confirm("Загрузить 84 демо-товара в базу? Потом их можно удалить.")) return;
  const rows = await (await fetch("/assets/demo.json")).json();
  const r = await api("/import", { method: "POST", body: { rows, mode: "add" } });
  toast(`Добавлено: ${r.added}`); nav();
}

// ---------- товары ----------
let PF = { page: 1 }, SEL = new Set();
async function products(m) {
  m.innerHTML = `<h1>Товары <span class="sp"></span><button class="btn sm" id="add">+ Добавить товар</button></h1>
  <div class="panel"><div class="bar">
    <input type="search" id="q" placeholder="Поиск по названию или OEM" value="${esc(PF.q || "")}">
    <select id="fb"><option value="">Все марки</option><option>Hyundai</option><option>Kia</option></select>
    <select id="fm"><option value="">Все модели</option></select>
    <select id="fc"><option value="">Все категории</option>${CATS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
    <select id="fs"><option value="">Любой статус</option><option value="active">На сайте</option><option value="hidden">Скрыт</option></select>
  </div>
  <div class="bar hide" id="bulk"><b id="bn"></b>
    <button class="btn sm ghost" data-b="show">Показать</button><button class="btn sm ghost" data-b="hide">Скрыть</button>
    <button class="btn sm ghost" data-b="pct">Изменить цену на %</button><button class="btn sm ghost" data-b="del" style="color:var(--red)">Удалить</button></div>
  <div class="tw"><table class="t"><thead><tr><th><input type="checkbox" id="all"></th><th></th><th>Название</th><th class="hm">OEM</th><th class="hm">Состояние</th><th>Цена</th><th class="hm">Остаток</th><th>Статус</th></tr></thead><tbody id="tb"></tbody></table></div>
  <div class="pager" id="pg"></div></div>`;
  const fm = () => $("#fm").innerHTML = '<option value="">Все модели</option>' + (PF.brand ? MODELS[PF.brand] : [...MODELS.Hyundai, ...MODELS.Kia]).map(x => `<option ${x === PF.model ? "selected" : ""}>${x}</option>`).join("");
  $("#fb").value = PF.brand || ""; fm(); $("#fc").value = PF.cat || ""; $("#fs").value = PF.status || "";
  const upd = (k, v) => { PF[k] = v; PF.page = 1; if (k === "brand") { PF.model = ""; fm(); } load(); };
  let t; $("#q").oninput = e => { clearTimeout(t); t = setTimeout(() => upd("q", e.target.value.trim()), 300); };
  $("#fb").onchange = e => upd("brand", e.target.value); $("#fm").onchange = e => upd("model", e.target.value);
  $("#fc").onchange = e => upd("cat", e.target.value); $("#fs").onchange = e => upd("status", e.target.value);
  $("#add").onclick = () => editProduct(null);
  $("#all").onchange = e => { $$("[data-sel]").forEach(c => { c.checked = e.target.checked; e.target.checked ? SEL.add(+c.dataset.sel) : SEL.delete(+c.dataset.sel); }); bulkBar(); };
  $$("[data-b]").forEach(b => b.onclick = async () => {
    const ids = [...SEL], a = b.dataset.b; let body;
    if (a === "del") { if (!confirm(`Удалить ${ids.length} товаров? Это нельзя отменить.`)) return; body = { ids, action: "delete" }; }
    else if (a === "pct") { const v = prompt("На сколько процентов изменить цену? Например 10 или -5"); if (!v) return; body = { ids, action: "price_pct", value: +v.replace(",", ".") }; }
    else body = { ids, action: "status", value: a === "hide" ? "hidden" : "active" };
    await api("/products/bulk", { method: "POST", body }); SEL.clear(); toast("Готово"); load();
  });
  const bulkBar = () => { $("#bulk").classList.toggle("hide", !SEL.size); $("#bn").textContent = "Выбрано: " + SEL.size; };
  async function load() {
    const qs = new URLSearchParams(Object.entries({ ...PF, per: 50 }).filter(([, v]) => v));
    const d = await api("/products?" + qs);
    $("#tb").innerHTML = d.items.map(p => `<tr><td><input type="checkbox" data-sel="${p.id}" ${SEL.has(p.id) ? "checked" : ""}></td>
      <td>${p.images[0] ? `<img class="thumb" src="${esc(imgUrl(p.images[0]))}">` : `<span class="thumb">${icon(p.category, "")}</span>`}</td>
      <td><span class="lnk" data-edit="${p.id}">${esc(p.title)}</span><div class="note" style="margin:2px 0 0">${esc(p.brand)} ${esc(p.model)} · ${esc(CAT[p.category] || "")}</div></td>
      <td class="hm" style="font-family:ui-monospace,monospace;font-size:13px">${esc(p.oem)}</td><td class="hm">${COND[p.condition]?.[0] || ""}</td>
      <td><b>${money(p.price)}</b></td><td class="hm">${p.stock_total}</td><td><span class="st ${p.status}">${p.status === "active" ? "На сайте" : "Скрыт"}</span></td></tr>`).join("") || `<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--muted)">Ничего не найдено</td></tr>`;
    $$("[data-edit]").forEach(b => b.onclick = () => editProduct(+b.dataset.edit, load));
    $$("[data-sel]").forEach(c => c.onchange = () => { c.checked ? SEL.add(+c.dataset.sel) : SEL.delete(+c.dataset.sel); bulkBar(); });
    bulkBar();
    const pages = Math.ceil(d.total / 50);
    $("#pg").innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - PF.page) < 3).map(n => `<button class="${n === PF.page ? "on" : ""}" data-p="${n}">${n}</button>`).join("") : `<span class="note">Всего: ${d.total}</span>`;
    $$("[data-p]").forEach(b => b.onclick = () => { PF.page = +b.dataset.p; load(); });
  }
  load();
}

// сжатие фото в WebP перед загрузкой
async function compress(file, max = 1400) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  let q = 0.82, url;
  do { url = c.toDataURL("image/webp", q); q -= 0.12; } while (url.length > 1.3e6 && q > 0.3);
  return { data: url, mime: url.slice(5, url.indexOf(";")) };
}
async function upload(file) { const d = await compress(file); return (await api("/images", { method: "POST", body: d })).id; }

async function editProduct(id, after) {
  const p = id ? await api("/products/" + id) : { brand: "Hyundai", model: "", condition: "new_orig", category: "bumper", stock: {}, images: [], status: "active" };
  const wrap = document.createElement("div"); wrap.className = "modal";
  let imgs = [...(p.images || [])];
  wrap.innerHTML = `<form class="pn" id="pf">
    <h2>${id ? "Товар №" + id : "Новый товар"}<span class="sp"></span><button type="button" class="btn sm ghost" id="x">Закрыть</button></h2>
    <div class="fld"><label>Название *</label><input name="title" required value="${esc(p.title || "")}" placeholder="Бампер передний Hyundai Tucson 2021-2024"></div>
    <div class="g3"><div class="fld"><label>Марка</label><select name="brand" id="eb">${Object.keys(MODELS).map(b => `<option ${b === p.brand ? "selected" : ""}>${b}</option>`).join("")}</select></div>
      <div class="fld"><label>Модель</label><input name="model" list="ml" value="${esc(p.model || "")}"><datalist id="ml"></datalist></div>
      <div class="fld"><label>OEM-номер</label><input name="oem" value="${esc(p.oem || "")}" placeholder="86511-N9000"></div></div>
    <div class="g3"><div class="fld"><label>Год с</label><input name="year_from" type="number" value="${p.year_from || ""}"></div><div class="fld"><label>Год по</label><input name="year_to" type="number" value="${p.year_to || ""}"></div>
      <div class="fld"><label>Сторона</label><select name="side"><option value="">—</option><option value="L" ${p.side === "L" ? "selected" : ""}>Левая</option><option value="R" ${p.side === "R" ? "selected" : ""}>Правая</option></select></div></div>
    <div class="g3"><div class="fld"><label>Категория</label><select name="category">${CATS.map(([k, t]) => `<option value="${k}" ${k === p.category ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="fld"><label>Состояние</label><select name="condition">${Object.entries(COND).map(([k, [t]]) => `<option value="${k}" ${k === p.condition ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="fld"><label>Статус</label><select name="status"><option value="active">На сайте</option><option value="hidden" ${p.status === "hidden" ? "selected" : ""}>Скрыт</option></select></div></div>
    <div class="g2"><div class="fld"><label>Цена, ₸ *</label><input name="price" type="number" required value="${p.price || ""}"></div><div class="fld"><label>Старая цена (для скидки)</label><input name="old_price" type="number" value="${p.old_price || ""}"></div></div>
    <div class="fld"><label>Остатки по складам, шт.</label><div class="g5">${CITIES.map(c => `<div><small style="color:var(--muted);font-weight:600">${c}</small><input type="number" min="0" data-stock="${c}" value="${(p.stock || {})[c] || ""}" style="border:1.5px solid var(--line);border-radius:10px;padding:9px;width:100%"></div>`).join("")}</div></div>
    <div class="fld"><label>Фотографии (первое — главное, перетаскивайте для порядка)</label><div class="imgs" id="imgs"></div></div>
    <div class="fld"><label>Описание</label><textarea name="description">${esc(p.description || "")}</textarea></div>
    <div class="foot"><button class="btn">Сохранить</button>${id ? `<button type="button" class="btn ghost" id="dup">Дублировать</button><span style="flex:1"></span><button type="button" class="btn ghost" id="del" style="color:var(--red)">Удалить</button>` : ""}</div>
  </form>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  $("#x", wrap).onclick = close; wrap.onclick = e => { if (e.target === wrap) close(); };
  const ml = () => $("#ml", wrap).innerHTML = (MODELS[$("#eb", wrap).value] || []).map(x => `<option>${x}</option>`).join(""); ml(); $("#eb", wrap).onchange = ml;
  let drag;
  const drawImgs = () => {
    $("#imgs", wrap).innerHTML = imgs.map((s, i) => `<div class="im" draggable="true" data-i="${i}"><img src="${esc(imgUrl(s))}"><button type="button" data-rm="${i}">✕</button>${i ? "" : '<span class="first">Главное</span>'}</div>`).join("") + `<label class="up">+ Фото<input type="file" accept="image/*" multiple hidden id="fi"></label>`;
    $$("[data-rm]", wrap).forEach(b => b.onclick = () => { imgs.splice(+b.dataset.rm, 1); drawImgs(); });
    $$(".im", wrap).forEach(el => { el.ondragstart = () => drag = +el.dataset.i; el.ondragover = e => e.preventDefault(); el.ondrop = () => { const [x] = imgs.splice(drag, 1); imgs.splice(+el.dataset.i, 0, x); drawImgs(); }; });
    $("#fi", wrap).onchange = async e => {
      const files = [...e.target.files]; toast("Загрузка фото: " + files.length);
      for (const f of files) { try { imgs.push(await upload(f)); drawImgs(); } catch { } }
      toast("Фото загружены");
    };
  };
  drawImgs();
  const collect = () => { const d = Object.fromEntries(new FormData($("#pf", wrap))); d.stock = {}; $$("[data-stock]", wrap).forEach(i => d.stock[i.dataset.stock] = +i.value || 0); d.images = imgs; return d; };
  $("#pf", wrap).onsubmit = async e => {
    e.preventDefault(); const d = collect();
    if (id) await api("/products/" + id, { method: "PUT", body: d }); else await api("/products", { method: "POST", body: d });
    toast("Сохранено"); close(); after ? after() : nav();
  };
  $("#dup", wrap)?.addEventListener("click", async () => { const d = collect(); d.images = []; d.title += " (копия)"; const r = await api("/products", { method: "POST", body: d }); toast("Создана копия"); close(); editProduct(r.id, after); });
  $("#del", wrap)?.addEventListener("click", async () => { if (!confirm("Удалить товар?")) return; await api("/products/" + id, { method: "DELETE" }); toast("Удалено"); close(); after ? after() : nav(); });
}

// ---------- заказы и заявки ----------
const STAT = {
  orders: [["new", "Новый"], ["confirmed", "Подтверждён"], ["shipped", "Отправлен"], ["done", "Выполнен"], ["cancelled", "Отменён"]],
  requests: [["new", "Новая"], ["work", "В работе"], ["done", "Обработана"], ["cancelled", "Отказ"]],
};
async function leads(m, t, st = "") {
  m.innerHTML = `<h1>${t === "orders" ? "Заказы" : "Заявки на подбор по VIN"}</h1><div class="panel"><div class="bar"><select id="ls"><option value="">Все</option>${STAT[t].map(([k, v]) => `<option value="${k}" ${k === st ? "selected" : ""}>${v}</option>`).join("")}</select></div><div class="tw"><table class="t"><tbody id="lt"></tbody></table></div></div>`;
  $("#ls").onchange = e => leads(m, t, e.target.value);
  const d = await api(`/${t}?` + (st ? "status=" + st : ""));
  const wa = ph => "https://wa.me/" + String(ph).replace(/\D/g, "").replace(/^8/, "7");
  $("#lt").innerHTML = d.items.map(x => `<tr>
    <td style="width:90px"><b>№${x.id}</b><div class="note" style="margin:0">${esc(x.created_at?.slice(0, 16))}</div></td>
    <td><b>${esc(x.name)}</b> · <a class="lnk" href="tel:${esc(x.phone)}">${esc(x.phone)}</a> · <a class="lnk" href="${wa(x.phone)}" target="_blank">WhatsApp</a>
      <div class="order-items">${t === "orders" ? (x.items || []).map(i => `<div>• ${esc(i.title)} <span style="color:var(--muted)">${esc(i.oem)}</span> × ${i.qty} — ${money(i.price * i.qty)}</div>`).join("") + `<div><b>Итого: ${money(x.total)}</b> · ${esc(x.city)}</div>` : `<div>VIN: <b style="font-family:ui-monospace,monospace">${esc(x.vin || "—")}</b> ${esc(x.brand)} ${esc(x.model)}</div><div>${esc(x.text)}</div>`}
      ${x.vin && t === "orders" ? `<div>VIN: ${esc(x.vin)}</div>` : ""}${x.comment ? `<div>💬 ${esc(x.comment)}</div>` : ""}</div>
      <input data-note="${x.id}" value="${esc(x.note || "")}" placeholder="Заметка менеджера" style="margin-top:6px;width:100%;border:1.5px solid var(--line);border-radius:8px;padding:6px 8px"></td>
    <td style="width:170px"><select data-st="${x.id}" style="height:36px;border:1.5px solid var(--line);border-radius:8px;width:100%">${STAT[t].map(([k, v]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${v}</option>`).join("")}</select></td></tr>`).join("") || `<tr><td style="text-align:center;padding:30px;color:var(--muted)">Пока пусто</td></tr>`;
  const save = async id => { await api(`/${t}/${id}`, { method: "PUT", body: { status: $(`[data-st="${id}"]`).value, note: $(`[data-note="${id}"]`).value } }); toast("Сохранено"); counters(); };
  $$("[data-st]").forEach(s => s.onchange = () => save(s.dataset.st));
  $$("[data-note]").forEach(s => s.onchange = () => save(s.dataset.note));
}

// ---------- импорт / экспорт ----------
const HEAD = ["title", "oem", "brand", "model", "year_from", "year_to", "category", "side", "condition", "price", "old_price", ...CITIES, "description", "images", "status"];
const RU_HEAD = { "название": "title", "наименование": "title", "oem": "oem", "артикул": "oem", "номер": "oem", "марка": "brand", "модель": "model", "год с": "year_from", "год по": "year_to", "категория": "category", "сторона": "side", "состояние": "condition", "цена": "price", "старая цена": "old_price", "описание": "description", "фото": "images", "статус": "status" };
const CAT_RU = Object.fromEntries(CATS.map(([k, t]) => [t.toLowerCase(), k]));
const COND_RU = { "новый": "new_orig", "новый оригинал": "new_orig", "оригинал": "new_orig", "б/у": "used_orig", "бу": "used_orig", "б/у оригинал": "used_orig", "аналог": "new_copy", "копия": "new_copy" };
function parseCSV(text) {
  const sep = (text.split("\n")[0].match(/;/g) || []).length >= (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
function rowsToProducts(rows) {
  const head = rows[0].map(h => { const k = h.trim().toLowerCase().replace(/^﻿/, ""); return RU_HEAD[k] || CITIES.find(c => c.toLowerCase() === k) || k; });
  return rows.slice(1).map(r => {
    const o = { stock: {} };
    head.forEach((h, i) => { const v = (r[i] || "").trim(); if (CITIES.includes(h)) o.stock[h] = +v || 0; else o[h] = v; });
    o.category = CAT[o.category] ? o.category : CAT_RU[(o.category || "").toLowerCase()] || "other";
    o.condition = COND[o.condition] ? o.condition : COND_RU[(o.condition || "").toLowerCase()] || "new_orig";
    o.price = +String(o.price || "").replace(/[^\d.]/g, "") || 0; o.old_price = +String(o.old_price || "").replace(/[^\d.]/g, "") || 0;
    o.side = /^(l|лев)/i.test(o.side || "") ? "L" : /^(r|прав)/i.test(o.side || "") ? "R" : "";
    o.images = o.images ? o.images.split(/[\s|]+/).filter(Boolean) : [];
    o.status = /скры|hidden/i.test(o.status || "") ? "hidden" : "active";
    return o;
  }).filter(o => o.title);
}
const toCSV = rows => "﻿" + rows.map(r => r.map(c => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\n");
const download = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; a.click(); };

function imp(m) {
  m.innerHTML = `<h1>Импорт и экспорт</h1>
  <div class="panel"><h3 style="margin-top:0">Загрузка товаров из Excel / CSV</h3>
    <p class="note" style="font-size:14px">Сохраните таблицу Excel как «CSV (разделители — точка с запятой)». Первая строка — заголовки: <b>Название; OEM; Марка; Модель; Год с; Год по; Категория; Сторона; Состояние; Цена; Старая цена; ${CITIES.join("; ")}; Описание; Фото</b>. Категории — по-русски (Бамперы, Фары…), состояние — «Новый», «Б/у» или «Аналог». В колонку «Фото» можно вставить ссылки на картинки через пробел.</p>
    <div class="bar"><button class="btn sm ghost" id="tpl">Скачать шаблон</button><select id="mode"><option value="upsert">Обновить по OEM (цены и остатки), новые — добавить</option><option value="add">Только добавить все строки</option><option value="replace">Заменить весь каталог</option></select></div>
    <label class="drop" id="drop"><input type="file" accept=".csv,text/csv" hidden id="cf"><b>Выберите CSV-файл</b> или перетащите сюда</label>
    <div id="prev"></div></div>
  <div class="panel"><h3 style="margin-top:0">Экспорт</h3><p class="note" style="font-size:14px">Весь каталог в CSV — откроется в Excel.</p><button class="btn sm dark" id="exp">Скачать каталог (CSV)</button> <button class="btn sm ghost" id="seed2">Загрузить демо-товары</button></div>`;
  $("#tpl").onclick = () => download("shablon-tovarov.csv", toCSV([["Название", "OEM", "Марка", "Модель", "Год с", "Год по", "Категория", "Сторона", "Состояние", "Цена", "Старая цена", ...CITIES, "Описание", "Фото"], ["Бампер передний Hyundai Tucson 2021-2024", "86511-N9000", "Hyundai", "Tucson", "2021", "2024", "Бамперы", "", "Новый", "245000", "", "2", "1", "0", "0", "1", "Оригинал, Корея", ""]]));
  $("#exp").onclick = async () => { const d = await api("/export"); download("katalog.csv", toCSV([["ID", "Название", "OEM", "Марка", "Модель", "Год с", "Год по", "Категория", "Сторона", "Состояние", "Цена", "Старая цена", ...CITIES, "Описание", "Фото", "Статус"], ...d.map(p => [p.id, p.title, p.oem, p.brand, p.model, p.year_from, p.year_to, CAT[p.category], p.side, COND[p.condition]?.[0], p.price, p.old_price, ...CITIES.map(c => p.stock[c] || 0), p.description, p.images.filter(x => /^https?:/.test(x)).join(" "), p.status === "hidden" ? "Скрыт" : ""])])); };
  $("#seed2").onclick = seedDemo;
  const drop = $("#drop");
  drop.ondragover = e => { e.preventDefault(); drop.style.borderColor = "var(--accent)"; };
  drop.ondrop = e => { e.preventDefault(); handle(e.dataTransfer.files[0]); };
  $("#cf").onchange = e => handle(e.target.files[0]);
  async function handle(f) {
    if (!f) return;
    let text = await f.text(); if (text.includes("�")) text = new TextDecoder("windows-1251").decode(await f.arrayBuffer());
    const items = rowsToProducts(parseCSV(text));
    $("#prev").innerHTML = `<p style="margin:14px 0 8px"><b>Найдено товаров: ${items.length}</b></p><div class="tw" style="max-height:300px"><table class="t"><tr><th>Название</th><th>OEM</th><th>Модель</th><th>Категория</th><th>Состояние</th><th>Цена</th></tr>${items.slice(0, 30).map(p => `<tr><td>${esc(p.title)}</td><td>${esc(p.oem)}</td><td>${esc(p.brand)} ${esc(p.model)}</td><td>${CAT[p.category]}</td><td>${COND[p.condition][0]}</td><td>${money(p.price)}</td></tr>`).join("")}</table></div>${items.length > 30 ? `<p class="note">…и ещё ${items.length - 30}</p>` : ""}<button class="btn" id="go" style="margin-top:12px">Импортировать ${items.length}</button>`;
    $("#go").onclick = async () => {
      const mode = $("#mode").value;
      if (mode === "replace" && !confirm("Удалить весь текущий каталог и загрузить новый?")) return;
      $("#go").disabled = true; let added = 0, updated = 0;
      for (let i = 0; i < items.length; i += 400) {
        $("#go").textContent = `Загрузка… ${Math.min(i + 400, items.length)} / ${items.length}`;
        const r = await api("/import", { method: "POST", body: { rows: items.slice(i, i + 400), mode: i === 0 ? mode : mode === "replace" ? "add" : mode } });
        added += r.added; updated += r.updated;
      }
      toast(`Готово: добавлено ${added}, обновлено ${updated}`); $("#go").textContent = `Готово: +${added}, обновлено ${updated}`;
    };
  }
}

// ---------- настройки ----------
async function settings(m) {
  const s = await api("/settings");
  let cities; try { cities = JSON.parse(s.cities); } catch { cities = CITIES.map((n, i) => ({ name: n, addr: "", phone: "", main: i === 0 })); }
  const F = (k, t, ph = "", type = "input") => `<div class="fld"><label>${t}</label>${type === "ta" ? `<textarea name="${k}" placeholder="${esc(ph)}">${esc(s[k] || "")}</textarea>` : `<input name="${k}" value="${esc(s[k] || "")}" placeholder="${esc(ph)}">`}</div>`;
  m.innerHTML = `<h1>Настройки сайта</h1><form id="sf">
  <div class="panel"><h3 style="margin-top:0">Магазин</h3>
    <div class="g2">${F("shop_name", "Название магазина", "Auto Parts Store")}${F("shop_tagline", "Подпись под логотипом", "Магазин запчастей")}</div>
    <div class="fld"><label>Логотип</label><div style="display:flex;gap:12px;align-items:center"><div id="lg" style="height:48px;min-width:48px;background:var(--bg);border-radius:10px;display:grid;place-items:center;padding:4px">${s.logo_url ? `<img src="${esc(imgUrl(s.logo_url))}" style="height:40px">` : '<small class="note">нет</small>'}</div><label class="btn sm ghost">Загрузить<input type="file" accept="image/*" hidden id="lf"></label><button type="button" class="btn sm ghost" id="lrm">Убрать</button><input type="hidden" name="logo_url" value="${esc(s.logo_url || "")}"></div></div>
    <div class="g3">${F("phone", "Телефон", "+7 701 802 6661")}${F("whatsapp", "WhatsApp (только цифры)", "77018026661")}${F("instagram", "Instagram", "@shop")}</div></div>
  <div class="panel"><h3 style="margin-top:0">Главная страница</h3>
    ${F("hero_title", "Заголовок (можно &lt;em&gt;выделение&lt;/em&gt;)", "Запчасти <em>Hyundai</em> и <em>Kia</em> — оригинал из Кореи")}${F("hero_text", "Подзаголовок", "", "ta")}${F("delivery", "Доставка и оплата", "", "ta")}</div>
  <div class="panel"><h3 style="margin-top:0">Склады</h3><div id="cl">${cities.map((c, i) => `<div class="g3" style="grid-template-columns:1fr 2fr 1fr auto;align-items:end;margin-bottom:8px" data-city><div class="fld" style="margin:0"><label>Город</label><input data-k="name" value="${esc(c.name)}"></div><div class="fld" style="margin:0"><label>Адрес</label><input data-k="addr" value="${esc(c.addr || "")}"></div><div class="fld" style="margin:0"><label>Телефон</label><input data-k="phone" value="${esc(c.phone || "")}"></div><label class="ck"><input type="radio" name="main" ${c.main ? "checked" : ""}>Центр.</label></div>`).join("")}</div></div>
  <button class="btn">Сохранить настройки</button></form>
  <div class="panel" style="margin-top:16px"><h3 style="margin-top:0">Уведомления в Telegram</h3><p class="note" style="font-size:14px">Чтобы заказы и заявки приходили в Telegram, в Cloudflare → Pages → проект → Settings → Variables добавьте <b>TG_TOKEN</b> (токен бота от @BotFather) и <b>TG_CHAT</b> (ID чата или группы).</p></div>`;
  $("#lf").onchange = async e => { const id = await upload(e.target.files[0]); $("[name=logo_url]").value = id; $("#lg").innerHTML = `<img src="${imgUrl(id)}" style="height:40px">`; };
  $("#lrm").onclick = () => { $("[name=logo_url]").value = ""; $("#lg").innerHTML = '<small class="note">нет</small>'; };
  $("#sf").onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); delete d.main;
    d.cities = JSON.stringify($$("[data-city]").map(r => ({ name: $("[data-k=name]", r).value, addr: $("[data-k=addr]", r).value, phone: $("[data-k=phone]", r).value, main: $("[type=radio]", r).checked })).filter(c => c.name));
    await api("/settings", { method: "PUT", body: d }); toast("Настройки сохранены");
  };
}

TOKEN ? shell() : login();
