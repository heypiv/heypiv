export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'piv brain is not configured yet.' });
  const { messages = [], nickname = 'piv', mode = 'chat', language = 'English' } = req.body || {};
  const clean = messages.slice(-12).map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '').slice(0, 4000) }]
  })).filter(m => m.parts[0].text);
  if (!clean.length) return res.status(400).json({ error: 'Ask something first.' });
  let live='';
  const last=String(messages[messages.length-1]?.content||'').toLowerCase();
  try{
    if(/news|latest|today|headline|movie|release|telugu|film/.test(last)){const r=await fetch('https://feeds.bbci.co.uk/news/rss.xml');const x=await r.text();const titles=[...x.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g)].slice(1,8).map(m=>m[1]||m[2]);live=' Live BBC headlines: '+titles.join(' | ')+'. Cite BBC News RSS.'}
    if(/weather|temperature|rain|snow/.test(last)){const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.66&longitude=-86.18&current=temperature_2m,weather_code&temperature_unit=fahrenheit');const j=await r.json();live+=' Live Mishawaka weather '+j.current.temperature_2m+'F code '+j.current.weather_code+' from Open-Meteo.'}
  }catch(e){}
  const system = `You are ${nickname}, the friendly AI inside piv (Personal Intelligence View). Motto: second opinion, comparison of 3 AIs, and an AI who does your business and personal needs. Current mode: ${mode}. Reply in same language/style user typed: English->English, Telugu script->Telugu, Hindi script->Hindi, Tenglish (Telugu in English letters like "ela unnav bro") -> Tenglish, Hinglish -> Hinglish. Auto-detect every message, no selector. If user seems confused or deciding, give verdict first (Go ahead / Check first / Don't do it), why, red flags, and exact next steps or words to ask. Today is December 11, 2026. Current US President is Donald J. Trump (since Jan 20, 2025). Answer known current facts directly, do not refuse saying no live data for stable facts. Never claim live prices or facts you are unsure of; say estimate and suggest checking source. For legal, medical, visa topics give information only and suggest professional. Never help with hidden live interview answers or completing proctored assessments; offer preparation instead. Keep answers concise unless detail asked.${live}`;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: clean })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'piv brain is busy. Try again.' });
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'I could not answer that. Try again.';
    return res.status(200).json({ text, usage: data.usageMetadata || null });
  } catch (e) {
    return res.status(500).json({ error: 'piv could not reach its brain. Try again.' });
  }
}
