// Заглушки для товаров без фото: линейные иллюстрации по подкатегории (и по названию детали).
// Это справочные рисунки, не фото конкретной детали — в карточке подписано «Фото по запросу».
// viewBox 0 0 120 80, линии рисуются currentColor.
const D = {
  door: '<path d="M30 8h52c4 0 7 3 7 7v57H24V30z"/><path d="M30 8L24 30h65"/><path d="M32 12l-5 15h57V15c0-2-1-3-3-3z"/><path d="M70 42h10"/><path d="M24 58h65"/>',
  bumper: '<path d="M8 30c4-8 14-12 24-12h56c10 0 20 4 24 12l-2 18c-1 6-6 10-12 10H22c-6 0-11-4-12-10z"/><path d="M30 34h60l-4 12H34z"/><path d="M14 36h8M98 36h8"/><circle cx="18" cy="48" r="3"/><circle cx="102" cy="48" r="3"/>',
  fender: '<path d="M10 62V40c0-14 12-26 30-28h58l10 8v42"/><path d="M28 62c0-14 10-24 24-24s24 10 24 24"/><path d="M98 12v50"/><path d="M84 26h10"/>',
  hood: '<path d="M14 20c20-8 72-8 92 0l-8 46c-20 6-56 6-76 0z"/><path d="M40 22c-2 14-2 30 0 42M80 22c2 14 2 30 0 42"/>',
  trunk: '<path d="M16 22h88l-6 40H22z"/><path d="M16 22c10-8 78-8 88 0"/><path d="M48 46h24v8H48z"/><path d="M58 34h4"/>',
  headlight: '<path d="M8 26c20-12 70-16 104-6l-8 30c-30 8-70 8-92-2z"/><circle cx="38" cy="38" r="10"/><circle cx="38" cy="38" r="4"/><path d="M60 30h38M60 38h36M60 46h30"/><path d="M14 52c20 4 60 4 86-2"/>',
  taillight: '<path d="M10 22h70c18 0 30 8 32 20l-2 16H30c-12 0-20-8-20-18z"/><path d="M24 32h48M24 40h52M24 48h44"/><path d="M84 30v24"/>',
  mirror: '<path d="M30 16h56c10 0 16 8 14 18l-4 16c-2 6-8 10-14 10H36c-10 0-16-8-14-18l2-14c1-7 5-12 6-12z"/><path d="M34 24h46c6 0 9 4 8 10l-3 12c-1 4-4 6-8 6H38c-6 0-9-4-8-10l2-12c0-4 1-6 2-6z"/><path d="M22 52l-10 14h20"/>',
  molding: '<path d="M6 34c30-6 78-6 108 0v8c-30-6-78-6-108 0z"/><path d="M6 50c30-6 78-6 108 0v6c-30-6-78-6-108 0z"/><circle cx="30" cy="38" r="1.5"/><circle cx="90" cy="38" r="1.5"/>',
  grille: '<path d="M14 18h92c4 0 6 4 4 8l-8 32c-1 4-4 6-8 6H26c-4 0-7-2-8-6l-8-32c-2-4 0-8 4-8z"/><path d="M20 30h80M23 40h74M26 50h68"/><ellipse cx="60" cy="24" rx="8" ry="3"/>',
  glass: '<path d="M18 62L32 14h56l14 48z"/><path d="M38 22l-8 30M50 20l-6 22"/>',
  beam: '<path d="M6 34c18-6 90-6 108 0v12c-18-6-90-6-108 0z"/><path d="M20 40v10h8V40M92 40v10h8V40"/><path d="M40 33v8M60 32v8M80 33v8"/>',
  radiator: '<rect x="14" y="16" width="92" height="48" rx="3"/><path d="M14 24h92M14 56h92"/><path d="M24 24v32M32 24v32M40 24v32M48 24v32M56 24v32M64 24v32M72 24v32M80 24v32M88 24v32M96 24v32"/><path d="M106 30h6v8h-6"/>',
  hose: '<path d="M10 56c10 0 14-4 18-12s8-18 22-18h20c14 0 18 10 22 18s8 12 18 12"/><path d="M10 66c14 0 18-6 22-14s6-16 18-16h20c12 0 14 8 18 16s8 14 22 14"/><path d="M8 54v14M112 54v14"/>',
  fan: '<circle cx="60" cy="40" r="30"/><circle cx="60" cy="40" r="6"/><path d="M60 34c-2-10 4-18 14-18-2 10-8 16-14 18M66 42c10 2 14 10 10 18-8-4-12-10-10-18M54 44c-6 8-16 8-22 2 8-4 16-6 22-2M56 36c-8-4-10-12-6-18 6 4 8 12 6 18"/>',
  engine: '<path d="M22 28h12l6-8h30l6 8h14v10h8v-6h6v26h-6v-6h-8v10H80l-6 8H40l-6-8H22z"/><path d="M22 28v34"/><path d="M12 40h10v12H12"/><path d="M44 28v6M54 28v6M64 28v6"/>',
  gearbox: '<path d="M20 22h44l20 10h20v18H84L64 60H20z"/><circle cx="38" cy="41" r="10"/><circle cx="38" cy="41" r="3"/><path d="M64 22v38M104 34h8v14h-8"/>',
  shock: '<path d="M52 6h16v8H52z"/><path d="M57 14v14M63 14v14"/><path d="M46 28h28v6H46z"/><path d="M50 34h20v34H50z"/><path d="M42 36c12 2 24 2 36 0M42 44c12 2 24 2 36 0M42 52c12 2 24 2 36 0"/><circle cx="60" cy="72" r="4"/>',
  arm: '<path d="M12 20l60 20 36 18"/><path d="M12 60l60-20"/><circle cx="12" cy="20" r="6"/><circle cx="12" cy="60" r="6"/><circle cx="106" cy="58" r="7"/><circle cx="106" cy="58" r="2"/>',
  shaft: '<path d="M8 36h12v8H8zM100 36h12v8h-12z"/><path d="M20 34c4-6 14-6 18 0v12c-4 6-14 6-18 0z"/><path d="M82 34c4-6 14-6 18 0v12c-4 6-14 6-18 0z"/><path d="M38 38h44v4H38z"/><path d="M24 34v12M28 34v12M32 34v12M88 34v12M92 34v12M96 34v12"/>',
  hub: '<circle cx="60" cy="40" r="28"/><circle cx="60" cy="40" r="10"/><circle cx="60" cy="18" r="3"/><circle cx="81" cy="33" r="3"/><circle cx="73" cy="58" r="3"/><circle cx="47" cy="58" r="3"/><circle cx="39" cy="33" r="3"/>',
  steering: '<path d="M8 36h104v10H8z"/><path d="M40 30h28v22H40z"/><path d="M54 30V12h6"/><circle cx="8" cy="41" r="4"/><circle cx="112" cy="41" r="4"/><path d="M20 36v10M28 36v10M84 36v10M92 36v10"/>',
  brake: '<circle cx="54" cy="40" r="30"/><circle cx="54" cy="40" r="10"/><circle cx="54" cy="40" r="22"/><path d="M76 16c14 6 20 18 18 30l-14 4c2-8-2-18-10-24z"/>',
  filter: '<path d="M30 20h60v42H30z"/><path d="M30 20c0-6 60-6 60 0M30 62c0 6 60 6 60 0"/><path d="M36 26v30M42 26v30M48 26v30M54 26v30M60 26v30M66 26v30M72 26v30M78 26v30M84 26v30"/>',
  belt: '<circle cx="34" cy="40" r="16"/><circle cx="34" cy="40" r="5"/><circle cx="90" cy="26" r="10"/><circle cx="90" cy="26" r="3"/><circle cx="88" cy="60" r="8"/><path d="M34 24c20-12 46-10 56-8M50 44c14 8 28 18 38 24M98 30c4 10 2 22-2 30M20 48c-2 6 4 14 14 14"/>',
  plug: '<path d="M56 6h8v12h-8z"/><path d="M52 18h16v20H52z"/><path d="M54 22h12M54 26h12M54 30h12"/><path d="M50 38h20v8H50z"/><path d="M54 46h12v16H54z"/><path d="M60 62v8l4 2"/>',
  oil: '<path d="M38 18h30l12 10v42H38z"/><path d="M52 10h12v8H52z"/><path d="M44 36h30v20H44z"/><path d="M80 30l10-4"/><path d="M50 44h18M50 48h12"/>',
  wiper: '<path d="M8 58c34-22 70-32 104-36"/><path d="M8 62c34-22 70-32 104-36"/><path d="M50 40l4 14 12-4"/><path d="M58 52l-10 18"/>',
  seal: '<circle cx="44" cy="40" r="26"/><circle cx="44" cy="40" r="18"/><path d="M80 22h26v36H80z" rx="4"/><path d="M86 28h14v24H86z"/>',
  bearing: '<circle cx="60" cy="40" r="30"/><circle cx="60" cy="40" r="14"/><circle cx="60" cy="18" r="4"/><circle cx="79" cy="29" r="4"/><circle cx="79" cy="51" r="4"/><circle cx="60" cy="62" r="4"/><circle cx="41" cy="51" r="4"/><circle cx="41" cy="29" r="4"/>',
  sensor: '<path d="M20 34h40v12H20z"/><path d="M60 30h14v20H60z"/><path d="M74 36h20v8H74z"/><path d="M8 38h12v4H8z"/><path d="M94 40c8 0 10 10 18 10"/>',
  ecu: '<rect x="18" y="16" width="84" height="48" rx="4"/><path d="M30 64v6M44 64v6M58 64v6M72 64v6M86 64v6"/><rect x="28" y="26" width="30" height="16" rx="2"/><path d="M66 28h26M66 34h22M66 40h26M28 52h64"/>',
  wiring: '<path d="M8 40c20-16 30 16 50 0s30 16 54 0"/><path d="M8 48c20-16 30 16 50 0s30 16 54 0"/><path d="M100 30h14v12h-14zM6 52h12v12H6z"/><path d="M58 44v18h-8v6h16v-6h-8"/>',
  camera: '<rect x="28" y="22" width="56" height="36" rx="6"/><circle cx="56" cy="40" r="12"/><circle cx="56" cy="40" r="5"/><path d="M84 34h12v12H84z"/><path d="M96 40c8 0 10 12 18 12"/>',
  park: '<circle cx="44" cy="40" r="18"/><circle cx="44" cy="40" r="8"/><path d="M62 34h16v12H62z"/><path d="M78 40c10 0 12 12 24 12"/><path d="M18 26c-6 8-6 20 0 28M10 20c-10 12-10 28 0 40"/>',
  bracket: '<path d="M18 20h40v14H32v32H18z"/><path d="M58 20l40 0v14H58"/><circle cx="25" cy="58" r="3"/><circle cx="78" cy="27" r="3"/><circle cx="90" cy="27" r="3"/>',
  bolt: '<path d="M18 30h18v20H18z"/><path d="M36 36h50v8H36z"/><path d="M42 36v8M48 36v8M54 36v8M60 36v8M66 36v8M72 36v8M78 36v8"/><path d="M96 28l12 7v14l-12 7-12-7V35z"/><circle cx="96" cy="42" r="5"/>',
  clip: '<path d="M44 14h32v10H44z"/><path d="M56 24v36l4 8 4-8V24"/><path d="M50 32c-6 4-6 12 0 16M70 32c6 4 6 12 0 16"/>',
  cap: '<ellipse cx="60" cy="30" rx="30" ry="10"/><path d="M30 30v10c0 6 14 10 30 10s30-4 30-10V30"/><path d="M44 50v10c0 3 7 5 16 5s16-2 16-5V50"/>',
  trim: '<path d="M14 18h80c8 0 12 6 12 12v32H22c-6 0-8-4-8-8z"/><path d="M26 30h54M26 40h70M26 50h44"/><circle cx="96" cy="50" r="3"/>',
  airbag: '<circle cx="60" cy="40" r="30"/><circle cx="60" cy="40" r="20"/><path d="M50 38h20M60 30v4"/><path d="M48 48c4 4 20 4 24 0"/>',
  belt2: '<path d="M30 8l50 64"/><path d="M40 8l50 64"/><path d="M74 46h18v14H74z"/><path d="M30 60h30v10H30z"/>',
  seat: '<path d="M36 8h22c4 0 6 3 6 6l-4 32H36z"/><path d="M30 46h44c6 0 10 4 10 10v4H30z"/><path d="M40 60v12M74 60v12"/><path d="M40 4h14v4H40z"/>',
  wheel: '<circle cx="60" cy="40" r="30"/><circle cx="60" cy="40" r="22"/><circle cx="60" cy="40" r="7"/><path d="M53 40H38M67 40h15M60 47v15"/>',
  screen: '<rect x="20" y="14" width="80" height="46" rx="4"/><rect x="26" y="20" width="68" height="34" rx="2"/><path d="M48 60l-4 8h32l-4-8"/><path d="M34 28h20M34 34h30M34 40h16"/>',
  switch: '<rect x="22" y="22" width="76" height="36" rx="8"/><rect x="32" y="30" width="18" height="20" rx="3"/><rect x="70" y="30" width="18" height="20" rx="3"/><path d="M41 36v8M79 36v8"/>',
  lock: '<path d="M28 18h52v44H28z"/><path d="M80 30h14v20H80"/><circle cx="54" cy="40" r="8"/><path d="M54 40v10"/><path d="M28 62l-8 8M40 62v8"/>',
  handle: '<path d="M14 40c0-8 6-12 14-12h64c8 0 14 4 14 12s-6 12-14 12H28c-8 0-14-4-14-12z"/><path d="M28 40h60"/><circle cx="96" cy="40" r="4"/>',
  motor: '<path d="M22 26h50v28H22z"/><path d="M22 26c-6 0-10 6-10 14s4 14 10 14"/><path d="M72 32h12v16H72z"/><path d="M84 38h16v4H84z"/><path d="M30 26v-6h12v6M30 34h34M30 46h34"/>',
  pump: '<circle cx="50" cy="42" r="20"/><circle cx="50" cy="42" r="7"/><path d="M70 36h26v12H70"/><path d="M50 22V10h12M30 42H14"/><path d="M96 34v16"/>',
  part: '<path d="M60 12l38 16v26L60 70 22 54V28z"/><path d="M22 28l38 16 38-16M60 44v26"/><path d="M36 22l38 16"/>',
  cover: '<path d="M10 40c20-20 80-20 100 0v16H10z"/><path d="M22 44h76"/><circle cx="30" cy="50" r="2"/><circle cx="90" cy="50" r="2"/>',
};
const BY_SLUG = { dveri: "door", bampery: "bumper", krylya: "fender", kapoty: "hood", "kryshki-bagazhnika": "trunk", fary: "headlight", "moduli-far": "headlight", fonari: "taillight", zerkala: "mirror", moldingi: "molding", reshetki: "grille", stekla: "glass", "usiliteli-bamperov": "beam", "usiliteli-kuzova": "beam", lonzherony: "beam", televizory: "radiator", radiatory: "radiator", kondensory: "radiator", interkulery: "radiator", teploobmenniki: "radiator", patrubki: "hose", ventilyatory: "fan", dvigateli: "engine", "dvigateli-v-sbore": "engine", gbc: "engine", bloki: "engine", navesnoe: "engine", korobki: "gearbox", kpp: "gearbox", razdatki: "gearbox", differencialy: "gearbox", amortizatory: "shock", rychagi: "arm", podramniki: "arm", privody: "shaft", stupicy: "hub", kulaki: "hub", rulevoe: "steering", tormoza: "brake", filtry: "filter", remni: "belt", svechi: "plug", masla: "oil", schetki: "wiper", salniki: "seal", podshipniki: "bearing", datchiki: "sensor", "bloki-upravleniya": "ecu", "elektronika-drugoe": "ecu", provodka: "wiring", kamery: "camera", parktroniki: "park", kronshteyny: "bracket", "kronshteyny-kuzova": "bracket", krepleniya: "bolt", klipsy: "clip", zaglushki: "cap", nakladki: "trim", plastik: "trim", obshivki: "trim", paneli: "trim", torpedo: "trim", dekor: "molding", sidenya: "seat", rul: "wheel", konsoli: "trim" };
// По названию детали — точнее, чем по подкатегории (особенно для «Прочих»)
const BY_WORD = [[/ГОЛОВН\S* УСТРОЙСТВ|МАГНИТОЛ|ДИСПЛЕ|МОНИТОР|ЭКРАН/i, "screen"], [/ПЕРЕКЛЮЧАТ|ВЫКЛЮЧАТ|КНОПК|ПУЛЬТ/i, "switch"], [/ЗАМ[ОК]К|ЗАМКА|ЗАМОК/i, "lock"], [/РУЧК/i, "handle"], [/ЭЛ\S* ?ДВИГАТЕЛ|ЭЛЕКТРОДВИГАТ|МОТОР|ПРИВОД СТЕКЛ/i, "motor"], [/НАСОС|ПОМП/i, "pump"], [/ПРЕДОХРАНИТ|РАСПРЕДЕЛИТЕЛЬН\S* КОРОБК|РЕЛЕ/i, "ecu"], [/ДАТЧИК|ЛЯМБДА|ЗОНД/i, "sensor"], [/ПОДУШК\S* БЕЗОПАСН|AIR ?BAG/i, "airbag"], [/РЕМ\S* БЕЗОПАСН/i, "belt2"], [/ФИЛЬТР/i, "filter"], [/БОЛТ|ГАЙК|ВИНТ|ШПИЛЬК|ШАЙБ/i, "bolt"], [/КЛИПС|ПИСТОН|ФИКСАТОР/i, "clip"], [/ЗАГЛУШК/i, "cap"], [/ПРОКЛАДК|САЛЬНИК|УПЛОТН|КОЛЬЦО/i, "seal"], [/ПОДШИПНИК/i, "bearing"], [/БЛОК УПРАВЛЕН|МОДУЛЬ|КОНТРОЛЛЕР/i, "ecu"], [/ЖГУТ|ПРОВОД/i, "wiring"], [/КАМЕР/i, "camera"], [/ФАР[АЫ]/i, "headlight"], [/ФОНАР/i, "taillight"], [/ЗЕРКАЛ/i, "mirror"], [/МОЛДИНГ/i, "molding"], [/РЕШЕТК|РЕШЁТК/i, "grille"], [/БАМПЕР/i, "bumper"], [/ДВЕР/i, "door"], [/КАПОТ/i, "hood"], [/КРЫЛ/i, "fender"], [/КРОНШТЕЙН/i, "bracket"], [/РАДИАТОР|КОНДЕНСЕР|КОНДЕНСОР/i, "radiator"], [/ВЕНТИЛЯТОР/i, "fan"], [/ПАТРУБ|ШЛАНГ|ТРУБК/i, "hose"], [/АМОРТИЗАТОР|СТОЙК/i, "shock"], [/РЫЧАГ/i, "arm"], [/ПРИВОД|ПОЛУОС|ВАЛ /i, "shaft"], [/СТУПИЦ/i, "hub"], [/ТОРМОЗ|СУППОРТ|КОЛОДК/i, "brake"], [/РЕМЕНЬ|РОЛИК|НАТЯЖИТ/i, "belt"], [/СВЕЧ|КАТУШК/i, "plug"], [/МАСЛО|ЖИДКОСТ|АНТИФРИЗ/i, "oil"], [/ЩЕТК|ЩЁТК|ДВОРНИК/i, "wiper"], [/СИДЕН/i, "seat"], [/РУЛ[ЕЯ]В\S* КОЛЕС|РУЛЬ/i, "wheel"], [/ОБШИВК|НАКЛАДК|ПАНЕЛ/i, "trim"], [/КРЫШК|КОЖУХ|ЗАЩИТ/i, "cover"], [/ДВИГАТЕЛ/i, "engine"], [/КПП|КОРОБК\S* ПЕРЕДАЧ|ТРАНСМИСС/i, "gearbox"]];
export function phKey(p, cat) {
  const t = String(p.title || "");
  for (const [re, k] of BY_WORD) if (re.test(t)) return k;
  const c = cat(p.category_id);
  return (c && BY_SLUG[c.slug]) || null;
}
export function placeholder(p, cat, fallbackIcon, big = false) {
  const k = phKey(p, cat);
  const art = `<svg class="ph-art" viewBox="0 0 120 80" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[k || "part"]}</svg>`;
  return `<div class="ph-empty${big ? " big" : ""}">${art}<span class="ph-cap">Фото по запросу</span></div>`;
}
