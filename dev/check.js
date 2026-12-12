// GNI PAPA TRADING LOUNGE (주식) · 자동 점검 (가벼운 버전)
// 사용법: node dev/check.js            (app/index.html 점검 · 코인 앱은 gni-coin-invest 저장소에서 따로 점검)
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
    ['const cache={};', 'const cache={};window.__t={ptFlags:(b,k)=>[...ptFlags(patAnalyze(withInd(b),k)).keys()],patAnalyze:(b,k)=>patAnalyze(withInd(b),k),patSummary:R=>patSummary(R),parseAR:h=>parseAR(h),arTarget:r=>arTarget(r),analyze:b=>analyze(b),bars:()=>cache[cur.sym].bars,resolve:q=>resolve(q),cur:()=>cur&&cur.sym,aggMin:(r,k)=>aggMin(r,k),fcBT:(I,N,F,v)=>fcBacktest(I,N,F,v),findDiv:(I,o,sb)=>findDiv(I,o,sb),bandTrade:(c,d,b,f)=>bandTrade(c,d,b,f),loadExt:i=>loadExt(i),setExt:(e,s)=>setExt(e,s),sesBars:()=>{const I=tfInd();return{n:I.b.length,pre:I.b.filter(b=>b.ses==="pre").length,post:I.b.filter(b=>b.ses==="post").length}},geoRange:()=>geo&&[geo.lo,geo.hi],showExt:e=>showExt(e),parseExt:(j,n)=>parseExt(j,n),bandBT:(D,N,S,ppy)=>bandBT(D,N,S,ppy),geoDv:()=>geo&&geo.dv,gauss:(x,p,n)=>gaussFilt(x,p,n),gcGeo:()=>geo&&geo.gc?{n:geo.gc.mid.length,ok:geo.gc.mid.every((m,i)=>geo.gc.up[i]>=m&&geo.gc.dn[i]<=m),last:geo.gc.mid.at(-1)}:null,gcTrade:(b,c,f)=>{const I={b,c};return gcTrade(I,f,null,252)},order:()=>AREAS.flatMap(a=>layout[a]).join(","),board:()=>[...document.querySelectorAll("#board .bcol")].map(c=>[c.children.length,c.getBoundingClientRect().height]),view:()=>geo&&{pan:geo.pan,last:geo.I.b[geo.I.b.length-1].d,len0:geo.len0,fc:!!geo.fc,meas:meas.length},run:(bars,mode,up,sty,exec)=>{const F=frames(bars);return runStrategy(F,undefined,false,{mode,upSell:up,sty,exec})},todo:async(ports)=>reportTodo(ports,{[cur.sym]:analyze(cache[cur.sym].bars)}),curInfo:()=>cur&&{sym:cur.sym,market:cur.market,name:cur.name},ensureMin:f=>ensureMinute(f),setLive:v=>{cache[cur.sym].live=v},tfNow:()=>tf,clearMin:()=>{for(const k in minCache)delete minCache[k]},tfI:()=>{const I=tfInd();return{n:I.b.length,first:I.b[0].d,last:I.b[I.b.length-1].d,intraday:!!I.intraday}},sigs:()=>geo&&geo.sigs.length,fc:()=>geo&&{F:geo.F,N:geo.N,Nv:geo.Nv,len:geo.fc?geo.fc.mid.length:0,ok:geo.fc?geo.fc.mid.every(v=>isFinite(v)&&v>0)&&geo.fc.up.every((u,k)=>u>geo.fc.mid[k]&&geo.fc.dn[k]<geo.fc.mid[k]):false,ratio:geo.fc?geo.fc.mid[geo.fc.mid.length-1]/geo.fc.start:0,v2:!!(geo.fc&&geo.fc.v2&&geo.fc.u50.every((u,k)=>u>geo.fc.mid[k]&&u<geo.fc.up[k]&&geo.fc.d50[k]>geo.fc.dn[k])),p:geo.fc?geo.fc.pUp:null,start:geo.fc?geo.fc.start:0,last:geo.I.c[geo.I.c.length-1]},kw:()=>({kwQty,kwFracMark,kwRenderTodo,KW,kwOrder,kwTick,kwAutoRun,kwErrTxt}),cycle:S=>patCycle(S),cycleHtml:C=>patCycleHtml(C),bandMiss:()=>{const g=geo;if(!g||!g.tr)return null;const I=g.I,tr=g.tr,c=I.c,P=pullEv(),F=fallEv(),R=retEv(),lo=new Set([...(P?P.ev:[]),...(F?F.ev:[])]),hi=new Set(R?R.ev:[]),m=[];let pl=0,pu=0,nl=0,nu=0;for(let i=g.off;i<I.b.length;i++){const d=tr.dn[i],u=tr.up[i];if(d==null){pl=pu=0;continue}const L=c[i]<=d*1.01?1:0,U=c[i]>=u*.99?1:0;if(L&&!pl){nl++;if(!lo.has(i))m.push("하방 "+I.b[i].d)}if(U&&!pu){nu++;if(!hi.has(i))m.push("상방 "+I.b[i].d)}pl=L;pu=U}return{m,nl,nu,fall:document.querySelectorAll("#ov .fallv").length,pull:document.querySelectorAll("#ov .pullv").length}},sigOne:(h,m)=>sigScanOne(h,m),sigTg:()=>sigTgLines(),lad:r=>sigLadder(r),dblTop:b=>dblTop(withInd(b)).map(e=>[e.i1,e.i2,e.cf,e.end].join("/")),ladStep:(i,o,b)=>ladStep(i,o,b),bandEv:(c,up,dn,curve)=>bandEv({c,b:c.map((_,i)=>({d:i}))},{up,dn,curve},0),pbSig:th=>{const s=pbSignals(curA.W,156,"W",th);return[s.B.size,s.S.size]},nearLines:()=>[document.querySelectorAll("#ov .pullnv").length,document.querySelectorAll("#ov .retnv").length],chartEv:()=>{const g=geo,n=g.I.b.length,o=[];const P=pullEv(),F=fallEv(),R=retEv();for(const[k,E]of[["pull",P],["fall",F],["ret",R]]){const e=E&&E.ev[E.ev.length-1];if(e!=null&&n-1-e<=2)o.push(k+"|"+g.I.b[e].d)}return o.sort()},grp:(b,t,k)=>grpBars(b,t,k),tfName:(t,k)=>tfName(t,k),geoLen:()=>geo&&geo.I.b.length,baseLen:t=>tfBaseInd(t).b.length,liveSym:(s,v)=>{if(cache[s])cache[s].live=v},lqTry:id=>lqFredTry(id),lqFetch:f=>{const k=lqGetCsv;lqGetCsv=f;return k},lqGet:()=>lqData,lqRows:(a,t,r,c)=>lqRows(a,t,r,c),lqOk:c=>lqOk(c),lqSet:d=>{lqData=d;renderLiq()},lkPop:st=>{document.querySelector("#lockPop").hidden=false;lkPopRender(st)},kpCount:(c,N,f)=>kpCount(c,N,f),kpSet:d=>{kpData=d},gnTrade:(...a)=>gnTrade(...a),gnVal:p=>gnVal(p),gnWeek:s=>gnWeek(s),gnNew:()=>gnNew(),gnTg:g=>gnTgLines(g),gnGet:()=>gnPf,gjStat:W=>gjStat(W),kpGet:(s,k,g,L)=>kpGet(s,k,g,L),kpTag:(s,k,o)=>kpTag(s,k,o)};'],
    ['const rec=Math.round(bt.pos*100)', 'const rec=window.__forceRec??Math.round(bt.pos*100)'],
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
  await check('전략 신호 · 판정 문구와 체크리스트(4그룹 18줄 · 매수 첫 줄 500일선)', async () => {
    const v = await page.$eval('#verdict', e => e.textContent.trim());
    const n = await page.$$eval('#checks .ckrow', a => a.length), g = await page.$$eval('#checks .ckgrp', a => a.length), c = await page.$$eval('#checks .ckchip', a => a.length);
    const first = await page.$eval('#checks .ckgrp.buy .ckrow .ckt', e => e.textContent);
    return v && n === 18 && g === 4 && c === 4 && first.startsWith('500일선 터치·이탈') ? true : `문구 "${v}" · 체크리스트 ${n}줄 · 그룹 ${g}개 · 요약 ${c}개 · 매수 첫 줄 "${first}"`;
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

  await check('전략 백테스트 한눈에 · 안정형/공격형/보유 카드 · 세 선 · 자세히 접힘', async () => {
    const r = await page.evaluate(() => { const S = document.querySelector('#btSimple'); return { cards: [...S.querySelectorAll('.pbbig')].map(e => e.textContent), names: [...S.querySelectorAll('.pbct')].map(e => e.textContent).join('|'), lines: S.querySelectorAll('svg polyline').length, head: (S.querySelector('.pbhead') || {}).textContent || '', rec: /지금 권장 비중 \d+%/.test(S.textContent), more: document.querySelector('#btMore').open }; });
    return r.cards.length === 3 && r.lines === 3 && /안정형 \(사용 중\)\|공격형\|단순 보유/.test(r.names) && /좋았어요|비슷했어요/.test(r.head) && r.rec && !r.more && r.cards.every(t => /^[+-]\d+\.\d%$/.test(t)) ? true : '한눈에 보기 이상 ' + JSON.stringify(r);
  });

  // 5-3. 패널 설명: 번호 목록(.pnote)으로 정리 · 핵심 단어 네온 그린
  await check('패널 설명 · 번호 목록 정리', () => page.evaluate(() => {
    const ids = ['btNote'];
    for (const id of ids) { const ol = document.querySelector('#' + id + ' ol.pnote'); if (!ol) return id + ' 번호 목록 없음'; }
    if (document.querySelector('section[data-sec="tc"], #tcTable, #tcSum')) return '추세전환 터치·이탈 통계가 남아 있음 (2026-12-07 삭제)';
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
  await check('종목 검색 · 목록에 없는 코드가 이름 일부로 다른 종목이 되지 않음 (ANT → 팔란티어 오류) · 최근 상장 앤트로픽', () => page.evaluate(() => {
    const ok = [['ant', 'ANT'], ['ANT', 'ANT'], ['앤트로픽', 'ANT'], ['엔트로픽', 'ANT'], ['tesla', 'TSLA'], ['palantir', 'PLTR'], ['팔란티어', 'PLTR']];
    for (const [q, want] of ok) { const r = __t.resolve(q); if (!r || r.sym !== want) return `${q} → ${r && r.sym} (기대 ${want})`; }
    for (const q of ['pal', 'micr', 'zzqq']) { const r = __t.resolve(q); if (r && ['PLTR', 'MSFT'].includes(r.sym)) return `${q} → ${r.sym} (다른 종목으로 바뀜)`; if (r && r.known) return `${q} 를 아는 종목으로 처리`; }
    return true;
  }));

  await check('종목 번호만 넣어도 종목명 표시 (458730 → TIGER 미국배당다우존스)', async () => {
    await page.evaluate(() => { window.__krNameMock = async c => c === '458730' ? 'TIGER 미국배당다우존스' : c === '0091C0' ? '새 ETF 예시' : null; });
    await page.fill('#q', '458730'); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled, null, { timeout: 15000 }); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ cur: __t.cur(), info: __t.curInfo(), box: document.querySelector('#q').value, title: document.body.textContent.includes('TIGER 미국배당다우존스'), learned: __t.resolve('TIGER 미국배당다우존스') }));
    const k = await page.evaluate(() => __t.resolve('0091c0'));
    await page.evaluate(() => { delete window.__krNameMock; });
    if (r.cur !== '458730' || r.info.name !== 'TIGER 미국배당다우존스' || r.box !== 'TIGER 미국배당다우존스' || !r.title) return '종목명 표시 이상 ' + JSON.stringify(r);
    if (!r.learned || r.learned.sym !== '458730') return '한 번 찾은 이름 기억 안 됨';
    if (!k || k.market !== 'KR' || k.sym !== '0091C0') return '새 형식 번호 인식 이상 ' + JSON.stringify(k);
    return true;
  });

  await check('종목 검색 · 없는 종목 안내 · 변환 안내', async () => {
    const before = await page.evaluate(() => __t.cur());
    await page.fill('#q', '없는종목입니다'); await page.click('#btnQuery'); await page.waitForTimeout(300);
    const m1 = await page.$eval('#qMsg', e => [e.hidden, e.textContent, getComputedStyle(e).color]);
    if (m1[0] || !m1[1].includes('없는 종목이라 조회가 안 됩니다') || m1[2] !== 'rgb(255, 51, 85)') return '없는 종목 안내 이상: ' + m1.join(' / ');
    if (await page.evaluate(() => __t.cur()) !== before) return '없는 종목인데 화면 종목이 바뀜';
    await page.fill('#q', 'ZZZZQ'); await page.click('#btnQuery'); await page.waitForFunction(() => !document.querySelector('#btnQuery').disabled);
    const m2 = await page.$eval('#qMsg', e => e.textContent); if (!m2.includes('없는 종목이라 조회가 안 됩니다')) return '없는 영문 티커 안내 이상: ' + m2;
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
    r = await go('없는회사이름'); if (!r[1].includes('없는 종목이라 조회가 안 됩니다')) return '검색 결과 없음 안내 → ' + r.join(' / ');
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
    if (await vis() !== 'MACD+,RSI+,CCI+,TREND+,SUP+') return '처음에 5개가 다 안 보임: ' + await vis();
    await page.click('#subTabs [data-sub="RSI"]'); await page.waitForTimeout(60); if (await vis() !== 'MACD+,RSI-,CCI+,TREND+,SUP+' || await page.$eval('#subTabs [data-sub="RSI"]', e => e.getAttribute('aria-pressed')) !== 'false') return '눌러도 안 숨겨짐';
    await page.click('#subTabs [data-sub="RSI"]'); await page.waitForTimeout(60); if (await vis() !== 'MACD+,RSI+,CCI+,TREND+,SUP+') return '다시 눌러도 안 보임';
    await page.waitForTimeout(150); const sp = await page.evaluate(() => { const c = document.querySelector('.subbox[data-s="SUP"] .cvs'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let y = 0, cy = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] < 90 && d[i + 1] > 230 && d[i + 2] > 110 && d[i + 2] < 170) y++; if (d[i] > 240 && d[i + 1] > 210 && d[i + 2] < 110) cy++; } return [y, cy]; });
    if (!(sp[0] > 50 && sp[1] > 50)) return '외국인(그린)·개인(노랑) 보유 비중 선이 안 보임 ' + sp;
    const sv = await page.evaluate(() => { const b = document.querySelector('.subbox[data-s="SUP"]'); if (!b._sup) return null; const C = b._sup.C, n = C.buy.length - 1; return [b._sup.fD.filter(v => v != null).length, b._sup.pD.filter(v => v != null).length, C.buy[n]]; });
    return sv && sv[0] > 20 && sv[1] > 20 && sv[2] >= 0 && sv[2] <= 100 ? true : '보유 비중·매수 점수 계산 이상 ' + JSON.stringify(sv);
  });

  // 6-10. 향후 예상 경로 (곡선추세 연장 + 완만화, 보이는 기간의 20%, 범례로 켜고 끄기)
  await check('차트 · 향후 예상 경로 점선', async () => {
    for (const t of ['D', 'W', 'M']) {
      await page.click(`#tfTabs [data-tf="${t}"]`); await page.waitForTimeout(120);
      const f = await page.evaluate(() => __t.fc());
      if (f.len !== Math.max(3, Math.round(f.Nv * .2)) || f.N !== f.Nv + f.F || !f.ok) return `${t}: ${JSON.stringify(f)}`;
      if (f.ratio < .3 || f.ratio > 3) return `${t}: 예상 끝값이 비현실적 (시작 대비 ${f.ratio.toFixed(2)}배)`;
      if (!f.v2 || !(f.p > 0 && f.p < 1) || Math.abs(f.start / f.last - 1) > .2) return `${t}: 새 예상선(현재가 출발·50/95% 범위·상승 확률) 이상 ${JSON.stringify(f)}`;
    }
    await page.click('#chartLegend [data-lg="fc"]'); await page.waitForTimeout(120);
    const off = await page.evaluate(() => __t.fc()); await page.click('#chartLegend [data-lg="fc"]'); await page.waitForTimeout(120);
    const on = await page.evaluate(() => __t.fc());
    return off.len === 0 && off.N === off.Nv && on.len > 0 ? true : `범례 켜기/끄기 이상: 끔 ${JSON.stringify(off)} · 켬 ${JSON.stringify(on)}`;
  });

  // 6-11. 예상 경로 백테스트: 계산 정확성(꾸준히 오르는 가짜 주가) · 표 3줄 · 설명
  await check('예상 경로 백테스트', async () => {
    const r = await page.evaluate(() => { const b = []; for (let i = 0; i < 400; i++) { const c = 100 * Math.exp(i * .002) * (1 + .01 * Math.sin(i * 1.7)); b.push({ d: '2020-01-01', c }); }
      const I = { b, c: b.map(x => x.c) }; const up = __t.fcBT(I, 120, 24), up2 = __t.fcBT(I, 120, 24, 1);
      const b2 = b.slice(0, 100); const short = __t.fcBT({ b: b2, c: b2.map(x => x.c) }, 120, 24); return { up, up2, short }; });
    if (!r.up.ok || r.up.dir < 95 || r.up.err > 3 || r.up.inb < 90 || r.up.cnt < 40) return '꾸준히 오르는 주가인데 결과 이상: ' + JSON.stringify(r.up);
    if (!r.up2.ok || r.up2.dir < 95 || r.up2.err > 3 || r.up2.inb < 90) return '새 예상선: 꾸준히 오르는 주가인데 결과 이상: ' + JSON.stringify(r.up2);
    if (r.short.ok) return '이력이 부족한데 결과가 나옴';
    const rows = await page.$$eval('#fbTable tbody tr', a => a.map(e => e.textContent));
    if (rows.length !== 6) return `표 ${rows.length}줄`;
    if (!/방향 적중/.test(await page.$eval('#fbSum', e => e.textContent)) && rows.every(x => !x.includes('이력 부족'))) return '요약 없음';
    const bl = await page.evaluate(() => [...document.querySelectorAll('#fbTable tbody tr:not(.ref)')].filter(tr => tr.children.length > 3).map(tr => { const e = tr.lastElementChild.firstElementChild, v = parseFloat(e.textContent), cs = getComputedStyle(e);
      return [v, cs.animationName, cs.color]; }));
    for (const [v, an, col] of bl) { if (v >= 50 && (an !== 'gniBlink' || col !== 'rgb(57, 255, 136)')) return `신뢰율 ${v}%인데 초록 깜빡임 아님`; if (v < 50 && an === 'gniBlink') return `신뢰율 ${v}%인데 깜빡임`; }
    const one = await page.evaluate(() => { const b = []; for (let i = 0; i < 400; i++) { const c = 100 * Math.exp(i * .002) * (1 + .01 * Math.sin(i * 1.7)); b.push({ d: '2020-01-01', c }); } return __t.fcBT({ b, c: b.map(x => x.c) }, 120, 24).beat; });
    if (!(one >= 50)) return '꾸준히 오르는 주가인데 신뢰율 ' + one;
    return (await page.$$eval('#fbNote li', a => a.length)) === 4 ? true : '설명 줄 수 이상';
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
    if (g !== '봉,신호,가격,선,추세,예상·환율,지수') return '묶음: ' + g;
    if (document.querySelector('#chartLegend [data-lg="ma20"],#chartLegend [data-lg="trt"]')) return 'MA20·매매용 상·하한 범례가 남아 있음';
    if (!document.querySelector('#chartLegend [data-lg="psar"]')) return 'PSAR 범례 없음';
    if (document.querySelectorAll('#chartLegend span[data-lg]').length !== 29) return '범례 항목 수 ' + document.querySelectorAll('#chartLegend span[data-lg]').length;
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
    const up = '추세전환 상방 터치·이탈 (최우선)', f1 = na1.filter(x => x !== up), f2 = na2.filter(x => x !== up);
    if (!na1.includes(up)) return '상방 매도 기본 꺼짐인데 사용 안 함 표시가 없음';
    if (f1.join(',') !== '일봉 MACD 바닥,월봉 MACD,주봉 MACD 필터,주봉 고점 둔화 축소') return '역추세형 사용 안 함 줄: ' + na1.join(',');
    if (f2.join(',') !== 'MACD 역추세 분할 매수,MACD 역추세 분할 매도') return '확인형 사용 안 함 줄: ' + na2.join(',');
    return cmp === 6 ? true : `백테스트 비교 ${cmp}줄 (유형 3 + 방식 3)`;
  });

  // 6-13b. 전략 유형: 안정형(기본) · 공격형 · 예전 전략 비교 (2026-11-16 실제 시세 실험 반영)
  await check('전략 유형 · 안정형/공격형', async () => {
    const r = await page.evaluate(() => { const b = __t.bars(), g = __t.run(b, 'conf', false, 'g'), h = __t.run(b, 'conf', false, 'h'), o = __t.run(b, 'conf', true, 'old');
      const has = (x, re) => x.log.some(l => re.test(l.act || ''));
      return { eg: g.expo, eh: h.expo, eo: o.expo, fill: has(g, /기본 비중 채움/), s200: has(g, /200일선 −5% 이탈/), oFill: has(o, /기본 비중 채움|200일선 −5%/), hPk: has(h, /주봉 고점 둔화|RSI 과열 익절/), floor: g.today.lt.floor <= 100 && h.today.lt.floor <= 100 }; });
    if (!(r.eg > r.eo) || !(r.eh >= r.eg)) return `평균 비중 순서 이상: 예전 ${r.eo.toFixed(2)} · 안정 ${r.eg.toFixed(2)} · 공격 ${r.eh.toFixed(2)}`;
    if (!r.fill) return '안정형에 기본 비중 채움 매매가 없음'; if (r.oFill) return '예전 전략에 새 규칙이 섞임'; if (r.hPk) return '공격형에 고점 축소·RSI 익절이 섞임'; if (!r.floor) return '기본 비중이 100%를 넘음';
    const d0 = await page.evaluate(() => [document.querySelector('#styTabs [data-sty="g"]').getAttribute('aria-pressed'), document.querySelector('#btnUpSell').getAttribute('aria-pressed')]);
    if (d0.join() !== 'true,false') return '기본값 이상 (안정형 · 상방 매도 꺼짐이어야 함): ' + d0.join();
    await page.click('#styTabs [data-sty="h"]'); await page.waitForTimeout(250);
    const me = await page.$$eval('#btStats .cmp.me em', a => a.map(e => e.textContent).join('|')), all = await page.$eval('#btStats', e => e.textContent);
    await page.click('#styTabs [data-sty="g"]'); await page.waitForTimeout(250);
    if (!/공격형 \(사용 중\)/.test(me)) return '공격형 선택이 백테스트에 반영 안 됨: ' + me;
    return /안정형/.test(all) && /예전 전략/.test(all) ? true : '유형 비교 줄 없음';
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
    await page.click('#bkTabs [data-g="bb"]').catch(() => {}); await page.evaluate(() => { const d = document.querySelector('.gpane[data-pane="bb"] details.pbmore'); if (d) d.open = true; });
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
    await page.click('#bkTabs [data-g="bb"]').catch(() => {}); await page.evaluate(() => { const d = document.querySelector('.gpane[data-pane="bb"] details.pbmore'); if (d) d.open = true; });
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
      for (const [g, ks] of [['bk', ['bt', 'bb', 'fb']], ['scan', ['wl', 'fg']]]) for (const k of ks) { document.querySelector(`#${g}Tabs [data-g="${k}"]`).click(); out[g + k] = ks.map(vis).join(); }
      document.querySelector('#bkTabs [data-g="bt"]').click(); document.querySelector('#scanTabs [data-g="wl"]').click();
      const pos = document.querySelector('section[data-sec="pos"]');
      return { out, pos: !!pos && !pos.querySelector('#tgtPct') && !!pos.querySelector('#mtQty'), old: ['bt', 'fb', 'bb', 'sc', 'wl', 'tgt', 'sim', 'dg', 'nw', 'memo', 'fg'].filter(k => document.querySelector(`section[data-sec="${k}"]`)) };
    });
    const want = { bkbt: 'true,false,false', bkbb: 'false,true,false', bkfb: 'false,false,true', scanwl: 'true,false', scanfg: 'false,true' };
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

  // 6-19g. 백테스트 · 눌림 매수 (상승추세 눌림 일·주·월봉 성적)
  await check('백테스트 · 눌림 매수 탭', async () => {
    await page.click('#bkTabs [data-g="pb"]'); await page.waitForTimeout(400);
    const r = await page.evaluate(() => ({ rows: [...document.querySelectorAll('#pbTable tbody tr')].map(t => t.textContent), ck: [...document.querySelectorAll('#checks .ckt')].some(e => e.textContent.startsWith('상승추세 눌림 (곡선 상승')) }));
    await page.click('#bkTabs [data-g="bt"]');
    const g = ['일봉', '주봉', '월봉'].every(k => r.rows.some(t => t.startsWith(k)));
    if (!g || !r.rows.some(t => t.startsWith('눌림 매수 · 차트 세로선')) || !r.rows.some(t => t.startsWith('눌림 매수 · 그날 기준')) || !r.rows.some(t => t.startsWith('평소'))) return '표 이상: ' + r.rows.slice(0, 4).join(' / ');
    if (!r.ck) return '체크리스트 줄 없음';
    const av = await page.$eval('#pbTable .pbavg', e => getComputedStyle(e).color); if (av !== 'rgb(57, 255, 136)') return '평균 수익 색 ' + av;
    await page.click('#tfTabs [data-tf="D"]'); await page.waitForTimeout(200);
    const pv = await page.evaluate(() => [...document.querySelectorAll('#ov line.pullv')].map(l => l.getAttribute('stroke')));
    const sv = await page.$$eval('.subbox[data-s="TREND"] .dvs line.pullv', a => a.length), mv = await page.$$eval('#ov line.pullv:not(.pullt)', a => a.length); if (sv !== mv) return `보조 차트(추세전환) 눌림 세로선 ${sv}개 · 위 차트 ${mv}개`;
    if (!pv.length || pv.some(c => !/#39ff88/i.test(c))) return '차트 눌림 세로선 이상: ' + pv.slice(0, 2).join(',');
    await page.click('#chartLegend [data-lg="pull"]'); const off = await page.$$eval('#ov line.pullv, .dvs line.pullv', a => a.length); await page.click('#chartLegend [data-lg="pull"]');
    return off === 0 ? true : '범례로 꺼도 세로선이 남음';
  });

  // 6-19h. 종목명 아래 줄: 시총·배당·운용보수·영업이익 (웹 미리보기는 예시 안내)
  await check('종목명 아래 · 기본 정보 줄', async () => {
    const q = await page.textContent('#qSym');
    if (/Yahoo|휴장|마지막 봉|마지막 거래일/.test(q)) return '예전 내용이 남아 있음: ' + q;
    return /예시 데이터/.test(q) && /시총·배당·실적은 바탕화면 앱에서/.test(q) ? true : '내용 이상: ' + q;
  });

  // 6-19i. 추세전환 보조 차트: 상승 가속·둔화 / 하락 가속·둔화 표시
  await check('추세전환 · 가속·둔화 표시', async () => {
    const el = await page.$('.subbox[data-s="TREND"] .cvs'); await el.scrollIntoViewIfNeeded(); const bb = await el.boundingBox();
    await page.mouse.move(bb.x + bb.width * .7, bb.y + bb.height * .5); await page.waitForTimeout(80);
    const v = await page.$eval('.subbox[data-s="TREND"] .vval', e => e.textContent); await page.mouse.move(2, 2);
    return /(상승|하락) (가속|둔화)/.test(v) ? true : '마우스 값에 상태 없음: ' + v;
  });

  // 6-19j. 자금 흐름 패널: 섹터·테마·규모·국내 순위표 + 회전 지도
  await check('자금 흐름 · 순위표 · 회전 지도', async () => {
    await page.waitForFunction(() => document.querySelectorAll('#flBody tr[data-fl-sym]').length > 0, null, { timeout: 15000 }).catch(() => {});
    const res = {};
    for (const [k, n] of [['sec', 12], ['thm', 14], ['size', 6], ['kr', 14]]) {
      await page.click(`#flTabs [data-fl="${k}"]`); await page.waitForTimeout(60);
      const r = await page.evaluate(() => ({ rows: document.querySelectorAll('#flBody tr[data-fl-sym]').length, dots: [...document.querySelectorAll('#flBody tr[data-fl-sym]')].filter(e => /linear-gradient/.test(e.getAttribute('style') || '')).length, sum: (document.querySelector('#flBody .flsum') || {}).textContent || '' }));
      if (r.rows !== n || r.dots !== n || !/돈이 들어오는 곳/.test(r.sum)) return `${k}: 줄 ${r.rows} · 막대 ${r.dots} (기대 ${n}) · 도넛`;
    }
    await page.click('#flPer [data-p="w1"]'); const sel = await page.$$eval('#flBody td.flsel', a => a.length); await page.click('#flPer [data-p="m1"]'); await page.click('#flTabs [data-fl="sec"]');
    if (sel !== 14) return '정렬 기간 표시 이상 ' + sel;
    const jd = await page.evaluate(() => ({ mood: !!document.querySelector('#flBody .flmood b'), sc: [...document.querySelectorAll('#flBody .flscore')].map(e => +e.textContent), act: document.querySelectorAll('#flBody .flact').length, sp: document.querySelectorAll('#flBody svg.flsp polyline').length }));
    if (!jd.mood || jd.sc.length !== 12 || jd.sc.some(v => !(v >= 0 && v <= 100)) || jd.act !== 12 || jd.sp < 10) return '시장 성격·힘 점수·판단·흐름선 이상 ' + JSON.stringify(jd);
    const ld = await page.evaluate(() => { const b = document.querySelector('#flBody tr.fllead td'); return [!!b, b ? getComputedStyle(b).animationDuration : '', !document.querySelector('#flBody .fldonut')]; });
    if (!ld[2]) return '도넛이 남아 있음'; if (ld[0] && ld[1] !== '3.6s') return '대표 주도 깜빡임 속도 이상 ' + ld[1];
    const a0 = await page.textContent('#flBody .flalpha b'); await page.click('#flBody [data-fla="1"]'); const a1 = await page.textContent('#flBody .flalpha b'); await page.click('#flBody [data-fla="-1"]');
    if (parseInt(a1) !== parseInt(a0) + 5) return `막대 농도 조절 이상 ${a0} → ${a1}`;
    const nc = await page.evaluate(() => [...document.querySelectorAll('#flBody tr[data-fl-sym]')].every(tr => { const q = tr.querySelector('.flq').textContent, c = getComputedStyle(tr.querySelector('.fln')).color; return c === { '주도': 'rgb(57, 255, 136)', '약화': 'rgb(255, 225, 77)', '소외': 'rgb(255, 51, 85)', '회복': 'rgb(47, 184, 255)' }[q]; })); if (!nc) return '섹터 이름 색이 단계 색과 다름';
    for (const k of ['thm', 'size']) { await page.click(`#flTabs [data-fl="${k}"]`); const b = await page.$('#flBody .fltable [data-act="add"]'); if (!b) return `${k}: 관심 추가 버튼 없음`; await b.click(); if (!/관심종목|이미/.test(await page.textContent('#toast'))) return `${k}: 관심 추가 안 됨`; }
    await page.click('#flTabs [data-fl="sec"]');
    const pk = await page.$$eval('#flPicks .flpick', a => a.length);
    const fr = await page.evaluate(() => { const li = [...document.querySelectorAll('#flPicks li')]; return [li.length, li.filter(e => (e.querySelector('.flfrom') || {}).textContent).length]; }); if (fr[0] && fr[0] !== fr[1]) return `대표 종목 ${fr[0]}개 중 섹터 표시 ${fr[1]}개`; if (pk !== 4) return `단계별 대표 칸 ${pk}개 (기대 4)`;
    return /예시 데이터/.test(await page.textContent('#flSrc')) ? true : '예시 데이터 표시 없음';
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
      const total = b.reduce((a, x) => a + x[0], 0); if (total !== 6) return `${w}px: 패널 ${total}개`;
      const hs = b.map(x => x[1]), gap = Math.max(...hs) - Math.min(...hs), big = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#board .bcol > section')].map(e => e.offsetHeight))); /* 가장 큰 패널 (백테스트가 한눈에 보기로 줄어 다른 패널이 더 클 수 있음) */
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
    await page.click('[data-coltitle=\"mk\"]'); const hid = await page.$eval('#mkGrid', e => e.hidden); await page.click('[data-coltitle=\"mk\"]');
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
    await page.click('[data-coltitle=\"ar\"]'); const hid = await page.$eval('#arGrid', e => e.hidden); await page.click('[data-coltitle=\"ar\"]');
    return hid ? true : '간략히 안 됨';
  });

  // 6-23c. 패턴분석 창: 시기별 · 연속 하락·상승 · 신호 성적표 · 닮은꼴 · 눌림 폭 + 결론 요약 (예시 데이터 + 계산 확인용 가상 시세)
  await check('패턴분석 · 계산', async () => {
    return await page.evaluate(() => {
      const mk = (cs, d0) => cs.map((c, i) => { const d = new Date(d0); d.setMonth(d.getMonth() + i); const s = d.toISOString().slice(0, 10); return { d: s, o: c, h: c * 1.01, l: c * .99, c, v: 1 }; });
      // 1월만 +5%, 나머지 달 -1% (10년)
      const cs = [100]; for (let i = 1; i < 300; i++) { const m = (i % 12); cs.push(cs[i - 1] * (m === 0 ? 1.05 : .99)); }
      const r = __t.patAnalyze(mk(cs, '2001-01-15'), 'M'); if (!r.ok) return '분석 안 됨';
      const jan = r.season.find(x => x.lab === '1월'), feb = r.season.find(x => x.lab === '2월');
      if (!jan || jan.up !== 100 || Math.abs(jan.avg - 5) > .01) return '시기별(1월) 계산 이상 ' + JSON.stringify(jan);
      if (!feb || feb.up !== 0 || Math.abs(feb.avg + 1) > .01) return '시기별(2월) 계산 이상';
      // 11번 연속 하락 → 1월 상승: 11연속 하락은 5까지만 표시, 5연속 하락 뒤 다음 봉은 항상 하락(6번째)
      const s5 = r.streak.find(x => x.side === 'dn' && x.s === 5); if (!s5 || s5.r[0].up !== 0) return '연속 하락 계산 이상';
      if (r.sig.length !== 14 || r.sig.filter(x => x.side === 'buy').length !== 7) return '신호 성적표 줄 수 이상'; /* 월봉 = 쌍봉 줄 추가 (2026-12-05) */
      // 눌림: 100→110→99(-10%)→120→96(-20%)→130 (일봉 6% 기준)
      const path = [100, 105, 110, 104, 99, 105, 112, 120, 110, 96, 104, 115, 130], ds = []; for (const v of path) for (let k = 0; k < 5; k++) ds.push(v);
      const day = (cs2) => cs2.map((c, i) => { const d = new Date('2020-01-01'); d.setDate(d.getDate() + i); return { d: d.toISOString().slice(0, 10), o: c, h: c, l: c, c, v: 1 }; });
      const p = __t.patAnalyze(day(ds), 'D').pull; if (p.cnt !== 2 || Math.abs(p.med * 100 + 15) > .01 || Math.abs(p.max * 100 + 20) > .01) return '눌림 폭 계산 이상 ' + JSON.stringify(p);
      const S = __t.patSummary({ M: r }); if (!S.items.some(x => /1월/.test(x.t))) return '결론 요약에 강한 달이 없음';
      if (!S.sug.some(x => /1월/.test(x.t))) return '고도화 제안에 강한 달이 없음';
      if (!jan.ok || !jan.v || !(jan.v.eA > 0 && jan.v.eB > 0)) return '앞·뒤 기간 검증 계산 이상 ' + JSON.stringify(jan.v);
      // 앞 절반에서만 1월이 강한 경우 → 검증 실패(우연일 수 있음)
      const c2 = [100]; for (let i = 1; i < 300; i++) c2.push(c2[i - 1] * ((i % 12) === 0 && i < 150 ? 1.05 : (i % 2 ? 1.01 : .99)));
      const j2 = __t.patAnalyze(mk(c2, '2001-01-15'), 'M').season.find(x => x.lab === '1월'); if (j2.ok) return '한쪽 기간에서만 통한 패턴이 검증됨으로 처리됨';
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
      if (r.tb < 4 || r.sig !== (t === 'D' ? 15 : t === 'M' ? 14 : 13)) return `${t}: 표 ${r.tb}개 · 신호 ${r.sig}줄`;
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
      for (let i = 0; i < 300; i++) { const d = new Date(2001, i, 15); if (i) cs.push(cs[i - 1] * (d.getMonth() + 1 === nowM ? 1.05 : .99)); bars.push({ d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-15`, o: cs[i], h: cs[i] * 1.01, l: cs[i] * .99, c: cs[i], v: 1 }); }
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

  await check('차트 범례 · 현재환율 / 3년 평균환율 나눠 표시', async () => {
    const r0 = await page.evaluate(() => [document.querySelector('#chartLegend [data-lg="fx"]')?.textContent, document.querySelector('#chartLegend [data-lg="fxavg"]')?.classList.contains('off')]);
    if (r0[0] !== '현재환율' || r0[1] !== true) return '범례 이상 ' + JSON.stringify(r0);
    const px = () => page.evaluate(() => { const c = document.querySelector('#cvMain'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 248 && d[i + 1] > 248 && d[i + 2] > 248) n++; return n; });
    const a = await px(); await page.click('#chartLegend [data-lg="fxavg"]'); await page.waitForTimeout(500); const b = await px(); await page.click('#chartLegend [data-lg="fxavg"]'); await page.waitForTimeout(100);
    return b > a + 100 ? true : `3년 평균선이 안 보임 (${a} → ${b})`;
  });

  await check('차트 범례 · 지수 비교선 4개 (처음엔 꺼짐 · 켜면 그려짐)', async () => {
    const r0 = await page.evaluate(() => ['ix_ks', 'ix_nq', 'ix_dj', 'ix_sp'].map(k => { const e = document.querySelector(`#chartLegend [data-lg="${k}"]`); return e ? e.classList.contains('off') : null; }));
    if (r0.some(v => v !== true)) return '처음 상태 이상 ' + JSON.stringify(r0);
    const px = () => page.evaluate(() => { const c = document.querySelector('#cvMain'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 30 && d[i + 1] > 200 && d[i + 2] > 230) n++; return n; });
    const a = await px(); await page.click('#chartLegend [data-lg="ix_ks"]'); await page.waitForTimeout(400); const b = await px();
    await page.click('#chartLegend [data-lg="ix_ks"]'); await page.waitForTimeout(100);
    return b > a + 50 ? true : `코스피 선이 안 보임 (${a} → ${b})`;
  });

  await check('다른 선 차트 · 메인 봉 빼고 2개 · 선차트·곡선추세 · 같은 날짜 십자선·고정 · 이름 누르면 메인으로', async () => {
    await (await page.$('.mtfrow')).scrollIntoViewIfNeeded(); await page.waitForTimeout(80);
    const main = await page.$eval('#tfTabs [aria-pressed="true"]', e => e.dataset.tf);
    const r = await page.evaluate(() => { const bs = [...document.querySelectorAll('.mtfbox')].filter(b => !b.hidden), rc = bs.map(b => b.getBoundingClientRect()); return { vis: bs.map(b => b.dataset.mtf).join(''), vert: rc.length === 2 && rc[0].top < rc[1].top, violet: bs.map(b => { const c = b.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 160) < 12 && Math.abs(d[i + 1] - 124) < 12 && d[i + 2] > 240) n++; return n > 150; }).every(Boolean), h: rc[0] ? Math.round(rc[0].height) : 0 }; });
    if (r.vis.includes(main) || r.vis.length !== 2 || !r.vert || !r.violet || r.h < 280) return `표시 이상 (메인 ${main}) ` + JSON.stringify(r);
    const cv = await (await page.$('.mtfbox:not([hidden]) canvas')).boundingBox(); await page.mouse.move(cv.x + cv.width * .5, cv.y + 60); await page.waitForTimeout(60);
    const v = await page.evaluate(() => [...document.querySelectorAll('.mtfbox:not([hidden]) .mtfv')].map(e => e.hidden ? null : Math.round(parseFloat(e.style.left))));
    if (v.some(x => x == null) || Math.max(...v) - Math.min(...v) > 1) return '세로선 연동 이상 ' + v;
    await page.mouse.click(cv.x + cv.width * .65, cv.y + 200); await page.mouse.move(cv.x + cv.width * .65, cv.y - 30); await page.waitForTimeout(60);
    const fx = await page.evaluate(() => [...document.querySelectorAll('.mtfbox:not([hidden]) .mtfv')].filter(e => !e.hidden && e.classList.contains('fix')).length);
    if (fx !== 2) return '클릭 고정 안 됨 ' + fx;
    await page.mouse.click(cv.x + cv.width * .85, cv.y + 80); await page.waitForTimeout(60);
    const ml = await page.evaluate(() => { const l = document.querySelector('.mtfbox:not([hidden]) .mtflab'); return l ? l.textContent : ''; }), mc = await page.evaluate(() => document.querySelectorAll('.mtfbox:not([hidden]) .mtfsvg circle').length);
    if (!/▲ 상승/.test(ml) || !/%/.test(ml) || !/봉/.test(ml) || mc !== 2) return '두 지점 측정 이상 ' + ml + ' · 점 ' + mc;
    await page.keyboard.press('Escape'); await page.waitForTimeout(40);
    if (await page.$('.mtflab')) return 'Esc로 측정이 안 지워짐';
    const zl0 = await page.textContent('#mtfZl'); await page.click('[data-mtfz="1"]'); await page.waitForTimeout(80); const zl1 = await page.textContent('#mtfZl'); await page.click('[data-mtfz="-1"]'); await page.click('[data-mtfz="-1"]'); await page.waitForTimeout(80); const zl2 = await page.textContent('#mtfZl'); await page.click('#mtfZl'); await page.waitForTimeout(80); const zl3 = await page.textContent('#mtfZl');
    const ly = () => page.evaluate(() => { const c = document.querySelector('.mtfbox:not([hidden]) canvas'), x = c.getContext('2d'); return c.toDataURL().length; });
    const l0 = await ly(); await page.click('#mtfLog'); await page.waitForTimeout(80); const l1 = await ly(), lp = await page.$eval('#mtfLog', e => e.getAttribute('aria-pressed')); await page.click('#mtfLog'); await page.waitForTimeout(80);
    if (lp !== 'true' || l0 === l1) return '로그 눈금 이상 ' + lp;
    if (zl0 !== '메인과 같게' || !/확대/.test(zl1) || !/축소/.test(zl2) || zl3 !== '메인과 같게') return `확대·축소 이상 ${zl0} / ${zl1} / ${zl2} / ${zl3}`;
    const tgt = r.vis[0]; await page.click(`.mtfbox[data-mtf="${tgt}"] .mtfhead b`); await page.waitForTimeout(250);
    const after = await page.$eval('#tfTabs [aria-pressed="true"]', e => e.dataset.tf), vis2 = await page.evaluate(() => [...document.querySelectorAll('.mtfbox')].filter(b => !b.hidden).map(b => b.dataset.mtf).join(''));
    await page.click(`#tfTabs [data-tf="${main}"]`); await page.waitForTimeout(150); await page.evaluate(() => scrollTo(0, 0));
    return after === tgt && !vis2.includes(tgt) && vis2.length === 2 ? true : `봉 바뀜 이상 (${main} → ${after}, 다른 봉 ${vis2})`;
  });

  await check('깃허브 연결 도우미 · 버튼 4단계 · 이름 복사 · 서버 토큰 응답', async () => {
    const r = await page.evaluate(() => ({ steps: document.querySelectorAll('#ghConn .ghsteps li').length, copy: document.querySelectorAll('#ghConn [data-gh-copy]').length, open: !!document.querySelector('#ghOpen') && !!document.querySelector('#ghTest') }));
    if (r.steps !== 4 || r.copy !== 4 || !r.open) return '도우미 구성 이상 ' + JSON.stringify(r);
    { const m = await page.evaluate(() => { const d = document.querySelector('#tgMore'); return { ok: !!d && !d.open && !!d.querySelector('#ghConn') && !!d.querySelector('.pnote'), vis: d ? Math.round(d.getBoundingClientRect().height) : -1 }; }); if (!m.ok || !(m.vis > 0 && m.vis < 40)) return '깃허브 연결·안내가 숨김(더 보기) 안에 없음 ' + JSON.stringify(m); }
    const ps = require('fs').readFileSync(require('path').resolve(__dirname, '../app/server.ps1'), 'utf8');
    if (!/'\/api\/telegram\/secret'/.test(ps) || ps.charCodeAt(0) !== 0xFEFF) return '서버 토큰 응답 없음 또는 BOM 깨짐';
    return true;
  });

  await check('외국인 매집 스캐너 · 코스피 100 · 조건·정렬·기간', async () => {
    const tab = await page.$('#scanTabs [data-g="fg"]'); await tab.scrollIntoViewIfNeeded(); await tab.click(); await page.click('#btnFg'); await page.waitForFunction(() => document.querySelector('#fgList .gusum'), null, { timeout: 8000 }).catch(() => {});
    const r = await page.evaluate(() => { const rows = [...document.querySelectorAll('#fgList tbody tr')]; const pw = rows.map(t => parseFloat(t.children[2].textContent)); return { n: rows.length, demo: /예시 데이터/.test(document.querySelector('#fgList').textContent), sorted: pw.every((v, i) => i === 0 || v <= pw[i - 1] || isNaN(v)), f: rows.every(t => /^\+/.test(t.children[3].textContent)), p: rows.every(t => /^−/.test(t.children[4].textContent)), sum: (document.querySelector('#fgList .gusum') || {}).textContent || '' }; });
    if (!r.n || !r.demo || !r.sorted || !r.f || !r.p || !/\/ 100개/.test(r.sum)) return '스캐너 결과 이상 ' + JSON.stringify(r);
    await page.fill('#fgNIn', '180'); await page.click('#fgNGo'); await page.waitForTimeout(80); const s180 = await page.textContent('#fgList .gusum');
    if (!/최근 180거래일/.test(s180)) return '직접 입력 기간 이상 ' + s180;
    await page.click('#fgPer [data-n="60"]'); const s60 = await page.textContent('#fgList .gusum'); await page.click('#fgPer [data-n="20"]'); await page.click('#scanTabs [data-g="wl"]'); await page.evaluate(() => scrollTo(0, 0));
    return /최근 60거래일/.test(s60) ? true : '기간 바꾸기 이상 ' + s60;
  });

  await check('백테스트 일봉·주봉·월봉 글자 네온 옐로', async () => {
    await page.click('section[data-sec="bk"] .gtabs [data-g="bb"]').catch(() => {}); await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const sec = document.querySelector('section[data-sec="bk"]'), T = [...sec.querySelectorAll('.tfy')].filter(e => e.offsetParent); const left = []; const W = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT); while (W.nextNode()) { const n = W.currentNode; if (/[일주월]봉/.test(n.nodeValue) && !n.parentElement.closest('.tfy') && n.parentElement.offsetParent) left.push(n.nodeValue.slice(0, 20)); } return { n: T.length, col: T[0] ? getComputedStyle(T.find(e => !e.closest('[aria-pressed="true"]')) || T[0]).color : '', left }; });
    await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]').catch(() => {});
    return r.n >= 3 && /255, 225, 77/.test(r.col) && !r.left.length ? true : '네온 옐로 이상 ' + JSON.stringify(r);
  });

  await check('되돌림 매도 · 범례·세로선·체크리스트·백테스트 줄', async () => {
    const r = await page.evaluate(() => ({ lg: !!document.querySelector('#chartLegend [data-lg="ret"]'), lines: document.querySelectorAll('#ov .retv').length, ck: [...document.querySelectorAll('#checks .ckrow')].some(e => /되돌림 매도/.test(e.textContent)) }));
    if (!r.lg || !r.ck) return '범례·체크리스트 이상 ' + JSON.stringify(r);
    await page.click('#chartLegend [data-lg="ret"]'); await page.waitForTimeout(60); const off = await page.evaluate(() => document.querySelectorAll('#ov .retv').length); await page.click('#chartLegend [data-lg="ret"]');
    if (r.lines < 1 || off !== 0) return `세로선 이상 (켬 ${r.lines} · 끔 ${off})`;
    const tb = await page.$('section[data-sec="bk"] .gtabs [data-g="pb"]'); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(200);
    const rows = await page.evaluate(() => [...document.querySelectorAll('#pbTable tr')].filter(t => /되돌림 매도 ·/.test(t.textContent)).length);
    await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    return rows >= 6 ? true : '백테스트 되돌림 줄 ' + rows;
  });

  await check('백테스트 띠 매매·예상 경로·패턴분석 간단 비교 · 기존/고도화/보유 카드 · 세 선 · 자세히 접힘', async () => {
    const res = {};
    for (const k of ['bb', 'fb', 'pt']) {
      const tb = await page.$(`section[data-sec="bk"] .gtabs [data-g="${k}"]`); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(300);
      await page.click(`[data-sb="${k}"] .sbTf [data-tf="D"]`); await page.click(`[data-sb="${k}"] .sbYr [data-y="5"]`); await page.waitForTimeout(200);
      res[k] = await page.evaluate(k => { const S = document.querySelector('#sb_' + k), P = S.closest('.gpane'); return { cards: [...S.querySelectorAll('.pbbig')].map(e => e.textContent), lines: S.querySelectorAll('svg polyline').length, head: (S.querySelector('.pbhead') || {}).textContent || '', why: /기존 문제점/.test(S.textContent), more: P.querySelector('details.pbmore').open }; }, k);
      await page.click(`[data-sb="${k}"] .sbTf [data-tf="W"]`); await page.waitForTimeout(200); res[k].w = await page.evaluate(k => (document.querySelector('#sb_' + k + ' .pbhead') || {}).textContent || '', k);
      await page.click(`[data-sb="${k}"] .sbTf [data-tf="D"]`);
    }
    await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    const bad = Object.entries(res).filter(([, r]) => r.cards.length !== 3 || r.lines !== 3 || !r.why || r.more || !/좋았어요|비슷했어요/.test(r.head) || !/주봉/.test(r.w) || !r.cards.every(t => /^[+-]\d+\.\d%$/.test(t)));
    return bad.length ? '간단 비교 이상 ' + JSON.stringify(bad) : true;
  });

  await check('백테스트 개선 · 낙폭 방어 켬/끔 · 체크리스트 띠 매매 고도화(주봉) 참고 줄', async () => {
    const ck = await page.evaluate(() => [...document.querySelectorAll('#checks .ckt')].some(e => /^띠 매매 고도화 \(주봉\)/.test(e.textContent)));
    const tb = await page.$('section[data-sec="bk"] .gtabs [data-g="bb"]'); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(300);
    const nm = () => page.evaluate(() => [...document.querySelectorAll('#sb_bb .pbct')].map(e => e.textContent).join('|'));
    const a = await nm(); await page.click('[data-sb="bb"] .sbStop'); await page.waitForTimeout(200); const b = await nm();
    const ck2 = await page.evaluate(() => [...document.querySelectorAll('#checks .ckt')].some(e => /낙폭 방어/.test(e.textContent)));
    const rule = await page.evaluate(() => /40주선|200일선|10개월선/.test(document.querySelector('#sb_bb').textContent));
    await page.click('[data-sb="bb"] .sbStop'); await page.waitForTimeout(100);
    await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    return ck && !/방어/.test(a) && /고도화\+낙폭 방어/.test(b) && ck2 && rule ? true : '낙폭 방어·참고 줄 이상 ' + JSON.stringify({ ck, a, b, ck2, rule });
  });

  await check('자동매매 준비 · 다음 날 시가 체결 비교 · 오늘 할 일 목표 수량', async () => {
    const r = await page.evaluate(() => { const b = __t.bars(), a = __t.run(b, 'conf', false, 'g'), o = __t.run(b, 'conf', false, 'g', 'open'); return { ok: a.ok && o.ok, tr: [a.trades, o.trades], eq: [a.eq, o.eq], held: o.expo > 0 && o.expo <= 1 }; });
    if (!r.ok || r.tr[0] !== r.tr[1] || Math.abs(r.eq[0] - r.eq[1]) < 1e-9 || !r.held) return '시가 체결 계산 이상 ' + JSON.stringify(r);
    const line = await page.evaluate(() => (document.querySelector('#btSimple .btopen') || {}).textContent || '');
    if (!/다음 날 시가/.test(line) || !/종가 체결 대비/.test(line)) return '전략 탭 시가 체결 줄 없음: ' + line;
    const td = await page.evaluate(async () => { const i = __t.curInfo(); const mk = q => ({ name: '점검포트', cashKrw: 1e8, cashUsd: 0, holdings: q ? [{ sym: i.sym, market: i.market, name: i.name, qty: q, avg: 1 }] : [] }); return [await __t.todo([mk(1)]), await __t.todo([mk(0)])]; });
    const a = td[0].join('\n');
    if (!/점검포트/.test(a) || !/기준 (\d+%|보유 100%|현금 0%) · 지금 \d+% → (매수 \d+주|매도 \d+주|유지)/.test(a)) return '오늘 할 일 줄 이상: ' + a;
    return true;
  });

  await check('🤖 자동매매 창 · 4단계 안내 · 계좌 읽기 · 오늘 할 일 · 안전장치 · 주문(모의)', async () => {
    await page.evaluate(() => { const sym = __t.cur(); window.__kwCalls = []; window.__kwMock = async (path, body) => { window.__kwCalls.push([path, body]);
      if (path === '/api/kiwoom/status' || path === '/api/kiwoom/settings') return { demo: true, real: false, allowReal: false, maxUsd: 100000 };
      if (path === '/api/notify') return {}; const id = body.id;
      if (id === 'ust21110') return { return_code: 0, krw_entra: '10,000,000', result_list: [{ crnc_code: 'USD', fc_ord_alowa: '10,000.00', fc_entra: '10000' }] };
      if (id === 'ust21070') return { return_code: 0, result_list: [{ stk_cd: sym, frgn_stk_nm: '점검', poss_qty: '1000', sell_alowq: '3', now_pric: '100', evlt_amt: '100000', pl_rt: '5.0', stex_nm: '나스닥' }] };
      if (id === 'ust21050') return { return_code: 0, result_list: [] };
      if (id === 'ust20000' || id === 'ust20001') return { return_code: 0, return_msg: '정상', ord_no: '0000123' };
      return { return_code: 1, return_msg: '모름' }; }; });
    await page.click('#kwFab'); await page.waitForTimeout(200);
    const a = await page.evaluate(() => ({ vis: !document.querySelector('#kwPanel').hidden, steps: document.querySelectorAll('#kwPanel .kwsteps li').length + (document.querySelector('#kwPanel .kwsteps').hidden ? 0 : 100), stat: document.querySelector('#kwStat').textContent }));
    if (!a.vis || a.steps !== 4 || !/저장됨/.test(a.stat)) return '창·안내 이상 ' + JSON.stringify(a);
    const usCur = await page.evaluate(() => /^[A-Z.]+$/.test(__t.cur()));
    if (!usCur) { await page.click('#kwClose'); return true; } /* 지금 종목이 국내면 계좌 읽기까지만 */
    await page.evaluate(() => { document.querySelector('#kwMax').value = 100000; document.querySelector('#kwSetSave').click(); }); await page.waitForTimeout(100);
    await page.click('#kwTest'); await page.waitForFunction(() => document.querySelector('[data-kw-go]') || /계산 불가|시세 실패/.test(document.querySelector('#kwTodo').textContent), null, { timeout: 8000 }).catch(() => {});
    const b = await page.evaluate(() => ({ acct: /총 \$/.test(document.querySelector('#kwAcct').textContent), go: document.querySelectorAll('[data-kw-go]').length, todo: document.querySelector('#kwTodo').textContent }));
    if (!b.acct || b.go < 1 || !/주 팔기/.test(b.todo)) return '계좌·오늘 할 일 이상 ' + JSON.stringify(b);
    { const ac = await page.$eval('#kwAcct', e => e.textContent); if (!/원화 ₩10,000,000/.test(ac)) return '원화 예수금 표시 안 됨: ' + ac.slice(0, 120); }
    for (const bs of ['bb', 'pt', 'pb', 'fb']) { await page.click(`#kwBasis [data-b="${bs}"]`); await page.waitForFunction(() => !/계산 중/.test(document.querySelector('#kwTodo').textContent), null, { timeout: 8000 }).catch(() => {});
      const t = await page.evaluate(() => document.querySelector('#kwTodo').textContent); if (!/(곡선추세 띠 매매|패턴분석|눌림 매매|곡선 연장 신호) \(주봉\) 기준/.test(t) || !/보유 100%|현금 0%|\d+%|이력이 부족/.test(t)) return `매매 기준 ${bs} 이상: ` + t.slice(0, 200); }
    { await page.click('#kwBasis [data-b="bb"]'); const td = {}; for (const tf of ['D', 'W']) { await page.click(`#kwTf [data-tf="${tf}"]`); await page.waitForFunction(() => !/계산 중/.test(document.querySelector('#kwTodo').textContent), null, { timeout: 8000 }).catch(() => {}); td[tf] = await page.evaluate(() => document.querySelector('#kwTodo').textContent.slice(0, 60)); }
      await page.click('#kwBasis [data-b="pt"]'); await page.waitForTimeout(100); const ptM = await page.evaluate(() => !document.querySelector('#kwTf [data-tf="M"]'));
      await page.click('#kwBasis [data-b="st"]'); const stHide = await page.evaluate(() => document.querySelector('#kwTfRow').hidden);
      if (!/\(일봉\) 기준/.test(td.D) || !/\(주봉\) 기준/.test(td.W) || !ptM || !stHide) return '봉 선택 이상 ' + JSON.stringify({ td, ptM, stHide }); }
    await page.click('#kwBasis [data-b="st"]'); await page.waitForFunction(() => document.querySelector('[data-kw-go]'), null, { timeout: 8000 }).catch(() => {});
    { const before = await page.evaluate(() => document.querySelector('#kwTodo').textContent); await page.evaluate(() => { const i = document.querySelector('[data-kw-pc]'); i.value = '90'; i.dispatchEvent(new Event('change', { bubbles: true })); });
      await page.waitForFunction(b => document.querySelector('#kwTodo').textContent !== b && !/계산 중/.test(document.querySelector('#kwTodo').textContent), before, { timeout: 8000 }).catch(() => {});
      const tg = await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('gni_targets') || '{}'), sym = __t.cur(), v = t[sym], i = document.querySelector('[data-kw-pc]'); return { v, iv: i && i.value }; });
      await page.evaluate(() => { const i = document.querySelector('[data-kw-pc]'); i.value = '20'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForFunction(() => document.querySelector('[data-kw-go]') && document.querySelector('[data-kw-pc]').value === '20', null, { timeout: 8000 }).catch(() => {});
      if (tg.v !== 90 || tg.iv !== '90') return '자동매매 목표 % 바꾸기 이상 ' + JSON.stringify(tg); }
    await page.evaluate(() => __t.setLive(false)); await page.click('[data-kw-go]'); await page.waitForTimeout(150);
    const m1 = await page.$eval('#kwMsg', e => e.textContent); if (!/실제 시세가 아닙니다/.test(m1)) return '예시 시세인데 주문 막지 않음: ' + m1;
    await page.evaluate(() => __t.setLive(true)); await page.click('#kwStop'); await page.click('[data-kw-go]'); await page.waitForTimeout(150);
    const m2 = await page.$eval('#kwMsg', e => e.textContent); await page.click('#kwStop'); if (!/긴급 정지/.test(m2)) return '긴급 정지인데 주문 막지 않음: ' + m2;
    page.once('dialog', d => d.accept()); await page.click('[data-kw-go]'); await page.waitForFunction(() => /접수|실패|안 함/.test(document.querySelector('#kwMsg').textContent), null, { timeout: 5000 }).catch(() => {});
    const c = await page.evaluate(() => ({ msg: document.querySelector('#kwMsg').textContent, ord: (window.__kwCalls.find(x => x[1] && x[1].id === 'ust20001') || [])[1], log: document.querySelectorAll('#kwLog tr').length }));
    await page.evaluate(() => { __t.setLive(false); delete window.__kwMock; localStorage.removeItem('gni_kwLog'); }); await page.click('#kwClose');
    const o = c.ord && c.ord.body; if (!/접수 ✓/.test(c.msg) || !o || o.stex_tp !== 'ND' || o.trde_tp !== '00' || o.ord_qty !== '3' || !/^\d+\.\d\d$/.test(o.ord_uv) || c.ord.mode !== 'demo' || c.log < 2) return '모의 주문 이상 ' + JSON.stringify(c);
    return true;
  });

  await check('앱 아이콘 · 창 아이콘(GP 캔들) · 바탕화면 아이콘 파일 · 설치 복사', async () => {
    const fav = await page.evaluate(() => { const l = document.querySelector('link[rel="icon"]'); return l ? l.getAttribute('href').slice(0, 25) : ''; });
    const fs2 = require('fs'), P = f => require('path').resolve(__dirname, '..', f), ico = fs2.readFileSync(P('app/icon.ico'));
    const inst = fs2.readFileSync(P('install.bat'), 'utf8'), mk = fs2.readFileSync(P('app/make-shortcut.ps1'), 'utf8');
    const okIco = ico.readUInt16LE(0) === 0 && ico.readUInt16LE(2) === 1 && ico.readUInt16LE(4) >= 5;
    return fav === 'data:image/svg+xml;base64' && okIco && /server\.ps1 icon\.ico\)/.test(inst) && /icon\.ico/.test(mk) && /[^\x00-\x7f]/.test(mk) === false ? true : '아이콘 이상 ' + JSON.stringify({ fav, okIco });
  });

  await check('물타기 계산기 · 수량·금액 직접 입력 · 최종 평균 · 숫자판 없음', async () => {
    await page.evaluate(() => document.querySelector('#simReset').click());
    await page.fill('#mtQty', '6'); const a = await page.evaluate(() => ({ amt: document.querySelector('#mtAmt').value, px: +document.querySelector('#mtPx').value, fin: document.querySelector('#mtFinL').textContent, now: document.querySelector('#mtNowL').textContent }));
    await page.fill('#mtPx', '100'); await page.fill('#mtAmt', '1050'); const b = await page.evaluate(() => ({ q: document.querySelector('#mtQty').value, k: document.querySelector('#mtAmtK').textContent }));
    await page.evaluate(() => document.querySelector('#mtAmt').blur()); await page.waitForTimeout(50); const c = await page.evaluate(() => document.querySelector('#mtAmt').value);
    const old = await page.evaluate(() => !!document.querySelector('#mtPad,#mtPlus,#mtMinus,#donut'));
    await page.evaluate(() => document.querySelector('#simReset').click());
    const n0 = +(a.now.match(/\(([\d.,]+)주\)/) || [])[1]?.replace(/,/g, ''), n1 = +(a.fin.match(/\(([\d.,]+)주\)/) || [])[1]?.replace(/,/g, '');
    if (Math.abs(n1 - n0 - 6) > 1e-9 || Math.abs(+a.amt - 6 * a.px) > 1) return '수량 입력 이상 ' + JSON.stringify(a);
    if (b.q !== '10' || !/10주/.test(b.k) || !(+c === 1000)) return '금액 입력 이상 ' + JSON.stringify({ b, c });
    if (old) return '숫자판·＋/−·원형 그림이 남아 있음';
    return true;
  });

  await check('자동매매 열쇠 종류 자동 맞춤(8030 실전/모의) · 쉬운 오류 안내', async () => {
    await page.evaluate(() => { localStorage.setItem('gni_kwMode', JSON.stringify('demo')); window.__kwMock = async (path, body) => { if (path === '/api/kiwoom/keys') return { demo: false, real: true, allowReal: false, maxUsd: 2000, moved: 'real' }; if (/status|settings/.test(path)) return { demo: false, real: true, allowReal: false, maxUsd: 2000 }; return { return_code: 0, result_list: [] }; }; });
    await page.click('#kwFab'); await page.waitForTimeout(150); await page.click('#kwMode [data-m="demo"]');
    await page.fill('#kwAk', 'test-app-key'); await page.fill('#kwSk', 'test-secret'); await page.click('#kwSave'); await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({ real: document.querySelector('#kwMode [data-m="real"]').getAttribute('aria-pressed'), msg: document.querySelector('#kwMsg').textContent, ak: document.querySelector('#kwAk').value }));
    await page.evaluate(() => { window.__kwMock = async () => { throw new Error('입력 값 오류입니다[8030:투자구분(실전/모의)이 달라서 Appkey를 사용할수가 없습니다]'); }; }); await page.click('#kwTest'); await page.waitForTimeout(200);
    const m2 = await page.$eval('#kwMsg', e => e.textContent);
    await page.evaluate(() => { window.__kwMock = async (path, body) => { if (body && body.id === 'ka00001') return { return_code: 0, acctNo: '5512345611' }; if (/status/.test(path)) return { demo: false, real: true }; return { return_code: 2000, return_msg: '[2000](840038:해외주식 약정계좌가 아닙니다.)' }; }; }); await page.click('#kwTest'); await page.waitForTimeout(300);
    const m3 = await page.$eval('#kwMsg', e => e.textContent); if (!/해외주식 거래 신청/.test(m3) || !/5512-34\*\*-\*\*11/.test(m3)) return '약정계좌 안내 이상 ' + m3;
    await page.evaluate(() => { delete window.__kwMock; localStorage.setItem('gni_kwMode', JSON.stringify('demo')); }); await page.click('#kwMode [data-m="demo"]'); await page.click('#kwClose');
    return r.real === 'true' && /실전 칸으로 옮겨/.test(r.msg) && r.ak === '' && /열쇠 종류가 달라요/.test(m2) ? true : '열쇠 자동 맞춤 이상 ' + JSON.stringify({ r, m2 });
  });

  await check('완전 자동매매 · 자동 종목 추가 · 켜기(예약) · 자동 실행 시 확인창 없이 주문 · 결과 요약 · 실전 자동 잠금', async () => {
    const usCur = await page.evaluate(() => /^[A-Z.]+$/.test(__t.cur())); if (!usCur) return true;
    await page.evaluate(() => { const sym = __t.cur(); window.__kwCalls = []; localStorage.setItem('gni_kwMode', JSON.stringify('demo')); window.__kwMock = async (path, body) => { window.__kwCalls.push([path, body]);
      if (path === '/api/kiwoom/status' || path === '/api/kiwoom/settings' || path === '/api/kiwoom/schedule') return { demo: true, real: false, allowReal: false, autoReal: false, maxUsd: 100000, task: { exists: !!(body && body.on), next: '12-01 23:45' } };
      if (path === '/api/notify' || path === '/api/kiwoom/last') return { ok: true }; const id = body.id;
      if (id === 'ust21110') return { return_code: 0, krw_entra: '0', result_list: [{ crnc_code: 'USD', fc_ord_alowa: '10000' }] };
      if (id === 'ust21070') return { return_code: 0, result_list: [{ stk_cd: sym, frgn_stk_nm: '점검', poss_qty: '1000', sell_alowq: '3', now_pric: '100', evlt_amt: '100000', pl_rt: '1.0', stex_nm: '나스닥' }] };
      if (id === 'ust21050') return { return_code: 0, result_list: [] };
      if (id === 'ust20000' || id === 'ust20001') return { return_code: 0, ord_no: '0000777' };
      return { return_code: 1, return_msg: '모름' }; }; __t.setLive(true); });
    await page.click('#kwFab'); await page.waitForTimeout(150); await page.click('#kwMode [data-m="demo"]');
    await page.fill('#kwAddIn', await page.evaluate(() => __t.cur())); await page.click('#kwAdd'); await page.waitForFunction(() => document.querySelectorAll('#kwList .kwchip').length === 1, null, { timeout: 8000 }).catch(() => {});
    const chips = await page.evaluate(() => document.querySelectorAll('#kwList .kwchip').length);
    let dialogs = 0; const onD = d => { dialogs++; d.accept(); }; page.on('dialog', onD);
    await page.click('#kwAutoOn'); await page.waitForTimeout(250);
    const on = await page.evaluate(() => ({ p: document.querySelector('#kwAutoOn').getAttribute('aria-pressed'), stat: document.querySelector('#kwAutoStat').textContent, sch: window.__kwCalls.some(c => c[0] === '/api/kiwoom/schedule' && c[1].on === true) }));
    const d0 = dialogs; await page.click('#kwRunNow'); await page.waitForFunction(() => /마지막 자동 실행/.test(document.querySelector('#kwLast').textContent), null, { timeout: 10000 }).catch(() => {});
    const run = await page.evaluate(() => ({ last: document.querySelector('#kwLast').textContent, ord: window.__kwCalls.find(c => c[1] && (c[1].id === 'ust20001' || c[1].id === 'ust20000')), note: window.__kwCalls.some(c => c[0] === '/api/notify' && /자동매매/.test(c[1].text)), saved: window.__kwCalls.some(c => c[0] === '/api/kiwoom/last') }));
    const runDialogs = dialogs - d0;
    await page.click('#kwAutoOn'); await page.waitForTimeout(150); const off = await page.evaluate(() => window.__kwCalls.some(c => c[0] === '/api/kiwoom/schedule' && c[1].on === false));
    page.off('dialog', onD);
    await page.click('#kwList [data-kw-del]'); await page.evaluate(() => { __t.setLive(false); delete window.__kwMock; localStorage.removeItem('gni_kwLog'); localStorage.removeItem('gni_kwAutoLast'); localStorage.setItem('gni_kwAutoOn', 'false'); }); await page.click('#kwClose');
    const o = run.ord;
    if (chips !== 1 || on.p !== 'true' || !/월~금 밤 11:45/.test(on.stat) || !on.sch) return '켜기 이상 ' + JSON.stringify({ chips, on });
    if (!o || o[1].auto !== true || o[1].mode !== 'demo' || o[1].body.ord_qty !== '3' || runDialogs !== 1) return '자동 주문 이상 ' + JSON.stringify({ o, runDialogs });
    if (!/0000777/.test(run.last) || !run.note || !run.saved || !off) return '결과 요약·끄기 이상 ' + JSON.stringify({ run, off });
    return true;
  });

  await check('자동매매 계좌 · 국내 예수금(원화)도 읽기 · 원화주문 가능 여부 · 0원 안내', async () => {
    const run = async (yn, entr) => { await page.evaluate(([yn, entr]) => { window.__kwMock = async (path, body) => { if (/status|settings|schedule/.test(path)) return { demo: true, real: false, maxUsd: 2000 }; if (/notify|last/.test(path)) return { ok: true }; const id = body.id;
        if (id === 'ust21110') return { return_code: 0, krw_entra: '0', result_list: [{ crnc_code: 'USD', fc_ord_alowa: '0', fc_entra: '0' }] };
        if (id === 'kt00001') return { return_code: 0, entr: entr };
        if (id === 'ust31490') return { return_code: 0, krw_ord_rqst_yn: yn };
        if (id === 'ust21070' || id === 'ust21050') return { return_code: 0, result_list: [] }; return { return_code: 0 }; }; }, [yn, entr]);
      await page.click('#kwTest'); await page.waitForFunction(() => /해외 계좌|연결 실패/.test(document.querySelector('#kwAcct').textContent + document.querySelector('#kwMsg').textContent), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(150);
      return page.$eval('#kwAcct', e => e.textContent); };
    await page.click('#kwFab'); await page.waitForTimeout(150);
    const a = await run('Y', '000000010000000'), b = await run('N', '000000010000000'), c = await run('Y', '0');
    await page.evaluate(() => { delete window.__kwMock; }); await page.click('#kwClose');
    if (!/원화 ₩10,000,000 \(국내 예수금 · 원화주문 가능/.test(a) || /총 \$0 /.test(a)) return '국내 예수금·원화주문 가능 표시 이상: ' + a.slice(0, 160);
    if (!/원화주문 신청 안 됨/.test(b) || !/총 \$0 /.test(b)) return '원화주문 안 됨 처리 이상: ' + b.slice(0, 200);
    if (!/해외주식' 모의투자 신청/.test(c)) return '0원 안내 이상: ' + c.slice(0, 200);
    return true;
  });

  await check('자동매매 증권사 선택 · 한국투자증권 = 계좌번호 칸 · 열쇠 저장에 계좌번호 · 다시 키움', async () => {
    await page.evaluate(() => { window.__kwCalls = []; window.__kwBrk = 'kiwoom'; window.__kwMock = async (path, body) => { window.__kwCalls.push([path, body]);
      if (path === '/api/kiwoom/settings' && body.broker) window.__kwBrk = body.broker;
      if (/status|settings|keys|reset/.test(path)) return { broker: window.__kwBrk, demo: path === '/api/kiwoom/keys', real: false, maxUsd: 2000 };
      return { return_code: 0 }; }; });
    await page.click('#kwFab'); await page.waitForTimeout(200);
    const before = await page.evaluate(() => ({ ac: document.querySelector('#kwAc').hidden, nm: document.querySelector('#kwBrkNm').textContent }));
    await page.click('#kwBrk [data-k="kis"]'); await page.waitForTimeout(200);
    const kis = await page.evaluate(() => ({ ac: document.querySelector('#kwAc').hidden, nm: document.querySelector('#kwBrkNm').textContent, link: document.querySelector('#kwKeyLink').href, stat: document.querySelector('#kwStat').textContent, set: window.__kwCalls.some(c => c[0] === '/api/kiwoom/settings' && c[1].broker === 'kis') }));
    await page.fill('#kwAk', 'AK-TEST'); await page.fill('#kwSk', 'SK-TEST'); const noAcct = await page.evaluate(() => { document.querySelector('#kwSave').click(); return document.querySelector('#kwMsg').textContent; }), sent0 = await page.evaluate(() => window.__kwCalls.some(c => c[0] === '/api/kiwoom/keys'));
    await page.fill('#kwAc', '12345678-01'); await page.click('#kwSave'); await page.waitForTimeout(200);
    const k = await page.evaluate(() => (window.__kwCalls.find(c => c[0] === '/api/kiwoom/keys') || [])[1]);
    const cleared = await page.evaluate(() => !document.querySelector('#kwAc').value && !document.querySelector('#kwAk').value);
    await page.click('#kwBrk [data-k="kiwoom"]'); await page.waitForTimeout(200);
    const back = await page.evaluate(() => ({ ac: document.querySelector('#kwAc').hidden, nm: document.querySelector('#kwBrkNm').textContent }));
    await page.evaluate(() => { delete window.__kwMock; localStorage.setItem('gni_kwBrk', JSON.stringify('kiwoom')); }); await page.click('#kwClose');
    if (!before.ac || !/키움/.test(before.nm)) return '처음 상태 이상 ' + JSON.stringify(before);
    if (kis.ac || !/한국투자증권/.test(kis.nm) || !/koreainvestment/.test(kis.link) || !/한국투자증권/.test(kis.stat) || !kis.set) return '한투 선택 이상 ' + JSON.stringify(kis);
    if (sent0 || !/계좌번호/.test(noAcct)) return '계좌번호 없이 저장됨 ' + noAcct;
    if (!k || k.acct !== '1234567801' || k.broker !== 'kis' || !cleared) return '열쇠 저장 이상 ' + JSON.stringify({ k, cleared });
    if (!back.ac || !/키움/.test(back.nm)) return '키움으로 돌아가기 이상 ' + JSON.stringify(back);
    return true;
  });

  await check('자동매매 해외 접속 차단 표시·끄기/켜기 · 조각(소수점) 몫 모으기 계산·표시', async () => {
    await page.evaluate(() => { window.__kwCalls = []; window.__geo = { geoBlock: true, geo: { cc: 'US' } }; window.__kwMock = async (path, body) => { window.__kwCalls.push([path, body]);
      if (path === '/api/kiwoom/settings') { if (body.geoBlock === false) window.__geo = { geoBlock: false, geo: null }; if (body.geoBlock === true) window.__geo = { geoBlock: true, geo: { cc: 'KR' } }; }
      if (/status|settings/.test(path)) return Object.assign({ broker: 'kiwoom', demo: true, real: false, maxUsd: 2000 }, window.__geo);
      return { return_code: 0 }; }; });
    await page.click('#kwFab'); await page.waitForTimeout(200);
    const us = await page.evaluate(() => ({ stat: document.querySelector('#kwStat').textContent, btn: document.querySelector('#kwGeo').getAttribute('aria-pressed') }));
    page.once('dialog', d => d.accept()); await page.evaluate(() => document.querySelector('#kwGeo').click()); await page.waitForTimeout(200);
    const off = await page.evaluate(() => ({ stat: document.querySelector('#kwStat').textContent, btn: document.querySelector('#kwGeo').getAttribute('aria-pressed') }));
    await page.evaluate(() => document.querySelector('#kwGeo').click()); await page.waitForTimeout(200);
    const on = await page.evaluate(() => ({ stat: document.querySelector('#kwStat').textContent, msg: document.querySelector('#kwMsg').textContent, chk: window.__kwCalls.some(c => c[0] === '/api/kiwoom/settings' && c[1].geoBlock === true && c[1].geoCheck === true) }));
    const fr = await page.evaluate(() => { const { kwQty, kwFracMark, kwRenderTodo, KW } = __t.kw(); const a = kwQty(200, 500, 1000, null), b = kwQty(1200, 500, 2000, null), c = kwQty(-700, 500, 2000, { qty: 3, sell: 3 }), d = kwQty(10, 500, 1000, null), e = kwQty(-300, 500, 1000, null);
      localStorage.removeItem('gni_kwFrac'); KW.todo = [{ sym: 'ZZZ', lab: '70%', px: 500, hold: 0, pc: 20, nowW: 0, n: 0, fr: 0.4, since: kwFracMark('ZZZ', 0, 0.4) }, { sym: 'YYY', lab: '보유 100%', px: 500, hold: 0, pc: 20, nowW: 0, n: 2, fr: 0.4, since: '' }];
      kwRenderTodo(); const txt = document.querySelector('#kwTodo').textContent; const F = JSON.parse(localStorage.getItem('gni_kwFrac') || '{}'); kwFracMark('ZZZ', 1, 0); const F2 = JSON.parse(localStorage.getItem('gni_kwFrac') || '{}');
      KW.todo = []; kwRenderTodo(); return { a, b, c, d, e, txt, F, F2 }; });
    await page.evaluate(() => { delete window.__kwMock; localStorage.removeItem('gni_kwFrac'); }); await page.click('#kwClose');
    if (!/위치 US → 막음/.test(us.stat) || us.btn !== 'true') return '해외 위치 표시 이상 ' + JSON.stringify(us);
    if (!/해외 접속 차단 꺼짐/.test(off.stat) || off.btn !== 'false') return '끄기 이상 ' + JSON.stringify(off);
    if (!/위치 한국 ✓/.test(on.stat) || !on.chk || !/한국/.test(on.msg)) return '켜기 이상 ' + JSON.stringify(on);
    const J = JSON.stringify;
    if (J(fr.a) !== J({ n: 0, fr: 0.4 }) || J(fr.b) !== J({ n: 2, fr: 0.4 }) || J(fr.c) !== J({ n: -1, fr: -0.4 }) || J(fr.d) !== J({ n: 0, fr: 0 }) || J(fr.e) !== J({ n: 0, fr: 0 })) return '소수점 계산 이상 ' + J(fr);
    if (!/🐷 0\.4주 살 몫 모으는 중/.test(fr.txt) || !/40%/.test(fr.txt) || !/2주 사기/.test(fr.txt) || !/남은 0\.4주는 🐷 모음/.test(fr.txt)) return '모으기 표시 이상 ' + fr.txt.slice(0, 200);
    if (!fr.F.ZZZ || fr.F.ZZZ.f !== 0.4 || fr.F2.ZZZ) return '모으기 기록 이상 ' + J({ F: fr.F, F2: fr.F2 });
    return true;
  });

  await check('자동매매 국내 주식 · 이름으로 추가 · 국내 계좌(원화) · 호가 단위 지정가 · 국내 주문(kt10000) · 원화 한도 · 국내만 있으면 미국 예약 실행 쉼', async () => {
    await page.evaluate(() => { window.__kwCalls = []; localStorage.setItem('gni_kwMode', JSON.stringify('demo')); localStorage.setItem('gni_kwAuto', '[]'); window.__kwMock = async (path, body) => { window.__kwCalls.push([path, body]);
      if (/status|settings|schedule/.test(path)) return { broker: 'kiwoom', geoBlock: true, geo: { cc: 'KR' }, demo: true, real: false, maxUsd: 2000, maxKrw: 3000000 };
      if (/notify|last/.test(path)) return { ok: true }; const id = body.id;
      if (id === 'ka00001') return { return_code: 0, acctNo: '8012345611' };
      if (id === 'kt00001') return { return_code: 0, entr: '000000010000000', ord_alow_amt: '000000010000000' };
      if (id === 'kt00018') return { return_code: 0, acnt_evlt_remn_indv_tot: [{ stk_cd: 'A005930', stk_nm: '삼성전자', rmnd_qty: '000000000000010', trde_able_qty: '000000000000010', cur_prc: '000000071000', evlt_amt: '000000000710000', prft_rt: '1.50' }] };
      if (id === 'ka10075') return { return_code: 0, oso: [] };
      if (id === 'kt10000' || id === 'kt10001') return { return_code: 0, ord_no: '0000555' };
      return { return_code: 1, return_msg: '미국 요청이 나가면 안 됨 ' + id }; }; });
    await page.click('#kwFab'); await page.waitForTimeout(150);
    await page.fill('#kwAddIn', '삼성전자'); await page.click('#kwAdd'); await page.waitForFunction(() => document.querySelectorAll('#kwList .kwchip').length === 1, null, { timeout: 15000 }).catch(() => {});
    const chip = await page.evaluate(() => ({ txt: document.querySelector('#kwList').textContent, list: JSON.parse(localStorage.getItem('gni_kwAuto') || '[]') }));
    await page.click('#kwTest'); await page.waitForFunction(() => /국내 계좌/.test(document.querySelector('#kwAcct').textContent), null, { timeout: 15000 }).catch(() => {});
    const acct = await page.evaluate(() => ({ acct: document.querySelector('#kwAcct').textContent, us: window.__kwCalls.some(c => c[1] && /^ust/.test(c[1].id || '')) }));
    { const lg = await page.evaluate(() => ({ leg: (document.querySelector('#kwAcct .kwleg') || {}).textContent || '', kr: [...document.querySelectorAll('#kwAcct .kwh')].filter(h => /국내 계좌/.test(h.textContent)).map(h => [...h.querySelectorAll('.kwbg')].map(b => b.textContent).join(',')) }));
      if (!/모의.*실전.*국내.*해외/.test(lg.leg) || !lg.kr.length || !/^(모의|실전),국내,.*,계좌 8012-3456-11$/.test(lg.kr[0])) return '계좌 구분 범례·이름표 이상 ' + JSON.stringify(lg); }
    const ord = await page.evaluate(async () => { const { KW, kwOrder, kwTick, kwAutoRun } = __t.kw(); __t.liveSym('005930', true);
      const ticks = [kwTick(71590.2, true), kwTick(70645.1, false), kwTick(1999.4, true), kwTick(612340, true), kwTick(4012, false)];
      KW.todo = [{ sym: '005930', mk: 'KR', name: '삼성전자', n: 3, px: 71234, lab: '70%', nowW: 0 }, { sym: '005930', mk: 'KR', name: '삼성전자', n: 100, px: 71234, lab: '70%', nowW: 0 }];
      window.__kwCalls = []; const r1 = await kwOrder(0, { auto: true }); const o1 = (window.__kwCalls.find(c => c[1] && c[1].id === 'kt10000') || [])[1];
      window.__kwCalls = []; const r2 = await kwOrder(1, { auto: true }); const o2 = (window.__kwCalls.find(c => c[1] && c[1].id === 'kt10000') || [])[1];
      const log = KW.log[KW.log.length - 1]; window.__kwCalls = []; localStorage.setItem('gni_kwAutoOn', 'true'); const usRun = await kwAutoRun('예약 실행 (밤 11:45 · 미국)', 'US'); localStorage.setItem('gni_kwAutoOn', 'false');
      return { ticks, r1, o1, r2, o2, mk: log && log.mk, usRun, usCalls: window.__kwCalls.length }; });
    await page.evaluate(() => { __t.liveSym('005930', false); delete window.__kwMock; localStorage.setItem('gni_kwAuto', '[]'); localStorage.removeItem('gni_kwLog'); const { KW } = __t.kw(); KW.list = []; KW.log = []; KW.acctKR = null; }); await page.click('#kwClose');
    const J = JSON.stringify;
    if (!/삼성전자/.test(chip.txt) || !/국내/.test(chip.txt) || !chip.list[0] || chip.list[0].sym !== '005930' || chip.list[0].market !== 'KR') return '국내 종목 추가 이상 ' + J(chip);
    if (!/국내 계좌/.test(acct.acct) || !/10,000,000원/.test(acct.acct) || !/삼성전자/.test(acct.acct) || acct.us) return '국내 계좌 이상 ' + J(acct).slice(0, 300);
    if (J(ord.ticks) !== J([71500, 70700, 1999, 612000, 4015])) return '호가 단위 이상 ' + J(ord.ticks);
    if (!ord.o1 || ord.o1.body.ord_uv !== '71500' || ord.o1.body.ord_qty !== '3' || ord.o1.body.trde_tp !== '0' || ord.o1.body.dmst_stex_tp !== 'KRX' || ord.o1.auto !== true || !/0000555/.test(ord.r1)) return '국내 주문 이상 ' + J({ r1: ord.r1, o1: ord.o1 });
    if (!ord.o2 || ord.o2.body.ord_qty !== '41' || ord.mk !== 'KR') return '원화 한도 이상 ' + J({ r2: ord.r2, o2: ord.o2, mk: ord.mk });
    if (ord.usRun.length || ord.usCalls) return '국내만 있는데 미국 실행이 돎 ' + J(ord.usRun);
    return true;
  });

  await check('한투 오류 문구 쉬운 말 안내 (초당 건수 · 토큰 만료 · 이유 없는 서버 거절)', async () => {
    const r = await page.evaluate(() => { const { KW, kwErrTxt } = __t.kw(); const b = KW.brk; KW.brk = 'kis';
      const o = [kwErrTxt('초당 거래건수를 초과하였습니다. [EGW00201] (VTTS3012R)'), kwErrTxt('기간이 만료된 token 입니다. [EGW00123] (VTTS3007R)'), kwErrTxt('한투 서버가 요청을 거절했어요 (HTTP 500, 이유 없음) [HTTP500] (VTTS3012R)')]; KW.brk = b; return o; });
    if (!/1초/.test(r[0]) || !/만료/.test(r[1]) || !/잠깐 거절/.test(r[2])) return '안내 이상 ' + JSON.stringify(r);
    return true;
  });

  await check('패턴분석 상승·하락 주기 (3년 상승·1년 하락 같은 특징 · 지금 몇 개월째 · 종합 탭에 표시)', async () => {
    const r = await page.evaluate(() => { const S = []; let p = 100, d = new Date(Date.UTC(2000, 0, 31));
      const push = () => { S.push({ d: d.toISOString().slice(0, 10), c: p }); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)); };
      push(); for (let k = 0; k < 5; k++) { for (let m = 0; m < 36; m++) { p *= 1.015; push(); } for (let m = 0; m < 12; m++) { p *= 0.97; push(); } } for (let m = 0; m < 20; m++) { p *= 1.015; push(); }
      const C = __t.cycle(S), h = __t.cycleHtml(C), div = document.createElement('div'); div.innerHTML = h;
      const noisy = __t.cycle(S.map((x, i) => ({ d: x.d, c: 100 + (i % 7) }))), sh = __t.cycle(S.slice(0, 20));
      return { up: C.up, dn: C.dn, clear: C.clear, now: C.now, txt: div.textContent, noisy: noisy && noisy.clear, short: sh }; });
    await page.click('#patFab'); await page.waitForTimeout(300); await page.evaluate(() => { const b = document.querySelector('#patTabs [data-pt="S"]'); if (b) b.click(); }); await page.waitForTimeout(300);
    const ui = await page.evaluate(() => { const b = document.querySelector('#patBody'); return { sec: /상승·하락 주기/.test(b.textContent), bar: !!b.querySelector('.ptcybar') || /주기를 (보기|나누기) 어려워요/.test(b.textContent) }; });
    await page.click('#patFab'); await page.waitForTimeout(150);
    if (r.up.n !== 4 || r.dn.n !== 5 || r.up.med !== 36 || r.dn.med !== 12 || !r.clear) return '주기 계산 이상 ' + JSON.stringify({ up: r.up, dn: r.dn, clear: r.clear });
    if (!/3년 상승/.test(r.txt) || !/1년 하락/.test(r.txt) || !r.now || r.now.side !== 'up' || r.now.mo !== 20 || !/상승기 1년 8개월째/.test(r.txt)) return '주기 문구 이상 ' + r.txt.slice(0, 200);
    if (r.noisy || r.short) return '주기 없는 자료를 주기로 봄 ' + JSON.stringify({ noisy: r.noisy, short: !!r.short });
    if (!ui.sec || !ui.bar) return '종합 탭 표시 이상 ' + JSON.stringify(ui);
    return true;
  });

  await check('하방·상방 띠에 닿은 봉마다 세로선 (눌림·하락 이탈·되돌림 · 월·주·일봉 빠짐 없음)', async () => {
    const out = [];let nl = 0, nu = 0;
    for (const tf of ['M', 'W', 'D']) { await page.click(`#tfTabs [data-tf="${tf}"]`); await page.waitForTimeout(400);
      const r = await page.evaluate(() => __t.bandMiss()); if (!r) continue; nl += r.nl; nu += r.nu; if (r.m.length) out.push(tf + ': ' + r.m.join(', ')); }
    await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(300);
    if (out.length) return '세로선 빠짐 ' + out.join(' / ');
    if (!nl) return '하방 닿은 봉이 하나도 없어 점검이 안 됨';
    const lg = await page.$eval('#chartLegend span[data-lg="fall"]', e => e.textContent).catch(() => '');
    if (!/하락이탈/.test(lg)) return '범례 하락이탈 없음';
    return true;
  });

  await check('봉 묶음 (연봉 · 3·5·6·7·10일봉 · 2·3·4·6주봉 · 2~6개월봉 · 2·3년봉) 메뉴·묶기', async () => {
    const u = await page.evaluate(() => { const mk = (d, o, h, l, c) => ({ d, o, h, l, c, v: 1 }), D = []; for (let i = 0; i < 10; i++) D.push(mk('2026-01-' + String(5 + i).padStart(2, '0'), 10 + i, 20 + i, 5 + i, 11 + i));
      const g3 = __t.grp(D, 'D', 3), M = []; for (let m = 1; m <= 12; m++) M.push(mk('2025-' + String(m).padStart(2, '0') + '-28', m, m + 10, m - 0.5, m + 1)); const q = __t.grp(M, 'M', 3);
      const Y = []; for (let y = 2018; y <= 2025; y++) Y.push(mk(y + '-12-01', y, y + 5, y - 5, y + 1)); const y2 = __t.grp(Y, 'Y', 2);
      const W = []; for (let w = 0; w < 6; w++) { const dt = new Date(Date.UTC(2026, 0, 5 + 7 * w)); W.push(Object.assign(mk(dt.toISOString().slice(0, 10), w, w + 1, w - 1, w + .5), { k: dt.toISOString().slice(0, 10) })); } const w2 = __t.grp(W, 'W', 2);
      return { g3: g3.map(x => [x.d, x.o, x.h, x.l, x.c]), q: q.map(x => [x.d, x.o, x.h, x.l, x.c]), y2: y2.map(x => x.d), w2: w2.length, names: [__t.tfName('D', 5), __t.tfName('W', 6), __t.tfName('M', 4), __t.tfName('Y', 3), __t.tfName('Y', 1)] }; });
    const J = JSON.stringify;
    if (J(u.g3[0]) !== J(['2026-01-05', 10, 20, 5, 11]) || J(u.g3[3]) !== J(['2026-01-14', 17, 29, 12, 20]) || u.g3.length !== 4) return '일봉 묶음 이상 ' + J(u.g3);
    if (u.q.length !== 4 || J(u.q[0]) !== J(['2025-03-28', 1, 13, 0.5, 4])) return '3개월봉 이상 ' + J(u.q);
    if (J(u.y2) !== J(['2019-12-01', '2021-12-01', '2023-12-01', '2025-12-01']) || u.w2 !== 3) return '2년봉·2주봉 이상 ' + J({ y2: u.y2, w2: u.w2 });
    if (J(u.names) !== J(['5일봉', '6주봉', '4개월봉', '3년봉', '연봉'])) return '이름 이상 ' + J(u.names);
    const pick = async (tf, mul) => { await page.click(`#tfTabs [data-tf="${tf}"]`); await page.waitForTimeout(300); if (!(await page.isVisible('#minMenu'))) await page.click(`#tfTabs [data-tf="${tf}"]`); await page.waitForTimeout(200);
      const items = await page.$$eval('#minMenu [data-mul]', e => e.map(x => x.textContent)); await page.evaluate(m => document.querySelector(`#minMenu [data-mul="${m}"]`).click(), mul); await page.waitForTimeout(500);
      return { items, btn: await page.$eval(`#tfTabs [data-tf="${tf}"]`, e => e.textContent), n: await page.evaluate(() => __t.geoLen()), tf: await page.evaluate(() => __t.tfNow()) }; };
    const d3 = await pick('D', 3), base = await page.evaluate(() => __t.baseLen('D')), y1 = await pick('Y', 1), m6 = await pick('M', 6); await pick('M', 1); await pick('D', 1); await page.click('#tfTabs [data-tf="W"]'); await page.waitForTimeout(300);
    const menuOpen = await page.isVisible('#minMenu'); if (menuOpen) await page.click('#tfTabs [data-tf="W"]');
    if (J(d3.items) !== J(['일봉', '3일봉', '5일봉', '6일봉', '7일봉', '10일봉']) || d3.btn !== '3일봉 ▾' || d3.tf !== 'D' || d3.n !== Math.ceil(base / 3)) return '3일봉 선택 이상 ' + J({ d3, base });
    if (J(y1.items) !== J(['연봉', '2년봉', '3년봉']) || y1.tf !== 'Y' || !(y1.n >= 5)) return '연봉 선택 이상 ' + J(y1);
    if (m6.btn !== '6개월봉 ▾' || !(m6.n >= 10)) return '6개월봉 이상 ' + J(m6);
    return true;
  });

  await check('포트폴리오 📡 신호 점검 (분·일·주·월·연봉 눌림·하락 이탈·되돌림 · 차트 세로선과 같은 계산)', async () => {
    const same = [];
    for (const tf of ['D', 'W', 'M']) { await page.evaluate(t => { const b = document.querySelector(`#tfTabs [data-tf="${t}"]`); b.click(); }, tf); await page.waitForTimeout(400);
      const r = await page.evaluate(async t => { const info = __t.curInfo(), chart = __t.chartEv(), one = await __t.sigOne({ sym: info.sym, market: info.market, name: info.name }, 240);
        return { chart, scan: (one.list || []).filter(x => x.tf === t && (x.mul || 1) === 1).map(x => x.k + '|' + x.d).sort(), tfs: [...new Set((one.list || []).map(x => x.tf))] }; }, tf);
      if (JSON.stringify(r.chart) !== JSON.stringify(r.scan)) return `${tf} 차트 ${JSON.stringify(r.chart)} ≠ 점검 ${JSON.stringify(r.scan)}`; same.push(tf); }
    for (const [tf, mul] of [['D', 3], ['W', 2]]) { await page.evaluate(t => document.querySelector(`#tfTabs [data-tf="${t}"]`).click(), tf); await page.waitForTimeout(300); if (!(await page.isVisible('#minMenu'))) await page.evaluate(t => document.querySelector(`#tfTabs [data-tf="${t}"]`).click(), tf);
      await page.evaluate(m => document.querySelector(`#minMenu [data-mul="${m}"]`).click(), mul); await page.waitForTimeout(400);
      const r = await page.evaluate(async ([t, m]) => { const info = __t.curInfo(), chart = __t.chartEv(), one = await __t.sigOne({ sym: info.sym, market: info.market, name: info.name }, 240);
        return { chart, scan: (one.list || []).filter(x => x.tf === t && x.mul === m).map(x => x.k + '|' + x.d).sort() }; }, [tf, mul]);
      await page.evaluate(t => document.querySelector(`#tfTabs [data-tf="${t}"]`).click(), tf); await page.waitForTimeout(200); await page.evaluate(() => { const b = document.querySelector('#minMenu [data-mul="1"]'); if (b) b.click(); }); await page.waitForTimeout(300);
      if (JSON.stringify(r.chart) !== JSON.stringify(r.scan)) return `${mul}${tf} 묶음 차트 ${JSON.stringify(r.chart)} ≠ 점검 ${JSON.stringify(r.scan)}`; }
    await page.evaluate(() => document.querySelector('#tfTabs [data-tf="W"]').click()); await page.waitForTimeout(300); if (await page.isVisible('#minMenu')) await page.evaluate(() => document.querySelector('#tfTabs [data-tf="W"]').click());
    await page.click('#pfSigBtn'); await page.waitForFunction(() => /신호 점검</.test(document.querySelector('#pfSig').innerHTML) && !/점검 중/.test(document.querySelector('#pfSig').textContent), null, { timeout: 60000 }).catch(() => {});
    const box = await page.evaluate(() => ({ vis: !document.querySelector('#pfSig').hidden, txt: document.querySelector('#pfSig').textContent, items: [...document.querySelectorAll('#pfSig [data-sg-sym]')].map(b => b.textContent), sel: !document.querySelector('#pfSigMin') && !document.querySelector('.sigMinSel') }));
    if (!box.vis || !/신호 점검/.test(box.txt) || !box.sel) return '점검 결과 상자 이상 ' + box.txt.slice(0, 120);
    { const nm = await page.evaluate(async () => { const info = __t.curInfo(), one = await __t.sigOne({ sym: info.sym, market: info.market, name: info.name }); return (one.list || []).filter(x => x.tf === 'N').map(x => x.mul); });
      if (nm.some(m => ![30, 60, 90, 120, 150, 180, 240].includes(m))) return '분봉 점검 이상 ' + nm.join(); }
    if (!box.items.length && !/보유 종목이 없어요/.test(box.txt)) return '결과 문구 이상 ' + box.txt.slice(0, 160);
    const chips = box.items.filter(x => !/^\S+$/.test(x.trim()) || /(눌림|이탈|되돌림)/.test(x)).filter(x => /(눌림|이탈|되돌림)/.test(x));
    if (chips.some(x => !/(\d+분|일|주|월|연|개월|년)/.test(x) || /지금|봉 전/.test(x))) return '이름표 문구 이상 ' + chips[0];
    { const nb = await page.evaluate(() => [...document.querySelectorAll('#pfSig .sgchip')].map(e => getComputedStyle(e).borderTopWidth)); if (nb.some(w => w !== '0px')) return '이름표 테두리가 남아 있음 ' + nb[0]; }
    const tbl = await page.evaluate(() => ({ th: ['종목', ...[...((document.querySelector('#pfSig .sgitem .sgdgrid') || document).querySelectorAll('.sgdc > .sgfl'))].map(e => e.textContent), '종합'], rows: document.querySelectorAll('#pfSig .sgitem').length, cards: 0, sum: (document.querySelector('#pfSig .sgsum') || {}).textContent || '' }));
    { const bl = await page.evaluate(() => { const n = document.querySelector('#pfSig .sgchip.now'); return { hint: /진한 테두리/.test(document.querySelector('#pfSig').textContent), anim: n ? getComputedStyle(n).animationName + ' ' + getComputedStyle(n).animationDuration : 'none' }; }); if (bl.hint || (bl.anim !== 'none' && !/gniBlink 3s/.test(bl.anim))) return '지금 발생 깜빡임 이상 ' + JSON.stringify(bl); }
    if ((!tbl.cards && tbl.th.slice(1).join(',') !== '연봉,월봉,주봉,일봉,분봉,종합') || !tbl.rows || !/눌림 \d+/.test(tbl.sum) || !/되돌림 \d+/.test(tbl.sum)) return '표 구성 이상 ' + JSON.stringify(tbl);
    return true;
  });

  await check('단계 확인 (월→주→일→240분→30분) · 지금 단계 깜빡임 · 텔레그램 포함', async () => {
    const u = await page.evaluate(() => { const up = { up: true, pos: .3, rb: true, ev: null }, P = k => ({ up: true, pos: .1, rb: true, ev: { k, ago: 0 } });
      const a = __t.lad({ st: { M: up, W: P('pull'), D: up, N240: up, N30: P('pull') } }), b = __t.lad({ st: { M: up, W: { ...up, pos: .9, ev: { k: 'ret', ago: 1 } }, D: up, N240: up, N30: up } }),
        c = __t.lad({ st: { M: up, W: P('pull'), D: { up: false, pos: .2, rb: false, ev: null } } }), d = __t.lad({ st: {} });
      return [a.all && a.side + '|' + a.verdict, b.side + '|' + b.steps[1].s + '|' + b.cur, c.side + '|' + c.cur + '|' + c.verdict, d.cur + '|' + d.verdict]; });
    if (u[0] !== 'buy|모든 단계를 통과했어요. 30분봉에서 지금 나눠서 사세요.' || !/^sell\|ok\|2$/.test(u[1]) || u[2] !== 'buy|2|일봉이 아직 내려가는 중이니 하락이 멈출 때까지 기다리세요.' || u[3] !== '0|월봉 시세를 받지 못해 판단할 수 없어요.') return '규칙 이상 ' + JSON.stringify(u);
    await page.click('#pfSigBtn'); await page.waitForFunction(() => /신호 점검</.test(document.querySelector('#pfSig').innerHTML) && !/점검 중/.test(document.querySelector('#pfSig').textContent), null, { timeout: 60000 }).catch(() => {});
    const r = await page.evaluate(() => { const it = [...document.querySelectorAll('#pfSig .sgitem:not(.sgerr)')], rows = it.map(x => x.querySelector('.sgladbtn')).filter(Boolean); const c = document.querySelector('#pfSig .sgladbtn .sgst.cur');
      const under = it.every(x => { const n = x.querySelector('.sgih'), l = x.querySelector('.sgladbtn'); return l && n.nextElementSibling === l; }), d0 = it[0] && it[0].querySelector('.sgdet');
      return { has: rows.length === it.length, n: rows.length, under, closed: !!d0 && d0.hidden, old: !!document.querySelector('#pfSig .sglad,#pfSig .sgtbl'), ok: rows.every(x => x.querySelectorAll('.sgst.cur').length === 1), anim: c ? getComputedStyle(c).animationName + ' ' + getComputedStyle(c).animationDuration : '', first: rows[0] ? rows[0].textContent : '', empty: /보유 종목이 없어요/.test(document.querySelector('#pfSig').textContent) }; });
    if (!r.empty) { await page.click('#pfSig .sgladbtn'); const o = await page.evaluate(() => { const d = document.querySelector('#pfSig .sgitem .sgdet'); return { open: !d.hidden, cols: [...d.querySelectorAll('.sgdc > .sgfl')].map(e => e.textContent).join(), st: /곡선 (상승|하락) · 띠/.test(d.textContent), lad: !!d.querySelector('.sgdlad') }; });
      if (!o.open || o.cols !== '연봉,월봉,주봉,일봉,분봉' || !o.st || !o.lad) return '자세히 이상 ' + JSON.stringify(o); await page.click('#pfSig .sgladbtn'); r.closed2 = await page.evaluate(() => document.querySelector('#pfSig .sgitem .sgdet').hidden); if (!r.closed2) return '자세히 닫힘 이상'; }
    if (process.env.GNI_SHOT) await page.locator('#pfSig').screenshot({ path: process.env.GNI_SHOT });
    if (!r.empty && (!r.has || !r.n || !r.under || !r.closed || r.old || !r.ok || !/sgBlink 3s/.test(r.anim) || !/단계 확인(매수|매도) 쪽월 \S/.test(r.first) || /[✅⏳⛔🪜🟢🔴]/.test(r.first) || !/\/\S/.test(r.first))) return '화면 이상 ' + JSON.stringify(r);
    if (!r.empty) { const amb = await page.evaluate(() => [...document.querySelectorAll('#pfSig .sgitem')].filter(x => x.querySelector('.sgladbtn') && /우세/.test(x.querySelector('.sgih').textContent)).length); if (amb) return '종목명 옆 우세 판정이 단계 확인과 함께 남아 있음 ' + amb; }
    if (!r.empty) { await page.emulateMedia({ reducedMotion: 'reduce' }); const rm = await page.evaluate(() => getComputedStyle(document.querySelector('#pfSig .sgladbtn .sgst.cur')).animationName); await page.emulateMedia({ reducedMotion: 'no-preference' });
      if (rm !== 'sgBlink') return '윈도 애니메이션 끔 상태에서 깜빡임 안 됨 ' + rm; }
    const tg = await page.evaluate(async () => (await __t.sigTg()).join('\n'));
    if (/[✅⏳⛔🪜]/.test(tg) || /<b>[^<]+<\/b> (매수|매도) 쪽 우세\n   단계/.test(tg) || (/종목 신호 ·/.test(tg) && /■ /.test(tg) && !/\n   단계\((매수|매도) 쪽\): 월 /.test(tg) && !/⚪ 신호 없음/.test(tg))) return '텔레그램에 단계 확인 없음 ' + tg.slice(0, 300);
    return true;
  });

  await check('근접(띠 넓이 15%·최대 5%) = 준비만 · 1% 터치 그대로 · 차트 옅은 점선 · 백테스트 기준 1%·근접·5%', async () => {
    const r = await page.evaluate(() => { const N = 6, up = Array(N).fill(110), dn = Array(N).fill(90), cv = [1, 2, 3, 4, 5, 6];
      /* 띠 90~110 → 근접 = 3%(15%×22% → 최대 3%) : 92 = 눌림 근접, 90.5 = 터치(눌림), 107 = 되돌림 근접, 109.5 = 터치(되돌림) */
      const E = __t.bandEv([100, 92, 100, 90.5, 107, 109.5], up, dn, cv), W5 = __t.bandEv([100, 83.5, 100, 76.5], [120, 120, 120, 120], [80, 80, 80, 80], [1, 2, 3, 4]); /* 띠 80~120 → 근접 최대 5%: 83.5(4.4%) = 근접, 76.5 = 아님 */
      const o = (nr, x) => ({ up: true, pos: .3, rb: true, ev: null, nr, ...x }), S = __t.ladStep;
      return { E: [E.up.join(), E.upN.join(), E.ret.join(), E.retN.join()].join('|'), W5: W5.upN.join(),
        b4: S(4, o('dn'), true).join(), b0: S(0, o('dn'), true).join(), b1u: S(1, o('up', { pos: .8 }), true).join(), s1: S(1, o('up', { pos: .8 }), false).join(), s2: S(2, o('up'), false).join(), s4: S(4, o('up'), false).join(),
        v: __t.lad({ st: { M: o(null), W: o('dn'), D: o(null), N240: o(null), N30: o('dn') } }), th: ['1', 'near', '5'].map(k => __t.pbSig(k).join('/')) }; });
    if (r.E !== '3|1|5|4' || r.W5 !== '1') return '근접 계산 이상 ' + r.E + ' / 5% ' + r.W5;
    if (r.b4 !== 'wait,눌림 근접' || r.b0 !== 'ok,눌림 근접' || r.b1u !== 'wait,되돌림 근접' || r.s1 !== 'ok,되돌림 근접' || r.s2 !== 'wait,되돌림 근접 · 보유' || r.s4 !== 'wait,되돌림 근접') return '단계 규칙 이상 ' + JSON.stringify(r);
    if (r.v.all || r.v.cur !== 4 || !/눌림 근처까지 왔지만 아직 닿지 않았으니/.test(r.v.verdict)) return '근접이 통과로 잡힘 ' + JSON.stringify(r.v);
    const n = r.th.map(x => +x.split('/')[0]); if (!(n[0] <= n[2])) return '백테스트 기준 이상 ' + r.th.join(' ');
    const ln = await page.evaluate(() => __t.nearLines()); if (ln[0] + ln[1] === 0) return '차트 근접 점선 없음 ' + ln;
    const tb = await page.$('section[data-sec="bk"] .gtabs [data-g="pb"]'); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(150);
    await page.click('#pbTh [data-th="near"]'); await page.waitForTimeout(100);
    const h = await page.evaluate(() => [(document.querySelector('#pbTh [aria-pressed="true"]') || {}).textContent, (document.querySelector('#pbSimple .pbhead') || {}).textContent]);
    await page.click('#pbTh [data-th="1"]'); await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    if (h[0] !== '근접' || !/닿음 기준 근접/.test(h[1] || '')) return '기준 버튼 이상 ' + JSON.stringify(h);
    return true;
  });

  await check('월봉 쌍봉 + MACD 약화 (1~6개월 · ±15% · 막대 절반 이하) · 흰 선 범례 · 체크리스트 · 단계 글자 · 백테스트 비교', async () => {
    const r = await page.evaluate(() => { const mk = top2 => { const C = []; for (let i = 0; i < 24; i++) C.push(50 + i * .4); for (let i = 1; i <= 7; i++) C.push(60 + i * 6.4);
        C.push(72, 76, top2, 95, 88); for (let i = 0; i < 14; i++) C.push(85 - i); return C.map((c, i) => { const d = `20${String(10 + Math.floor(i / 12)).padStart(2, '0')}-${String(i % 12 + 1).padStart(2, '0')}`; return { d: d + '-28', k: d, o: c, h: i === 30 ? 106 : i === 33 ? top2 * 1.01 : c * 1.005, l: c * .99, c, v: 1 }; }); };
      return [__t.dblTop(mk(103)).join(), __t.dblTop(mk(125)).join()]; });
    if (r[0] !== '30/33/35/47' || r[1] !== '') return '판정 이상 ' + JSON.stringify(r);
    const L = await page.evaluate(() => { const up = { up: true, pos: .3, rb: true, ev: null }; const a = __t.lad({ st: { M: { ...up, dt: 1 }, W: { ...up, ev: { k: 'pull', ago: 0 } }, D: up, N240: up, N30: { ...up, ev: { k: 'pull', ago: 0 } } } }); return [a.all, a.steps[0].lb, a.verdict]; });
    if (!L[0] || L[1] !== '상승 · 쌍봉 경고' || !/쌍봉 경고 중이니 조심하세요/.test(L[2])) return '단계 글자 이상 ' + JSON.stringify(L);
    const ui = await page.evaluate(() => ({ lg: !!document.querySelector('#chartLegend span[data-lg="dt"]'), ck: /월봉 쌍봉 \+ MACD 약화/.test(document.body.textContent) }));
    if (!ui.lg || !ui.ck) return '범례·체크리스트 이상 ' + JSON.stringify(ui);
    const tb = await page.$('section[data-sec="bk"] .gtabs [data-g="pb"]'); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(150);
    await page.click('#pbDt [data-dt="1"]'); await page.waitForTimeout(100); const h = await page.evaluate(() => (document.querySelector('#pbSimple .pbhead') || {}).textContent || '');
    await page.click('#pbDt [data-dt="0"]'); await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    if (!/쌍봉 경고 때 절반\(\d+번\)/.test(h)) return '백테스트 비교 이상 ' + h;
    return true;
  });

  await check('주봉눌림스캔(미국): 나스닥 300·다우 30·S&P 100 중복 제외 · 눌림/근접 5% · 주봉 결과 안 일·월봉 탭 · 차트 이동 · 관심종목 추가', async () => {
    await page.evaluate(() => { const s = document.querySelector('section[data-sec="scan"]'); s.scrollIntoView(); document.querySelector('#scanTabs [data-g="us"]').click(); });
    if (!(await page.isVisible('#usBtn'))) return '스캔 버튼이 안 보임';
    await page.click('#usBtn'); await page.waitForFunction(() => !document.querySelector('#usBtn').disabled && /종목 ·/.test(document.querySelector('#usStatus').textContent), null, { timeout: 120000 });
    const r = await page.evaluate(() => { const S = JSON.parse(localStorage.getItem('gni_usScan') || 'null') || {}; const rows = [...document.querySelectorAll('#usScan .ustbl tbody tr')];
      return { st: document.querySelector('#usStatus').textContent, total: S.total, ks: [...new Set((S.hits || []).map(x => x.k))].join(), near: (S.hits || []).filter(x => x.k === 'near').every(x => x.gap > .01 && x.gap <= .05), pull: (S.hits || []).filter(x => x.k === 'pull').every(x => x.ago <= 2), rows: rows.length, hits: (S.hits || []).length, dup: new Set((S.hits || []).map(x => x.sym)).size === (S.hits || []).length, tags: [...document.querySelectorAll('#usScan .ustag')].length }; });
    if (!r.total || r.total < 150 || r.rows !== r.hits || !r.near || !r.pull || !r.dup || (r.hits && !r.tags) || !/예시 데이터/.test(r.st)) return '스캔 결과 이상 ' + JSON.stringify(r);
    if (r.rows) { const sym = await page.evaluate(() => document.querySelector('#usScan .ustbl [data-us-add]').dataset.usAdd); await page.click('#usScan .ustbl [data-us-add]');
      const inWl = await page.evaluate(s => (JSON.parse(localStorage.getItem('gni_watchGroups') || '[]') || []).some(g => (g.items || []).some(w => w.sym === s)) || /이미|추가했어요/.test(document.body.textContent), sym); if (!inWl) return '관심종목 추가 안 됨 ' + sym;
      await page.click('#usScan .ustbl [data-sg-sym]'); await page.waitForTimeout(600); const tf = await page.evaluate(() => __t.tfNow()); if (tf !== 'W') return '주봉 차트로 이동 안 됨 ' + tf; }
    const S = await page.evaluate(() => JSON.parse(localStorage.getItem('gni_usScan')));
    if (S.hits.length) {
      if (!S.dm || !S.hits.every(x => 'sD' in x && 'sM' in x)) return '주봉 결과 일·월봉 확인 안 됨';
      if (!S.hits.every(x => [x.sD, x.sM].every(j => !j || (j.k === 'near' ? j.gap > .01 && j.gap <= .05 : j.ago <= 2)))) return '일·월봉 판정 이상';
      for (const T of ['D', 'M']) {
        await page.evaluate(t => { const s = document.querySelector('section[data-sec="scan"]'); s.scrollIntoView(); document.querySelector('#scanTabs [data-g="us"]').click(); document.querySelector(`#usSub [data-sub="${t}"]`).click(); }, T);
        const nm = T === 'D' ? '일봉' : '월봉', want = S.hits.filter(x => x['s' + T]).length;
        const q = await page.evaluate(t => ({ rows: document.querySelectorAll('#usScan .ustbl tbody tr').length, sg: [...document.querySelectorAll('#usScan [data-sg-sym]')].every(b => b.dataset.sgTf === t), sec: document.querySelector('#usScan .ussec b').textContent, on: document.querySelector('#usSub [aria-pressed="true"]').dataset.sub }), T);
        if (q.rows !== want || !q.sg || !q.sec.includes(nm) || q.on !== T) return nm + ' 탭 이상 ' + JSON.stringify({ ...q, want });
        if (q.rows) { await page.click('#usScan .ustbl [data-sg-sym]'); await page.waitForTimeout(600); const t2 = await page.evaluate(() => __t.tfNow()); if (t2 !== T) return nm + ' 차트로 이동 안 됨 ' + t2; }
      }
      await page.evaluate(() => { const s = document.querySelector('section[data-sec="scan"]'); s.scrollIntoView(); document.querySelector('#scanTabs [data-g="us"]').click(); document.querySelector('#usSub [data-sub="W"]').click(); });
      if (await page.evaluate(n => document.querySelectorAll('#usScan .ustbl tbody tr').length !== n, S.hits.length)) return '주봉 결과 복귀 안 됨';
    }
    await page.evaluate(() => { document.querySelector('#scanTabs [data-g="wl"]').click(); scrollTo(0, 0); });
    return true;
  });

  await check('화면 가득 (양옆 여백 6px 이하 · 넓은 창에서도)', async () => {
    const r = await page.evaluate(() => { const vw = document.documentElement.clientWidth, b = document.querySelector('.grid-main').getBoundingClientRect(), bm = getComputedStyle(document.body).marginLeft; return { l: Math.round(b.left), r: Math.round(vw - b.right), bm }; });
    if (r.bm !== '0px' || r.l > 6 || r.r > 6) return '양옆 여백 ' + JSON.stringify(r);
    return true;
  });

  await check('번짐 효과 없음 (글자·숫자·그래프: 그림자·글로우·흐림·그라데이션 번짐·겹침 합성)', async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app', 'index.html'), 'utf8');
    const bad = [/text-shadow/, /box-shadow/, /drop-shadow/, /blur\(/, /shadowBlur=[1-9]/, /feGaussianBlur/, /mix-blend-mode/, /createLinearGradient|createRadialGradient/].filter(r => r.test(src)).map(String);
    if (bad.length) return '남은 번짐 ' + bad.join(' ');
    const css = await page.evaluate(() => [...document.querySelectorAll('body *')].slice(0, 4000).filter(e => { const c = getComputedStyle(e); return c.textShadow !== 'none' || c.boxShadow !== 'none' || (c.filter && c.filter !== 'none'); }).length);
    if (css) return `화면에 번짐 효과 ${css}곳`;
    return true;
  });

  await check('텔레그램 = 관심종목 신호 점검 결과만 · 시간 설정 칸 · 예전 포함 항목 삭제', async () => {
    const r = await page.evaluate(async () => { const L = await __t.sigTg(); return { txt: L.join('\n'), inc: !!document.querySelector('#tgIncH,#tgIncW,#tgIncT'), times: !!document.querySelector('#tgTimeUS') && !!document.querySelector('#tgTimeKR') }; });
    if (r.inc || !r.times) return '설정 칸 이상 ' + JSON.stringify({ inc: r.inc, times: r.times });
    if (!/관심종목 신호 점검/.test(r.txt) || !/종목 신호 · 🟢 눌림 \d+/.test(r.txt) || /공포·탐욕|오늘 할 일|일일 시그널|보유 종목/.test(r.txt)) return '문구 이상 ' + r.txt.slice(0, 300);
    return true;
  });

  // 매매 신호 스캐너 재구성 (2026-12-03): 관심종목 · 외국인 매집 탭만 · 추가 칸 그룹 고르기 · 📡 신호 점검
  await check('스캐너 재구성 · 관심종목 그룹 고르기 · 신호 점검', async () => {
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#scanTabs [data-g]')].map(b => b.dataset.g).join());
    if (tabs !== 'wl,fg,us') return '스캐너 탭 이상 ' + tabs;
    { const tg = await page.evaluate(() => { const T = document.querySelector('#wlTab'), S = document.querySelector('#wlSub'); document.querySelector('#scanTabs [data-g="fg"]').click(); const a = S.hidden; T.click(); const b = S.hidden; T.click(); const c = S.hidden; T.click(); return [a, b, c, S.hidden, T.textContent.trim()]; });
      if (!(tg[1] === false && tg[2] === true && tg[3] === false && /▾/.test(tg[4]))) return '관심종목 누르면 그룹 열고 닫기 이상 ' + JSON.stringify(tg); }
    { const bar = await page.evaluate(() => { document.querySelector('#scanTabs [data-g="fg"]').click(); const h = document.querySelector('#wlSigBar').hidden; document.querySelector('#scanTabs [data-g="wl"]').click(); const B = document.querySelector('#wlSigBar'), T = document.querySelector('#scanTabs'); return { fgHidden: h, wlShown: !B.hidden, sameRow: Math.abs(B.getBoundingClientRect().top - T.getBoundingClientRect().top) < 40, nameBox: !!document.querySelector('#wlGroupName') }; });
      if (!bar.fgHidden || !bar.wlShown || !bar.sameRow || bar.nameBox) return '신호 점검 버튼 위치 이상 ' + JSON.stringify(bar); }
    if (await page.evaluate(() => ['#btnScan', '#scanList', '#btnWlScan', '#btnWlScanAll', '#wlList', '#wlOnlyBuy'].filter(s => document.querySelector(s)).join())) return '예전 스캔 화면이 남아 있음';
    await page.evaluate(() => { const s = document.querySelector('section[data-sec="scan"]'); s.scrollIntoView(); document.querySelector('#scanTabs [data-g="wl"]').click(); });
    const opts = await page.evaluate(() => [...document.querySelectorAll('#wlGroupSel option')].map(o => o.value));
    if (opts.length < 2 || opts[opts.length - 1] !== 'new') return '그룹 고르기 이상 ' + opts.join();
    await page.selectOption('#wlGroupSel', 'new'); await page.waitForTimeout(200);
    if (!(await page.isVisible('#wlGName'))) return '새 그룹 이름 입력칸이 안 열림';
    await page.fill('#wlGName', '점검그룹임시'); await page.press('#wlGName', 'Enter'); await page.waitForTimeout(150);
    { const r1 = await page.evaluate(() => ({ edit: !!document.querySelector('#wlGName'), on: (document.querySelector('#wlGroups [aria-selected="true"]') || {}).textContent || '' }));
      if (r1.edit || !/점검그룹임시/.test(r1.on)) return '새 그룹 이름 저장 이상 ' + JSON.stringify(r1); }
    await page.click('#wlRename'); await page.fill('#wlGName', '점검그룹'); await page.click('#wlGroups [data-gsave]'); await page.waitForTimeout(150);
    await page.click('#wlRename'); await page.fill('#wlGName', '취소될이름'); await page.press('#wlGName', 'Escape'); await page.waitForTimeout(150);
    const g = await page.evaluate(() => ({ sel: document.querySelector('#wlGroupSel').selectedOptions[0].textContent, tab: (document.querySelector('#wlGroups .on, #wlGroups [aria-selected="true"]') || {}).textContent || '' }));
    if (!/점검그룹/.test(g.sel)) return '새 그룹 만들기 이상 ' + JSON.stringify(g);
    await page.fill('#wlInput', 'TQQQ'); await page.click('#wlForm button[type="submit"]'); await page.waitForFunction(() => /TQQQ/.test(document.querySelector('#wlChips').textContent), null, { timeout: 15000 }).catch(() => {});
    if (!/TQQQ/.test(await page.textContent('#wlChips'))) return '고른 그룹에 추가 안 됨';
    await page.click('#wlSigBtn'); await page.waitForFunction(() => /신호 점검</.test(document.querySelector('#wlSig').innerHTML) && !/점검 중/.test(document.querySelector('#wlSig').textContent), null, { timeout: 60000 }).catch(() => {});
    const b = await page.evaluate(() => ({ vis: !document.querySelector('#wlSig').hidden, txt: document.querySelector('#wlSig').textContent, sel: !document.querySelector('#wlSigMin'), rows: document.querySelectorAll('#wlSig .sgitem').length }));
    if (!b.vis || !/점검그룹 신호 점검/.test(b.txt) || !b.sel || b.rows !== 1) return '관심종목 신호 점검 이상 ' + JSON.stringify({ ...b, txt: b.txt.slice(0, 120) });
    await page.evaluate(() => { try { groups = groups.filter(x => x.name !== '점검그룹'); gIdx = 0; saveGroups(); renderGroups(); document.querySelector('#wlSig').hidden = true; } catch (e) {} });
    return true;
  });

  await check('눌림 매수 탭 간단 비교 · 눌림 매매(기본 50%·눌림 100%·되돌림 30%/전량) vs 단순 보유 · 봉·기간 버튼 · 자세히 접힘', async () => {
    const tb = await page.$('section[data-sec="bk"] .gtabs [data-g="pb"]'); await tb.scrollIntoViewIfNeeded(); await tb.click(); await page.waitForTimeout(200);
    const get = () => page.evaluate(() => { const S = document.querySelector('#pbSimple'); return { head: (S.querySelector('.pbhead') || {}).textContent || '', cards: [...S.querySelectorAll('.pbbig')].map(e => e.textContent), lines: S.querySelectorAll('svg polyline').length, rule: /지금 비중 \d+%/.test(S.textContent) && /기본 50%/.test(S.textContent) && /보유분 30%/.test(S.textContent), more: document.querySelector('#pbMore').open, tf: (document.querySelector('#pbTf [aria-pressed="true"]') || {}).textContent, yr: (document.querySelector('#pbYr [aria-pressed="true"]') || {}).textContent }; });
    const a = await get();
    if (a.cards.length !== 2 || a.lines !== 2 || a.more || !a.rule || !/더 좋았어요|비슷했어요/.test(a.head) || !a.cards.every(t => /^[+-]\d+\.\d%$/.test(t))) return '간단 비교 이상 ' + JSON.stringify(a);
    await page.click('#pbTf [data-tf="W"]'); await page.click('#pbYr [data-y="0"]'); await page.waitForTimeout(100); const b = await get();
    await page.click('#pbTf [data-tf="D"]'); await page.click('#pbYr [data-y="5"]');
    await page.click('section[data-sec="bk"] .gtabs [data-g="bt"]'); await page.evaluate(() => scrollTo(0, 0));
    return /주봉/.test(b.tf) && b.yr === '전체' && /주봉 · 전체/.test(b.head) && b.cards.length === 2 ? true : '버튼 전환 이상 ' + JSON.stringify(b);
  });

  await check('🔥 핫이슈 창 · 해외 8·국내 2 · 지수·등락·실적 · 닫기', async () => {
    await page.click('#hotFab'); await page.waitForFunction(() => document.querySelectorAll('#hotBody .hotlist li').length >= 10, null, { timeout: 8000 }).catch(() => {});
    const r = await page.evaluate(() => { const B = document.querySelector('#hotBody'), L = [...B.querySelectorAll('.hotlist:not(.hotstk)')]; return { stk: B.querySelectorAll('.hotstk li').length, us: L[0] ? L[0].children.length : 0, kr: L[1] ? L[1].children.length : 0, idx: B.querySelectorAll('.hotidx span').length, chips: B.querySelectorAll('.hotchip').length, demo: /예시 데이터/.test(B.textContent), n: /보도 \d+곳/.test(B.textContent) }; });
    await page.click('#hotClose');
    if (r.stk !== 3 || r.us !== 8 || r.kr !== 2 || r.idx !== 5 || r.chips < 6 || !r.demo || !r.n) return '핫이슈 창 이상 ' + JSON.stringify(r);
    const fs2 = require('fs'), wf = fs2.readFileSync(require('path').resolve(__dirname, '../.github/workflows/hot-issues.yml'), 'utf8'), tl = fs2.readFileSync(require('path').resolve(__dirname, '../tools/hot_issues.js'), 'utf8');
    if (!/30 22 \* \* 0-4/.test(wf) || !/0 7 \* \* 1-5/.test(wf) || !/TELEGRAM_BOT_TOKEN/.test(wf) || !/function hotPick/.test(tl)) return '깃허브 자동 실행 파일 이상';
    return true;
  });

  await check('위험 신호판 · 8개 신호·종합·그래프 / 떠 있는 버튼 끌어서 이동·저장', async () => {
    await page.click('#rkFab'); await page.waitForFunction(() => document.querySelectorAll('#rkBody .rkcard').length === 8, null, { timeout: 10000 }).catch(() => {});
    const r = await page.evaluate(() => ({ cards: document.querySelectorAll('#rkBody .rkcard').length, segs: document.querySelectorAll('#rkBody .rkseg').length, sp: document.querySelectorAll('#rkBody svg.rksp polyline').length, hist: !!document.querySelector('#rkBody svg.rkhist rect'), verd: /평온|주의|경계/.test(document.querySelector('#rkBody .rkverd')?.textContent || ''), bt: document.querySelectorAll('#rkBody .rkbt').length, demo: /예시 데이터/.test(document.querySelector('#rkBody').textContent) }));
    await page.click('#rkClose');
    if (r.cards !== 8 || r.segs !== 8 || r.sp < 6 || !r.hist || !r.verd || r.bt !== 8 || !r.demo) return '위험 신호판 이상 ' + JSON.stringify(r);
    const f = await page.$('#guFab'), b0 = await f.boundingBox();
    await page.mouse.move(b0.x + 20, b0.y + 10); await page.mouse.down(); await page.mouse.move(500, 400, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(60);
    const b1 = await f.boundingBox(), open = await page.$eval('#guPanel', e => !e.hidden), saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gni_fabPos') || '{}').guFab);
    await page.evaluate(() => localStorage.removeItem('gni_fabPos')); await page.$eval('#guFab', e => { e.style.left = ''; e.style.top = ''; e.style.bottom = ''; });
    if (Math.abs(b1.x - 480) > 4 || open || !saved) return `끌어서 이동 이상 (${Math.round(b1.x)},${Math.round(b1.y)} · 열림 ${open} · 저장 ${!!saved})`;
    return true;
  });

  await check('💧 유동성 창 · 지수(최고=100)·날씨 · 비교 선 3개 · 사건 좌표·괴리 해설 켬/끔 · 누르면 원인 한 줄 · 민감도 순위', async () => {
    await page.evaluate(() => localStorage.removeItem('gni_lqOpt'));
    await page.click('#lqFab'); await page.waitForFunction(() => document.querySelectorAll('#lqSv path').length >= 4, null, { timeout: 10000 }).catch(() => {});
    const q = () => page.evaluate(() => ({ open: !document.querySelector('#lqPanel').hidden, paths: document.querySelectorAll('#lqSv path').length, ev: document.querySelectorAll('#lqSv [data-lq-e]').length, gp: [...document.querySelectorAll('#lqSv [data-lq-e]')].filter(g => /[A-Z]/.test(g.textContent)).length, now: document.querySelector('#lqBody .lqnow')?.textContent || '', w: document.querySelector('#lqBody .lqw')?.textContent || '', demo: /예시 데이터/.test(document.querySelector('#lqBody').textContent), fab: document.querySelector('#lqFab').textContent }));
    const a = await q();
    if (!a.open || a.paths !== 4 || a.ev !== 25 || a.gp !== 8 || !/\d+ \/ 100/.test(a.now) || !/순풍|잔잔|역풍/.test(a.w) || !a.demo || !/유동성 \d+/.test(a.fab)) return '유동성 창 이상 ' + JSON.stringify(a);
    await page.click('#lqBody [data-lq-tg="ev"]'); const b = await q(); if (b.ev !== 8 || b.gp !== 8) return '사건 좌표 끄기 이상 ' + JSON.stringify(b);
    await page.click('#lqSv [data-lq-e]'); await page.waitForTimeout(80);
    const pop = await page.evaluate(() => { const p = document.querySelector('#lqPop'); return { show: !p.hidden, g: p.classList.contains('g'), txt: p.textContent, info: document.querySelector('#lqInfo').textContent }; });
    if (!pop.show || !pop.g || pop.txt.length < 15 || !/—/.test(pop.info)) return '괴리 해설 누르기 이상 ' + JSON.stringify(pop);
    await page.click('#lqBody [data-lq-tg="gp"]'); const c = await q(); if (c.ev !== 0) return '괴리 해설 끄기 이상 ' + JSON.stringify(c);
    if (await page.evaluate(() => !document.querySelector('#lqPop').hidden)) return '끈 뒤에도 설명 창이 남음';
    await page.click('#lqBody [data-lq-tg="ev"]'); await page.click('#lqBody [data-lq-tg="gp"]');
    await page.click('#lqBody [data-lq-c="2"]'); await page.click('#lqBody [data-lq-m="yoy"]'); const d = await q();
    if (d.paths !== 3 || d.ev !== 25 || !/%/.test(await page.evaluate(() => [...document.querySelectorAll('#lqSv text')].map(t => t.textContent).join(' ')))) return '1년 변화·QLD 끄기 이상 ' + JSON.stringify(d);
    await page.click('#lqBody [data-lq-sens]'); await page.waitForFunction(() => document.querySelectorAll('#lqSens .lqst tbody tr').length >= 16, null, { timeout: 15000 }).catch(() => {});
    const se = await page.evaluate(() => { const tr = [...document.querySelectorAll('#lqSens .lqst tbody tr')]; const r = tr.map(t => parseFloat(t.children[2].textContent)); return { n: tr.length, sorted: r.every((v, i) => !i || isNaN(v) || isNaN(r[i - 1]) || v <= r[i - 1] + 1e-9), inr: r.every(v => isNaN(v) || (v >= -1 && v <= 1)), short: /IBIT[\s\S]*짧음/.test(tr.find(t => /IBIT/.test(t.textContent))?.textContent || ''), demo: /예시 데이터/.test(document.querySelector('#lqSensSt').textContent), up: tr.filter(t => /%/.test(t.children[3].textContent)).length }; });
    if (se.n !== 16 || !se.sorted || !se.inr || !se.short || !se.demo || se.up < 10) return '유동성 민감도 순위 이상 ' + JSON.stringify(se);
    await page.click('#lqSens [data-lq-sh]'); const hd = await page.evaluate(() => ({ rows: document.querySelectorAll('#lqSens .lqst tbody tr').length, car: document.querySelector('#lqSens h3').textContent, saved: localStorage.getItem('gni_lqSensHide'), note: !document.querySelector('#lqNote').hidden }));
    await page.click('#lqSens [data-lq-sh]'); const sh = await page.evaluate(() => document.querySelectorAll('#lqSens .lqst tbody tr').length);
    if (hd.rows || hd.note || !/▸/.test(hd.car) || hd.saved !== '1' || sh !== 16 || await page.evaluate(() => document.querySelector('#lqNote').hidden)) return '민감도 순위 숨기기 이상 ' + JSON.stringify({ hd, sh });
    const opt = await page.evaluate(() => JSON.parse(localStorage.getItem('gni_lqOpt')));
    await page.evaluate(() => localStorage.removeItem('gni_lqOpt')); await page.click('#lqSens [data-sg-sym]'); await page.waitForTimeout(300);
    if (await page.evaluate(() => !document.querySelector('#lqPanel').hidden)) { await page.click('#lqClose'); return '순위 종목 눌러도 창이 안 닫힘'; }
    await page.evaluate(() => scrollTo(0, 0));
    if (opt.m !== 'yoy' || opt.c[2] !== 0) return '설정 저장 이상 ' + JSON.stringify(opt);
    return true;
  });

  await check('💧 유동성 · FRED 실패 시 한 번 더 시도 · 지난 자료로 표시 · 쉬운 안내', async () => {
    const r = await page.evaluate(async () => {
      let n = 0; const keep = __t.lqFetch(async () => { n++; throw new Error('HTTP 502'); });
      let msg = ''; try { await __t.lqTry('WALCL'); } catch (e) { msg = e.message; } __t.lqFetch(keep);
      document.querySelector('#lqFab').click(); await new Promise(r => setTimeout(r, 200)); const old = __t.lqGet();
      __t.lqSet({ ...old, stale: 'FRED WALCL 응답 없음 · HTTP 502', day: '2026-12-06' }); await new Promise(r => setTimeout(r, 400)); const st = (document.querySelector('#lqStale') || {}).textContent || '', svg = document.querySelectorAll('#lqSv path').length;
      __t.lqSet({ err: 'FRED WALCL 응답 없음' }); const er = document.querySelector('#lqBody').textContent;
      __t.lqSet(old); document.querySelector('#lqClose').click(); return { n, msg, st, svg, er };
    });
    const ps = require('fs').readFileSync(require('path').resolve(__dirname, '../app/server.ps1'), 'utf8');
    if (!/\$isFred/.test(ps) || !/System32\\curl\.exe/.test(ps) || !/Fred-IsCsv/.test(ps) || !/SendText \$ctx 502 \("FRED "/.test(ps)) return '서버 FRED 두 번째 시도(curl)·이유 전달 없음';
    /* 단위(2026-12-12): WALCL·WTREGEN 백만 달러 · RRPONTSYD 십억 달러 → 순유동성 조 달러(양수) · 예전 단위 캐시는 버림 */
    const u = await page.evaluate(() => { const A = [], T = [], Rr = []; for (let i = 0; i < 120; i++) { const d = new Date(Date.UTC(2020, 0, 1 + i * 7)).toISOString().slice(0, 10); A.push([d, 6600000 + i * 1000]); T.push([d, 800000]); Rr.push([d, 50]); }
      const rows = __t.lqRows(A, T, Rr, []); let bad = ''; try { __t.lqRows(A, T.map(([d, v]) => [d, v * 1000]), Rr, []) } catch (e) { bad = e.message }
      return { v: rows[0].v, n: rows.length, bad, okOld: __t.lqOk({ rows: [{}], day: 'x' }), okNew: __t.lqOk({ rows: [{}], ver: 2 }) }; });
    if (Math.abs(u.v - 5.75) > 0.01 || !/값 이상/.test(u.bad) || u.okOld || !u.okNew) return '유동성 단위 이상 ' + JSON.stringify(u);
    return r.n === 2 && /FRED WALCL 응답 없음 · HTTP 502/.test(r.msg) && /2026-12-06에 받은 자료/.test(r.st) && r.svg >= 4 && /몇 분 뒤 다시/.test(r.er) ? true : 'FRED 실패 처리 이상 ' + JSON.stringify(r);
  });

  await check('투자 대가 창 · 공통+11명 탭 · 예시 표 · 편입·편출 · 펠로시 거래', async () => {
    await page.click('#guFab'); await page.waitForTimeout(80);
    const r1 = await page.evaluate(() => ({ open: !document.querySelector('#guPanel').hidden, tabs: document.querySelectorAll('#guTabs [data-gu]').length, rows: document.querySelectorAll('#guBody .gutable tbody tr').length, demo: /예시 데이터/.test(document.querySelector('#guBody').textContent), inq: /편입/.test(document.querySelector('#guBody thead')?.textContent || ''), out: /편출/.test(document.querySelector('#guBody').textContent), btn: document.querySelectorAll('#guBody [data-gu-q]').length }));
    if (!r1.open || r1.tabs !== 12 || r1.rows < 10 || !r1.demo || !r1.inq || !r1.out || r1.btn < 10) return '버핏 탭 이상 ' + JSON.stringify(r1);
    await page.click('#guTabs [data-gu="pel"]'); await page.waitForTimeout(60);
    const r2 = await page.evaluate(() => ({ rows: document.querySelectorAll('#guBody .gutable tbody tr').length, tx: /최근 거래/.test(document.querySelector('#guBody').textContent), dt: /2026-10-20/.test(document.querySelector('#guBody').textContent) }));
    if (r2.rows < 5 || !r2.tx || !r2.dt) return '펠로시 탭 이상 ' + JSON.stringify(r2);
    await page.click('#guTabs [data-gu="all"]'); await page.waitForTimeout(120);
    const r3 = await page.evaluate(() => { const B = document.querySelector('#guBody'); return { h3: B.querySelectorAll('h3.guh3').length, rows: B.querySelectorAll('.gutable tbody tr').length, who: B.querySelectorAll('.guwho').length, n: /자료 11\/11명/.test(B.textContent), dots: B.querySelectorAll('.gun').length }; });
    if (r3.h3 !== 5 || r3.rows < 10 || r3.who < 20 || !r3.n || r3.dots < 5) return '공통 통계 탭 이상 ' + JSON.stringify(r3);
    const bb = await page.evaluate(() => ({ cards: document.querySelectorAll('#guBody .gububc').length, dots: document.querySelectorAll('#guBody .gububi').length, names: [...document.querySelectorAll('#guBody .gububh b')].map(e => e.textContent) }));
    if (bb.cards < 2 || bb.dots < 5 || !bb.names.some(n => /AI·/.test(n))) return '섹터 버블 이상 ' + JSON.stringify(bb);
    if (bb.names.some(n => /섹터 확인 중/.test(n))) return '섹터가 다 채워지지 않음(섹터 확인 중 남음) ' + JSON.stringify(bb.names);
    await page.click('#guTabs [data-gu="brk"]'); await page.waitForTimeout(60);
    const tp = await page.evaluate(() => { const e = document.querySelector('#guBody .gutopc .flpn'); return e ? getComputedStyle(e).color : ''; });
    if (!/255, 225, 77/.test(tp)) return '비중 1위 노랑 이상 ' + tp;
    await page.click('#guTabs [data-gu="brk"]'); await page.keyboard.press('Escape'); await page.waitForTimeout(40);
    return eq(await page.$eval('#guPanel', e => e.hidden), true);
  });

  await check('패널 제목 누르면 펼치기/간략히 · 간략히 버튼 숨김 · ▸▾ 표시', async () => {
    const r = await page.evaluate(() => ({ titles: document.querySelectorAll('[data-coltitle]').length, btnVis: [...document.querySelectorAll('[data-collapse]')].filter(b => b.dataset.collapse !== 'calc' && b.offsetParent !== null).length }));
    if (r.titles < 10 || r.btnVis) return '제목·버튼 이상 ' + JSON.stringify(r);
    const st = await page.$('section[data-sec="st"] [data-coltitle]'); await st.click(); await page.waitForTimeout(40); const sh = await page.evaluate(() => [document.querySelector('[data-body="st"]').hidden, document.querySelector('#verdict').offsetParent === null]); await st.click(); await page.waitForTimeout(40);
    if (!sh[0] || !sh[1]) return '전략 신호 제목 간략히 안 됨 ' + sh;
    const ul = await page.evaluate(() => { const t = document.querySelector('[data-coltitle]'); return [...document.styleSheets].some(ss => { try { return [...ss.cssRules].some(r => /\[data-coltitle\]:hover/.test(r.selectorText || '')); } catch (e) { return false; } }); });
    if (ul) return '제목 마우스 올림 밑줄이 남아 있음';
    const t = await page.$('section[data-sec="bk"] [data-coltitle]'); await t.scrollIntoViewIfNeeded(); await t.click(); await page.waitForTimeout(60);
    const s1 = await page.evaluate(() => [document.querySelector('[data-body="bk"]').hidden, getComputedStyle(document.querySelector('section[data-sec="bk"] [data-coltitle]'), '::after').content]);
    await t.click(); await page.waitForTimeout(60); const s2 = await page.evaluate(() => document.querySelector('[data-body="bk"]').hidden);
    await page.evaluate(() => scrollTo(0, 0));
    return s1[0] === true && /▸/.test(s1[1]) && s2 === false ? true : '백테스트 제목 펼치기/간략히 이상 ' + JSON.stringify([s1, s2]);
  });

  // 10. 패널 간략히·순서 이동
  await check('패널 · 간략히 / ▲▼ 순서 이동', async () => {
    const body = '[data-body="st"]';
    await page.click('[data-coltitle=\"st\"]'); const hid = await page.$eval(body, e => e.hidden);
    await page.click('[data-coltitle=\"st\"]'); const shown = await page.$eval(body, e => !e.hidden);
    if (!hid || !shown) return '간략히/펼치기 안 됨';
    const order = () => page.evaluate(() => __t.order());
    const before = await order(); await page.click('section[data-sec="st"] .mv-dn'); const after = await order();
    await page.click('section[data-sec="st"] .mv-up'); const back = await order();
    return before !== after && back === before ? true : '순서 이동 이상';
  });

  // 11. 디자인 규칙 · 번짐 없음, 제목 네온 그린
  await check('디자인 · 번짐 없음 · 제목(5개 흰색·나머지 네온 그린)·환율·종목명·충족·설명 · 미충족 네온 레드', () => page.evaluate(() => {
    const bad = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return s.textShadow !== 'none' || s.boxShadow !== 'none'; });
    if (bad.length) return '번짐 남음: ' + bad.slice(0, 3).map(e => e.tagName + (e.id ? '#' + e.id : '.' + e.className)).join(', ');
    const c = getComputedStyle(document.querySelector('section[data-sec="st"] h2')).color; if (c !== 'rgb(57, 255, 136)') return '제목 색 ' + c;
    for (const k of ['tg']) { const w = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (w !== 'rgb(255, 255, 255)') return `${k} 제목이 흰색 아님: ${w}`; }
    for (const k of ['bk']) { const y = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (y !== 'rgb(255, 225, 77)') return `${k} 제목이 노랑 아님: ${y}`; }
    for (const k of ['pf', 'scan', 'pos']) { const g = getComputedStyle(document.querySelector(`section[data-sec="${k}"] h2`)).color; if (g !== 'rgb(57, 255, 136)') return `${k} 제목이 초록 아님: ${g}`; }
    const col = q => { const e = document.querySelector(q); return e ? getComputedStyle(e).color : 'none'; };
    if (col('#fx') !== 'rgb(57, 255, 136)' || col('#qName') !== 'rgb(57, 255, 136)') return `환율 ${col('#fx')} · 종목명 ${col('#qName')} (네온 그린이어야 함)`;
    if (document.querySelector('#btnQuery').textContent.trim() !== '시세 조회') return '조회 버튼 문구: ' + document.querySelector('#btnQuery').textContent;
    const G = 'rgb(57, 255, 136)', Rd = 'rgb(255, 51, 85)';
    const on = col('#checks .ckrow.on .ckt'), off = col('#checks .ckrow.off .ckt'), hint = col('#checks .ckhead small');
    return (on === G || on === 'none') && off === Rd && hint === G ? true : `체크리스트 색: 충족 ${on} · 미충족 ${off} · 설명 ${hint}`;
  }));

  // 🔒 앱 잠금 (2026-12-08)
  await check('🔒 앱 잠금 설정 · 위쪽 칸 · 웹은 PC 앱 안내 · 켜기/켜짐 화면 · 찾을 방법 없으면 경고', async () => {
    const r = await page.evaluate(async () => {
      const o = {}; o.mini = document.querySelector('#lockMini').textContent; o.scr = !!document.querySelector('#lockScr');
      document.querySelector('#lockBox').click(); await new Promise(r => setTimeout(r, 100)); o.web = /PC 앱/.test(document.querySelector('#lkBody').textContent); document.querySelector('#lkClose').click();
      __t.lkPop({ on: false, min: 30, email: '', tg: false }); const B = document.querySelector('#lkBody');
      o.off = ['#lkP1', '#lkP2', '#lkMin', '#lkEm', '#lkGp', '#lkOn', '#lkMailTest'].every(q => B.querySelector(q)) && B.querySelector('#lkMin').options.length === 4 && B.querySelector('#lkMin').value === '30' && /연결 안 됨/.test(B.textContent);
      B.querySelector('#lkP1').value = '123456'; B.querySelector('#lkP2').value = '123457'; B.querySelector('#lkOn').click(); o.diff = document.querySelector('#lkPMsg').textContent;
      B.querySelector('#lkP2').value = '123456'; B.querySelector('#lkOn').click(); o.warn = document.querySelector('#lkPMsg').textContent; o.btn = B.querySelector('#lkOn').textContent;
      __t.lkPop({ on: true, min: 30, email: 'k***@gmail.com', tg: true });
      o.on = ['#lkNow', '#lkCur', '#lkChange', '#lkOff', '#lkMailSave', '#lkMailDel'].every(q => B.querySelector(q)) && /켜짐/.test(B.textContent) && /연결됨/.test(B.textContent) && B.querySelector('#lkEm').placeholder === 'k***@gmail.com';
      B.querySelector('#lkOff').click(); o.cur = document.querySelector('#lkPMsg').textContent;
      document.querySelector('#lockPop').hidden = true; return o;
    });
    return r.mini === '—' && !r.scr && r.web && r.off && /서로 달라요/.test(r.diff) && /찾을 방법/.test(r.warn) && r.btn === '그래도 켜기' && r.on && /지금 비밀번호/.test(r.cur) ? true : '잠금 설정 이상 ' + JSON.stringify(r);
  });

  await check('🔁 신호 유지율 · 그때 신호가 3·10봉 뒤 다시 그린 띠에도 남는 비율 · 봉×신호 표 · 단계 확인·신호 점검에 작게', async () => {
    const u = await page.evaluate(() => {
      /* 계산 규칙: 흔들리며 오르는 선(고정 난수) → 신호가 생기고 · 유지 ≤ 횟수 · 창보다 짧으면 0번 */
      let sd = 7, v = 0; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, up = Array.from({ length: 700 }, () => { v += .002 + (rnd() - .5) * .06; return 100 * Math.exp(v); });
      const R = __t.kpCount(up, 156, 0), keys = Object.keys(R), bad = keys.filter(k => R[k][1] > R[k][0] || R[k][0] < 0);
      const tot = keys.reduce((a, k) => a + R[k][0], 0), short = __t.kpCount(up.slice(0, 100), 156, 0), sk = Object.values(short).every(v => v[0] === 0);
      __t.kpSet({ day: '2026-12-08', list: [{ sym: 'AAA', nm: 'AAA', tf: { W: { pull3: [10, 8], near3: [3, 3] } } }, { sym: 'BBB', nm: 'BBB', tf: { W: { pull3: [4, 1], near3: [4, 1] } } }], miss: [] });
      const own = __t.kpGet('AAA', 'W', 'pull', 3), avgN = __t.kpGet('AAA', 'W', 'near', 3), none = __t.kpGet('AAA', 'D', 'pull', 3), tag = __t.kpTag('AAA', 'W', { ev: { k: 'pull' } }), tag0 = __t.kpTag('AAA', 'W', { up: true });
      __t.kpSet(null);
      return { keys: keys.length, bad: bad.length, tot, sk, own, avgN, none, tag, tag0 };
    });
    if (u.keys !== 8 || u.bad || !u.tot || !u.sk) return '계산 이상 ' + JSON.stringify(u);
    if (!u.own || u.own.p !== 80 || u.own.avg || !u.avgN || u.avgN.p !== 57 || !u.avgN.avg || u.none || !/유지 80%/.test(u.tag) || !/kph/.test(u.tag) || u.tag0) return '조회 이상 ' + JSON.stringify(u);
    await page.evaluate(() => { localStorage.removeItem('gni_sigKeep'); localStorage.removeItem('gni_kpSel'); localStorage.removeItem('gni_kpLag'); });
    await page.click('#kpFab'); await page.waitForTimeout(150);
    const a = await page.evaluate(() => ({ open: !document.querySelector('#kpPanel').hidden, run: !!document.querySelector('#kpBody [data-kp-run]'), note: document.querySelectorAll('#kpBody ol.pnote li').length, fig: document.querySelectorAll('#kpBody .kpfig svg path').length, ref: /참고용/.test(document.querySelector('#kpPanel').textContent) }));
    if (!a.open || !a.run || a.note < 4 || a.fig !== 3 || !a.ref) return '창 이상 ' + JSON.stringify(a);
    await page.click('#kpBody [data-kp-run]');
    await page.waitForFunction(() => document.querySelectorAll('#kpBody .kpmx .kpcell').length === 20, null, { timeout: 90000 }).catch(() => {});
    const b = await page.evaluate(() => { const c = [...document.querySelectorAll('#kpBody .kpmx .kpcell')]; return { n: c.length, num: c.filter(x => /\d+%/.test(x.textContent)).length, col: c.filter(x => /kph|kpm|kpl/.test(x.className)).length, rows: [...document.querySelectorAll('#kpBody .kprl')].map(x => x.textContent).join(','), hd: [...document.querySelectorAll('#kpBody .kphd')].map(x => x.textContent).join(','), t: document.querySelector('#kpBody .kpt')?.textContent || '', demo: /예시 데이터/.test(document.querySelector('#kpBody .kpinfo')?.textContent || ''), opt: document.querySelectorAll('#kpSym option').length, saved: !!JSON.parse(localStorage.getItem('gni_sigKeep') || 'null') }; });
    if (b.n !== 20 || b.num < 8 || b.col !== b.num || b.rows !== '월봉,주봉,일봉,240분,30분' || b.hd !== '눌림,하락 이탈,되돌림,근접' || !/관심종목 평균 · 3봉 뒤/.test(b.t) || !b.demo || b.opt < 2 || !b.saved) return '표 이상 ' + JSON.stringify(b);
    await page.click('#kpBody [data-kp-lag="10"]'); await page.waitForTimeout(80);
    const t10 = await page.$eval('#kpBody .kpt', e => e.textContent);
    await page.selectOption('#kpSym', { index: 1 }); await page.waitForTimeout(80);
    const t1 = await page.$eval('#kpBody .kpt', e => e.textContent);
    await page.click('#kpClose');
    if (!/10봉 뒤/.test(t10) || /관심종목 평균/.test(t1) || !/10봉 뒤/.test(t1)) return `탭·종목 전환 이상 (${t10} / ${t1})`;
    /* 신호 점검: 저장된 유지율로 단계·이름표 옆 작은 % */
    await page.evaluate(() => document.querySelector('#wlSigAll').click());
    await page.waitForFunction(() => /신호 점검<\/b>/.test(document.querySelector('#wlSig')?.innerHTML || '') && !/점검 중/.test(document.querySelector('#wlSig').textContent), null, { timeout: 90000 }).catch(() => {});
    const c = await page.evaluate(() => { const box = document.querySelector('#wlSig'), sig = box.querySelectorAll('.sgchip').length + [...box.querySelectorAll('.sgdlad .sgst')].filter(x => /눌림|이탈|되돌림|근접|반등|시점/.test(x.textContent)).length; return { sig, kp: box.querySelectorAll('.sgkp').length, bad: [...box.querySelectorAll('.sgkp')].filter(x => !/^(유지 )?\d+%$/.test(x.textContent)).length }; });
    await page.evaluate(() => { localStorage.removeItem('gni_sigKeep'); __t.kpSet(null); });
    if (c.sig && !c.kp) return '신호 점검에 유지율 없음 ' + JSON.stringify(c);
    if (c.bad) return '유지율 글자 이상 ' + JSON.stringify(c);
    return true;
  });

  await check('🔒 잠금 화면 · PC 앱(서버 잠김)에서 앱 대신 비밀번호 · 틀림 안내 · 이메일/텔레그램 코드 · 전체 초기화', async () => {
    const p2 = await ctx.newPage(), e2 = [], html = fs.readFileSync(file, 'utf8'), calls = [];
    p2.on('pageerror', e => e2.push(e.message));
    await p2.route('**/*', r => {
      const u = new URL(r.request().url()); if (u.hostname !== 'localhost') return r.abort();
      calls.push(u.pathname); const J = (o, st = 200) => r.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/') return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
      if (u.pathname === '/api/lock/status') return J({ on: true, unlocked: false, min: 30, email: 'k***@gmail.com', tg: true });
      if (u.pathname === '/api/lock/unlock') return J({ error: '비밀번호가 맞지 않아요 (1/5)' }, 401);
      if (u.pathname === '/api/lock/forgot') return J({ ok: true, to: 'k***@gmail.com' });
      if (u.pathname.startsWith('/api/lock/')) return J({ ok: true });
      return J({ locked: true, error: '잠겨 있어요' }, 401);
    });
    try {
      await p2.goto('http://localhost:48765/'); await p2.waitForSelector('#lockScr', { timeout: 8000 });
      await p2.fill('#lkPw', 'wrong-pw'); await p2.click('#lkForm button'); await p2.waitForTimeout(200);
      const m1 = await p2.$eval('#lkMsg', e => e.textContent);
      await p2.click('#lkForgotBtn'); const via = await p2.$$eval('[data-lk-via]', a => a.map(b => b.dataset.lkVia).join(','));
      await p2.click('[data-lk-via="email"]'); await p2.waitForTimeout(200); const m2 = await p2.$eval('#lkMsg', e => e.textContent);
      await p2.fill('#lkCode', '12345'); await p2.click('#lkResetForm button'); const m3 = await p2.$eval('#lkMsg', e => e.textContent);
      await p2.click('#lkWipeBtn'); const wipe = await p2.$eval('#lkWipe', e => !e.hidden && /증권사 열쇠/.test(e.textContent));
      const app = await p2.evaluate(() => ({ verdict: (document.querySelector('#verdict') || {}).textContent || '', hold: !!window.__gniHold }));
      const leak = calls.filter(c => !c.startsWith('/api/lock/') && c !== '/');
      if (e2.length) return '오류 ' + e2.join(' | ');
      return /맞지 않아요/.test(m1) && via === 'email,tg' && /코드를 보냈어요/.test(m2) && /6자리/.test(m3) && wipe && !app.verdict.trim() && app.hold && !leak.length ? true : '잠금 화면 이상 ' + JSON.stringify({ m1, via, m2, m3, wipe, app, leak });
    } finally { await p2.close(); }
  });

  await check('🌟 지니 추천 · 모의 1,000만 원 · 5종목 · 종목당 20% · 손절 −10% · 전체 손실 한도 −10% · 범례 🌟지니추천', async () => {
    const u = await page.evaluate(() => {
      const p = __t.gnNew(), o = { sym: 'AAA', market: 'KR', name: 'AAA' };
      const b = __t.gnTrade(p, o, 10.7, 100000, 'buy', 't', '2026-12-07'), c1 = p.cash, q1 = p.pos.AAA && p.pos.AAA.q;
      const big = __t.gnTrade(p, o, 1000, 100000, 'buy', 't', '2026-12-07');
      const s = __t.gnTrade(p, o, 5, 90000, 'sell', 't', '2026-12-08');
      const tg = __t.gnTg({ p, trades: [s], rebal: false, msg: '' });
      return { start: p.start ? 1 : 0, q1, c1, big, sq: s && s.q, pnl: s && s.pnl, left: p.pos.AAA && p.pos.AAA.q, wk: __t.gnWeek('2026-12-11'), wk2: __t.gnWeek('2026-12-07'), tg: typeof tg === 'string' ? tg : (tg || []).join('\n') };
    });
    if (u.q1 !== 10 || Math.abs(u.c1 - (1e7 - 1e6 * 1.001)) > 1 || u.big !== null || u.sq !== 5 || !(u.pnl < -0.09 && u.pnl > -0.11) || u.left !== 5) return '매매 계산 이상 ' + JSON.stringify(u);
    if (u.wk !== '2026-12-07' || u.wk2 !== '2026-12-07' || !/지니 추천/.test(u.tg)) return '주·알림 이상 ' + JSON.stringify(u);
    const lg = await page.evaluate(() => { const e = document.querySelector('[data-lg="gn"]'); return e ? { t: e.textContent.trim(), off: e.classList.contains('off') || (window.HID ? HID.has('gn') : true) } : null; });
    if (!lg || lg.t !== '🌟지니추천') return '범례 이상 ' + JSON.stringify(lg);
    const srv = fs.readFileSync(path.join(__dirname, '..', 'app', 'server.ps1'), 'utf8');
    if (!/\/api\/gn/.test(srv) || !/gn\.json/.test(srv)) return 'server.ps1 /api/gn 없음';
    await page.evaluate(() => localStorage.removeItem('gni_gnPf'));
    await page.click('#gnFab'); await page.waitForTimeout(200);
    const st = await page.$('#gnBody [data-gn-run]'); if (!st) return '시작 버튼 없음'; await st.click();
    await page.waitForFunction(() => { const g = __t.gnGet(); return g && g.eq && g.eq.length; }, null, { timeout: 120000 }).catch(() => {}); await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const g = __t.gnGet(); if (!g) return null; const V = __t.gnVal(g), w = Object.values(g.pos).map(x => x.q * x.px / V); return { n: w.length, max: Math.max(0, ...w), cand: (g.cand || []).length, sum: !!document.querySelector('#gnBody .gnsum'), demo: /예시 데이터/.test(document.querySelector('#gnPanel').textContent), ref: /참고용/.test(document.querySelector('#gnPanel').textContent), V }; });
    const j = await page.evaluate(() => { const g = __t.gnGet(), q = g && g.gj; if (!q) return null; const V = __t.gnVal(q), w = Object.values(q.pos).map(x => x.q * x.px / V); return { month: q.month, plan: !!q.plan, eq: q.eq.length, max: Math.max(0, ...w), n: w.length, cand: (q.cand || []).lengthV, st: (() => { const up = Array.from({ length: 80 }, (_, i) => ({ c: 100 * Math.pow(1.01, i) })), dn = Array.from({ length: 80 }, (_, i) => ({ c: 100 * Math.pow(0.99, i) })), a = __t.gjStat(up), b = __t.gjStat(dn); return a && b && a.above && a.mom > .6 && !b.above && b.mom < 0 && __t.gjStat(up.slice(0, 50)) === null; })() }; });
    /* 지금 확인 · 비중 다시 맞추기 버튼 → 끝나면 알림 (2026-12-11 '버튼이 안 눌린다' 고침) */
    for (const sel of ['[data-gn-run]', '[data-gn-force]']) {
      const at0 = await page.evaluate(() => __t.gnGet().at); await page.waitForTimeout(20); await page.click('#gnBody ' + sel);
      await page.waitForFunction(a => __t.gnGet().at !== a && !/계산 중/.test(document.querySelector('#gnBody').textContent), at0, { timeout: 120000 }).catch(() => {});
      const tt = await page.evaluate(() => document.querySelector('#toast').textContent);
      if (!/확인 끝/.test(tt)) return sel + ' 버튼 반응 없음 · 알림 ' + tt;
    }
    await page.click('#gnBody [data-gn-v="j"]'); await page.waitForTimeout(200);
    const jv = await page.evaluate(() => ({ on: document.querySelector('#gnBody [data-gn-v="j"]').getAttribute('aria-pressed'), lg: /지니 원칙/.test(document.querySelector('#gnBody .gnlg') ? document.querySelector('#gnBody .gnlg').textContent : '') }));
    await page.click('#gnBody [data-gn-v="s"]').catch(() => {});
    if (!j || !/^\d{4}-\d{2}$/.test(j.month) || !j.st || !j.plan || !j.eq || j.n > 9 || j.max > 0.305 || Math.abs(j.V - 1e7) > 1e6 || jv.on !== 'true' || !jv.lg) return '지니 원칙 이상 ' + JSON.stringify({ j, jv });
    await page.click('#gnClose').catch(() => {});
    if (!r || !r.n || r.n > 5 || r.max > 0.205 || !r.cand || !r.sum || !r.demo || !r.ref || Math.abs(r.V - 1e7) > 1e6) return '실행 이상 ' + JSON.stringify(r);
    return true;
  });

  // 12. 휴대폰 화면 · 가로 넘침 없음
  await check('휴대폰 너비(390px) · 가로 넘침 없음', async () => {
    await page.setViewportSize({ width: 390, height: 800 }); await page.waitForTimeout(400);
    const w = await page.evaluate(() => document.documentElement.scrollWidth); return w <= 390 ? true : `가로 ${w}px`;
  });

  await check('점검 중 스크립트 오류 없음', () => errs.length ? errs.join(' | ') : true);
  fs.rmSync(path.dirname(file), { recursive: true, force: true });

  await browser.close();

  const fail = results.filter(r => !r[1]);
  if (VERBOSE) for (const [n, ok, why] of results) console.log(`${ok ? '✓' : '✗'} ${n}${why ? ' — ' + why : ''}`);
  else for (const [n, , why] of fail) console.log(`✗ ${n} — ${why}`);
  console.log(`${fail.length ? '실패' : '통과'} ${results.length - fail.length}/${results.length}`);
  process.exit(fail.length ? 1 : 0);
})().catch(e => { console.error('점검 실행 실패:', e.message); process.exit(2); });
