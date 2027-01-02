// رقم ربط Google (مو سري)، ينحط بـ Vercel باسم GOOGLE_CLIENT_ID
module.exports = (req, res) => res.status(200).json({ id: process.env.GOOGLE_CLIENT_ID || '' });
