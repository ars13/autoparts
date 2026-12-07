// ===== Витрина: запчасти Hyundai / Kia =====
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => (Number(n) || 0).toLocaleString("ru-RU").replace(/,/g, " ") + " ₸";

import { MODELS, YEARS, CATS, CAT, COND, CITIES, icon } from "./consts.js";

const DEFAULT_SETTINGS = {
  shop_name: "KOREA PARTS", shop_tagline: "Запчасти Hyundai · Kia", logo_url: "",
  phone: "+7 700 000 00 00", whatsapp: "77000000000", instagram: "",
  hero_title: "Запчасти <em>Hyundai</em> и <em>Kia</em> 2018+ — оригинал из Кореи",
  hero_text: "Бамперы, фары, капоты, крылья и двери в наличии на 5 складах Казахстана. Новые и б/у оригиналы, подбор по VIN за 15 минут.",
  cities: JSON.stringify([
    { name: "Шымкент", addr: "Склад, опт и розница", main: true }, { name: "Алматы", addr: "Склад и выдача" },
    { name: "Астана", addr: "Склад и выдача" }, { name: "Караганда", addr: "Склад и выдача" }, { name: "Павлодар", addr: "Склад и выдача" },
  ]),
  delivery: "Отправляем по всему Казахстану (Казпочта, транспортные компании, такси между городами) и в Россию с полным оформлением документов.",
};

// ---------- data ----------
let SETTINGS = { ...DEFAULT_SETTINGS }, DEMO = null, DEMO_MODE = false;
async function demo() { if (!DEMO) DEMO = await (await fetch("/assets/demo.json")).json(); return DEMO; }
async function api(path, opts) {
  try {
    const r = await fetch("/api" + path, opts);
    if (r.status === 503 || r.status === 404 || !(r.headers.get("content-type") || "").includes("json")) throw new Error("demo");
    return await r.json();
  } catch (e) { DEMO_MODE = true; return null; }
}
const totalStock = p => Object.values(p.stock || {}).reduce((a, b) => a + (+b || 0), 0);
function filterLocal(list, f) {
  let r = list.filter(p => p.status !== "hidden");
  if (f.q) {
    const words = f.q.toLowerCase().replace(/[-\s]+/g, " ").split(" ").filter(Boolean);
    r = r.filter(p => { const s = `${p.title} ${p.oem} ${p.oem.replace(/-/g, "")} ${p.brand} ${p.model} ${CAT[p.category] || ""}`.toLowerCase(); return words.every(w => s.includes(w)); });
  }
  if (f.brand) r = r.filter(p => p.brand === f.brand);
  if (f.model) r = r.filter(p => p.model === f.model);
  if (f.year) r = r.filter(p => (!p.year_from || p.year_from <= +f.year) && (!p.year_to || p.year_to >= +f.year));
  if (f.cat) { const cs = f.cat.split(","); r = r.filter(p => cs.includes(p.category)); }
  if (f.cond) { const cs = f.cond.split(","); r = r.filter(p => cs.includes(p.condition)); }
  if (f.city) r = r.filter(p => (p.stock || {})[f.city] > 0);
  if (f.min) r = r.filter(p => p.price >= +f.min);
  if (f.max) r = r.filter(p => p.price <= +f.max);
  if (f.instock) r = r.filter(p => totalStock(p) > 0);
  const s = f.sort || "new";
  r.sort(s === "cheap" ? (a, b) => a.price - b.price : s === "exp" ? (a, b) => b.price - a.price : (a, b) => (b.created_at || "").localeCompare(a.created_at || "") || b.id - a.id);
  return r;
}
const PER = 24;
async function getProducts(f) {
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const d = !DEMO_MODE && await api("/products?" + qs);
  if (d) return d;
  const all = filterLocal(await demo(), f), page = +f.page || 1;
  return { items: all.slice((page - 1) * PER, page * PER), total: all.length, page, per: PER, facets: facets(all) };
}
function facets(list) {
  const f = { cat: {}, cond: {}, model: {} };
  list.forEach(p => { f.cat[p.category] = (f.cat[p.category] || 0) + 1; f.cond[p.condition] = (f.cond[p.condition] || 0) + 1; f.model[p.model] = (f.model[p.model] || 0) + 1; });
  return f;
}
async function getProduct(id) {
  const d = !DEMO_MODE && await api("/products/" + id);
  if (d) return d;
  return (await demo()).find(p => p.id == id) || null;
}
async function loadMeta() {
  const d = await api("/meta");
  if (d && d.settings) for (const [k, v] of Object.entries(d.settings)) if (v) SETTINGS[k] = v;
  return d;
}

// ---------- cart ----------
const CART_KEY = "khp_cart";
const cart = {
  get() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } },
  set(v) { try { localStorage.setItem(CART_KEY, JSON.stringify(v)); } catch { } badge(); },
  add(p, q = 1) { const c = cart.get(); const it = c.find(x => x.id === p.id); if (it) it.qty += q; else c.push({ id: p.id, qty: q, title: p.title, oem: p.oem, price: p.price, image: (p.images || [])[0] || "", category: p.category }); cart.set(c); },
  has: id => cart.get().some(x => x.id === id),
};
function badge() { const n = cart.get().reduce((a, b) => a + b.qty, 0); const b = $("#cart-n"); b.textContent = n; b.classList.toggle("hide", !n); }
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2200); }

const imgUrl = s => !s ? "" : /^(https?:|\/|data:)/.test(s) ? s : "/api/img/" + s;
const waLink = text => `https://wa.me/${(SETTINGS.whatsapp || "").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
const cities = () => { try { return JSON.parse(SETTINGS.cities); } catch { return []; } };

// ---------- components ----------
function card(p) {
  const st = totalStock(p), [cl, cc] = COND[p.condition] || ["", ""], img = (p.images || [])[0];
  const inCities = Object.entries(p.stock || {}).filter(([, v]) => v > 0).map(([k]) => k);
  return `<article class="pc">
    <a href="/p/${p.id}" data-link class="ph">${img ? `<img loading="lazy" src="${esc(imgUrl(img))}" alt="${esc(p.title)}">` : icon(p.category)}
      <div class="tags"><span class="tag ${cc}">${cl}</span>${p.old_price > p.price ? '<span class="tag sale">Скидка</span>' : ""}</div></a>
    <div class="bd">
      <div class="oem">${esc(p.oem)}</div>
      <a href="/p/${p.id}" data-link class="tt">${esc(p.title)}</a>
      <div class="av ${st ? "" : "no"}">${st ? "● В наличии: " + esc(inCities.slice(0, 2).join(", ")) + (inCities.length > 2 ? " +" + (inCities.length - 2) : "") : "Под заказ"}</div>
      <div class="ft"><div class="price">${money(p.price)}${p.old_price > p.price ? `<s>${money(p.old_price)}</s>` : ""}</div>
      <button class="add ${cart.has(p.id) ? "in" : ""}" data-add="${p.id}" aria-label="В корзину"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="${cart.has(p.id) ? "M5 12l5 5 9-10" : "M12 5v14M5 12h14"}"/></svg></button></div>
    </div></article>`;
}
let CARD_CACHE = {};
function bindAdd(root, list) {
  list.forEach(p => CARD_CACHE[p.id] = p);
  $$("[data-add]", root).forEach(b => b.onclick = e => {
    e.preventDefault(); const p = CARD_CACHE[b.dataset.add]; if (!p) return;
    if (!cart.has(p.id)) { cart.add(p); toast("Добавлено в корзину"); }
    else return go("/cart");
    b.classList.add("in"); b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12l5 5 9-10"/></svg>';
  });
}

const CAR_ZONES = [
  ["hood", "Капот", "M52 138 C110 120 180 114 228 118 L240 134 C170 134 110 140 58 152 Z"],
  ["headlight", "Фары", "M44 154 L108 144 L104 164 L40 172 Z"],
  ["grille", "Решётка радиатора", "M38 176 L100 170 L100 186 L38 192 Z"],
  ["bumper", "Передний бампер", "M36 196 L102 190 C104 200 104 208 104 218 L52 218 C42 216 36 208 36 196 Z"],
  ["fender", "Переднее крыло", "M112 142 L240 136 L238 172 C222 160 206 156 190 156 C150 156 120 168 108 184 Z"],
  ["mirror", "Зеркала", "M232 112 L262 106 L262 126 L238 128 Z"],
  ["glass", "Стёкла", "M250 124 L300 70 L362 66 L362 124 Z"],
  ["glass", "Стёкла", "M368 66 L466 64 L500 120 L368 124 Z"],
  ["door", "Передняя дверь", "M244 136 L362 130 L362 214 L238 214 L238 178 C240 160 242 150 244 136 Z"],
  ["door", "Задняя дверь", "M368 130 L470 128 C478 140 476 160 460 176 L452 214 L368 214 Z"],
  ["fender", "Заднее крыло", "M476 128 L566 126 L570 168 C552 160 530 158 510 160 C488 164 472 176 464 186 C470 170 480 150 476 128 Z"],
  ["taillight", "Задние фонари", "M572 118 L604 124 L604 152 L574 150 Z"],
  ["bumper", "Задний бампер", "M540 178 C556 170 580 168 606 172 L606 204 C604 214 594 218 584 218 L542 218 C544 202 544 190 540 178 Z"],
  ["fog", "Противотуманки", "M44 202 L64 200 L64 210 L46 212 Z"],
];
function carSvg() {
  return `<div class="car-box"><svg class="car" viewBox="20 40 610 220">
    <path class="body" d="M36 196 C34 168 42 146 60 138 C120 118 196 112 236 116 L298 62 C360 54 430 54 474 60 L524 116 C560 118 598 120 606 132 L608 204 C606 214 596 220 584 220 L540 220 M444 220 L198 220 M104 220 L52 220 C40 218 36 208 36 196"/>
    <path class="body" d="M104 220 A47 47 0 0 1 198 220 M444 220 A48 48 0 0 1 540 220"/>
    ${CAR_ZONES.map(([c, t, d]) => `<path class="z" data-cat="${c}" data-t="${t}" d="${d}"/>`).join("")}
    <circle class="wheel" cx="151" cy="220" r="36"/><circle class="wheel" cx="151" cy="220" r="15"/>
    <circle class="wheel" cx="492" cy="220" r="36"/><circle class="wheel" cx="492" cy="220" r="15"/>
  </svg><div class="car-tip"></div><div class="hint">Нажмите на часть автомобиля — покажем запчасти</div></div>`;
}
function bindCar(root, getParams) {
  const box = $(".car-box", root); if (!box) return;
  const tip = $(".car-tip", box);
  $$(".z", box).forEach(z => {
    z.onmouseenter = () => { $$(`.z[data-cat="${z.dataset.cat}"]`, box).forEach(x => x.classList.add("on")); tip.textContent = z.dataset.t; tip.style.opacity = 1; };
    z.onmousemove = e => { const r = box.getBoundingClientRect(); tip.style.left = e.clientX - r.left + "px"; tip.style.top = e.clientY - r.top + "px"; };
    z.onmouseleave = () => { $$(".z", box).forEach(x => x.classList.remove("on")); tip.style.opacity = 0; };
    z.onclick = () => { const p = { ...(getParams ? getParams() : {}), cat: z.dataset.cat }; go("/catalog?" + new URLSearchParams(Object.entries(p).filter(([, v]) => v))); };
  });
}

function modelOptions(brand, sel) {
  const ms = brand ? MODELS[brand] : [...MODELS.Hyundai, ...MODELS.Kia];
  return `<option value="">Модель</option>` + ms.map(m => `<option ${m === sel ? "selected" : ""}>${m}</option>`).join("");
}

// ---------- pages ----------
async function pageHome(app) {
  const cs = cities();
  app.innerHTML = `
  <section class="hero"><div class="wrap">
    <div>
      <h1>${SETTINGS.hero_title}</h1>
      <p class="lead">${esc(SETTINGS.hero_text)}</p>
      <div class="picker">
        <div class="tabs"><button class="on" data-tab="car">По автомобилю</button><button data-tab="oem">По номеру</button><button data-tab="vin">По VIN</button></div>
        <form class="row" id="pk-car">
          <select name="brand" id="pk-brand"><option value="">Марка</option><option>Hyundai</option><option>Kia</option></select>
          <select name="model" id="pk-model">${modelOptions("")}</select>
          <select name="year"><option value="">Год</option>${YEARS.map(y => `<option>${y}</option>`).join("")}</select>
          <button class="btn">Подобрать</button>
        </form>
        <form class="row hide" id="pk-oem" style="grid-template-columns:1fr auto"><input name="q" placeholder="OEM-номер, напр. 86511-N9000" required><button class="btn">Найти</button></form>
        <form class="row hide" id="pk-vin" style="grid-template-columns:1fr auto"><input name="vin" placeholder="VIN — 17 символов" maxlength="17" required><button class="btn">Отправить</button></form>
      </div>
      <div class="hero-stats"><div><b id="st-total">—</b>деталей в каталоге</div><div><b>5</b>складов в Казахстане</div><div><b>15 мин</b>подбор по VIN</div></div>
    </div>
    ${carSvg()}
  </div></section>

  <section class="s"><div class="wrap">
    <div class="sh"><h2>Выберите автомобиль</h2><a href="/catalog" data-link>Весь каталог →</a></div>
    <div class="brands">${["Hyundai", "Kia"].map(b => `<div class="brand-card"><h3>${b} <span>2018+</span></h3><div class="chips">${MODELS[b].map(m => `<a class="chip" href="/catalog?brand=${b}&model=${encodeURIComponent(m)}" data-link>${m}</a>`).join("")}</div></div>`).join("")}</div>
  </div></section>

  <section class="s" style="padding-top:0"><div class="wrap">
    <div class="sh"><h2>Категории</h2></div>
    <div class="cats">${CATS.slice(0, 12).map(([k, t]) => `<a class="cat" href="/catalog?cat=${k}" data-link><span class="ic">${icon(k, "")}</span>${t}</a>`).join("")}</div>
  </div></section>

  <section class="s" style="padding-top:0"><div class="wrap">
    <div class="sh"><h2>Новые поступления</h2><a href="/catalog" data-link>Смотреть все →</a></div>
    <div class="grid" id="fresh">${'<div class="skel"></div>'.repeat(8)}</div>
  </div></section>

  <section class="s" style="padding-top:0"><div class="wrap">
    <div class="adv">
      <div><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/></svg></span><b>Оригинал из Кореи</b><p>Новые и снятые с авто оригинальные детали. Проверяем перед отправкой.</p></div>
      <div><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h11v10H3zM14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg></span><b>5 складов</b><p>Шымкент, Алматы, Астана, Караганда, Павлодар. Отправка в день заказа.</p></div>
      <div><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></span><b>Подбор по VIN</b><p>Подтвердим совместимость по каталогу завода — без ошибок и возвратов.</p></div>
      <div><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v12H8l-4 4z"/></svg></span><b>Живые менеджеры</b><p>Отвечаем в WhatsApp и по телефону, помогаем с установкой и доставкой.</p></div>
    </div>
  </div></section>

  <section class="s" style="padding-top:0"><div class="wrap">
    <div class="sh"><h2>Склады и пункты выдачи</h2><a href="/contacts" data-link>Адреса →</a></div>
    <div class="cities">${cs.map(c => `<a class="city" href="/catalog?city=${encodeURIComponent(c.name)}" data-link><b>${esc(c.name)}</b><small>${esc(c.addr || "")}</small>${c.main ? '<span class="big">Центральный склад</span>' : ""}</a>`).join("")}</div>
  </div></section>

  <section class="s" style="padding-top:0"><div class="wrap">
    <div class="cta"><div><h3>Не нашли нужную деталь?</h3><p>Отправьте VIN — найдём на складах в Казахстане или привезём из Кореи.</p></div><a class="btn" href="/vin" data-link>Отправить запрос</a></div>
  </div></section>`;

  // picker
  $$(".picker .tabs button", app).forEach(b => b.onclick = () => {
    $$(".picker .tabs button", app).forEach(x => x.classList.toggle("on", x === b));
    ["car", "oem", "vin"].forEach(t => $("#pk-" + t, app).classList.toggle("hide", t !== b.dataset.tab));
  });
  $("#pk-brand", app).onchange = e => $("#pk-model", app).innerHTML = modelOptions(e.target.value);
  $("#pk-car", app).onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); go("/catalog?" + new URLSearchParams([...f].filter(([, v]) => v))); };
  $("#pk-oem", app).onsubmit = e => { e.preventDefault(); go("/catalog?q=" + encodeURIComponent(e.target.q.value.trim())); };
  $("#pk-vin", app).onsubmit = e => { e.preventDefault(); go("/vin?vin=" + encodeURIComponent(e.target.vin.value.trim())); };
  bindCar(app, () => ({ brand: $("#pk-brand", app).value, model: $("#pk-model", app).value }));

  const d = await getProducts({ sort: "new" });
  $("#st-total", app).textContent = d.total.toLocaleString("ru-RU");
  const fresh = $("#fresh", app); fresh.innerHTML = d.items.slice(0, 8).map(card).join(""); bindAdd(fresh, d.items);
}

async function pageCatalog(app, params) {
  const f = Object.fromEntries(params);
  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k !== "page") p.delete("page"); if (k === "brand") p.delete("model"); go("/catalog?" + p, true); };
  const title = [f.cat && CAT[f.cat], f.brand, f.model, f.year].filter(Boolean).join(" ") || (f.q ? `Поиск: «${esc(f.q)}»` : "Каталог запчастей");
  app.innerHTML = `<div class="wrap">
    <div class="crumbs"><a href="/" data-link>Главная</a> / <a href="/catalog" data-link>Каталог</a>${f.brand ? ` / ${esc(f.brand)}` : ""}${f.model ? ` / ${esc(f.model)}` : ""}</div>
    <div class="cat-layout">
      <aside class="filters" id="filters">
        <div style="display:flex;justify-content:space-between;align-items:center" class="filter-open-head"><h4 style="margin:0">Фильтры</h4><button class="btn sm ghost filter-open" id="f-close">Готово</button></div>
        <h4>Автомобиль</h4>
        <select id="f-brand"><option value="">Все марки</option>${["Hyundai", "Kia"].map(b => `<option ${f.brand === b ? "selected" : ""}>${b}</option>`).join("")}</select>
        <div style="height:8px"></div>
        <select id="f-model">${modelOptions(f.brand, f.model).replace("Модель", "Все модели")}</select>
        <div style="height:8px"></div>
        <select id="f-year"><option value="">Любой год</option>${YEARS.map(y => `<option ${f.year == y ? "selected" : ""}>${y}</option>`).join("")}</select>
        <h4>Категория</h4><div id="f-cats"></div>
        <h4>Состояние</h4><div id="f-cond"></div>
        <h4>Наличие на складе</h4>
        <select id="f-city"><option value="">Любой город</option>${CITIES.map(c => `<option ${f.city === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <label class="ck" style="margin-top:6px"><input type="checkbox" id="f-instock" ${f.instock ? "checked" : ""}>Только в наличии</label>
        <h4>Цена, ₸</h4>
        <div class="two"><input type="number" id="f-min" placeholder="от" value="${esc(f.min || "")}"><input type="number" id="f-max" placeholder="до" value="${esc(f.max || "")}"></div>
        <button class="btn ghost block sm" style="margin-top:16px" id="f-reset">Сбросить фильтры</button>
      </aside>
      <div>
        <div class="toolbar"><h1>${title}</h1>
          <button class="btn sm ghost filter-open" id="f-open">Фильтры</button>
          <select id="f-sort"><option value="new">Сначала новые</option><option value="cheap" ${f.sort === "cheap" ? "selected" : ""}>Сначала дешёвые</option><option value="exp" ${f.sort === "exp" ? "selected" : ""}>Сначала дорогие</option></select>
        </div>
        <div class="active-f" id="active-f"></div>
        <div class="grid" id="res">${'<div class="skel"></div>'.repeat(8)}</div>
        <div class="pager" id="pager"></div>
      </div>
    </div></div>`;
  $("#f-brand", app).onchange = e => set("brand", e.target.value);
  $("#f-model", app).onchange = e => set("model", e.target.value);
  $("#f-year", app).onchange = e => set("year", e.target.value);
  $("#f-city", app).onchange = e => set("city", e.target.value);
  $("#f-sort", app).onchange = e => set("sort", e.target.value === "new" ? "" : e.target.value);
  $("#f-instock", app).onchange = e => set("instock", e.target.checked ? "1" : "");
  const price = () => { const p = new URLSearchParams(params); ["min", "max"].forEach(k => { const v = $("#f-" + k, app).value; v ? p.set(k, v) : p.delete(k); }); p.delete("page"); go("/catalog?" + p, true); };
  $("#f-min", app).onchange = price; $("#f-max", app).onchange = price;
  $("#f-reset", app).onclick = () => go("/catalog", true);
  $("#f-open", app).onclick = () => $("#filters", app).classList.add("on");
  $("#f-close", app).onclick = () => $("#filters", app).classList.remove("on");

  const labels = { brand: v => v, model: v => v, year: v => v + " г.", cat: v => v.split(",").map(c => CAT[c]).join(", "), cond: v => v.split(",").map(c => COND[c]?.[0]).join(", "), city: v => "Склад: " + v, q: v => "«" + v + "»", min: v => "от " + money(v), max: v => "до " + money(v), instock: () => "В наличии" };
  $("#active-f", app).innerHTML = Object.entries(f).filter(([k, v]) => labels[k] && v).map(([k, v]) => `<span data-k="${k}">${esc(labels[k](v))}</span>`).join("");
  $$("#active-f span", app).forEach(s => s.onclick = () => set(s.dataset.k, ""));

  const d = await getProducts(f);
  const fc = d.facets || {};
  const multi = (key, map, counts) => Object.entries(map).map(([k, t]) => { const on = (f[key] || "").split(",").includes(k), n = (counts || {})[k] || 0; return (n || on) ? `<label class="ck"><input type="checkbox" data-${key}="${k}" ${on ? "checked" : ""}>${Array.isArray(t) ? t[0] : t}<small>${n}</small></label>` : ""; }).join("") || '<small style="color:var(--muted)">—</small>';
  $("#f-cats", app).innerHTML = multi("cat", CAT, fc.cat);
  $("#f-cond", app).innerHTML = multi("cond", COND, fc.cond);
  ["cat", "cond"].forEach(key => $$(`[data-${key}]`, app).forEach(c => c.onchange = () => set(key, $$(`[data-${key}]:checked`, app).map(x => x.dataset[key]).join(","))));

  const res = $("#res", app);
  if (!d.items.length) {
    res.outerHTML = `<div class="empty"><h3>Ничего не нашли</h3><p>Попробуйте изменить фильтры или отправьте нам VIN — найдём деталь под заказ.</p><a class="btn" href="/vin" data-link>Подбор по VIN</a> <a class="btn wa" href="${waLink("Здравствуйте! Ищу запчасть: " + (f.q || title))}" target="_blank" rel="noopener">Написать в WhatsApp</a></div>`;
  } else { res.innerHTML = d.items.map(card).join(""); bindAdd(res, d.items); }
  const pages = Math.ceil(d.total / (d.per || PER)), cur = +d.page || 1;
  if (pages > 1) {
    const nums = [...new Set([1, cur - 1, cur, cur + 1, pages].filter(n => n >= 1 && n <= pages))].sort((a, b) => a - b);
    $("#pager", app).innerHTML = nums.map(n => `<button class="${n === cur ? "on" : ""}" data-pg="${n}">${n}</button>`).join("");
    $$("[data-pg]", app).forEach(b => b.onclick = () => { set("page", b.dataset.pg); scrollTo(0, 0); });
  }
  $("h1", app).insertAdjacentHTML("beforeend", ` <small style="color:var(--muted);font-size:15px;font-weight:600">${d.total}</small>`);
}

async function pageProduct(app, id) {
  app.innerHTML = '<div class="wrap" style="padding:30px 20px"><div class="skel"></div></div>';
  const p = await getProduct(id);
  if (!p) { app.innerHTML = `<div class="wrap" style="padding:40px 20px"><div class="empty"><h3>Товар не найден</h3><p>Возможно, его уже продали.</p><a class="btn" href="/catalog" data-link>В каталог</a></div></div>`; return; }
  document.title = p.title + " — " + SETTINGS.shop_name;
  CARD_CACHE[p.id] = p;
  const [cl, cc] = COND[p.condition] || ["", ""], imgs = p.images || [], st = totalStock(p);
  const years = p.year_from ? `${p.year_from}–${p.year_to || "н.в."}` : "—";
  app.innerHTML = `<div class="wrap">
    <div class="crumbs"><a href="/" data-link>Главная</a> / <a href="/catalog?brand=${p.brand}" data-link>${esc(p.brand)}</a> / <a href="/catalog?brand=${p.brand}&model=${encodeURIComponent(p.model)}" data-link>${esc(p.model)}</a> / <a href="/catalog?brand=${p.brand}&model=${encodeURIComponent(p.model)}&cat=${p.category}" data-link>${esc(CAT[p.category] || "")}</a></div>
    <div class="prod">
      <div><div class="gal"><div class="main" id="gmain">${imgs[0] ? `<img src="${esc(imgUrl(imgs[0]))}" alt="${esc(p.title)}">` : icon(p.category)}</div>
        ${imgs.length > 1 ? `<div class="th">${imgs.map((s, i) => `<img src="${esc(imgUrl(s))}" data-i="${i}" class="${i ? "" : "on"}">`).join("")}</div>` : ""}</div>
        ${p.description ? `<div class="desc"><b>Описание</b><p style="margin:8px 0 0;white-space:pre-line">${esc(p.description)}</p></div>` : ""}
      </div>
      <div class="pinfo">
        <span class="tag ${cc}">${cl}</span>
        <h1>${esc(p.title)}</h1>
        <div class="buy">
          <div class="price">${money(p.price)}${p.old_price > p.price ? `<s>${money(p.old_price)}</s>` : ""}</div>
          <div class="av" style="color:${st ? "var(--green)" : "var(--muted)"};font-weight:700;margin-top:4px">${st ? "● В наличии — " + st + " шт." : "Под заказ — уточните срок у менеджера"}</div>
          <div class="acts">
            <button class="btn" id="to-cart">${cart.has(p.id) ? "В корзине →" : "В корзину"}</button>
            <a class="btn wa" target="_blank" rel="noopener" href="${waLink(`Здравствуйте! Интересует: ${p.title}, OEM ${p.oem}, ${money(p.price)}. ${location.href}`)}">WhatsApp</a>
          </div>
          <div class="stock">${CITIES.map(c => { const n = +(p.stock || {})[c] || 0; return `<div><b>${c}</b><span class="${n ? "y" : "n"}">${n ? n + " шт." : "нет"}</span></div>`; }).join("")}</div>
        </div>
        <div class="spec">
          <div><span>OEM-номер</span><b class="copy" id="oem" title="Скопировать">${esc(p.oem)}</b></div>
          <div><span>Марка</span><b>${esc(p.brand)}</b></div>
          <div><span>Модель</span><b>${esc(p.model)}</b></div>
          <div><span>Годы выпуска</span><b>${years}</b></div>
          <div><span>Категория</span><b>${esc(CAT[p.category] || "—")}</b></div>
          ${p.side ? `<div><span>Сторона</span><b>${p.side === "L" ? "Левая" : p.side === "R" ? "Правая" : esc(p.side)}</b></div>` : ""}
          <div><span>Состояние</span><b>${cl}</b></div>
        </div>
        <p class="note">Не уверены, что подойдёт? <a href="/vin?vin=&q=${encodeURIComponent(p.oem)}" data-link style="color:var(--accent);font-weight:700">Проверим по VIN</a> бесплатно.</p>
      </div>
    </div>
    <div class="sh"><h2>Ещё для ${esc(p.brand)} ${esc(p.model)}</h2></div>
    <div class="grid" id="rel" style="margin-bottom:40px"></div>
  </div>`;
  $$(".th img", app).forEach(t => t.onclick = () => { $("#gmain img", app).src = t.src; $$(".th img", app).forEach(x => x.classList.toggle("on", x === t)); });
  $("#to-cart", app).onclick = () => { if (cart.has(p.id)) return go("/cart"); cart.add(p); toast("Добавлено в корзину"); $("#to-cart", app).textContent = "В корзине →"; };
  $("#oem", app).onclick = () => { navigator.clipboard?.writeText(p.oem); toast("Номер скопирован"); };
  const rel = await getProducts({ brand: p.brand, model: p.model });
  const items = rel.items.filter(x => x.id != p.id).slice(0, 4);
  $("#rel", app).innerHTML = items.map(card).join(""); bindAdd($("#rel", app), items);
  if (!items.length) $(".sh", app).remove();
}

function pageCart(app) {
  const c = cart.get();
  if (!c.length) { app.innerHTML = `<div class="wrap" style="padding:40px 20px 60px"><div class="empty"><h3>Корзина пуста</h3><p>Выберите запчасти в каталоге или отправьте запрос по VIN.</p><a class="btn" href="/catalog" data-link>Перейти в каталог</a></div></div>`; return; }
  const total = c.reduce((a, b) => a + b.price * b.qty, 0);
  app.innerHTML = `<div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Корзина</div>
    <h1 style="margin:6px 0 16px;letter-spacing:-.02em">Корзина</h1>
    <div class="cart"><div>${c.map(i => `<div class="ci"><a class="ph" href="/p/${i.id}" data-link>${i.image ? `<img src="${esc(imgUrl(i.image))}">` : icon(i.category)}</a>
      <div><a href="/p/${i.id}" data-link style="font-weight:700">${esc(i.title)}</a><div class="oem" style="font-size:12px;color:var(--muted)">${esc(i.oem)}</div><div style="font-weight:800;margin-top:4px">${money(i.price)}</div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px"><div class="qty"><button data-q="${i.id}" data-d="-1">−</button><b>${i.qty}</b><button data-q="${i.id}" data-d="1">+</button></div><button data-rm="${i.id}" style="border:0;background:none;color:var(--muted);cursor:pointer;font-size:13px">Удалить</button></div></div>`).join("")}</div>
    <form class="box" id="order"><h3>Оформление заказа</h3>
      <div class="fld"><label>Имя</label><input name="name" required></div>
      <div class="fld"><label>Телефон</label><input name="phone" type="tel" required placeholder="+7"></div>
      <div class="fld"><label>Город доставки</label><input name="city" list="cities-l" required><datalist id="cities-l">${CITIES.map(x => `<option>${x}</option>`).join("")}</datalist></div>
      <div class="fld"><label>VIN (необязательно)</label><input name="vin" maxlength="17" placeholder="Проверим совместимость"></div>
      <div class="fld"><label>Комментарий</label><textarea name="comment" placeholder="Цвет, удобное время звонка, способ доставки"></textarea></div>
      <div class="sum"><span>Итого</span><span>${money(total)}</span></div>
      <button class="btn block">Отправить заказ</button>
      <p class="note">Менеджер перезвонит, подтвердит наличие и стоимость доставки. Оплата после подтверждения.</p>
    </form></div></div>`;
  $$("[data-q]", app).forEach(b => b.onclick = () => { const c = cart.get(), it = c.find(x => x.id == b.dataset.q); it.qty = Math.max(1, it.qty + +b.dataset.d); cart.set(c); pageCart(app); });
  $$("[data-rm]", app).forEach(b => b.onclick = () => { cart.set(cart.get().filter(x => x.id != b.dataset.rm)); pageCart(app); });
  $("#order", app).onsubmit = async e => {
    e.preventDefault(); const btn = $("button.btn", e.target); btn.disabled = true;
    const data = Object.fromEntries(new FormData(e.target)); data.items = c; data.total = total;
    const r = await api("/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    const text = `Заказ с сайта\n${c.map(i => `• ${i.title} (${i.oem}) × ${i.qty} — ${money(i.price * i.qty)}`).join("\n")}\nИтого: ${money(total)}\n${data.name}, ${data.phone}, ${data.city}${data.vin ? "\nVIN: " + data.vin : ""}${data.comment ? "\n" + data.comment : ""}`;
    cart.set([]);
    app.innerHTML = `<div class="wrap"><div class="box ok-box" style="margin:30px 0 50px"><div class="ic">✓</div><h2 style="margin:0 0 8px">Заказ ${r && r.id ? "№" + r.id + " " : ""}принят</h2><p style="color:var(--muted)">Менеджер свяжется с вами в ближайшее время.${r ? "" : " Чтобы ускорить — отправьте заказ в WhatsApp."}</p><a class="btn wa" target="_blank" rel="noopener" href="${waLink(text)}">Отправить в WhatsApp</a> <a class="btn ghost" href="/catalog" data-link>Продолжить покупки</a></div></div>`;
  };
}

function pageVin(app, params) {
  app.innerHTML = `<div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Подбор по VIN</div><div class="vin-wrap">
    <div><h1>Подбор запчастей по VIN</h1><p style="color:var(--muted);font-size:17px">Оставьте VIN и список деталей — менеджер проверит совместимость по заводскому каталогу Hyundai/Kia и пришлёт варианты с ценами.</p>
      <div class="steps"><div><i>1</i><div><b>Отправьте VIN</b><br><span style="color:var(--muted)">Найдите его в техпаспорте или под лобовым стеклом</span></div></div>
      <div><i>2</i><div><b>Получите варианты</b><br><span style="color:var(--muted)">Оригинал новый, б/у оригинал или аналог — на выбор</span></div></div>
      <div><i>3</i><div><b>Заберите или получите доставкой</b><br><span style="color:var(--muted)">Склады в 5 городах, отправка по РК и в Россию</span></div></div></div></div>
    <form class="box" id="vinf"><h3>Заявка на подбор</h3>
      <div class="fld"><label>VIN-номер</label><input name="vin" maxlength="17" value="${esc(params.get("vin") || "")}" style="text-transform:uppercase;font-family:ui-monospace,monospace" placeholder="KMHJ381ABMU000000"></div>
      <div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="fld"><label>Марка</label><select name="brand" id="v-brand"><option value="">—</option><option>Hyundai</option><option>Kia</option></select></div><div class="fld"><label>Модель</label><select name="model" id="v-model">${modelOptions("")}</select></div></div>
      <div class="fld"><label>Какие детали нужны</label><textarea name="text" required placeholder="Например: передний бампер, левая фара, решётка">${esc(params.get("q") || "")}</textarea></div>
      <div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="fld"><label>Имя</label><input name="name" required></div><div class="fld"><label>Телефон</label><input name="phone" type="tel" required placeholder="+7"></div></div>
      <button class="btn block">Отправить заявку</button><p class="note">Ответим в рабочее время в течение 15 минут.</p></form>
  </div></div>`;
  $("#v-brand", app).onchange = e => $("#v-model", app).innerHTML = modelOptions(e.target.value);
  $("#vinf", app).onsubmit = async e => {
    e.preventDefault(); $("button.btn", e.target).disabled = true;
    const d = Object.fromEntries(new FormData(e.target)); d.vin = d.vin.toUpperCase();
    const r = await api("/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
    const text = `Подбор по VIN\nVIN: ${d.vin || "—"}\n${[d.brand, d.model].filter(Boolean).join(" ")}\nНужно: ${d.text}\n${d.name}, ${d.phone}`;
    e.target.innerHTML = `<div class="ok-box" style="padding:20px 0"><div class="ic">✓</div><h3>Заявка отправлена</h3><p style="color:var(--muted)">Скоро свяжемся с вами.${r ? "" : " Продублируйте в WhatsApp для скорости."}</p><a class="btn wa" target="_blank" rel="noopener" href="${waLink(text)}">Написать в WhatsApp</a></div>`;
  };
}

function pageContacts(app) {
  const cs = cities();
  app.innerHTML = `<div class="wrap"><div class="crumbs"><a href="/" data-link>Главная</a> / Контакты</div>
    <h1 style="margin:6px 0 16px;letter-spacing:-.02em">Контакты, доставка и оплата</h1>
    <div class="cities" style="margin-bottom:20px">${cs.map(c => `<div class="city"><b>${esc(c.name)}</b><small>${esc(c.addr || "")}</small>${c.phone ? `<a href="tel:${esc(c.phone)}" style="display:block;margin-top:6px;font-weight:700">${esc(c.phone)}</a>` : ""}${c.main ? '<span class="big">Центральный склад</span>' : ""}</div>`).join("")}</div>
    <div class="adv" style="grid-template-columns:1fr 1fr;margin-bottom:40px">
      <div><b style="margin-top:0">Телефон и WhatsApp</b><p><a href="tel:${esc(SETTINGS.phone)}" style="font-size:20px;font-weight:800;color:var(--ink)">${esc(SETTINGS.phone)}</a></p><a class="btn wa sm" style="margin-top:10px" target="_blank" rel="noopener" href="${waLink("Здравствуйте!")}">Написать в WhatsApp</a></div>
      <div><b style="margin-top:0">Доставка и оплата</b><p style="white-space:pre-line">${esc(SETTINGS.delivery)}</p></div>
    </div></div>`;
}

// ---------- router ----------
function go(url, replace) { history[replace ? "replaceState" : "pushState"]({}, "", url); route(); }
async function route() {
  const app = $("#app"), u = new URL(location.href), path = u.pathname.replace(/\/+$/, "") || "/";
  $("#drawer").classList.remove("on");
  document.title = SETTINGS.shop_name + " — запчасти Hyundai и Kia";
  $$("#catnav a").forEach(a => a.classList.toggle("on", path === "/catalog" && a.href.endsWith("cat=" + u.searchParams.get("cat"))));
  $("#hq").value = u.searchParams.get("q") || "";
  let m;
  if (path === "/") await pageHome(app);
  else if (path === "/catalog") await pageCatalog(app, u.searchParams);
  else if ((m = path.match(/^\/p\/(\d+)/))) await pageProduct(app, m[1]);
  else if (path === "/cart") pageCart(app);
  else if (path === "/vin") pageVin(app, u.searchParams);
  else if (path === "/contacts") pageContacts(app);
  else app.innerHTML = `<div class="wrap" style="padding:40px 20px"><div class="empty"><h3>Страница не найдена</h3><a class="btn" href="/" data-link>На главную</a></div></div>`;
  if (!history.state?.keep) scrollTo(0, 0);
}
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-link]");
  if (a && !e.metaKey && !e.ctrlKey && a.origin === location.origin) { e.preventDefault(); go(a.pathname + a.search); }
});
addEventListener("popstate", route);

function applySettings() {
  const S = SETTINGS, logo = S.logo_url ? `<img src="${esc(imgUrl(S.logo_url))}" alt="${esc(S.shop_name)}">` : `<span class="mark">${esc(S.shop_name.split(/\s+/).map(w => w[0]).join("").slice(0, 2))}</span><span>${esc(S.shop_name)}<small>${esc(S.shop_tagline)}</small></span>`;
  $("#logo").innerHTML = logo; $("#flogo").innerHTML = logo;
  $("#tb-phone").href = $("#f-phone").href = "tel:" + S.phone.replace(/[^\d+]/g, "");
  $("#tb-phone b").textContent = $("#f-phone").textContent = S.phone;
  $("#f-wa").href = $("#fab").href = waLink("Здравствуйте! Пишу с сайта.");
  if (S.instagram) $("#f-ig").href = S.instagram.startsWith("http") ? S.instagram : "https://instagram.com/" + S.instagram.replace("@", ""); else $("#f-ig").remove();
  $("#fcopy").textContent = `© ${new Date().getFullYear()} ${S.shop_name}. Запчасти Hyundai и Kia в Казахстане`;
  $("#catnav").innerHTML = CATS.map(([k, t]) => `<a href="/catalog?cat=${k}" data-link>${t}</a>`).join("");
  $("#drawer-pn").innerHTML = `<div class="logo" style="margin-bottom:10px">${logo}</div><a href="/catalog" data-link>Каталог</a><a href="/catalog?brand=Hyundai" data-link>Hyundai</a><a href="/catalog?brand=Kia" data-link>Kia</a><a href="/vin" data-link>Подбор по VIN</a><a href="/cart" data-link>Корзина</a><a href="/contacts" data-link>Контакты</a><a href="tel:${esc(S.phone)}">${esc(S.phone)}</a>`;
}

$("#hsearch").onsubmit = e => { e.preventDefault(); const q = $("#hq").value.trim(); go("/catalog" + (q ? "?q=" + encodeURIComponent(q) : "")); };
$("#menu-btn").onclick = () => $("#drawer").classList.add("on");
$("#drawer").onclick = e => { if (e.target.id === "drawer") e.currentTarget.classList.remove("on"); };

(async () => { await loadMeta(); applySettings(); badge(); route(); })();
