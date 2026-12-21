// Бот-мониторинг OLX.kz: ищет новые объявления по config.json и шлёт в Telegram.
// Запуск: TG_TOKEN=... TG_CHAT=... node bot.js   (DRY_RUN=1 — только печать, без отправки)
const fs = require('fs'), path = require('path');
const CONF = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const SEEN_FILE = path.join(__dirname, 'seen.json');
const { TG_TOKEN, TG_CHAT, DRY_RUN } = process.env;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36';

function searchUrl(c) {
  const p = new URLSearchParams();
  if (c.minPrice) p.set('search[filter_float_price:from]', c.minPrice);
  if (c.maxPrice) p.set('search[filter_float_price:to]', c.maxPrice);
  p.set('search[order]', 'created_at:desc');
  const city = CONF.city ? CONF.city + '/' : '';
  return `https://www.olx.kz/${city}q-${encodeURIComponent(c.q.trim().replace(/\s+/g, '-'))}/?${p}`;
}

const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const strip = s => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// Способ 1: JSON внутри страницы (window.__PRELOADED_STATE__ / __NEXT_DATA__ / ld+json)
function fromJson(html) {
  const out = [];
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (o.id && o.title && (o.url || o.external_url) && (o.price || o.params)) {
      let price = null;
      if (o.price && o.price.regularPrice && o.price.regularPrice.value != null) price = Number(o.price.regularPrice.value);
      else if (Array.isArray(o.params)) { const pr = o.params.find(x => x.key === 'price'); if (pr && pr.value) price = Number(pr.value.value ?? pr.value.converted_value ?? NaN); }
      out.push({ id: String(o.id), title: String(o.title), url: o.url || o.external_url, price: isNaN(price) ? null : price,
        place: o.location && (o.location.cityName || (o.location.city && o.location.city.name)) || '' });
    }
    Object.values(o).forEach(walk);
  };
  const tries = [];
  let m = html.match(/window\.__PRELOADED_STATE__\s*=\s*"((?:[^"\\]|\\.)*)"/);
  if (m) { try { tries.push(JSON.parse(JSON.parse('"' + m[1] + '"'))); } catch {} }
  m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (m) { try { tries.push(JSON.parse(m[1])); } catch {} }
  tries.forEach(walk);
  return out;
}

// Способ 2: HTML-карточки <div data-cy="l-card">
function fromHtml(html) {
  const out = [];
  const parts = html.split(/<div[^>]*data-cy="l-card"[^>]*>/).slice(1);
  for (const c of parts) {
    const a = c.match(/<a[^>]+href="([^"]*\/d\/[^"]+)"/);
    if (!a) continue;
    const url = a[1].startsWith('http') ? a[1] : 'https://www.olx.kz' + a[1];
    const idm = (c.match(/id="(\d{5,})"/) || url.match(/ID([A-Za-z0-9]+)\.html/) || []);
    const title = (c.match(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/) || [])[1];
    const pr = (c.match(/data-testid="ad-price"[^>]*>([\s\S]*?)<\/p>/) || [])[1];
    const price = pr ? Number(strip(pr).replace(/[^\d]/g, '')) || null : null;
    const loc = (c.match(/data-testid="location-date"[^>]*>([\s\S]*?)<\/p>/) || [])[1];
    out.push({ id: idm[1] || url, title: title ? strip(title) : url, url, price, place: loc ? strip(loc) : '' });
  }
  return out;
}

function parse(html) {
  const j = fromJson(html);
  const h = fromHtml(html);
  const m = new Map();
  [...h, ...j].forEach(x => { x.url = x.url.startsWith('http') ? x.url : 'https://www.olx.kz' + x.url; if (!m.has(x.id)) m.set(x.id, x); else Object.assign(m.get(x.id), Object.fromEntries(Object.entries(x).filter(([, v]) => v))); });
  return [...m.values()];
}

async function fetchPage(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ru-RU,ru;q=0.9' } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
  return r.text();
}

const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
async function tg(text) {
  if (DRY_RUN || !TG_TOKEN || !TG_CHAT) return console.log('[dry]', text.replace(/\n/g, ' | '));
  const r = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: TG_CHAT, text, parse_mode: 'HTML', disable_web_page_preview: false }) });
  if (!r.ok) throw new Error('Telegram ' + r.status + ' ' + await r.text());
}

async function main() {
  const first = !fs.existsSync(SEEN_FILE);
  const seen = new Set(first ? [] : JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')));
  const fresh = [];
  for (const c of CONF.queries) {
    try {
      const items = parse(await fetchPage(searchUrl(c)));
      console.log(`"${c.q}": найдено ${items.length}`);
      for (const it of items) {
        if (seen.has(it.id)) continue;
        seen.add(it.id);
        const t = it.title.toLowerCase();
        if ((c.exclude || []).some(w => t.includes(w))) continue;
        if (it.price != null && ((c.maxPrice && it.price > c.maxPrice) || (c.minPrice && it.price < c.minPrice))) continue;
        fresh.push({ ...it, q: c.q });
      }
    } catch (e) { console.error('Ошибка', c.q, e.message); }
    await sleep(2500 + Math.random() * 2000);
  }
  if (first) console.log(`Первый запуск: запоминаю ${seen.size} объявлений без отправки.`);
  else for (const it of fresh.slice(0, CONF.maxPerRun || 15)) {
    await tg(`📱 <b>${esc(it.title)}</b>\n💰 ${it.price != null ? it.price.toLocaleString('ru-RU') + ' ₸' : 'цена не указана'}${it.place ? '\n📍 ' + esc(it.place) : ''}\n🔎 ${esc(it.q)}\n${it.url}`);
    await sleep(400);
  }
  if (!first && fresh.length > (CONF.maxPerRun || 15)) await tg(`…и ещё ${fresh.length - (CONF.maxPerRun || 15)} новых объявлений. Откройте OLX.`);
  if (!DRY_RUN) fs.writeFileSync(SEEN_FILE, JSON.stringify([...seen].slice(-5000)));
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { parse, searchUrl };
