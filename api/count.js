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
