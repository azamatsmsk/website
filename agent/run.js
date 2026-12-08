// Агент поиска клиентов: находит компании в 2ГИС, пишет письма через Claude, отправляет, делает одно напоминание.
import { db, search2gis, writeEmail, sendEmail, tg, env, DRY } from './lib.js';

const QUERIES = (env('QUERIES', 'офис,такси,курьерская служба,логистическая компания,агентство недвижимости,колл-центр,страховая компания')).split(',');
const DAILY = Number(env('DAILY_LIMIT', '15'));   // не больше N писем в день
const FOLLOW_DAYS = 4;
const now = () => new Date().toISOString();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const okEmail = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e || '');

async function discover() {
  const pool = await db('leads?status=eq.new&email=not.is.null&select=id');
  if (pool.length >= DAILY * 2) return 0;
  let added = 0;
  for (const q of QUERIES) {
    let items = [];
    try { items = DRY && !env('DGIS_KEY') ? [] : await search2gis(q.trim(), 1 + Math.floor(Math.random() * 3)); } catch (e) { console.error(e.message); }
    const rows = items.filter(i => okEmail(i.email));
    if (rows.length) { await db('leads?on_conflict=source,source_id', { method: 'POST', body: rows, prefer: 'resolution=ignore-duplicates,return=minimal' }); added += rows.length; }
    await sleep(500);
  }
  return added;
}

async function sentToday() {
  const d = new Date(); d.setUTCHours(0, 0, 0, 0);
  const r = await db(`leads?or=(contacted_at.gte.${d.toISOString()},followup_at.gte.${d.toISOString()})&select=id`);
  return r.length;
}

async function main() {
  console.log(DRY ? '== ПРОБНЫЙ РЕЖИМ (DRY_RUN) ==' : '== БОЕВОЙ РЕЖИМ ==');
  const added = await discover();
  let left = DAILY - await sentToday(), sent = 0, fu = 0;

  // 1) напоминания
  const cutoff = new Date(Date.now() - FOLLOW_DAYS * 864e5).toISOString();
  const due = left > 0 ? await db(`leads?status=eq.contacted&contacted_at=lt.${cutoff}&select=*&limit=${left}`) : [];
  for (const l of due) {
    const m = await writeEmail(l, 2);
    if (await sendEmail(l, m)) { fu++; left--; if (!DRY) await db(`leads?id=eq.${l.id}`, { method: 'PATCH', body: { status: 'followed_up', followup_at: now() } }); }
    await sleep(3000);
  }
  // 2) новые письма
  const fresh = left > 0 ? await db(`leads?status=eq.new&email=not.is.null&select=*&order=created_at&limit=${left}`) : [];
  for (const l of fresh) {
    const m = await writeEmail(l, 1);
    if (await sendEmail(l, m)) { sent++; if (!DRY) await db(`leads?id=eq.${l.id}`, { method: 'PATCH', body: { status: 'contacted', contacted_at: now(), message: m.subject + '\n\n' + m.body } }); }
    else if (!DRY) await db(`leads?id=eq.${l.id}`, { method: 'PATCH', body: { status: 'bounced' } });
    await sleep(3000);
  }
  await tg(`🤖 Агент клиентов: найдено новых ${added}, писем ${sent}, напоминаний ${fu}.`);
}
main().catch(async e => { console.error(e); await tg('⚠️ Агент клиентов: ошибка — ' + e.message).catch(() => {}); process.exit(1); });
