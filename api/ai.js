// وسيط بين التطبيق و Gemini: المفتاح يبقى بالسيرفر
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  if (process.env.APP_PIN && req.headers['x-pin'] !== process.env.APP_PIN) return res.status(401).end();
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });
  const models = [process.env.GEMINI_MODEL || 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  let r;
  for (const m of models) {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(req.body)
    });
    if (r.status !== 429 && r.status !== 404 && r.status !== 503) break;
  }
  res.status(r.status).json(await r.json());
};
