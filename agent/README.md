# Агент поиска клиентов (в духе Sellbird)
Каждый будний день сам: ищет компании Астаны в 2ГИС (офисы, такси, курьеры, логистика...) → берёт тех, у кого есть email →
Claude пишет короткое письмо только из фактов о вас → отправляет (до 15 в день) → через 4 дня одно напоминание →
присылает отчёт в Telegram. Ссылка «Отписаться» работает (/api/unsubscribe).

## Подключение (GitHub → Settings → Secrets and variables → Actions)
Secrets: SUPABASE_SERVICE_KEY (Supabase → Project Settings → API → service_role), ANTHROPIC_API_KEY (console.anthropic.com),
DGIS_KEY (platform.2gis.ru, бесплатный демо-ключ), RESEND_API_KEY + MAIL_FROM (resend.com, подтвердите домен), REPLY_TO (ваша почта), TG_TOKEN (новый токен бота).
Variables: WHATSAPP (ваш номер), AGENT_DRY_RUN = 1 (пробный) → поменяйте на 0, когда проверите.
Vercel → Settings → Environment Variables: SUPABASE_SERVICE_KEY (для /api/unsubscribe).
Запуск вручную: Actions → Sales agent → Run workflow. Пробный режим ничего не отправляет и не меняет в базе.
Таблица лидов `leads` в Supabase: статусы new / contacted / followed_up / replied / unsubscribed.
