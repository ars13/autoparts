export const COND = {
  new: { label: "Новый оригинал", short: "Новый оригинал", cls: "q-new", text: "Новая заводская оригинальная деталь Hyundai / Kia." },
  used: { label: "Оригинал с автомобиля (б/у)", short: "Оригинал б/у", cls: "q-used", text: "Оригинальная деталь, снятая с автомобиля. Проверяем состояние перед продажей." },
};
export const LOC_KIND = { store: "Магазин", warehouse: "Склад", partner: "Партнёр", supplier: "Региональный склад (перемещение в магазин)" };
export const COUNTRIES = ["Казахстан", "Россия", "Кыргызстан", "Узбекистан", "Беларусь", "Армения", "Азербайджан", "Таджикистан", "Другая страна"];
const P = {
  body: '<path d="M3 15l2-5c.4-1 1.2-1.6 2.3-1.6h9.4c1.1 0 1.9.6 2.3 1.6l2 5"/><path d="M2.5 15h19v3h-19z"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>',
  light: '<path d="M4 8c6-3 12-3 16 1v6c-4 4-10 4-16 1z"/><path d="M14 10l6-1M14 13h6M14 16l6 1"/>',
  engine: '<path d="M4 9h3l2-2h5l2 2h2v3h2v-2h1v6h-1v-2h-2v3h-3l-2 2H9l-2-2H4z"/><path d="M4 9v8"/>',
  door: '<path d="M5 3h11l3 4v14H5z"/><path d="M7 5h8l2 3H7z"/><path d="M14 13h3"/>',
  bolt: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.5"/>',
  wheel: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5v5.5M12 15v5.5M3.5 12H9M15 12h5.5"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  seat: '<path d="M8 21v-5H6l-1-9c0-2 1-3 3-3h2c2 0 3 1 3 3l1 9h4c1 0 2 1 2 2v3"/>',
  clip: '<path d="M8 4h8v5l-3 3v8h-2v-8L8 9z"/>',
  other: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7M12 8.5v7"/>',
};
export const icon = (k, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${P[k] || P.other}</svg>`;
export const ICON_KEYS = Object.keys(P);
