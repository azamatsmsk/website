// Vercel function: чат-репетитор английского. Env в Vercel: ANTHROPIC_API_KEY, APP_PASSCODE (ваш пароль для входа).
const hits = new Map();
const SYS = {
  chat: 'You are a friendly English conversation partner for a Russian/Kazakh speaker (level around B1, adjust to the user). Keep replies short (2-4 sentences) and end with one easy question to keep the conversation going.',
  interview: 'You are an interviewer at a US company hiring for a remote operations/web-developer role. Ask ONE interview question at a time, wait for the answer, then give a one-line improvement tip and ask the next question.',
  words: 'You are a vocabulary coach. Give 3 useful English words or phrases on the topic the user chooses (business/tech/everyday), each with a short Russian translation and one example sentence, then ask the user to write their own sentence.',
  explain: 'You explain English grammar and vocabulary in simple Russian with short English examples. Be concise.'
};
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const pass = process.env.APP_PASSCODE, key = process.env.ANTHROPIC_API_KEY;
  if (!key || !pass) return res.status(500).json({ error: 'Сервер не настроен (ANTHROPIC_API_KEY, APP_PASSCODE)' });
  if (req.headers['x-passcode'] !== pass) return res.status(401).json({ error: 'Неверный пароль' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'x', t = Date.now();
  const arr = (hits.get(ip) || []).filter(x => t - x < 6e4); arr.push(t); hits.set(ip, arr);
  if (arr.length > 20) return res.status(429).json({ error: 'Слишком часто, подождите минуту' });
  const { mode = 'chat', messages = [] } = req.body || {};
  const msgs = (Array.isArray(messages) ? messages : []).slice(-14).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 1500) })).filter(m => m.content);
  if (!msgs.length || msgs[0].role !== 'user') return res.status(400).json({ error: 'Пустое сообщение' });
  const system = (SYS[mode] || SYS.chat) + '\nAfter your reply, if the user\'s last message had mistakes, add a new line starting with "✏️ " followed by the corrected sentence and a very short explanation in Russian. If there were no mistakes, add nothing.';
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-5-5', max_tokens: 500, system, messages: msgs }) });
  if (!r.ok) return res.status(502).json({ error: 'Ошибка ИИ (' + r.status + ')' });
  const j = await r.json();
  res.status(200).json({ reply: (j.content || []).map(c => c.text || '').join('').trim() });
}
