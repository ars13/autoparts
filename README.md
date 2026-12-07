# Auto Parts Store — сайт запчастей Hyundai / Kia

Витрина + каталог + корзина + подбор по VIN + админ-панель. Адрес: https://autopartsstore-kz.pages.dev · Работает на **Cloudflare Pages** (статика + Functions) с базой **Cloudflare D1**. Без сборки и без npm-зависимостей.

## Что внутри

| Путь | Что это |
|---|---|
| `public/` | сайт (главная, каталог, карточка товара, корзина, VIN, контакты) |
| `public/admin/` | админ-панель: товары, фото, заказы, заявки VIN, импорт CSV из Excel, настройки |
| `public/assets/demo.json` | демо-товары (показываются, пока база пустая) |
| `functions/api/[[path]].js` | API: каталог, заказы, заявки, админка, фото |
| `scripts/dev.mjs` | локальный сервер для проверки (`node scripts/dev.mjs`, пароль `test123`) |

## Запуск на Cloudflare (один раз)

1. **Workers & Pages → Create → Pages → Connect to Git** → выбрать этот репозиторий.
   - Framework preset: `None`
   - Build command: *(пусто)*
   - Build output directory: `public`
   - **Save and Deploy** → получите временную ссылку `https://<проект>.pages.dev`.
   Сайт сразу работает в демо-режиме.
2. **Storage & Databases → D1 → Create** → имя `kh-parts-db`.
3. Проект Pages → **Settings → Bindings → Add → D1 database**: Variable name `DB`, база `kh-parts-db`.
4. **Settings → Variables and Secrets → Add**: `ADMIN_PASSWORD` = ваш пароль (тип Secret).
   По желанию: `TG_TOKEN` и `TG_CHAT` — заказы и заявки будут приходить в Telegram.
5. **Deployments → … → Retry deployment** (чтобы применились настройки).
6. Открыть `https://<проект>.pages.dev/admin/`, войти, загрузить товары (вручную, CSV или демо).

Таблицы в базе создаются автоматически при первом запросе.

## Логотип
Админка → Настройки → Логотип → Загрузить. Там же название, телефон, WhatsApp, Instagram, тексты главной, адреса складов.

## Импорт из Excel
Админка → Импорт → «Скачать шаблон» → заполнить в Excel → Сохранить как CSV (разделитель `;`) → загрузить.
Режим «Обновить по OEM» обновляет цены и остатки у существующих товаров и добавляет новые.
