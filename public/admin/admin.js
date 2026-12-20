import { COND, LOC_KIND, icon, ICON_KEYS } from "/assets/consts.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => (Number(n) || 0).toLocaleString("ru-RU") + " ₸";
const imgUrl = s => !s ? "" : /^(https?:|\/|data:)/.test(s) ? s : "/api/img/" + s;
const root = $("#root");
let TOKEN = localStorage.getItem("aps_adm") || "", ME = null, CAN = {}, R = null;

function toast(t, bad) { const el = $("#toast"); el.textContent = t; el.style.background = bad ? "var(--err)" : ""; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2800); }
async function api(path, opts = {}) {
  const r = await fetch("/api/admin" + path, { ...opts, headers: { "content-type": "application/json", authorization: "Bearer " + TOKEN }, body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body });
  let d = null; try { d = await r.json(); } catch { }
  if (r.status === 401 && path !== "/login") { TOKEN = ""; localStorage.removeItem("aps_adm"); login("Сессия истекла — войдите снова"); throw new Error("auth"); }
  if (!r.ok) { const m = d?.error || "Ошибка " + r.status; toast(m, true); throw new Error(m); }
  return d;
}
const refs = async (force) => (R && !force) ? R : (R = await api("/refs"));
const own = () => R.locations.filter(l => l.kind === "store" || l.kind === "warehouse");
const targets = () => R.locations.filter(l => l.kind !== "partner"); // куда можно загружать остатки (свои + склад поставщика)
const B = id => R.brands.find(x => x.id == id), Mo = id => R.models.find(x => x.id == id), G = id => R.generations.find(x => x.id == id), C = id => R.categories.find(x => x.id == id);
const groups = () => R.categories.filter(c => !c.parent_id), subs = g => R.categories.filter(c => c.parent_id == g);
const catOptions = (sel) => groups().map(g => `<optgroup label="${esc(g.name)}">${subs(g.id).map(s => `<option value="${s.id}" ${s.id == sel ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup>`).join("");

// ---------- вход ----------
function login(msg) {
  root.innerHTML = `<div class="login"><form class="box" id="lf">
    <div class="brand" style="margin-bottom:20px;color:var(--ink)"><img src="/assets/logo-mark-dark.png" style="width:36px"><b>AUTO PARTS STORE</b></div>
    <div class="fld"><label>Логин</label><input name="login" autocomplete="username" placeholder="owner — для владельца"></div>
    <div class="fld"><label>Пароль</label><input type="password" name="password" required autocomplete="current-password"></div>
    <button class="btn block">Войти</button><p class="note" id="lmsg">${esc(msg || "")}</p></form></div>`;
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    try { const d = await api("/login", { method: "POST", body: { login: e.target.login.value, password: e.target.password.value } }); TOKEN = d.token; localStorage.setItem("aps_adm", TOKEN); start(); }
    catch (er) { $("#lmsg").textContent = er.message; }
  };
}
async function start() {
  try { const d = await api("/me"); ME = d.user; CAN = d.can; ME.roleName = d.roles[ME.role]; await refs(true); shell(); }
  catch (e) { if (e.message !== "auth") login(e.message); }
}

// ---------- каркас ----------
const NAV = [["dash", "Обзор", "parts"], ["parts", "Товары", "parts"], ["orders", "Заказы", "leads"], ["leads", "Заявки", "leads"], ["chats", "Чаты Авито", "leads"], ["cars", "Марки и модели", "refs"], ["cats", "Категории", "refs"], ["locs", "Магазины и партнёры", "locations"], ["import", "Импорт / экспорт", "parts_edit"], ["market", "Авито и Дром", "settings"], ["users", "Сотрудники", "users"], ["settings", "Настройки сайта", "settings"]];
function shell() {
  root.innerHTML = `<div class="mob-top"><button class="icon-btn" id="mb" style="border-color:#333"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 8h16M4 16h16"/></svg></button><b>Админ-панель</b></div>
  <div class="adm"><aside class="side" id="side"><div class="brand"><img src="/assets/logo-mark-white.png" style="width:30px"><b style="font-size:13px">AUTO PARTS STORE</b></div>
    ${NAV.filter(n => CAN[n[2]]).map(([k, t]) => `<a data-nav="${k}">${t}<span class="n hide" id="n-${k}"></span></a>`).join("")}
    <span class="sp"></span><a href="/" target="_blank">Открыть сайт ↗</a><a id="logout">Выйти</a>
    <div class="me"><b>${esc(ME.name || ME.login)}</b>${esc(ME.roleName)}</div></aside>
  <main class="main" id="main"></main></div>`;
  $$("[data-nav]").forEach(a => a.onclick = () => { location.hash = a.dataset.nav; });
  $("#logout").onclick = () => { localStorage.removeItem("aps_adm"); TOKEN = ""; login(); };
  $("#mb").onclick = () => $("#side").classList.toggle("on");
  onhashchange = nav; nav(); counters();
}
async function counters() {
  if (!CAN.leads) return;
  try { const s = await api("/stats"); [["orders", s.orders.fresh], ["leads", s.leads.fresh]].forEach(([k, n]) => { const el = $("#n-" + k); if (el) { el.textContent = n; el.classList.toggle("hide", !n); } }); } catch { }
}
function nav() {
  const first = NAV.find(n => CAN[n[2]])?.[0] || "dash";
  let k = location.hash.slice(1) || first; if (!NAV.find(n => n[0] === k && CAN[n[2]])) k = first;
  $$("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === k));
  $("#side").classList.remove("on");
  ({ dash, parts, orders: m => leads(m, "orders"), leads: m => leads(m, "leads"), cars, cats, locs, import: imp, market, chats, users, settings }[k])($("#main"));
}

// ---------- обзор ----------
async function dash(m) {
  m.innerHTML = `<h1>Обзор</h1><div class="kpis" id="k"></div><div class="g2"><div class="pnl"><h3>Популярные товары</h3><div id="top"></div></div><div class="pnl"><h3>Новые заявки</h3><div id="ll"></div></div></div>`;
  const s = await api("/stats");
  $("#k").innerHTML = [["Товаров на сайте", s.parts.active || 0], ["В наличии", s.parts.instock || 0], ["Новый оригинал / б/у", `${s.parts.nnew || 0} / ${s.parts.nused || 0}`], ["Новых заказов", s.orders.fresh || 0], ["Новых заявок", s.leads.fresh || 0], ["Всего заказов", s.orders.n], ["Всего заявок", s.leads.n], ["Всего позиций", s.parts.n]].map(([t, v]) => `<div class="kpi"><small>${t}</small><b>${v}</b></div>`).join("");
  $("#top").innerHTML = s.top.filter(x => x.views).map(p => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"><span class="lnk" data-edit="${p.id}">${esc(p.title)}</span><b>${p.views}</b></div>`).join("") || '<p class="note">Пока нет просмотров</p>';
  $$("[data-edit]", m).forEach(b => b.onclick = () => editPart(+b.dataset.edit));
  if (CAN.leads) { const l = await api("/leads?status=new"); $("#ll").innerHTML = l.items.slice(0, 6).map(x => `<div style="padding:7px 0;border-bottom:1px solid var(--line)"><b>${LK[x.kind]}</b> · ${esc(x.phone)} · <span class="note">${esc(x.created_at?.slice(0, 16))}</span></div>`).join("") || '<p class="note">Новых заявок нет</p>'; }
  if (!s.parts.n && CAN.parts_edit) m.insertAdjacentHTML("afterbegin", `<div class="pnl" style="background:var(--ink);color:#fff"><b>Каталог пуст.</b> Добавьте первые товары: <span class="lnk" style="color:#fff;text-decoration:underline" id="go-add">вручную</span> или <a href="#import" style="text-decoration:underline">загрузите таблицу Excel/CSV</a>. Пока товаров нет, покупатели видят формы запроса по VIN и артикулам.</div>`);
  $("#go-add")?.addEventListener("click", () => editPart(null));
}

// ---------- товары ----------
let PF = { page: 1 }, SEL = new Set();
async function parts(m) {
  m.innerHTML = `<h1>Товары <span class="sp"></span>${CAN.parts_edit ? '<button class="btn sm" id="add">+ Добавить товар</button>' : ""}</h1>
  <div class="pnl"><div class="bar">
    <input type="search" id="q" placeholder="Поиск по названию или OEM" value="${esc(PF.q || "")}">
    <select id="fb"><option value="">Все марки</option>${R.brands.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join("")}</select>
    <select id="fm"></select>
    <select id="fc"><option value="">Все категории</option>${groups().map(g => `<option value="${g.slug}">${esc(g.name)}</option>${subs(g.id).map(s => `<option value="${s.slug}">— ${esc(s.name)}</option>`).join("")}`).join("")}</select>
    <select id="fq"><option value="">Любое качество</option><option value="new">Новый оригинал</option><option value="used">Оригинал б/у</option></select>
    <select id="fs"><option value="">Любой статус</option><option value="active">На сайте</option><option value="hidden">Скрыт</option></select>
  </div>
  ${CAN.parts_edit ? `<div class="bar hide" id="bulk"><b id="bn"></b><button class="btn sm line-d" data-b="show">Показать</button><button class="btn sm line-d" data-b="hide">Скрыть</button><button class="btn sm line-d" data-b="pct">Цена ±%</button><button class="btn sm line-d" data-b="del" style="color:var(--err)">Удалить</button></div>` : ""}
  <div class="tw"><table class="t"><thead><tr><th><input type="checkbox" id="all" style="width:auto"></th><th></th><th>Название</th><th class="hm">OEM</th><th class="hm">Качество</th><th>Цена</th><th class="hm">Наличие</th><th>Статус</th></tr></thead><tbody id="tb"></tbody></table></div>
  <div class="pager" id="pg"></div></div>`;
  const fm = () => $("#fm").innerHTML = '<option value="">Все модели</option>' + R.models.filter(x => !PF.brand || x.brand_id == PF.brand).map(x => `<option value="${x.id}" ${x.id == PF.model ? "selected" : ""}>${esc(B(x.brand_id)?.name)} ${esc(x.name)}</option>`).join("");
  $("#fb").value = PF.brand || ""; fm(); $("#fc").value = PF.cat || ""; $("#fq").value = PF.cond || ""; $("#fs").value = PF.status || "";
  const upd = (k, v) => { PF[k] = v; PF.page = 1; if (k === "brand") { PF.model = ""; fm(); } load(); };
  let t; $("#q").oninput = e => { clearTimeout(t); t = setTimeout(() => upd("q", e.target.value.trim()), 300); };
  $("#fb").onchange = e => upd("brand", e.target.value); $("#fm").onchange = e => upd("model", e.target.value);
  $("#fc").onchange = e => upd("cat", e.target.value); $("#fq").onchange = e => upd("cond", e.target.value); $("#fs").onchange = e => upd("status", e.target.value);
  $("#add")?.addEventListener("click", () => editPart(null, load));
  $("#all").onchange = e => { $$("[data-sel]").forEach(c => { c.checked = e.target.checked; e.target.checked ? SEL.add(+c.dataset.sel) : SEL.delete(+c.dataset.sel); }); bulkBar(); };
  $$("[data-b]").forEach(b => b.onclick = async () => {
    const ids = [...SEL], a = b.dataset.b; let body;
    if (a === "del") { if (!confirm(`Удалить ${ids.length} товаров? Это нельзя отменить.`)) return; body = { ids, action: "delete" }; }
    else if (a === "pct") { const v = prompt("На сколько процентов изменить цену? Например 10 или -5"); if (!v) return; body = { ids, action: "price_pct", value: +v.replace(",", ".") }; }
    else body = { ids, action: "status", value: a === "hide" ? "hidden" : "active" };
    await api("/parts/bulk", { method: "POST", body }); SEL.clear(); toast("Готово"); load();
  });
  const bulkBar = () => { const b = $("#bulk"); if (!b) return; b.classList.toggle("hide", !SEL.size); $("#bn").textContent = "Выбрано: " + SEL.size; };
  async function load() {
    const d = await api("/parts?" + new URLSearchParams(Object.entries({ ...PF, per: 50 }).filter(([, v]) => v)));
    $("#tb").innerHTML = d.items.map(p => `<tr><td><input type="checkbox" data-sel="${p.id}" ${SEL.has(p.id) ? "checked" : ""} style="width:auto"></td>
      <td>${p.images[0] ? `<img class="thumb" src="${esc(imgUrl(p.images[0]))}">` : `<span class="thumb">${icon("other")}</span>`}</td>
      <td><span class="lnk" data-edit="${p.id}">${esc(p.title)}</span><div class="note" style="margin:2px 0 0">${esc([B(p.brand_id)?.name, Mo(p.model_id)?.name, G(p.generation_id)?.name].filter(Boolean).join(" "))} · ${esc(C(p.category_id)?.name || "без категории")}</div></td>
      <td class="hm mono" style="font-size:13px">${esc(p.oem)}</td><td class="hm">${p.condition === "new" ? "Новый" : "Б/у"}</td>
      <td><b>${p.price ? money(p.price) : "по запросу"}</b></td><td class="hm">${p.qty_total ? p.qty_total + " шт." : "под заказ"}</td><td><span class="st ${p.status}">${p.status === "active" ? "На сайте" : "Скрыт"}</span></td></tr>`).join("") || `<tr><td colspan="8" style="text-align:center;padding:34px;color:var(--muted)">Товаров нет</td></tr>`;
    $$("[data-edit]").forEach(b => b.onclick = () => editPart(+b.dataset.edit, load));
    $$("[data-sel]").forEach(c => c.onchange = () => { c.checked ? SEL.add(+c.dataset.sel) : SEL.delete(+c.dataset.sel); bulkBar(); });
    bulkBar();
    const pages = Math.ceil(d.total / 50);
    $("#pg").innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => i + 1).filter(n => n === 1 || n === pages || Math.abs(n - PF.page) < 3).map(n => `<button class="${n === PF.page ? "on" : ""}" data-p="${n}">${n}</button>`).join("") : `<span class="note">Всего: ${d.total}</span>`;
    $$("[data-p]").forEach(b => b.onclick = () => { PF.page = +b.dataset.p; load(); });
  }
  load();
}

// Сжатие фото: через <img> (работает в Safari/iPhone и Яндекс Браузере на iOS), JPEG поддерживается везде
let WEBP; const webpOk = () => WEBP ??= (() => { try { const c = document.createElement("canvas"); c.width = c.height = 2; return c.toDataURL("image/webp").startsWith("data:image/webp"); } catch { return false; } })();
function loadImg(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("Не удалось открыть фото. Попробуйте другой файл (JPG или PNG).")); };
    im.src = u;
  });
}
const readAsDataURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error("Не удалось прочитать файл")); r.readAsDataURL(f); });
async function compress(file, max = 1600) {
  let im;
  try { im = await loadImg(file); }
  catch (e) { if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 1.4e6) return { data: await readAsDataURL(file), mime: file.type }; throw e; }
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height);
  const type = "image/jpeg"; // JPEG принимают Авито, Дром и все браузеры
  let q = .85, url; do { url = c.toDataURL(type, q); q -= .1; } while (url.length > 1.4e6 && q > .35);
  c.width = c.height = 0; // освободить память (важно на iPhone)
  if (!url || url.length < 100) throw new Error("Браузер не смог обработать фото");
  return { data: url, mime: url.slice(5, url.indexOf(";")) };
}
// Отправка фото файлом (Blob), с одной повторной попыткой при сбое сети/сервера
async function sendImg(d) {
  const blob = await (await fetch(d.data)).blob();
  for (let i = 0; ; i++) {
    try {
      const r = await fetch("/api/admin/images", { method: "POST", headers: { "content-type": d.mime, authorization: "Bearer " + TOKEN }, body: blob });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.id) return j.id;
      if (i >= 1 || r.status < 500) throw new Error(j?.error || "Ошибка сервера " + r.status);
    } catch (e) { if (i >= 1) throw e; }
    await new Promise(r => setTimeout(r, 1200));
  }
}
const upload = async f => sendImg(await compress(f));

async function editPart(id, after) {
  const p = id ? await api("/parts/" + id) : { brand_id: R.brands[0]?.id, condition: "new", stock: {}, images: [], status: "active" };
  const ro = !CAN.parts_edit; // менеджер: только цена и наличие
  const w = document.createElement("div"); w.className = "mdl"; let imgs = [...(p.images || [])];
  w.innerHTML = `<form class="pn ${ro ? "ro-mode" : ""}" id="pf">
    <h2>${id ? "Товар №" + id : "Новый товар"}<span class="sp"></span><button type="button" class="btn sm line-d" id="x">Закрыть</button></h2>
    ${ro ? '<p class="note" style="margin-top:-8px">Ваша роль может менять только цену и наличие.</p>' : ""}
    <div class="${ro ? "ro" : ""}">
    <div class="fld"><label>Название *</label><input name="title" required value="${esc(p.title || "")}" placeholder="Капот Hyundai Tucson NX4"></div>
    <div class="g2"><div class="fld"><label>OEM-артикул</label><input name="oem" class="mono" value="${esc(p.oem || "")}" placeholder="66400-N9000"></div>
      <div class="fld"><label>Качество *</label><select name="condition">${Object.entries(COND).map(([k, v]) => `<option value="${k}" ${k === p.condition ? "selected" : ""}>${v.label}</option>`).join("")}</select></div></div>
    <div class="g3"><div class="fld"><label>Марка</label><select name="brand_id" id="eb">${R.brands.map(b => `<option value="${b.id}" ${b.id == p.brand_id ? "selected" : ""}>${esc(b.name)}</option>`).join("")}</select></div>
      <div class="fld"><label>Модель</label><select name="model_id" id="em"></select></div>
      <div class="fld"><label>Поколение</label><select name="generation_id" id="eg"></select></div></div>
    <div class="g3"><div class="fld"><label>Год с</label><input name="year_from" type="number" min="1990" max="2100" value="${p.year_from || ""}" placeholder="по поколению"></div><div class="fld"><label>Год по</label><input name="year_to" type="number" min="1990" max="2100" value="${p.year_to || ""}" placeholder="по поколению"></div>
      <div class="fld"><label>Категория</label><select name="category_id"><option value="">— выберите —</option>${catOptions(p.category_id)}</select></div></div>
    <div class="fld" style="background:#f6f6f4;padding:14px;border-radius:12px"><label class="ck"><input type="checkbox" name="compat_verified" ${p.compat_verified ? "checked" : ""}>Совместимость проверена по каталогу производителя</label>
      <span class="help">Без галочки покупатель увидит предупреждение «Совместимость не подтверждена — уточните по VIN».</span>
      <input name="compat_note" value="${esc(p.compat_note || "")}" placeholder="Примечание: например, только для 2.0 MPI, без омывателя фар" style="margin-top:6px"></div>
    </div>
    <div class="g4"><div class="fld"><label>Сторона Л/П</label><select name="lr"><option value="">—</option><option value="L" ${p.lr === "L" ? "selected" : ""}>Левая</option><option value="R" ${p.lr === "R" ? "selected" : ""}>Правая</option></select></div>
      <div class="fld"><label>Перед/зад</label><select name="fr"><option value="">—</option><option value="F" ${p.fr === "F" ? "selected" : ""}>Передняя</option><option value="R" ${p.fr === "R" ? "selected" : ""}>Задняя</option></select></div>
      <div class="fld"><label>Верх/низ</label><select name="ud"><option value="">—</option><option value="U" ${p.ud === "U" ? "selected" : ""}>Верхняя</option><option value="D" ${p.ud === "D" ? "selected" : ""}>Нижняя</option></select></div>
      <div class="fld"><label>Цвет</label><input name="color" value="${esc(p.color || "")}"></div></div>
    <div class="fld"><label>Номера замен (другие оригинальные OEM этой же детали, через запятую)</label><input name="cross_oem" class="mono" value="${esc(p.cross_oem || "")}"></div>
    <div class="fld" style="display:flex;gap:18px;flex-wrap:wrap;flex-direction:row"><label class="ck"><input type="checkbox" name="export_avito" ${p.export_avito === 0 ? "" : "checked"}>Выгружать на Авито</label><label class="ck"><input type="checkbox" name="export_drom" ${p.export_drom === 0 ? "" : "checked"}>Выгружать на Дром</label></div>
    <div class="g2"><div class="fld"><label>Цена, ₸ (0 — «цена по запросу»)</label><input name="price" type="number" min="0" value="${p.price || ""}"></div><div class="fld"><label>Статус</label><select name="status" ${ro ? "disabled" : ""}><option value="active">На сайте</option><option value="hidden" ${p.status === "hidden" ? "selected" : ""}>Скрыт</option></select></div></div>
    ${p.sup_qty || p.cost ? `<div class="fld" style="background:#f6f1e6;padding:12px 14px;border-radius:12px"><label>Склад поставщика (из прайса)</label><span>${R.locations.filter(l => l.kind === "supplier" && p.stock?.[l.id]).map(l => `${esc(l.name || l.city)}: ${p.stock[l.id]} шт., перемещение в магазин ${l.lead_days || "?"} дн.`).join("; ") || "нет в наличии у поставщика"}${p.cost ? ` · цена в прайсе ${money(p.cost)}` : ""}${p.price_src === "sup" ? " · цена считается по наценке" : p.price_src === "manual" ? " · цена задана вручную" : ""}</span></div>` : ""}
    <div class="fld"><label>Наличие по собственным точкам, шт. (пусто — «под заказ»)</label><div class="g4">${own().map(l => `<div><small style="color:var(--muted);font-weight:600">${esc(l.city)} · ${LOC_KIND[l.kind].toLowerCase()}</small><input type="number" min="0" data-stock="${l.id}" value="${p.stock?.[l.id] || ""}" style="border:1px solid var(--line);border-radius:10px;padding:10px;width:100%"></div>`).join("")}</div></div>
    <div class="${ro ? "ro" : ""}">
    <div class="fld"><label>Фотографии (первое — главное; перетаскивайте для порядка)</label><div class="imgs" id="imgs"></div><span class="help" id="up-st"></span></div>
    <div class="fld"><label>Описание</label><textarea name="description" placeholder="Состояние, комплектность, особенности">${esc(p.description || "")}</textarea></div></div>
    <div class="foot"><button class="btn">Сохранить</button>${id && !ro ? `<button type="button" class="btn line-d" id="dup">Дублировать</button><span style="flex:1"></span><button type="button" class="btn line-d" id="del" style="color:var(--err)">Удалить</button>` : ""}</div>
  </form>`;
  document.body.appendChild(w);
  const close = () => w.remove(); $("#x", w).onclick = close; w.onclick = e => { if (e.target === w) close(); };
  const fm = (sel) => { const b = $("#eb", w).value; $("#em", w).innerHTML = `<option value="">— модель —</option>` + R.models.filter(x => x.brand_id == b).map(x => `<option value="${x.id}" ${x.id == sel ? "selected" : ""}>${esc(x.name)}</option>`).join(""); };
  const fg = (sel) => { const mm = $("#em", w).value; $("#eg", w).innerHTML = `<option value="">все / по годам</option>` + R.generations.filter(x => x.model_id == mm).map(x => `<option value="${x.id}" ${x.id == sel ? "selected" : ""}>${esc(x.name)} · ${x.year_from}–${x.year_to || "н.в."}</option>`).join(""); };
  fm(p.model_id); fg(p.generation_id);
  $("#eb", w).onchange = () => { fm(); fg(); }; $("#em", w).onchange = () => fg();
  let drag;
  const draw = () => {
    $("#imgs", w).innerHTML = imgs.map((s, i) => `<div class="im" draggable="true" data-i="${i}"><img src="${esc(imgUrl(s))}"><button type="button" data-rm="${i}">×</button>${i ? "" : '<span class="first">Главное</span>'}</div>`).join("") + `<label class="up">+ Фото<input type="file" accept="image/*" multiple hidden id="fi"></label>`;
    $$("[data-rm]", w).forEach(b => b.onclick = () => { imgs.splice(+b.dataset.rm, 1); draw(); });
    $$(".im", w).forEach(el => { el.ondragstart = () => drag = +el.dataset.i; el.ondragover = e => e.preventDefault(); el.ondrop = () => { const [x] = imgs.splice(drag, 1); imgs.splice(+el.dataset.i, 0, x); draw(); }; });
    $("#fi", w).onchange = async e => {
      const fs = [...e.target.files]; if (!fs.length) return;
      const st = $("#up-st", w); let ok = 0, fail = [];
      for (const [i, f] of fs.entries()) {
        st.className = "help"; st.textContent = `Загрузка фото ${i + 1} из ${fs.length}…`;
        try { imgs.push(await upload(f)); ok++; draw(); } catch (er) { fail.push(er.message); }
      }
      const s2 = $("#up-st", w); s2.className = "help" + (fail.length ? " bad" : "");
      s2.textContent = fail.length ? `Загружено ${ok} из ${fs.length}. Ошибка: ${fail[0]}` : `Загружено фото: ${ok}. Не забудьте нажать «Сохранить».`;
    };
  };
  draw();
  const collect = () => { const f = $("#pf", w), d = Object.fromEntries(new FormData(f)); d.compat_verified = f.compat_verified.checked; d.export_avito = f.export_avito.checked; d.export_drom = f.export_drom.checked; d.stock = {}; $$("[data-stock]", w).forEach(i => d.stock[i.dataset.stock] = +i.value || 0); d.images = imgs; if (ro) d.status = p.status; return d; };
  $("#pf", w).onsubmit = async e => { e.preventDefault(); const d = collect(); if (id) await api("/parts/" + id, { method: "PUT", body: d }); else await api("/parts", { method: "POST", body: d }); toast("Сохранено"); close(); after ? after() : nav(); };
  $("#dup", w)?.addEventListener("click", async () => { const d = collect(); d.images = []; d.title += " (копия)"; const r = await api("/parts", { method: "POST", body: d }); toast("Создана копия"); close(); editPart(r.id, after); });
  $("#del", w)?.addEventListener("click", async () => { if (!confirm("Удалить товар без возможности восстановления?")) return; await api("/parts/" + id, { method: "DELETE" }); toast("Удалено"); close(); after ? after() : nav(); });
}

// ---------- заказы и заявки ----------
const LK = { vin: "Подбор по VIN", oem: "Запрос по артикулам", callback: "Обратный звонок", compat: "Уточнить совместимость" };
const STAT = { orders: [["new", "Новый"], ["confirmed", "Подтверждён"], ["shipped", "Отправлен"], ["done", "Выполнен"], ["cancelled", "Отменён"]], leads: [["new", "Новая"], ["work", "В работе"], ["done", "Обработана"], ["cancelled", "Отказ"]] };
async function leads(m, t, f = {}) {
  m.innerHTML = `<h1>${t === "orders" ? "Заказы" : "Заявки"}</h1><div class="pnl"><div class="bar"><select id="ls"><option value="">Все статусы</option>${STAT[t].map(([k, v]) => `<option value="${k}" ${k === f.status ? "selected" : ""}>${v}</option>`).join("")}</select>
    ${t === "leads" ? `<select id="lk"><option value="">Все типы</option>${Object.entries(LK).map(([k, v]) => `<option value="${k}" ${k === f.kind ? "selected" : ""}>${v}</option>`).join("")}</select>` : ""}</div><div class="tw"><table class="t"><tbody id="lt"></tbody></table></div></div>`;
  $("#ls").onchange = e => leads(m, t, { ...f, status: e.target.value }); $("#lk")?.addEventListener("change", e => leads(m, t, { ...f, kind: e.target.value }));
  const d = await api(`/${t}?` + new URLSearchParams(Object.entries(f).filter(([, v]) => v)));
  const waL = ph => "https://wa.me/" + String(ph).replace(/\D/g, "").replace(/^8(\d{10})$/, "7$1");
  $("#lt").innerHTML = d.items.map(x => `<tr>
    <td style="width:120px;vertical-align:top"><b>№${x.id}</b><div class="note" style="margin:2px 0">${esc(x.created_at?.slice(0, 16))}</div>${t === "leads" ? `<span class="st">${LK[x.kind] || x.kind}</span>` : ""}</td>
    <td style="vertical-align:top"><b>${esc(x.name || "Без имени")}</b> · <a class="lnk" href="tel:${esc(x.phone)}">${esc(x.phone)}</a> · <a class="lnk" href="${waL(x.phone)}" target="_blank">WhatsApp</a>
      <div style="font-size:13.5px;margin-top:6px">${t === "orders" ? x.items.map(i => `<div>• <a class="lnk" href="${esc(i.url)}" target="_blank">${esc(i.title)}</a> <span class="mono" style="color:var(--muted)">${esc(i.oem)}</span> × ${i.qty} — ${i.price ? money(i.price * i.qty) : "по запросу"}</div>`).join("") + `<div style="margin-top:4px"><b>Итого: ${money(x.total)}</b> · ${esc([x.country, x.city].filter(Boolean).join(", "))}</div>`
        : `${x.vin ? `<div>VIN: <b class="mono">${esc(x.vin)}</b></div>` : ""}${x.car ? `<div>Авто: ${esc(x.car)}</div>` : ""}${x.items.map(i => `<div>• <span class="mono">${esc(i.oem)}</span> ${esc(i.name)} × ${i.qty}</div>`).join("")}${x.text ? `<div style="white-space:pre-line">${esc(x.text)}</div>` : ""}${x.page ? `<div><a class="lnk" href="${esc(x.page)}" target="_blank">страница</a></div>` : ""}`}
      ${x.comment ? `<div>💬 ${esc(x.comment)}</div>` : ""}</div>
      <input data-note="${x.id}" value="${esc(x.note || "")}" placeholder="Заметка менеджера" style="margin-top:8px;width:100%;border:1px solid var(--line);border-radius:8px;padding:7px 9px"></td>
    <td style="width:170px;vertical-align:top"><select data-st="${x.id}" style="height:38px;border:1px solid var(--line);border-radius:9px;width:100%">${STAT[t].map(([k, v]) => `<option value="${k}" ${k === x.status ? "selected" : ""}>${v}</option>`).join("")}</select></td></tr>`).join("") || `<tr><td style="text-align:center;padding:34px;color:var(--muted)">Пока пусто</td></tr>`;
  const save = async id => { await api(`/${t}/${id}`, { method: "PUT", body: { status: $(`[data-st="${id}"]`).value, note: $(`[data-note="${id}"]`).value } }); toast("Сохранено"); counters(); };
  $$("[data-st]").forEach(s => s.onchange = () => save(s.dataset.st)); $$("[data-note]").forEach(s => s.onchange = () => save(s.dataset.note));
}

// ---------- справочники ----------
async function refSave(t, row, id) { const r = await api(`/ref/${t}${id ? "/" + id : ""}`, { method: id ? "PUT" : "POST", body: row }); await refs(true); toast("Сохранено"); return r; }
async function refDel(t, id) { if (!confirm("Удалить?")) return false; await api(`/ref/${t}/${id}`, { method: "DELETE" }); await refs(true); toast("Удалено"); return true; }
const activeCk = (v) => `<label class="ck" style="font-size:13px"><input type="checkbox" data-k="active" ${v ? "checked" : ""}>видно</label>`;
const rowData = el => { const o = {}; $$("[data-k]", el).forEach(i => o[i.dataset.k] = i.type === "checkbox" ? i.checked : i.value); return o; };

async function cars(m) {
  await refs(true);
  m.innerHTML = `<h1>Марки, модели и поколения</h1><p class="note" style="margin-top:-10px;margin-bottom:16px">Покупатели видят только отмеченные «видно». Годы поколения задают диапазон в подборе (сайт показывает годы с 2015). Модель с товарами удалить нельзя — скройте её.</p><div id="tr"></div>
  <div class="pnl"><h3>Добавить марку</h3><div class="tree-ed"><div class="row" id="nb"><input data-k="name" placeholder="Например: Genesis"><input data-k="sort" type="number" placeholder="порядок" style="width:90px"><button class="btn sm" id="nb-add">Добавить</button></div></div></div>`;
  const draw = () => {
    $("#tr", m).innerHTML = R.brands.map(b => `<div class="pnl tree-ed">
      <div class="row" data-t="brands" data-id="${b.id}"><input data-k="name" class="nm" value="${esc(b.name)}" style="font-size:18px"><input data-k="sort" type="number" value="${b.sort}" style="width:70px" title="порядок">${activeCk(b.active)}<button class="btn sm line-d" data-save>Сохранить</button><button class="btn sm line-d" data-del style="color:var(--err)">Удалить</button></div>
      ${R.models.filter(x => x.brand_id == b.id).map(md => `<div class="m"><div class="row" data-t="models" data-id="${md.id}"><input type="hidden" data-k="brand_id" value="${b.id}"><input data-k="name" class="nm" value="${esc(md.name)}"><input data-k="sort" type="number" value="${md.sort}" style="width:70px">${activeCk(md.active)}<button class="btn sm line-d" data-save>✓</button><button class="btn sm line-d" data-del>×</button></div>
        <div class="m">${R.generations.filter(g => g.model_id == md.id).map(g => `<div class="row" data-t="generations" data-id="${g.id}"><input type="hidden" data-k="model_id" value="${md.id}"><input data-k="name" value="${esc(g.name)}" placeholder="Поколение" style="width:120px"><input data-k="year_from" type="number" value="${g.year_from || ""}" placeholder="с" style="width:80px">–<input data-k="year_to" type="number" value="${g.year_to || ""}" placeholder="н.в." style="width:80px"><input data-k="body" value="${esc(g.body || "")}" placeholder="кузов/модиф." style="width:130px"><input type="hidden" data-k="sort" value="${g.sort}">${activeCk(g.active)}<button class="btn sm line-d" data-save>✓</button><button class="btn sm line-d" data-del>×</button></div>`).join("")}
          <div class="row" data-t="generations" data-new><input type="hidden" data-k="model_id" value="${md.id}"><input data-k="name" placeholder="+ поколение" style="width:120px"><input data-k="year_from" type="number" placeholder="с" style="width:80px">–<input data-k="year_to" type="number" placeholder="н.в." style="width:80px"><button class="btn sm" data-save>Добавить</button></div></div></div>`).join("")}
      <div class="m"><div class="row" data-t="models" data-new><input type="hidden" data-k="brand_id" value="${b.id}"><input data-k="name" placeholder="+ новая модель ${esc(b.name)}" class="nm"><button class="btn sm" data-save>Добавить модель</button></div></div></div>`).join("");
    $$("[data-save]", m).forEach(btn => btn.onclick = async () => { const row = btn.closest(".row"); const d = rowData(row); if (row.dataset.new != null) d.active = true; await refSave(row.dataset.t, d, row.dataset.id); draw(); });
    $$("[data-del]", m).forEach(btn => btn.onclick = async () => { const row = btn.closest(".row"); if (await refDel(row.dataset.t, row.dataset.id)) draw(); });
  };
  draw();
  $("#nb-add", m).onclick = async () => { const d = rowData($("#nb", m)); d.active = true; await refSave("brands", d); cars(m); };
}

async function cats(m) {
  await refs(true);
  m.innerHTML = `<h1>Категории</h1><p class="note" style="margin-top:-10px;margin-bottom:16px">Группы и подкатегории каталога. Товары привязываются к подкатегориям. Адрес (slug) формируется из названия автоматически.</p><div id="ct"></div>
  <div class="pnl"><h3>Новая группа</h3><div class="tree-ed"><div class="row" id="ng"><input data-k="name" placeholder="Название группы" class="nm"><select data-k="icon">${ICON_KEYS.map(k => `<option>${k}</option>`).join("")}</select><button class="btn sm" id="ng-add">Добавить группу</button></div></div></div>`;
  const draw = () => {
    $("#ct", m).innerHTML = groups().map(g => `<div class="pnl tree-ed"><div class="row" data-id="${g.id}"><span style="width:36px;height:36px;border-radius:10px;background:var(--ink);color:#fff;display:grid;place-items:center">${icon(g.icon).replace("<svg", '<svg width="20" height="20"')}</span><input data-k="name" class="nm" value="${esc(g.name)}" style="font-size:17px;min-width:260px"><select data-k="icon">${ICON_KEYS.map(k => `<option ${k === g.icon ? "selected" : ""}>${k}</option>`).join("")}</select><input data-k="sort" type="number" value="${g.sort}" style="width:70px"><input type="hidden" data-k="slug" value="${esc(g.slug)}">${activeCk(g.active)}<button class="btn sm line-d" data-save>Сохранить</button><button class="btn sm line-d" data-del style="color:var(--err)">Удалить</button></div>
      <div class="m">${subs(g.id).map(s => `<div class="row" data-id="${s.id}"><input type="hidden" data-k="parent_id" value="${g.id}"><input data-k="name" value="${esc(s.name)}" style="min-width:260px"><input data-k="sort" type="number" value="${s.sort}" style="width:70px"><input type="hidden" data-k="slug" value="${esc(s.slug)}">${activeCk(s.active)}<button class="btn sm line-d" data-save>✓</button><button class="btn sm line-d" data-del>×</button></div>`).join("")}
      <div class="row" data-new><input type="hidden" data-k="parent_id" value="${g.id}"><input data-k="name" placeholder="+ подкатегория" style="min-width:260px"><button class="btn sm" data-save>Добавить</button></div></div></div>`).join("");
    $$("[data-save]", m).forEach(b => b.onclick = async () => { const row = b.closest(".row"); const d = rowData(row); if (row.dataset.new != null) d.active = true; await refSave("categories", d, row.dataset.id); draw(); });
    $$("[data-del]", m).forEach(b => b.onclick = async () => { if (await refDel("categories", b.closest(".row").dataset.id)) draw(); });
  };
  draw();
  $("#ng-add", m).onclick = async () => { const d = rowData($("#ng", m)); d.active = true; d.sort = groups().length; await refSave("categories", d); cats(m); };
}

async function locs(m) {
  await refs(true);
  m.innerHTML = `<h1>Магазины, склады и партнёры</h1><p class="note" style="margin-top:-10px;margin-bottom:16px">На сайте собственные точки и партнёры показываются раздельно. Наличие товаров ведётся только по собственным магазинам и складам. Не заполняйте адрес, пока он не подтверждён.</p>
  <div class="pnl"><h3>Наценка на цены из прайсов поставщиков</h3><p class="note">У каждого склада поставщика своя наценка. Цена на сайте = цена прайса + %, с округлением до 100 ₸. 0 или пусто — цена как в прайсе. Товары с ценой из ваших остатков или заданной вручную не меняются.</p>
    <div id="mks">${R.locations.filter(l => l.kind === "supplier").map(l => `<div class="bar" style="margin-bottom:8px"><b style="min-width:260px">${esc(l.name || "Склад поставщика")} · ${esc(l.city)}</b><input data-mk="${l.id}" type="number" step="0.1" style="width:110px" placeholder="%" value="${esc(l.markup ?? "")}"><button class="btn sm" data-mkgo="${l.id}">Сохранить и пересчитать</button><span class="note" data-mkmsg="${l.id}"></span></div>`).join("") || '<p class="note">Складов поставщиков нет.</p>'}</div></div>
  <div class="pnl tw"><table class="t"><thead><tr><th>Город</th><th>Тип</th><th>Название</th><th>Адрес</th><th>Телефон</th><th>Часы работы</th><th>Срок перемещения в магазин, дн.</th><th>Порядок</th><th></th><th></th></tr></thead><tbody id="lb"></tbody></table></div>`;
  $$("[data-mkgo]", m).forEach(b => b.onclick = async () => { const id = b.dataset.mkgo, v = $(`[data-mk="${id}"]`, m).value.trim(); b.disabled = true; try { const r = await api("/sup/reprice", { method: "POST", body: { markup: v, loc: id } }); $(`[data-mkmsg="${id}"]`, m).textContent = `Готово: пересчитано ${r.updated}`; toast("Цены пересчитаны"); await refs(true); } finally { b.disabled = false; } });
  const tr = (l = {}) => `<tr data-id="${l.id || ""}"><td><input data-k="city" value="${esc(l.city || "")}" placeholder="Город"></td><td><select data-k="kind">${Object.entries(LOC_KIND).map(([k, v]) => `<option value="${k}" ${k === l.kind ? "selected" : ""}>${v}</option>`).join("")}</select></td>
    <td><input data-k="name" value="${esc(l.name || "")}"></td><td><input data-k="address" value="${esc(l.address || "")}"></td><td><input data-k="phone" value="${esc(l.phone || "")}"></td><td><input data-k="hours" value="${esc(l.hours || "")}"></td><td><input data-k="lead_days" type="number" value="${l.lead_days || ""}" style="width:70px" placeholder="—"></td><td><input data-k="sort" type="number" value="${l.sort ?? ""}" style="width:64px"></td>
    <td>${l.id ? activeCk(l.active) : ""}<input type="hidden" data-k="note" value="${esc(l.note || "")}"></td><td style="white-space:nowrap"><button class="btn sm ${l.id ? "line-d" : ""}" data-save>${l.id ? "✓" : "Добавить"}</button>${l.id ? ' <button class="btn sm line-d" data-del>×</button>' : ""}</td></tr>`;
  const draw = () => {
    $("#lb", m).innerHTML = R.locations.map(tr).join("") + tr({ kind: "partner" });
    $$("[data-save]", m).forEach(b => b.onclick = async () => { const row = b.closest("tr"); const d = rowData(row); if (!row.dataset.id) d.active = true; await refSave("locations", d, row.dataset.id); draw(); });
    $$("[data-del]", m).forEach(b => b.onclick = async () => { if (await refDel("locations", b.closest("tr").dataset.id)) draw(); });
  };
  draw();
}

// ---------- импорт / экспорт ----------
function parseCSV(text) {
  const first = text.split("\n")[0], sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ""; } else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
const lc = s => String(s || "").trim().toLowerCase().replace(/ё/g, "е");
const HEAD = { "название": "title", "наименование": "title", "oem": "oem", "артикул": "oem", "oem-артикул": "oem", "марка": "brand", "модель": "model", "поколение": "gen", "год с": "year_from", "год по": "year_to", "категория": "cat", "подкатегория": "cat", "качество": "cond", "состояние": "cond", "цена": "price", "описание": "description", "фото": "images", "совместимость подтверждена": "verified", "статус": "status", "номера замен": "cross_oem", "цвет": "color" };
function rowsToParts(rows) {
  const locByCity = Object.fromEntries(own().map(l => [lc(l.city), l.id]));
  const head = rows[0].map(h => { const k = lc(h).replace(/^﻿/, ""); return HEAD[k] || (locByCity[k] ? "loc:" + locByCity[k] : k); });
  return rows.slice(1).map((r, n) => {
    const o = { stock: {}, warn: [] }, raw = {};
    head.forEach((h, i) => { const v = (r[i] || "").trim(); if (h.startsWith("loc:")) o.stock[h.slice(4)] = +v || 0; else raw[h] = v; });
    o.title = raw.title; o.oem = raw.oem || ""; o.description = raw.description || ""; o.cross_oem = raw.cross_oem || ""; o.color = raw.color || "";
    const b = R.brands.find(x => lc(x.name) === lc(raw.brand)); if (raw.brand && !b) o.warn.push(`марка «${raw.brand}»`); o.brand_id = b?.id;
    const mm = R.models.find(x => x.brand_id == b?.id && (lc(x.name) === lc(raw.model) || lc(x.name).split(" / ").includes(lc(raw.model)))); if (raw.model && !mm) o.warn.push(`модель «${raw.model}»`); o.model_id = mm?.id;
    const g = R.generations.find(x => x.model_id == mm?.id && lc(x.name).startsWith(lc(raw.gen))); if (raw.gen && !g) o.warn.push(`поколение «${raw.gen}»`); o.generation_id = raw.gen ? g?.id : null;
    const c = R.categories.find(x => x.parent_id && lc(x.name) === lc(raw.cat)); if (raw.cat && !c) o.warn.push(`категория «${raw.cat}»`); o.category_id = c?.id;
    o.year_from = +raw.year_from || null; o.year_to = +raw.year_to || null;
    const cd = lc(raw.cond); o.condition = /б\/?у|с автомоб|used|снят/.test(cd) ? "used" : /нов|new/.test(cd) || !cd ? "new" : null;
    if (!o.condition) { o.warn.push(`качество «${raw.cond}» (допустимо: новый / б/у)`); }
    o.price = +String(raw.price || "").replace(/[^\d]/g, "") || 0;
    o.images = raw.images ? raw.images.split(/[\s|]+/).filter(x => /^https?:/.test(x)) : [];
    o.compat_verified = /^(да|yes|1|\+)/i.test(raw.verified || ""); o.status = /скры|hidden/i.test(raw.status || "") ? "hidden" : "active";
    o.line = n + 2;
    return o;
  }).filter(o => o.title);
}
const toCSV = rows => "﻿" + rows.map(r => r.map(c => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\n");
const download = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; a.click(); };
async function imp(m) {
  await refs(true);
  const H = ["Название", "OEM", "Марка", "Модель", "Поколение", "Год с", "Год по", "Категория", "Качество", "Цена", ...own().map(l => l.city), "Описание", "Фото", "Совместимость подтверждена"];
  m.innerHTML = `<h1>Импорт и экспорт</h1>
  <div class="pnl"><h3>Загрузка товаров из Excel / CSV</h3>
    <p class="note" style="font-size:14px">В Excel: «Сохранить как» → «CSV (разделитель — точка с запятой)». Первая строка — заголовки: <b>${H.join("; ")}</b>.<br>Марка, модель, поколение и категория должны совпадать с названиями в справочниках. Качество — «Новый» или «Б/у». Колонки городов — количество в наличии. Строки с ошибками будут показаны до загрузки.</p>
    <div class="bar"><button class="btn sm line-d" id="tpl">Скачать шаблон</button><select id="mode"><option value="upsert">Обновить цены и наличие по OEM, новые — добавить</option><option value="add">Только добавить все строки</option></select></div>
    <label class="drop" id="drop"><input type="file" accept=".csv,text/csv" hidden id="cf"><b>Выберите CSV-файл</b> или перетащите сюда</label><div id="prev"></div></div>
  <div class="pnl"><h3>Экспорт</h3><p class="note" style="font-size:14px">Весь каталог в CSV — открывается в Excel.</p><button class="btn sm" id="exp">Скачать каталог</button></div>`;
  m.querySelector("h1").insertAdjacentHTML("afterend", sync1cPanel() + photoBulkPanel());
  bindSync1c(m); bindPhotoBulk(m);
  $("#tpl").onclick = () => download("shablon-tovarov.csv", toCSV([H, ["Капот Hyundai Tucson NX4", "66400-N9000", "Hyundai", "Tucson", "NX4", "", "", "Капоты", "Новый", "250000", ...own().map(() => ""), "Оригинал, Корея", "", "да"]]));
  $("#exp").onclick = async () => { const d = await api("/export"); download("katalog.csv", toCSV([["ID", ...H, "Статус"], ...d.map(p => [p.id, p.title, p.oem, B(p.brand_id)?.name, Mo(p.model_id)?.name, G(p.generation_id)?.name, p.year_from, p.year_to, C(p.category_id)?.name, p.condition === "used" ? "Б/у" : "Новый", p.price, ...own().map(l => p.stock[l.id] || 0), p.description, p.images.filter(x => /^https?:/.test(x)).join(" "), p.compat_verified ? "да" : "", p.status === "hidden" ? "Скрыт" : ""])])); };
  const drop = $("#drop");
  drop.ondragover = e => { e.preventDefault(); drop.style.borderColor = "#000"; };
  drop.ondrop = e => { e.preventDefault(); handle(e.dataTransfer.files[0]); };
  $("#cf").onchange = e => handle(e.target.files[0]);
  async function handle(f) {
    if (!f) return;
    let text = await f.text(); if (text.includes("�")) text = new TextDecoder("windows-1251").decode(await f.arrayBuffer());
    const items = rowsToParts(parseCSV(text)), bad = items.filter(i => i.warn.length), good = items.filter(i => !i.warn.length);
    $("#prev").innerHTML = `<p style="margin:16px 0 8px"><b>Строк: ${items.length}</b> · готово к загрузке: ${good.length}${bad.length ? ` · <span style="color:var(--err)">с ошибками: ${bad.length} (не будут загружены)</span>` : ""}</p>
      ${bad.length ? `<div class="pnl" style="background:#fbf2f1;max-height:200px;overflow:auto">${bad.slice(0, 50).map(b => `<div>Строка ${b.line}: ${esc(b.title)} — проверьте: ${b.warn.map(esc).join(", ")}</div>`).join("")}</div>` : ""}
      <div class="tw" style="max-height:300px"><table class="t"><tr><th>Название</th><th>OEM</th><th>Авто</th><th>Категория</th><th>Качество</th><th>Цена</th></tr>${good.slice(0, 30).map(p => `<tr><td>${esc(p.title)}</td><td class="mono">${esc(p.oem)}</td><td>${esc([B(p.brand_id)?.name, Mo(p.model_id)?.name, G(p.generation_id)?.name].filter(Boolean).join(" "))}</td><td>${esc(C(p.category_id)?.name || "—")}</td><td>${p.condition === "new" ? "Новый" : "Б/у"}</td><td>${p.price ? money(p.price) : "по запросу"}</td></tr>`).join("")}</table></div>
      ${good.length ? `<button class="btn" id="go" style="margin-top:14px">Загрузить ${good.length}</button>` : ""}`;
    $("#go")?.addEventListener("click", async () => {
      $("#go").disabled = true; let added = 0, updated = 0;
      for (let i = 0; i < good.length; i += 30) { $("#go").textContent = `Загрузка… ${Math.min(i + 30, good.length)} / ${good.length}`; const r = await api("/import", { method: "POST", body: { rows: good.slice(i, i + 30), mode: $("#mode").value } }); added += r.added; updated += r.updated; }
      $("#go").textContent = `Готово: добавлено ${added}, обновлено ${updated}`; toast("Импорт завершён");
    });
  }
}

// ---------- Авито и Дром ----------
async function market(m) {
  const [s, f] = await Promise.all([api("/settings"), api("/feeds")]);
  const L = k => `${f.base}/api/feeds/${k}?key=${f.key}`;
  const F = (k, t, ph = "", help = "") => `<div class="fld"><label>${t}</label><input name="${k}" value="${esc(s[k] || "")}" placeholder="${esc(ph)}">${help ? `<span class="help">${help}</span>` : ""}</div>`;
  const C = (k, t, def) => `<label class="ck"><input type="checkbox" data-ck="${k}" ${(s[k] ?? def) === "1" ? "checked" : ""}>${t}</label>`;
  const st = x => `<b>${x.total}</b> товаров${x.noPhoto ? ` · без фото: ${x.noPhoto}` : ""}${x.noOem ? ` · без OEM: ${x.noOem}` : ""}`;
  const copy = id => `<button type="button" class="btn sm line-d" data-copy="${id}">Копировать</button>`;
  m.innerHTML = `<h1>Авито и Дром</h1>
  <p class="note" style="margin-top:-10px;margin-bottom:16px">Сайт сам формирует файлы выгрузки из каталога. Площадки забирают их по ссылке и обновляют объявления: изменили цену или наличие в админке — изменится и на площадке. Ссылки секретные, не публикуйте их.</p>
  <div class="g2">
    <div class="pnl"><h3>Авито — автозагрузка</h3><p>${st(f.stat.avito)}</p>
      <div class="fld"><label>Ссылка на XML-фид</label><input readonly id="l-avito" value="${esc(L("avito.xml"))}" class="mono" style="font-size:12px"></div>
      <div class="bar">${copy("l-avito")}<a class="btn sm line-d" href="${esc(L("avito.xml"))}" target="_blank">Открыть</a><a class="btn sm line-d" href="https://www.avito.ru/autoload/documentation" target="_blank">Документация Авито</a></div>
      <ol class="note" style="font-size:13.5px;padding-left:18px;margin:0"><li>Авито → Профессиональные инструменты → Автозагрузка.</li><li>Способ загрузки — «По ссылке», вставьте ссылку выше, задайте расписание.</li><li>После первой загрузки проверьте отчёт Авито: если он укажет на поле с ошибкой, значения категорий меняются ниже без программиста.</li></ol></div>
    <div class="pnl"><h3>Дром — прайс-лист</h3><p>${st(f.stat.drom)}</p>
      <div class="fld"><label>Ссылка на прайс (CSV)</label><input readonly id="l-drom" value="${esc(L("drom.csv"))}" class="mono" style="font-size:12px"></div>
      <div class="bar">${copy("l-drom")}<a class="btn sm" href="${esc(L("drom.csv"))}&dl=1">Скачать прайс</a></div>
      <ol class="note" style="font-size:13.5px;padding-left:18px;margin:0"><li>baza.drom.ru → Личный кабинет → Прайс-листы.</li><li>Загрузите скачанный файл или укажите ссылку, если в кабинете доступна загрузка по ссылке.</li><li>Колонки — по шаблону Дрома (24 поля): артикул, наименование, новый/б.у., марка, модель, кузов, L/R, F/R, цена, наличие, фото, поставщик, ИНН, адрес склада.</li></ol></div>
  </div>
  <form id="mf">
  <div class="pnl"><h3>Цены для площадок</h3><div class="g3">${F("feed_rate", "Курс: сколько ₸ за 1 ₽", "5.6", "Пусто — цены выгружаются в тенге как есть")}${F("feed_markup", "Наценка для площадок, %", "0", "Добавляется к цене сайта до пересчёта")}<div class="fld"><label>Что выгружать</label>${C("feed_only_stock", "Только в наличии", "0")}${C("feed_only_photo", "Только с фото", "0")}${C("feed_only_price", "Только с ценой (без «по запросу»)", "1")}</div></div>
    ${F("feed_footer", "Текст в конце каждого объявления", "Отправляем из Казахстана в Россию с документами. Подбор по VIN — пишите.")}</div>
  <div class="pnl"><h3>Авито — данные объявлений</h3>
    <div class="g3">${F("avito_address", "Адрес (город на Авито)", "Москва", "Обязателен. Укажите город/адрес, от которого показывать объявления")}${F("avito_phone", "Телефон для Авито", s.phone || "+7…")}${F("avito_manager", "Имя менеджера", "AUTO PARTS STORE")}</div>
    <div class="g4">${F("avito_category", "Category", "Запчасти и аксессуары")}${F("avito_goods_type", "GoodsType", "Запчасти")}${F("avito_product_type", "ProductType", "Для автомобилей")}${F("avito_ad_type", "AdType", "Товар приобретен на продажу")}</div>
    <p class="note">Пустые поля — значения по умолчанию (показаны серым). Состояние выгружается как «Новое» / «Б/у», наличие — «В наличии» / «Под заказ».</p></div>
  <div class="pnl"><h3>Дром — данные поставщика</h3><div class="g4">${F("drom_supplier", "Поставщик", "AUTO PARTS STORE")}${F("drom_inn", "ИНН / БИН", "")}${F("drom_address", "Адрес склада", "Шымкент, …")}${F("drom_days", "Срок под заказ, дней", "14")}</div></div>
  <button class="btn">Сохранить настройки выгрузок</button> <button type="button" class="btn line-d" id="newkey">Сменить секретный ключ ссылок</button></form>`;
  m.insertAdjacentHTML("beforeend", `<div class="pnl" style="margin-top:16px" id="api"><h3>Авито API — переписка и отчёты</h3><div id="api-body" class="note">Загрузка…</div></div><div class="pnl" id="rep"><h3>Отчёт автозагрузки Авито</h3><p class="note">Показывает, какие объявления Авито принял, а какие отклонил и почему. Работает после подключения API.</p><button type="button" class="btn sm line-d" id="rep-load">Загрузить последний отчёт</button><div id="rep-body"></div></div>`);
  apiBlock(m);
  $("#rep-load", m).onclick = () => loadReport(m);
  $$("[data-copy]", m).forEach(b => b.onclick = () => { const i = $("#" + b.dataset.copy, m); i.select(); navigator.clipboard?.writeText(i.value); toast("Ссылка скопирована"); });
  $("#mf", m).onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); $$("[data-ck]", m).forEach(c => d[c.dataset.ck] = c.checked ? "1" : "0"); await api("/settings", { method: "PUT", body: d }); toast("Сохранено"); market(m); };
  $("#newkey", m).onclick = async () => { if (!confirm("Старые ссылки перестанут работать — их нужно будет заменить в кабинетах Авито и Дрома. Продолжить?")) return; await api("/feeds/key", { method: "POST" }); market(m); };
}

async function apiBlock(m) {
  const box = $("#api-body", m), st = await api("/avito/status");
  if (st.connected) {
    box.className = ""; box.innerHTML = `<p>✅ Подключён аккаунт <b>${esc(st.name)}</b> (ID ${esc(st.user_id)}, client_id ${esc(st.client_id)}).</p><div class="bar"><a class="btn sm" href="#chats">Открыть чаты</a><button type="button" class="btn sm line-d" id="api-off">Отключить</button></div>`;
    $("#api-off", m).onclick = async () => { if (!confirm("Отключить аккаунт Авито?")) return; await api("/avito/disconnect", { method: "POST" }); apiBlock(m); };
    return;
  }
  box.className = ""; box.innerHTML = `<ol class="note" style="font-size:13.5px;padding-left:18px"><li>Авито → «Для профессионалов» → Интеграции (avito.ru/professionals/api).</li><li>Получите <b>client_id</b> и <b>client_secret</b> приложения с доступом к «Мессенджеру» и «Автозагрузке».</li><li>Вставьте их сюда и нажмите «Подключить». Секрет хранится в зашифрованном виде и больше не показывается.</li></ol>
    <div class="g3"><div class="fld"><label>client_id</label><input id="av-id" autocomplete="off"></div><div class="fld"><label>client_secret</label><input id="av-sec" type="password" autocomplete="new-password"></div><div class="fld"><label>&nbsp;</label><button type="button" class="btn" id="av-go">Подключить</button></div></div>`;
  $("#av-go", m).onclick = async () => { const b = $("#av-go", m); b.disabled = true; try { const r = await api("/avito/connect", { method: "POST", body: { client_id: $("#av-id", m).value.trim(), client_secret: $("#av-sec", m).value.trim() } }); toast("Подключён: " + (r.name || r.user_id)); apiBlock(m); } catch { b.disabled = false; } };
}
const ST_RU = { success: "опубликовано", problem: "с замечаниями", error: "ошибка", not_publish: "не опубликовано", duplicate: "дубль", stopped: "остановлено" };
async function loadReport(m) {
  const box = $("#rep-body", m); box.innerHTML = '<p class="note">Загрузка…</p>';
  try {
    const d = await api("/avito/report");
    if (!d.report) { box.innerHTML = '<p class="note">Отчётов пока нет — Авито ещё не забирал фид.</p>'; return; }
    const r = d.report;
    box.innerHTML = `<p>Отчёт №${esc(r.id)} · ${esc(r.status || "")} · ${esc((r.finished_at || r.started_at || "").replace("T", " ").slice(0, 16))}${r.section_stats ? `<br><span class="note">${esc(JSON.stringify(r.section_stats).slice(0, 300))}</span>` : ""}</p>
      ${d.bad.length ? `<div class="tw"><table class="t"><tr><th>Товар</th><th>Статус</th><th>Причина</th><th></th></tr>${d.bad.map(b => `<tr><td>${b.part_id ? `<span class="lnk" data-edit="${b.part_id}">${esc(b.ad_id)}</span>` : esc(b.ad_id || "—")}</td><td>${esc(ST_RU[b.status] || b.status)}</td><td>${esc([b.detail, ...b.errors].filter(Boolean).join("; ") || "—")}</td><td>${b.url ? `<a class="lnk" href="${esc(b.url)}" target="_blank">Авито ↗</a>` : ""}</td></tr>`).join("")}</table></div>` : '<p>✅ Ошибок нет — все объявления приняты.</p>'}`;
    $$("[data-edit]", box).forEach(b => b.onclick = () => editPart(+b.dataset.edit));
  } catch (e) { box.innerHTML = `<p class="note" style="color:var(--err)">${esc(e.message)}</p>`; }
}

// ---------- чаты Авито ----------
let CHAT_T;
async function chats(m, sel) {
  clearInterval(CHAT_T);
  const st = await api("/avito/status");
  if (!st.connected) { m.innerHTML = `<h1>Чаты Авито</h1><div class="pnl"><p>Аккаунт Авито не подключён.</p>${CAN.settings ? '<a class="btn sm" href="#market">Подключить в «Авито и Дром»</a>' : '<p class="note">Попросите владельца или администратора подключить API Авито.</p>'}</div>`; return; }
  m.innerHTML = `<h1>Чаты Авито <span class="sp"></span><span class="note" style="font-size:13px;font-weight:600">${esc(st.name)}</span><button class="btn sm line-d" id="ch-r">Обновить</button></h1>
    <div class="chatwrap"><div class="pnl chatlist" id="cl"><p class="note">Загрузка…</p></div><div class="pnl chatview" id="cv"><p class="note">Выберите чат слева</p></div></div>`;
  let cur = sel || null;
  const list = async () => {
    try {
      const d = await api("/avito/chats");
      $("#cl", m).innerHTML = d.chats.map(c => `<div class="ci2 ${c.id === cur ? "on" : ""}" data-c="${esc(c.id)}">${c.image ? `<img src="${esc(c.image)}" alt="">` : '<span class="noimg"></span>'}<div><b>${esc(c.user)}</b>${c.unread ? '<i class="dot"></i>' : ""}<small>${esc(c.title)}</small><span>${c.last_out ? "Вы: " : ""}${esc(c.last)}</span></div><time>${fmtT(c.updated)}</time></div>`).join("") || '<p class="note">Чатов пока нет</p>';
      $$("[data-c]", m).forEach(x => x.onclick = () => { cur = x.dataset.c; $$("[data-c]", m).forEach(y => y.classList.toggle("on", y === x)); x.querySelector(".dot")?.remove(); open(cur); });
      const n = d.chats.filter(c => c.unread).length, el = $("#n-chats"); if (el) { el.textContent = n; el.classList.toggle("hide", !n); }
    } catch (e) { $("#cl", m).innerHTML = `<p class="note" style="color:var(--err)">${esc(e.message)}</p>`; }
  };
  const open = async id => {
    const v = $("#cv", m); v.innerHTML = '<p class="note">Загрузка…</p>'; m.querySelector(".chatwrap").classList.add("open");
    try {
      const d = await api("/avito/chats/" + encodeURIComponent(id));
      v.innerHTML = `<div class="chd"><button class="btn sm line-d back">←</button><div><b>${esc(d.item.title || "Чат")}</b><small>${esc(d.item.price)}</small></div>${d.item.url ? `<a class="lnk" href="${esc(d.item.url)}" target="_blank">Объявление ↗</a>` : ""}</div>
        <div class="msgs" id="msgs">${d.messages.map(x => `<div class="msg ${x.out ? "out" : ""}">${x.image ? `<a href="${esc(x.image)}" target="_blank"><img src="${esc(x.image)}" alt=""></a>` : ""}<div>${esc(x.text).replace(/\n/g, "<br>")}</div><time>${fmtT(x.created)}</time></div>`).join("") || '<p class="note">Сообщений нет</p>'}</div>
        <form class="send" id="sf2"><textarea id="tx" placeholder="Сообщение покупателю…" rows="2" maxlength="1000"></textarea><div class="bar" style="margin:6px 0 0"><button type="button" class="btn sm line-d" id="ins">+ Товар из каталога</button><span style="flex:1"></span><button class="btn sm">Отправить</button></div></form>`;
      const ms = $("#msgs", v); ms.scrollTop = ms.scrollHeight;
      $(".back", v).onclick = () => m.querySelector(".chatwrap").classList.remove("open");
      $("#sf2", v).onsubmit = async e => { e.preventDefault(); const t = $("#tx", v).value.trim(); if (!t) return; e.submitter && (e.submitter.disabled = true); try { await api(`/avito/chats/${encodeURIComponent(id)}/send`, { method: "POST", body: { text: t } }); open(id); list(); } catch { e.submitter && (e.submitter.disabled = false); } };
      $("#tx", v).onkeydown = e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("#sf2", v).requestSubmit(); };
      $("#ins", v).onclick = async () => { const q = prompt("Название или OEM детали:"); if (!q) return; const r = await api("/parts?per=5&q=" + encodeURIComponent(q)); if (!r.items.length) return toast("Ничего не найдено"); const p = r.items[0]; $("#tx", v).value += (($("#tx", v).value ? "\n" : "") + `${p.title}${p.oem ? ", OEM " + p.oem : ""}${p.price ? " — " + money(p.price) : ""}${p.qty_total ? ", в наличии" : ", под заказ"}\n${location.origin}/p/${p.id}-${p.slug}`); };
    } catch (e) { v.innerHTML = `<p class="note" style="color:var(--err)">${esc(e.message)}</p>`; }
  };
  $("#ch-r", m).onclick = () => { list(); if (cur) open(cur); };
  await list(); if (cur) open(cur);
  CHAT_T = setInterval(() => { if (location.hash === "#chats" && !document.hidden) list(); else if (location.hash !== "#chats") clearInterval(CHAT_T); }, 45000);
}
function fmtT(t) { if (!t) return ""; const d = new Date(+t > 1e12 ? +t : +t * 1000); if (isNaN(d)) return ""; const now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }); }

// ---------- Excel (.xlsx) без библиотек: распаковка ZIP и чтение листа ----------
async function readXlsx(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Это не файл Excel (.xlsx). Сохраните отчёт из 1С в формате Excel 2007+ (.xlsx).");
  const n = dv.getUint16(eocd + 10, true); let off = dv.getUint32(eocd + 16, true); const files = {};
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
    const name = new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nl));
    files[name] = { method, csize, lho }; off += 46 + nl + el + cl;
  }
  const get = async name => {
    const f = files[name]; if (!f) return null;
    const ds = f.lho + 30 + dv.getUint16(f.lho + 26, true) + dv.getUint16(f.lho + 28, true), raw = buf.subarray(ds, ds + f.csize);
    if (f.method === 0) return new TextDecoder().decode(raw);
    return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  };
  const P = x => new DOMParser().parseFromString(x, "application/xml");
  const ss = []; const sx = await get("xl/sharedStrings.xml");
  if (sx) for (const si of P(sx).getElementsByTagName("si")) ss.push([...si.getElementsByTagName("t")].map(t => t.textContent).join(""));
  const sheet = Object.keys(files).filter(f => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)))[0];
  if (!sheet) throw new Error("В файле нет листов");
  const doc = P(await get(sheet)), col = r => { let c = 0; for (const ch of r.replace(/\d+/g, "")) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  const rows = [];
  for (const row of doc.getElementsByTagName("row")) {
    const arr = []; for (const c of row.getElementsByTagName("c")) {
      const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0]?.textContent;
      arr[col(c.getAttribute("r"))] = t === "s" ? ss[+v] : t === "inlineStr" ? [...c.getElementsByTagName("t")].map(x => x.textContent).join("") : t === "str" || t === "b" ? v : v != null && v !== "" && !isNaN(v) ? +v : v;
    }
    rows[+row.getAttribute("r") - 1] = arr;
  }
  return Array.from(rows, r => Array.from(r || [], x => x ?? ""));
}

// ---------- Остатки из 1С ----------
// Склад сайта для склада из файла: Kia-прайс (ULEX / KIA) → склад поставщика Kia, другой прайс → склад Hyundai, остатки → ваш склад
const guessWh = (w, isPrice) => { const sups = targets().filter(x => x.kind === "supplier"); if (/ULEX|KIA|КИА/i.test(w || "")) { const k = sups.find(x => /kia|киа/i.test(x.name || "")); if (k) return k.id; } if (isPrice) return (sups.find(x => /hyundai|хендай|хундай/i.test(x.name || "")) || sups[0])?.id; return targets().find(x => x.kind === "warehouse")?.id; };
const OEM_RE = /^[0-9]{5}[0-9A-Z]{5}[0-9A-Z]{0,4}$/; // формат оригинальных номеров Hyundai/Kia, напр. 86511L2000, 87732N9000CA
const GEN_TOKENS = { NX4: "Tucson", TL: "Tucson", DN8: "Sonata", LF: "Sonata", CN7: "Elantra", AD: "Elantra", LX2: "Palisade", LX3: "Palisade", TM: "Santa Fe", MX5: "Santa Fe", DM: "Santa Fe", IG: "Grandeur", GN7: "Grandeur", OS: "Kona", SX2: "Kona", US4: "Staria", NQ5: "Sportage", QL: "Sportage", MQ4: "Sorento", UM: "Sorento", SP2: "Seltos", KA4: "Carnival", YP: "Carnival", HM: "Mohave", DL3: "K5", JF: "Optima", BD: "Cerato", YD: "Cerato", GL3: "K8", YG: "K7" };
const MODEL_WORDS = [["CRETA", "Creta"], ["КРЕТА", "Creta"], ["SOLARIS", "Solaris"], ["СОЛЯРИС", "Solaris"], ["ACCENT", "Accent"], ["АКЦЕНТ", "Accent"], ["IX35", "ix35"], ["I30", "i30"], ["GETZ", "Getz"], ["RIO", "Rio"], ["РИО", "Rio"], ["CEED", "Ceed"], ["SOLUTO", "Soluto"], ["PICANTO", "Picanto"], ["VENUE", "Venue"], ["I40", "i40"], ["IONIQ 6", "Ioniq 6"], ["SANTA CRUZ", "Santa Cruz"], ["STAREX", "Grand Starex"], ["СТАРЕКС", "Grand Starex"], ["H-1", "Grand Starex"], ["H1", "Grand Starex"], ["SOUL", "Soul"], ["СОУЛ", "Soul"], ["STINGER", "Stinger"], ["СТИНГЕР", "Stinger"], ["NIRO", "Niro"], ["НИРО", "Niro"], ["EV6", "EV6"], ["EV9", "EV9"], ["SONET", "Sonet"], ["CARENS", "Carens"], ["K9", "K9"], ["BAYON", "Bayon"], ["БАЙОН", "Bayon"], ["IONIQ 5", "Ioniq 5"], ["IONIQ5", "Ioniq 5"], ["CUSTIN", "Custin"], ["КАСТИН", "Custin"], ["MUFASA", "Mufasa"], ["МУФАСА", "Mufasa"], ["SANTA FE", "Santa Fe"], ["SANTAFE", "Santa Fe"], ["САНТА ФЕ", "Santa Fe"], ["SONATA", "Sonata"], ["СОНАТА", "Sonata"], ["TUCSON", "Tucson"], ["ТУКСОН", "Tucson"], ["ELANTRA", "Elantra"], ["AVANTE", "Elantra"], ["ЭЛАНТРА", "Elantra"], ["PALISADE", "Palisade"], ["ПАЛИСАД", "Palisade"], ["GRANDEUR", "Grandeur"], ["KONA", "Kona"], ["STARIA", "Staria"], ["SPORTAGE", "Sportage"], ["СПОРТЕЙДЖ", "Sportage"], ["SORENTO", "Sorento"], ["СОРЕНТО", "Sorento"], ["SELTOS", "Seltos"], ["CARNIVAL", "Carnival"], ["MOHAVE", "Mohave"], ["OPTIMA", "Optima"], ["CERATO", "Cerato"], ["K5", "K5"], ["K3", "K3"], ["K7", "K7"], ["K8", "K8"]];
// Код автомобиля в оригинальном номере Hyundai/Kia (6-й и 7-й символы): 86511-N9000 → N9 = Tucson NX4
const OEM_CODES = { N9: ["Tucson", "NX4"], N7: ["Tucson", "NX4"], D3: ["Tucson", "TL"], D7: ["Tucson", "TL"], L1: ["Sonata", "DN8"], C1: ["Sonata", "LF"], AA: ["Elantra", "CN7"], F2: ["Elantra", "AD"], S1: ["Santa Fe", "TM"], "2W": ["Santa Fe", "DM"], P6: ["Santa Fe", "MX5"], S8: ["Palisade", "LX2"], P9: ["Palisade", "LX3"], G8: ["Grandeur", "IG"], J9: ["Kona", "OS"], BE: ["Kona", "SX2"], CG: ["Staria", "US4"], F1: ["Sportage", "QL"], P1: ["Sportage", "NQ5"], P2: ["Sorento", "MQ4"], C5: ["Sorento", "UM"], Q5: ["Seltos", "SP2"], L2: ["K5", "DL3"], L3: ["K5", "DL3"], D4: ["Optima", "JF"], R0: ["Carnival", "KA4"], A9: ["Carnival", "YP"], F6: ["K7", "YG"], "2J": ["Mohave", "HM"], Q0: ["Bayon", "BC3"], GI: ["Ioniq 5", "NE"], O3: ["Custin", "KU"], MA: ["Mufasa", "NU2"], A0: ["Creta", "GS"], BV: ["Creta", "SU2"], H5: ["Accent", "HC"], G4: ["i30", "PD"], "J5": ["Stinger", "CK"], "CV": ["EV6", "CV"], "K5": ["Santa Cruz", "NX4A"], "4H": ["Grand Starex", "TQ"] };
const CAT_RULES = [
  [/суппорт радиатора|рамк[аи] радиатора|телевизор/, "televizory"], [/усилитель (переднего |заднего )?бампера/, "usiliteli-bamperov"], [/кронштейн бампера|кронштейн/, "kronshteyny"], [/молдинг|окантовк/, "moldingi"], [/бампер|кожух бампера/, "bampery"],
  [/противотуман/, "fary"], [/фара|фары/, "fary"], [/фонар/, "fonari"], [/зеркал/, "zerkala"], [/решетк|решётк/, "reshetki"], [/капот/, "kapoty"], [/подкрыл|локер/, "plastik"], [/крыл[оа]/, "krylya"],
  [/обшивк/, "obshivki"], [/крышк[аи] багажник|дверь багажник/, "kryshki-bagazhnika"], [/стеклопод/, "prochee"], [/двер/, "dveri"], [/щетк|щётк|дворник/, "schetki"], [/лобов|стекло(?!очист|подъ)/, "stekla"], [/накладк|эмблем|значок/, "nakladki"],
  [/конденсор|радиатор кондиционер/, "kondensory"], [/интеркулер/, "interkulery"], [/радиатор/, "radiatory"], [/вентилятор|диффузор/, "ventilyatory"], [/патрубок|шланг/, "patrubki"],
  [/фильтр/, "filtry"], [/колодк|тормозн|суппорт/, "tormoza"], [/щетк|щётк|дворник/, "schetki"], [/масл|жидкост|антифриз|присадк|смазк/, "masla"], [/свеч|катушк/, "svechi"], [/ремен|ремн|ролик|натяжител/, "remni"], [/сальник|прокладк|уплотнит|кольцо/, "salniki"], [/подшипник/, "podshipniki"],
  [/наконечник|рулев|тяга/, "rulevoe"], [/амортизатор|стойк/, "amortizatory"], [/рычаг|сайлентблок/, "rychagi"], [/ступиц/, "stupicy"], [/кулак/, "kulaki"], [/привод|полуос|шрус/, "privody"],
  [/датчик/, "datchiki"], [/парктроник/, "parktroniki"], [/камер/, "kamery"], [/блок управлен|эбу/, "bloki-upravleniya"], [/проводк|жгут/, "provodka"],
  [/двигател/, "dvigateli"], [/кпп|коробк/, "kpp"], [/клипс|пистон/, "klipsy"], [/заглушк/, "zaglushki"], [/креплен|болт|гайк|винт/, "krepleniya"],
];
function nice(t) { // «ФИЛЬТР ВОЗДУШНЫЙ TQ» → «Фильтр воздушный TQ»
  t = String(t).replace(/\((НОВЫЙ|НОВАЯ|НОВОЕ|арт-\d+)\)/gi, "").replace(/\s+/g, " ").trim();
  const w = t.split(" ").map(x => /[А-ЯЁа-яё]/.test(x) && !/^[A-Z0-9]/.test(x) ? x.toLowerCase() : x).join(" ");
  return w.charAt(0).toUpperCase() + w.slice(1);
}
function guess(name, oem) {
  const U = " " + String(name).toUpperCase().replace(/[(),.]/g, " ") + " ", L = String(name).toLowerCase(), r = {};
  let model = null, gen = null;
  for (const [tok, mname] of Object.entries(GEN_TOKENS)) if (new RegExp(`[\\s/-]${tok}[\\s/-]`).test(U) && tok.length > 2) { model = mname; gen = tok; break; }
  if (!model) for (const [w, mname] of MODEL_WORDS) if (U.includes(" " + w + " ") || (w.length > 3 && U.includes(w))) { model = mname; break; }
  if (!gen && model) for (const [tok, mname] of Object.entries(GEN_TOKENS)) if (mname === model && new RegExp(`[\\s/-]${tok}[\\s/-]`).test(U)) { gen = tok; break; }
  if (oem && (!model || !gen)) { const n = String(oem).replace(/[\s-]/g, "").toUpperCase(); const c = OEM_RE.test(n) && OEM_CODES[n.slice(5, 7)]; if (c && (!model || model === c[0])) { model = c[0]; gen = c[1]; r.by_code = true; } }
  const md = model && R.models.find(x => x.name.toLowerCase() === model.toLowerCase());
  if (md) { r.model_id = md.id; r.brand_id = md.brand_id; const g = gen && R.generations.find(x => x.model_id === md.id && x.name.toUpperCase().startsWith(gen)); if (g) r.generation_id = g.id; }
  const y = String(name).match(/\b(20[12]\d)\s*-\s*(20[123]\d)?/); if (y) { r.year_from = +y[1]; if (y[2]) r.year_to = +y[2]; }
  for (const [re, slug] of CAT_RULES) if (re.test(L)) { const c = R.categories.find(x => x.slug === slug); if (c) { r.category_id = c.id; break; } }
  if (!r.category_id) r.category_id = R.categories.find(x => x.slug === "prochee")?.id;
  return r;
}
function parse1c(rows) {
  const hi = rows.findIndex(r => r.some(c => /^артикул$/i.test(String(c).trim())) && r.some(c => /номенклатура/i.test(String(c))));
  if (hi < 0) return null;
  const h = rows[hi], cA = h.findIndex(c => /^артикул$/i.test(String(c).trim())), cN = h.findIndex(c => /номенклатура/i.test(String(c))), cU = h.findIndex(c => /ед\.? ?изм/i.test(String(c))), cW = h.findIndex(c => /^склад$/i.test(String(c).trim()));
  const isPrice = rows.slice(0, hi).some(r => r.some(c => /прайс|дилерск/i.test(String(c))));
  const top = rows.slice(Math.max(0, hi - 3), hi + 1);
  let cQ = -1; for (const r of top) { const i = r.findIndex(c => /остаток|количество|кол-во/i.test(String(c))); if (i >= 0) { cQ = i; break; } }
  const items = [], whs = []; let wh = "";
  for (const r of rows.slice(hi + 1)) {
    const a = String(r[cA] ?? "").trim(), nm = String(r[cN] ?? "").trim(), unit = cU >= 0 ? String(r[cU] ?? "").trim() : "";
    if (!a && !nm) continue;
    if (a && !nm && !unit) { wh = a; if (!whs.includes(a)) whs.push(a); continue; } // строка-заголовок склада
    if (!a && nm && !unit) continue; // строка-группа номенклатуры (напр. «AIR BAG»)
    if (!nm || /^итого/i.test(a)) continue;
    // Остаток и цена берутся строго по колонкам: пустой остаток = 0 (цена не должна «съезжать» в остаток)
    const qc = cQ >= 0 ? cQ : (cU >= 0 ? cU + 1 : cN + 1), num = v => typeof v === "number" ? v : +String(v ?? "").replace(/\s/g, "").replace(",", ".") || 0;
    const pr = r.slice(qc + 1).find(v => typeof v === "number" || /^\s*\d[\d\s]*([.,]\d+)?\s*$/.test(String(v ?? ""))); // цена — первое число после остатка
    const w2 = cW >= 0 && r[cW] ? String(r[cW]).trim() : wh; if (w2 && !whs.includes(w2)) whs.push(w2);
    items.push({ oem: a, raw: nm, title: nice(nm), qty: Math.max(0, Math.floor(num(r[qc]))), price: Math.round(num(pr)), wh: w2, orig: OEM_RE.test(a.replace(/[\s-]/g, "").toUpperCase()) });
  }
  return { items, whs: whs.length ? whs : [""], isPrice };
}
function sync1cPanel() {
  return `<div class="pnl" id="s1c"><h3>Загрузка остатков из Excel</h3>
    <p class="note" style="font-size:14px">Загружайте файл остатков в формате .xlsx как есть — например, отчёт «Свободный остаток на складе». Сайт сам найдёт колонки Артикул, Номенклатура, Остаток и Цену. Он обновит цены и наличие у уже загруженных товаров, а новые добавит. Модель и категорию сайт определит по названию; ошибки потом можно исправить в карточке.</p>
    <label class="drop" id="drop1c"><input type="file" accept=".xlsx" hidden id="f1c"><b>Выберите файл Excel (.xlsx)</b> или перетащите сюда</label><div id="p1c"></div></div>`;
}
function bindSync1c(m) {
  const d = $("#drop1c", m); d.ondragover = e => { e.preventDefault(); d.style.borderColor = "#000"; }; d.ondrop = e => { e.preventDefault(); go(e.dataTransfer.files[0]); };
  $("#f1c", m).onchange = e => go(e.target.files[0]);
  async function go(f) {
    if (!f) return; const box = $("#p1c", m); box.innerHTML = '<p class="note">Читаю файл…</p>';
    let res; try { const rows = await readXlsx(f); res = parse1c(rows); } catch (e) { box.innerHTML = `<p class="note" style="color:var(--err)">${esc(e.message)}</p>`; return; }
    if (!res || !res.items.length) { box.innerHTML = '<p class="note" style="color:var(--err)">Не нашёл строку заголовков «Артикул / Номенклатура». Это точно отчёт об остатках из 1С?</p>'; return; }
    const S = await api("/settings"); let map = {}; try { map = JSON.parse(S.import_wh_map || "{}"); } catch { }
    const items = res.items.map(i => ({ ...i, ...guess(i.raw, i.oem) }));
    const orig = items.filter(i => i.orig), non = items.filter(i => !i.orig);
    const noModel = orig.filter(i => !i.model_id).length, byCode = orig.filter(i => i.by_code && i.model_id).length, cats = {};
    orig.forEach(i => { const n = C(i.category_id)?.name || "—"; cats[n] = (cats[n] || 0) + 1; });
    box.innerHTML = `<div style="margin-top:14px"><p><b>${items.length}</b> позиций в файле · оригинальных номеров Hyundai/Kia: <b>${orig.length}</b> · <span style="color:var(--err)">не похожих на оригинал: ${non.length}</span></p>
      <div class="g2"><div>${res.whs.map((w, i) => `<div class="fld"><label>Склад из файла «${esc(w || "без названия")}» → наш склад</label><select data-wh="${i}">${targets().map(l => `<option value="${l.id}" ${String(map[w] || guessWh(w, res.isPrice) || "") === String(l.id) ? "selected" : ""}>${esc(l.city)} · ${esc(l.kind === "supplier" ? (l.name || "склад поставщика") + " — перемещение в магазин" : LOC_KIND[l.kind].toLowerCase())}</option>`).join("")}</select></div>`).join("")}
        <div class="fld"><label>Качество</label><select id="q1c"><option value="new">Новый оригинал (все позиции файла)</option></select></div>
        <div class="fld"><label>Новые товары</label><select id="st1c"><option value="active">Сразу показать на сайте</option><option value="hidden">Скрыть до проверки</option></select></div></div>
      <div><label class="ck"><input type="checkbox" id="skipnon" checked>Не загружать позиции с неоригинальными артикулами (масла, шины, аксессуары сторонних брендов)</label>
        <label class="ck" style="margin-top:8px"><input type="checkbox" id="zero" checked>Товары из прошлых загрузок Excel, которых нет в этом файле, убрать с этого склада</label>
        <label class="ck" style="margin-top:8px"><input type="checkbox" id="skip0">Не добавлять новые позиции с нулевым остатком</label>
        <p class="note" id="supnote"></p>
        <p class="note">Модель определена по названию или коду в артикуле у ${orig.length - noModel} из ${orig.length}${byCode ? ` (по коду артикула — ${byCode}, например N9 = Tucson NX4)` : ""}. Совместимость у всех будет «не подтверждена» — покупатель увидит просьбу уточнить по VIN. Модель не определилась у ${noModel}: у них в карточке будет «модель не указана», и в подборе по авто они не попадут. Это можно поправить позже.</p></div></div>
      <details style="margin:6px 0 12px"><summary class="lnk">Категории (${Object.keys(cats).length}) и неоригинальные позиции (${non.length})</summary>
        <p class="note">${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)}: ${v}`).join(" · ")}</p>
        <div class="tw" style="max-height:220px"><table class="t">${non.slice(0, 200).map(i => `<tr><td class="mono">${esc(i.oem)}</td><td>${esc(i.raw)}</td><td>${i.qty}</td></tr>`).join("")}</table></div></details>
      <div class="tw" style="max-height:320px"><table class="t"><tr><th>Артикул</th><th>Название на сайте</th><th>Модель</th><th>Категория</th><th>Остаток</th><th>Цена</th></tr>${orig.slice(0, 40).map(i => `<tr><td class="mono">${esc(i.oem)}</td><td>${esc(i.title)}</td><td>${esc([B(i.brand_id)?.name, Mo(i.model_id)?.name, G(i.generation_id)?.name].filter(Boolean).join(" ") || "—")}</td><td>${esc(C(i.category_id)?.name || "—")}</td><td>${i.qty}</td><td>${i.price ? money(i.price) : "—"}</td></tr>`).join("")}</table></div>
      <button class="btn" id="go1c" style="margin-top:14px">Загрузить</button> <span class="note" id="msg1c"></span></div>`;
    const supNote = () => { const sel = $$("[data-wh]", m).map(x => R.locations.find(l => l.id == x.value)); const sup = sel.some(l => l?.kind === "supplier"); $("#supnote", m).innerHTML = sup ? `<b>Склад поставщика:</b> позиции будут со статусом «Перемещение со склада в магазин» (срок — в «Магазины и партнёры»). На сайте будет цена из прайса${sel.filter(l => l?.kind === "supplier").map(l => +(l.markup ?? "") ? ` + наценка ${l.markup}% (${esc(l.name)})` : "").join("")}. Если деталь уже есть на вашем складе, её цена не меняется.` : ""; };
    $$("[data-wh]", m).forEach(x => x.onchange = supNote); supNote();
    $("#go1c", m).onclick = async () => {
      const b = $("#go1c", m), msg = $("#msg1c", m); b.disabled = true;
      const whLoc = {}; $$("[data-wh]", m).forEach(s => { whLoc[res.whs[+s.dataset.wh]] = +s.value; });
      await api("/settings", { method: "PUT", body: { import_wh_map: JSON.stringify(whLoc) } });
      let list = $("#skipnon", m).checked ? orig : items;
      const tag = "1c-" + Date.now(); let added = 0, updated = 0, zeroed = 0;
      const byLoc = {}; list.forEach(i => { const L = whLoc[i.wh] ?? whLoc[res.whs[0]]; (byLoc[L] ||= []).push(i); });
      try {
        for (const [L, arr] of Object.entries(byLoc)) {
          for (let k = 0; k < arr.length; k += 30) {
            msg.textContent = `Загрузка… ${Math.min(k + 30, arr.length)} из ${arr.length}`;
            const rows = arr.slice(k, k + 30).map(i => ({ title: i.title, oem: i.oem, qty: i.qty, price: i.price, brand_id: i.brand_id, model_id: i.model_id, generation_id: i.generation_id, year_from: i.year_from, year_to: i.year_to, category_id: i.category_id }));
            const r = await api("/import", { method: "POST", body: { mode: "sync", rows, tag, loc: +L, status: $("#st1c", m).value, skip_zero_new: $("#skip0", m).checked } });
            added += r.added; updated += r.updated;
          }
          if ($("#zero", m).checked) { let more = true; while (more) { const z = await api("/import/finish", { method: "POST", body: { tag, loc: +L } }); zeroed += z.zeroed; more = z.more; } }
        }
        msg.textContent = ""; b.textContent = `Готово: новых ${added}, обновлено ${updated}${zeroed ? `, переведено в «под заказ» ${zeroed}` : ""}`; toast("Остатки загружены");
      } catch (e) { msg.textContent = "Остановлено: " + e.message + ". Можно загрузить файл ещё раз — повтор безопасен."; b.disabled = false; }
    };
  }
}

// ---------- Фото пакетом по артикулу ----------
function photoBulkPanel() {
  return `<div class="pnl"><h3>Фото пакетом</h3><p class="note" style="font-size:14px">Назовите файлы фотографий артикулом детали: <span class="mono">86511L2000.jpg</span>, для нескольких фото — <span class="mono">86511L2000_2.jpg</span>, <span class="mono">86511L2000 (3).jpg</span>. Выберите сразу много файлов — сайт сам прикрепит каждое фото к товару с этим артикулом.</p>
    <label class="drop"><input type="file" accept="image/*" multiple hidden id="fbulk"><b>Выбрать фотографии</b></label><div id="pbulk" class="note" style="margin-top:10px"></div></div>`;
}
function bindPhotoBulk(m) {
  $("#fbulk", m).onchange = async e => {
    const fs = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, "ru", { numeric: true })), box = $("#pbulk", m); let ok = 0; const miss = [], fail = [];
    for (const [i, f] of fs.entries()) {
      const oem = f.name.replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, "").replace(/[_ ]\d{1,2}$/, "").trim();
      box.textContent = `Загрузка ${i + 1} из ${fs.length}: ${f.name}`;
      try { const id = await sendImg(await compress(f)); await api("/parts/photo-by-oem", { method: "POST", body: { oem, image: id } }); ok++; }
      catch (er) { (/не найден/.test(er.message) ? miss : fail).push(f.name); }
    }
    box.innerHTML = `Прикреплено фото: <b>${ok}</b>${miss.length ? `<br>Нет товара с таким артикулом: ${miss.map(esc).join(", ")}` : ""}${fail.length ? `<br><span style="color:var(--err)">Ошибка загрузки: ${fail.map(esc).join(", ")}</span>` : ""}`;
  };
}

// ---------- сотрудники ----------
async function users(m) {
  const list = await api("/users");
  const RL = { admin: "Администратор — всё, кроме сотрудников", manager: "Менеджер продаж — заказы, заявки, цены и наличие", content: "Контент-менеджер — товары, фото, категории, модели" };
  m.innerHTML = `<h1>Сотрудники</h1><p class="note" style="margin-top:-10px;margin-bottom:16px">Владелец входит с логином <b>owner</b> и паролем из Cloudflare (ADMIN_PASSWORD). Сотрудникам создайте отдельные учётные записи — их можно отключить в любой момент.</p>
  <div class="pnl tw"><table class="t"><thead><tr><th>Логин</th><th>Имя</th><th>Роль</th><th>Новый пароль</th><th>Активен</th><th></th></tr></thead><tbody id="ub"></tbody></table></div>
  <div class="pnl"><h3>Роли</h3>${Object.values(RL).map(x => `<div class="note" style="font-size:14px">• ${x}</div>`).join("")}</div>`;
  const tr = (u = {}) => `<tr data-id="${u.id || ""}"><td><input data-k="login" value="${esc(u.login || "")}" placeholder="логин латиницей"></td><td><input data-k="name" value="${esc(u.name || "")}"></td>
    <td><select data-k="role">${Object.entries(RL).map(([k, v]) => `<option value="${k}" ${k === u.role ? "selected" : ""}>${v.split(" —")[0]}</option>`).join("")}</select></td>
    <td><input data-k="password" type="password" placeholder="${u.id ? "не менять" : "минимум 8 символов"}" autocomplete="new-password"></td><td>${u.id ? `<input type="checkbox" data-k="active" ${u.active ? "checked" : ""} style="width:auto">` : ""}</td>
    <td style="white-space:nowrap"><button class="btn sm ${u.id ? "line-d" : ""}" data-save>${u.id ? "✓" : "Создать"}</button>${u.id ? ' <button class="btn sm line-d" data-del>×</button>' : ""}</td></tr>`;
  $("#ub").innerHTML = list.map(tr).join("") + tr();
  $$("[data-save]", m).forEach(b => b.onclick = async () => { const row = b.closest("tr"), d = rowData(row); if (!row.dataset.id) d.active = true; await api("/users" + (row.dataset.id ? "/" + row.dataset.id : ""), { method: row.dataset.id ? "PUT" : "POST", body: d }); toast("Сохранено"); users(m); });
  $$("[data-del]", m).forEach(b => b.onclick = async () => { if (!confirm("Удалить сотрудника?")) return; await api("/users/" + b.closest("tr").dataset.id, { method: "DELETE" }); users(m); });
}

// ---------- настройки ----------
async function settings(m) {
  const s = await api("/settings");
  const F = (k, t, ph = "", ta) => `<div class="fld"><label>${t}</label>${ta ? `<textarea name="${k}" placeholder="${esc(ph)}">${esc(s[k] || "")}</textarea>` : `<input name="${k}" value="${esc(s[k] || "")}" placeholder="${esc(ph)}">`}</div>`;
  m.innerHTML = `<h1>Настройки сайта</h1><form id="sf">
  <div class="pnl"><h3>Контакты</h3><div class="g3">${F("phone", "Телефон", "+7 701 802 6661")}${F("whatsapp", "WhatsApp (только цифры)", "77018026661")}${F("hours", "Часы работы", "Пн–Сб 9:00–19:00")}</div>
    <div class="g3">${F("email", "E-mail")}${F("instagram", "Instagram", "@autopartsstore")}${F("telegram", "Telegram", "@username")}</div>
    <p class="note">Пустое поле — на сайте не показывается. Телефон и WhatsApp без заполнения: +7 701 802 6661.</p></div>
  <div class="pnl"><h3>Первый экран</h3>${F("hero_title", "Акцентная фраза (жирным перед описанием)", "Оригинал из Южной Кореи.")}${F("hero_text", "Описание", "Оригинальные запчасти Hyundai и Kia — новые и снятые с автомобилей…", true)}
    <div class="fld"><label>Фоновое фото первого экрана (необязательно)</label><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div id="hi" style="width:160px;height:90px;border-radius:10px;background:#f0efec center/cover no-repeat;${s.hero_image ? `background-image:url('${esc(imgUrl(s.hero_image))}')` : ""}"></div><label class="btn sm line-d">Загрузить<input type="file" accept="image/*" hidden id="hf"></label><button type="button" class="btn sm line-d" id="hr">Убрать</button><input type="hidden" name="hero_image" value="${esc(s.hero_image || "")}"></div><span class="help">Лучше горизонтальное фото автомобиля или деталей, от 1600 px по ширине. Будет затемнено.</span></div></div>
  <button class="btn">Сохранить настройки</button></form>
  <div class="pnl" style="margin-top:16px"><h3>Уведомления в Telegram</h3><p class="note" style="font-size:14px">Чтобы заказы и заявки приходили в Telegram: Cloudflare → Workers & Pages → autopartsstore-kz → Settings → Variables and secrets → добавьте <b>TG_TOKEN</b> (токен бота от @BotFather) и <b>TG_CHAT</b> (ID чата или группы), затем переопубликуйте сайт.</p></div>`;
  $("#hf").onchange = async e => { const id = await sendImg(await compress(e.target.files[0], 2000)); $("[name=hero_image]").value = id; $("#hi").style.backgroundImage = `url('${imgUrl(id)}')`; };
  $("#hr").onclick = () => { $("[name=hero_image]").value = ""; $("#hi").style.backgroundImage = ""; };
  $("#sf").onsubmit = async e => { e.preventDefault(); await api("/settings", { method: "PUT", body: Object.fromEntries(new FormData(e.target)) }); toast("Настройки сохранены"); };
}

TOKEN ? start() : login();
