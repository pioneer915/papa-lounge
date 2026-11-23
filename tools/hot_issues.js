// GNI PAPA 증시 핫이슈 → 텔레그램 (2026-11-20 대표님 요청)
// GitHub Actions가 매일 실행하므로 PC가 꺼져 있어도 전송됩니다.
// 사용: node tools/hot_issues.js [morning|afternoon] [--dry]
//   morning   = 아침(07:30) · 지수 + 해외 8 + 국내 2 + 등락 상위 + 오늘 실적
//   afternoon = 오후(16:00) · 국내 마감 지수 + 국내 2
//   --dry     = 텔레그램으로 보내지 않고 화면에만 출력
// 비밀 값(GitHub 저장소 Settings → Secrets and variables → Actions): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
// 핫이슈 고르는 방법은 app/index.html 의 핫이슈 창과 같습니다(구글 뉴스 한국어 기사 · 같은 사건을 다룬 언론사 수가 많은 순).
'use strict';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const Q = {
  us: '뉴욕증시 OR 월가 OR 美증시 OR 미국증시 OR 나스닥 when:1d',
  us2: '연준 OR 국제유가 OR 美국채 OR 엔비디아 OR 테슬라 when:1d',
  kr: '코스피 OR 코스닥 OR 국내증시 when:1d',
};
const gnews = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=ko&gl=KR&ceid=KR:ko`;

/* ---- 아래 4개 함수는 앱(index.html 핫이슈 창)과 같은 규칙 ---- */
const HOT_GEN = new Set(['급락', '급등', '상승', '하락', '금리', '주가', '시장', '투자자', '지수', '달러', '코스피', '코스닥', '나스닥', '월가', '빅테크', '미국증시', '국내증시', '반도체', '기업', '실적', '발표', '거래', '매수', '매도', '공시', '목표가', '외국인', '개인', '기관', '사상', '최고', '최대', '첫날', '하루', '이번', '올해', '내년', '이어', '다시']);
const HOT_STOP = new Set(['By', 'EBN', '대표', '뉴욕증시', '증시', '마감', '오늘', '속보', '종합', '특징주', '이슈', '단독', '시황', '전망', '분석', '오전', '오후', '장중', '개장', '출발', '국내', '미국', '뉴스', '주식', '투자', '관련', '대한', '위해']);
function hotParse(xml) {
  const out = [], dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = n => { const r = m[1].match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`)); return r ? dec(r[1]) : ''; };
    const src = g('source'); let t = g('title'); if (src && t.endsWith(' - ' + src)) t = t.slice(0, -(src.length + 3)); else t = t.replace(/ - [^-]{1,30}$/, '');
    const ts = Date.parse(g('pubDate')) || 0; if (t) out.push({ t: t.trim(), src: src || '', link: g('link'), ts });
  }
  return out;
}
function hotToks(t) { return new Set(t.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/[^0-9A-Za-z가-힣%.]+/g, ' ').split(' ').map(w => w.replace(/(까지|에도|부터|서도|에서|으로|은|는|이|가|을|를|의|에|로|과|와|도|만)$/, '')).filter(w => w.length >= 2 && !HOT_STOP.has(w))); }
function hotCluster(items, gen) {
  const cl = [];
  for (const it of items) {
    const tk = hotToks(it.t); let best = null, bs = 0;
    for (const c of cl) { let n = 0; for (const w of tk) if (c.tk.has(w)) n++; const j = n / (Math.min(tk.size, c.tk.size) || 1); if (n >= 2 && j >= .34 && j > bs) { best = c; bs = j; } }
    if (best) { best.items.push(it); best.srcs.add(it.src || it.t); for (const w of tk) best.all.set(w, (best.all.get(w) || 0) + 1); }
    else cl.push({ tk, items: [it], srcs: new Set([it.src || it.t]), all: new Map([...tk].map(w => [w, 1])) });
  }
  /* 2단계: 같은 핵심 단어(기사 3건 이상에 나오고 일반 시장 용어가 아닌 단어, 예: 회사 이름)를 가진 묶음은 한 이슈로 합침 */
  const df = new Map(); for (const it of items) for (const w of hotToks(it.t)) df.set(w, (df.get(w) || 0) + 1);
  const key = c => { let b = null, bn = 0; for (const [w, n] of c.all) { const d = df.get(w) || 0; if (d >= 3 && !HOT_GEN.has(w) && !(gen && gen.has(w)) && !/^[0-9.%]+$/.test(w) && n / c.items.length >= .5 && d > bn) { b = w; bn = d; } } return b; };
  const merged = [], byKey = new Map();
  for (const c of cl.sort((a, b) => b.srcs.size - a.srcs.size)) { const k = key(c); if (k && byKey.has(k)) { const m = byKey.get(k); m.items.push(...c.items); for (const s2 of c.srcs) m.srcs.add(s2); } else { const m = { items: [...c.items], srcs: new Set(c.srcs), lead: c.items[0], k }; merged.push(m); if (k) byKey.set(k, m); } }
  /* 대표 제목 = 묶음 안에서 가장 많이 나온 단어를 가장 많이 담은 기사 (홍보성 한 건이 대표가 되지 않게) */
  for (const c of merged) { if (c.items.length < 3) continue; const f = new Map(); for (const it of c.items) for (const w of hotToks(it.t)) f.set(w, (f.get(w) || 0) + 1); let bs = -1; for (const it of c.items) { const tk = [...hotToks(it.t)], sc = tk.reduce((a, w) => a + (f.get(w) || 0), 0) / Math.sqrt(tk.length || 1); if (sc > bs) { bs = sc; c.lead = it; } } }
  return merged.map(c => ({ ...c.lead, n: c.srcs.size, ts: Math.max(...c.items.map(x => x.ts)), more: c.items.length - 1, key: c.k }));
}
function hotPick(items, k, opt = {}) {
  const now = Date.now(), fresh = items.filter(x => !x.ts || now - x.ts < 30 * 3600e3).filter(x => !opt.exclude || !opt.exclude.test(x.t)).filter(x => !opt.include || opt.include.test(x.t));
  return hotCluster(fresh, opt.gen).sort((a, b) => b.n - a.n || b.ts - a.ts).slice(0, k);
}
/* ---- 여기까지 ---- */

async function get(url, opt = {}) {
  for (let a = 0; a < 3; a++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8', ...(opt.headers || {}) }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return opt.json ? await r.json() : await r.text(); }
    catch (e) { if (a === 2) throw e; await new Promise(z => setTimeout(z, 1500 * (a + 1))); }
  }
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pc = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
async function indexLine(list) {
  const out = [];
  for (const [s, nm] of list) {
    try { const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=5d&interval=1d`, { json: true }), c = j.chart.result[0].indicators.quote[0].close.filter(x => x != null); const a = c[c.length - 1], b = c[c.length - 2]; out.push(`${nm} ${a.toLocaleString('en-US', { maximumFractionDigits: 2 })} (${pc((a / b - 1) * 100)})`); }
    catch (e) { out.push(`${nm} —`); }
  }
  return out.join(' · ');
}
async function movers() {
  const row = async id => { try { const j = await get(`https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=${id}&count=25`, { json: true }); return (j.finance.result[0].quotes || []).filter(q => (q.marketCap || 0) >= 2e9).slice(0, 3).map(q => `${q.symbol} ${pc(q.regularMarketChangePercent || 0)}`).join(', '); } catch (e) { return ''; } };
  return { up: await row('day_gainers'), dn: await row('day_losers') };
}
async function earnings() {
  try {
    const d = new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10); /* 미국 동부 날짜 */
    const j = await get(`https://api.nasdaq.com/api/calendar/earnings?date=${d}`, { json: true, headers: { Referer: 'https://www.nasdaq.com/', Origin: 'https://www.nasdaq.com' } });
    const cap = s => +String(s || '0').replace(/[$,]/g, '') || 0;
    return ((j.data && j.data.rows) || []).sort((a, b) => cap(b.marketCap) - cap(a.marketCap)).slice(0, 6).map(r => r.symbol).join(', ');
  } catch (e) { return ''; }
}
function list(title, arr) { return arr.length ? `\n<b>${title}</b>\n` + arr.map((x, i) => `${i + 1}. <a href="${esc(x.link)}">${esc(x.t)}</a> <i>(${esc(x.src)}${x.n > 1 ? ` · 보도 ${x.n}곳` : ''})</i>`).join('\n') : `\n<b>${title}</b>\n자료를 받지 못했습니다`; }

(async () => {
  const args = process.argv.slice(2), dry = args.includes('--dry');
  let mode = args.find(a => a === 'morning' || a === 'afternoon');
  if (!mode) mode = new Date().getUTCHours() >= 12 ? 'morning' : 'afternoon'; /* 22:30 UTC = 07:30 KST · 07:00 UTC = 16:00 KST */
  const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ').replace('-', '/');
  const kr = hotPick(hotParse(await get(gnews(Q.kr)).catch(() => '')), 2);
  let msg;
  if (mode === 'morning') {
    const raw = [...hotParse(await get(gnews(Q.us)).catch(() => '')), ...hotParse(await get(gnews(Q.us2)).catch(() => ''))], seen = new Set();
    const us = hotPick(raw.filter(x => !seen.has(x.t) && seen.add(x.t)), 8, { exclude: /코스피|코스닥|수능/ });
    const [idx, mv, er] = [await indexLine([['^GSPC', 'S&P500'], ['^IXIC', '나스닥'], ['^DJI', '다우'], ['^KS11', '코스피']]), await movers(), await earnings()];
    msg = `🔥 <b>GNI PAPA 증시 핫이슈</b> · ${kst}\n📊 ${esc(idx)}` + list('🌎 해외 8', us) + list('🇰🇷 국내 2', kr)
      + (mv.up ? `\n\n🚀 상승 상위(시총 20억$↑): ${esc(mv.up)}` : '') + (mv.dn ? `\n📉 하락 상위: ${esc(mv.dn)}` : '') + (er ? `\n📅 오늘 실적: ${esc(er)}` : '')
      + '\n\n<i>보도 N곳 = 같은 사건을 다룬 언론사 수 · 참고용</i>';
  } else {
    const idx = await indexLine([['^KS11', '코스피'], ['^KQ11', '코스닥'], ['KRW=X', '원/달러']]);
    msg = `🇰🇷 <b>GNI PAPA 국내 마감</b> · ${kst}\n📊 ${esc(idx)}` + list('국내 핫이슈 2', kr) + '\n\n<i>참고용</i>';
  }
  if (dry) { console.log(msg); return; }
  const tok = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!tok || !chat) { console.error('TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID 비밀 값이 없습니다. (저장소 Settings → Secrets and variables → Actions)'); console.log(msg); process.exit(1); }
  const r = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: msg, parse_mode: 'HTML', disable_web_page_preview: true }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) { console.error('텔레그램 전송 실패:', j.description || r.status); process.exit(1); }
  console.log('전송 완료 (' + mode + ')');
})().catch(e => { console.error(e); process.exit(1); });
