// Начальное наполнение справочников (создаётся один раз в пустой базе, дальше всё правится в админке).
// Только утверждённые модели Hyundai/Kia с 2015 г. Accent, Creta, i30, Solaris, Rio, Soluto — не добавляются.
export const SEED = {
  brands: [
    { name: "Hyundai", models: [
      { name: "Elantra", gens: [["AD", 2015, 2020], ["CN7", 2020, null]] },
      { name: "Sonata", gens: [["LF", 2015, 2019], ["DN8", 2019, null]] },
      { name: "Grandeur", gens: [["IG", 2016, 2022], ["GN7", 2022, null]] },
      { name: "Tucson", gens: [["TL", 2015, 2020], ["NX4", 2020, null]] },
      { name: "Santa Fe", gens: [["DM", 2015, 2018], ["TM", 2018, 2023], ["MX5", 2023, null]] },
      { name: "Palisade", gens: [["LX2", 2018, 2025], ["LX3", 2025, null]] },
      { name: "Kona", gens: [["OS", 2017, 2023], ["SX2", 2023, null]] },
      { name: "Staria", gens: [["US4", 2021, null]] },
      { name: "Bayon", gens: [["BC3", 2021, null]] },
      { name: "Ioniq 5", gens: [["NE", 2021, null]] },
      { name: "Custin", gens: [["KU", 2021, null]] },
      { name: "Mufasa", gens: [["NU2", 2023, null]] },
    ] },
    { name: "Kia", models: [
      { name: "K5", gens: [["DL3", 2019, null]] },
      { name: "Optima", gens: [["JF", 2015, 2020]] },
      { name: "K3", gens: [["YD", 2015, 2018], ["BD", 2018, null]] },
      { name: "Cerato", gens: [["YD", 2015, 2018], ["BD", 2018, null]] },
      { name: "K7", gens: [["YG", 2016, 2021]] },
      { name: "K8", gens: [["GL3", 2021, null]] },
      { name: "Sportage", gens: [["QL", 2015, 2021], ["NQ5", 2021, null]] },
      { name: "Sorento", gens: [["UM", 2015, 2020], ["MQ4", 2020, null]] },
      { name: "Seltos", gens: [["SP2", 2019, null]] },
      { name: "Carnival", gens: [["YP", 2015, 2020], ["KA4", 2020, null]] },
      { name: "Mohave", gens: [["HM", 2015, 2024]] },
    ] },
  ],
  categories: [
    { name: "Крупногабаритные запчасти", slug: "krupnye", icon: "body", items: [["Двигатели", "dvigateli"], ["Коробки передач и трансмиссии", "korobki"], ["Подрамники передние и задние", "podramniki"], ["Лонжероны", "lonzherony"], ["Капоты", "kapoty"], ["Двери", "dveri"], ["Бамперы", "bampery"], ["Крылья", "krylya"], ["Крышки багажника", "kryshki-bagazhnika"], ["Крыши", "kryshi"], ["Четверти кузова", "chetverti"], ["Усилители кузова", "usiliteli-kuzova"], ["Другие крупные элементы", "krupnye-drugoe"]] },
    { name: "Кузов и экстерьер", slug: "kuzov", icon: "light", items: [["Передние фары", "fary"], ["Задние фонари", "fonari"], ["Зеркала", "zerkala"], ["Решётки радиатора", "reshetki"], ["Телевизоры и рамки радиатора", "televizory"], ["Усилители бамперов", "usiliteli-bamperov"], ["Кронштейны кузова", "kronshteyny-kuzova"], ["Молдинги", "moldingi"], ["Декоративные элементы", "dekor"], ["Стёкла и элементы экстерьера", "stekla"]] },
    { name: "Двигатель и охлаждение", slug: "dvigatel", icon: "engine", items: [["Двигатели в сборе", "dvigateli-v-sbore"], ["Головки блока цилиндров", "gbc"], ["Блоки цилиндров", "bloki"], ["Навесное оборудование", "navesnoe"], ["Радиаторы охлаждения", "radiatory"], ["Конденсоры кондиционера", "kondensory"], ["Интеркулеры", "interkulery"], ["Вентиляторы и диффузоры", "ventilyatory"], ["Теплообменники", "teploobmenniki"], ["Патрубки и комплектующие", "patrubki"]] },
    { name: "Трансмиссия и ходовая", slug: "hodovaya", icon: "wheel", items: [["Коробки передач", "kpp"], ["Раздаточные коробки", "razdatki"], ["Дифференциалы", "differencialy"], ["Приводы и полуоси", "privody"], ["Рычаги", "rychagi"], ["Ступицы", "stupicy"], ["Поворотные кулаки", "kulaki"], ["Амортизаторы", "amortizatory"], ["Другие элементы ходовой", "hodovaya-drugoe"]] },
    { name: "Электрика и электроника", slug: "elektrika", icon: "chip", items: [["Блоки управления", "bloki-upravleniya"], ["Проводка и жгуты", "provodka"], ["Датчики", "datchiki"], ["Парктроники", "parktroniki"], ["Камеры", "kamery"], ["Электронные модули фар", "moduli-far"], ["Другие электронные компоненты", "elektronika-drugoe"]] },
    { name: "Салон", slug: "salon", icon: "seat", items: [["Торпедо", "torpedo"], ["Сиденья", "sidenya"], ["Обшивки дверей", "obshivki"], ["Центральные консоли", "konsoli"], ["Рулевые колёса", "rul"], ["Панели и декор салона", "paneli"], ["Другие детали салона", "salon-drugoe"]] },
    { name: "Малогабаритные запчасти", slug: "melkie", icon: "clip", items: [["Кронштейны", "kronshteyny"], ["Крепления", "krepleniya"], ["Заглушки", "zaglushki"], ["Клипсы", "klipsy"], ["Накладки", "nakladki"], ["Мелкие пластиковые элементы", "plastik"], ["Прочие оригинальные комплектующие", "prochee"]] },
  ],
  locations: [["Астана", "store"], ["Павлодар", "store"], ["Шымкент", "warehouse"], ["Алматы", "partner"], ["Караганда", "partner"], ["Актау", "partner"]],
};
