// AUTO PARTS STORE — витрина
import { COND, LOC_KIND, COUNTRIES, icon } from "./consts.js";
import { placeholder } from "./ph.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => (Number(n) || 0).toLocaleString("ru-RU").replace(/ |,/g, " ") + " ₸";
const NOW_Y = new Date().getFullYear();
const MIN_Y = 1990;

const DEF = {
  phone: "+7 701 802 6661", whatsapp: "77018026661", email: "", instagram: "", telegram: "", hours: "",
  hero_title: "", hero_text: "Оригинальные запчасти Hyundai и Kia — новые и снятые с автомобилей. Прямые поставки из Южной Кореи, доставка по Казахстану и странам СНГ.",
  hero_image: "",
};
let S = { ...DEF }, META = { brands: [], models: [], generations: [], categories: [], locations: [], counts: [] }, API_OK = true;

// ---------- данные ----------
async function api(path, opts) {
  const r = await fetch("/api" + path, opts);
  let d = null; try { d = await r.json(); } catch { }
  if (!r.ok) throw new Error(d?.error || "Сервис временно недоступен. Напишите нам в WhatsApp.");
  return d;
}
const post = (path, body) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
async function loadMeta() {
  try { const d = await api("/meta"); META = d; for (const [k, v] of Object.entries(d.settings || {})) if (v) S[k] = v; }
  catch { API_OK = false; }
}
const brand = id => META.brands.find(b => b.id == id || b.slug === id);
const model = id => META.models.find(m => m.id == id || m.slug === id);
const gen = id => META.generations.find(g => g.id == id);
const cat = id => META.categories.find(c => c.id == id || c.slug === id);
const groups = () => META.categories.filter(c => !c.parent_id);
const subs = gid => META.categories.filter(c => c.parent_id == gid);
const modelsOf = bid => META.models.filter(m => m.brand_id == bid);
const gensOf = mid => META.generations.filter(g => g.model_id == mid);
const yrs = g => `${Math.max(g.year_from || MIN_Y, MIN_Y)}–${g.year_to || "н.в."}`;
const modelYears = mid => { const gs = gensOf(mid); if (!gs.length) return ""; const a = Math.max(MIN_Y, Math.min(...gs.map(g => g.year_from || MIN_Y))); const b = gs.some(g => !g.year_to) ? "н.в." : Math.max(...gs.map(g => g.year_to)); return `${a}–${b}`; };
const countIn = (catIds, modelId) => META.counts.filter(c => (!catIds || catIds.includes(c.c)) && (!modelId || c.m == modelId)).reduce((a, c) => a + c.n, 0);
function carLabel(p) {
  const b = brand(p.brand_id), m = model(p.model_id), g = gen(p.generation_id);
  const y = p.year_from ? `${p.year_from}–${p.year_to || "н.в."}` : g ? yrs(g) : "";
  return [b?.name, m?.name, g?.name, y && `(${y})`].filter(Boolean).join(" ");
}
const ownLocs = () => META.locations.filter(l => l.kind === "store" || l.kind === "warehouse");
const supLocs = () => META.locations.filter(l => l.kind === "supplier");
const leadDays = p => { const d = supLocs().filter(l => (p.stock || {})[l.id] > 0).map(l => +l.lead_days || 0).filter(Boolean); return d.length ? Math.min(...d) : 0; };
const leadMax = () => Math.max(0, ...supLocs().map(l => +l.lead_days || 0)) || 3;
const dayWord = n => n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней";
const imgUrl = s => !s ? "" : /^(https?:|\/|data:)/.test(s) ? s : "/api/img/" + s;
const waNum = () => String(S.whatsapp || "").replace(/\D/g, "");
const wa = text => `https://wa.me/${waNum()}${text ? "?text=" + encodeURIComponent(text) : ""}`;
const tel = () => "tel:" + String(S.phone).replace(/[^\d+]/g, "");
const partUrl = p => `/p/${p.id}-${p.slug || ""}`;
const abs = u => location.origin + u;

// ---------- корзина ----------
const CK = "aps_cart";
const cart = {
  get() { try { return JSON.parse(localStorage.getItem(CK)) || []; } catch { return []; } },
  set(v) { try { localStorage.setItem(CK, JSON.stringify(v)); } catch { } badge(); },
  add(p, q = 1) { const c = cart.get(), it = c.find(x => x.id === p.id); if (it) it.qty += q; else c.push({ id: p.id, qty: q, title: p.title, oem: p.oem, price: p.price, image: (p.images || [])[0] || "", condition: p.condition, slug: p.slug, car: carLabel(p), cat: p.category_id }); cart.set(c); },
  has: id => cart.get().some(x => x.id === id),
};
function badge() { const n = cart.get().reduce((a, b) => a + b.qty, 0), b = $("#cart-n"); b.textContent = n; b.classList.toggle("hide", !n); }
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
const cartWa = (items, extra = "") => `Здравствуйте! Хочу заказать:\n${items.map(i => `• ${i.title}\n  OEM: ${i.oem || "—"} · ${i.qty} шт.${i.price ? " · " + money(i.price * i.qty) : ""}\n  ${abs(partUrl(i))}`).join("\n")}${extra}`;

// ---------- компоненты ----------
const qBadge = c => `<span class="q-badge ${COND[c]?.cls || "q-new"}">${COND[c]?.short || ""}</span>`;
const catIcon = p => { const c = cat(p.category_id), g = c && (c.parent_id ? cat(c.parent_id) : c); return icon(g?.icon || "other", "ph-ic"); };
function card(p) {
  const img = (p.images || [])[0], own = ownLocs().filter(l => (p.stock || {})[l.id] > 0).map(l => l.city), ld = leadDays(p);
  return `<article class="pc">
    <a href="${partUrl(p)}" data-link class="ph">${img ? `<img loading="lazy" src="${esc(imgUrl(img))}" alt="${esc(p.title)}">` : placeholder(p, cat, catIcon(p))}${qBadge(p.condition)}</a>
    <div class="bd">
      <div class="oem">${p.oem ? "OEM " + esc(p.oem) : "&nbsp;"}</div>
      <a href="${partUrl(p)}" data-link class="tt">${esc(p.title)}</a>
      <div class="car">${esc(carLabel(p))}</div>
      ${p.qty_total > 0 ? `<div class="av">В наличии: ${esc(own.slice(0, 2).join(", "))}${own.length > 2 ? " +" + (own.length - 2) : ""}</div>` : p.sup_qty > 0 ? `<div class="av sup">Перемещение со склада в магазин${ld ? " " + ld + " " + dayWord(ld) : ""}</div>` : `<div class="av req">Под заказ — уточняйте</div>`}
      <div class="ft"><div class="price ${p.price ? "" : "req"}">${p.price ? money(p.price) : "Цена по запросу"}</div>
      <button class="add ${cart.has(p.id) ? "in" : ""}" data-add="${p.id}">${cart.has(p.id) ? "В корзине" : "Заказать"}</button></div>
    </div></article>`;
}
const CACHE = {};
function bindCards(root, list) {
  list.forEach(p => CACHE[p.id] = p);
  $$("[data-add]", root).forEach(b => b.onclick = () => {
    const p = CACHE[b.dataset.add]; if (!p) return;
    if (cart.has(p.id)) return go("/cart");
    cart.add(p); toast("Добавлено в корзину"); b.classList.add("in"); b.textContent = "В корзине";
  });
}

function finder(f = {}, compact) {
  return `<form class="finder" id="finder">
    <select name="brand" aria-label="Марка"><option value="">Марка</option>${META.brands.map(b => `<option value="${b.slug}" ${b.slug === f.brand ? "selected" : ""}>${esc(b.name)}</option>`).join("")}</select>
    <select name="model" aria-label="Модель"></select>
    <select name="gen" aria-label="Поколение"></select>
    <select name="year" aria-label="Год"></select>
    <button class="btn light go">${compact ? "Показать" : "Найти"}</button>
    <input class="q" name="q" value="${esc(f.q || "")}" placeholder="Название детали или OEM-артикул, например 86511-N9000" autocomplete="off">
  </form>`;
}
function bindFinder(root, f = {}) {
  const F = $("#finder", root); if (!F) return;
  const [sb, sm, sg, sy] = ["brand", "model", "gen", "year"].map(n => F.elements[n]);
  const fillM = () => { const b = brand(sb.value); sm.innerHTML = `<option value="">Модель</option>` + (b ? modelsOf(b.id).map(m => `<option value="${m.slug}" ${m.slug === f.model ? "selected" : ""}>${esc(m.name)}</option>`).join("") : ""); sm.disabled = !b; };
  const fillG = () => { const m = model(sm.value); const gs = m ? gensOf(m.id) : []; sg.innerHTML = `<option value="">Поколение</option>` + gs.map(g => `<option value="${g.id}" ${g.id == f.gen ? "selected" : ""}>${esc(g.name)} · ${yrs(g)}</option>`).join(""); sg.disabled = !gs.length; };
  const fillY = () => {
    const m = model(sm.value), g = gen(sg.value); let a = MIN_Y, b = NOW_Y;
    if (g) { a = Math.max(MIN_Y, g.year_from || MIN_Y); b = g.year_to || NOW_Y; }
    else if (m) { const gs = gensOf(m.id); if (gs.length) { a = Math.max(MIN_Y, Math.min(...gs.map(x => x.year_from || MIN_Y))); b = gs.some(x => !x.year_to) ? NOW_Y : Math.max(...gs.map(x => x.year_to)); } }
    sy.innerHTML = `<option value="">Год</option>` + Array.from({ length: b - a + 1 }, (_, i) => b - i).map(y => `<option ${y == f.year ? "selected" : ""}>${y}</option>`).join(""); sy.disabled = !m;
  };
  fillM(); fillG(); fillY();
  sb.onchange = () => { f.model = f.gen = f.year = ""; fillM(); fillG(); fillY(); };
  sm.onchange = () => { f.gen = f.year = ""; fillG(); fillY(); };
  sg.onchange = () => { f.year = ""; fillY(); };
  F.onsubmit = e => {
    e.preventDefault(); const p = new URLSearchParams();
    for (const n of ["brand", "model", "gen", "year", "q"]) { const v = F.elements[n].value.trim(); if (v) p.set(n, v); }
    const keep = new URLSearchParams(location.search); for (const k of ["cat", "cond", "avail", "loc"]) if (location.pathname === "/catalog" && keep.get(k)) p.set(k, keep.get(k));
    go("/catalog" + (p.toString() ? "?" + p : ""));
  };
}

// Схема кроссовера (вид сбоку, перед слева). Зоны ведут в подкатегории каталога.
const CAR_ZONES = [
  ["krylya", "Переднее крыло", "M56 136 L235 120 L235 200 L194 204 A48 48 0 0 0 100 190 L98 178 L72 174 L72 150 L96 143 Z"],
  ["chetverti", "Четверть кузова", "M500 117 L590 108 L602 124 L603 162 L536 170 C522 160 506 154 486 154 C466 154 450 162 442 172 C464 154 486 138 500 117 Z"],
  ["kapoty", "Капот", "M46 128 L120 118 C160 113 196 110 224 108 L238 107 L235 120 L150 125 L56 136 Z"],
  ["fary", "Передние фары", "M30 140 L94 131 L97 143 L31 152 Z"],
  ["reshetki", "Решётка радиатора", "M30 157 L70 151 L72 170 L30 175 Z"],
  ["bampery", "Передний бампер", "M30 179 L72 174 L98 178 L100 204 L52 204 C42 204 34 200 31 192 Z"],
  ["zerkala", "Зеркала", "M243 111 L264 105 C269 107 270 117 265 122 L247 124 Z"],
  ["stekla", "Стёкла", "M250 117 L292 66 L357 62 L357 119 Z"],
  ["stekla", "Стёкла", "M366 62 L468 62 L496 117 L366 120 Z"],
  ["stekla", "Стёкла", "M478 62 L515 62 C529 62 539 66 547 74 L566 96 L503 111 Z"],
  ["kryshi", "Крыша", "M298 62 C304 58 311 56 319 56 L520 56 C536 56 547 60 555 67 L547 70 C540 65 530 62 516 62 L320 62 C312 62 305 64 300 67 Z"],
  ["dveri", "Передняя дверь", "M237 122 L361 119 L361 196 L237 200 Z"],
  ["dveri", "Задняя дверь", "M368 119 L496 116 C490 138 474 155 456 169 C446 178 440 188 438 196 L368 196 Z"],
  ["kryshki-bagazhnika", "Крышка багажника", "M563 71 L594 105 L589 108 L557 76 Z"],
  ["fonari", "Задние фонари", "M588 109 L603 127 L603 150 L589 147 Z"],
  ["bampery", "Задний бампер", "M537 172 L603 163 L605 184 C605 194 599 200 590 202 L534 204 Z"],
];
const WHEEL = (cx) => `<g data-cat="shassi" data-t="Шасси: подвеска, тормоза, ступицы" class="wh"><circle class="tyre" cx="${cx}" cy="198" r="34"/><circle class="rim" cx="${cx}" cy="198" r="21"/>${[0, 72, 144, 216, 288].map(a => { const r = a * Math.PI / 180; return `<path class="rim" d="M${(cx + 7 * Math.sin(r)).toFixed(1)} ${(198 - 7 * Math.cos(r)).toFixed(1)} L${(cx + 19 * Math.sin(r)).toFixed(1)} ${(198 - 19 * Math.cos(r)).toFixed(1)}"/>`; }).join("")}<circle class="rim" cx="${cx}" cy="198" r="6"/></g>`;
function carSvg() {
  return `<div class="car-box"><svg class="car" viewBox="14 40 606 200" role="img" aria-label="Выбор детали на автомобиле">
    <path class="shadow" d="M70 234 C200 240 460 240 590 234"/>
    ${CAR_ZONES.map(([c, t, d]) => `<path class="z" data-cat="${c}" data-t="${t}" d="${d}"/>`).join("")}
    <path class="body" d="M40 202 C32 200 28 192 28 182 L28 148 C28 137 34 130 46 128 L120 118 C160 113 196 110 224 108 L238 107 C258 86 276 68 294 59 C300 57 308 55 318 55 L520 55 C540 55 552 60 562 70 L592 104 C600 112 604 122 604 134 L606 184 C606 194 600 200 590 202 L534 204 A48 48 0 0 0 438 204 L194 204 A48 48 0 0 0 98 204 L52 204 C46 204 42 202 40 200 Z"/>
    <path class="ln" d="M236 121 L592 109 M361 64 L361 196 M366 64 L366 196 M237 122 L237 200 M30 176 L98 176 M200 194 L436 194 M330 140 L346 139 M464 136 L480 135"/>
    ${WHEEL(146)}${WHEEL(486)}
  </svg><div class="car-tip"></div></div>`;
}
function bindCar(root) {
  const box = $(".car-box", root); if (!box) return; const tip = $(".car-tip", box);
  $$("[data-cat]", box).forEach(z => {
    z.onmouseenter = () => { $$(`.z[data-cat="${z.dataset.cat}"]`, box).forEach(x => x.classList.add("on")); tip.textContent = z.dataset.t; tip.style.opacity = 1; };
    z.onmousemove = e => { const r = box.getBoundingClientRect(); tip.style.left = e.clientX - r.left + "px"; tip.style.top = e.clientY - r.top + "px"; };
    z.onmouseleave = () => { $$(".z", box).forEach(x => x.classList.remove("on")); tip.style.opacity = 0; };
    z.onclick = () => go("/catalog?cat=" + z.dataset.cat);
  });
}

// формы: ловушка для ботов + отметка времени
const hp = () => `<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">`;
function armForm(form) { form.dataset.t = Date.now(); }
const formData = form => ({ ...Object.fromEntries(new FormData(form)), t: form.dataset.t, page: location.href });
const phoneOk = p => String(p || "").replace(/\D/g, "").length >= 10;
async function sendForm(form, path, body, done) {
  const btn = $("button[type=submit],button:not([type])", form), msg = $(".form-msg", form) || form.appendChild(Object.assign(document.createElement("div"), { className: "form-msg" }));
  msg.className = "form-msg"; msg.textContent = "";
  if (!phoneOk(body.phone)) { msg.className = "form-msg bad"; msg.textContent = "Укажите номер телефона полностью, например +7 701 000 00 00"; return; }
  btn.disabled = true;
  try { const r = await post(path, body); done(r); }
  catch (e) { msg.className = "form-msg bad"; msg.innerHTML = esc(e.message) + ` <a href="${wa()}" target="_blank" rel="noopener" style="text-decoration:underline">Написать в WhatsApp</a>`; btn.disabled = false; }
}
const okBox = (title, text, waText) => `<div class="ok-box"><div class="ic">✓</div><h3>${title}</h3><p>${text}</p>${waText ? `<a class="btn wa" target="_blank" rel="noopener" href="${wa(waText)}">Продублировать в WhatsApp</a>` : ""}</div>`;

function modal(html, onReady) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div class="mbox"><button class="x" aria-label="Закрыть">×</button>${html}</div>`;
  document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = e => e.key === "Escape" && close();
  document.addEventListener("keydown", esc_);
  m.onclick = e => { if (e.target === m) close(); }; $(".x", m).onclick = close;
  onReady?.(m, close);
}
function callbackModal() {
  modal(`<h3>Обратный звонок</h3><p class="hint">Оставьте номер — менеджер перезвонит в рабочее время.</p>
    <form id="cbf">${hp()}<div class="fld"><label>Имя</label><input name="name" autocomplete="name"></div>
    <div class="fld"><label>Телефон *</label><input name="phone" type="tel" required placeholder="+7" autocomplete="tel"></div>
    <div class="fld"><label>Что нужно? (необязательно)</label><input name="text" placeholder="Например: капот Tucson 2022"></div>
    <button class="btn block">Перезвоните мне</button></form>`, (m, close) => {
    const f = $("#cbf", m); armForm(f);
    f.onsubmit = e => { e.preventDefault(); const d = formData(f); sendForm(f, "/leads", { ...d, kind: "callback" }, () => { f.outerHTML = okBox("Заявка принята", "Мы перезвоним вам в ближайшее рабочее время."); }); };
  });
}
function compatModal(p) {
  modal(`<h3>Уточнить совместимость</h3><p class="hint">Менеджер проверит деталь по VIN вашего автомобиля и ответит. Автоматической проверки на сайте нет — смотрит человек.</p>
    <div class="info" style="margin:0 0 16px"><div><span>Деталь</span><b>${esc(p.title)}</b></div>${p.oem ? `<div><span>OEM</span><b class="mono">${esc(p.oem)}</b></div>` : ""}</div>
    <form id="cpf">${hp()}<div class="fld"><label>VIN автомобиля</label><input name="vin" maxlength="17" class="mono" style="text-transform:uppercase" placeholder="17 символов"><span class="help">Если VIN нет под рукой — укажите марку, модель и год в комментарии</span></div>
    <div class="fld"><label>Телефон *</label><input name="phone" type="tel" required placeholder="+7"></div>
    <div class="fld"><label>Комментарий</label><input name="text" placeholder="Например: Tucson 2022, 2.0"></div>
    <button class="btn block">Отправить менеджеру</button></form>`, m => {
    const f = $("#cpf", m); armForm(f);
    f.onsubmit = e => { e.preventDefault(); const d = formData(f); d.vin = (d.vin || "").toUpperCase().trim(); d.items = [{ oem: p.oem, name: p.title, qty: 1 }]; d.car = carLabel(p); d.kind = "compat";
      sendForm(f, "/leads", d, () => { f.outerHTML = okBox("Запрос отправлен", "Менеджер проверит совместимость и свяжется с вами.", `Проверьте, пожалуйста, совместимость: ${p.title} (OEM ${p.oem || "—"}) ${abs(partUrl(p))}${d.vin ? "\nVIN: " + d.vin : ""}`); }); };
  });
}

// ---------- страницы ----------
async function pageHome(app) {
  const own = ownLocs(), part = META.locations.filter(l => l.kind === "partner");
  app.innerHTML = `
  <section class="hero">${S.hero_image ? `<div class="bgimg" style="background-image:url('${esc(imgUrl(S.hero_image))}')"></div>` : ""}<img class="wm" src="/assets/logo-mark-white.png" alt="">
    <div class="wrap">
      <div class="eyebrow rv">Hyundai · Kia · только оригинал</div>
      <h1 class="rv">Auto Parts<span>Store</span></h1>
      <p class="lead rv">${S.hero_title ? `<b>${esc(S.hero_title)}</b> ` : ""}${esc(S.hero_text)}</p>
      <div class="acts rv"><a class="btn light" href="#find" data-scroll>Подобрать запчасть <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a><a class="btn line" href="/vin" data-link>Подбор по VIN</a></div>
      <div class="sp"></div>
      <div id="find" class="rv">${finder()}<div class="finder-note">Не нашли модель или деталь? <a href="/vin" data-link>Отправьте VIN</a> или <a href="/vin?tab=oem" data-link>список артикулов</a> — проверим наличие.</div></div>
    </div>
  </section>


  <section class="s"><div class="wrap">
    <div class="sh rv"><div><div class="eyebrow">Марки и модели</div><h2>Выберите автомобиль</h2></div><p>Все модели и поколения Hyundai и Kia. Оригинальные детали из Южной Кореи — если нужной нет в каталоге, подберём по VIN.</p></div>
    <div class="brands">${META.brands.map(b => { const ms = modelsOf(b.id), top = [...ms].sort((x, y) => countIn(null, y.id) - countIn(null, x.id)).slice(0, 8).filter(m => countIn(null, m.id) > 0);
      const row = m => { const n = countIn(null, m.id); return `<a href="/catalog?brand=${b.slug}&model=${m.slug}" data-link data-mn="${esc(m.name.toLowerCase())}"><b>${esc(m.name)}</b><small>${modelYears(m.id)}</small><em>${n ? n.toLocaleString("ru-RU") : ""}</em></a>`; };
      return `<div class="bcard rv"><h3>${esc(b.name)} <a href="/catalog?brand=${b.slug}" data-link>Все детали</a></h3><div class="sub">${ms.length} ${ms.length % 10 === 1 && ms.length % 100 !== 11 ? "модель" : [2, 3, 4].includes(ms.length % 10) && ![12, 13, 14].includes(ms.length % 100) ? "модели" : "моделей"}${(t => t ? " · " + t.toLocaleString("ru-RU") + " деталей" : "")(ms.reduce((a, m) => a + countIn(null, m.id), 0))}</div>
      <div class="msearch"><input type="search" placeholder="Найти модель ${esc(b.name)}…" data-msearch autocomplete="off"></div>
      ${top.length ? `<div class="mtop"><div class="mlab">Популярные</div><div class="mchips">${top.map(m => `<a href="/catalog?brand=${b.slug}&model=${m.slug}" data-link>${esc(m.name)}</a>`).join("")}</div></div>` : ""}
      <details class="mall"><summary>Все модели ${esc(b.name)} <span>${ms.length}</span></summary><div class="mlist">${ms.map(row).join("")}</div></details>
      <div class="mlist mres" hidden></div></div>`; }).join("") || `<div class="empty">Справочник моделей загружается…</div>`}</div>
  </div></section>

  <section class="s white"><div class="wrap">
    <div class="sh rv"><div><div class="eyebrow">Каталог</div><h2>Популярные категории запчастей</h2></div><a class="more" href="/catalog" data-link>Весь каталог →</a></div>
    <div class="cats">${groups().map((g, i) => { const ss = subs(g.id); return `<div class="cat rv"><span class="ic">${icon(g.icon)}</span><h3><a href="/catalog?cat=${g.slug}" data-link>${esc(g.name)}</a></h3><ul>${ss.slice(0, 5).map(s => `<li><a href="/catalog?cat=${s.slug}" data-link>${esc(s.name)}</a></li>`).join("")}</ul><a class="all" href="/catalog?cat=${g.slug}" data-link>Все ${ss.length} подкатегорий →</a></div>`; }).join("")}
      <a class="cat rv" href="/vin?tab=oem" data-link style="justify-content:center"><span class="ic">${icon("other")}</span><h3>Нужна редкая деталь?</h3><ul><li>Отправьте один или несколько OEM-артикулов — проверим наличие у нас и у поставщиков в Корее.</li></ul><span class="all">Запрос по артикулам →</span></a>
    </div>
  </div></section>

  <section class="s graph"><div class="wrap explore">
    <div class="rv"><div class="eyebrow">Интерактивный подбор</div><h2 style="font-size:clamp(28px,3.4vw,44px);letter-spacing:-.03em;line-height:1.05;margin:12px 0 14px">Нажмите на нужную часть автомобиля</h2><p style="color:var(--muted-d)">Покажем подходящие оригинальные детали в каталоге.</p>
      <div class="zone-list">${[["kapoty", "Капоты"], ["bampery", "Бамперы"], ["fary", "Фары"], ["fonari", "Фонари"], ["dveri", "Двери"], ["krylya", "Крылья"], ["zerkala", "Зеркала"], ["stekla", "Стёкла"], ["shassi", "Шасси"], ["dvigateli", "Двигатели"], ["kpp", "КПП"]].map(([s, t]) => `<a href="/catalog?cat=${s}" data-link>${t}</a>`).join("")}</div></div>
    <div class="rv">${carSvg()}</div>
  </div></section>

  <section class="s"><div class="wrap">
    <div class="sh rv"><div><div class="eyebrow">Почему мы</div><h2>Оригинальные детали без компромиссов</h2></div></div>
    <div class="adv rv">
      <div><span class="n">01</span><b>Только оригинал Hyundai и Kia</b><p>Новые заводские детали и оригинал с автомобилей. Без копий и аналогов.</p></div>
      <div><span class="n">02</span><b>Подбор по VIN менеджером</b><p>Совместимость проверяет человек по каталогу производителя, а не алгоритм.</p></div>
      <div><span class="n">03</span><b>От двигателя до клипсы</b><p>Крупные узлы, кузов, электрика, салон и мелкие оригинальные комплектующие.</p></div>
      <div><span class="n">04</span><b>Казахстан и СНГ</b><p>Свои магазины, склад в Шымкенте, партнёрские точки и доставка в страны СНГ.</p></div>
    </div>
  </div></section>

  <section class="s dark"><div class="wrap">
    <div class="sh rv"><div><div class="eyebrow">География</div><h2>Где нас найти</h2></div><p>Собственные магазины и склад AUTO PARTS STORE, а также партнёрские точки в других городах.</p></div>
    <div class="geo">
      <div class="geo-col own rv"><h3>AUTO PARTS STORE</h3><div class="sub">Собственные магазины и склад</div>${own.map(locRow).join("") || '<p class="sub">Добавьте точки в админ-панели</p>'}</div>
      <div class="geo-col rv"><h3>Партнёрские точки</h3><div class="sub">Независимые партнёры — не наши филиалы. Заказ через партнёров согласовывается с нашим менеджером.</div>${part.map(locRow).join("") || '<p class="sub">Партнёров пока нет</p>'}</div>
    </div>
  </div></section>

  <section class="s"><div class="wrap">
    <div class="sh rv"><div><div class="eyebrow">Доставка</div><h2>Отправляем по Казахстану и в страны СНГ</h2></div><a class="more" href="/delivery" data-link>Подробнее о доставке →</a></div>
    ${deliveryGrid()}
  </div></section>

  <section class="s white pr-light"><div class="wrap">
    <div class="principle">
      <div class="big rv"><div class="eyebrow">Наш принцип</div><h3 style="margin-top:16px">Только оригинал.<br>Никаких аналогов.</h3><p>Мы продаём исключительно оригинальные запчасти Hyundai и Kia. В каждой карточке сразу видно, какую деталь вы покупаете.</p></div>
      <div class="qcard rv"><span class="n">01</span>${qBadge("new")}<h4>Новый оригинал</h4><p>${COND.new.text}</p></div>
      <div class="qcard rv"><span class="n">02</span>${qBadge("used")}<h4>Оригинал с автомобиля</h4><p>${COND.used.text}</p></div>
    </div>
    <div class="no-analogs rv"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>Аналоги, копии, неоригинальные заменители и сторонние бренды мы не продаём и не показываем в каталоге.</div>
  </div></section>

  <section class="s dark" id="contact"><div class="wrap contact">
    <div class="rv"><div class="eyebrow">Контакты</div><h2>Поможем подобрать оригинальную деталь</h2>
      <a class="ph" href="${tel()}">${esc(S.phone)}</a>
      ${S.hours ? `<p style="color:var(--muted-d);margin:-8px 0 18px">${esc(S.hours)}</p>` : ""}
      <div class="ln"><a class="btn wa" href="${wa("Здравствуйте! Нужна запчасть.")}" target="_blank" rel="noopener">Написать в WhatsApp</a><a class="btn line" href="/vin" data-link>Подбор по VIN</a></div></div>
    <div class="panel rv"><h3>Обратный звонок</h3><p class="hint">Оставьте номер — перезвоним и поможем с подбором.</p>
      <form id="cb-inline">${hp()}<div class="row2"><div class="fld"><label>Имя</label><input name="name"></div><div class="fld"><label>Телефон *</label><input name="phone" type="tel" placeholder="+7" required></div></div>
      <div class="fld"><label>Комментарий</label><input name="text" placeholder="Модель, год, какая деталь нужна"></div><button class="btn light block">Перезвоните мне</button></form></div>
  </div></section>`;
  bindFinder(app); bindCar(app);
  $$("[data-msearch]", app).forEach(inp => inp.oninput = () => { const card = inp.closest(".bcard"), q = inp.value.trim().toLowerCase(), res = $(".mres", card);
    $(".mtop", card)?.toggleAttribute("hidden", !!q); $(".mall", card).toggleAttribute("hidden", !!q); res.hidden = !q;
    if (q) { const hits = $$(".mall .mlist a", card).filter(x => x.dataset.mn.replace(/[\s-]/g, "").includes(q.replace(/[\s-]/g, ""))); res.innerHTML = hits.map(x => x.outerHTML).join("") || `<div class="mnone">Модель не найдена — <a href="/vin" data-link>подберём по VIN</a></div>`; } });
  const f = $("#cb-inline", app); armForm(f);
  f.onsubmit = e => { e.preventDefault(); sendForm(f, "/leads", { ...formData(f), kind: "callback" }, () => { f.outerHTML = okBox("Заявка принята", "Перезвоним в ближайшее рабочее время."); }); };
  $$("[data-scroll]", app).forEach(a => a.onclick = e => { e.preventDefault(); $("#find").scrollIntoView({ behavior: "smooth", block: "center" }); });
}
function locRow(l) {
  return `<div class="loc"><b>${esc(l.city)}</b><span class="kind ${l.kind}">${LOC_KIND[l.kind]}</span>
    <div class="meta">${[l.name, l.address].filter(Boolean).map(esc).join(", ") || (l.kind === "partner" ? "Контакты партнёра — через нашего менеджера" : "Адрес уточняйте у менеджера")}${l.hours ? " · " + esc(l.hours) : ""}${l.phone ? ` · <a href="tel:${esc(l.phone.replace(/[^\d+]/g, ""))}">${esc(l.phone)}</a>` : ""}${l.note ? "<br>" + esc(l.note) : ""}</div></div>`;
}
function deliveryGrid() {
  const D = [
    ['<path d="M3 7h11v10H3zM14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', "По Казахстану", "Отправляем из Шымкента, Астаны и Павлодара во все регионы страны."],
    ['<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', "В Россию", "Оформляем документы для отправки. Условия согласовываем индивидуально."],
    ['<path d="M4 20h16M6 20V9l6-5 6 5v11"/><path d="M10 20v-6h4v6"/>', "Страны СНГ", "Возможна отправка в другие страны СНГ — уточните у менеджера."],
    ['<path d="M2 16l20-6-7 10-3-4-4 2z"/>', "Авиадоставка", "Для срочных заказов — отправка авиа. Стоимость рассчитываем по запросу."],
    ['<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M7 7V5h10v2"/>', "Транспортные компании", "Крупногабарит — двигатели, КПП, кузовные элементы — через ТК."],
    ['<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>', "Индивидуальные условия", "Сроки и стоимость согласовываем под каждый заказ."],
  ];
  return `<div class="deliv">${D.map(([p, t, d]) => `<div class="rv"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">${p}</svg><b>${t}</b><p>${d}</p></div>`).join("")}</div>
  <div class="notice rv">Мы не публикуем фиксированные сроки и тарифы: они зависят от габаритов детали, города и способа отправки. Менеджер рассчитает доставку перед оплатой.</div>`;
}

async function pageCatalog(app, params) {
  const f = Object.fromEntries(params);
  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== "page") p.delete("page"); go("/catalog?" + p, true); };
  const c = f.cat && cat(f.cat), b = f.brand && brand(f.brand), m = f.model && model(f.model), g = f.gen && gen(f.gen);
  const title = [c?.name, b?.name, m?.name, g?.name, f.year].filter(Boolean).join(" · ") || (f.q ? `Поиск: «${f.q}»` : "Каталог запчастей");
  document.title = title + " — AUTO PARTS STORE";
  app.innerHTML = `<section class="page-hd"><div class="wrap">
      <div class="crumbs"><a href="/" data-link>Главная</a> / <a href="/catalog" data-link>Каталог</a>${b ? ` / <a href="/catalog?brand=${b.slug}" data-link>${esc(b.name)}</a>` : ""}${m ? ` / ${esc(m.name)}` : ""}</div>
      <h1>${esc(title)}</h1><p>Только оригинальные запчасти Hyundai и Kia — новые и с автомобилей.</p>${finder(f, true)}</div></section>
    <div class="wrap"><div class="cat-layout">
      <aside class="filters" id="filters">
        <div class="fhead"><b style="font-size:18px">Фильтры</b><button class="btn sm" id="f-close">Показать</button></div>
        <h4>Качество</h4><div class="seg">
          <label><input type="radio" name="cond" value="" ${!f.cond ? "checked" : ""}>Любое</label>
          <label><input type="radio" name="cond" value="new" ${f.cond === "new" ? "checked" : ""}>${COND.new.label}<small id="cn-new"></small></label>
          <label><input type="radio" name="cond" value="used" ${f.cond === "used" ? "checked" : ""}>${COND.used.label}<small id="cn-used"></small></label></div>
        <h4>Наличие</h4><div class="avf">${[["", "", "Все товары", "в том числе под заказ"], ["in_stock", "ok", "Есть сейчас", "в магазине или на складе"], ["sup", "sup", `Со склада за ${leadMax()} ${dayWord(leadMax())}`, "привезём с регионального склада"]].map(([v, c, t, d]) => `<label class="${c}"><input type="radio" name="avail" value="${v}" ${(f.avail || "") === v ? "checked" : ""}><i></i><span><b>${t}</b><small>${d}</small></span><em id="av-${v || "all"}"></em></label>`).join("")}</div>
        <label class="avloc"><span>Где забрать</span><select id="f-loc"><option value="">Любой город</option>${ownLocs().map(l => `<option value="${l.id}" ${f.loc == l.id ? "selected" : ""}>${esc(l.city)} — ${LOC_KIND[l.kind].toLowerCase()}</option>`).join("")}</select></label>
        <h4>Категории</h4><div class="tree" id="tree"></div>
        <h4>Цена, ₸</h4><div class="two"><input type="number" id="f-min" placeholder="от" value="${esc(f.min || "")}"><input type="number" id="f-max" placeholder="до" value="${esc(f.max || "")}"></div>
        <button class="btn line-d block sm" style="margin-top:18px" id="f-reset">Сбросить всё</button>
      </aside>
      <div>
        <div class="toolbar"><span class="cnt" id="cnt">Загрузка…</span><button class="btn sm line-d filter-open" id="f-open">Фильтры</button>
          <select id="f-sort"><option value="">Сначала новые поступления</option><option value="stock" ${f.sort === "stock" ? "selected" : ""}>Сначала в наличии</option><option value="cheap" ${f.sort === "cheap" ? "selected" : ""}>Сначала дешевле</option><option value="exp" ${f.sort === "exp" ? "selected" : ""}>Сначала дороже</option></select></div>
        <div class="chips" id="chips"></div>
        <div class="grid" id="res">${'<div class="skel"></div>'.repeat(6)}</div><div class="pager" id="pager"></div>
      </div></div></div>`;
  bindFinder(app, { ...f });
  $$("[name=cond]", app).forEach(r => r.onchange = () => set("cond", r.value));
  $$("[name=avail]", app).forEach(r => r.onchange = () => set("avail", r.value));
  $("#f-loc", app).onchange = e => set("loc", e.target.value);
  $("#f-sort", app).onchange = e => set("sort", e.target.value);
  const price = () => { const p = new URLSearchParams(params); ["min", "max"].forEach(k => { const v = $("#f-" + k, app).value; v ? p.set(k, v) : p.delete(k); }); p.delete("page"); go("/catalog?" + p, true); };
  $("#f-min", app).onchange = price; $("#f-max", app).onchange = price;
  $("#f-reset", app).onclick = () => go("/catalog", true);
  $("#f-open", app).onclick = () => $("#filters", app).classList.add("on");
  $("#f-close", app).onclick = () => $("#filters", app).classList.remove("on");
  const L = { brand: v => brand(v)?.name, model: v => model(v)?.name, gen: v => gen(v)?.name, year: v => v + " г.", cat: v => cat(v)?.name, cond: v => COND[v]?.short, avail: v => v === "sup" ? `Со склада за ${leadMax()} ${dayWord(leadMax())}` : v === "fast" ? `Сейчас или за ${leadMax()} ${dayWord(leadMax())}` : "Есть сейчас", loc: v => META.locations.find(l => l.id == v)?.city, q: v => "«" + v + "»", min: v => "от " + money(v), max: v => "до " + money(v) };
  $("#chips", app).innerHTML = Object.entries(f).filter(([k, v]) => L[k] && v).map(([k, v]) => `<span data-k="${k}">${esc(L[k](v) || v)}</span>`).join("");
  $$("#chips span", app).forEach(s => s.onclick = () => { const p = new URLSearchParams(params); p.delete(s.dataset.k); if (s.dataset.k === "brand") ["model", "gen", "year"].forEach(k => p.delete(k)); if (s.dataset.k === "model") ["gen", "year"].forEach(k => p.delete(k)); p.delete("page"); go("/catalog?" + p, true); });

  let d;
  try { d = await api("/parts?" + new URLSearchParams(Object.entries(f).filter(([, v]) => v))); }
  catch (e) { $("#res", app).outerHTML = `<div class="empty"><h3>Каталог временно недоступен</h3><p>${esc(e.message)}</p><a class="btn wa" href="${wa()}" target="_blank" rel="noopener">Написать в WhatsApp</a></div>`; $("#cnt", app).textContent = ""; return; }
  const fc = d.facets.cat || {};
  const cnt = id => [id, ...subs(id).map(s => s.id)].reduce((a, x) => a + (fc[x] || 0), 0);
  const selGroup = c && (c.parent_id ? cat(c.parent_id) : c);
  $("#tree", app).innerHTML = `<a href="#" data-cat="" class="${!f.cat ? "on" : ""}">Все категории<small>${d.total && !f.cat ? d.total : ""}</small></a>` + groups().map(gr => `<a href="#" data-cat="${gr.slug}" class="grp ${f.cat === gr.slug ? "on" : ""}">${esc(gr.name)}<small>${cnt(gr.id) || ""}</small></a>${selGroup?.id === gr.id ? `<div class="subs">${subs(gr.id).map(s => `<a href="#" data-cat="${s.slug}" class="${f.cat === s.slug ? "on" : ""}">${esc(s.name)}<small>${fc[s.id] || ""}</small></a>`).join("")}</div>` : ""}`).join("");
  $$("#tree a", app).forEach(a => a.onclick = e => { e.preventDefault(); set("cat", a.dataset.cat); });
  const fa = d.facets.avail || {}; [["all", fa.total], ["in_stock", fa.now], ["sup", fa.sup]].forEach(([k, n]) => { const e = $("#av-" + k, app); if (e) e.textContent = n ?? ""; }); $("#cn-new", app).textContent = d.facets.cond?.new || ""; $("#cn-used", app).textContent = d.facets.cond?.used || "";
  $("#cnt", app).textContent = d.total ? `Найдено: ${d.total}` : "";
  const res = $("#res", app);
  if (!d.items.length) {
    const ask = [b?.name, m?.name, g?.name, f.year, c?.name, f.q].filter(Boolean).join(", ");
    res.outerHTML = `<div class="empty"><h3>${Object.keys(f).length ? "По этим параметрам позиций пока нет" : "Каталог наполняется"}</h3><p>Каталог на сайте — это часть нашего ассортимента. Оставьте запрос: менеджер проверит наличие на складе и у поставщиков в Южной Корее.</p>
      <div class="ln"><a class="btn" href="/vin${ask ? "?part=" + encodeURIComponent(ask) : ""}" data-link>Подбор по VIN</a><a class="btn line-d" href="/vin?tab=oem" data-link>Запрос по артикулам</a><a class="btn wa" href="${wa("Здравствуйте! Ищу оригинальную запчасть" + (ask ? ": " + ask : ""))}" target="_blank" rel="noopener">WhatsApp</a></div></div>`;
  } else { res.innerHTML = d.items.map(card).join(""); bindCards(res, d.items); }
  const pages = Math.ceil(d.total / d.per), cur = d.page;
  if (pages > 1) {
    const nums = [...new Set([1, cur - 2, cur - 1, cur, cur + 1, cur + 2, pages].filter(n => n >= 1 && n <= pages))].sort((a, b) => a - b);
    $("#pager", app).innerHTML = nums.map(n => `<button class="${n === cur ? "on" : ""}" data-pg="${n}">${n}</button>`).join("");
    $$("[data-pg]", app).forEach(x => x.onclick = () => { set("page", x.dataset.pg); });
  }
}

async function pageProduct(app, id) {
  app.innerHTML = '<div class="wrap" style="padding:40px 24px"><div class="skel"></div></div>';
  let p; try { p = await api("/parts/" + id); } catch { p = null; }
  if (!p) { app.innerHTML = `<div class="wrap" style="padding:60px 24px"><div class="empty"><h3>Товар не найден</h3><p>Возможно, деталь уже продана. Оставьте запрос — подберём аналогичную оригинальную позицию.</p><div class="ln"><a class="btn" href="/catalog" data-link>В каталог</a><a class="btn line-d" href="/vin" data-link>Подбор по VIN</a></div></div></div>`; return; }
  CACHE[p.id] = p; document.title = p.title + " — AUTO PARTS STORE";
  const imgs = p.images || [], b = brand(p.brand_id), m = model(p.model_id), c = cat(p.category_id), gr = c && c.parent_id ? cat(c.parent_id) : null;
  const own = ownLocs(), sups = supLocs().filter(l => (p.stock || {})[l.id] > 0);
  app.innerHTML = `<section class="page-hd" style="padding:22px 0"><div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / <a href="/catalog" data-link>Каталог</a>${gr ? ` / <a href="/catalog?cat=${gr.slug}" data-link>${esc(gr.name)}</a>` : ""}${c ? ` / <a href="/catalog?cat=${c.slug}" data-link>${esc(c.name)}</a>` : ""}</div></div></section>
  <div class="wrap"><div class="prod">
    <div class="gal"><div class="main" id="gmain">${imgs[0] ? `<img src="${esc(imgUrl(imgs[0]))}" alt="${esc(p.title)}">` : placeholder(p, cat, catIcon(p), true)}</div>
      ${imgs.length > 1 ? `<div class="th">${imgs.map((s, i) => `<img src="${esc(imgUrl(s))}" class="${i ? "" : "on"}" alt="">`).join("")}</div>` : ""}
      ${p.description ? `<div class="desc">${esc(p.description)}</div>` : ""}</div>
    <div class="pinfo">
      ${qBadge(p.condition)}
      <h1>${esc(p.title)}</h1>
      ${p.oem ? `<div class="oemline">OEM-артикул <b id="oem" title="Скопировать">${esc(p.oem)}</b></div>` : ""}
      <div class="buy">
        <div class="price ${p.price ? "" : "req"}">${p.price ? money(p.price) : "Цена по запросу"}</div>
        <div class="stock">${own.filter(l => p.stock[l.id] > 0).map(l => `<div class="stock-row"><span>${esc(l.city)} · ${LOC_KIND[l.kind].toLowerCase()}</span><b class="y">${p.stock[l.id]} шт.</b></div>`).join("")}${sups.map(l => `<div class="stock-row"><span>${esc(l.name || "Региональный склад")} · ${esc(l.city)}</span><b>перемещение в магазин${+l.lead_days ? " " + l.lead_days + " " + dayWord(+l.lead_days) : ""}</b></div>`).join("")}${!p.qty_total && !sups.length ? `<div class="stock-row"><span>Наличие</span><b>Под заказ — уточнит менеджер</b></div>` : ""}</div>
        <div class="acts"><button class="btn" id="order">Заказать</button><button class="btn line-d" id="compat">Уточнить совместимость</button>
          <a class="btn wa" target="_blank" rel="noopener" href="${wa(`Здравствуйте! Интересует: ${p.title}\nOEM: ${p.oem || "—"}\n${abs(partUrl(p))}`)}">Спросить в WhatsApp</a></div>
      </div>
      ${p.compat_verified ? `<div class="compat ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12l5 5 9-10"/></svg><div><b>Совместимость подтверждена</b><br>${esc(carLabel(p))}${p.compat_note ? "<br>" + esc(p.compat_note) : ""}</div></div>`
        : `<div class="compat warn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg><div><b>Совместимость не подтверждена</b><br>Указанная применимость — справочная. Перед заказом менеджер проверит деталь по VIN вашего автомобиля.${p.compat_note ? "<br>" + esc(p.compat_note) : ""}</div></div>`}
      <div class="info">
        <div><span>Качество</span><b>${COND[p.condition]?.label}</b></div>
        <div><span>Марка</span><b>${esc(b?.name || "—")}</b></div>
        <div><span>Модель</span><b>${esc([m?.name, gen(p.generation_id)?.name].filter(Boolean).join(" ") || "—")}</b></div>
        <div><span>Годы выпуска</span><b>${p.year_from ? `${p.year_from}–${p.year_to || "н.в."}` : gen(p.generation_id) ? yrs(gen(p.generation_id)) : "уточняйте"}</b></div>
        <div><span>Категория</span><b>${esc(c?.name || "—")}</b></div>
      </div>
    </div></div>
    <div class="sh"><h2 style="font-size:28px">Ещё для ${esc([b?.name, m?.name].filter(Boolean).join(" ") || "этой модели")}</h2></div>
    <div class="grid" id="rel" style="margin-bottom:70px"></div></div>`;
  $$(".th img", app).forEach(t => t.onclick = () => { $("#gmain", app).innerHTML = `<img src="${t.src}" alt="">`; $$(".th img", app).forEach(x => x.classList.toggle("on", x === t)); });
  $("#order", app).onclick = () => { if (!cart.has(p.id)) cart.add(p); go("/cart"); };
  $("#compat", app).onclick = () => compatModal(p);
  $("#oem", app)?.addEventListener("click", () => { navigator.clipboard?.writeText(p.oem); toast("Артикул скопирован"); });
  try {
    const rel = await api("/parts?per=5&" + new URLSearchParams(m ? { model: m.slug } : b ? { brand: b.slug } : {}));
    const items = rel.items.filter(x => x.id != p.id).slice(0, 3);
    if (items.length) { $("#rel", app).innerHTML = items.map(card).join(""); bindCards($("#rel", app), items); } else { $("#rel", app).previousElementSibling.remove(); }
  } catch { }
}

function pageCart(app) {
  const c = cart.get();
  document.title = "Корзина — AUTO PARTS STORE";
  const hd = `<section class="page-hd"><div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Корзина</div><h1>Корзина</h1></div></section>`;
  if (!c.length) { app.innerHTML = hd + `<div class="wrap" style="padding:40px 24px 80px"><div class="empty"><h3>Корзина пуста</h3><p>Выберите детали в каталоге или отправьте запрос по VIN — подберём оригинальную запчасть.</p><div class="ln"><a class="btn" href="/catalog" data-link>Перейти в каталог</a><a class="btn line-d" href="/vin" data-link>Подбор по VIN</a></div></div></div>`; return; }
  const total = c.reduce((a, b) => a + b.price * b.qty, 0), noPrice = c.some(i => !i.price);
  app.innerHTML = hd + `<div class="wrap"><div class="cart"><div>${c.map(i => `<div class="ci"><a class="ph" href="${partUrl(i)}" data-link>${i.image ? `<img src="${esc(imgUrl(i.image))}" alt="">` : icon("other", "ph-ic")}</a>
      <div><div style="margin-bottom:6px">${qBadge(i.condition)}</div><a href="${partUrl(i)}" data-link style="font-weight:700">${esc(i.title)}</a><div class="mono" style="font-size:12.5px;color:var(--muted)">OEM ${esc(i.oem || "—")}</div><div style="font-weight:800;margin-top:4px">${i.price ? money(i.price) : "Цена по запросу"}</div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px"><div class="qty"><button data-q="${i.id}" data-d="-1" aria-label="Меньше">−</button><b>${i.qty}</b><button data-q="${i.id}" data-d="1" aria-label="Больше">+</button></div><button data-rm="${i.id}" style="border:0;background:none;color:var(--muted);cursor:pointer;font-size:13px">Удалить</button></div></div>`).join("")}</div>
    <form class="box" id="order">${hp()}<h3>Оформление заказа</h3>
      <div class="row2"><div class="fld"><label>Имя</label><input name="name" autocomplete="name"></div><div class="fld"><label>Телефон *</label><input name="phone" type="tel" required placeholder="+7" autocomplete="tel"></div></div>
      <div class="row2"><div class="fld"><label>Страна</label><select name="country">${COUNTRIES.map(x => `<option>${x}</option>`).join("")}</select></div><div class="fld"><label>Город *</label><input name="city" required></div></div>
      <div class="fld"><label>Комментарий</label><textarea name="comment" placeholder="VIN автомобиля, удобное время звонка, способ доставки"></textarea></div>
      <div class="sum"><span>Итого</span><span>${money(total)}${noPrice ? " +" : ""}</span></div>
      ${noPrice ? `<p class="note" style="margin:0 0 12px">В заказе есть позиции с ценой по запросу — менеджер сообщит итоговую сумму.</p>` : ""}
      <button class="btn block">Отправить заказ</button>
      <button type="button" class="btn wa block" id="wa-send" style="margin-top:8px">Отправить через WhatsApp</button>
      <p class="note">Менеджер подтвердит наличие, совместимость и стоимость доставки. Оплата — после подтверждения.</p>
    </form></div></div>`;
  $$("[data-q]", app).forEach(b => b.onclick = () => { const c = cart.get(), it = c.find(x => x.id == b.dataset.q); it.qty = Math.max(1, Math.min(99, it.qty + +b.dataset.d)); cart.set(c); pageCart(app); });
  $$("[data-rm]", app).forEach(b => b.onclick = () => { cart.set(cart.get().filter(x => x.id != b.dataset.rm)); pageCart(app); });
  const f = $("#order", app); armForm(f);
  const extra = d => `\n${d.name ? "\nИмя: " + d.name : ""}${d.phone ? "\nТелефон: " + d.phone : ""}${d.city ? `\nДоставка: ${d.country}, ${d.city}` : ""}${d.comment ? "\nКомментарий: " + d.comment : ""}`;
  $("#wa-send", app).onclick = () => { const d = formData(f); window.open(wa(cartWa(c, extra(d))), "_blank", "noopener"); };
  f.onsubmit = e => {
    e.preventDefault(); const d = formData(f); d.items = c.map(i => ({ id: i.id, qty: i.qty }));
    if (!d.city.trim()) { toast("Укажите город доставки"); return; }
    sendForm(f, "/orders", d, r => {
      const text = cartWa(c, `\nЗаказ №${r.id}` + extra(d));
      cart.set([]); scrollTo(0, 0);
      app.innerHTML = hd.replace("<h1>Корзина</h1>", "<h1>Заказ принят</h1>") + `<div class="wrap" style="padding:40px 24px 80px"><div class="box">${okBox(`Заказ №${r.id} принят`, "Менеджер свяжется с вами, подтвердит наличие, совместимость и рассчитает доставку.", text)}<p style="text-align:center"><a href="/catalog" data-link style="font-weight:700;border-bottom:1px solid">Вернуться в каталог</a></p></div></div>`;
    });
  };
}

function pageVin(app, params) {
  const tab = params.get("tab") === "oem" ? "oem" : "vin";
  document.title = "Подбор запчастей по VIN — AUTO PARTS STORE";
  app.innerHTML = `<section class="page-hd"><div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Подбор запчастей</div><h1>Подбор запчастей по VIN</h1><p>Отправьте VIN или список OEM-артикулов — менеджер найдёт оригинальные детали и пришлёт варианты с ценами.</p></div></section>
  <div class="wrap"><div class="req-layout">
    <div>
      <div class="steps">
        <div><i>1</i><div><b>Отправьте VIN и список деталей</b><span>VIN указан в техпаспорте и под лобовым стеклом. Можно сразу несколько позиций.</span></div></div>
        <div><i>2</i><div><b>Менеджер проверит по каталогу производителя</b><span>Подберёт оригинальные номера и проверит наличие на складе и у поставщиков в Южной Корее.</span></div></div>
        <div><i>3</i><div><b>Получите варианты</b><span>Новый оригинал или оригинал с автомобиля — с ценой, наличием и условиями доставки.</span></div></div>
      </div>
      <div class="honest">Проверку совместимости выполняет менеджер вручную. Сайт не определяет совместимость автоматически и не показывает непроверенные данные как достоверные.</div>
    </div>
    <div class="box">
      <div class="tabs"><button data-tab="vin" class="${tab === "vin" ? "on" : ""}">По VIN</button><button data-tab="oem" class="${tab === "oem" ? "on" : ""}">По артикулам</button></div>
      <form id="vinf" class="${tab === "vin" ? "" : "hide"}">${hp()}
        <div class="fld"><label>VIN автомобиля *</label><input name="vin" maxlength="17" class="mono" style="text-transform:uppercase;letter-spacing:.08em" placeholder="KMHJ381ABMU000000" required autocomplete="off"><span class="help" id="vin-help">17 символов: латинские буквы (кроме I, O, Q) и цифры</span></div>
        <div class="fld"><label>Какие детали нужны *</label><textarea name="text" required placeholder="Например:&#10;капот&#10;передний бампер&#10;левая фара">${esc(params.get("part") || "")}</textarea><span class="help">Каждую деталь — с новой строки</span></div>
        <div class="fld"><label>Предпочтительное качество</label><select name="pref"><option value="">Любое — предложите варианты</option><option>${COND.new.label}</option><option>${COND.used.label}</option></select></div>
        <div class="row2"><div class="fld"><label>Имя</label><input name="name"></div><div class="fld"><label>Телефон *</label><input name="phone" type="tel" required placeholder="+7"></div></div>
        <button class="btn block">Отправить заявку менеджеру</button></form>
      <form id="oemf" class="${tab === "oem" ? "" : "hide"}">${hp()}
        <div class="fld"><label>Артикулы *</label><div class="oem-rows" id="rows"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm line-d" id="add-row">+ Ещё артикул</button><button type="button" class="btn sm line-d" id="paste">Вставить списком</button></div></div>
        <div class="fld"><label>VIN (если есть)</label><input name="vin" maxlength="17" class="mono" style="text-transform:uppercase"></div>
        <div class="row2"><div class="fld"><label>Имя</label><input name="name"></div><div class="fld"><label>Телефон *</label><input name="phone" type="tel" required placeholder="+7"></div></div>
        <button class="btn block">Отправить запрос</button></form>
    </div></div></div>`;
  $$(".tabs button", app).forEach(b => b.onclick = () => { $$(".tabs button", app).forEach(x => x.classList.toggle("on", x === b)); $("#vinf", app).classList.toggle("hide", b.dataset.tab !== "vin"); $("#oemf", app).classList.toggle("hide", b.dataset.tab !== "oem"); history.replaceState({}, "", "/vin" + (b.dataset.tab === "oem" ? "?tab=oem" : "")); });
  const vf = $("#vinf", app), of = $("#oemf", app); armForm(vf); armForm(of);
  const vin = vf.elements.vin, vh = $("#vin-help", app);
  vin.oninput = () => { vin.value = vin.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); const ok = /^[A-HJ-NPR-Z0-9]{17}$/.test(vin.value); vh.textContent = vin.value.length ? (ok ? "✓ VIN выглядит корректно" : `${vin.value.length} из 17 символов${/[IOQ]/.test(vin.value) ? " · буквы I, O, Q в VIN не используются" : ""}`) : "17 символов: латинские буквы (кроме I, O, Q) и цифры"; vh.classList.toggle("bad", !!vin.value.length && !ok && (vin.value.length >= 17 || /[IOQ]/.test(vin.value))); };
  vf.onsubmit = e => {
    e.preventDefault(); const d = formData(vf); d.vin = d.vin.toUpperCase();
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(d.vin)) { vh.classList.add("bad"); vh.textContent = "Проверьте VIN — нужно ровно 17 символов"; vin.focus(); return; }
    const lines = d.text.split("\n").map(s => s.trim()).filter(Boolean);
    d.items = lines.map(n => ({ name: n, qty: 1 })); if (d.pref) d.text += "\nКачество: " + d.pref; d.kind = "vin";
    sendForm(vf, "/leads", d, r => { vf.outerHTML = okBox(`Заявка №${r.id} отправлена`, "Менеджер проверит детали по VIN и свяжется с вами.", `Подбор по VIN (заявка №${r.id})\nVIN: ${d.vin}\n${lines.map(l => "• " + l).join("\n")}`); });
  };
  const rows = $("#rows", app);
  const addRow = (o = "", n = "", q = 1) => { const r = document.createElement("div"); r.className = "oem-row"; r.innerHTML = `<input placeholder="OEM-артикул" class="mono" value="${esc(o)}"><input placeholder="Название (необяз.)" value="${esc(n)}"><input type="number" min="1" value="${q}" aria-label="Количество"><button type="button" aria-label="Удалить">×</button>`; $("button", r).onclick = () => { r.remove(); if (!rows.children.length) addRow(); }; rows.appendChild(r); };
  addRow(); addRow();
  $("#add-row", app).onclick = () => addRow();
  $("#paste", app).onclick = () => modal(`<h3>Вставить список артикулов</h3><p class="hint">По одному в строке. Можно через пробел указать количество: <span class="mono">86511-N9000 2</span></p><div class="fld"><textarea id="pl" style="min-height:180px" class="mono"></textarea></div><button class="btn block" id="pl-ok">Добавить</button>`, (m, close) => {
    $("#pl-ok", m).onclick = () => { const ls = $("#pl", m).value.split(/\n/).map(s => s.trim()).filter(Boolean); [...rows.children].forEach(r => { if (!$("input", r).value) r.remove(); }); ls.forEach(l => { const mm = l.match(/^(\S+)(?:\s+(\d+))?(?:\s+(.*))?$/); addRow(mm[1], mm[3] || "", mm[2] || 1); }); close(); };
  });
  of.onsubmit = e => {
    e.preventDefault(); const d = formData(of); d.vin = (d.vin || "").toUpperCase().trim();
    d.items = [...rows.children].map(r => { const [o, n, q] = $$("input", r).map(i => i.value.trim()); return { oem: o, name: n, qty: +q || 1 }; }).filter(i => i.oem);
    if (!d.items.length) { toast("Добавьте хотя бы один артикул"); return; }
    d.kind = "oem"; if (d.vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(d.vin)) { toast("Проверьте VIN или оставьте поле пустым"); return; }
    sendForm(of, "/leads", d, r => { of.outerHTML = okBox(`Запрос №${r.id} отправлен`, "Менеджер проверит наличие по каждому артикулу и свяжется с вами.", `Запрос по артикулам (№${r.id})\n${d.items.map(i => `• ${i.oem} ${i.name} × ${i.qty}`).join("\n")}`); });
  };
}

function pageDelivery(app) {
  document.title = "Доставка — AUTO PARTS STORE";
  app.innerHTML = `<section class="page-hd"><div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Доставка</div><h1>Доставка</h1><p>Отправляем оригинальные запчасти по Казахстану, в Россию и другие страны СНГ.</p></div></section>
  <section class="s tight"><div class="wrap">${deliveryGrid()}
    <div class="prose"><h2>Как рассчитывается доставка</h2><p>Стоимость и сроки зависят от габаритов и веса детали, города получателя и способа отправки. Крупные узлы — двигатели, коробки передач, кузовные элементы — отправляем транспортными компаниями, небольшие детали — курьерскими службами или авиа.</p>
    <p>Менеджер рассчитает доставку после подтверждения наличия и совместимости детали. Сроки и тарифы на сайте не публикуем, потому что они согласовываются индивидуально для каждого заказа.</p>
    <h2>Отправка в Россию и страны СНГ</h2><p>Готовим документы для отправки, при необходимости — полное оформление. Условия, способ и стоимость согласовываются с менеджером до оплаты.</p>
    <div class="ln" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:26px"><a class="btn wa" href="${wa("Здравствуйте! Хочу уточнить доставку.")}" target="_blank" rel="noopener">Уточнить доставку в WhatsApp</a><button class="btn line-d" data-callback>Обратный звонок</button></div></div>
  </div></section>`;
}
function pageContacts(app) {
  document.title = "Контакты — AUTO PARTS STORE";
  const own = ownLocs(), part = META.locations.filter(l => l.kind === "partner");
  app.innerHTML = `<section class="page-hd"><div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Контакты</div><h1>Контакты</h1><p>Собственные магазины и склад AUTO PARTS STORE и партнёрские точки.</p></div></section>
  <section class="s tight dark"><div class="wrap">
    <div class="contact" style="margin-bottom:40px"><div><div class="eyebrow">Единый номер</div><a class="ph" href="${tel()}">${esc(S.phone)}</a>${S.hours ? `<p style="color:var(--muted-d)">${esc(S.hours)}</p>` : ""}
      <div class="ln"><a class="btn wa" href="${wa("Здравствуйте!")}" target="_blank" rel="noopener">WhatsApp</a>${S.telegram ? `<a class="btn line" href="https://t.me/${esc(S.telegram.replace(/^@|https?:\/\/t\.me\//g, ""))}" target="_blank" rel="noopener">Telegram</a>` : ""}${S.instagram ? `<a class="btn line" href="https://instagram.com/${esc(S.instagram.replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, ""))}" target="_blank" rel="noopener">Instagram</a>` : ""}<button class="btn line" data-callback>Обратный звонок</button></div>
      ${S.email ? `<p style="margin-top:18px"><a href="mailto:${esc(S.email)}" style="border-bottom:1px solid">${esc(S.email)}</a></p>` : ""}</div><div></div></div>
    <div class="geo">
      <div class="geo-col own"><h3>AUTO PARTS STORE</h3><div class="sub">Собственные магазины и склад</div>${own.map(locRow).join("")}</div>
      <div class="geo-col"><h3>Партнёрские точки</h3><div class="sub">Независимые партнёры, не филиалы AUTO PARTS STORE.</div>${part.map(locRow).join("")}</div>
    </div></div></section>`;
}

// ---------- роутер ----------
function go(url, replace) { history[replace ? "replaceState" : "pushState"]({}, "", url); route(!replace); }
let io;
async function route(scroll = true) {
  const app = $("#app"), u = new URL(location.href), path = u.pathname.replace(/\/+$/, "") || "/";
  $("#drawer").classList.remove("on");
  document.title = "AUTO PARTS STORE — оригинальные запчасти Hyundai и Kia";
  $$("#nav a").forEach(a => a.classList.toggle("on", path.startsWith(new URL(a.href).pathname) && path !== "/"));
  let m;
  if (path === "/") await pageHome(app);
  else if (path === "/catalog") await pageCatalog(app, u.searchParams);
  else if ((m = path.match(/^\/p\/(\d+)/))) await pageProduct(app, m[1]);
  else if (path === "/cart") pageCart(app);
  else if (path === "/vin") pageVin(app, u.searchParams);
  else if (path === "/delivery") pageDelivery(app);
  else if (path === "/contacts") pageContacts(app);
  else app.innerHTML = `<div class="wrap" style="padding:80px 24px"><div class="empty"><h3>Страница не найдена</h3><p>Возможно, ссылка устарела.</p><div class="ln"><a class="btn" href="/" data-link>На главную</a><a class="btn line-d" href="/catalog" data-link>В каталог</a></div></div></div>`;
  if (scroll) scrollTo(0, 0);
  io?.disconnect();
  io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".rv").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 60 + "ms"; io.observe(el); });
}
document.addEventListener("click", e => {
  const cb = e.target.closest("[data-callback]"); if (cb) { e.preventDefault(); $("#drawer").classList.remove("on"); return callbackModal(); }
  const a = e.target.closest("a[data-link]");
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && a.origin === location.origin) { e.preventDefault(); go(a.pathname + a.search); }
});
addEventListener("popstate", () => route(false));
$("#menu-btn").onclick = () => $("#drawer").classList.add("on");
$("#drawer").onclick = e => { if (e.target.id === "drawer") e.currentTarget.classList.remove("on"); };

(async () => {
  await loadMeta();
  for (const id of ["hd-phone", "f-phone", "dr-phone"]) { const el = $("#" + id); el.href = tel(); el.textContent = S.phone; }
  $("#f-wa").href = $("#fab").href = wa("Здравствуйте! Пишу с сайта AUTO PARTS STORE.");
  $("#year").textContent = NOW_Y;
  badge(); route(false);
})();
