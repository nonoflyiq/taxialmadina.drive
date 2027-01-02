// يعطي التطبيق رمز مؤقت لـ Gemini Live، والمفتاح يبقى بالسيرفر
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      uses: 1,
      expireTime: new Date(Date.now() + 10 * 60000).toISOString(),
      newSessionExpireTime: new Date(Date.now() + 60000).toISOString()
    })
  });
  if (!r.ok) return res.status(r.status).send((await r.text()).slice(0, 300));
  res.status(200).json({ token: (await r.json()).name, model: process.env.LIVE_MODEL || 'gemini-3.8-live' });
};
