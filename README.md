# Тез-Тез Жөнде — ремонт телефонов с выездом в Астане

Сайт: https://tez-tez-jonde.com (деплой на Vercel из ветки `main`).

## Страницы
- `index.html` — главная: услуги, калькулятор, скупка, отзывы, FAQ, заявка
- `iphone.html`, `samsung.html`, `zamena-ekrana-iphone-14.html` — SEO-страницы услуг
- `esil.html`, `baykonyur.html`, `saryarka.html`, `almaty.html` — SEO-страницы районов
- `cabinet.html` (клиент), `master.html` (мастер), `buyer.html` и `lot.html` (скупка), `admin.html` — закрыты от индексации
- `privacy.html` — политика конфиденциальности

## SEO-файлы
- `sitemap.xml` — при добавлении новой страницы допишите её адрес без `.html`
- `robots.txt`, `og-image.png` (превью в мессенджерах), иконки и `site.webmanifest`

## Технологии
HTML / CSS / JS без фреймворков, база и авторизация — Supabase.
Настройка: `MASTERS_SETUP.sql`, `TRADEIN_SETUP.sql`, `TELEGRAM_NOTIFICATIONS.md`, `UPGRADES.md`.
