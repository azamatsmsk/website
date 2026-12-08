// Общие функции агента. Node 20+, без зависимостей.
export const env = (k, d) => process.env[k] ?? d;
export const DRY = env('DRY_RUN', '1') !== '0';           // по умолчанию — пробный режим, ничего не отправляется
const SB = env('SUPABASE_URL', 'https://exmwkutxjyrwqzhxtjba.supabase.co');
const KEY = env('SUPABASE_SERVICE_KEY');

export async function db(path, { method = 'GET', body, prefer } = {}) {
  if (!KEY) throw new Error('Нет SUPABASE_SERVICE_KEY');
  const r = await fetch(`${SB}/rest/v1/${path}`, {
    method, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`DB ${r.status}: ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}

// 2ГИС Places API: ищем организации в Астане (официальный API, нужен ключ DGIS_KEY)
export async function search2gis(query, page = 1) {
  const u = new URL('https://catalog.api.2gis.com/3.0/items');
  Object.entries({ q: query, city_id: '70030076170528770', page, page_size: 20,
    fields: 'items.contact_groups,items.address_name,items.rubrics', key: env('DGIS_KEY') }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); if (!r.ok) throw new Error('2GIS ' + r.status);
  const j = await r.json();
  return (j.result?.items || []).map(it => {
    const c = (it.contact_groups || []).flatMap(g => g.contacts || []);
    const email = c.find(x => x.type === 'email')?.value || null;
    const phone = c.find(x => x.type === 'phone')?.value || null;
    return { source: '2gis', source_id: String(it.id), name: it.name, category: it.rubrics?.[0]?.name || query,
      address: it.address_name || null, email: email && email.toLowerCase(), phone };
  });
}

// Claude пишет письмо только из переданных фактов
export async function writeEmail(lead, step = 1) {
  const facts = `Тез-Тез Жөнде — выездной ремонт телефонов в Астане. Мастер приезжает за ~30 минут. Бесплатная диагностика. Гарантия на ремонт. Сайт: https://tez-tez-jonde.com/ . Корпоративный вариант: ремонт телефонов сотрудников на месте, без простоя.`;
  const prompt = `Напиши короткое деловое письмо на русском (до 90 слов) компании «${lead.name}» (${lead.category}).\n` +
    `Шаг: ${step === 1 ? 'первое письмо' : 'мягкое напоминание через несколько дней, 1-2 предложения'}.\n` +
    `Используй ТОЛЬКО эти факты, ничего не выдумывай (цены, отзывы, цифры клиентов): ${facts}\n` +
    `Без шаблонных фраз вроде «надеемся на сотрудничество», один понятный призыв: ответить на письмо или написать в WhatsApp. ` +
    `Верни JSON: {"subject":"...","body":"..."} без пояснений.`;
  if (!env('ANTHROPIC_API_KEY')) return { subject: 'Ремонт телефонов сотрудников на месте', body: `Здравствуйте! Мы — Тез-Тез Жөнде, выездной ремонт телефонов в Астане. Мастер приезжает на место за ~30 минут, диагностика бесплатная, на ремонт даём гарантию. Если у ${lead.name} бывают сломанные телефоны у сотрудников — ответьте на это письмо, договоримся.` };
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: env('CLAUDE_MODEL', 'claude-sonnet-4-5'), max_tokens: 500, messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) throw new Error('Claude ' + r.status);
  const t = (await r.json()).content?.[0]?.text || '';
  const j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
  if (!j.subject || !j.body) throw new Error('Пустой ответ Claude');
  return j;
}

export async function sendEmail(lead, { subject, body }) {
  const unsub = `${env('SITE', 'https://tez-tez-jonde.com')}/api/unsubscribe?id=${lead.id}`;
  const text = `${body}\n\n—\n${env('SENDER_NAME', 'Азамат')}, Тез-Тез Жөнде\nWhatsApp: ${env('WHATSAPP', '')}\nОтписаться: ${unsub}`;
  if (DRY) { console.log(`[DRY] → ${lead.email}\n${subject}\n${text}\n`); return true; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env('MAIL_FROM'), to: [lead.email], reply_to: env('REPLY_TO'), subject, text,
      headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) });
  if (!r.ok) { console.error('Resend', r.status, await r.text()); return false; }
  return true;
}

export async function tg(text) {
  if (DRY || !env('TG_TOKEN')) return console.log('[TG]', text);
  await fetch(`https://api.telegram.org/bot${env('TG_TOKEN')}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env('TG_CHAT', '891955815'), text }) });
}
