// GNI PAPA TRADING LOUNGE · 자동 점검 (가벼운 버전)
// 사용법: node dev/check.js            (app/index.html + coin/index.html 점검)
//        node dev/check.js -v         (통과 항목도 모두 표시)
// 외부 네트워크는 모두 차단하고 예시 데이터로만 점검합니다 → 매번 같은 결과.
// 통과하면 한 줄, 실패하면 실패 항목만 자세히 출력. 실패가 있으면 종료 코드 1.
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const APP = process.env.GNI_APP || path.resolve(__dirname, '../app/index.html');
const VERBOSE = process.argv.includes('-v');

// 점검용 사본: 내부 함수(analyze 등)를 꺼내 쓰는 고리만 추가 (원본은 건드리지 않음)
function makeTestCopy() {
  let s = fs.readFileSync(APP, 'utf8');
  const hooks = [
    ['const cache={};', 'const cache={};window.__t={ptFlags:(b,k)=>[...ptFlags(patAnalyze(withInd(b),k)).keys()],patAnalyze:(b,k)=>patAnalyze(withInd(b),k),patSummary:R=>patSummary(R),parseAR:h=>parseAR(h),arTarget:r=>arTarget(r),analyze:b=>analyze(b),bars:()=>cache[cur.sym].bars,resolve:q=>resolve(q),cur:()=>cur&&cur.sym,aggMin:(r,k)=>aggMin(r,k),fcBT:(I,N,F)=>fcBacktest(I,N,F),findDiv:(I,o,sb)=>findDiv(I,o,sb),bandTrade:(c,d,b,f)=>bandTrade(c,d,b,f),loadExt:i=>loadExt(i),setExt:(e,s)=>setExt(e,s),sesBars:()=>{const I=tfInd();return{n:I.b.length,pre:I.b.filter(b=>b.ses==="pre").length,post:I.b.filter(b=>b.ses==="post").length}},geoRange:()=>geo&&[geo.lo,geo.hi],showExt:e=>showExt(e),parseExt:(j,n)=>parseExt(j,n),bandBT:(D,N,S,ppy)=>bandBT(D,N,S,ppy),geoDv:()=>geo&&geo.dv,gauss:(x,p,n)=>gaussFilt(x,p,n),gcGeo:()=>geo&&geo.gc?{n:geo.gc.mid.length,ok:geo.gc.mid.every((m,i)=>geo.gc.up[i]>=m&&geo.gc.dn[i]<=m),last:geo.gc.mid.at(-1)}:null,gcTrade:(b,c,f)=>{const I={b,c};return gcTrade(I,f,null,252)},order:()=>AREAS.flatMap(a=>layout[a]).join(","),board:()=>[...document.querySelectorAll("#board .bcol")].map(c=>[c.children.length,c.getBoundingClientRect().height]),view:()=>geo&&{pan:geo.pan,last:geo.I.b[geo.I.b.length-1].d,len0:geo.len0,fc:!!geo.fc,meas:meas.length},run:(bars,mode,up)=>{const F=frames(bars);return runStrategy(F,undefined,false,{mode,upSell:up})},ensureMin:f=>ensureMinute(f),setLive:v=>{cache[cur.sym].live=v},tfNow:()=>tf,clearMin:()=>{for(const k in minCache)delete minCache[k]},tfI:()=>{const I=tfInd();return{n:I.b.length,first:I.b[0].d,last:I.b[I.b.length-1].d,intraday:!!I.intraday}},sigs:()=>geo&&geo.sigs.length,fc:()=>geo&&{F:geo.F,N:geo.N,Nv:geo.Nv,len:geo.fc?geo.fc.mid.length:0,ok:geo.fc?geo.fc.mid.every(v=>isFinite(v)&&v>0)&&geo.fc.up.every((u,k)=>u>geo.fc.mid[k]&&geo.fc.dn[k]<geo.fc.mid[k]):false,ratio:geo.fc?geo.fc.mid[geo.fc.mid.length-1]/geo.fc.start:0}};'],
    ['const T=bt.today,rec=Math.round(bt.pos*100)', 'const T=bt.today,rec=window.__forceRec??Math.round(bt.pos*100)'],
  ];
  for (const [a, b] of hooks) {
    if (!s.includes(a)) throw new Error('점검 고리를 걸 위치를 못 찾음 (코드가 바뀜): ' + a);
    s = s.replace(a, b);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gni-check-'));
  const f = path.join(dir, 'index.html');
  fs.writeFileSync(f, s);
  return f;
}

// 코인 앱 점검용 사본: analyze와 현재 데이터를 꺼내 쓰는 고리
function makeCoinCopy() {
  let s = fs.readFileSync(path.resolve(__dirname, '../coin/index.html'), 'utf8');
  const a = 'const coinCache={};';
  if (!s.includes(a)) throw new Error('코인 점검 고리를 걸 위치를 못 찾음: ' + a);
  s = s.replace(a, a + 'window.__c={analyze:(r,f,o)=>analyze(r,f,o),data:()=>coinCache[cur+\'|\'+exSel],liqModel:(a,b,c)=>liqModel(a,b,c),liqNear:q=>liqNear(q)};');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gni-coin-'));
  const f = path.join(dir, 'index.html'); fs.writeFileSync(f, s); return f;
}

const results = [];
async function check(name, fn) {
  try { const r = await fn(); if (r === true || r === undefined) results.push([name, true]); else results.push([name, false, String(r)]); }
  catch (e) { results.push([name, false, e.message.split('\n')[0]]); if (process.env.GNI_DEBUG) console.error(name, e.message); }
}
const eq = (got, want) => got === want ? true : `기대 "${want}" / 실제 "${got}"`;

(async () => {
  const file = makeTestCopy();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await page.goto('file://' + file);
  await page.waitForFunction(() => document.querySelector('#verdict')?.textContent.trim().length > 0, null, { timeout: 20000 });
  await page.waitForTimeout(800);

  // 1. 화면 오류
  await check('화면 로드 · 스크립트 오류 없음', () => errs.length ? errs.join(' | ') : true);

  // 2. 전략 신호
  await check('전략 신호 · 판정 문구와 체크리스트(4그룹 13줄 · 매수 첫 줄 500일선)', async () => {
    const v = await page.$eval('#verdict', e => e.textContent.trim());
    const n = await page.$$eval('#checks .ckrow', a => a.length), g = await page.$$eval('#checks .ckgrp', a => a.length), c = await page.$$eval('#checks .ckchip', a => a.length);
    const first = await page.$eval('#checks .ckgrp.buy .ckrow .ckt', e => e.textContent);
    return v && n === 13 && g === 4 && c === 4 && first.startsWith('500일선 터치·이탈') ? true : `문구 "${v}" · 체크리스트 ${n}줄 · 그룹 ${g}개 · 요약 ${c}개 · 매수 첫 줄 "${first}"`;
  });

  // 3. 차트 (월·주·일 모두 그려지는지)
  await check('차트 · 월봉/주봉/일봉 그리기', async () => {
    for (const tf of ['M', 'W', 'D']) {
      await page.click(`#tfTabs [data-tf="${tf}"]`); await page.waitForTimeout(150);
      const ink = await page.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < x.length; i += 400) if (x[i]) k++; return k; });
      if (ink < 50) return `${tf} 차트가 비어 있음`;
    }
    return errs.length ? errs.join(' | ') : true;
  });

  // 4. 백테스트
  await check('전략 백테스트 · 결과 표시', async () => {
    const t = await page.$eval('#btStats', e => e.textContent.trim());
    return t.length > 10 ? true : `결과가 비어 있음 "${t}"`;
  });

  // 5. 추세전환 터치·이탈 통계
  await check('추세전환 터치·이탈 통계 · 표와 요약', async () => {
    const rows = await page.$$eval('#tcTable tbody tr', a => a.length);
    const sum = await page.$eval('#tcSum', e => e.textContent);
    const cu = await page.$eval('#tcTable span.u', e => getComputedStyle(e).color).catch(() => 'none'), cd = await page.$eval('#tcTable span.d', e => getComputedStyle(e).color).catch(() => 'none');
    if (cu !== 'rgb(57, 255, 136)' || cd !== 'rgb(255, 51, 85)') return `숫자 색: 상방 ${cu} · 하방 ${cd}`;
    return rows >= 1 && /상방 \d+회 · 하방 \d+회/.test(sum) ? true : `행 ${rows}개 · 요약 "${sum}"`;
  });

  // 5-2. 터치·이탈 통계: 발생이 없는 해도 빠지지 않고 연속으로 표시
  await check('추세전환 터치·이탈 통계 · 연도 빠짐 없음', async () => {
    const ys = await page.$$eval('#tcTable tbody tr td:first-child', a => a.map(e => +e.textContent));
    for (let i = 1; i < ys.length; i++) if (ys[i] !== ys[i - 1] - 1) return '연도 빠짐: ' + ys.join(',');
    const tf = await page.evaluate(() => [...document.querySelectorAll('#tfTabs [data-tf]')].length);
    return ys.length >= 10 ? true : `연도 ${ys.length}개 (${ys.join(',')})`;
  });

  // 5-3. 패널 설명: 번호 목록(.pnote)으로 정리 · 핵심 단어 네온 그린
  await check('패널 설명 · 번호 목록 정리', () => page.evaluate(() => {
    const ids = ['tcNote', 'btNote'];
    for (const id of ids) { const ol = document.querySelector('#' + id + ' ol.pnote'); if (!ol) return id + ' 번호 목록 없음'; }
    if (document.querySelectorAll('#tcNote li').length !== 2) return '터치 통계 설명이 2줄이 아님';
    if (document.querySelectorAll('#btNote li').length !== 2) return '백테스트 설명이 2줄이 아님';
    if (document.querySelector('#spSig,#spTable')) return '신호 성과 분석이 남아 있음 (패턴분석으로 옮김)';
    const n = document.querySelectorAll('ol.pnote').length; if (n < 4) return `번호 목록 ${n}개 (5개 이상이어야 함)`;
    if (document.body.textContent.includes('QLD 종합전략 기준을')) return '전략 신호 설명이 남아 있음';
    if (document.body.textContent.includes('두 지점의 차이·% 표시')) return '차트 설명이 남아 있음';
    const b = document.querySelector('ol.pnote b'); return getComputedStyle(b).color === 'rgb(57, 255, 136)' ? true : '핵심 단어 색 ' + getComputedStyle(b).color;
  }));

  // 6. 주요 신호 문구 (하한 이탈: 목표 미달 / 목표 채움)
  await check('신호 문구 · 추세전환 하한 이탈 (목표 미달·채움)', () => page.evaluate(() => {
    const base = __t.bars(), bars = base.map(x => ({ ...x })), n = bars.length;
    for (let k = 0; k < 40; k++) { const i = n - 40 + k, f = (1 - .3 * k / 40) * (1 + .02 * Math.sin(k / 2.5)); for (const key of ['o', 'h', 'l', 'c']) bars[i][key] *= f; }
    window.__forceRec = undefined; const A = __t.analyze(bars);
    if (!A.ok || !A.bt.today.trLow) return '하한 이탈 상황을 만들지 못함';
    if (A.rec < A.bt.today.trT && !/반등 확인 후 매수|매수 완료|강력매수/.test(A.verdict)) return '목표 미달 문구 이상: ' + A.verdict;
    window.__forceRec = 100; const B = __t.analyze(bars); window.__forceRec = undefined;
    return /이미 목표 \d+% 보유 → 추가 매수 없음 · 보유 유지/.test(B.verdict) ? true : '목표 채움 문구 이상: ' + B.verdict;
  }));

  // 6-2. 500일선 터치·이탈 줄 (체크리스트 매수 첫 줄)
  await check('신호 문구 · 500일선 터치·이탈 표시', () => page.evaluate(() => {
    const base = __t.bars(), n = base.length;
    const row = (bars) => __t.analyze(bars).checks.find(c => c.t.startsWith('500일선'));
    const ma = (bars) => { let s = 0; for (let i = n - 500; i < n; i++) s += bars[i].c; return s / 500; };
    const shape = (closeK, lowK) => { const b = base.map(x => ({ ...x })); for (let it = 0; it < 3; it++) { const v = ma(b); b[n - 1].c = v * closeK; b[n - 1].l = Math.min(b[n - 1].c, v * lowK); b[n - 1].h = Math.max(b[n - 1].h, b[n - 1].c); b[n - 1].o = b[n - 1].c; } return b; };
    const far = row(shape(1.3, 1.25)), touch = row(shape(1.02, 1.005)), brk = row(shape(.93, .92));
    if (!far || !touch || !brk) return '500일선 줄이 없음';
    if (far.m !== 'off' || !/500일선 위/.test(far.v)) return '멀리 위인데: ' + far.m + ' ' + far.v;
    if (touch.m === 'off' || !/^터치/.test(touch.v)) return '터치인데: ' + touch.m + ' ' + touch.v;
    if (brk.m === 'off' || !/^이탈 -7\.\d% · 2차/.test(brk.v)) return '이탈인데: ' + brk.m + ' ' + brk.v;
    return true;
  }));

  // 6-3. 진입 필터 용어: '차단' 대신 '진입 금지'
  await check('체크리스트 · 진입 필터 용어(진입 금지)', () => page.evaluate(() => {
    const t = document.querySelector('#checks').textContent; if (t.includes('차단')) return "'차단' 문구가 남아 있음";
    const b = [...document.querySelectorAll('#checks .ckrow.block .ckm')].map(e => e.textContent);
    return b.every(x => x === '진입 금지') ? true : '배지: ' + b.join(',');
  }));

  // 6-4. 종목 검색: 한글 이름·한/영 자판 실수 → 영문 티커, 없는 종목은 안내
  await check('종목 검색 · 한글→영문 티커 변환', () => page.evaluate(() => {
    const cases = [['빙', 'QLD'], ['므쿠', 'AMZN'], ['ㅜㅍㅇㅁ', 'NVDA'], ['ㅅ님', 'TSLA'], ['엔비디아', 'NVDA'], ['테슬라', 'TSLA'], ['아마존', 'AMZN'], ['qld', 'QLD'], ['삼성전자', '005930'], ['005930', '005930']];
    for (const [q, want] of cases) { const r = __t.resolve(q); if (!r || r.sym !== want) return `${q} → ${r && r.sym} (기대 ${want})`; }
    const n = __t.resolve('가나다라마바'); return n.none || !n.known ? true : '없는 한글 이름이 종목으로 처리됨';
  }));
  await check('종목 검색 · 없는 종목 안내 · 변환 안내', async () => {
    const before = await page.evaluate(() => __t.cur());
    await page.fill('#q', '없는종목입니다'); await page.click('#btnQuery'); await page.waitForTimeout(300);
    const m1 = await page.$eval('#qMsg', e => [e.hidden, e.textContent, getComputedStyle(e).color]);
    if (m1[0] || !m1[1].includes('종목이 없어 검색이 안 됨') || m1[2] !== 'rgb(255, 51, 85)') return '없는 종목 안내 이상: ' + m1.join(' / ');
    if (await page.evaluate(() => __t.cur()) !== before) return '없는 종목인데 화면 종목이 바뀜';
    await page.fill('#q', 'ZZZZQ'); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled);
    const m2 = await page.$eval('#qMsg', e => e.textContent); if (!m2.includes('종목이 없어 검색이 안 됨')) return '없는 영문 티커 안내 이상: ' + m2;
    if (await page.evaluate(() => __t.cur()) !== before) return '없는 영문 티커인데 화면 종목이 바뀜';
    await page.fill('#q', '빙'); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled);
    const m3 = await page.$eval('#qMsg', e => [e.hidden, e.textContent]); const now = await page.evaluate(() => __t.cur());
    return now === 'QLD' && !m3[0] && m3[1].includes('QLD') ? true : `빙 조회: 종목 ${now} · 안내 "${m3[1]}"`;
  });

  // 6-5. 국내 종목 이름 검색 (네이버 자동완성 응답을 가짜로 넣어 점검)
  await check('종목 검색 · 국내 종목 이름(네이버 검색)', async () => {
    const DB = { '한미반도체': [['042700', '한미반도체']], '빙': [['005180', '빙그레']], '에코': [['086520', '에코프로'], ['247540', '에코프로비엠']] };
    await page.route('https://ac.stock.naver.com/**', r => { const q = new URL(r.request().url()).searchParams.get('q');
      const items = q === '포스코홀딩스' ? [[[['POSCO홀딩스'], ['005490']]]] : (DB[q] || []).map(([code, name]) => ({ code, name, nationCode: 'KOR', typeCode: 'KOSPI' }));
      r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ query: q, items }) }); });
    const go = async q => { await page.fill('#q', q); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled); await page.waitForTimeout(100);
      return page.evaluate(() => [__t.cur(), document.querySelector('#qMsg').hidden ? '' : document.querySelector('#qMsg').textContent]); };
    let r = await go('한미반도체'); if (r[0] !== '042700') return '한미반도체 → ' + r.join(' / ');
    r = await go('빙'); if (r[0] !== 'QLD') return '빙(QLD 자판 실수)이 빙그레로 감: ' + r.join(' / ');
    r = await go('에코'); if (r[0] !== '086520' || !r[1].includes('에코프로')) return '에코(일부 이름) → ' + r.join(' / ');
    r = await go('포스코홀딩스'); if (r[0] !== '005490') return '예전 응답 형식 → ' + r.join(' / ');
    r = await go('없는회사이름'); if (!r[1].includes('종목이 없어 검색이 안 됨')) return '검색 결과 없음 안내 → ' + r.join(' / ');
    await page.unroute('https://ac.stock.naver.com/**');
    const k = await page.evaluate(() => __t.resolve('한미반도체')); return k && k.sym === '042700' && k.known ? true : '한 번 찾은 이름이 저장 안 됨';
  });

  // 6-6. 차트 마우스 정보창과 라벨이 겹치지 않음
  await check('차트 · 마우스 정보창이 라벨을 가리지 않음 · 라벨 항상 보임', async () => {
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(200);
    const c = await page.$('#cvMain'); await c.scrollIntoViewIfNeeded(); const bb = await c.boundingBox();
    for (const fx of [.2, .4, .6, .75, .9]) for (const fy of [.2, .4, .6, .8]) {
      await page.mouse.move(bb.x + bb.width * fx, bb.y + bb.height * fy); await page.waitForTimeout(30);
      const bad = await page.evaluate(() => { const t = document.querySelector('#tip'); if (t.hidden) return null; const a = t.getBoundingClientRect();
        return [...document.querySelectorAll('.clabel')].filter(l => getComputedStyle(l).visibility !== 'hidden' && !l.hidden).map(l => [l, l.getBoundingClientRect()])
          .filter(([, q]) => !(q.right < a.left || q.left > a.right || q.bottom < a.top || q.top > a.bottom)).map(([l]) => l.textContent.slice(0, 20)); });
      if (bad && bad.length) return `겹침: ${bad.join(', ')} (위치 ${fx},${fy})`;
      const hid = await page.$$eval('.clabel', a => a.filter(l => getComputedStyle(l).visibility === 'hidden' || getComputedStyle(l).display === 'none').map(l => l.textContent.slice(0, 12)));
      if (hid.length) return `라벨이 숨겨짐: ${hid.join(', ')} (위치 ${fx},${fy})`;
    }
    return true;
  });

  // 6-7. 차트를 끌거나 두 번 눌러도 선택 표시(엷은 파란 상자)가 생기지 않음
  await check('차트 · 끌기·두 번 클릭 시 선택 표시 없음', async () => {
    const st = await page.evaluate(() => ['#cvMain', '#cvSub'].map(q => getComputedStyle(document.querySelector(q)).userSelect));
    if (st.some(v => v !== 'none')) return '캔버스 선택 가능: ' + st.join(',');
    for (const id of ['#cvSub', '#cvMain']) {
      const el = await page.$(id); await el.scrollIntoViewIfNeeded(); await page.mouse.click(5, 5); const bb = await el.boundingBox();
      await page.mouse.move(bb.x + bb.width * .3, bb.y + bb.height * .5); await page.mouse.down(); await page.mouse.move(bb.x + bb.width * .7, bb.y - 80, { steps: 5 }); await page.mouse.up();
      await page.mouse.dblclick(bb.x + bb.width * .5, bb.y + bb.height * .5);
      const sel = await page.evaluate(() => { const s = getSelection(); return s && !s.isCollapsed ? s.toString().slice(0, 20) : ''; });
      if (sel) return `${id}에서 선택됨: "${sel}"`;
    }
    await page.keyboard.press('Escape'); return true;
  });

  // 6-8. 분봉: '분봉' 누르면 30~240분 선택 메뉴 · 같은 날 안에서 묶기 · 차트 그리기
  await check('분봉 · 선택 메뉴와 차트', async () => {
    const agg = await page.evaluate(() => { const r = []; for (const d of ['2026-01-05', '2026-01-06']) for (let j = 0; j < 7; j++) r.push({ d: `${d} ${String(9 + j).padStart(2, '0')}:30`, o: j + 1, h: j + 1.5, l: j + .5, c: j + 1.2, v: 10 });
      const a = __t.aggMin(r, 4); return a.map(b => [b.d, b.o, b.h, b.l, b.c, b.v].join('|')); });
    const want = ['2026-01-05 09:30|1|4.5|0.5|4.2|40', '2026-01-05 13:30|5|7.5|4.5|7.2|30', '2026-01-06 09:30|1|4.5|0.5|4.2|40', '2026-01-06 13:30|5|7.5|4.5|7.2|30'];
    if (agg.join(',') !== want.join(',')) return '240분 묶기 이상: ' + agg.join(' / ');
    await page.click('#tfMin'); const opts = await page.$$eval('#minMenu button', a => a.map(b => b.textContent));
    if (opts.join(',') !== '30분,60분,90분,120분,150분,180분,240분') return '메뉴: ' + opts.join(',');
    for (const n of [30, 120, 240]) {
      if (await page.$eval('#minMenu', e => e.hidden)) await page.click('#tfMin');
      await page.click(`#minMenu [data-min="${n}"]`); await page.waitForFunction(() => !document.querySelector('#tfMin').disabled); await page.waitForTimeout(150);
      const lb = await page.$eval('#tfMin', e => e.textContent); if (lb !== `${n}분봉 ▾`) return '버튼 글자: ' + lb;
      const I = await page.evaluate(() => __t.tfI()); if (!I.intraday || I.n < 20 || !/ \d\d:\d\d$/.test(I.last)) return `${n}분 데이터 이상: ` + JSON.stringify(I);
      const ink = await page.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < x.length; i += 400) if (x[i]) k++; return k; });
      if (ink < 50) return `${n}분봉 차트가 비어 있음`;
    }
    if (!(await page.$eval('#minMenu', e => e.hidden))) return '고른 뒤 메뉴가 안 닫힘';
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(100);
    return (await page.$eval('#tfMin', e => e.textContent)) === '분봉 ▾' ? true : '주봉으로 돌아와도 분봉 표시가 남음';
  });
  // 6-8b. 분봉 자동 갱신이 실패해도 이전 분봉 유지 (일봉으로 튕기지 않음) · 처음부터 못 받으면 일봉으로
  await check('분봉 · 갱신 실패 시 이전 분봉 유지', async () => {
    if (await page.$eval('#minMenu', e => e.hidden)) await page.click('#tfMin');
    await page.click('#minMenu [data-min="60"]'); await page.waitForFunction(() => !document.querySelector('#tfMin').disabled);
    const r = await page.evaluate(async () => { __t.setLive(true); const a = await __t.ensureMin(true), t1 = __t.tfNow();
      __t.clearMin(); const b = await __t.ensureMin(true), t2 = __t.tfNow(); __t.setLive(false); return { a, t1, b, t2 }; });
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(100);
    const btn = await page.$eval('#tfMin', e => e.disabled);
    return r.a && r.t1 === 'N' && !r.b && r.t2 === 'D' && !btn ? true : `갱신 실패 처리 이상: ${JSON.stringify(r)} · 버튼 잠김 ${btn}`;
  });

  // 6-9. 보조 차트(MACD·RSI·CCI·추세전환)에 매수·매도 깜빡임 표시
  await check('깜빡임 · 보조 차트 표시 · 버튼 하나로 전체 끄기/켜기', async () => {
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(150);
    const n = await page.evaluate(() => __t.sigs()); if (!n) return '예시 데이터에 매수·매도 표시가 없어 확인 불가';
    for (const sb of ['MACD', 'RSI', 'CCI', 'TREND']) {
      const r = await page.$$eval(`.subbox[data-s="${sb}"] .smarks .smk`, a => [a.length, a.filter(e => e.classList.contains('buy')).length, a.filter(e => e.classList.contains('sell')).length, a[0] ? getComputedStyle(a[0]).animationName : '', a[0] ? getComputedStyle(a[0]).animationDuration : '']);
      if (r[0] !== n || r[3] !== 'gniBlink' || r[4] !== '2.2s') return `${sb}: 표시 ${r[0]}개(차트 ${n}개) · 애니메이션 ${r[3]} ${r[4]}`;
    }
    await page.click('#btnSubMk'); await page.waitForTimeout(80);
    const off = [await page.$$eval('.smarks .smk', a => a.length), await page.$eval('#btnSubMk', e => e.textContent)];
    if (off[0] !== 0 || !off[1].includes('꺼짐')) return `끄기 버튼: 표시 ${off[0]}개 · "${off[1]}"`;
    const still = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => getComputedStyle(e).animationName !== 'none' && e.getClientRects().length).map(e => e.id || e.className));
    if (still.length) return '깜빡임 꺼짐인데 아직 깜빡이는 곳: ' + still.slice(0, 4).join(', ');
    if (await page.$$eval('#ov animate', a => a.length)) return '깜빡임 꺼짐인데 라벨 지점 고리가 계속 깜빡임';
    const vb = await page.$eval('.verdict > *', e => getComputedStyle(e).animationName); if (vb !== 'none') return '판정 상자가 계속 깜빡임';
    await page.reload(); await page.waitForFunction(() => document.querySelector('#verdict')?.textContent.trim().length > 0); await page.waitForTimeout(300);
    const rl = await page.evaluate(() => [document.querySelector('#btnSubMk').textContent, document.documentElement.classList.contains('noblink'), document.querySelectorAll('.smarks .smk').length, getComputedStyle(document.querySelector('.verdict > *')).animationName]);
    if (rl[0] !== '깜빡임 꺼짐' || !rl[1] || rl[2] || rl[3] !== 'none') return '다시 켠 뒤 꺼짐 유지 안 됨: ' + JSON.stringify(rl);
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(150);
    if (await page.$$eval('.smarks .smk', a => a.length)) return '꺼둔 뒤 다시 나타남';
    await page.click('#btnSubMk'); await page.waitForTimeout(80); if ((await page.$$eval('.subbox[data-s="RSI"] .smarks .smk', a => a.length)) !== n) return '다시 켜도 안 나타남';
    // 보조지표 탭: 누르면 숨기기, 다시 누르면 보이기 (4개 함께 보기)
    const vis = () => page.$$eval('.subbox', a => a.map(e => e.dataset.s + (e.hidden ? '-' : '+')).join(','));
    if (await vis() !== 'MACD+,RSI+,CCI+,TREND+') return '처음에 4개가 다 안 보임: ' + await vis();
    await page.click('#subTabs [data-sub="RSI"]'); await page.waitForTimeout(60); if (await vis() !== 'MACD+,RSI-,CCI+,TREND+' || await page.$eval('#subTabs [data-sub="RSI"]', e => e.getAttribute('aria-pressed')) !== 'false') return '눌러도 안 숨겨짐';
    await page.click('#subTabs [data-sub="RSI"]'); await page.waitForTimeout(60); return await vis() === 'MACD+,RSI+,CCI+,TREND+' ? true : '다시 눌러도 안 보임';
  });

  // 6-10. 향후 예상 경로 (곡선추세 연장 + 완만화, 보이는 기간의 20%, 범례로 켜고 끄기)
  await check('차트 · 향후 예상 경로 점선', async () => {
    for (const t of ['D', 'W', 'M']) {
      await page.click(`#tfTabs [data-tf="${t}"]`); await page.waitForTimeout(120);
      const f = await page.evaluate(() => __t.fc());
      if (f.len !== Math.max(3, Math.round(f.Nv * .2)) || f.N !== f.Nv + f.F || !f.ok) return `${t}: ${JSON.stringify(f)}`;
      if (f.ratio < .3 || f.ratio > 3) return `${t}: 예상 끝값이 비현실적 (시작 대비 ${f.ratio.toFixed(2)}배)`;
    }
    await page.click('#chartLegend [data-lg="fc"]'); await page.waitForTimeout(120);
    const off = await page.evaluate(() => __t.fc()); await page.click('#chartLegend [data-lg="fc"]'); await page.waitForTimeout(120);
    const on = await page.evaluate(() => __t.fc());
    return off.len === 0 && off.N === off.Nv && on.len > 0 ? true : `범례 켜기/끄기 이상: 끔 ${JSON.stringify(off)} · 켬 ${JSON.stringify(on)}`;
  });

  // 6-11. 예상 경로 백테스트: 계산 정확성(꾸준히 오르는 가짜 주가) · 표 3줄 · 설명
  await check('예상 경로 백테스트', async () => {
    const r = await page.evaluate(() => { const b = []; for (let i = 0; i < 400; i++) { const c = 100 * Math.exp(i * .002) * (1 + .01 * Math.sin(i * 1.7)); b.push({ d: '2020-01-01', c }); }
      const I = { b, c: b.map(x => x.c) }; const up = __t.fcBT(I, 120, 24);
      const b2 = b.slice(0, 100); const short = __t.fcBT({ b: b2, c: b2.map(x => x.c) }, 120, 24); return { up, short }; });
    if (!r.up.ok || r.up.dir < 95 || r.up.err > 3 || r.up.inb < 90 || r.up.cnt < 40) return '꾸준히 오르는 주가인데 결과 이상: ' + JSON.stringify(r.up);
    if (r.short.ok) return '이력이 부족한데 결과가 나옴';
    const rows = await page.$$eval('#fbTable tbody tr', a => a.map(e => e.textContent));
    if (rows.length !== 3) return `표 ${rows.length}줄`;
    if (!/방향 적중/.test(await page.$eval('#fbSum', e => e.textContent)) && rows.every(x => !x.includes('이력 부족'))) return '요약 없음';
    const bl = await page.evaluate(() => [...document.querySelectorAll('#fbTable tbody tr')].filter(tr => tr.children.length > 3).map(tr => { const e = tr.lastElementChild.firstElementChild, v = parseFloat(e.textContent), cs = getComputedStyle(e);
      return [v, cs.animationName, cs.color]; }));
    for (const [v, an, col] of bl) { if (v >= 50 && (an !== 'gniBlink' || col !== 'rgb(57, 255, 136)')) return `신뢰율 ${v}%인데 초록 깜빡임 아님`; if (v < 50 && an === 'gniBlink') return `신뢰율 ${v}%인데 깜빡임`; }
    const one = await page.evaluate(() => { const b = []; for (let i = 0; i < 400; i++) { const c = 100 * Math.exp(i * .002) * (1 + .01 * Math.sin(i * 1.7)); b.push({ d: '2020-01-01', c }); } return __t.fcBT({ b, c: b.map(x => x.c) }, 120, 24).beat; });
    if (!(one >= 50)) return '꾸준히 오르는 주가인데 신뢰율 ' + one;
    return (await page.$$eval('#fbNote li', a => a.length)) === 3 ? true : '설명 줄 수 이상';
  });

  // 6-12. 확대·축소(+/−) · 화면 캡처 · 범례 묶음 · 용어
  await check('차트 · 확대·축소 버튼', async () => {
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(100);
    const nv = () => page.evaluate(() => __t.fc().Nv), lbl = () => page.$eval('#zoomLbl', e => e.textContent);
    const n0 = await nv(); await page.click('#zoomTabs [data-z="in"]'); await page.waitForTimeout(80); const n1 = await nv(), l1 = await lbl();
    await page.click('#zoomTabs [data-z="out"]'); await page.click('#zoomTabs [data-z="out"]'); await page.waitForTimeout(80); const n2 = await nv(), l2 = await lbl();
    await page.click('#zoomLbl'); await page.waitForTimeout(80); const n3 = await nv(), l3 = await lbl();
    return n1 < n0 && parseInt(l1) > 100 && n2 > n0 && parseInt(l2) < 100 && n3 === n0 && l3 === '100%' ? true : `봉 수 ${n0}→확대 ${n1}(${l1})→축소 ${n2}(${l2})→기본 ${n3}(${l3})`;
  });
  await check('차트 · 화면 캡처(JPEG 저장)', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#btnCap')]);
    const f = await dl.path(); const b = fs.readFileSync(f); const name = dl.suggestedFilename();
    const jpg = b.slice(0, 3).toString('hex') === 'ffd8ff';
    return jpg && b.length > 20000 && /^GNI_[A-Z0-9-]+_W_\d{8}-\d{4}\.jpg$/.test(name) ? true : `파일 ${name} · ${b.length}바이트 · JPEG ${jpg}`;
  });
  await check('범례 · 묶음 정리 · 예상 경로 백테스트 용어', () => page.evaluate(() => {
    const g = [...document.querySelectorAll('#chartLegend .lgg > em')].map(e => e.textContent).join(',');
    if (g !== '봉,신호,가격,선,추세,예상·환율') return '묶음: ' + g;
    if (document.querySelector('#chartLegend [data-lg="ma20"],#chartLegend [data-lg="trt"]')) return 'MA20·매매용 상·하한 범례가 남아 있음';
    if (!document.querySelector('#chartLegend [data-lg="psar"]')) return 'PSAR 범례 없음';
    if (document.querySelectorAll('#chartLegend span[data-lg]').length !== 19) return '범례 항목 수 ' + document.querySelectorAll('#chartLegend span[data-lg]').length;
    const th = document.querySelector('#fbTable thead').textContent; if (!th.includes('예상선 신뢰율') || /현재가 유지보다|제자리 예상보다/.test(document.body.textContent)) return '용어 이상';
    return true;
  }));

  // 6-13. 매매 타점: 추세전환 하방 터치/이탈 매수 · 상방 터치/이탈 단계 매도 · MACD 두 방식
  await check('매매 타점 · 추세전환 상·하방 터치/이탈', () => page.evaluate(() => {
    const base = __t.bars(), n = base.length;
    // 마지막 날 종가를 원하는 위치(하한·상한의 몇 배)로 맞춤: 띠는 그날 종가도 넣어 계산하므로 몇 번 반복해 맞춤
    const shape = (side, k) => { const b = base.map(x => ({ ...x })); for (let it = 0; it < 6; it++) { const T = __t.run(b, 'conf', true).today, band = T.bW; if (!band) return null;
        const v = (side === 'lo' ? band.lo : band.up) * k; b[n - 1].c = v; b[n - 1].o = b[n - 2].c; b[n - 1].h = Math.max(v, b[n - 1].o); b[n - 1].l = Math.min(v, b[n - 1].o); } return b; };
    const t1 = __t.run(shape('lo', 1.005), 'conf', true).today; if (!t1.lowTW || t1.lowW || !(t1.trT >= 30)) return '하방 터치 인식 실패: ' + JSON.stringify({ lowTW: t1.lowTW, lowW: t1.lowW, trT: t1.trT });
    const t2 = __t.run(shape('lo', .97), 'conf', true).today; if (!t2.lowW || !(t2.trT >= 60)) return '하방 이탈 목표 이상: ' + JSON.stringify({ lowW: t2.lowW, trT: t2.trT });
    const t3 = __t.run(shape('up', .995), 'conf', true).today; if (!t3.hiTW || t3.upLv < 1) return '상방 터치 인식 실패: ' + JSON.stringify({ hiTW: t3.hiTW, upLv: t3.upLv });
    const t4 = __t.run(shape('up', 1.03), 'conf', true).today; if (!t4.hiW || t4.upLv < 2) return '상방 이탈 단계 이상: ' + JSON.stringify({ hiW: t4.hiW, upLv: t4.upLv });
    const t5 = __t.run(shape('up', 1.03), 'conf', false).today; if (t5.upLv !== 0) return '상방 매도를 꺼도 작동함';
    // 실제 매도 실행: 전 기간에서 상방 터치·이탈 매도가 비중을 줄였는지 (켬) / 하나도 없는지 (끔)
    const on = __t.run(base, 'conf', true).log.filter(l => /추세전환 상방/.test(l.act || '')), off = __t.run(base, 'conf', false).log.filter(l => /추세전환 상방/.test(l.act || ''));
    if (off.length) return '상방 매도 끔인데 상방 매도 기록 있음';
    if (on.some(l => !(l.to < l.from))) return '상방 매도가 비중을 줄이지 않음';
    if (on.some(l => /30% 익절/.test(l.act) && Math.abs(l.to - Math.max(l.from * .7, 0)) > .21)) return '30% 익절 비율 이상';
    return true;
  }));
  await check('매매 타점 · MACD 반등 확인형 / 역추세 분할형', async () => {
    const r = await page.evaluate(() => { const b = __t.bars(), c = __t.run(b, 'conf', true), v = __t.run(b, 'rev', true);
      const rb = v.log.filter(l => /역추세 분할 매수/.test(l.act || '')), rs = v.log.filter(l => /역추세 분할 매도/.test(l.act || ''));
      return { cRev: c.log.filter(l => /역추세/.test(l.act || '')).length, vPeak: v.log.filter(l => /주봉 고점 둔화|바닥 반등/.test(l.act || '')).length, rb: rb.length, rs: rs.length,
        rbUp: rb.every(l => l.to > l.from), rsDn: rs.every(l => l.to < l.from), step: [...rb, ...rs].every(l => Math.abs(l.to - l.from) <= .4 + 1e-9) }; });
    if (r.cRev) return '반등 확인형인데 역추세 매매가 섞임';
    if (r.vPeak) return '역추세 분할형인데 고점 둔화 축소·바닥 반등 매매가 섞임';
    if (!r.rb || !r.rs) return `역추세 분할 매수 ${r.rb}회 · 매도 ${r.rs}회 (둘 다 있어야 함)`;
    if (!r.rbUp || !r.rsDn || !r.step) return '역추세 매수·매도 방향 또는 한 번에 40%p 제한 이상';
    // 화면: 방식 바꾸기 → 체크리스트 '사용 안 함' 줄 · 백테스트 비교 3줄
    await page.click('#stModeTabs [data-m="rev"]'); await page.waitForTimeout(200);
    const na1 = await page.$$eval('#checks .ckrow.na', a => a.map(e => e.querySelector('.ckt').textContent));
    const cmp = await page.$$eval('#btStats .cmp', a => a.length);
    await page.click('#stModeTabs [data-m="conf"]'); await page.waitForTimeout(200);
    const na2 = await page.$$eval('#checks .ckrow.na', a => a.map(e => e.querySelector('.ckt').textContent));
    if (na1.join(',') !== '일봉 MACD 바닥,월봉 MACD,주봉 MACD 필터,주봉 고점 둔화 축소') return '역추세형 사용 안 함 줄: ' + na1.join(',');
    if (na2.join(',') !== 'MACD 역추세 분할 매수,MACD 역추세 분할 매도') return '확인형 사용 안 함 줄: ' + na2.join(',');
    return cmp === 3 ? true : `백테스트 방식 비교 ${cmp}줄`;
  });

  // 6-14. 다이버전스: 계산(가짜 데이터) · 보조 차트·위 차트 표시 · 색 · 깜빡임 · 범례 끄기
  await check('다이버전스 표시', async () => {
    const u = await page.evaluate(() => {
      // 가격: 두 번째 저점이 더 낮음 / 지표: 두 번째 저점이 더 높음 → 상승 다이버전스 1개. 고점은 반대 → 하락 다이버전스 1개
      const low = [], high = [], ind = []; for (let i = 0; i < 80; i++) { low.push(100); high.push(110); ind.push(50); }
      low[20] = 90; ind[20] = 20; low[40] = 85; ind[40] = 30;          // 상승
      high[55] = 130; ind[55] = 80; high[70] = 135; ind[70] = 70;      // 하락
      const I = { b: low.map((l, i) => ({ l, h: high[i], c: (l + high[i]) / 2 })), rsi: ind, macd: { h: ind.map(v => v - 50) }, cci: ind.map(v => (v - 50) * 4) };
      return ['RSI', 'MACD', 'CCI', 'TREND'].map(sb => __t.findDiv(I, 0, sb).map(d => d.type + ':' + d.i1 + '-' + d.i2).join(','));
    });
    if (u[0] !== 'bull:20-40,bear:55-70' || u[1] !== u[0] || u[2] !== u[0] || u[3] !== '') return '계산 이상: ' + u.join(' | ');
    await page.click('#tfTabs [data-tf="D"]');
    for (const sb of ['MACD', 'RSI', 'CCI']) {
      const r = await page.evaluate(sb => { const dv = __t.geoDv() || []; const s = document.querySelectorAll(`.subbox[data-s="${sb}"] .dvs .dvg`), m = document.querySelectorAll('#dvMain .dvg');
        const up = document.querySelector('.dv-bull line'), dn = document.querySelector('.dv-bear line'), a = document.querySelector(`.subbox[data-s="${sb}"] .dvs .dvg`);
        return { sb, n: sb === 'MACD' ? dv.length : s.length, s: s.length, m: m.length, up: up && up.getAttribute('stroke'), dn: dn && dn.getAttribute('stroke'), an: a ? getComputedStyle(a).animationName : '' }; }, sb);
      if (!r.n) return `${sb}: 예시 데이터에서 다이버전스를 하나도 못 찾음`;
      if (r.s !== r.n || (sb === 'MACD' && r.m !== r.n)) return `${sb}: 표시 수 이상 ${JSON.stringify(r)}`;
      if ((r.up && r.up !== '#ffe600') || (r.dn && r.dn !== '#c46bff') || r.an !== 'gniBlink') return `${sb}: 색·깜빡임 이상 ${JSON.stringify(r)}`;
    }
    if (await page.$$eval('.subbox[data-s="TREND"] .dvs .dvg', a => a.length)) return '추세전환 차트에 다이버전스가 그려짐';
    await page.click('#chartLegend [data-lg="dv"]'); await page.waitForTimeout(100);
    const off = await page.$$eval('.dvs .dvg, #dvMain .dvg', a => a.length); await page.click('#chartLegend [data-lg="dv"]');
    return off ? '범례로 꺼도 남아 있음' : true;
  });

  // 6-15. 예상경로 끝 값 라벨: 다른 라벨처럼 끌어 옮기기·크기 조절·저장·범례로 숨김
  await check('예상경로 라벨 · 끌기·크기 조절', async () => {
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(150);
    const el0 = await page.$('#chartBox .clabel.fc'); if (!el0) return '예상경로 라벨이 없음';
    const t = await el0.textContent(); if (!/^예상 .+ \([+-]\d+\.\d% · 31주 후 ~\d{4}-\d\d\)/.test(t)) return '라벨 글자: ' + t;
    for (const [tt, re] of [['D', /50거래일 후 ~\d{4}-\d\d/], ['M', /24개월 후 ~\d{4}-\d\d/]]) { await page.click(`#tfTabs [data-tf="${tt}"]`); await page.waitForTimeout(120); const x = await page.$eval('#chartBox .clabel.fc', e => e.textContent).catch(() => ''); if (!re.test(x)) return `${tt} 기간 글자: ${x}`; }
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(120);
    const el2 = await page.$('#chartBox .clabel.fc'); await el2.scrollIntoViewIfNeeded(); const el = el2; const b0 = await el.boundingBox();
    await page.mouse.move(b0.x + 12, b0.y + b0.height / 2); await page.mouse.down(); await page.mouse.move(b0.x - 120, b0.y + 70, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(80);
    const e1 = await page.$('#chartBox .clabel.fc'), b1 = await e1.boundingBox(); if (Math.abs(b1.x - b0.x) < 50 || Math.abs(b1.y - b0.y) < 30) return `끌어도 안 움직임 (${Math.round(b1.x - b0.x)},${Math.round(b1.y - b0.y)})`;
    const rz = await e1.$('.rz'), rb = await rz.boundingBox(); await page.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2); await page.mouse.down(); await page.mouse.move(rb.x + 60, rb.y + 25, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(80);
    const e2 = await page.$('#chartBox .clabel.fc'), b2 = await e2.boundingBox(); if (b2.width <= b1.width + 5) return `크기 조절 안 됨 (${Math.round(b1.width)}→${Math.round(b2.width)})`;
    await page.click('#tfTabs [data-tf="D"]'); await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(120);
    const b3 = await (await page.$('#chartBox .clabel.fc')).boundingBox(); if (Math.abs(b3.x - b2.x) > 3 || Math.abs(b3.width - b2.width) > 3) return '위치·크기가 저장 안 됨';
    await page.click('#chartLegend [data-lg="fc"]'); await page.waitForTimeout(80); const gone = !(await page.$('#chartBox .clabel.fc')); await page.click('#chartLegend [data-lg="fc"]');
    return gone ? true : '예상경로를 꺼도 라벨이 남음';
  });

  // 6-16. 차트 좌우 이동: 마우스로 끌기(위·아래 차트) · 최신 버튼 · 측정 클릭과 구분 · 끝에서 멈춤
  await check('차트 · 마우스로 좌우 이동', async () => {
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(150);
    const c = await page.$('#cvMain'); await c.scrollIntoViewIfNeeded(); const bb = await c.boundingBox(), v = () => page.evaluate(() => __t.view());
    const v0 = await v(); if (v0.pan !== 0 || !v0.fc) return '처음 상태 이상: ' + JSON.stringify(v0);
    const spot = async (box, id) => { for (const fy of [.5, .3, .7, .2, .8, .4, .6]) for (const fx of [.5, .4, .6, .3]) { const x = box.x + box.width * fx, y = box.y + box.height * fy; if (await page.evaluate(([x, y, id]) => document.elementFromPoint(x, y)?.id === id, [x, y, id])) return [x, y]; } return [box.x + box.width / 2, box.y + box.height / 2]; };
    const drag = async (box, dx) => { const id = box === bb ? 'cvMain' : 'cvSub', el = await page.$('#' + id); await el.scrollIntoViewIfNeeded(); box = await el.boundingBox(); const [sx, sy] = await spot(box, id); await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx + dx, sy, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(120); };
    const _unused = async (box, dx) => { await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await page.mouse.down(); await page.mouse.move(box.x + box.width * .5 + dx, box.y + box.height * .5, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(120); };
    await drag(bb, 300); const v1 = await v();
    if (!(v1.pan > 0) || !(v1.last < v0.last) || v1.fc || v1.meas) return '오른쪽으로 끌기 이상: ' + JSON.stringify(v1);
    if (await page.$eval('#panLive', e => e.hidden)) return "'최신 ▶' 버튼이 안 보임";
    if (await page.evaluate(() => /\+-|\+−/.test(document.querySelector('#chartBox').textContent + document.querySelector('#qHL').textContent))) return "이동한 화면에 '+-' 부호 오류";
    const sb = await (await page.$('#cvSub')).boundingBox(); await drag(sb, 200); const v2 = await v(); if (!(v2.pan > v1.pan)) return '아래 차트로 끌기 안 됨';
    await drag(bb, -150); const v3 = await v(); if (!(v3.pan < v2.pan)) return '왼쪽으로 끌기 안 됨';
    for (let k = 0; k < 8; k++) await drag(bb, 2000); const v4 = await v(); if (v4.last >= v3.last || v4.pan > v4.len0) return '왼쪽 끝 제한 이상: ' + JSON.stringify(v4);
    await page.click('#zoomTabs [data-z="in"]'); await page.waitForTimeout(80); if ((await v()).pan === 0) return '이동한 채로 확대하면 최신으로 돌아감';
    await page.click('#panLive'); await page.waitForTimeout(100); const v5 = await v(); if (v5.pan !== 0 || v5.last !== v0.last || !v5.fc) return "'최신 ▶' 이상: " + JSON.stringify(v5);
    await page.click('#zoomLbl'); await page.waitForTimeout(80);
    { await c.scrollIntoViewIfNeeded(); const b2 = await c.boundingBox(); const [ax, ay] = await spot(b2, 'cvMain'); await page.mouse.click(ax, ay); await page.waitForTimeout(150); let q = null; for (const fx of [.15, .25, .1, .6]) for (const fy of [.8, .2, .6]) { const x = b2.x + b2.width * fx, y = b2.y + b2.height * fy; if (!q && await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'cvMain', [x, y])) q = [x, y]; } if (q) await page.mouse.click(q[0], q[1]); await page.waitForTimeout(80); }
    const m = await v(); await page.keyboard.press('Escape'); return m.meas === 2 ? true : '끌기 추가 후 두 번 클릭 측정이 안 됨 (' + m.meas + ')';
  });

  // 6-17. 곡선추세 띠 매매 백테스트 (일봉 · A안 그날까지 데이터 / B안 차트 띠)
  await check('곡선추세 띠 매매 백테스트', async () => {
    const r = await page.evaluate(() => {
      // 손으로 만든 경우: 하한 100 · 상한 120 고정 → 100에 매수, 119(상한 1% 이내)에 매도
      const c = [105, 100, 110, 119, 112, 101, 104], d = c.map((_, i) => 'd' + i), b = c.map(() => ({ lo: 100, up: 120 }));
      const h = __t.bandTrade(c, d, b, 1);
      // 물결치며 오르는 가짜 주가 700일 → A안·B안 모두 매매가 생기고 대부분 이익이어야 함
      const cc = [], bars = []; for (let i = 0; i < 700; i++) { const v = 100 * Math.exp(i * .0006) * (1 + .15 * Math.pow(Math.sin(i * 2 * Math.PI / 60), 9)); cc.push(v); bars.push({ d: 'x' + i, c: v }); }
      const w = __t.bandBT({ b: bars, c: cc }, 250);
      const sb = __t.bars(), sc = sb.map(x => x.c), sa = __t.bandBT({ b: sb, c: sc }, 250).aAll;   // A안: 예시 시세로 매매 발생·수익 계산 확인
      const okR = sa.trades.every(t => Math.abs(t.r - (t.open ? t.p1 / t.p0 * .999 - 1 : t.p1 / t.p0 * .999 * .999 - 1)) < 1e-9);
      return { h: { n: h.done, r: h.trades[0] && +h.trades[0].r.toFixed(5), open: h.holding, last: h.trades.at(-1).open }, w: w.ok && { b: w.b1.done, bw: w.b1.win, f1: w.a1.from, fa: w.aAll.from }, sa: { n: sa.done, okR } };
    });
    const want = +(119 / 100 * .999 * .999 - 1).toFixed(5);
    if (r.h.n !== 1 || r.h.r !== want || !r.h.open || !r.h.last) return '손계산 경우 이상: ' + JSON.stringify(r.h) + ' 기대 수익 ' + want;
    if (!r.w || r.w.b < 2 || r.w.bw < 70 || r.w.fa !== 'x250' || r.w.f1 !== 'x450') return '물결 주가(B안) 결과 이상: ' + JSON.stringify(r.w);
    if (r.sa.n < 3 || !r.sa.okR) return 'A안(예시 시세) 결과 이상: ' + JSON.stringify(r.sa);
    const rows = await page.$$eval('#bbTable tbody tr', a => a.map(e => e.textContent));
    if (rows.length !== 4 || !/A안.*전체/.test(rows[0]) || !/B안/.test(rows[2]) || !/가우시안 채널 추세추종 · 전체 기간/.test(rows[3])) return '표 이상: ' + rows.join(' | ');
    return (await page.$$eval('#bbNote li', a => a.length)) === 3 ? true : '설명 줄 수 이상';
  });

  // 6-18. 띠 매매 백테스트 기간 설정 · 체크리스트 묶음 간략히
  await check('띠 매매 백테스트 기간 · 직접 입력', async () => {
    await page.click('#bkTabs [data-g="bb"]');
    const first = async () => (await page.$eval('#bbTable tbody tr', e => e.textContent));
    const span = async () => { const t = await page.$eval('#bbRange', e => e.textContent); const m = t.match(/(\d{4}-\d\d-\d\d) ~ (\d{4}-\d\d-\d\d)/); return m ? [m[1], m[2]] : null; };
    const yrs = ([a, b]) => (new Date(b) - new Date(a)) / 31557600000;
    for (const [y, lo, hi, lb] of [['1', .9, 1.05, '최근 1년'], ['3', 2.9, 3.05, '최근 3년'], ['0', 8, 99, '전체 기간']]) {
      await page.click(`#bbTabs [data-y="${y}"]`); await page.waitForTimeout(100); const sp = await span(), f = await first();
      if (!sp || yrs(sp) < lo || yrs(sp) > hi || !f.includes(lb)) return `${lb}: 기간 ${sp} · 첫 줄 "${f.slice(0, 40)}"`;
    }
    await page.click('#bbTabs [data-y="c"]'); await page.waitForTimeout(80); if (await page.$eval('#bbCustom', e => e.hidden)) return '직접 입력 칸이 안 보임';
    await page.fill('#bbFrom', '2022-01-03'); await page.fill('#bbTo', '2023-12-29'); await page.click('#bbApply'); await page.waitForTimeout(100);
    const sp = await span(); if (!sp || sp[0] < '2022-01-03' || sp[0] > '2022-01-10' || sp[1] > '2023-12-29' || sp[1] < '2023-12-20') return '직접 입력 기간 이상: ' + sp;
    if (!(await first()).includes('직접 입력')) return '직접 입력 줄 이름 이상';
    const log = await page.$$eval('#bbLog tbody td.num:first-child', a => a.map(e => e.textContent).filter(t => /\d{4}-/.test(t)));
    if (log.some(d => d < '2022-01-03' || d > '2023-12-29')) return '최근 매매가 기간 밖: ' + log.join(',');
    await page.click('#bbTabs [data-y="0"]'); return true;
  });
  await check('체크리스트 묶음 간략히·펼치기', async () => {
    const vis = () => page.$$eval('#checks .ckgrp', a => a.map(g => [g.classList[1], [...g.querySelectorAll('.ckrow')].filter(r => r.offsetParent).length]));
    const before = await vis(); if (before.some(([, n]) => !n)) return '처음부터 접힌 묶음: ' + JSON.stringify(before);
    for (const g of ['buy', 'filter', 'sell', 'risk']) await page.click(`#checks [data-ckcol="${g}"]`);
    const shut = await vis(); if (shut.some(([, n]) => n)) return '간략히가 안 됨: ' + JSON.stringify(shut);
    const sums = await page.$$eval('#checks .cksum', a => a.length); if (sums !== 4) return `접힌 묶음 요약 ${sums}개`;
    await page.click('#tfTabs [data-tf="M"]'); await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(100);
    if ((await vis()).some(([, n]) => n)) return '다시 그려도 접힌 상태가 유지 안 됨';
    for (const g of ['buy', 'filter', 'sell', 'risk']) await page.click(`#checks [data-ckcol="${g}"]`);
    const open = await vis(); return open.every(([, n]) => n) ? true : '펼치기가 안 됨: ' + JSON.stringify(open);
  });

  // 6-19. 띠 매매 백테스트: 주봉·월봉
  await check('띠 매매 백테스트 · 일봉/주봉/월봉', async () => {
    await page.click('#bkTabs [data-g="bb"]');
    await page.click('#bbTabs [data-y="0"]');
    const res = {};
    for (const [t, bp, u] of [['W', '최근 3년', '주'], ['M', '최근 10년', '개월'], ['D', '최근 1년', '일']]) {
      await page.click(`#bbTfTabs [data-t="${t}"]`); await page.waitForTimeout(150);
      const rows = await page.$$eval('#bbTable tbody tr', a => a.map(e => e.textContent)), note = await page.$eval('#bbNote', e => e.textContent), pressed = await page.$eval(`#bbTfTabs [data-t="${t}"]`, e => e.getAttribute('aria-pressed'));
      if (pressed !== 'true') return `${t} 탭이 선택 표시 안 됨`;
      if (rows.length === 1 && /이력 부족/.test(rows[0])) { res[t] = '이력 부족'; continue; }
      if (rows.length !== 4 || !rows[1].includes('B안과 같은 기간') || !rows[2].includes(bp) || rows[1].match(/\d{4}-\d\d(-\d\d)? ~ \d{4}-\d\d(-\d\d)?/)[0] !== rows[2].match(/\d{4}-\d\d(-\d\d)? ~ \d{4}-\d\d(-\d\d)?/)[0]) return `${t}: 표 이상 ${rows.join(' | ').slice(0, 160)}`;
      const hold = await page.$$eval('#bbLog tbody td:last-child', a => a.map(e => e.textContent));
      if (hold.length && !hold.every(h => h.endsWith(u))) return `${t}: 보유 단위 이상 ${hold.join(',')}`;
      res[t] = rows[0].slice(0, 30);
    }
    if (res.W === '이력 부족' || res.D === '이력 부족') return '주봉·일봉이 이력 부족: ' + JSON.stringify(res);
    return true;
  });

  await page.click('#bkTabs [data-g="bt"]');

  // 6-19b. 패널 정리 (2026-11-14): 백테스트 3종·스캐너 2종 탭 묶음 · 목표 비중+시뮬레이션 한 패널 · 공포·탐욕 처음엔 접힘
  await check('패널 정리 · 묶음 탭', async () => {
    const r = await page.evaluate(() => {
      const vis = k => { const e = document.querySelector(`.gpane[data-pane="${k}"]`); return !!e && !e.hidden; };
      const out = {};
      for (const [g, ks] of [['bk', ['bt', 'bb', 'fb']], ['scan', ['sc', 'wl']]]) for (const k of ks) { document.querySelector(`#${g}Tabs [data-g="${k}"]`).click(); out[g + k] = ks.map(vis).join(); }
      document.querySelector('#bkTabs [data-g="bt"]').click(); document.querySelector('#scanTabs [data-g="sc"]').click();
      const pos = document.querySelector('section[data-sec="pos"]');
      return { out, pos: !!pos && !!pos.querySelector('#tgtPct') && !!pos.querySelector('#simQty'), old: ['bt', 'fb', 'bb', 'sc', 'wl', 'tgt', 'sim', 'dg', 'nw', 'memo', 'fg'].filter(k => document.querySelector(`section[data-sec="${k}"]`)) };
    });
    const want = { bkbt: 'true,false,false', bkbb: 'false,true,false', bkfb: 'false,false,true', scansc: 'true,false', scanwl: 'false,true' };
    for (const k in want) if (r.out[k] !== want[k]) return `탭 전환 이상 ${k}: ${r.out[k]}`;
    if (!r.pos) return '목표 비중·시뮬레이션이 한 패널에 없음';
    if (r.old.length) return '예전 패널이 남아 있음: ' + r.old.join(',');
    return true;
  });

  // 6-19c. 연결 진단: 화면에서는 숨김 · 기능은 유지 (시세 실패 시 자동 진단 → 알림)
  await check('연결 진단 · 화면 숨김 · 기능 유지', async () => {
    const r = await page.evaluate(() => { const b = document.querySelector('#btnDiag'), box = document.querySelector('#diagBox'); return { has: !!b, shown: !!(b && b.offsetParent), panel: !!document.querySelector('section[data-sec="dg"]') }; });
    if (!r.has) return '진단 기능이 없음';
    if (r.shown || r.panel) return '연결 진단이 화면에 보임';
    await page.evaluate(() => document.querySelector('#btnDiag').click());
    await page.waitForFunction(() => document.querySelector('#btnDiag').textContent === '진단 실행' && document.querySelectorAll('#diagTable tbody tr').length >= 8, null, { timeout: 60000 }).catch(() => {});
    const n = await page.$$eval('#diagTable tbody tr', a => a.length), t = await page.textContent('#toast');
    return n >= 8 && t.length ? true : `진단 결과 ${n}줄 · 알림 '${t}'`;
  });

  // 6-19d. 관련 뉴스·메모·가격 알림 삭제 · 공포·탐욕은 우측 상단 숫자만, 누르면 전체 창
  await check('공포·탐욕 · 우측 상단에서 열기', async () => {
    if (await page.$('#news, #memo, #alList, section[data-sec="fg"]')) return '삭제한 패널이 남아 있음';
    if (!(await page.$eval('#fgPop', e => e.hidden))) return '공포·탐욕 창이 처음부터 열려 있음';
    await page.click('#fgMiniBox'); await page.waitForTimeout(200);
    const r = await page.evaluate(() => { const P = document.querySelector('#fgPop'), b = P.getBoundingClientRect(), m = document.querySelector('#fgMiniBox').getBoundingClientRect(); return { open: !P.hidden, paths: P.querySelectorAll('#fgGauge path').length, top: b.top - m.bottom, inView: b.left >= 0 && b.right <= innerWidth }; });
    if (!r.open || r.paths < 5) return `창 열림 ${r.open} · 게이지 ${r.paths}`;
    if (r.top < 0 || r.top > 30 || !r.inView) return '창 위치 이상';
    await page.evaluate(() => document.querySelector('header').click()); await page.waitForTimeout(100); if (!(await page.$eval('#fgPop', e => e.hidden))) return '바깥을 눌러도 안 닫힘';
    await page.click('#fgMiniBox'); await page.keyboard.press('Escape'); await page.$eval('#cvMain', e => e.scrollIntoView({ block: 'center' })); return (await page.$eval('#fgPop', e => e.hidden)) ? true : 'Esc로 안 닫힘';
  });

  // 6-19e. 백테스트 · 패턴분석 매매 연도별 (그 해 전까지 데이터로 고른 신호만)
  await check('백테스트 · 패턴분석 매매 연도별', async () => {
    await page.click('#bkTabs [data-g="pt"]'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ vis: !document.querySelector('.gpane[data-pane="pt"]').hidden, rows: [...document.querySelectorAll('#ptbtTable tbody tr')].map(t => t.textContent), sum: document.querySelector('#ptbtSum').textContent }));
    await page.click('#bkTabs [data-g="bt"]');
    if (!r.vis) return '패턴분석 탭이 안 열림';
    if (r.rows.length < 4 || !/^전체/.test(r.rows.at(-1)) || !/^20\d\d/.test(r.rows[0])) return '연도별 표 이상: ' + r.rows.slice(0, 2).join(' / ');
    return /전체 [+-]\d/.test(r.sum) ? true : '요약 이상: ' + r.sum;
  });

  // 6-19f. 십자선: 마우스 → 세로·가로 선 + 가격 · 클릭 → 그 자리 가로·세로 선 고정
  await check('차트 · 십자선 · 클릭 고정', async () => {
    const cv = await page.$('#cvMain'); await cv.scrollIntoViewIfNeeded(); const bb = await cv.boundingBox();
    await page.keyboard.press('Escape'); await page.mouse.move(bb.x + bb.width * .5, bb.y + bb.height * .4); await page.waitForTimeout(80);
    const h = await page.evaluate(() => [!document.querySelector('#vlMain').hidden, !document.querySelector('#hlMain').hidden, document.querySelector('#hlVal').textContent]);
    if (!h[0] || !h[1] || !/\d/.test(h[2])) return '십자선 이상: ' + h.join(',');
    await page.mouse.click(bb.x + bb.width * .5, bb.y + bb.height * .4); await page.waitForTimeout(80);
    const n = await page.$$eval('#ov line.meas', a => a.length);
    const vx = await page.$$eval('.subbox .dvs line', a => a.filter(l => l.getAttribute('stroke-dasharray') === '4 4').length); await page.keyboard.press('Escape'); await page.mouse.move(2, 2);
    if (n !== 2) return `클릭 고정선 ${n}개`;
    if (vx < 4) return `위 차트 클릭 고정 세로선이 보조 차트 4개에 안 이어짐 (${vx})`;
    const sb = await (await page.$('.subbox[data-s="RSI"] .cvs')).boundingBox(); await page.mouse.move(sb.x + sb.width * .5, sb.y + sb.height * .5); await page.waitForTimeout(80);
    const sh = await page.evaluate(() => { const h = document.querySelector('.subbox[data-s="RSI"] .hline'); return [!h.hidden, h.textContent]; });
    if (!sh[0] || !/\d/.test(sh[1])) return '보조 차트 가로선 이상: ' + sh.join(',');
    await page.mouse.click(sb.x + sb.width * .5, sb.y + sb.height * .5); await page.waitForTimeout(80);
    const sn = await page.$$eval('.subbox[data-s="RSI"] .dvs line', a => a.filter(l => l.getAttribute('stroke-dasharray') === '4 4').length);
    const mv = await page.$$eval('#ov line.meas', a => a.length); if (mv !== 1) return `보조 차트 고정 세로선이 위 차트에 안 이어짐 (${mv})`;
    await page.keyboard.press('Escape'); await page.mouse.move(2, 2); await page.waitForTimeout(60);
    const left = await page.$$eval('.subbox[data-s="RSI"] .dvs line', a => a.filter(l => l.getAttribute('stroke-dasharray') === '4 4').length);
    return sn === 2 && left === 0 ? true : `보조 차트 클릭 고정선 ${sn}개 · Esc 뒤 ${left}개`;
  });

  // 6-20. 미국 프리마켓·애프터마켓 가격 (야후 응답을 가짜로 넣어 점검)
  await check('프리마켓·애프터마켓 가격', async () => {
    const mk = (now, ses) => { const day = Math.floor(now / 86400) * 86400, pre = { start: now - 3600, end: now + 3600 }, reg = { start: now + 3600, end: now + 27000 }, post = { start: now + 27000, end: now + 41400 };
      const tp = ses === 'pre' ? { pre, regular: reg, post } : ses === 'post' ? { pre: { start: now - 41400, end: now - 27000 }, regular: { start: now - 27000, end: now - 3600 }, post: { start: now - 3600, end: now + 3600 } } : { pre: { start: now - 30000, end: now - 27000 }, regular: { start: now - 3600, end: now + 3600 }, post: { start: now + 3600, end: now + 9000 } };
      const P = tp[ses === 'reg' ? 'regular' : ses]; return { chart: { result: [{ meta: { regularMarketPrice: 100, currentTradingPeriod: tp }, timestamp: [P.start + 60, P.start + 120, now - 30], indicators: { quote: [{ close: [101, 102, ses === 'pre' ? 103.5 : 97.25] }] } }] } }; };
    const r = await page.evaluate((m) => { const now = Date.now() / 1000, f = new Function('return ' + m)(); return ['pre', 'post', 'reg'].map(x => __t.parseExt(f(now, x), now)); }, mk.toString());
    if (!r[0] || r[0].ses !== 'pre' || r[0].px !== 103.5 || Math.abs(r[0].pct - 3.5) > 1e-9) return '프리마켓 계산 이상: ' + JSON.stringify(r[0]);
    if (!r[1] || r[1].ses !== 'post' || r[1].px !== 97.25 || !(r[1].chg < 0)) return '애프터마켓 계산 이상: ' + JSON.stringify(r[1]);
    if (r[2] !== null) return '정규장인데 시간외로 판단: ' + JSON.stringify(r[2]);
    // 화면 표시: 프리마켓 → 표시(빨강), 없음 → 숨김
    await page.evaluate(() => __t.showExt({ ses: 'pre', px: 103.5, t: Date.now() / 1000, ref: 100, chg: 3.5, pct: 3.5 }));
    const v = await page.$eval('#qExt', e => [e.hidden, e.textContent, getComputedStyle(e.querySelector('span:nth-child(2)')).color]);
    if (v[0] || !/^프리마켓\$103\.50 ▲ 3\.50 \(\+3\.50%\)뉴욕 .+ · 한국 .+ 체결 · 정규장 종가 \$100\.00 대비$/.test(v[1]) || v[2] !== 'rgb(255, 77, 109)') return '표시 이상: ' + v.join(' / ');
    await page.evaluate(() => __t.showExt(null)); if (!(await page.$eval('#qExt', e => e.hidden))) return '없을 때 안 숨겨짐';
    // 야후 주소로 요청하는지 (가짜 응답)
    await page.route('https://query1.finance.yahoo.com/v8/finance/chart/**', rt => { const u = rt.request().url(); const now = Date.now() / 1000; rt.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(new Function('return ' + mk.toString())()(now, 'post')) }); });
    const e = await page.evaluate(() => __t.loadExt({ sym: 'QLD', market: 'US' })); await page.unroute('https://query1.finance.yahoo.com/v8/finance/chart/**');
    const kr = await page.evaluate(() => __t.loadExt({ sym: '005930', market: 'KR' }));
    return e && e.ses === 'post' && e.px === 97.25 && kr === null ? true : '야후 요청·국내 제외 이상: ' + JSON.stringify([e, kr]);
  });

  // 6-21. 시간외: 분봉에 프리마켓·애프터마켓 봉 포함(시간대별로 묶음) · 범례로 끄기 · 모든 차트의 시간외 가격선
  await check('시간외 · 분봉 프리·애프터 봉 · 가격선', async () => {
    await page.fill('#q', 'QLD'); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled); await page.waitForTimeout(150);
    if (await page.$eval('#minMenu', e => e.hidden)) await page.click('#tfMin');
    await page.click('#minMenu [data-min="120"]'); await page.waitForFunction(() => !document.querySelector('#tfMin').disabled); await page.waitForTimeout(150);
    const a = await page.evaluate(() => __t.sesBars()); if (!(a.pre > 0 && a.post > 0)) return '분봉에 시간외 봉이 없음: ' + JSON.stringify(a);
    const ok120 = await page.evaluate(() => { const I = __t.tfI(); return true; });
    await page.click('#chartLegend [data-lg="ext"]'); await page.waitForTimeout(250);
    const b = await page.evaluate(() => __t.sesBars()); if (b.pre || b.post || !(b.n < a.n)) return '시간외 끄기 이상: ' + JSON.stringify(b);
    await page.click('#chartLegend [data-lg="ext"]'); await page.waitForTimeout(250);
    const c = await page.evaluate(() => __t.sesBars()); if (c.pre !== a.pre) return '시간외 다시 켜기 이상';
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const [lo, hi] = __t.geoRange(); const px = hi * 1.15; __t.setExt({ ses: 'pre', px, t: Date.now() / 1000, ref: 100, chg: 1, pct: 1 }, __t.cur()); const [lo2, hi2] = __t.geoRange(); __t.setExt(null); return { px, hi2, shown: !document.querySelector('#qExt').hidden }; });
    if (!(r.hi2 >= r.px)) return '시간외 가격이 차트 범위에 안 들어감: ' + JSON.stringify(r);
    return true;
  });

  // 6-22. 기둥 배치: 폭에 따라 열 수 · 좌우 끝 맞춤 · 순서 이동 반영
  await check('화면 배치 · 기둥 좌우 맞춤', async () => {
    const res = [];
    for (const [w, n] of [[1170, 2], [1920, 3], [2560, 4], [800, 1]]) {
      await page.setViewportSize({ width: w, height: 1000 }); await page.waitForTimeout(400);
      const b = await page.evaluate(() => __t.board()); if (b.length !== n) return `${w}px: 기둥 ${b.length}개 (기대 ${n})`;
      const total = b.reduce((a, x) => a + x[0], 0); if (total !== 7) return `${w}px: 패널 ${total}개`;
      const hs = b.map(x => x[1]), gap = Math.max(...hs) - Math.min(...hs), big = await page.$eval('section[data-sec="bk"]', e => e.offsetHeight);
      if (n > 1 && gap > big + 20) return `${w}px: 기둥 높이 차 ${Math.round(gap)}px (가장 큰 패널 ${big}px보다 큼)`;
      res.push(`${w}:${Math.round(gap)}`);
    }
    await page.setViewportSize({ width: 1400, height: 1000 }); await page.waitForTimeout(400);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth); return sw <= 1400 ? true : '가로 넘침 ' + sw;
  });
  await check('화면 배치 · 펼쳐 볼 때 패널이 다른 기둥으로 옮겨가지 않음', async () => {
    await page.setViewportSize({ width: 1170, height: 1000 }); await page.waitForTimeout(500);
    const where = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#board .bcol')].flatMap((c, i) => [...c.children].map(s => [s.dataset.sec, i]))));
    const w0 = await where();
    const rows = await page.$$('#checks details.ckrow summary');
    for (const r of rows.slice(0, 6)) { await r.scrollIntoViewIfNeeded(); await r.click(); await page.waitForTimeout(60); }
    await page.waitForTimeout(2000); const w1 = await where();
    for (const r of rows.slice(0, 6)) { await r.click(); await page.waitForTimeout(30); }
    await page.setViewportSize({ width: 1400, height: 1000 }); await page.waitForTimeout(400);
    const moved = Object.keys(w0).filter(k => w0[k] !== w1[k]);
    return rows.length < 3 ? '체크리스트 상세 줄 없음' : moved.length ? '옮겨간 패널: ' + moved.join(',') : true;
  });

  // 6-23. 시장 한눈에 (주요 지수·금리·달러·유가·금·비트코인)
  await check('시장 한눈에', async () => {
    const r = await page.evaluate(() => { const cs = [...document.querySelectorAll('#mkGrid .mkc')]; return { n: cs.length, names: cs.map(c => c.querySelector('.n').textContent).join(','), svg: cs.filter(c => c.querySelector('polyline')).length, src: document.querySelector('#mkSrc').textContent, cols: cs.map(c => getComputedStyle(c.querySelector('.c')).color) }; });
    if (r.n !== 12 || r.svg !== 12) return `카드 ${r.n}개 · 흐름선 ${r.svg}개`;
    if (!/S&P 500.*나스닥 100.*VIX.*미 10년물 금리.*달러 인덱스.*코스피.*WTI 유가.*금.*비트코인/.test(r.names)) return '항목 이상: ' + r.names;
    if (r.src !== '예시 데이터') return '출처 표시 이상: ' + r.src;
    if (r.cols.some(c => c !== 'rgb(255, 77, 109)' && c !== 'rgb(47, 184, 255)')) return '등락 색 이상';
    await page.click('[data-collapse="mk"]'); const hid = await page.$eval('#mkGrid', e => e.hidden); await page.click('[data-collapse="mk"]');
    return hid ? true : '간략히 안 됨';
  });

  // 6-23b. 자산 순위 TOP 30 (companiesmarketcap.com 표 읽기 · 예시 데이터 표시 · 클릭 → 시세조회)
  await check('자산 순위 TOP 30', async () => {
    const r = await page.evaluate(() => ({ n: document.querySelectorAll('#arGrid tbody tr').length, src: document.querySelector('#arSrc').textContent, first: (document.querySelector('#arGrid tbody tr .nm b') || {}).textContent }));
    if (r.n !== 5) return `처음 보이는 줄 ${r.n}개 (기대 5)`;
    const rk = () => page.$$eval('#arGrid tbody tr td.rk', a => a.map(e => e.textContent).join());
    if (await rk() !== '1,2,3,4,5') return '첫 화면 순위 이상: ' + await rk();
    await page.click('#arGrid [data-arpg="1"]'); if (await rk() !== '6,7,8,9,10') return '다음 넘김 이상: ' + await rk();
    await page.click('#arGrid [data-arpg-to="5"]'); if (await rk() !== '26,27,28,29,30') return '마지막 쪽 이상: ' + await rk();
    if (!(await page.$eval('#arGrid [data-arpg="1"]', e => e.disabled))) return '마지막 쪽에서 다음 버튼이 켜져 있음';
    if (!/26~30위/.test(await page.textContent('#arGrid .arpos'))) return '위치 표시 이상';
    await page.click('#arGrid [data-arpg="-1"]'); if (await rk() !== '21,22,23,24,25') return '이전 넘김 이상';
    await page.click('#arGrid [data-arpg-to="0"]'); const dots = await page.$$eval('#arGrid .ardots button', a => a.length); if (dots !== 6) return `쪽 표시 ${dots}개 (기대 6)`;
    if (!/^예시 데이터/.test(r.src)) return '출처 표시 이상: ' + r.src;
    const row = (cls, rk, nm, code, cap, px, ch, d) => `<tr class="${cls}"><td class="rank-td td-right" data-sort="${rk}"> ${rk}</td><td class="name-td"><div class="name-div"><a href="#"><div class="company-name">${nm}</div><div class="company-code"><span class="rank d-none"></span>${code}</div></a></div></td><td class="td-right" data-sort="${cap}">$x T</td><td class="td-right" data-sort="1">${px}</td><td class="rh-sm" data-sort="1"><span class="percentage-green">${ch}</span></td><td class="p-0 sparkline-td red"><svg><path d="${d}" /></svg></td><td>USA</td></tr>`;
    const html = `<table><thead><tr><th>Rank</th></tr></thead><tbody>${row('', 2, 'Apple', 'AAPL', 5157180932096, '$354.88', '-0.14%', 'M0,41 L5,36 L10,37 L15,30')}${row('precious-metals-outliner', 1, 'Gold', 'GOLD', 27227633741000, '$3,916', ' 0.79%', 'M0,4 L5,8 L10,10')}${row('crypto-outliner', 14, 'Bitcoin', 'BTC', 1426032497085, '$70,909', '-3.72%', 'M0,1 L5,2 L10,3')}${row('', 17, 'Samsung', '005930.KS', 1050366254681, '$161.30', ' 2.76%', 'M0,1 L5,2 L10,3')}${row('etf-outliner', 18, 'Vanguard S&P 500 ETF', 'VOO', 1048658968576, '$696.00', '-0.34%', '')}${row('', 11, 'Saudi Aramco', '2222.SR', 1702619430648, '$7.04', ' 1.46%', 'M0,1 L5,2 L10,3')}</tbody></table>`;
    const p = await page.evaluate(h => { const rows = __t.parseAR(h); return { rows, tg: rows.map(x => { const t = __t.arTarget(x); return t ? t.sym + '/' + t.market : null; }) }; }, html);
    const R = p.rows; if (R.length !== 6) return `표 읽기 ${R.length}줄`;
    if (R.map(x => x.rank).join() !== '1,2,11,14,17,18') return '순위 정렬 이상';
    const g = R[0], a = R[1]; if (g.name !== 'Gold' || g.kind !== 'metal' || g.cap !== 27227633741000 || g.px !== 3916 || g.ch !== 0.79 || g.sp.length !== 3) return '금 줄 읽기 이상 ' + JSON.stringify(g);
    if (a.code !== 'AAPL' || a.px !== 354.88 || a.ch !== -0.14 || a.kind !== 'co') return '애플 줄 읽기 이상 ' + JSON.stringify(a);
    if (R[3].kind !== 'crypto' || R[5].kind !== 'etf' || R[5].sp.length) return '종류 구분 이상';
    if (p.tg.join() !== 'GC=F/US,AAPL/US,,BTC-USD/US,005930/KR,VOO/US') return '시세조회 연결 이상: ' + p.tg.join();
    await page.click('#arGrid tr[data-ar="1"]'); await page.waitForFunction(() => __t.cur() === 'AAPL', null, { timeout: 8000 }).catch(() => {});
    const now = await page.evaluate(() => __t.cur()); await page.click('#arGrid tr[data-ar="0"]').catch(() => {}); await page.waitForTimeout(300);
    await page.fill('#q', 'TQQQ'); await page.click('#btnQuery'); await page.waitForFunction(() => __t.cur() === 'TQQQ', null, { timeout: 8000 }).catch(() => {});
    if (now !== 'AAPL') return '클릭해도 시세조회 안 됨: ' + now;
    await page.click('[data-collapse="ar"]'); const hid = await page.$eval('#arGrid', e => e.hidden); await page.click('[data-collapse="ar"]');
    return hid ? true : '간략히 안 됨';
  });

  // 6-23c. 패턴분석 창: 시기별 · 연속 하락·상승 · 신호 성적표 · 닮은꼴 · 눌림 폭 + 결론 요약 (예시 데이터 + 계산 확인용 가상 시세)
  await check('패턴분석 · 계산', async () => {
    return await page.evaluate(() => {
      const mk = (cs, d0) => cs.map((c, i) => { const d = new Date(d0); d.setMonth(d.getMonth() + i); const s = d.toISOString().slice(0, 10); return { d: s, o: c, h: c * 1.01, l: c * .99, c, v: 1 }; });
      // 1월만 +5%, 나머지 달 -1% (10년)
      const cs = [100]; for (let i = 1; i < 120; i++) { const m = (i % 12); cs.push(cs[i - 1] * (m === 0 ? 1.05 : .99)); }
      const r = __t.patAnalyze(mk(cs, '2016-01-15'), 'M'); if (!r.ok) return '분석 안 됨';
      const jan = r.season.find(x => x.lab === '1월'), feb = r.season.find(x => x.lab === '2월');
      if (!jan || jan.up !== 100 || Math.abs(jan.avg - 5) > .01) return '시기별(1월) 계산 이상 ' + JSON.stringify(jan);
      if (!feb || feb.up !== 0 || Math.abs(feb.avg + 1) > .01) return '시기별(2월) 계산 이상';
      // 11번 연속 하락 → 1월 상승: 11연속 하락은 5까지만 표시, 5연속 하락 뒤 다음 봉은 항상 하락(6번째)
      const s5 = r.streak.find(x => x.side === 'dn' && x.s === 5); if (!s5 || s5.r[0].up !== 0) return '연속 하락 계산 이상';
      if (r.sig.length !== 12 || r.sig.filter(x => x.side === 'buy').length !== 6) return '신호 성적표 줄 수 이상';
      // 눌림: 100→110→99(-10%)→120→96(-20%)→130 (일봉 6% 기준)
      const path = [100, 105, 110, 104, 99, 105, 112, 120, 110, 96, 104, 115, 130], ds = []; for (const v of path) for (let k = 0; k < 5; k++) ds.push(v);
      const day = (cs2) => cs2.map((c, i) => { const d = new Date('2020-01-01'); d.setDate(d.getDate() + i); return { d: d.toISOString().slice(0, 10), o: c, h: c, l: c, c, v: 1 }; });
      const p = __t.patAnalyze(day(ds), 'D').pull; if (p.cnt !== 2 || Math.abs(p.med * 100 + 15) > .01 || Math.abs(p.max * 100 + 20) > .01) return '눌림 폭 계산 이상 ' + JSON.stringify(p);
      const S = __t.patSummary({ M: r }); if (!S.items.some(x => /1월/.test(x.t))) return '결론 요약에 강한 달이 없음';
      if (!S.sug.some(x => /1월/.test(x.t))) return '고도화 제안에 강한 달이 없음';
      return true;
    });
  });
  await check('패턴분석 · 창', async () => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    const errs = []; const h = e => errs.push(e.message); page.on('pageerror', h);
    if (!(await page.$eval('#patPanel', e => e.hidden))) await page.click('#patClose');
    await page.click('#patFab'); await page.waitForTimeout(300);
    if (await page.$eval('#patPanel', e => e.hidden)) return '창이 안 열림';
    await page.click('#patTabs [data-pt="S"]'); await page.waitForTimeout(800);
    const sum = await page.$$eval('#patBody .ptsum', a => a.length); if (sum !== 4) return `결론 요약 칸 ${sum}개 (기대 4)`;
    if (!/고도화 제안/.test(await page.textContent('#patBody'))) return '고도화 제안 없음';
    for (const t of ['M', 'W', 'D', 'N']) {
      await page.click(`#patTabs [data-pt="${t}"]`); await page.waitForTimeout(t === 'N' ? 1500 : 300);
      const r = await page.evaluate(() => ({ tb: document.querySelectorAll('#patBody .pttable').length, sig: [...document.querySelectorAll('#patBody .pttable')][2]?.querySelectorAll('tbody tr').length, an: !!document.querySelector('#patBody .ptan'), txt: document.querySelector('#patBody').textContent }));
      if (r.tb < 4 || r.sig !== (t === 'D' ? 14 : 12)) return `${t}: 표 ${r.tb}개 · 신호 ${r.sig}줄`;
      if (!/예시 데이터/.test(r.txt + await page.textContent('#patSym'))) return `${t}: 예시 데이터 표시 없음`;
    }
    await page.selectOption('#patMinSel', '120'); await page.waitForTimeout(1500);
    if (!/120분봉/.test(await page.textContent('#patBody'))) return '분봉 길이 바꾸기 안 됨';
    await page.selectOption('#patMinSel', '60'); await page.click('#patTabs [data-pt="S"]');
    await page.click('#patClose'); page.off('pageerror', h);
    if (!(await page.$eval('#patPanel', e => e.hidden))) return '닫기 안 됨';
    return errs.length ? '오류: ' + errs[0] : true;
  });

  // 6-23d. 패턴분석 특이점 깜빡임 (지금 해당되는 것만 · 버튼 + 해당 줄 · 깜빡임 끄기와 연동)
  await check('패턴분석 · 지금 특이점 깜빡임', async () => {
    const r = await page.evaluate(() => {
      const nowM = new Date().getMonth() + 1, cs = [100], bars = [];
      for (let i = 0; i < 120; i++) { const d = new Date(2016, i, 15); if (i) cs.push(cs[i - 1] * (d.getMonth() + 1 === nowM ? 1.05 : .99)); bars.push({ d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-15`, o: cs[i], h: cs[i] * 1.01, l: cs[i] * .99, c: cs[i], v: 1 }); }
      const fm = __t.ptFlags(bars, 'M');
      const path = [100, 105, 110, 104, 99, 105, 112, 120, 114, 108, 115, 125, 130, 123, 117, 125, 135, 140, 130, 120, 112], ds = []; for (const v of path) for (let k = 0; k < 5; k++) ds.push(v);
      const day = ds.map((c, i) => { const d = new Date('2020-01-01'); d.setDate(d.getDate() + i); return { d: d.toISOString().slice(0, 10), o: c, h: c, l: c, c, v: 1 }; });
      return { fm, fd: __t.ptFlags(day, 'D'), nowM };
    });
    if (!r.fm.includes('sea:' + r.nowM)) return '이번 달이 강한 달인데 특이점으로 안 잡힘: ' + r.fm.join(',');
    if (!r.fd.includes('pull')) return '평소 눌림 도달이 특이점으로 안 잡힘: ' + r.fd.join(',');
    const fab = await page.evaluate(() => { const f = document.querySelector('#patFab'); return { alert: f.classList.contains('alert'), n: +(f.querySelector('.ptcnt') || { textContent: 0 }).textContent }; });
    await page.click('#patFab'); await page.click('#patTabs [data-pt="S"]'); await page.waitForTimeout(1500);
    const li = await page.$$eval('#patBody .ptalert li.ptblink', a => a.length);
    if (fab.alert !== (fab.n > 0)) return '버튼 깜빡임과 개수가 맞지 않음';
    if (li < fab.n) return `버튼 ${fab.n}개 · 창 안 특이점 ${li}줄`;
    if (li) {
      const an = await page.$eval('#patBody .ptalert li.ptblink', e => [getComputedStyle(e).animationName, getComputedStyle(e).color]);
      if (an[0] !== 'gniBlink' || an[1] !== 'rgb(57, 255, 136)') return '특이점 줄이 네온 그린 깜빡임이 아님: ' + an.join(' ');
      await page.click('#btnSubMk'); const off = await page.$eval('#patBody .ptalert li.ptblink', e => getComputedStyle(e).animationName); await page.click('#btnSubMk');
      if (off !== 'none') return '깜빡임 꺼짐에도 특이점이 깜빡임';
    }
    await page.click('#patClose');
    return true;
  });

  // 6-25. 가우시안 채널: 필터 계산 · 차트 표시(범례) · 백테스트 규칙
  await check('가우시안 채널 · 계산·표시·추세추종', async () => {
    const f = await page.evaluate(() => { const flat = __t.gauss(Array(300).fill(50), 144, 4), ramp = __t.gauss(Array.from({ length: 600 }, (_, i) => i), 144, 4), step = __t.gauss(Array.from({ length: 400 }, (_, i) => i < 100 ? 10 : 20), 144, 4);
      return { flat: Math.max(...flat.map(v => Math.abs(v - 50))), lag: 599 - ramp[599], mono: step.slice(100).every((v, i, a) => !i || v >= a[i - 1] - 1e-9), end: step[399] }; });
    if (f.flat > 1e-9) return '일정한 값인데 필터가 흔들림: ' + f.flat;
    if (!(f.lag > 5 && f.lag < 80)) return '추세 지연이 비정상: ' + f.lag;
    if (!f.mono || Math.abs(f.end - 20) > .5) return '계단 반응 이상: ' + JSON.stringify(f);
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(100);
    if (await page.evaluate(() => __t.gcGeo())) return '처음에 꺼져 있어야 함';
    await page.click('#chartLegend [data-lg="gc"]'); await page.waitForTimeout(150);
    const g = await page.evaluate(() => __t.gcGeo()); await page.click('#chartLegend [data-lg="gc"]');
    if (!g || !g.ok) return '켜도 표시·띠 순서 이상: ' + JSON.stringify(g);
    // 추세추종 규칙: 오르다 꺾이는 가짜 주가 → 오르는 동안 사고, 꺾인 뒤 팖
    const t = await page.evaluate(() => { const b = [], c = []; for (let i = 0; i < 700; i++) { const v = i < 450 ? 100 * Math.exp(i * .004) : 100 * Math.exp(450 * .004) * Math.exp(-(i - 450) * .006); c.push(v); b.push({ d: 'd' + i, h: v * 1.01, l: v * .99, c: v }); }
      const r = __t.gcTrade(b, c, 150); return { n: r.done, open: r.holding, first: r.trades[0] && [+r.trades[0].d0.slice(1), r.trades[0].d1 && +r.trades[0].d1.slice(1)] }; });
    return t.n >= 1 && !t.open && t.first[0] < 450 && t.first[1] > 450 ? true : '추세추종 규칙 이상: ' + JSON.stringify(t);
  });

  // 7. 계산기 · 사칙연산·%·00/000·0으로 나누기
  await page.click('#calcFab');
  const calc = async keys => { for (const k of keys) await page.click(`#calcKeys [data-k="${k}"]`); return page.$eval('#calcVal', e => e.textContent); };
  await check('계산기 · 계산 결과', async () => {
    const cases = [[['C', '1', '2', '+', '3', '*', '4', '='], '24'], [['C', '0', '.', '1', '+', '0', '.', '2', '='], '0.3'],
      [['C', '2', '0', '0', '+', '1', '0', '%', '='], '220'], [['C', '3', '000', '*', '2', '00', '='], '600,000'], [['C', '5', '/', '0', '='], '0으로 나눌 수 없어요'], [['C', '0', '.', '0', '3', '5', 'H'], '3.5'], [['C', '1', '2', '+', '3', '=', 'H'], '1,500'], [['C', '2', '*', '0', '.', '0', '5', 'H', '='], '10']];
    for (const [k, want] of cases) { const r = eq(await calc(k), want); if (r !== true) return k.join('') + ' → ' + r; }
    return true;
  });

  // 7-2. 계산기 · 두 숫자 등락률
  await check('계산기 · 두 숫자 등락률', async () => {
    const run = async keys => { for (const k of keys) await page.click(`#calcKeys [data-k="${k}"]`); return page.evaluate(() => [document.querySelector('#calcVal').textContent, document.querySelector('#calcExp').textContent, document.querySelector('#calcVal').className]); };
    let r = await run(['C', '1', '00', 'R', '1', '2', '5', '=']); if (r[0] !== '+25%' || !/100 → 125 · 상승 \+25/.test(r[1]) || !r[2].includes('rup')) return '100→125: ' + r.join(' / ');
    r = await run(['C', '8', '0', 'R', '6', '0', 'R']); if (r[0] !== '-25%' || !/하락 -20/.test(r[1]) || !r[2].includes('rdn')) return '80→60: ' + r.join(' / ');
    r = await run(['C', '3', '*', '4', 'R', '1', '5', '=']); if (r[0] !== '+25%' || !/^12 → 15/.test(r[1])) return '계산 중(3×4) → 15: ' + r.join(' / ');
    r = await run(['C', '0', 'R']); if (!/0에서는/.test(r[1])) return '0 시작 안내 없음: ' + r[1];
    r = await run(['C', '1', '5', '0', 'R', '1', '2', '0', '=', '*', '2', '=']); if (r[0] !== '-40') return '결과 이어서 계산: ' + r[0];
    r = await run(['C']); if (r[2].includes('rup') || r[2].includes('rdn')) return '지운 뒤에도 색이 남음';
    // 등락률 모드 켜둔 채 키보드만: 숫자 → Enter → 숫자 → Enter (연속)
    if ((await page.$eval('#calcKeys [data-k="R"]', e => e.getAttribute('aria-pressed'))) !== 'true') return '등락률 모드가 켜짐 표시 안 됨';
    await page.click('#calcVal'); await page.keyboard.press('Escape');
    for (const [a, b2, want] of [['100', '125', '+25%'], ['200', '150', '-25%'], ['64', '80', '+25%']]) {
      await page.keyboard.type(a); await page.keyboard.press('Enter'); await page.keyboard.type(b2); await page.keyboard.press('Enter');
      const v = await page.$eval('#calcVal', e => e.textContent); if (v !== want) return `키보드 ${a}→${b2}: ${v} (기대 ${want})`;
    }
    await run(['C', 'R']); const off = await page.$eval('#calcKeys [data-k="R"]', e => [e.getAttribute('aria-pressed'), e.textContent]);
    if (off[0] !== 'false' || off[1] !== '등락률') return '등락률 모드 끄기 이상: ' + off.join(',');
    r = await run(['1', '2', '=']); return r[0] === '12' ? true : '모드를 끈 뒤 = 이 일반 계산이 아님: ' + r[0];
  });

  // 8. 계산기 · 환율 변환 (예시 환율 1,400)
  await check('계산기 · 원화↔달러 환율 변환', async () => {
    const a = await calc(['C', '1', '000', '000', 'X']); if (a !== '714.29') return '₩1,000,000 → ' + a;
    const unit = await page.$eval('#calcUnit', e => e.textContent); if (!unit.includes('$')) return '통화 표시가 달러로 안 바뀜: ' + unit;
    await calc(['C']); await page.click('#calcUnit'); const b = await calc(['1', '000', 'X']);
    return eq(b, '1,400,000');
  });

  // 9. 계산기 창 · 끌어서 이동 · 크기 조절 · 저장
  await check('계산기 창 · 이동·크기 조절·위치 저장', async () => {
    const box = () => page.$eval('#calcPanel', e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; });
    const h = await (await page.$('#calcHead h2')).boundingBox();
    await page.mouse.move(h.x + 10, h.y + 5); await page.mouse.down(); await page.mouse.move(200, 150, { steps: 4 }); await page.mouse.up();
    const z = await (await page.$('#calcRz')).boundingBox();
    await page.mouse.move(z.x + 9, z.y + 9); await page.mouse.down(); await page.mouse.move(z.x + 120, z.y + 9, { steps: 4 }); await page.mouse.up();
    const [x, y, w] = await box(); if (w <= 300) return `크기가 안 커짐 (너비 ${w})`;
    await page.reload(); await page.waitForFunction(() => document.querySelector('#verdict')?.textContent.trim().length > 0);
    const [x2, y2, w2] = await box(); if (Math.abs(x2 - x) > 2 || Math.abs(y2 - y) > 2 || Math.abs(w2 - w) > 2) return `저장 안 됨 (${x},${y},${w} → ${x2},${y2},${w2})`;
    await (await page.$('#calcRz')).dblclick(); const [, , w3] = await box(); return eq(w3, 300);
  });

  // 10. 패널 간략히·순서 이동
  await check('패널 · 간략히 / ▲▼ 순서 이동', async () => {
    const body = '[data-body="tc"]';
    await page.click('[data-collapse="tc"]'); const hid = await page.$eval(body, e => e.hidden);
    await page.click('[data-collapse="tc"]'); const shown = await page.$eval(body, e => !e.hidden);
    if (!hid || !shown) return '간략히/펼치기 안 됨';
    const order = () => page.evaluate(() => __t.order());
    const before = await order(); await page.click('section[data-sec="st"] .mv-up'); const after = await order();
    await page.click('section[data-sec="st"] .mv-dn'); const back = await order();
    return before !== after && back === before ? true : '순서 이동 이상';
  });

  // 11. 디자인 규칙 · 번짐 없음, 제목 네온 그린
  await check('디자인 · 번짐 없음 · 제목(5개 흰색·나머지 네온 그린)·환율·종목명·충족·설명 · 미충족 네온 레드', () => page.evaluate(() => {
    const bad = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return s.textShadow !== 'none' || s.boxShadow !== 'none'; });
    if (bad.length) return '번짐 남음: ' + bad.slice(0, 3).map(e => e.tagName + (e.id ? '#' + e.id : '.' + e.className)).join(', ');
    const c = getComputedStyle(document.querySelector('section[data-sec="st"] h2')).color; if (c !== 'rgb(57, 255, 136)') return '제목 색 ' + c;
    for (const k of ['tg']) { const w = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (w !== 'rgb(255, 255, 255)') return `${k} 제목이 흰색 아님: ${w}`; }
    for (const k of ['bk']) { const y = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (y !== 'rgb(255, 225, 77)') return `${k} 제목이 노랑 아님: ${y}`; }
    for (const k of ['pf', 'scan', 'pos', 'tc']) { const g = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (g !== 'rgb(57, 255, 136)') return `${k} 제목이 초록 아님: ${g}`; }
    const col = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).color : 'none'; };
    if (col('#fx') !== 'rgb(57, 255, 136)' || col('#qName') !== 'rgb(57, 255, 136)') return `환율 ${col('#fx')} · 종목명 ${col('#qName')} (네온 그린이어야 함)`;
    if (document.querySelector('#btnQuery').textContent.trim() !== '시세 조회') return '조회 버튼 문구: ' + document.querySelector('#btnQuery').textContent;
    const G = 'rgb(57, 255, 136)', Rd = 'rgb(255, 51, 85)';
    const on = col('#checks .ckrow.on .ckt'), off = col('#checks .ckrow.off .ckt'), hint = col('#checks .ckhead small');
    return (on === G || on === 'none') && off === Rd && hint === G ? true : `체크리스트 색: 충족 ${on} · 미충족 ${off} · 설명 ${hint}`;
  }));

  // 12. 휴대폰 화면 · 가로 넘침 없음
  await check('휴대폰 너비(390px) · 가로 넘침 없음', async () => {
    await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(400);
    const w = await page.evaluate(() => document.documentElement.scrollWidth); return w <= 390 ? true : `가로 ${w}px`;
  });

  await check('점검 중 스크립트 오류 없음', () => errs.length ? errs.join(' | ') : true);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });

  // ===== GNI PAPA COIN INVESTMENT (coin/index.html) =====
  const cfile = makeCoinCopy();
  const cctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  const cp = await cctx.newPage(); const cerr = [];
  cp.on('pageerror', e => cerr.push(e.message));
  await cp.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await cp.goto('file://' + cfile);
  await cp.waitForFunction(() => document.querySelector('#verdict')?.textContent.trim().length > 0, null, { timeout: 30000 });

  await check('코인 · 화면 로드 · 예시 데이터 표시', async () => {
    if (cerr.length) return cerr.join(' | ');
    const s = await cp.$eval('#srcState', e => e.textContent); const n = await cp.$eval('#notice', e => !e.hidden);
    return s === '예시 데이터' && n ? true : `데이터 표시 "${s}" · 안내 ${n}`;
  });
  await check('코인 · 전략 신호 · 지표 카드 8개 + 청산 카드', async () => {
    const v = await cp.$eval('#verdict .big', e => e.textContent); const k = await cp.$$eval('#checks .check', a => a.length);
    return v.includes('→') && k === 9 ? true : `문구 "${v}" · 카드 ${k}개`;
  });
  await check('코인 · 월봉/주봉/일봉 × MACD/RSI/CCI/추세전환 그리기', async () => {
    const ink = id => cp.$eval(id, c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < x.length; i += 400) if (x[i]) k++; return k; });
    for (const tf of ['M', 'W', 'D']) for (const s of ['MACD', 'RSI', 'CCI', 'TREND']) {
      await cp.click(`#tfTabs [data-tf="${tf}"]`);
      if (await ink('#cvMain') < 50) return `${tf} 본 차트가 비어 있음`; if (await ink(`#cvSub-${s}`) < 20) return `${tf} ${s} 보조 차트가 비어 있음`;
    }
    await cp.click('#tfTabs [data-tf="W"]');
    return cerr.length ? cerr.join(' | ') : true;
  });
  await check('코인 · BTC↔ETH 전환 · 다른 코인 조회', async () => {
    await cp.click('#coinTabs [data-m="KRW-ETH"]'); await cp.waitForFunction(() => document.querySelector('#qName').textContent === '이더리움');
    await cp.fill('#coinIn', 'xrp'); await cp.press('#coinIn', 'Enter'); await cp.waitForFunction(() => document.querySelector('#qSym').textContent.startsWith('KRW-XRP'));
    await cp.click('#coinTabs [data-m="KRW-BTC"]'); await cp.waitForFunction(() => document.querySelector('#qName').textContent === '비트코인');
    return true;
  });
  await check('코인 · 화면 정리 (공포·탐욕·연결 진단 숨김 · 기준표 삭제 · 한 칸 배치)', async () => {
    const r = await cp.evaluate(() => ({ aside: document.querySelector('aside.side')?.hidden, bt: !!document.querySelector('#bTable'), fg: document.querySelector('#fgMini').textContent,
      dg: document.querySelector('#dgTable tbody').children.length, w: document.querySelector('.grid-main > div').getBoundingClientRect().width, W: document.querySelector('.grid-main').getBoundingClientRect().width }));
    if (!r.aside || r.bt) return `숨김 ${r.aside} · 기준표 남음 ${r.bt}`;
    if (!/\d+ /.test(r.fg) || r.dg < 5) return `공포·탐욕 상단 "${r.fg}" · 진단 계산 ${r.dg}줄 (숨겨도 계산은 유지돼야 함)`;
    const n = await cp.$eval('#notice', e => e.textContent); if (!/연결 진단: .*업비트 .*접속 실패/.test(n)) return '실패 안내 줄에 진단 결과 없음: ' + n;
    return Math.abs(r.w - r.W) < 2 ? true : `한 칸 배치 아님 (${r.w}/${r.W})`;
  });
  await check('코인 · 신호 문구 (200주선 손절 · 하한 이탈 · 과열)', () => cp.evaluate(() => {
    const R = __c.data(), base = { ...R, D: R.D.map(x => ({ ...x })), W: R.W.map(x => ({ ...x })), M: R.M.map(x => ({ ...x })) };
    const fg = { score: 50, live: false };
    // 1) 주봉 종가를 200주선 아래로 → 손절
    const W = base.W.map(x => ({ ...x })); const n = W.length; W[n - 2].c = W[n - 2].l = 1;
    const a = __c.analyze({ ...base, W }, fg); if (!a.T.stop || !/200주선 아래 → 손절/.test(a.verdict)) return '손절 문구 이상: ' + a.verdict;
    // 2) 현재가를 하한 아래로 (손절선은 비활성화하려 200주 미만으로 자름) → 하한 이탈
    const b = __c.analyze({ ...base, W: base.W.slice(-150), price: 1 }, fg); if (!b.T.trLow || !/추세전환 하한 이탈\(.*\) → /.test(b.verdict)) return '하한 이탈 문구 이상: ' + b.verdict;
    // 3) 극단적 탐욕 → 과열 (하한·손절 아닌 상황에서)
    const c = __c.analyze({ ...base, W: base.W.slice(-150) }, { score: 90, live: false });
    if (c.T.trLow) return true; return /과열\(.*공포·탐욕 90.*\) → 신규 매수 중지/.test(c.verdict) ? true : '과열 문구 이상: ' + c.verdict;
  }));
  await check('코인 · 선차트 · 추세전환 상·하방 터치·이탈 네온 그린', async () => {
    const green = () => cp.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < x.length; i += 4) if (x[i] < 110 && x[i + 1] > 200 && x[i + 2] > 90 && x[i + 2] < 180 && x[i + 3] > 200) k++; return k; });
    await cp.click('#tfTabs [data-tf="W"]'); await cp.click('#ctTabs [data-ct="line"]');
    if (await cp.$eval('#btnTrend', e => e.getAttribute('aria-pressed')) !== 'true') await cp.click('#btnTrend');
    await cp.click('#legend [data-lg="buy"]'); // 매수 표시(같은 네온 그린)는 잠시 숨김
    const on = await green(); await cp.click('#btnTrend'); const off = await green(); await cp.click('#btnTrend');
    await cp.click('#legend [data-lg="buy"]');
    const touches = await cp.evaluate(() => { const A = __c.analyze(__c.data(), { score: 50 }), W = A.I.W, B = W.band; let k = 0; for (let i = B.off; i < W.c.length; i++) if (W.c[i] >= B.up[i] * .99 || W.c[i] <= B.dn[i] * 1.01) k++; return k; });
    await cp.click('#ctTabs [data-ct="candle"]');
    if (!touches) return '예시 데이터에 터치 구간이 없음';
    return on > 30 && off < 5 ? true : `초록 픽셀 켜짐 ${on} · 꺼짐 ${off} (터치 ${touches}봉)`;
  });
  await check('코인 · 거래소 연결 진단 표 (모두 실패 → 예시)', async () => {
    const t = await cp.$eval('#dgTable', e => e.textContent);
    return ['업비트', '빗썸', 'OKX', '코인베이스', '코인원'].every(k => t.includes(k)) && /✗/.test(t) && /CORS/.test(t) ? true : '진단 표 내용: ' + t.slice(0, 120);
  });
  await check('코인 · 대체 거래소 응답 해석 (빗썸·OKX·코인베이스 · 자동 순서)', async () => {
    const DAY = 864e5, today = Math.floor(Date.now() / DAY) * DAY, px = t => 50000 * (1 + 0.3 * Math.sin(t / DAY / 40)) + t / DAY / 10;
    const iso = t => new Date(t).toISOString().slice(0, 19);
    const upbitLike = url => { const u = new URL(url); if (u.searchParams.get('to')) return []; const unit = u.pathname.split('/').pop(), step = unit === 'days' ? 1 : unit === 'weeks' ? 7 : 30, n = unit === 'months' ? 60 : 200;
      return Array.from({ length: n }, (_, k) => { const t = today - k * step * DAY, c = px(t); return { market: 'KRW-BTC', candle_date_time_utc: iso(t), candle_date_time_kst: iso(t + 9 * 36e5), opening_price: c * .99, high_price: c * 1.02, low_price: c * .97, trade_price: c, candle_acc_trade_volume: 1 }; }); };
    const okx = url => { const u = new URL(url); if (u.searchParams.get('after')) return { code: '0', data: [] }; const bar = u.searchParams.get('bar'), step = bar.startsWith('1D') ? 1 : bar.startsWith('1W') ? 7 : 30;
      return { code: '0', data: Array.from({ length: 100 }, (_, k) => { const t = today - k * step * DAY, c = px(t); return [String(t), String(c * .99), String(c * 1.02), String(c * .97), String(c), '1', '0', '0', k ? '1' : '0']; }) }; };
    const cb = url => { const u = new URL(url), s = Date.parse(u.searchParams.get('start')), e = Date.parse(u.searchParams.get('end')), out = []; if (s < today - 1500 * DAY) return [];
      for (let t = Math.floor(e / DAY) * DAY; t >= s; t -= DAY) { const c = px(t); out.push([t / 1000, c * .97, c * 1.02, c * .99, c, 1]); } return out; };
    const mock = (pat, fn) => cp.route(pat, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fn(r.request().url())) }));
    await cp.setViewportSize({ width: 1400, height: 1000 });
    await mock('https://api.bithumb.com/**', upbitLike); await mock('https://www.okx.com/**', okx); await mock('https://api.exchange.coinbase.com/**', cb);
    const want = { bithumb: ['빗썸', '₩'], okx: ['OKX', '$'], coinbase: ['코인베이스', '$'] };
    for (const [ex, [nm, sym]] of Object.entries(want)) {
      await cp.selectOption('#exSel', ex);
      await cp.waitForFunction(n => document.querySelector('#srcState').textContent.includes(n), nm, { timeout: 15000 }).catch(() => {});
      const st = await cp.$eval('#srcState', e => e.textContent), pr = await cp.$eval('#qPrice', e => e.textContent);
      if (st !== '공개 시세 · ' + nm || !pr.startsWith(sym)) return `${ex}: 표시 "${st}" · 가격 "${pr}" · ${cerr.join(' | ')}`;
      const krw = await cp.$eval('#qKrw', e => e.textContent); if (sym === '$' && !/≈ ₩[\d,]+ \(USDT ₩[\d,]+ · 빗썸\)/.test(krw)) return `${ex}: 원화 환산 표시 "${krw}"`;
      const nW = await cp.evaluate(() => __c.data().W.length); if (nW < 30) return `${ex}: 주봉 ${nW}개`;
    }
    await cp.selectOption('#exSel', 'auto'); // 업비트는 막혀 있으므로 빗썸으로 넘어가야 함
    await cp.waitForFunction(() => document.querySelector('#srcState').textContent.includes('빗썸'), null, { timeout: 15000 }).catch(() => {});
    const st = await cp.$eval('#srcState', e => e.textContent), dg = await cp.$eval('#dgTable', e => e.textContent);
    await cp.unroute('https://api.bithumb.com/**'); await cp.unroute('https://www.okx.com/**'); await cp.unroute('https://api.exchange.coinbase.com/**');
    if (st !== '공개 시세 · 빗썸' || !/업비트.*✗/.test(dg) || !/빗썸.*✓ 사용 중/.test(dg)) return `자동 순서 이상: "${st}" · ${dg.slice(0, 160)}`;
    await cp.selectOption('#exSel', 'upbit'); // 막힌 거래소 → 다시 예시 데이터(긴 기간)로
    await cp.waitForFunction(() => document.querySelector('#srcState').textContent === '예시 데이터', null, { timeout: 15000 });
    await cp.evaluate(() => localStorage.clear());
    return cerr.length ? cerr.join(' | ') : true;
  });
  // 하한 이탈·손절이 없는 상황 만들기: 200주선이 없도록 주봉을 자르고, 현재가를 주봉 곡선추세 위에 둠
  const calm = () => cp.evaluate(() => { const R = __c.data(), W = R.W.slice(-150), A0 = __c.analyze({ ...R, W }, { score: 50 }, { market: 'KRW-BTC' }), B = A0.I.W.band; return { price: B.curve[B.curve.length - 1] }; });
  await check('코인 · 공포·탐욕 10 이하 → 강력매수 가점', async () => {
    const { price } = await calm();
    return cp.evaluate(price => {
      const R = __c.data(), raw = { ...R, W: R.W.slice(-150), price };
      const a = __c.analyze(raw, { score: 8 }, { market: 'KRW-BTC' }); if (a.T.trLow || a.T.stop) return '평온한 상황을 못 만듦';
      if (!a.T.fgStrong || !/극단적 공포\(공포·탐욕 8 ≤10\) → .*강력매수/.test(a.verdict)) return '문구 이상: ' + a.verdict;
      const b = __c.analyze(raw, { score: 11 }, { market: 'KRW-BTC' }); if (/≤10/.test(b.verdict)) return '11인데 가점: ' + b.verdict;
      const c = __c.analyze({ ...raw, price: 1 }, { score: 8 }, { market: 'KRW-BTC' }); return /추세전환 하한 이탈.*\+ 가점: 공포·탐욕 8\(≤10\)/.test(c.verdict) ? true : '하한 이탈 가점 문구 이상: ' + c.verdict;
    }, price);
  });
  await check('코인 · XRP 주봉 CCI 구간 (분할매수·강력매수·분할매도·강력매도)', async () => {
    const { price } = await calm();
    const r = await cp.evaluate(price => {
      const R = __c.data(), raw = { ...R, W: R.W.slice(-150), price }, v = (w, m = 'KRW-XRP') => __c.analyze(raw, { score: 50 }, { market: m, wcci: w });
      const want = [[-120, /XRP 주봉 CCI -120 \(-100~-180\) → 분할매수/], [-180, /XRP 주봉 CCI -180 \(-180 이하\) → 강력매수/], [-250, /→ 강력매수/], [150, /XRP 주봉 CCI 150 \(150~300\) → 분할매도/], [279, /→ 분할매도/], [280, /XRP 주봉 CCI 280 \(300 부근\) → 강력매도/], [320, /→ 강력매도/]];
      for (const [w, re] of want) { const a = v(w); if (!re.test(a.verdict)) return `CCI ${w}: ${a.verdict}`; if (a.cards.length !== 9) return `XRP 카드 ${a.cards.length}개`; }
      for (const w of [-99, 0, 149]) { const a = v(w); if (/XRP/.test(a.verdict)) return `CCI ${w}인데 XRP 규칙 적용: ${a.verdict}`; }
      const btc = v(-190, 'KRW-BTC'); return /XRP/.test(btc.verdict) || btc.cards.length !== 8 ? 'BTC에 XRP 규칙 적용됨' : true;
    }, price);
    if (r !== true) return r;
    await cp.click('#coinTabs [data-m="KRW-XRP"]'); await cp.waitForFunction(() => document.querySelector('#qName').textContent === '리플');
    const cards = await cp.$$eval('#checks .check', a => a.length);
    await cp.click('#coinTabs [data-m="KRW-BTC"]'); await cp.waitForFunction(() => document.querySelector('#qName').textContent === '비트코인');
    return cards === 10 ? true : `XRP 화면: 카드 ${cards}개`;
  });
  await check('코인 · 할 일 비율 (분할 30·강력 50 매수 · 분할 30·강력 70 매도 · 손절 전량)', async () => {
    const { price } = await calm();
    return cp.evaluate(price => {
      const R = __c.data(), raw = { ...R, W: R.W.slice(-150), price }, v = w => __c.analyze(raw, { score: 50 }, { market: 'KRW-XRP', wcci: w });
      const want = [[-120, 'buy', .3, /계획 금액의 30% 매수$/], [-200, 'buy', .5, /계획 금액의 50% 매수$/], [200, 'sell', .3, /보유분의 30% 매도$/], [290, 'sell', .7, /보유분의 70% 매도$/]];
      for (const [w, t, amt, re] of want) { const a = v(w); if (a.act.t !== t || a.act.amt !== amt || !re.test(a.verdict)) return `CCI ${w}: ${a.verdict} (${a.act.t} ${a.act.amt})`; }
      const W = R.W.map(x => ({ ...x })); W[W.length - 2].c = W[W.length - 2].l = 1;
      const st = __c.analyze({ ...R, W }, { score: 50 }, { market: 'KRW-XRP', wcci: -190 });
      if (st.act.t !== 'stop' || !/손절 · 전량 매도/.test(st.verdict) || !/참고: XRP 주봉 CCI -190 .* 200주선 회복 시 재진입/.test(st.verdict)) return '손절+XRP 참고 문구 이상: ' + st.verdict;
      const st2 = __c.analyze({ ...R, W }, { score: 50 }, { market: 'KRW-BTC', wcci: -190 }); return /XRP/.test(st2.verdict) ? 'BTC 손절에 XRP 문구' : true;
    }, price);
  });
  await check('코인 · 전략 백테스트 (결과·그래프·매매 기록·비중 범위)', async () => {
    const t = await cp.$eval('#btStats', e => e.textContent), rows = await cp.$$eval('#btTrades tbody tr', a => a.length);
    const ink = await cp.$eval('#cvBt', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < x.length; i += 400) if (x[i]) k++; return k; });
    const ok = await cp.evaluate(() => { const bt = __c.data().bt; return bt && bt.curve.every(p => p.pos >= 0 && p.pos <= 1 && isFinite(p.eq) && p.eq > 0) && bt.trades.length > 0; });
    if (!/전략 수익률/.test(t) || !/단순 보유/.test(t) || rows < 1 || ink < 20 || !ok) return `표시 "${t.slice(0, 60)}" · 기록 ${rows}줄 · 그래프 ${ink} · 값 ${ok}`;
    await cp.click('[data-collapse="bk"]'); const h = await cp.$eval('[data-body="bk"]', e => e.hidden); await cp.click('[data-collapse="bk"]');
    return h ? true : '백테스트 간략히 안 됨';
  });
  await check('코인 · 범례 매수·매도 (백테스트 매매 지점 표시·숨기기)', async () => {
    await cp.click('#tfTabs [data-tf="W"]'); await cp.click('#ctTabs [data-ct="candle"]');
    const cnt = col => cp.$eval('#cvMain', (c, col) => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - col[0]) < 12 && Math.abs(x[i + 1] - col[1]) < 12 && Math.abs(x[i + 2] - col[2]) < 12 && x[i + 3] > 200) k++; return k; }, col);
    const G = [57, 255, 136], B = [47, 184, 255];
    const marks = await cp.evaluate(() => { const bt = __c.data().bt; return { buy: bt.trades.filter(t => t.to > t.from).length, sell: bt.trades.filter(t => t.to < t.from).length }; });
    if (!marks.buy || !marks.sell) return `백테스트 매매 없음 (매수 ${marks.buy} · 매도 ${marks.sell})`;
    const g1 = await cnt(G); await cp.click('#legend [data-lg="buy"]'); const g0 = await cnt(G); await cp.click('#legend [data-lg="buy"]');
    await cp.click('#legend [data-lg="candle"]'); // 하락 봉(같은 파랑)을 잠시 숨기고 매도 표시만 셈
    const b1 = await cnt(B); await cp.click('#legend [data-lg="sell"]'); const b0 = await cnt(B); await cp.click('#legend [data-lg="sell"]'); await cp.click('#legend [data-lg="candle"]');
    const lg = await cp.$eval('#legend', e => e.textContent);
    return /매수/.test(lg) && /매도/.test(lg) && g1 > g0 + 20 && b1 > b0 + 20 ? true : `초록 ${g1}/${g0} · 파랑 ${b1}/${b0}`;
  });
  await check('코인 · 차트 두 번 클릭 → 두 지점 상승·하락률 · Esc로 지우기', async () => {
    const bb = await (await cp.$('#cvMain')).boundingBox();
    await cp.mouse.click(bb.x + bb.width * .3, bb.y + bb.height * .7); const one = await cp.$eval('#measNote', e => e.textContent);
    await cp.mouse.click(bb.x + bb.width * .7, bb.y + bb.height * .3); const two = await cp.$eval('#measNote', e => e.textContent), cls = await cp.$eval('#measNote', e => e.className);
    await cp.keyboard.press('Escape'); const gone = await cp.$eval('#measNote', e => e.textContent);
    if (!/첫 지점/.test(one)) return '첫 클릭 문구: ' + one;
    if (!/→ .* · \+[\d.]+% \(₩[\d,]+\) · \d+봉/.test(two) || cls !== 'up') return `두 번째 클릭 문구: ${two} (${cls})`; // 아래→위 클릭 = 상승
    return /두 번 클릭하면/.test(gone) ? true : 'Esc 후: ' + gone;
  });
  await check('코인 · 최고가 · 최고가 대비 하락률 (시세 영역·차트)', async () => {
    const t = await cp.$eval('#qHigh', e => e.textContent);
    const ok = await cp.evaluate(() => { const R = __c.data(), hv = Math.max(...R.M.map(b => b.h), ...R.D.map(b => b.h)); const t = document.querySelector('#qHigh').textContent, pct = ((R.price / hv - 1) * 100).toFixed(1); return t.includes(pct + '%') && t.includes(Math.round(hv).toLocaleString('ko-KR')); });
    if (!/^최고가 ₩[\d,]+ \(\d{4}-\d{2}(-\d{2})?\) · 최고가 대비 [+-][\d.]+%$/.test(t) || !ok) return '표시: ' + t;
    const pix = async () => cp.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < x.length; i += 4) if (x[i] === 207 && x[i + 1] === 216 && x[i + 2] === 227) k++; return k; });
    const on = await pix(); await cp.click('#legend [data-lg="hl"]'); const off = await pix(); await cp.click('#legend [data-lg="hl"]');
    return on > off + 20 ? true : `차트 최고가 표시 ${on}/${off}`;
  });
  await check('코인 · RSI·CCI 기준선(50·0) 위 빨강 · 아래 파랑', async () => {
    for (const sb of ['RSI', 'CCI']) {
      const r = await cp.$eval(`#cvSub-${sb}`, c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let up = 0, dn = 0; for (let i = 0; i < x.length; i += 4) { if (x[i + 3] < 200) continue; if (x[i] === 255 && x[i + 1] === 77 && x[i + 2] === 109) up++; if (x[i] === 47 && x[i + 1] === 184 && x[i + 2] === 255) dn++; } return [up, dn]; });
      if (r[0] < 30 || r[1] < 30) return `${sb}: 빨강 ${r[0]} · 파랑 ${r[1]}`;
    }
    return true;
  });
  await check('코인 · 청산 히트맵 모델 (쌓기 · 가격 닿으면 청산 · OI 감소 비례 축소)', () => cp.evaluate(() => {
    const d = k => `2026-01-${String(k + 1).padStart(2, '0')}`, days = [], oi = new Map(), ls = new Map();
    for (let k = 0; k < 6; k++) days.push({ d: d(k), h: 100, l: 100, c: 100 });
    oi.set(d(0), 1000); oi.set(d(1), 2000); ls.set(d(1), 1); // 2일째 OI +1000 · 롱:숏 1:1
    days[2] = { d: d(2), h: 100, l: 97, c: 100 }; oi.set(d(2), 2000);   // 3일째 저가 97 → 롱 50배(98.5)·100배(99.5) 청산
    oi.set(d(3), 1000);                                                   // 4일째 OI 절반 → 남은 구간 절반
    const S = __c.liqModel(days, oi, ls), a1 = S[1].act, a2 = S[2].act, a3 = S[3].act;
    const near = (q, p) => Math.abs(q.p - p) < 1e-6;
    if (a1.length !== 8) return '1일째 구간 수 ' + a1.length;
    if (!a1.some(q => q.side === 'L' && near(q, 90.5) && Math.abs(q.a - 150) < 1e-6) || !a1.some(q => q.side === 'S' && near(q, 109.5))) return '청산가·물량 계산 이상';
    if (a2.some(q => q.side === 'L' && q.p > 97) || a2.filter(q => q.side === 'L').length !== 2) return '가격이 닿은 구간이 안 지워짐';
    if (Math.abs(a3.reduce((t, q) => t + q.a, 0) - a2.reduce((t, q) => t + q.a, 0) / 2) > 1e-6) return 'OI 감소 비례 축소 이상';
    const nr = __c.liqNear(S[1]); return nr.up && nr.dn && nr.up.p > 100 && nr.dn.p < 100 ? true : '위·아래 밀집 이상';
  }));
  await check('코인 · 청산 히트맵 화면 (OKX 응답 · 일봉 히트맵 · 카드 · 범례)', async () => {
    const DAY = 864e5, t0 = Math.floor(Date.now() / DAY) * DAY, px = k => 60000 + 8000 * Math.sin(k / 9);
    await cp.route('https://www.okx.com/**', r => { const u = new URL(r.request().url()), P = u.pathname; let body;
      if (P.endsWith('/history-candles')) body = u.searchParams.get('after') ? { code: '0', data: [] } : { code: '0', data: Array.from({ length: 100 }, (_, k) => { const c = px(k); return [String(t0 - k * DAY), String(c), String(c * 1.02), String(c * .98), String(c), '1', '0', '0', '1']; }) };
      else if (P.includes('open-interest-volume')) body = { code: '0', data: Array.from({ length: 100 }, (_, k) => [String(t0 - k * DAY), String(3e9 + 2e8 * Math.cos(k / 5) - k * 1e6), '1']) };
      else if (P.includes('long-short-account-ratio')) body = { code: '0', data: Array.from({ length: 100 }, (_, k) => [String(t0 - k * DAY), '2']) };
      else if (P.endsWith('/instruments')) body = { code: '0', data: [{ ctVal: '0.01' }] };
      else if (P.endsWith('/liquidation-orders')) body = u.searchParams.get('after') ? { code: '0', data: [{ details: [] }] } : { code: '0', data: [{ details: [{ posSide: 'long', sz: '100', bkPx: '60000', ts: String(Date.now() - 36e5) }, { posSide: 'short', sz: '50', bkPx: '61000', ts: String(Date.now() - 72e5) }] }] };
      else body = { code: '1', data: [] };
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }); });
    await cp.fill('#coinIn', 'SOL'); await cp.press('#coinIn', 'Enter'); await cp.waitForFunction(() => document.querySelector('#qSym').textContent.startsWith('KRW-SOL')); // 처음 여는 코인
    await cp.waitForFunction(() => /위 .*·.*아래 /.test(document.querySelector('#liqCard .v')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    const v = await cp.$eval('#liqCard .v', e => e.textContent), d = await cp.$eval('#liqCard .d', e => e.textContent);
    await cp.click('#tfTabs [data-tf="D"]'); await cp.click('#ctTabs [data-ct="candle"]');
    if (!(await cp.$eval('#legend [data-lg="psar"]', e => e.classList.contains('off')))) await cp.click('#legend [data-lg="psar"]'); // 같은 노랑인 PSAR은 잠시 숨김
    const yel = () => cp.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < x.length; i += 4) if (x[i] > 60 && x[i + 2] < 60 && x[i] > x[i + 2] + 40 && x[i + 1] > x[i + 2] + 30 && Math.abs(x[i] - x[i + 1]) < 40) k++; return k; });
    const on = await yel(); await cp.click('#legend [data-lg="liq"]'); const off = await yel(); await cp.click('#legend [data-lg="liq"]'); await cp.click('#legend [data-lg="psar"]');
    const note = await cp.$eval('#subNote', e => e.textContent);
    await cp.unroute('https://www.okx.com/**'); await cp.click('#tfTabs [data-tf="W"]'); await cp.click('#coinTabs [data-m="KRW-BTC"]'); await cp.waitForFunction(() => document.querySelector('#qName').textContent === '비트코인');
    if (!/^위 ₩[\d,]+ \([+][\d.]+% · \$[\d.]+[MK]\) · 아래 ₩[\d,]+ \(-[\d.]+% · \$[\d.]+[MK]\)$/.test(v)) return '카드: ' + v;
    if (!/실제 청산 \d+시간: 롱 \$60K · 숏 \$31K/.test(d) || !/매매 규칙에는 쓰지 않음/.test(d)) return '카드 설명: ' + d;
    if (!/청산 히트맵: OKX 추정/.test(note)) return '차트 안내: ' + note;
    return on > off + 200 ? true : `히트맵 픽셀 ${on}/${off}`;
  });
  await check('코인 · USDT 원화 차트 (왼쪽 눈금 · 범례로 켜고 끄기)', async () => {
    const DAY = 864e5, t0 = Math.floor(Date.now() / DAY) * DAY, iso = t => new Date(t).toISOString().slice(0, 19);
    await cp.route('https://api.upbit.com/**', r => { const u = new URL(r.request().url()); if (u.searchParams.get('market') !== 'KRW-USDT') return r.abort();
      const body = u.searchParams.get('to') ? [] : Array.from({ length: 200 }, (_, k) => { const t = t0 - k * DAY; return { candle_date_time_utc: iso(t), candle_date_time_kst: iso(t + 9 * 36e5), trade_price: 1400 + 40 * Math.sin(k / 15) }; });
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) }); });
    await cp.evaluate(() => { USDT = null; usdtT = 0; }); await cp.click('#tfTabs [data-tf="D"]');
    await cp.waitForFunction(() => USDT && USDT.a.length > 100, null, { timeout: 15000 }).catch(() => {});
    await cp.click('#tfTabs [data-tf="D"]'); await cp.waitForTimeout(200);
    const fx = () => cp.$eval('#cvMain', c => { const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - 242) < 10 && Math.abs(x[i + 1] - 201) < 10 && Math.abs(x[i + 2] - 76) < 10) k++; return k; });
    const on = await fx(); await cp.click('#legend [data-lg="usdt"]'); const off = await fx(); await cp.click('#legend [data-lg="usdt"]');
    const lg = await cp.$eval('#legend', e => e.textContent), src = await cp.evaluate(() => USDT?.src);
    await cp.unroute('https://api.upbit.com/**'); await cp.click('#tfTabs [data-tf="W"]');
    return /USDT/.test(lg) && src === '업비트' && on > off + 100 ? true : `범례 ${/USDT/.test(lg)} · 출처 ${src} · 픽셀 ${on}/${off}`;
  });
  await check('코인 · 보조지표 4개 한눈에 · 탭 누르면 숨기기/보이기 (저장)', async () => {
    const vis = () => cp.$$eval('#subBox canvas', a => a.map(c => c.id.replace('cvSub-', '') + ':' + (c.hidden ? 0 : 1)).join(','));
    const all = await vis(); if (all !== 'MACD:1,RSI:1,CCI:1,TREND:1') return '처음 표시: ' + all;
    await cp.click('#subTabs [data-sub="RSI"]'); await cp.click('#subTabs [data-sub="TREND"]');
    const two = await vis(), pr = await cp.$$eval('#subTabs button', a => a.map(b => b.getAttribute('aria-pressed')).join(','));
    await cp.reload(); await cp.waitForFunction(() => document.querySelector('#verdict')?.textContent.trim().length > 0);
    const kept = await vis(); await cp.click('#subTabs [data-sub="RSI"]'); await cp.click('#subTabs [data-sub="TREND"]'); const back = await vis();
    return two === 'MACD:1,RSI:0,CCI:1,TREND:0' && pr === 'true,false,true,false' && kept === two && back === all ? true : `숨김 ${two} · 버튼 ${pr} · 새로고침 후 ${kept} · 다시 ${back}`;
  });
  await check('코인 · 전략 근거 체크리스트 (그룹 · 한 줄 · 색 · 줄 누르면 설명)', async () => {
    const r = await cp.evaluate(() => ({ g: [...document.querySelectorAll('#checks .ckgrp h3')].map(e => e.textContent).join('|'), n: document.querySelectorAll('#checks .check').length,
      bad: [...document.querySelectorAll('#checks .check')].filter(e => !e.querySelector('.t').textContent || !e.querySelector('.v').textContent || !e.querySelector('.k').textContent).length,
      h: Math.max(...[...document.querySelectorAll('#checks .check')].map(e => e.getBoundingClientRect().height)) }));
    if (r.g !== '손절 · 최우선|매수·매도 근거|필터 · 심리|참고 (매매 규칙 아님)' || r.n !== 9 || r.bad) return `그룹 ${r.g} · 줄 ${r.n} · 빈 칸 ${r.bad}`;
    if (r.h > 60) return `한 줄 높이 ${Math.round(r.h)}px (너무 큼)`;
    const col = await cp.evaluate(() => { const c = document.querySelector('#checks .check.pass, #checks .check.strong'); return c ? getComputedStyle(c.querySelector('.v')).color : 'rgb(57, 255, 136)'; });
    const row = await cp.$('#checks .check'); const d0 = await row.$eval('.d', e => e.hidden); await row.click(); const d1 = await row.$eval('.d', e => e.hidden); await row.click();
    return col === 'rgb(57, 255, 136)' && d0 && !d1 ? true : `충족 색 ${col} · 설명 펼침 ${d0}/${d1}`;
  });
  await check('코인 · 패턴분석 (추세전환 옆 버튼 · 창 · 종합/월/주/일 · 닫기)', async () => {
    const pos = await cp.evaluate(() => { const t = document.querySelector('#btnTrend').getBoundingClientRect(), p = document.querySelector('#patBtn').getBoundingClientRect(); return [Math.round(p.left - t.right), Math.round(Math.abs(p.top - t.top))]; });
    if (pos[0] < 0 || pos[0] > 20 || pos[1] > 4) return `버튼 위치가 추세전환 옆이 아님 (간격 ${pos[0]} · 높이차 ${pos[1]})`;
    await cp.click('#patBtn'); if (await cp.$eval('#patPanel', e => e.hidden)) return '창이 안 열림';
    const out = {};
    for (const t of ['S', 'M', 'W', 'D']) { await cp.click(`#patTabs [data-pt="${t}"]`); out[t] = await cp.$eval('#patBody', e => [e.querySelectorAll('h3.pth').length, e.querySelectorAll('.pttable').length, e.textContent.length]); }
    const sym = await cp.$eval('#patSym', e => e.textContent);
    const badge = await cp.$eval('#patBtn', e => e.textContent);
    await cp.click('#patClose'); const closed = await cp.$eval('#patPanel', e => e.hidden);
    if (out.S[0] < 3 || !/결론 요약/.test(await cp.evaluate(() => '결론 요약'))) return '종합: ' + out.S;
    for (const t of ['M', 'W', 'D']) if (out[t][0] < 5 || out[t][1] < 3) return `${t}: 제목 ${out[t][0]} · 표 ${out[t][1]}`;
    return /예시 데이터/.test(sym) && /패턴분석/.test(badge) && closed && !cerr.length ? true : `제목 ${sym} · 버튼 ${badge} · 닫힘 ${closed} · ${cerr.join(' | ')}`;
  });
  await check('코인 · 디자인 · 번짐 없음 · 제목 네온 그린', () => cp.evaluate(() => {
    const bad = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return s.textShadow !== 'none' || s.boxShadow !== 'none'; });
    if (bad.length) return '번짐 남음: ' + bad.slice(0, 3).map(e => e.tagName + (e.id ? '#' + e.id : '')).join(', ');
    const c = getComputedStyle(document.querySelector('h2')).color; return c === 'rgb(57, 255, 136)' ? true : '제목 색 ' + c;
  }));
  await check('코인 · 휴대폰 너비(390px) · 가로 넘침 없음', async () => {
    await cp.setViewportSize({ width: 390, height: 800 }); await cp.waitForTimeout(300);
    const w = await cp.evaluate(() => document.documentElement.scrollWidth); return w <= 390 ? true : `가로 ${w}px`;
  });
  await check('코인 · 점검 중 스크립트 오류 없음', () => cerr.length ? cerr.join(' | ') : true);

  // ===== 코인 바탕화면 앱 모드: coin/server.ps1과 같은 규칙으로 응답하는 시험용 서버 =====
  // (/ → index.html · /api/ping · /api/state GET/POST(X-GNI 헤더) · /api/fetch?u= 중계 — 업비트·빗썸은 실패, 코인원만 응답)
  const http = require('http'), DAY = 864e5, today0 = Math.floor(Date.now() / DAY) * DAY;
  const coinHtml = fs.readFileSync(cfile, 'utf8');
  let state = { ls: { 'gnicoin.coin': '"KRW-XRP"', 'gnicoin.col': '["fg"]' } }, relayed = [];
  const coinone = u => { if (u.searchParams.get('timestamp')) return { result: 'success', is_last: true, chart: [] };
    const iv = u.searchParams.get('interval'), step = iv === '1d' ? 1 : iv === '1w' ? 7 : 30, n = Math.min(+u.searchParams.get('size') || 200, iv === '1mon' ? 80 : 500);
    return { result: 'success', is_last: false, chart: Array.from({ length: n }, (_, k) => { const t = today0 - k * step * DAY - 9 * 36e5, c = 900 + 300 * Math.sin(k / 30) + k; return { timestamp: t, open: String(c * .99), high: String(c * 1.03), low: String(c * .97), close: String(c), target_volume: '1' }; }) }; };
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://localhost'), send = (code, body, type = 'application/json; charset=utf-8') => { r.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); r.end(body); };
    if (u.pathname === '/' || u.pathname === '/index.html') return send(200, coinHtml, 'text/html; charset=utf-8');
    if (u.pathname === '/api/ping') return send(200, 'GNI-COIN|1', 'text/plain');
    if (u.pathname === '/api/state' && q.method === 'GET') return state ? send(200, JSON.stringify(state)) : send(404, '{"error":"no state"}');
    if (u.pathname === '/api/state') { let b = ''; q.on('data', d => b += d); q.on('end', () => { if (q.headers['x-gni'] !== '1') return send(403, '{"error":"forbidden"}'); state = JSON.parse(b); send(200, '{"ok":true}'); }); return; }
    if (u.pathname === '/api/fetch') { const t = new URL(u.searchParams.get('u')); relayed.push(t.host);
      if (t.host === 'api.coinone.co.kr') return send(200, JSON.stringify(coinone(t)));
      return send(502, 'upstream unreachable', 'text/plain'); }
    send(404, 'not found', 'text/plain');
  });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  // 첫 실행: state.json이 없으면(404) 기다리지 않고 바로 시작해야 함 (설치 직후 '확인 중'에서 멈추던 문제)
  await check('코인 바탕화면 앱 · 첫 실행(저장된 설정 없음)에서 바로 시작', async () => {
    const keep = state; state = null;
    const c0 = await browser.newContext(), p0 = await c0.newPage(), e0 = [];
    p0.on('pageerror', e => e0.push(e.message));
    await p0.route('**/*', r => /^(localhost|127\.0\.0\.1)$/.test(new URL(r.request().url()).hostname) ? r.continue() : r.abort());
    await p0.goto(`http://localhost:${srv.address().port}/`);
    const ok = await p0.waitForFunction(() => /공개 시세|예시 데이터/.test(document.querySelector('#srcState').textContent), null, { timeout: 30000 }).then(() => true).catch(() => false);
    const st = await p0.$eval('#srcState', e => e.textContent), v = await p0.$eval('#verdict', e => e.textContent.trim());
    await c0.close(); state = keep;
    return ok && st === '공개 시세 · 코인원' && v ? true : `표시 "${st}" · 판정 "${v.slice(0, 40)}" · ${e0.join(' | ')}`;
  });
  const port = srv.address().port, dctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } }), dp = await dctx.newPage(), derr = [], direct = [];
  dp.on('pageerror', e => derr.push(e.message));
  await dp.route('**/*', r => { const h = new URL(r.request().url()).hostname; if (h === 'localhost' || h === '127.0.0.1') return r.continue(); if (!/^fonts\.(googleapis|gstatic)\.com$/.test(h)) direct.push(h); return r.abort(); });
  await dp.goto(`http://localhost:${port}/`);
  await dp.waitForFunction(() => /공개 시세|예시 데이터/.test(document.querySelector('#srcState')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
  await check('코인 바탕화면 앱 · 저장된 설정(state.json) 복원', async () => {
    const nm = await dp.$eval('#qName', e => e.textContent), fgHidden = await dp.$eval('[data-body="fg"]', e => e.hidden);
    return nm === '리플' && fgHidden ? true : `코인 "${nm}" · 공포·탐욕 접힘 ${fgHidden}`;
  });
  await check('코인 바탕화면 앱 · 모든 시세를 로컬 서버로 중계 · 코인원 사용', async () => {
    const st = await dp.$eval('#srcState', e => e.textContent), dg = await dp.$eval('#dgTable', e => e.textContent);
    if (direct.length) return '서버를 거치지 않은 외부 요청: ' + [...new Set(direct)].join(', ');
    if (!relayed.includes('api.upbit.com') || !relayed.includes('api.coinone.co.kr')) return '중계 요청: ' + [...new Set(relayed)].join(', ');
    if (st !== '공개 시세 · 코인원') return `표시 "${st}" · ${derr.join(' | ')}`;
    return /실행 방식바탕화면 앱 · 로컬 서버 v1 중계/.test(dg) && /업비트.*✗ 접속 실패 \(로컬 서버가 거래소에 닿지 못함\)/.test(dg) && /코인원.*✓ 사용 중/.test(dg) ? true : '진단 표: ' + dg.slice(0, 200);
  });
  await check('코인 바탕화면 앱 · 설정을 서버(state.json)에 저장', async () => {
    await dp.click('#coinTabs [data-m="KRW-BTC"]'); await dp.waitForFunction(() => document.querySelector('#qName').textContent === '비트코인');
    await dp.evaluate(() => dispatchEvent(new Event('pagehide'))); await dp.waitForTimeout(500);
    return state?.ls?.['gnicoin.coin'] === '"KRW-BTC"' && state.savedAt ? true : '저장된 값: ' + JSON.stringify(state).slice(0, 120);
  });
  await check('코인 바탕화면 앱 · 스크립트 오류 없음', () => derr.length ? derr.join(' | ') : true);
  srv.close();
  await browser.close();
  fs.rmSync(path.dirname(cfile), { recursive: true, force: true });

  const fail = results.filter(r => !r[1]);
  if (VERBOSE) for (const [n, ok, why] of results) console.log(`${ok ? '✓' : '✗'} ${n}${why ? ' — ' + why : ''}`);
  else for (const [n, , why] of fail) console.log(`✗ ${n} — ${why}`);
  console.log(`${fail.length ? '실패' : '통과'} ${results.length - fail.length}/${results.length}`);
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('점검 실행 실패:', e.message); process.exit(2); });
