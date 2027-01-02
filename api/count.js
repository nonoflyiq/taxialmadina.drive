// عدّاد الأجهزة: افتح /api/count?key=كلمة_السر حتى تشوف العدد
module.exports = async (req, res) => {
  // يلكه متغيرات Upstash حتى لو Vercel حطلها بادئة بالاسم
  const find = re => process.env[Object.keys(process.env).find(k => re.test(k))];
  const url = find(/(KV_REST_API_URL|REDIS_REST_URL)$/);
  const token = find(/(KV_REST_API_TOKEN|REDIS_REST_TOKEN)$/); // مو READ_ONLY
  if (!url || !token) return res.status(500).send('قاعدة البيانات بعدها ما مربوطة. الأسماء الموجودة: ' +
    (Object.keys(process.env).filter(k => /KV|REDIS|UPSTASH/i.test(k)).join(', ') || 'ولا واحد'));
  const db = async cmd => (await (await fetch(url, {
    method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(cmd)
  })).json()).result;
  if (req.method === 'POST') {
    const id = String((req.body && req.body.id) || '');
    if (!/^[a-z0-9-]{8,40}$/.test(id)) return res.status(400).end();
    await db(['ZADD', 'apk', Date.now(), id]); // آخر ظهور لكل جهاز
    const txt = v => String(v || '').slice(0, 40);
    let city = txt(req.headers['x-vercel-ip-city']);
    try { city = decodeURIComponent(city); } catch (e) {}
    await db(['HSET', 'info', id, JSON.stringify({ model: txt(req.body.model), os: txt(req.body.os),
      city, country: txt(req.headers['x-vercel-ip-country']) })]); // مدينة تقريبية من الإنترنت، بدون GPS
    return res.status(204).end();
  }
  // العدد يشوفه بس صاحب التطبيق
  if (!process.env.STATS_KEY || req.query.key !== process.env.STATS_KEY) return res.status(404).end();
  const now = Date.now();
  const since = min => db(['ZCOUNT', 'apk', now - min * 60000, '+inf']);
  const [live, day, month, all] = await Promise.all([since(3), since(1440), since(43200), db(['ZCARD', 'apk'])]);
  const list = await db(['ZREVRANGE', 'apk', 0, 199, 'WITHSCORES']); // [id, وقت, id, وقت...]
  const ids = list.filter((v, i) => i % 2 === 0);
  const info = ids.length ? await db(['HMGET', 'info', ...ids]) : [];
  const esc = v => String(v).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const ago = t => { const m = Math.floor((now - t) / 60000);
    return m < 3 ? '🟢 فاتح هسه' : m < 60 ? 'قبل ' + m + ' دقيقة' : m < 1440 ? 'قبل ' + Math.floor(m / 60) + ' ساعة' : 'قبل ' + Math.floor(m / 1440) + ' يوم'; };
  const cards = ids.map((id, i) => {
    let d = {};
    try { d = JSON.parse(info[i]) || {}; } catch (e) {}
    return '<div class="c"><b>📱 ' + esc(d.model || 'أندرويد') + '</b> <small>#' + esc(id.slice(-4)) + '</small><br>' +
      ago(+list[i * 2 + 1]) + '<br>📍 ' + esc([d.city, d.country].filter(Boolean).join('، ') || 'غير معروف') +
      (d.os ? '<br>Android ' + esc(d.os) : '') + '</div>';
  }).join('');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.status(200).send('<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60">' +
    '<style>body{font:22px/1.8 system-ui;margin:16px;background:#111;color:#eee}.c{background:#222;border-radius:16px;padding:14px;margin:10px 0}b{font-size:24px}</style>' +
    '<div class="c">فاتحين هسه: <b>' + live + '</b><br>آخر 24 ساعة: <b>' + day + '</b><br>آخر 30 يوم: <b>' + month + '</b><br>كل الأجهزة: <b>' + all + '</b></div>' + cards);
};
