const $ = id => document.getElementById(id);
const KEY = 'receipts_v1', FONT = '"Noto Nastaliq Urdu"';
const FIELDS = ['date', 'no', 'name', 'address', 'amount', 'type', 'pay'];
const bg = new Image();
let saved = null, blob = null, shown = 100;

addEventListener('pageshow', e => { if (e.persisted) { document.body.hidden = true; location.reload(); } });
async function session() {
  try {
    const r = await fetch('/api/me', { cache: 'no-store' });
    if (r.status === 401) { location.replace('/login?expired=1'); return false; }
    if (!r.ok) throw 0;
    return true;
  } catch { $('note').textContent = 'سرور سے رابطہ نہیں ہو سکا۔ انٹرنیٹ چیک کریں۔'; const msg = $('msg'); if (msg) msg.textContent = 'سرور سے رابطہ نہیں ہو سکا۔'; return false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) session(); });

const valid = r => r && /^\d+$/.test(r.no) && FIELDS.every(k => typeof r[k] === 'string');
function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    const data = JSON.parse(text || '[]');
    if (!Array.isArray(data) || !data.every(valid)) throw 0;
    return data;
  } catch {
    try { if (text) { localStorage.setItem(KEY + '_damaged_' + Date.now(), text); localStorage.removeItem(KEY); } } catch {}
    $('note').textContent = 'محفوظ ریکارڈ پڑھا نہیں جا سکا۔ خراب ڈیٹا کی الگ نقل رکھنے کی کوشش کی گئی ہے۔';
    return [];
  }
}
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const latin = s => s.replace(/[۰-۹٠-٩]/g, c => c.charCodeAt(0) & 15);
const read = () => Object.fromEntries(FIELDS.map(k => [k, ['no', 'amount'].includes(k) ? latin($(k).value.trim()) : $(k).value.trim()]));
const money = n => Number(n).toLocaleString('en-PK');
const dmy = d => d.split('-').reverse().join('-');

async function fontReady() {
  try {
    const sets = await Promise.all(['400', '700'].map(w => document.fonts.load(`${w} 40px ${FONT}`, 'جامعہ 123')));
    return sets.every(s => s.length);
  } catch { return false; }
}
function put(ctx, text, x, y, width, size, dir = 'rtl') {
  ctx.direction = dir;
  do ctx.font = `700 ${size}px ${FONT}`; while (ctx.measureText(text).width > width && --size > 26);
  ctx.fillText(text, x, y, width);
}
function draw(canvas, r) {
  if (!bg.naturalWidth) return;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bg, 0, 0, 2000, 1182);
  ctx.fillStyle = '#10153d'; ctx.textAlign = 'center';
  put(ctx, r.no, 878, 572, 170, 38, 'ltr');
  put(ctx, r.date && dmy(r.date), 1290, 572, 260, 38, 'ltr');
  put(ctx, r.name, 1335, 672, 650, 40);
  put(ctx, r.address, 1180, 752, 1150, 40);
  put(ctx, r.amount && money(r.amount), 1590, 830, 310, 40, 'ltr');
  put(ctx, r.type, 1025, 828, 300, 38);
  put(ctx, r.pay, 615, 828, 310, 38);
}
const preview = () => draw($('c'), saved || read());

function reset() {
  saved = blob = null;
  $('f').reset();
  $('date').value = today();
  $('no').value = String(load().reduce((m, r) => Math.max(m, +r.no), 0) + 1);
  lock(false); $('msg').textContent = ''; preview();
}
function lock(on) {
  FIELDS.forEach(k => $(k).disabled = on);
  $('make').disabled = on; $('dl').disabled = $('wa').disabled = !on;
}
const toBlob = () => new Promise((ok, no) => $('c').toBlob(b => b ? ok(b) : no(), 'image/png'));

$('f').oninput = () => preview();
$('f').onsubmit = async e => {
  e.preventDefault();
  const r = read(), say = t => $('msg').textContent = t;
  if (!r.date) return say('تاریخ منتخب کریں۔');
  if (!/^[1-9]\d{0,7}$/.test(r.no)) return say('درست رسید نمبر لکھیں۔');
  if (!r.name) return say('نام لکھیں۔');
  if (!r.address) return say('پتہ لکھیں۔');
  if (!/^[1-9]\d{0,8}$/.test(r.amount)) return say('درست رقم صرف ہندسوں میں لکھیں۔');
  if (!r.type) return say('عطیہ کی قسم منتخب کریں۔');
  if (!r.pay) return say('ادائیگی کا طریقہ منتخب کریں۔');
  $('make').disabled = true; say('رسید تیار ہو رہی ہے…');
  try {
    if (!await session()) return;
    if (!await fontReady()) return say('اردو فونٹ لوڈ نہیں ہوا۔ انٹرنیٹ چیک کر کے صفحہ دوبارہ کھولیں۔');
    await bg.decode();
    draw($('c'), r);
    const image = await toBlob(), all = load();
    if (all.some(x => +x.no === +r.no)) return say('یہ رسید نمبر پہلے سے موجود ہے۔');
    localStorage.setItem(KEY, JSON.stringify([...all, r]));
    saved = r; blob = image; lock(true); say('رسید تیار اور محفوظ ہو گئی۔');
  } catch { say('رسید تیار یا محفوظ نہیں ہو سکی۔'); }
  finally { if (!saved) $('make').disabled = false; }
};
function download() {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `receipt-${saved.no}.png`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return true;
  } catch { $('msg').textContent = 'ڈاؤن لوڈ نہیں ہو سکا۔'; return false; }
}
$('dl').onclick = download;
$('wa').onclick = async () => {
  try {
    const file = new File([blob], `receipt-${saved.no}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else if (download()) $('msg').textContent = 'یہ براؤزر تصویر براہِ راست شیئر نہیں کرتا۔ ڈاؤن لوڈ کی گئی تصویر واٹس ایپ میں منسلک کریں۔';
  } catch (e) { if (e.name !== 'AbortError') $('msg').textContent = 'شیئر نہیں ہو سکا۔ تصویر ڈاؤن لوڈ کر کے بھیجیں۔'; }
};
$('reset').onclick = reset;

function stats() {
  const all = load(), t = today(), sum = f => 'Rs ' + money(all.filter(f).reduce((s, r) => s + +r.amount, 0));
  const cards = [['نئی رسید بنائیں', '＋', 'new'], ['رسیدوں کا ریکارڈ (کل رسیدیں)', all.length], ['آج کی رسیدیں', all.filter(r => r.date === t).length],
    ['کل وصول شدہ رقم', sum(() => true)], ['آج کی وصولی', sum(r => r.date === t)], ['ماہانہ عطیات', sum(r => r.type === 'ماہانہ')],
    ['سالانہ عطیات', sum(r => r.type === 'سالانہ')], ['نقد وصولی', sum(r => r.pay === 'نقد')], ['آن لائن وصولی', sum(r => r.pay === 'آن لائن')]];
  $('stats').replaceChildren(...cards.map(([label, value, to = 'history']) => {
    const a = document.createElement('a'), b = document.createElement('b');
    a.href = '#' + to; b.textContent = value; b.dir = 'ltr'; a.append(label, b); return a;
  }));
}
function history_() {
  const q = latin($('q').value.trim()).toLowerCase();
  const found = load().filter(r => (!q || r.no.includes(q) || r.name.toLowerCase().includes(q)) && (!$('fd').value || r.date === $('fd').value)
    && (!$('ft').value || r.type === $('ft').value) && (!$('fp').value || r.pay === $('fp').value)).reverse();
  $('more').hidden = found.length <= shown;
  $('list').replaceChildren(...found.slice(0, shown).map(r => {
    const row = document.createElement('div'); row.className = 'row';
    for (const t of [r.name, 'رسید ' + r.no, dmy(r.date), 'Rs ' + money(r.amount), r.type, r.pay]) {
      const s = document.createElement('span'); s.textContent = t; row.append(s);
    }
    const b = document.createElement('button'); b.textContent = 'رسید کھولیں';
    b.onclick = async () => {
      reset(); saved = r; location.hash = 'new';
      FIELDS.forEach(k => $(k).value = r[k]); lock(true); $('dl').disabled = $('wa').disabled = true;
      if (!await fontReady()) return $('msg').textContent = 'اردو فونٹ لوڈ نہیں ہوا۔ صفحہ دوبارہ کھولیں۔';
      try { await bg.decode(); draw($('c'), r); blob = await toBlob(); if (saved === r) lock(true); }
      catch { $('msg').textContent = 'رسید تیار نہیں ہو سکی۔'; }
    };
    row.append(b); return row;
  }));
  if (!found.length) $('list').textContent = 'کوئی رسید نہیں ملی۔';
}
['q', 'fd', 'ft', 'fp'].forEach(id => $(id).oninput = () => { shown = 100; history_(); });
$('more').onclick = () => { shown += 100; history_(); };
function route() {
  const page = ['new', 'history'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  for (const id of ['home', 'new', 'history']) $(id).hidden = id !== page;
  if (page === 'home') stats(); if (page === 'history') history_(); scrollTo(0, 0);
}
addEventListener('hashchange', route);
$('logout').onclick = () => $('ask').showModal();
$('no_').onclick = () => $('ask').close();
$('yes').onclick = async () => {
  $('yes').disabled = true;
  try {
    const r = await fetch('/api/logout', { method: 'POST' });
    if (!r.ok) throw 0;
    location.replace('/login');
  } catch { $('ask').close(); $('yes').disabled = false; scrollTo(0, 0); $('note').textContent = 'لاگ آؤٹ نہیں ہو سکا۔ دوبارہ کوشش کریں۔'; }
};
bg.onload = preview;
bg.onerror = () => $('note').textContent = 'رسید کی تصویر لوڈ نہیں ہوئی۔';
bg.src = '/assets/receipt.png';
reset(); route(); fontReady().then(ok => { if (ok) preview(); else $('note').textContent = 'انتباہ: اردو فونٹ لوڈ نہیں ہوا۔'; });
