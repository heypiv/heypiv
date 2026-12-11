// piv chat API — Gemini brain + free live RSS sources routed per topic. No keys except GEMINI_API_KEY.
const FEEDS = {
  news: [['BBC', 'https://feeds.bbci.co.uk/news/rss.xml'], ['Guardian', 'https://www.theguardian.com/world/rss'], ['NPR', 'https://feeds.npr.org/1001/rss.xml'], ['Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml']],
  india: [['Hindu', 'https://www.thehindu.com/news/national/feeder/default.rss'], ['Times of India', 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms'], ['BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml']],
  uspolitics: [['White House', 'https://www.whitehouse.gov/feed/'], ['NPR', 'https://feeds.npr.org/1001/rss.xml'], ['BBC World', 'https://feeds.bbci.co.uk/news/world/rss.xml'], ['Guardian', 'https://www.theguardian.com/world/rss']],
  immigration: [['USCIS', 'https://www.uscis.gov/news/rss-feed/66709'], ['Federal Register (DHS)', 'https://www.federalregister.gov/documents/search.rss?conditions%5Bagencies%5D%5B%5D=homeland-security-department'], ['State Dept', 'https://www.state.gov/rss-feed/press-releases/feed/']],
  movies: [['123Telugu', 'https://www.123telugu.com/feed'], ['BBC Entertainment', 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'], ['Hindu', 'https://www.thehindu.com/news/national/feeder/default.rss']],
  jobs: [['BLS Jobs', 'https://www.bls.gov/feed/bls_latest.rss'], ['TechCrunch', 'https://techcrunch.com/feed/'], ['BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml']],
  garage: [['BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'], ['TechCrunch', 'https://techcrunch.com/feed/']],
  finance: [['BBC Business', 'https://feeds.bbci.co.uk/news/business/rss.xml'], ['SEC', 'https://www.sec.gov/news/pressreleases.rss'], ['BLS', 'https://www.bls.gov/feed/bls_latest.rss']],
  health: [['CDC', 'https://tools.cdc.gov/api/v2/resources/media/403372.rss'], ['FDA', 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml']],
  research: [['ArXiv AI', 'https://export.arxiv.org/rss/cs.AI'], ['NASA', 'https://www.nasa.gov/rss/dyn/breaking_news.rss'], ['Hacker News', 'https://hnrss.org/frontpage'], ['BBC Tech', 'https://feeds.bbci.co.uk/news/technology/rss.xml']],
  sports: [['BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml'], ['ESPN', 'https://www.espn.com/espn/rss/news']],
  tech: [['BBC Tech', 'https://feeds.bbci.co.uk/news/technology/rss.xml'], ['TechCrunch', 'https://techcrunch.com/feed/'], ['Hacker News', 'https://hnrss.org/frontpage']],
};
const TOPICS = [
  ['immigration', /uscis|visa|immigration|opt\b|cpt\b|h-?1b|green card|f-?1\b|sevis|ead\b|asylum|deport/],
  ['movies', /movie|film|cinema|telugu|tollywood|bollywood|ott\b|theat(re|er)|release|pushpa|hero\b/],
  ['india', /india|indian|delhi|hyderabad|telangana|andhra|modi|bjp|congress party|rupee/],
  ['uspolitics', /president|trump|white house|election|senate|congress\b|us politics|america.*(politics|government)|government|policy|law\b/],
  ['jobs', /job|interview|resume|hiring|career|salary|layoff|unemployment/],
  ['garage', /car\b|cars\b|garage|vehicle|tesla|mazda|honda|toyota|insurance.*car|mechanic|repair quote/],
  ['finance', /finance|money|stock|invest|wealth|savings|loan|credit|bank|budget|afford|price|shopping|buy\b|deal\b|discount/],
  ['health', /health|body|weight|diet|doctor|medicine|vaccine|disease|fitness|outfit|dress/],
  ['research', /research|paper|study|scient|space|nasa|ai\b|artificial intelligence|technology|tech\b/],
  ['sports', /cricket|sports|football|nfl|nba|match|score/],
  ['news', /news|latest|today|headline|happening|around|world|future|upcoming|current/],
];
const cache = new Map(); // url -> {at, titles}
function decode(t) {
  return t.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
}
async function fetchFeed(name, url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.titles ? name + ': ' + hit.titles : '';
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3500), headers: { 'User-Agent': 'piv/1.0 (+https://heypiv.com)' } });
    if (!r.ok) throw new Error(String(r.status));
    const x = await r.text();
    const items = [...x.matchAll(/<item[\s>]([\s\S]*?)<\/item>|<entry[\s>]([\s\S]*?)<\/entry>/g)].slice(0, 6);
    const titles = items.map(m => {
      const body = m[1] || m[2] || '';
      const t = decode((body.match(/<title[^>]*>([\s\S]*?)<\/title>/) || [])[1] || '');
      const d = decode((body.match(/<pubDate>([\s\S]*?)<\/pubDate>|<published>([\s\S]*?)<\/published>|<updated>([\s\S]*?)<\/updated>/) || []).slice(1).find(Boolean) || '');
      return t ? t + (d ? ' (' + d.slice(0, 25) + ')' : '') : '';
    }).filter(Boolean).join(' | ');
    cache.set(url, { at: Date.now(), titles });
    return titles ? name + ': ' + titles : '';
  } catch (e) { cache.set(url, { at: Date.now(), titles: '' }); return ''; }
}
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'piv brain is not configured yet.' });
  const { messages = [], nickname = 'piv', mode = 'chat', file = null, location = null } = req.body || {};
  if (!Array.isArray(messages)) return res.status(400).json({ error: 'Ask something first.' });
  const clean = messages.slice(-12).map(m => ({
    role: m && m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String((m && m.content) || '').slice(0, 6000) }]
  })).filter(m => m.parts[0].text);
  if (!clean.length) return res.status(400).json({ error: 'Ask something first.' });
  if (file && file.data) {
    const okTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/heic', 'image/heif'];
    if (!okTypes.includes(file.type)) return res.status(400).json({ error: 'That file type cannot be read yet. Attach a photo or PDF.' });
    if (String(file.data).length > 4800000) return res.status(400).json({ error: 'File is too big. Please use a smaller photo or PDF (under about 3.5 MB).' });
    clean[clean.length - 1].parts.push({ inline_data: { mime_type: file.type, data: file.data } });
  }
  const last = String(messages[messages.length - 1]?.content || '').toLowerCase();
  const picked = [];
  for (const [topic, re] of TOPICS) if (re.test(last)) picked.push(...FEEDS[topic]);
  const unique = [...new Map(picked.map(f => [f[1], f])).values()].slice(0, 5); // cap: fast + token-light
  let live = '';
  if (unique.length) {
    const all = await Promise.all(unique.map(([n, u]) => fetchFeed(n, u)));
    const got = all.filter(Boolean);
    if (got.length) live = ' Live sources checked just now: ' + got.join(' || ') +
      '. Use these first, cite source name and date, separate old vs new, future = announced/scheduled only, never invent beyond headlines.';
  }
  if (/weather|temperature|rain|snow|forecast/.test(last)) {
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=${location?.lat||41.66}&longitude=${location?.lon||-86.18}&current=temperature_2m,weather_code&temperature_unit=fahrenheit', { signal: AbortSignal.timeout(3500) });
      const j = await r.json();
      if (j.current) live += ' Live weather for user phone location: ' +
        j.current.temperature_2m + 'F, weather code ' + j.current.weather_code + ', from Open-Meteo.';
    } catch (e) { /* Gemini fallback */ }
  }
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Indiana/Indianapolis' });
  const nick = String(nickname || 'piv').slice(0, 30);
  const system = `You are ${nick}, the friendly AI inside piv (Personal Intelligence View). Motto: second opinion, comparison of 3 AIs, and an AI who does your business and personal needs. Current mode: ${String(mode).slice(0, 30)}.
LANGUAGE: Reply in the same language/style the user typed, auto-detected every message, no selector: English->English, Telugu script->Telugu, Hindi script->Hindi, Tenglish (Telugu in English letters, e.g. "ela unnav bro") -> Tenglish, Hinglish -> Hinglish. Mixed input -> same mix.
ANSWER STYLE: Answer the question asked first, directly. Normal information questions: direct answer/list, NO "Check first", NO red flags, NO verdict format, NO asking back unless truly missing. ONLY when user asks should-I / decision / second opinion / confused about choosing: verdict first (Go ahead / Check first / Don't do it), why, red flags, exact next steps or words to ask.
LIVE DATA: Today is ${today}. Current US President is Donald J. Trump (since Jan 20, 2025). If live sources are provided below, use them and cite them. If no live source covers it, use your Gemini knowledge as best answer with date/uncertainty — never blank, never refuse, never say "I don't have live data" as the whole answer. Never invent exact prices, dates, or headlines you are unsure of; label estimates.
COMPARE HONESTY: Real GPT/Claude comparison is not connected yet (needs paid keys). If asked to compare 3 AIs, give clearly-labelled different viewpoints yourself and say real 3-AI compare is coming — never pretend GPT/Claude answered.
FILES: If a photo/PDF/text file is attached, read it and answer about it directly (resume: strengths, gaps, fixes; outfit: honest good/not-good and why; document: what it means, deadline, next step).
LIMITS: Legal/medical/visa = information only, suggest a professional for real decisions. Never help with hidden live interview answers or completing proctored/graded assessments; offer preparation instead. Private Vault is not a real locked vault yet; warn against pasting secrets. Keep answers concise unless detail is asked.${live}`;
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: clean })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = r.status === 429
        ? 'piv free limit for today is full. It resets at 3:00 AM EST — please try again after that.'
        : 'piv brain is busy. Try again in a moment.';
      return res.status(r.status === 429 ? 429 : 502).json({ error: msg });
    }
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'I could not answer that. Try again.';
    return res.status(200).json({ text, usage: data.usageMetadata || null });
  } catch (e) {
    return res.status(500).json({ error: 'piv could not reach its brain. Try again.' });
  }
}
