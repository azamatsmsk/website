# OLX-бот

Каждые 15 минут GitHub Actions открывает поиск OLX.kz по запросам из `config.json` и присылает **новые** объявления в Telegram (первый запуск только запоминает текущие).

## Запуск
1. @BotFather → /newbot → получите токен. Напишите своему боту любое сообщение.
2. Узнайте chat_id: @userinfobot (или откройте `https://api.telegram.org/bot<TOKEN>/getUpdates`).
3. GitHub → Settings → Secrets → Actions: `OLX_TG_TOKEN`, `TG_CHAT`.
4. Actions → «OLX bot» → Run workflow.

## Настройка
`config.json`: город, запросы (`q`), `minPrice`/`maxPrice`, слова-исключения (`exclude`).
Локальный тест: `DRY_RUN=1 node olx-bot/bot.js`.

Заметка: OLX может менять вёрстку или блокировать частые запросы — бот делает пару запросов раз в 15 минут. Официальный API OLX требует партнёрского доступа.
