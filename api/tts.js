// يحول رد المساعد إلى صوت Gemini
module.exports = async (req, res) => {
  const test = req.method === 'GET'; // فحص من المتصفح: /api/tts
  if (req.method !== 'POST' && !test) return res.status(405).end();
  if (process.env.APP_PIN && (test ? req.query.pin : req.headers['x-pin']) !== process.env.APP_PIN) return res.status(401).end();
  const text = test ? 'هلا، الصوت شغال' : String((req.body && req.body.text) || '').slice(0, 800);
  if (!text) return res.status(400).end();
  const call = (model, styled) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text, ...(styled && { speechMetadata: { style: 'Friendly man speaking Iraqi Arabic with a natural Baghdadi accent' } }) }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: process.env.TTS_VOICE || 'Charon' } } }
      }
    })
  });
  let r;
  for (const m of ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts']) {
    r = await call(m, true);
    if (r.status === 400) r = await call(m, false);
    if (r.ok) break;
  }
  if (!r.ok) return res.status(r.status).send((await r.text()).slice(0, 500));
  const j = await r.json();
  const a = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
  if (!a) return res.status(502).send('no audio: ' + JSON.stringify(j).slice(0, 300));
  if (!test) return res.status(200).json({ data: a.data });
  let wav = Buffer.from(a.data, 'base64');
  if (wav.toString('ascii', 0, 4) !== 'RIFF') { // PCM خام: نضيف ترويسة WAV
    const h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + wav.length, 4); h.write('WAVEfmt ', 8);
    h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
    h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
    h.write('data', 36); h.writeUInt32LE(wav.length, 40);
    wav = Buffer.concat([h, wav]);
  }
  res.setHeader('content-type', 'audio/wav');
  res.status(200).send(wav);
};
