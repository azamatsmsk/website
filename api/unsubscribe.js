// Vercel function: отписка по ссылке из письма. Нужна переменная SUPABASE_SERVICE_KEY в Vercel.
export default async function handler(req, res) {
  const id = String(req.query.id || '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return res.status(400).send('Неверная ссылка');
  const url = 'https://exmwkutxjyrwqzhxtjba.supabase.co/rest/v1/leads?id=eq.' + id;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (key) await fetch(url, { method: 'PATCH', headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'unsubscribed' }) });
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send('<meta name="viewport" content="width=device-width"><body style="font-family:sans-serif;text-align:center;padding:3rem"><h2>Вы отписаны</h2><p>Больше писем от Тез-Тез Жөнде не будет.</p>');
}
