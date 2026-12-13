const $ = id => document.getElementById(id);
if (location.search.includes('expired')) $('msg').textContent = 'آپ کا سیشن ختم ہو گیا۔ دوبارہ لاگ اِن کریں۔';
$('eye').onclick = () => {
  const show = $('pass').type === 'password';
  $('pass').type = show ? 'text' : 'password';
  $('eye').textContent = show ? 'چھپائیں' : 'دکھائیں';
};
$('f').onsubmit = async e => {
  e.preventDefault();
  $('btn').disabled = true; $('btn').textContent = 'انتظار کریں…'; $('msg').textContent = '';
  try {
    const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ user: $('user').value.trim(), password: $('pass').value }) });
    if (r.ok) return location.replace('/');
    $('msg').textContent = r.status === 401 ? 'یوزر آئی ڈی یا پاس ورڈ غلط ہے۔' : r.status === 429 ? 'بہت زیادہ غلط کوششیں۔ پندرہ منٹ بعد کوشش کریں۔' : 'ڈیٹابیس سے رابطہ نہیں ہو سکا۔';
  } catch { $('msg').textContent = 'انٹرنیٹ کنکشن چیک کریں۔'; }
  $('btn').disabled = false; $('btn').textContent = 'لاگ اِن کریں';
};
