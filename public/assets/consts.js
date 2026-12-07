export const MODELS = {
  Hyundai: ["Accent", "Elantra", "Sonata", "Grandeur", "Tucson", "Santa Fe", "Creta", "Kona", "Palisade", "Staria", "i30"],
  Kia: ["Rio", "Cerato", "K5", "K8", "Sportage", "Sorento", "Seltos", "Soul", "Carnival", "Mohave", "Picanto"],
};
export const YEARS = Array.from({ length: 2026 - 2018 + 1 }, (_, i) => 2026 - i);

export const ICONS = {
  bumper: '<path d="M3 10c0-1 1-2 2-2h14c1 0 2 1 2 2v3c0 2-1 3-3 3H6c-2 0-3-1-3-3z"/><path d="M7 12h10"/>',
  headlight: '<path d="M4 8c6-3 12-3 16 1v6c-4 4-10 4-16 1z"/><path d="M14 10l6-1M14 13h6M14 16l6 1"/>',
  taillight: '<rect x="4" y="6" width="16" height="12" rx="3"/><path d="M4 12h16M10 6v12"/>',
  hood: '<path d="M3 16l3-8h12l3 8z"/><path d="M8 12h8"/>',
  fender: '<path d="M3 17h4a5 5 0 0 1 10 0h4V9c-4-2-10-3-15 0z"/>',
  door: '<path d="M5 3h10l4 6v12H5z"/><path d="M5 10h14M14 14h3"/>',
  mirror: '<path d="M4 7c0-2 2-3 4-3h8c3 0 4 2 4 5s-2 6-6 6H8c-3 0-4-3-4-8z"/><path d="M10 15v5"/>',
  grille: '<rect x="3" y="7" width="18" height="10" rx="3"/><path d="M7 7v10M11 7v10M15 7v10M19 7v10"/>',
  glass: '<path d="M4 18L8 6h8l4 12z"/><path d="M10 9l-2 6"/>',
  fog: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M2 12h2M20 12h2"/>',
  reinforcement: '<path d="M3 9h18v6H3z"/><path d="M6 9v6M10 9v6M14 9v6M18 9v6"/>',
  cooling: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 14h16M9 4v16M15 4v16"/>',
  interior: '<path d="M7 20v-6l-2-8c0-1 1-2 2-2h3c1 0 2 1 2 2v8h6c1 0 2 1 2 2v4"/>',
  suspension: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v5M12 15v5M4 12h5M15 12h5"/>',
  other: '<path d="M14 7l3-3 3 3-3 3M10 17l-3 3-3-3 3-3M17 7l-10 10"/>',
};
export const CATS = [
  ["bumper", "Бамперы"], ["headlight", "Фары"], ["taillight", "Фонари"], ["hood", "Капоты"], ["fender", "Крылья"],
  ["door", "Двери"], ["mirror", "Зеркала"], ["grille", "Решётки"], ["glass", "Стёкла"], ["fog", "Противотуманки"],
  ["reinforcement", "Усилители"], ["cooling", "Радиаторы"], ["interior", "Салон"], ["suspension", "Подвеска"], ["other", "Другое"],
];
export const CAT = Object.fromEntries(CATS);
export const COND = { new_orig: ["Новый оригинал", "new"], used_orig: ["Б/у оригинал", "used"], new_copy: ["Аналог", "copy"] };
export const CITIES = ["Шымкент", "Алматы", "Астана", "Караганда", "Павлодар"];
export const icon = (c, cls = "ph-ic") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${ICONS[c] || ICONS.other}</svg>`;
