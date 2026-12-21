const { parse, searchUrl } = require('./bot.js');
const html = `<div data-cy="l-card" id="111111"><a href="/d/obyavlenie/iphone-13-128-IDabc.html"><h4>iPhone 13 128gb</h4></a><p data-testid="ad-price">185 000 тг.</p><p data-testid="location-date">Астана - Сегодня</p></div>
<script>window.__PRELOADED_STATE__ = ${JSON.stringify(JSON.stringify({ads:{list:[{id:222222,title:'Samsung S22',url:'https://www.olx.kz/d/obyavlenie/s22-IDdef.html',price:{regularPrice:{value:150000}},location:{cityName:'Астана'}}]}}))};</script>`;
const r = parse(html); console.log(r);
if (r.length !== 2 || r[0].price !== 185000 || r[1].price !== 150000) { console.error('FAIL'); process.exit(1); }
console.log(searchUrl({ q: 'iphone 13', maxPrice: 300000 })); console.log('OK');
