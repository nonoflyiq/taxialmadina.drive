// عدّاد الأجهزة: افتح /api/count?key=كلمة_السر حتى تشوف العدد
module.exports = async (req, res) => {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return res.status(500).send('قاعدة البيانات بعدها ما مربوطة');
  const db = async cmd => (await (await fetch(url, {
    method: 'POST', headers: { authorization: 'Bearer ' + token }, body: JSON.stringify(cmd)
  })).json()).result;
  if (req.method === 'POST') {
    const id = String((req.body && req.body.id) || '');
    if (!/^[a-z0-9-]{8,40}$/.test(id)) return res.status(400).end();
    await db(['ZADD', 'apk', Date.now(), id]); // آخر ظهور لكل جهاز
    return res.status(204).end();
  }
  // العدد يشوفه بس صاحب التطبيق
  if (!process.env.STATS_KEY || req.query.key !== process.env.STATS_KEY) return res.status(404).end();
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  const since = min => db(['ZCOUNT', 'apk', Date.now() - min * 60000, '+inf']);
  res.setHeader('cache-control', 'no-store');
  res.status(200).send('فاتحين التطبيق هسه: ' + await since(3) +
    '\nآخر 24 ساعة: ' + await since(1440) +
    '\nآخر 30 يوم: ' + await since(43200) +
    '\nكل الأجهزة: ' + await db(['ZCARD', 'apk']));
};
