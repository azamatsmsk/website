// Копирует сайт из родительской папки в www (локальная копия внутри приложения)
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..'), out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
const skip = new Set(['ios-app', '.git', 'node_modules', 'sw.js', 'vercel.json', 'sitemap.xml']);
const copy = (a, b) => { for (const n of fs.readdirSync(a)) {
  if (skip.has(n) || n.endsWith('.sql') || n.endsWith('.md')) continue;
  const s = path.join(a, n), d = path.join(b, n);
  fs.statSync(s).isDirectory() ? (fs.mkdirSync(d), copy(s, d)) : fs.copyFileSync(s, d); } };
copy(src, out);
// в приложении адреса без .html не работают -> index/market открываются как файлы
for (const f of fs.readdirSync(out).filter(x => x.endsWith('.html'))) {
  let h = fs.readFileSync(path.join(out, f), 'utf8');
  h = h.replace(/(href|location\.href\s*=\s*['"])\/(market|iphone|samsung|esil|baykonyur|saryarka|almaty|privacy|cabinet|lot|master|admin)(?=[?#'"])/g, '$1/$2.html');
  fs.writeFileSync(path.join(out, f), h);
}
console.log('www готов');
