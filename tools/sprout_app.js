/* ───────── 디지털새싹 전용 화면 (build_sprout.py 가 본 스크립트의 로그인 이어 하기 바로 앞에 넣음) ─────────
   기준: 「호서대학교_운영」 시트 한 줄 = 수업 한 건(학교 × 프로그램 × 분반).
   - SP.P     프로그램 7개(대상 · 차시 · 목표 인원 · 교구 묶음)
   - SP.STEP  수업 진행 단계(공문 → 확정 → 강사 배정 → 사전 서류 → 교구 배송 → LMS 명단 확인 → 수업 → 출석 확인 → 교구 반납 → 사후 서류)
   - DB.sp    { ver, cls:[수업] }  수업.st = {단계키: 'YYYY-MM-DD'}
   화면: 현황 요약(dash, 지도) · 운영현황(cls, 학교별 · 프로그램별 · 월별 카드) · 달력(vouch + 수업 · 교구 층) · 교구 관리(kits) · 실적(perf) */
const SP = (() => {
  /* 교구 수량 규칙: 'n1' = 인원 + 1(강사용), 'half' = 2인 1조(인원 ÷ 2 올림 + 1), 숫자 = 정해진 수량. back = 돌려받는 교구(아니면 일회성 소모품: 반납 완료 때 정리) */
  const P = [
    { k: 'aesop',   n: '이솝',     full: '상상을 현실로 스토리텔링 AI', tgt: '초등학생', grade: '초등 1~4학년', ses: 8,  goal: 617, g1: 400, g2: 217, kits: [] },
    { k: 'jys',     n: '장영실',   full: 'AI 로봇 미션 챌린지',         tgt: '초등학생', grade: '초등 5~6학년', ses: 8,  goal: 900, g1: 560, g2: 340, topics: ['마스터피스', '언어스드', '서브머지드', 'BIOGLOW', 'AIoT'],
      kits: [{ n: '스파이크 프라임', q: 'half', back: 1 }, { n: '@topic', q: t => t === 'AIoT' ? 'half' : 2, back: 1 }, { n: '맵', q: 2, back: 1 }] },
    { k: 'atlas',   n: '아틀라스', full: '꿈을 이루는 벤처 프론티어',   tgt: '초등학생', grade: '초등 5~6학년 · AI특화', ses: 12, goal: 900, g1: 560, g2: 340, kits: [{ n: '큐로', q: 'half', back: 1 }] },
    { k: 'davinci', n: '다빈치',   full: '미래로 가는 AI 자동차',       tgt: '중학생',   grade: '중학생', ses: 8,  goal: 522, g1: 330, g2: 192,
      kits: [{ n: '위즈브릭카', q: 'half', back: 1 }, { n: '오즈아이', q: 'half', back: 1 }, { n: '코드위즈', q: 'half', back: 1 }, { n: '맵 · 장애물', q: 2, back: 1 }] },
    { k: 'alphago', n: '알파고',   full: '진로맞춤 AI 바이브 빌더',     tgt: '고등학생', grade: '고등학생', ses: 12, goal: 468, g1: 290, g2: 178, topics: ['E-Book', '종이 교재'],
      kits: [{ n: '@topic', q: 'n1', back: 0 }] },
    { k: 'newton',  n: '뉴턴',     full: '컬러풀 코딩 메이킹',          tgt: '사회적배려형_특수',   grade: '특수학급', ses: 8,  goal: 450, g1: 280, g2: 170,
      kits: [{ n: '교재', q: 'n1', back: 0 }, { n: '코드위즈', q: 'n1', back: 1 }] },
    { k: 'marco',   n: '마르코',   full: '글로벌 센서 메이킹',          tgt: '사회적배려형_다문화', grade: '다문화', ses: 12, goal: 600, g1: 380, g2: 220, topics: ['일본편', '몽골편', '베트남편', '중국편'],
      kits: [{ n: '@topic', q: 'n1', back: 0 }, { n: '금쪽이 스피커', q: 'half', back: 1 }, { n: '라우터', q: 1, back: 1 }, { n: '메이킹 키트', q: 'n1', back: 0 }] }
  ];
  const PK = Object.fromEntries(P.map(p => [p.k, p]));
  const REG = ['충남', '충북·세종·대전', '경기', '서울·인천'];
  /* 수업 전: 공문 → 확정 → 강사 배정 → 사전 서류 → 교구 배송(수업 7일 전, 교구 관리에서) → LMS 학생 명단 확인 → 수업
     수업 뒤: 출석 확인 → 교구 반납(수업 끝난 다음 날, 교구 관리에서) → 사후 서류 */
  const STEP = [
    ['doc', '공문 발송'], ['conf', '확정'], ['inst', '강사 배정'], ['pre', '사전 서류'], ['kout', '교구 배송'], ['lms', 'LMS 명단 확인'],
    ['class', '수업'], ['att', '출석 확인'], ['kin', '교구 반납'], ['post', '사후 서류']
  ];
  const KIT_STEP = { kout: 1, kin: 1 };   /* 교구 관리에서 처리하는 단계 */
  const SL = Object.fromEntries(STEP);
  /* 기수: 1기 ~8.31 · 2기 9.1~12.31 · 3기 다음 해 1.1~2.28 (운영 시트 실적_1 · 2 · 3기) */
  const TERM = [['1', '1기', '2026-03-01', '2026-08-31'], ['2', '2기', '2026-09-01', '2026-12-31'], ['3', '3기', '2027-01-01', '2027-02-28']];
  const FEE = { 8: [600000, 360000], 12: [900000, 540000] };   /* 차시별 [주강사, 보조강사] 강사료 */
  const SNACK = 8000;                                           /* 간식비 = (인원 + 1) × 8,000원 */

  const kitQty = (q, n) => q === 'n1' ? n + 1 : q === 'half' ? Math.ceil(n / 2) + 1 : +q || 0;
  const kitsOf = c => {
    if (Array.isArray(c.kit?.items)) return c.kit.items.map(k => ({ n: k.n, q: +k.q || 0, back: !!k.back }));   /* 수업에서 고친 교구 · 수량 */
    const p = PK[c.prog]; if (!p) return [];
    return p.kits.map(k => {
      const name = k.n === '@topic' ? (c.topic || (p.k === 'marco' ? '교재(편)' : '교재')) : k.n;
      const q = typeof k.q === 'function' ? k.q(c.topic) : k.q && typeof k.q === 'object' ? (k.q[c.topic] ?? k.q['*']) : k.q;   /* 주제별 수량: {주제: 규칙, '*': 그 밖} */
      return { n: name, q: kitQty(q, +c.n || 0), back: !!k.back };
    });
  };
  const steps = c => { const K = kitsOf(c); return STEP.filter(([k]) => (k !== 'kout' || K.length) && (k !== 'kin' || K.length)); };
  const next = c => steps(c).find(([k]) => !(c.st || {})[k]) || null;
  const doneN = c => steps(c).filter(([k]) => (c.st || {})[k]).length;
  const fee = c => { const f = FEE[+c.ses] || [0, 0]; return { main: f[0], asst: c.asst ? f[1] : 0, snack: ((+c.n || 0) + 1) * SNACK }; };
  const termOf = c => (TERM.find(t => c.start >= t[2] && c.start <= t[3]) || [''])[0];
  const target = c => Math.min(+c.tn || 0, +c.n || 0);
  /* 교구 날짜는 자동: 배송 = 수업 시작 7일 전, 반납 = 수업 끝난 다음 날 */
  const addD = (d, k) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + k); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const sendAuto = c => c.start ? addD(c.start, -7) : '', backAuto = c => c.end ? addD(c.end, 1) : '';
  const sendDue = c => c.kit?.sendAt || sendAuto(c), backDue = c => c.kit?.backAt || backAuto(c);   /* 교구 관리에서 날짜를 직접 정하면 그 날짜 */
  return { sendAuto, backAuto, kitQty, kitAuto: c => { const x = c.kit?.items; if (!x) return kitsOf(c); const k = c.kit; delete k.items; const r = kitsOf(c); k.items = x; return r; }, P, PK, REG, STEP, SL, KIT_STEP, TERM, kitsOf, steps, next, doneN, fee, termOf, target, sendDue, backDue };
})();

/* ── 예시 수업 (미리보기 · 실제 운영 전). ver가 바뀌면 다시 넣음 ── */
const SP_VER = 'sp-2026-12-17-3';
/* 실제 운영(config.js ICAN_API 있음)에서는 예시를 넣지 않음. 이 브라우저에 미리보기 때 자료가 남아 있으면 한 번 비우고 시작(DB.sp.live) — 서버로 예시가 올라가지 않게 */
const SP_DEMO = !CONFIG.API_URL;
if (!SP_DEMO && !DB.sp?.live) DB.sp = { ver: SP_VER, cls: [], kcls: [], live: 1, docSeed: 1, docInSeed: 1, appsSeed: 1, bySeed: 1, apps: [], stock: {} };
if (SP_DEMO && (!DB.sp || DB.sp.ver !== SP_VER)) {
  const D = (m, d) => `20${m >= 9 ? 26 : 27}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const c = (id, no, reg, area, sch, prog, topic, s, e, sched, ses, n, tn, main, asst, place, dev, st, kit, meal) =>
    ({ id, no, reg, area, sch, prog, topic, start: s, end: e, sched, ses, n, tn, main, asst, place, dev, st, kit: kit || {}, meal: !!meal, memo: '' });
  DB.sp = { ver: SP_VER, cls: [
    c('s01', 3,  '충남', '천안', '천안새샘초등학교',   'jys',     '마스터피스', D(11, 14), D(11, 15), '11/14, 11/15 09:00~12:10', 8,  20, 20, { n: '김도윤', t: '현직교원' }, { n: '박서연', t: '현직교원' }, '3층 AI 융합실', '불필요',
      { doc: D(10, 20), conf: D(10, 27), inst: D(10, 30), kout: D(11, 10), class: D(11, 15), att: D(11, 17), kin: D(11, 21), post: D(11, 28) }, { who: '최수지' }),
    c('s02', 11, '충남', '아산', '아산남성초등학교',   'marco',   '몽골편',     D(11, 24), D(12, 1),  '11/24, 11/26, 12/1 13:40~16:30', 12, 15, 9,  { n: '이하은', t: '현직교원' }, { n: '정민준', t: '외부강사' }, '2층 과학실', '태블릿',
      { doc: D(10, 28), conf: D(11, 3), inst: D(11, 5), kout: D(11, 18), class: D(12, 1), att: D(12, 3) }, { who: '한이슬' }),
    c('s03', 7,  '충북·세종·대전', '청주', '청주비봉초등학교', 'atlas', '', D(12, 8),  D(12, 10), '12/8, 12/9, 12/10 14:00~17:10', 12, 20, 20, { n: '최지우', t: '현직교원' }, { n: '한예준', t: '현직교원' }, '3층 컴퓨터실B', '불필요',
      { doc: D(11, 10), conf: D(11, 17), inst: D(11, 20), kout: D(12, 3), class: D(12, 10) }, { who: '최수지' }),
    c('s04', 17, '서울·인천', '인천', '인천문남초등학교', 'newton', '', D(12, 15), D(12, 16), '12/15, 12/16 14:30~17:40', 8, 10, 10, { n: '윤서준', t: '현직교원' }, { n: '강지민', t: '현직교원' }, '5층 6-2', '불필요',
      { doc: D(11, 17), conf: D(11, 24), inst: D(11, 26), kout: D(12, 10), class: D(12, 16) }, { who: '한이슬' }),
    c('s05', 5,  '경기', '부천', '부천원미초등학교',   'aesop',   '',           D(12, 18), D(12, 19), '12/18 13:50~16:30, 12/19 14:00~16:40', 8, 20, 20, { n: '임수아', t: '현직교원' }, { n: '오현우', t: '외부강사' }, '5층 5-4', '노트북',
      { doc: D(11, 20), conf: D(11, 27), inst: D(12, 2) }, {}, true),
    c('s06', 2,  '서울·인천', '인천', '인천동산중학교',   'davinci', '',           D(12, 22), D(12, 23), '12/22, 12/23 16:30~19:30', 8, 15, 15, { n: '서지호', t: '현직교원' }, null, '2층 전산실', '불필요',
      { doc: D(11, 24), conf: D(12, 1), inst: D(12, 4) }, { who: '최수지', vendor: true }),
    c('s07', 9,  '충북·세종·대전', '대전', '대전둔산여자고등학교', 'alphago', '종이 교재', D(12, 28), D(12, 30), '12/28, 12/29, 12/30 09:00~12:10', 12, 25, 25, { n: '배윤서', t: '외부강사' }, { n: '조은우', t: '외부강사' }, '본관 4층 정보실', '노트북',
      { doc: D(12, 1), conf: D(12, 8) }, {}),
    c('s08', 14, '충남', '홍성', '홍성홍주초등학교',   'jys',     'AIoT',       D(1, 6),   D(1, 7),   '1/6, 1/7 09:00~12:10', 8, 20, 18, null, null, '2층 컴퓨터실', '불필요',
      { doc: D(12, 5) }, { who: '한이슬' }),
    c('s09', 21, '경기', '수원', '수원매교초등학교',   'newton',  '',           D(1, 12),  D(1, 14),  '1/12, 1/13, 1/14 10:00~12:40', 8, 7, 5, { n: '문하린', t: '현직교원' }, { n: '신도현', t: '외부강사' }, '1층 사랑반', '태블릿',
      { doc: D(12, 8), conf: D(12, 15), inst: D(12, 16) }, {}),
    c('s10', 4,  '충북·세종·대전', '음성', '음성대소초등학교', 'marco', '일본편', D(1, 19), D(1, 22), '1/19, 1/20, 1/22 13:30~16:40', 12, 15, 8, { n: '류서윤', t: '현직교원' }, null, '후관 2층 방과후1실', '불필요',
      { doc: D(12, 10), conf: D(12, 16) }, { who: '최수지' }),
    c('s11', 8,  '서울·인천', '서울', '서울목원초등학교', 'atlas',   '',           D(1, 26),  D(1, 28),  '1/26, 1/27, 1/28 15:30~18:40', 12, 20, 20, null, null, '3층 4-1', '불필요',
      { doc: D(12, 14) }, {}),
    c('s12', 1,  '경기', '이천', '이천표교초등학교',   'aesop',   '',           D(2, 9),   D(2, 10),  '2/9, 2/10 09:00~12:10', 8, 18, 18, null, null, '2층 컴퓨터실', '불필요', {}, {}, true),
    c('s13', 6,  '충남', '천안', '천안새샘초등학교',   'atlas',   '',           D(12, 21), D(12, 23), '12/21, 12/22, 12/23 13:30~16:40', 12, 20, 20, { n: '김도윤', t: '현직교원' }, { n: '박서연', t: '현직교원' }, '3층 AI 융합실', '불필요',
      { doc: D(11, 21), conf: D(11, 28), inst: D(12, 1), kout: D(12, 16) }, {}),
    c('s14', 12, '충남', '천안', '천안새샘초등학교',   'aesop',   '',           D(1, 13),  D(1, 14),  '1/13, 1/14 09:00~12:10', 8, 18, 18, { n: '김도윤', t: '현직교원' }, null, '2층 컴퓨터실', '불필요',
      { doc: D(12, 9), conf: D(12, 15) }, {}),
    c('s15', 19, '서울·인천', '인천', '인천문남초등학교', 'marco', '베트남편', D(1, 20), D(1, 23), '1/20, 1/21, 1/23 14:30~17:40', 12, 12, 7, { n: '윤서준', t: '현직교원' }, { n: '강지민', t: '현직교원' }, '5층 6-2', '태블릿',
      { doc: D(12, 11) }, {}),
    c('s16', 10, '충북·세종·대전', '청주', '청주비봉초등학교', 'jys', '서브머지드', D(1, 8), D(1, 9), '1/8, 1/9 09:00~12:10', 8, 20, 20, { n: '최지우', t: '현직교원' }, { n: '한예준', t: '현직교원' }, '3층 컴퓨터실B', '불필요',
      { doc: D(12, 2), conf: D(12, 9), inst: D(12, 12) }, {}),
    c('s17', 3,  '충북·세종·대전', '세종', '세종새롬중학교',   'davinci', '',           D(11, 17), D(11, 18), '11/17, 11/18 14:00~17:10', 8, 18, 18, { n: '정하윤', t: '현직교원' }, { n: '노시우', t: '외부강사' }, '2층 정보실', '불필요',
      { doc: D(10, 20), conf: D(10, 27), inst: D(11, 2), kout: D(11, 12), class: D(11, 18), att: D(11, 20), kin: D(11, 24) }, { who: '최수지' })
  ] };
  DB.sp.cls.forEach(c => { if (c.st?.class || c.st?.kout) { const t = new Date(c.start + 'T00:00:00'), f = k => { const d = new Date(t); d.setDate(d.getDate() - k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; c.st.pre = c.st.pre || f(9); if (c.st.class) c.st.lms = c.st.lms || f(2); } });
}
if (DB.sp.kitWho == null) DB.sp.kitWho = SP_DEMO ? '최수지' : '';   /* 미리보기 예시: 교구 배송 담당자 */
if (!CONFIG.API_URL && !DB.sp.bySeed) { const S = ['강민규', '장우진', '조용진']; DB.sp.cls.forEach((c, i) => Object.keys(c.st || {}).forEach((k, j) => { if (!c.stBy?.[k]) (c.stBy = c.stBy || {})[k] = ((k === 'pre' || k === 'post') && j % 3 === 0 ? '자동' : S[(i + j) % 3]); })); DB.sp.bySeed = 1; }   /* 미리보기 예시: 단계를 누른 사람 */
if (!DB.sp.stock && SP_DEMO) DB.sp.stock = { '스파이크 프라임': 30, 'AIoT': 15, '맵': 6, '마스터피스': 4, '서브머지드': 4, '큐로': 30, '위즈브릭카': 12, '오즈아이': 12, '코드위즈': 15, '맵 · 장애물': 4, '금쪽이 스피커': 20, '라우터': 4, '교재': 30, '메이킹 키트': 40, '종이 교재': 40 };   /* 미리보기 예시: 처음 보유 수 */

/* ── 공통 도우미 ── */
const spToday = () => { const d = TODAY; return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const spMD = s => s ? `${+s.slice(5, 7)}. ${+s.slice(8, 10)}.` : '';
const spProg = c => SP.PK[c.prog] || { n: c.prog, full: '', tgt: '', ses: c.ses, kits: [] };
const spFind = id => DB.sp.cls.find(c => c.id === id) || (DB.sp.kcls || []).find(c => c.id === id);
const spNextHtml = c => { const x = SP.next(c); return x ? `<span class="sp-nx">${esc(x[1])}</span>` : '<span class="pill good">완료</span>'; };
const spBar = c => { const S = SP.steps(c), st = c.st || {}; return `<span class="sp-bar" role="img" aria-label="${S.length}단계 중 ${SP.doneN(c)}단계 끝">${S.map(([k, l]) => `<i class="${st[k] ? 'on' : ''}" title="${l}${st[k] ? ' · ' + spMD(st[k]) : ''}"></i>`).join('')}</span>`; };
const spPeople = c => [c.main && c.main.n ? `<b>${esc(c.main.n)}</b>` : '<span class="sp-need">주강사 배정 필요</span>', c.asst && c.asst.n ? esc(c.asst.n) : ''].filter(Boolean).join(' · ');
/* 단계를 누른 사람 · 사람별 색(사용자 12-22: 누가 했는지 색으로). c.stBy = {단계: 이름}, 시트에서 온 단계는 「시트」, 서류가 다 들어와 끝난 단계는 「자동」
   색은 설정 > 담당자 「담당자 색」(DB.sp.pColor = {이름: 색}), 안 정한 사람은 목록 순서대로 남은 색 */
const SP_PCOL = [['#1E7A4C', '초록'], ['#2563C9', '파랑'], ['#7C3AED', '보라'], ['#C2410C', '주황'], ['#BE185D', '분홍'], ['#0F766E', '청록'], ['#3730A3', '남색'], ['#8A5A2B', '갈색']];
const SP_PCOL0 = { '강민규': '#1E7A4C', '장우진': '#2563C9', '조용진': '#7C3AED' };   /* 사용자가 말한 기본값 */
const spByMe = () => { try { return spMe() || who || sessionStorage.getItem('isprout-ops-user') || ''; } catch (e) { return ''; } };
function spPColor(nm, map) {
  if (!nm) return '#1E7A4C'; if (nm === '시트' || nm === '자동') return '#646A7B';
  const M = { ...SP_PCOL0, ...(map || DB.sp.pColor || {}) }; if (M[nm]) return M[nm];
  const S = staffList(), used = new Set(S.map(x => M[x]).filter(Boolean)), free = SP_PCOL.map(p => p[0]).filter(c => !used.has(c)), i = S.filter(x => !M[x]).indexOf(nm);
  return free.length ? free[(i < 0 ? S.length : i) % free.length] : SP_PCOL[Math.abs([...nm].reduce((a, ch) => a + ch.charCodeAt(0), 0)) % SP_PCOL.length][0];
}
const spSetBy = (c, k, nm) => { c.stBy = c.stBy || {}; if (nm) c.stBy[k] = nm; else delete c.stBy[k]; };
/* 단계 처리: 오늘 날짜로 기록 → 저장 중 표시 → 저장 + 되돌리기 알림 */
function spMark(c, key, btn, after, msg) {
  if (btn) { btn.disabled = true; btn.dataset.l = btn.textContent; btn.textContent = '저장 중…'; }
  setTimeout(() => {
    c.st = c.st || {}; const prev = c.st[key], prevBy = c.stBy?.[key]; c.st[key] = spToday(); spSetBy(c, key, spByMe()); save();
    toastUndo(msg || `${c.sch} · ${SP.SL[key]} 처리했어요`, () => { if (prev) c.st[key] = prev; else delete c.st[key]; spSetBy(c, key, prevBy); save(); refresh(); });
    if (after) after(); else refresh();
  }, 320);
}

/* ───────── 지도 · 색 ───────── */
const SP_GEO = /*@@GEO@@*/null;   /* tools/sprout_geo.json (충남 · 충북·세종·대전 · 경기 · 서울·인천 61개 지역, make_sprout_geo.py 로 만듦) */
const SP_PC = { aesop: '#E0884A', jys: '#3A7BD5', atlas: '#8A5CC7', davinci: '#1E9AA0', alphago: '#D6457E', newton: '#4E9A3F', marco: '#C98A1E' };   /* 프로그램 카드 색 */
const SP_RC = { '충남': '#2E9E62', '충북·세종·대전': '#1E8A9A', '경기': '#6B8E23', '서울·인천': '#C7562F' };                                           /* 권역 색 */
const spMonth = c => c.start.slice(0, 7);
const spMonLb = k => `${+k.slice(5, 7)}월`;
const spDates = c => (String(c.sched || '').match(/\d{1,2}\/\d{1,2}/g) || []);
const spTime = c => (String(c.sched || '').match(/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/) || [''])[0].replace(/\s/g, '').replace('~', '–');

/* ───────── 현황 요약: 숫자 4개 + 지도 · 프로그램별 실적 원형 + 다가오는 수업(프로그램별 막대는 실적 화면과 겹쳐 뺌, 12-20) ───────── */
let SP_MAPR = '전체', SP_MAPA = '';
VIEWS.dash = (el) => {
  const L = DB.sp.cls, today = spToday();
  const N = L.reduce((a, c) => a + (+c.n || 0), 0), goal = SP.P.reduce((a, p) => a + p.goal, 0);
  const schools = new Set(L.map(c => c.sch)).size;
  const waiting = L.filter(c => SP.next(c)).length;
  const kitOut = L.filter(c => c.st?.kout && !c.st?.kin && SP.kitsOf(c).length);
  const late = kitOut.filter(c => SP.backDue(c) && SP.backDue(c) < today);
  const soon = L.filter(c => c.start >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6);
  el.innerHTML = `<div class="sp-dash">
   <div class="kpis">${kpi('a', '운영 수업', L.length, '건', `학교 ${schools}곳`, true)}${kpi('b', '교육 인원', N, '명', `목표 ${n(goal)}명의 ${Math.round(N / goal * 100)}%`)}${kpi('c', '진행 중인 수업', waiting, '건', '다음 단계가 남은 수업')}${kpi('d', '학교에 있는 교구', kitOut.length, '건', late.length ? `반납 예정일 지남 ${late.length}건` : '회수 예정일 지난 수업 없음')}</div>
   <section class="card sp-map" aria-labelledby="spMapH"><div class="card-h"><h2 id="spMapH">지역별 수업</h2><span class="sp"></span>
     <div class="seg" role="group" aria-label="권역">${['전체', ...SP.REG].map(r => `<button type="button" data-mr="${r}" aria-pressed="${SP_MAPR === r}">${r}</button>`).join('')}</div></div>
    <div class="sp-mapw"><div class="sp-mapbox"><svg id="spSvg" role="img" aria-label="권역별 지도 · 색이 진할수록 수업이 많아요"></svg><div class="sp-tip" id="spTip" hidden></div>
      <div class="sp-lg" aria-hidden="true"><span>0</span><i style="background:#EEF1F5"></i><i style="background:#CBE8D6"></i><i style="background:#8FCBA8"></i><i style="background:#4FA978"></i><i style="background:#1E7A4C"></i><span>많음</span></div></div>
     <div class="rg-b rg-pie sp-pie"><div class="reg-h"><h3 id="spPieH">프로그램별 실적</h3><span class="sp"></span><span class="reg-m">교육 인원 · 비율</span></div><div class="sp-pief" id="spPieF"></div>
      <div class="dn pie"><div class="pie-c"><svg id="regPie" viewBox="-66 -66 132 132" role="img" aria-label="프로그램별 교육 인원 비율"></svg></div><ul class="dn-l" id="regPieLeg"></ul></div></div></div></section>
   <div class="sp-row sp-row2">
    <section class="card" aria-labelledby="spSoonH"><div class="card-h"><h2 id="spSoonH">다가오는 수업</h2><span class="sp"></span><a class="btn sm ghost" href="#cls">운영현황 ${ic('r')}</a></div>
     ${soon.length ? `<ul class="sp-list">${soon.map(c => `<li><button type="button" data-open="${c.id}"><span class="sp-d"><b class="num">${spMD(c.start)}</b><small>D-${Math.max(0, dday(c.start))}</small></span><span class="sp-t"><b>${esc(c.sch)}</b><small>${esc(spProg(c).n)} · ${c.ses}차시 · ${c.n}명</small></span>${spNextHtml(c)}</button></li>`).join('')}</ul>` : '<p class="empty">예정된 수업이 없어요</p>'}</section>
    ${spBudCard()}
   </div>
   ${DB.sp.sheetSync ? '' : `<p class="sp-demo">미리보기 예시 수업 ${L.length}건이에요. 운영현황에서 「업데이트하기」를 누르면 운영 시트의 수업이 들어와요.</p>`}</div>`;
  $$('.kpi', el).forEach(k => { const b = k.querySelector('b'); b.textContent = n(k.dataset.v); });
  $$('[data-open]', el).forEach(b => b.onclick = () => spDrOpen(b.dataset.open, b));
  spMapDraw(el, false);
  $$('[data-mr]', el).forEach(b => b.onclick = () => { SP_MAPR = b.dataset.mr; SP_MAPA = ''; $$('[data-mr]', el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); spMapDraw(el, true); });
};
/* 현황 요약 「예산 현황」: 남은 예산 한눈에(사용자 12-21). 셈은 회계 예산 현황과 같은 bgTotals · bmStat */
function spBudCard() {
  const T = bgTotals(), amt = T.amt || 0, pc = v => amt ? Math.max(0, Math.min(100, v / amt * 100)) : 0, items = DB.bplan.items;
  const S = BSEC.map(s => { const L = items.filter(x => x.sec === s.k), a = L.reduce((q, x) => q + (+x.amt || 0), 0), u = L.reduce((q, x) => q + bmStat(x).used, 0); return { ...s, a, u, left: a - u }; }).filter(s => s.a);
  const lp = amt ? Math.round(T.left / amt * 100) : 0, st = T.left < 0 ? 'over' : lp <= 20 ? 'warn' : 'ok';
  return `<section class="card sp-bud" aria-labelledby="spBudH"><div class="card-h"><h2 id="spBudH">예산 현황</h2><span class="sp"></span><a class="btn sm ghost" href="#budget">예산 현황 ${ic('r')}</a></div>
   ${amt ? `<div class="sp-bud-top"><div><small>남은 예산</small><b class="num ${st}">${n(T.left)}<em>원</em></b><p>총 편성 <span class="num">${n(amt)}</span>원 중 <span class="num">${lp}</span>% 남음</p></div>
     <span class="sp-bud-st ${st}">${({ ok: '여유', warn: '주의', over: '초과' })[st]}</span></div>
    <div class="sp-bud-bar" role="img" aria-label="집행 완료 ${n(T.done)}원, 지출 예정 ${n(T.plan)}원, 남은 예산 ${n(Math.max(0, T.left))}원"><i class="dn" style="width:${pc(T.done)}%"></i><i class="pl" style="width:${pc(T.plan)}%"></i></div>
    <ul class="sp-bud-lg"><li><i class="dn"></i>집행 완료<b class="num">${man(T.done)}</b></li><li><i class="pl"></i>지출 예정<b class="num">${man(T.plan)}</b></li><li><i class="lf"></i>남음<b class="num">${man(Math.max(0, T.left))}</b></li></ul>
    <ul class="sp-bud-sec">${S.map(s => { const u = s.a ? s.u / s.a : 0; return `<li style="--c:${s.c}"><span class="nm"><i></i>${esc(s.s)}</span><b class="lf num ${s.left < 0 ? 'over' : ''}">${man(s.left)}<small>남음</small></b>
      <span class="br"><i style="width:${Math.min(100, u * 100)}%"></i></span><span class="of">편성 <span class="num">${man(s.a)}</span> · 사용 <span class="num">${Math.round(u * 100)}</span>%</span></li>`; }).join('')}</ul>`
   : `<p class="sp-bud-no">편성표가 아직 없어요. 회계 예산 현황에서 편성표를 넣으면 남은 예산이 보여요.</p>`}</section>`;
}
/* 지역 경계 상자(지도 확대용): path 숫자에서 한 번만 셈 */
const SP_BB = {};
function spBox(names) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  SP_GEO.regions.filter(r => names.includes(r.name)).forEach(r => {
    const b = SP_BB[r.name] || (SP_BB[r.name] = (() => { const a = r.d.match(/-?\d+(\.\d+)?/g).map(Number); let p = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i += 2) { p[0] = Math.min(p[0], a[i]); p[1] = Math.min(p[1], a[i + 1]); p[2] = Math.max(p[2], a[i]); p[3] = Math.max(p[3], a[i + 1]); } return p; })());
    x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]);
  });
  const pad = Math.max(x1 - x0, y1 - y0) * .06; return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2];
}
function spMapDraw(el, anim) {
  const svg = $('#spSvg', el); if (!svg || !SP_GEO) return;
  const L = DB.sp.cls, by = {}; L.forEach(c => { (by[c.area] = by[c.area] || []).push(c); });
  const max = Math.max(1, ...Object.values(by).map(a => a.length));
  const fill = k => !k ? '#EEF1F5' : ['#CBE8D6', '#8FCBA8', '#4FA978', '#1E7A4C'][Math.min(3, Math.floor((k / max) * 3.999))];
  const inR = r => SP_MAPR === '전체' || r.prov === SP_MAPR;
  if (!svg.dataset.ok) {
    svg.innerHTML = `<g class="sp-rg">${SP_GEO.regions.map(r => `<path d="${r.d}" data-a="${r.name}" tabindex="-1"></path>`).join('')}</g><g class="sp-pv">${Object.entries(SP_GEO.prov).map(([k, d]) => `<path d="${d}"></path>`).join('')}</g><g class="sp-nm">${SP_GEO.regions.map(r => `<text x="${r.cx}" y="${r.cy}" data-a="${r.name}">${r.name}</text>`).join('')}</g>`;
    svg.dataset.ok = 1; svg.setAttribute('viewBox', `0 0 ${SP_GEO.W} ${SP_GEO.H}`);
    new ResizeObserver(() => { const v = (svg.getAttribute('viewBox') || '').split(' ').map(Number), w = svg.getBoundingClientRect().width; if (w && v[2]) svg.style.setProperty('--lf', ((w < 500 ? 12 : 14.5) * v[2] / w).toFixed(2) + 'px'); }).observe(svg);
    const tip = $('#spTip', el);
    $$('.sp-rg path', svg).forEach(p => {
      const a = p.dataset.a;
      p.onmouseenter = () => { const k = (by[a] || []).length; tip.innerHTML = `<b>${esc(a)}</b> ${k ? `수업 ${k}건 · ${n((by[a] || []).reduce((s, c) => s + (+c.n || 0), 0))}명` : '수업 없음'}`; tip.hidden = false; };
      p.onmousemove = e => { const r = svg.parentElement.getBoundingClientRect(); tip.style.left = (e.clientX - r.left + 12) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; };
      p.onmouseleave = () => tip.hidden = true;
      p.onclick = () => { if (!(by[a] || []).length) return; SP_MAPA = SP_MAPA === a ? '' : a; spMapDraw(el, false); };
    });
  }
  $$('.sp-rg path', svg).forEach(p => { const r = SP_GEO.regions.find(x => x.name === p.dataset.a), k = (by[p.dataset.a] || []).length; p.style.fill = fill(k); p.classList.toggle('dim', !inR(r)); p.classList.toggle('on', p.dataset.a === SP_MAPA); p.classList.toggle('has', !!k); });
  $$('.sp-nm text', svg).forEach(t => { const r = SP_GEO.regions.find(x => x.name === t.dataset.a); t.classList.toggle('show', SP_MAPR !== '전체' ? inR(r) : !!(by[t.dataset.a] || []).length); });
  /* 권역을 고르면 그 권역으로 확대 */
  const to = SP_MAPR === '전체' ? [0, 0, SP_GEO.W, SP_GEO.H] : spBox(SP_GEO.regions.filter(r => r.prov === SP_MAPR).map(r => r.name));
  const from = (svg.getAttribute('viewBox') || '').split(' ').map(Number);
  svg.classList.toggle('zoom', SP_MAPR !== '전체');
  const setVB = v => { svg.setAttribute('viewBox', v.map(x => (+x).toFixed(1)).join(' ')); const w = svg.getBoundingClientRect().width || SP_GEO.W; svg.style.setProperty('--lf', ((w < 500 ? 12 : 14.5) * v[2] / w).toFixed(2) + 'px'); };   /* 화면에서 늘 14.5px 쯤으로 보이게 */
  if (!anim || UI.calm || matchMedia('(prefers-reduced-motion: reduce)').matches) setVB(to);
  else { const t0 = performance.now(), D = 420, ease = t => 1 - Math.pow(1 - t, 3); const step = now => { const t = Math.min(1, (now - t0) / D), e = ease(t); setVB(from.map((v, i) => v + (to[i] - v) * e)); if (t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  spPie(el);
}

/* 프로그램별 실적 원형 그래프 (운영 관리 「지역별 학급」과 같은 모양 · 같은 스타일 #regPie · #regPieLeg)
   고른 권역 · 지역의 교육 인원을 프로그램별로 나눔. 가운데 = 교육 인원 합계 */
const spHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const spMix = (h, to, t) => { const a = spHex(h), b = spHex(to); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function spPie(el) {
  const L = DB.sp.cls.filter(c => (SP_MAPR === '전체' || c.reg === SP_MAPR) && (!SP_MAPA || c.area === SP_MAPA));
  const lb = SP_MAPA || (SP_MAPR === '전체' ? '전체 권역' : SP_MAPR);
  $('#spPieH', el).textContent = `${lb} 프로그램별 실적`;
  const F = $('#spPieF', el);
  F.innerHTML = `<span class="num">수업 <b>${L.length}</b> · 학교 <b>${new Set(L.map(c => c.sch)).size}</b></span>${SP_MAPA ? '<button type="button" class="lnk" id="spMapAll">지역 선택 풀기</button>' : ''}`;
  const all = $('#spMapAll', F); if (all) all.onclick = () => { SP_MAPA = ''; spMapDraw(el, false); };
  const ra = SP.P.map(p => { const C = L.filter(c => c.prog === p.k); return { p, c: C.length, v: C.reduce((a, c) => a + (+c.n || 0), 0) }; }).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const rt = ra.reduce((a, x) => a + x.v, 0), R = 58, pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  const soft = k => [spMix(SP_PC[k], '#FFFFFF', .45), spMix(SP_PC[k], '#000000', .45)];
  let a0 = -Math.PI / 2, g = '';
  ra.forEach((x, i) => { const a1 = a0 + x.v / rt * Math.PI * 2, mid = (a0 + a1) / 2, big = a1 - a0 > Math.PI ? 1 : 0, pc = Math.round(x.v / rt * 100), [f, t] = soft(x.p.k);
    const d = ra.length === 1 ? `M0,${-R}A${R},${R} 0 1 1 -0.01,${-R}Z` : `M0,0L${pt(R, a0)}A${R},${R} 0 ${big} 1 ${pt(R, a1)}Z`;
    g += `<g class="pie-s" data-i="${i}" style="--dx:${(Math.cos(mid) * 6).toFixed(2)}px;--dy:${(Math.sin(mid) * 6).toFixed(2)}px"><path d="${d}" fill="${f}"/>${pc >= 8 ? `<text x="${(Math.cos(mid) * R * .76).toFixed(1)}" y="${(Math.sin(mid) * R * .76 + 3).toFixed(1)}" class="pp" style="fill:${t}">${pc}%</text>` : ''}</g>`; a0 = a1; });
  $('#regPie', el).innerHTML = g ? g + `<circle r="${R * .52}" class="pie-hole"/><text y="-2" class="pie-ct">${n(rt)}</text><text y="10" class="pie-cu">교육 인원</text>` : `<circle r="${R}" fill="var(--card2)"/><text y="3" class="pie-cu">수업 없음</text>`;
  $('#regPieLeg', el).innerHTML = ra.map((x, i) => `<li data-i="${i}"><i style="background:${soft(x.p.k)[0]}"></i><span>${esc(x.p.n)}</span><b class="num">${n(x.v)}</b><em class="num">${Math.round(x.v / rt * 100)}%</em></li>`).join('') || '<li class="empty">이 지역에는 아직 수업이 없어요</li>';
  const on = i => { $$('#regPie .pie-s', el).forEach(x => x.classList.toggle('up', +x.dataset.i === i)); $$('#regPieLeg li', el).forEach(x => x.classList.toggle('on', +x.dataset.i === i)); };
  /* 설명은 마우스 바로 옆(오른쪽 아래, 칸 끝에 닿으면 왼쪽 · 위로 뒤집음) */
  const box = $('.sp-pie', el), tip = box.querySelector('.sp-ptip') || box.appendChild(Object.assign(document.createElement('div'), { className: 'sp-ptip', hidden: true }));
  const move = e => { const b = box.getBoundingClientRect(); let x = e.clientX - b.left + 14, y = e.clientY - b.top + 14; if (x + tip.offsetWidth > b.width) x -= tip.offsetWidth + 28; if (y + tip.offsetHeight > b.height) y -= tip.offsetHeight + 28; tip.style.transform = `translate(${x}px,${y}px)`; };
  $$('#regPie .pie-s', el).forEach(x => { const r = ra[+x.dataset.i];
    x.addEventListener('mouseenter', e => { on(+x.dataset.i); tip.style.setProperty('--tc', SP_PC[r.p.k]); tip.innerHTML = `<b>${esc(r.p.n)}</b><span>교육 인원 <em class="num">${n(r.v)}명</em></span><span>수업 <em class="num">${r.c}건</em></span><span>비율 <em class="num">${Math.round(r.v / rt * 100)}%</em></span>`; tip.hidden = false; move(e); });
    x.addEventListener('mousemove', move); x.addEventListener('mouseleave', () => tip.hidden = true); });
  $$('#regPieLeg li[data-i]', el).forEach(x => x.addEventListener('mouseenter', () => on(+x.dataset.i)));
  $('#regPie', el).addEventListener('mouseleave', () => on(-1)); $('#regPieLeg', el).addEventListener('mouseleave', () => on(-1));
}

/* ───────── 운영현황 엑셀(.xlsx): 지금 고른 지역 · 프로그램 · 월의 수업 ─────────
   시트 ① 운영현황(운영 시트와 같은 순서의 칸 + 진행 단계 날짜 + 비용) ② 교구(수업마다 교구 한 줄) ③ 월별 요약(프로그램 × 월 교육 인원 · 수업 수, 합계는 수식)
   원본 강사료 엑셀과 같은 방식: ExcelJS(xlLoad) → 저장 확인창(dlNS), 안 되면 내려받기 */
async function spXlsx(L, tags, btn) {
  if (!L.length) { toast('내려받을 수업이 없어요'); return; }
  const lab = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="sp-spin" aria-hidden="true"></span>엑셀 만드는 중…';
  try {
    const EJ = await xlLoad(), wb = new EJ.Workbook(); wb.creator = 'I CAN 해요 운영센터(디지털새싹)';
    const F = '맑은 고딕', thin = { style: 'thin', color: { argb: 'FFBFBFBF' } }, B4 = { top: thin, left: thin, bottom: thin, right: thin };
    const HF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E7A4C' } }, SF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
    const R = [...L].sort((a, b) => a.start.localeCompare(b.start) || a.sch.localeCompare(b.sch, 'ko'));
    const sheet = (name, cols, rows, opt = {}) => {
      const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
      ws.columns = cols.map(([h, w]) => ({ header: h, width: w }));
      rows.forEach(r => ws.addRow(r));
      ws.getRow(1).height = 24;
      ws.getRow(1).eachCell(c => { c.font = { name: F, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HF; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = B4; });
      ws.eachRow((row, i) => { if (i === 1) return; row.eachCell({ includeEmpty: true }, (c, j) => { c.font = { name: F, size: 10 }; c.border = B4; c.alignment = { vertical: 'middle', wrapText: !!(cols[j - 1] || [])[2] }; if (typeof c.value === 'number') c.numFmt = '#,##0'; }); });
      if (opt.filter) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      return ws;
    };
    const d = v => v ? new Date(v + 'T00:00:00') : null;   /* 날짜는 엑셀 날짜로 */
    const STEP = SP.STEP;
    const ops = sheet('운영현황', [['분반', 6], ['권역', 13], ['지역', 8], ['학교명', 22, 1], ['프로그램', 10], ['주제 · 편', 11], ['교육 대상', 18], ['교육 시작', 11], ['교육 종료', 11], ['교육 일정', 30, 1], ['차시', 6], ['교육 인원', 8], ['대상 인원', 8], ['목표 외', 7],
      ['주강사', 9], ['주강사 유형', 10], ['보조강사', 9], ['보조강사 유형', 10], ['진행 장소', 16, 1], ['기기 대여', 9], ['도시락', 7], ['다음 단계', 10], ...STEP.map(([, l]) => [l, 10]), ['주강사 강사료', 12], ['보조강사 강사료', 12], ['간식비', 10], ['비용 합계', 12], ['교구', 30, 1], ['배송 예정', 11], ['반납 예정', 11], ['업체 배송', 8]],
      R.map(c => { const p = spProg(c), f = SP.fee(c), x = SP.next(c), K = SP.kitsOf(c), S = SP.steps(c).map(([k]) => k);
        return [c.no, c.reg, c.area, c.sch, p.n, c.topic || '', p.tgt, d(c.start), d(c.end), c.sched || '', +c.ses, +c.n, +c.tn, Math.max(0, c.n - c.tn),
          c.main?.n || '', c.main?.t || '', c.asst?.n || '', c.asst?.t || '', c.place || '', c.dev || '', c.meal ? 'O' : '', x ? x[1] : '완료',
          ...STEP.map(([k]) => !S.includes(k) ? '해당 없음' : d(c.st?.[k])), f.main, f.asst, f.snack, f.main + f.asst + f.snack,
          K.map(k => `${k.n} ${k.q}`).join(', '), d(SP.sendDue(c)), d(SP.backDue(c)), c.kit?.vendor ? 'O' : '']; }), { filter: true });
    ops.eachRow((row, i) => { if (i > 1) row.eachCell(c => { if (c.value instanceof Date) { c.numFmt = 'yyyy-mm-dd'; c.alignment = { horizontal: 'center', vertical: 'middle' }; } }); });
    /* 합계 줄(수식) */
    const last = R.length + 1, tr = ops.addRow([]), colOf = h => ops.columns.findIndex(c => c.header === h) + 1;
    tr.getCell(4).value = '합계';
    ['차시', '교육 인원', '대상 인원', '목표 외', '주강사 강사료', '보조강사 강사료', '간식비', '비용 합계'].forEach(h => { const j = colOf(h), L1 = ops.getColumn(j).letter; tr.getCell(j).value = { formula: `SUM(${L1}2:${L1}${last})` }; tr.getCell(j).numFmt = '#,##0'; });
    tr.eachCell({ includeEmpty: true }, c => { c.font = { name: F, size: 10, bold: true }; c.fill = SF; c.border = B4; });

    sheet('교구', [['학교명', 22, 1], ['프로그램', 10], ['교육 기간', 22], ['교육 인원', 8], ['교구', 18, 1], ['수량', 7], ['구분', 7], ['배송 예정', 11], ['배송', 11], ['반납 예정', 11], ['반납', 11], ['업체 배송', 8]],
      R.flatMap(c => SP.kitsOf(c).map(k => [c.sch, spProg(c).n, `${c.start} ~ ${c.end}`, +c.n, k.n, k.q, k.back ? '반납' : '소모(반납 때 정리)', d(SP.sendDue(c)), d(c.st?.kout), k.back ? d(SP.backDue(c)) : '', k.back ? d(c.st?.kin) : '', c.kit?.vendor ? 'O' : ''])), { filter: true })
      .eachRow((row, i) => { if (i > 1) row.eachCell(c => { if (c.value instanceof Date) c.numFmt = 'yyyy-mm-dd'; }); });

    /* 월별 요약: 프로그램 × 월, 교육 인원과 수업 수 두 표 */
    const ms = [...new Set(R.map(spMonth))].sort(), mlb = m => `${m.slice(2, 4)}년 ${+m.slice(5)}월`;
    const sm = wb.addWorksheet('월별 요약'); sm.columns = [{ width: 14 }, ...ms.map(() => ({ width: 10 })), { width: 10 }];
    const table = (title, val, r0) => {
      sm.getCell(r0, 1).value = title; sm.getCell(r0, 1).font = { name: F, size: 12, bold: true };
      const h = sm.getRow(r0 + 1); h.values = ['프로그램', ...ms.map(mlb), '합계'];
      h.eachCell(c => { c.font = { name: F, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HF; c.alignment = { horizontal: 'center' }; c.border = B4; });
      const P = SP.P.filter(p => R.some(c => c.prog === p.k));
      P.forEach((p, i) => { const r = sm.getRow(r0 + 2 + i); r.values = [p.n, ...ms.map(m => val(R.filter(c => c.prog === p.k && spMonth(c) === m)))];
        const lc = sm.getColumn(ms.length + 1).letter; r.getCell(ms.length + 2).value = { formula: `SUM(B${r0 + 2 + i}:${lc}${r0 + 2 + i})` }; });
      const t = sm.getRow(r0 + 2 + P.length); t.getCell(1).value = '합계';
      for (let j = 2; j <= ms.length + 2; j++) { const lt = sm.getColumn(j).letter; t.getCell(j).value = { formula: `SUM(${lt}${r0 + 2}:${lt}${r0 + 1 + P.length})` }; }
      for (let i = r0 + 2; i <= r0 + 2 + P.length; i++) sm.getRow(i).eachCell({ includeEmpty: true }, (c, j) => { if (j > ms.length + 2) return; c.font = { name: F, size: 10, bold: i === r0 + 2 + P.length || j === 1 }; c.border = B4; c.numFmt = '#,##0'; if (i === r0 + 2 + P.length || j === ms.length + 2) c.fill = SF; });
      return r0 + 4 + P.length;
    };
    const r1 = table('프로그램별 · 월별 교육 인원(명)', C => C.reduce((a, c) => a + (+c.n || 0), 0), 1);
    table('프로그램별 · 월별 수업 수(건)', C => C.length, r1);

    const buf = await wb.xlsx.writeBuffer();
    const name = `디지털새싹 운영현황${tags.length ? ' ' + tags.join(' ') : ''} ${ymd(new Date()).replace(/-/g, '')}.xlsx`.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ');
    const dn = await dlNS();
    if (dn) { await dn.save({ filename: name, data: new Blob([buf]) }); toast(`${name} 저장했어요`); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); toast(`${name} 내려받았어요`); }
  } catch (e) { toast(e && e.code === 'declined' ? '저장을 취소했어요' : '엑셀을 만들지 못했어요. 다시 눌러 주세요'); }
  finally { btn.disabled = false; btn.innerHTML = lab; }
}

/* ───────── 운영현황: 학교별 · 프로그램별, 월 고르기, 카드 ───────── */
/* 운영현황 위쪽은 소외지역형 · 방학집중형 운영현황과 같은 순서 · 같은 모양(.filters 지역 칩 → .seg 탭 → .bar 도구 줄)
   reg = '전체' | 'R:권역' | 'A:시군', tab = 수업 상태, lv = 학교급, q = 찾기, open = 아래에 펼친 수업 id */
const SP_O = { by: 'sch', reg: '전체', tab: 'all', lv: '전체', mon: '전체', prog: '전체', q: '', sq: '', sel: '', open: '', focus: false };   /* sq: 목록 머리 「학교명」 거르기 */
const spLv = c => /고등학교$/.test(c.sch) ? '고' : /중학교$/.test(c.sch) ? '중' : '초';
/* 최종 완료: 모든 단계가 끝나고 강의 전 · 강의 후 서류도 낼 것을 다 낸 수업(사용자 12-22) */
const spFinal = c => !SP.next(c) && ['pre', 'post'].every(w => { const d = spDocState(c, w); return !d.need || d.all; });
const SP_TABS = [['all', '전체 수업', () => true], ['noinst', '강사 미배정', c => !c.main?.n], ['ing', '진행 중', c => !c.st?.att], ['done', '수업 완료', c => !!c.st?.att], ['final', '최종 완료', spFinal],
  ['kit', '교구 반납 대기', c => c.st?.kout && !c.st?.kin && SP.kitsOf(c).length]];
/* ───────── 운영 시트 가져오기 · 컨소시엄(강원대학교) 데이터 (사용자 요청 12-21) ─────────
   구글 시트 「2026_호서대학교X강원대학교_디지털새싹_운영」 → 운영현황 「업데이트하기」
   - 호서대학교_운영 시트 = 호서대학교 수업(DB.sp.cls), 강원 · 경상 · 호남/제주 시트 = 컨소시엄 기관(강원대학교) 수업(DB.sp.kcls, 보기 전용)
   - 서버(Apps Script, tools/apps_script_sprout.gs)가 시트 값을 그대로 보내고(연락처 · 이메일 · 주소 칸은 빼고) 여기서 읽음. 미리보기는 시트 예시 파일
   - 같은 수업 찾기: 기관 · 학교 · 분반 · 프로그램(c.key). 시트에서 오는 칸(학교 · 지역 · 프로그램 · 날짜 · 일정 · 차시 · 인원 · 강사 · 장소 · 기기)만 덮어쓰고,
     운영센터에서 처리한 것(단계 · 교구 · 서류 · 메모)은 그대로. 시트에서 사라진 수업은 지우지 않고 「시트에 없음」 표시 */
const SP_SHEET_URL = window.ICAN_SHEET_URL || 'https://docs.google.com/spreadsheets/d/1yPOgEJTiMeR0UsSz_VHVTumlcLwgq0a4GySkyfSXi7c/edit';
const SP_SHEET_SAMPLE = /*@@SHEET@@*/null;
const SP_KW = '강원대학교', SP_KWSHEETS = { '강원': '강원', '경상': '경상', '호남/제주': '호남·제주' };
Object.assign(SP_RC, { '강원': '#3C8DBC', '경상': '#C2410C', '호남·제주': '#7C3AED' });
let SP_ORG = 'hs';   /* 운영현황 보기: hs 호서대학교, kw 강원대학교(컨소시엄) */
const spSrc = () => SP_ORG === 'kw' ? (DB.sp.kcls = DB.sp.kcls || []) : DB.sp.cls;
const spAll = () => [...DB.sp.cls, ...(DB.sp.kcls || [])];
const spProgKey = s => { s = String(s || ''); return (SP.P.find(p => s.includes(p.n)) || {}).k || ''; };
const spSheetDate = (v, y0 = 2026) => { const m = String(v || '').match(/(\d{1,2})\s*[\/.\-월]\s*(\d{1,2})/); if (!m) return ''; const mo = +m[1], d = +m[2]; return `${mo >= 3 ? y0 : y0 + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
const spTType2 = s => /외부/.test(s || '') ? '외부강사' : /교원|교사/.test(s || '') ? '현직교원' : String(s || '').trim();
/* 시트 한 장(첫 줄 = 머리) → 수업 목록 */
function spSheetRows(name, rows) {
  const H = rows[0].map(h => String(h).replace(/\s+/g, '')), kw = name !== '호서대학교_운영';
  const col = (...ks) => { for (const k of ks) { const i = H.findIndex(h => h === k); if (i >= 0) return i; } for (const k of ks) { const i = H.findIndex(h => h.includes(k)); if (i >= 0) return i; } return -1; };
  const all = k => H.map((h, i) => h.includes(k) ? i : -1).filter(i => i >= 0);
  const C = { conf: col('확정', '확정여부'), doc: col('공문발송', '공문발송여부'), kout: col('교구발송여부'), reg: col('권역'), area: col('지역'), prog: col('프로그램', '희망프로그램'), no: col('분반'), sch: col('학교', '학교명(기관명)', '학교명'),
    start: col('교육시작'), end: col('교육종료'), sched: col('교육일정'), ses: col('차시'), topic: col('주제/모듈'), tgt: col('교육대상', '대상자'), n: col('교육인원', '인원'), tn: col('대상인원'), place: col('진행장소', '교실명(층도기재)'), dev: col('노트북/태블릿', '노트북/테블릿대여'), memo: col('기타문의') };
  if (C.sched < 0 && C.end >= 0) C.sched = C.end + 1;   /* 경상 · 호남/제주는 교육 일정 머리가 비어 있음 */
  const tIdx = all('강사유형'), mIdx = kw ? [col('주강사명'), col('보조강사명')] : [col('주강사'), col('보조강사')];
  const v = (r, i) => i >= 0 ? String(r[i] ?? '').trim() : '';
  const yes = s => /TRUE|^O$|^Y|완료|^○/i.test(s);
  return rows.slice(1).map(r => { const sch = v(r, C.sch), prog = spProgKey(v(r, C.prog)); if (!sch || !prog) return null;
    const start = spSheetDate(v(r, C.start)), end = spSheetDate(v(r, C.end)) || start, no = v(r, C.no), org = kw ? SP_KW : '호서대학교';
    const reg0 = kw ? SP_KWSHEETS[name] : v(r, C.reg).replace(/\s/g, ''), reg = kw ? reg0 : (SP.REG.includes(reg0) ? reg0 : SP_OTHER);
    const main = { n: v(r, mIdx[0]), t: spTType2(v(r, tIdx[0])) }, asst = { n: v(r, mIdx[1]), t: spTType2(v(r, tIdx[1])) };
    if (!main.n) main.t = ''; if (!asst.n) asst.t = '';
    return { key: `${org}|${sch}|${no}|${prog}`, org, src: name, sch, reg, area: v(r, C.area), prog, no: +no || no, topic: v(r, C.topic), tgt: v(r, C.tgt), start, end, sched: v(r, C.sched).replace(/\s+/g, ' '),
      ses: +v(r, C.ses) || SP.PK[prog].ses, n: +v(r, C.n) || 0, tn: v(r, C.tn) === '' ? (+v(r, C.n) || 0) : +v(r, C.tn) || 0, main, asst, place: v(r, C.place), dev: v(r, C.dev) || '불필요', memo: v(r, C.memo),
      _conf: yes(v(r, C.conf)), _doc: yes(v(r, C.doc)), _kout: C.kout >= 0 && yes(v(r, C.kout)) };
  }).filter(Boolean);
}
const SP_SHEET_F = ['sch', 'reg', 'area', 'prog', 'no', 'topic', 'start', 'end', 'sched', 'ses', 'n', 'tn', 'main', 'asst', 'place', 'dev'];
/* 시트 값 { 시트 이름: 2차원 배열 } → 운영센터 수업에 반영. 바뀐 수 돌려줌 */
function spSheetApply(book, opt = {}) {
  const snap = JSON.stringify({ cls: DB.sp.cls, kcls: DB.sp.kcls || [] });
  const R = Object.entries(book || {}).flatMap(([nm, rows]) => rows?.length ? spSheetRows(nm, rows) : []);
  const res = { hs: { nw: 0, ch: 0, gone: 0 }, kw: { nw: 0, ch: 0, gone: 0 }, skip: 0 };
  if (opt.replaceDemo) DB.sp.cls = DB.sp.cls.filter(c => c.key);   /* 미리보기 첫 가져오기: 예시 수업은 빼고 시트 수업으로 */
  DB.sp.kcls = DB.sp.kcls || [];
  const seen = new Set(), nth = {};
  R.forEach(x => { const k0 = x.key; nth[k0] = (nth[k0] || 0) + 1; if (nth[k0] > 1) x.key = `${k0}|${nth[k0]}`; seen.add(x.key);   /* 같은 학교 · 분반 · 프로그램이 여러 줄이면 시트 순서로 구분 */
    const arr = x.org === SP_KW ? DB.sp.kcls : DB.sp.cls, o = x.org === SP_KW ? res.kw : res.hs;
    let c = arr.find(y => y.key === x.key) || arr.find(y => !y.key && y.sch === x.sch && y.prog === x.prog && y.start === x.start);
    const flags = { conf: x._conf, doc: x._doc, kout: x._kout }; ['_conf', '_doc', '_kout'].forEach(k => delete x[k]);
    if (!c) { c = { id: (x.org === SP_KW ? 'k' : 'g') + Math.random().toString(36).slice(2, 9), ...x, st: {}, kit: {}, meal: false }; const t = spToday();
      if (x.end && x.end < t) c.past = 1;   /* 가져올 때 이미 끝난 수업: 알림 · 할 일 숫자에서 뺌(사용자 12-21) */
      Object.entries(flags).forEach(([k, on]) => { if (on) { c.st[k] = x.start && x.start < t ? x.start : t; spSetBy(c, k, '시트'); } }); arr.push(c); o.nw++; return; }
    const before = JSON.stringify(SP_SHEET_F.map(f => c[f])); SP_SHEET_F.forEach(f => c[f] = x[f]); c.key = x.key; c.org = x.org; c.src = x.src; if (x.memo) c.smemo = x.memo; delete c.gone; if (!('past' in c)) c.past = c.end && c.end < spToday() ? 1 : 0;
    Object.entries(flags).forEach(([k, on]) => { if (on && !c.st?.[k]) { c.st = c.st || {}; c.st[k] = spToday(); spSetBy(c, k, '시트'); } });
    if (before !== JSON.stringify(SP_SHEET_F.map(f => c[f]))) o.ch++; });
  [[DB.sp.cls, res.hs], [DB.sp.kcls, res.kw]].forEach(([arr, o]) => arr.forEach(c => { if (c.key && !seen.has(c.key) && !c.gone) { c.gone = 1; o.gone++; } }));
  DB.sp.sheetSync = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), ...res, rows: R.length };
  return { res, snap };
}
/* 「업데이트하기」: 서버가 있으면 서버에서, 없으면(미리보기) 시트 예시 파일에서 */
async function spSheetUpdate(btn, el) {
  const lab = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="sp-spin" aria-hidden="true"></span>시트에서 가져오는 중…';
  try {
    let book;
    const SAPI = window.ICAN_SHEET_API || '';   /* 운영 시트 읽기 서버(tools/apps_script_sprout.gs). 운영센터 서버(ICAN_API)와 따로 */
    if (SAPI) { const r = await fetch(`${SAPI}?action=spSheet`); const j = await r.json(); if (!j.ok) throw new Error(j.error || '시트를 읽지 못했어요'); book = j.sheets; if (!Object.keys(book || {}).length) throw new Error(`운영 시트에서 수업 탭을 찾지 못했어요${j.miss?.length ? ` (${j.miss.join(', ')})` : ''}`); }
    else { if (!SP_SHEET_SAMPLE) { toast('아직 운영 시트와 연결하기 전이에요. 연결을 마치면 이 단추로 시트의 수업을 가져와요.'); btn.disabled = false; btn.innerHTML = lab; return; } await new Promise(r => setTimeout(r, 700)); book = SP_SHEET_SAMPLE; }
    const { res, snap } = spSheetApply(book, { replaceDemo: !CONFIG.API_URL && !DB.sp.sheetSync });
    save(); refresh();
    const t = o => `새 수업 ${o.nw} · 바뀐 수업 ${o.ch}${o.gone ? ` · 시트에 없음 ${o.gone}` : ''}`;
    toastUndo(`시트 업데이트 · 호서대학교 ${t(res.hs)} / 강원대학교 ${t(res.kw)}`, () => { const o = JSON.parse(snap); DB.sp.cls = o.cls; DB.sp.kcls = o.kcls; save(); refresh(); });
  } catch (e) { toast(`시트를 가져오지 못했어요 · ${e.message || '다시 눌러 주세요'}`); btn.disabled = false; btn.innerHTML = lab; }
}
/* 운영현황 위 줄: 기관 고르기(호서대학교 / 강원대학교 데이터) + 시트 업데이트 */
function spOrgBar() {
  const S = DB.sp.sheetSync, hs = DB.sp.cls.length, kw = (DB.sp.kcls || []).length, gone = spSrc().filter(c => c.gone).length;
  return `<div class="sp-orgbar"><div class="seg sp-org" role="tablist" aria-label="기관">${[['hs', '호서대학교', hs], ['kw', '강원대학교 데이터', kw]].map(([k, l, c]) => `<button type="button" role="tab" class="seg-b" data-org="${k}" aria-selected="${SP_ORG === k}">${l}<span class="num">${c}</span></button>`).join('')}</div>
    ${SP_ORG === 'kw' ? '<span class="sp-orgn">컨소시엄 기관 수업(강원 · 경상 · 호남/제주) · 보기 전용, 고칠 때는 시트에서</span>' : ''}
    <span class="sp"></span><span class="sp-sync">${S ? `마지막 업데이트 <b class="num">${spMD(S.at.slice(0, 10))} ${S.at.slice(11, 16)}</b>${gone ? ` · <em>시트에 없음 ${gone}</em>` : ''}` : '아직 시트에서 가져온 적이 없어요'}</span>
    <a class="btn sm ghost" href="${esc(SP_SHEET_URL)}" target="_blank" rel="noopener">시트 열기 ↗</a><button type="button" class="btn sm p sp-upd" id="spUpd"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-3.9M4 4v4h4M4 13a8 8 0 0 0 14.9 3.9M20 20v-4h-4"/></svg>업데이트하기</button></div>`;
}
function spOrgBind(el) {
  $$('[data-org]', el).forEach(b => b.onclick = () => { if (SP_ORG === b.dataset.org) return; SP_ORG = b.dataset.org; Object.assign(SP_O, { reg: '전체', sel: '', open: '', tab: 'all', prog: '전체', mon: '전체', q: '' }); VIEWS.cls(el); $(`[data-org="${SP_ORG}"]`, el)?.focus(); });
  const u = $('#spUpd', el); if (u) u.onclick = () => spSheetUpdate(u, el);
}

/* ───────── 신청 접수: 구글폼 「사전 정보」 응답을 보고 → 보완 요청 · 수업 등록 (사용자 12-22) ─────────
   선생님들은 지금처럼 구글폼으로 신청. 운영센터는 응답을 읽어(서버 ?action=spForm, 미리보기는 예시) 새 신청을 알림 · 운영현황에 반짝 표시
   상태 DB.sp.form[key] = { st: new 새 신청 | check 검토 중 | req 보완 요청 | changed 고쳐서 다시 냄 | done 등록함 | skip 넘김, at, by, cid, req:{items, memo, at, by}, h(내용 지문) }
   key = 학교 · 신청 선생님 · 프로그램(선생님이 응답을 고쳐도 같은 신청으로 봄). 연락처 · 이메일은 서버가 보내지 않음 → 「응답 시트에서 보기」 */
const SP_FORM_SAMPLE = /*@@FORM@@*/null;
const SP_FORM_URL = 'https://docs.google.com/spreadsheets/d/1DGfBHVIjHoi7FFhnecy2cFYOPcNg4Evd7H6Mk89XeNU/edit?gid=1917628611#gid=1917628611';
const SP_FF = [   /* [키, 머리에 들어 있는 말(앞에서부터 먼저 맞는 것)] */
  ['ts', '타임스탬프'], ['reg', '권역'], ['area', '지역을 기입'], ['sch', '학교명'], ['tch', '선생님(담당자) 성함'], ['prog', '신청 프로그램을 선택'], ['topic', '주제1'],
  ['tgt', '프로그램 대상에 맞춰'], ['n', '프로그램 전체 인원'], ['tn', '참여 학생 수'], ['start', '최초 수업 시작'], ['end', '최종 수업 종료'], ['sched', '일시를 기입'],
  ['kind', '운영 과정의 유형'], ['place', '교실명'], ['cat', '비교과의 분류'], ['mDisp', '주강사 파견'], ['mN', '주강사 성함'], ['mOrg', '주강사 소속'],
  ['aDisp', '보조강사 파견'], ['aN', '보조강사 성함'], ['aOrg', '보조강사 소속'], ['mon', '안전요원'], ['monDoc', '모니터링 요원으로'], ['dev', '태블릿, 노트북'],
  ['lms', 'LMS'], ['memo', '기타 의견 및 문의'], ['train', '강사연수'], ['chk', '기관용 체크사항']];
function spFormRows(rows) {
  if (!rows?.length) return [];
  const H = rows[0].map(h => String(h).replace(/\s+/g, ' ')), I = {};
  SP_FF.forEach(([k, w]) => { I[k] = H.findIndex((h, i) => h.includes(w) && !Object.values(I).includes(i)); });
  const v = (r, k) => I[k] >= 0 ? String(r[I[k]] ?? '').trim() : '';
  return rows.slice(1).map((r, i) => { const o = { row: i + 2 }; SP_FF.forEach(([k]) => o[k] = v(r, k)); o.pk = spProgKey(o.prog); o.s = spSheetDate(o.start); o.e = spSheetDate(o.end) || o.s;
    o.key = [o.sch, o.tch, o.pk || o.prog].join('|'); o.h = SP_FF.map(([k]) => o[k]).filter((x, j) => SP_FF[j][0] !== 'ts').join('¦'); return o; }).filter(o => o.sch);
}
const spFormAt = ts => { const m = String(ts).match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?\s*(오전|오후)?\s*(\d{1,2}):(\d{2})/); if (!m) return ''; let h = +m[5]; if (m[4] === '오후' && h < 12) h += 12; if (m[4] === '오전' && h === 12) h = 0;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')} ${String(h).padStart(2, '0')}:${m[6]}`; };
/* 응답 목록을 상태와 맞춤: 새 응답 → new, 지문이 바뀐 응답(선생님이 고쳐 다시 냄) → changed, 이미 같은 학교 · 프로그램 수업이 있으면 그 수업과 이어 둠 */
function spFormApply(rows, opt = {}) {
  const L = spFormRows(rows), F = DB.sp.form = DB.sp.form || {}, res = { nw: 0, ch: 0 };
  const seen = {}; L.forEach(o => { seen[o.key] = (seen[o.key] || 0) + 1; if (seen[o.key] > 1) o.key += `|${seen[o.key]}`; });
  L.forEach(o => { const f = F[o.key];
    if (!f) { const c = DB.sp.cls.find(x => x.sch === o.sch && x.prog === o.pk && (!o.s || x.start === o.s)) || DB.sp.cls.find(x => x.sch === o.sch && x.prog === o.pk);
      F[o.key] = opt.quiet ? { st: c ? 'done' : 'check', cid: c?.id, h: o.h, at: spFormAt(o.ts) } : { st: c ? 'done' : 'new', cid: c?.id, h: o.h, at: spFormAt(o.ts) }; if (!c && !opt.quiet) res.nw++; return; }
    if (f.h !== o.h) { f.prevH = f.h; f.h = o.h; if (f.st !== 'skip') { f.st = 'changed'; res.ch++; } f.at = spFormAt(o.ts) || f.at; } });
  DB.sp.formRows = L; DB.sp.formSync = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return res;
}
const spFormTodo = f => !['done', 'skip'].includes(f.st);   /* 처리할 것 = 등록 · 넘김 전 모두 */
const spFormNew = () => Object.values(DB.sp.form || {}).filter(f => f.st === 'new' || f.st === 'changed').length;
/* 확인할 점(자동) */
function spFormIssues(o) {
  const I = [], p = SP.PK[o.pk], spc = /다문화|특수/.test(o.prog), spcAns = /다문화|특수/.test(o.tgt);
  if (!o.pk) I.push(['prog', '프로그램을 알아볼 수 없어요']);
  if (o.tgt && spc !== spcAns) I.push(['tgt', `${spc ? '특수 · 다문화 프로그램인데' : '초 · 중 · 고 프로그램인데'} 대상 확인 답이 달라요`]);
  if (!o.s || !o.e) I.push(['date', '수업 시작일 · 종료일이 비어 있어요']);
  if (!o.sched || /미정/.test(o.sched)) I.push(['sched', '수업 일시가 미정이에요']);
  if (!(+o.n > 0)) I.push(['n', '전체 인원이 비어 있어요']);
  if (spc && !(+o.tn > 0)) I.push(['tn', '특수 · 다문화 참여 학생 수가 비어 있어요']);
  if (/외부강사/.test(o.mDisp)) { I.push(['ext', '주강사 외부강사 파견을 원해요 · 배정 필요']); if (!/동의/.test(o.mon)) I.push(['mon', '외부강사 파견인데 안전요원(모니터링) 동의가 없어요']); }
  else if (!o.mN) I.push(['mN', '주강사 성함이 비어 있어요']);
  if (/외부강사/.test(o.aDisp)) I.push(['ext2', '보조강사 외부강사 파견을 원해요']);
  if (!o.place) I.push(['place', '진행 교실이 비어 있어요']);
  if (o.memo && o.memo !== '-') I.push(['memo', '기타 문의가 있어요']);
  if (p && p.tgt && /초등/.test(p.tgt) && /(중학교|고등학교)$/.test(o.sch)) I.push(['lv', '초등 프로그램인데 중 · 고등학교예요']);
  return I;
}
let SP_FSEL = '', SP_FT = 'todo', SP_FQ = '', SP_FP = '전체', SP_FREQ = '';   /* 고른 신청 · 탭 · 학교명 · 프로그램 · 보완 요청 쓰는 중 */
const SP_FST = { new: ['새 신청', 'bad'], changed: ['고쳐서 다시 냄', 'warn'], check: ['검토 중', 'mute'], req: ['보완 요청', 'warn'], done: ['등록함', 'good'], skip: ['넘김', 'mute'] };
VIEWS.apply = (el) => {
  if (SP_DEMO && !DB.sp.formRows && SP_FORM_SAMPLE) spFormSeed();
  const R = DB.sp.formRows || [], F = DB.sp.form || {}, fs = o => F[o.key] || { st: 'check' };
  const TABS = [['todo', '처리할 것', o => spFormTodo(fs(o))], ['new', '새 신청', o => ['new', 'changed'].includes(fs(o).st)], ['req', '보완 요청', o => fs(o).st === 'req'], ['check', '검토 중', o => fs(o).st === 'check'], ['done', '등록함', o => fs(o).st === 'done'], ['all', '모두', () => true]];
  const tf = (TABS.find(t => t[0] === SP_FT) || TABS[0])[2];
  const base = R.filter(o => (SP_FP === '전체' || o.pk === SP_FP) && (!SP_FQ.trim() || o.sch.replace(/\s/g, '').includes(SP_FQ.replace(/\s/g, ''))));
  const L = base.filter(tf).sort((a, b) => (['new', 'changed'].includes(fs(b).st) - ['new', 'changed'].includes(fs(a).st)) || String(fs(b).at || '').localeCompare(String(fs(a).at || '')));
  if (!L.some(o => o.key === SP_FSEL) && !(SP_FREQ && SP_FREQ === SP_FSEL)) SP_FSEL = L[0]?.key || '';
  const md = d => d ? `${+d.slice(5, 7)}.${+d.slice(8, 10)}` : '-';
  el.innerHTML = `<div class="sp-ops sp-fm">
   <div class="sp-fm-top"><div><h2 class="sp-fm-ttl">사전 정보 신청</h2><p class="sp-sub">선생님이 낸 구글폼 응답을 보고 보완 요청을 하거나 수업으로 등록해요 · 연락처는 응답 시트에서 봐요</p></div><span class="sp"></span>
    <span class="sp-sync">${DB.sp.formSync ? `마지막 업데이트 <b class="num">${spMD(DB.sp.formSync.slice(0, 10))} ${DB.sp.formSync.slice(11, 16)}</b>` : ''}</span>
    <a class="btn sm ghost" href="${SP_FORM_URL}" target="_blank" rel="noopener">응답 시트 열기 ↗</a><button type="button" class="btn sm p sp-upd" id="spFUpd"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-3.9M4 4v4h4M4 13a8 8 0 0 0 14.9 3.9M20 20v-4h-4"/></svg>업데이트하기</button></div>
   <div class="sp-trow"><div class="seg sp-tabs" role="tablist" aria-label="신청 상태">${TABS.map(([k, l, f]) => `<button type="button" role="tab" class="seg-b" data-ft="${k}" aria-selected="${SP_FT === k}">${l}<span class="num">${base.filter(f).length}</span></button>`).join('')}</div></div>
   <div class="spx spx2">
    <nav class="sn-l spl" aria-label="신청 ${L.length}건"><div class="spl-h sp-fm-h" role="group" aria-label="목록 거르기">
      <label class="spl-f"><span class="sr">프로그램</span><select id="spFP"><option value="전체">프로그램</option>${SP.P.map(p => `<option value="${p.k}" ${SP_FP === p.k ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select></label>
      <label class="spl-f"><span class="sr">학교명</span><input id="spFQ" type="search" placeholder="학교명" value="${esc(SP_FQ)}" autocomplete="off"></label><span class="spl-f sp-fm-hd">접수</span></div>
     ${L.length ? `<ul class="spl-l">${L.map(o => { const f = fs(o), nw = ['new', 'changed'].includes(f.st); return `<li><button type="button" class="spl-i sp-fi ${nw ? 'nw' : ''}" data-fk="${esc(o.key)}" aria-current="${o.key === SP_FSEL}" style="--pc:${SP_PC[o.pk] || '#8A90A2'}">
       <span class="spl-p">${esc(SP.PK[o.pk]?.n || '기타')}</span><span class="spl-s" title="${esc(o.sch)}">${nw ? '<i class="sp-spark" aria-hidden="true"></i>' : ''}<span class="nm">${esc(o.sch)}</span><small class="sp-fst ${SP_FST[f.st][1]}">${f.st === 'changed' ? '다시 냄' : SP_FST[f.st][0]}</small></span><span class="spl-d num">${md((f.at || '').slice(0, 10))}</span></button></li>`; }).join('')}</ul>`
       : `<p class="spl-none">${R.length ? '이 탭에 해당하는 신청이 없어요' : '아직 불러온 신청이 없어요 · 「업데이트하기」를 눌러 주세요'}</p>`}
     <p class="spl-n"><b class="num">${L.length}</b>건 · 새 신청이 위로</p></nav>
    <section class="sn-p spl-p2" id="spFBox" aria-live="polite"></section></div>
   ${SP_FORM_SAMPLE ? '<p class="sp-demo">미리보기는 올려 주신 응답 파일(연락처 · 이메일 칸 뺌)로 보여요. 상태(새 신청 · 보완 요청 등)는 예시예요.</p>' : ''}</div>`;
  const paint = ani => { const B = $('#spFBox', el), o = R.find(x => x.key === SP_FSEL); if (!B) return; B.innerHTML = o ? spFormDetail(o, fs(o)) : '<p class="spl-none">왼쪽에서 신청을 골라 주세요</p>'; if (o) spFormBind(B, o, el);
    if (o && ani && !UI.calm) B.firstElementChild.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' }); };
  /* 새 신청을 열어 보면 검토 중으로(알림 숫자 줄어듦) */
  const look = () => { const f = F[SP_FSEL]; if (f && f.st === 'new') { f.st = 'check'; f.seen = spToday(); save(); } };
  paint(false); look();
  $$('.sp-fi', el).forEach(b => b.onclick = () => { if (SP_FSEL === b.dataset.fk) return; SP_FSEL = b.dataset.fk; $$('.sp-fi', el).forEach(x => x.setAttribute('aria-current', String(x === b))); SP_FREQ = ''; paint(true); look();
    if (matchMedia('(max-width:1180px)').matches) $('#spFBox', el).scrollIntoView({ behavior: UI.calm ? 'auto' : 'smooth', block: 'start' }); });
  $$('[data-ft]', el).forEach(b => b.onclick = () => { SP_FT = b.dataset.ft; SP_FREQ = ''; VIEWS.apply(el); $(`[data-ft="${SP_FT}"]`, el)?.focus(); });
  $('#spFP', el).onchange = e => { SP_FP = e.target.value; VIEWS.apply(el); $('#spFP', el).focus(); };
  const q = $('#spFQ', el); q.oninput = () => { clearTimeout(q._t); q._t = setTimeout(() => { SP_FQ = q.value; VIEWS.apply(el); const n2 = $('#spFQ', el); n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); }, 220); };
  $('#spFUpd', el).onclick = () => spFormUpdate($('#spFUpd', el), el);
};
function spFormSeed() {   /* 미리보기: 예시 응답 + 예시 상태 */
  spFormApply(SP_FORM_SAMPLE, { quiet: true });
  const L = [...DB.sp.formRows].sort((a, b) => String(spFormAt(b.ts)).localeCompare(String(spFormAt(a.ts)))), F = DB.sp.form;
  L.forEach((o, i) => { const f = F[o.key]; if (i < 5) { f.st = 'new'; f.at = `2026-12-${String(22 - Math.floor(i / 2)).padStart(2, '0')} ${['09:12', '10:40', '14:05', '16:31', '11:20'][i]}`; delete f.cid; }
    else if (i === 5) { f.st = 'changed'; f.at = '2026-12-21 17:02'; }
    else if (i < 8) { f.st = 'req'; f.req = { items: spFormIssues(o).slice(0, 2).map(x => x[1]), memo: '', at: '2026-12-19', by: '장우진' }; }
    else if (i < 11) f.st = 'check'; else if (!f.cid) f.st = 'done'; });
  DB.sp.formSync = '2026-12-22 08:30';
}
async function spFormUpdate(btn, el) {
  const lab = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="sp-spin" aria-hidden="true"></span>응답 가져오는 중…';
  try { const API = window.ICAN_SHEET_API || ''; let rows;
    if (API && !SP_FORM_SAMPLE) { const r = await fetch(`${API}?action=spForm`); const j = await r.json(); if (!j.ok) throw new Error(j.error || '응답을 읽지 못했어요'); rows = j.rows; }
    else { if (!SP_FORM_SAMPLE) { toast('아직 응답 시트와 연결하기 전이에요'); btn.disabled = false; btn.innerHTML = lab; return; } await new Promise(r => setTimeout(r, 600)); rows = SP_FORM_SAMPLE; }
    const snap = JSON.stringify({ form: DB.sp.form || {}, rows: DB.sp.formRows || null }), res = spFormApply(rows); save(); VIEWS.apply(el);
    toastUndo(`응답을 가져왔어요 · 새 신청 ${res.nw} · 고쳐서 다시 낸 신청 ${res.ch}`, () => { const o = JSON.parse(snap); DB.sp.form = o.form; DB.sp.formRows = o.rows; save(); refresh(); });
  } catch (e) { toast(`응답을 가져오지 못했어요 · ${e.message || '다시 눌러 주세요'}`); btn.disabled = false; btn.innerHTML = lab; }
}
function spFormDetail(o, f) {
  const I = spFormIssues(o), p = SP.PK[o.pk], c = f.cid && spFind(f.cid), dup = !c && DB.sp.cls.find(x => x.sch === o.sch && x.prog === o.pk);
  const kv = (k, v, wide) => `<div class="sp-fkv ${wide ? 'w' : ''}"><dt>${k}</dt><dd>${v ? esc(v) : '<span class="sp-sub">비어 있음</span>'}</dd></div>`;
  const grp = (t, inner) => `<section class="sp-fg"><h3>${t}</h3><dl>${inner}</dl></section>`;
  const ask = DB.sp.ask || {}, me = spByMe();
  const msg = items => `[호서대학교 디지털새싹] ${o.sch} ${o.tch} 선생님, 디지털새싹 사전 정보 신청을 확인했어요.\n아래 내용을 보완해 주시면 수업 등록을 이어서 진행할게요.\n${items.map((x, i) => `${i + 1}. ${x}`).join('\n')}${$('#spFRM')?.value?.trim() ? '\n' + $('#spFRM').value.trim() : ''}\n구글폼 응답을 고쳐 다시 내 주시거나 회신 부탁드려요.\n문의. ${me || '담당자'} ${ask.pos || '직위'} ${ask.tel || '연락처'}`;
  return `<section class="spd sp-fd" style="--fc:${SP_PC[o.pk] || '#8A90A2'}" aria-labelledby="spFH">
   <header class="spd-h"><div><small>${esc(o.reg)} · ${esc(o.area)} · 접수 ${esc(f.at || spFormAt(o.ts))}${f.by ? ` · ${esc(f.by)}` : ''}</small><h2 id="spFH" tabindex="-1">${esc(o.sch)} <span>${esc(p?.n || o.prog)}${o.topic ? ' · ' + esc(o.topic.replace(/^[^(]*\(|\)$/g, '')) : ''}</span></h2>
    <p class="sp-sub">신청 선생님 ${esc(o.tch || '-')} · <span class="pill ${SP_FST[f.st][1]}">${SP_FST[f.st][0]}</span>${f.st === 'req' && f.req ? ` <span class="sp-sub">${esc(f.req.by || '')} ${spMD(f.req.at)} 요청</span>` : ''}</p></div>
    <span class="spd-hb"><a class="btn sm ghost" href="${SP_FORM_URL}" target="_blank" rel="noopener">응답 시트에서 연락처 ↗</a></span></header>
   ${f.st === 'changed' ? '<p class="sp-fnote warn">선생님이 응답을 고쳐서 다시 냈어요. 바뀐 내용을 확인해 주세요.</p>' : ''}
   ${c ? `<p class="sp-fnote good">운영현황에 등록한 수업이에요 · <button type="button" class="btn sm ghost" data-fgo="${c.id}">수업 보기</button></p>` : dup ? `<p class="sp-fnote">같은 학교 · 프로그램 수업이 운영현황에 이미 있어요(${spMD(dup.start)} ~ ${spMD(dup.end)}) · <button type="button" class="btn sm ghost" data-flink="${dup.id}">이 수업과 잇기</button> <button type="button" class="btn sm ghost" data-fgo="${dup.id}">수업 보기</button></p>` : ''}
   <div class="sp-fchk ${I.length ? 'has' : ''}"><h3>확인할 점 <span class="num">${I.length}</span></h3>${I.length ? `<ul>${I.map(x => `<li>${esc(x[1])}</li>`).join('')}</ul>` : '<p>빠진 내용이 없어요</p>'}</div>
   <div class="sp-fgs">
    ${grp('프로그램', kv('신청 프로그램', o.prog, 1) + kv('주제 · 모듈', o.topic) + kv('대상 확인', o.tgt, 1) + kv('전체 인원', o.n ? o.n + '명' : '') + kv('특수 · 다문화 학생 수', o.tn ? o.tn + '명' : '') + kv('운영 유형', o.kind, 1) + kv('비교과 분류 · 메모', o.cat, 1))}
    ${grp('일정 · 장소', kv('시작일', o.s ? spMD(o.s) : o.start) + kv('종료일', o.e ? spMD(o.e) : o.end) + kv('수업 일시', o.sched, 1) + kv('진행 교실', o.place, 1) + kv('기기', o.dev, 1))}
    ${grp('강사', kv('주강사 파견', o.mDisp.replace(/\(.*$/, ''), 1) + kv('주강사', o.mN) + kv('소속', o.mOrg) + kv('보조강사 파견', o.aDisp.replace(/\(.*$/, ''), 1) + kv('보조강사', o.aN) + kv('소속', o.aOrg) + kv('안전요원 동의', o.mon) + kv('재직 서류 확인', o.monDoc))}
    ${grp('확인 · 문의', kv('LMS 강사 로그인', o.lms) + kv('강사연수', o.train) + kv('기타 의견 · 문의', o.memo, 1) + kv('기관용 체크사항', o.chk, 1))}
   </div>
   ${SP_FREQ === o.key ? `<div class="sp-freq"><h3>보완 요청</h3><p class="sp-sub">보완할 내용을 고르면 보낼 문구가 만들어져요. 문구를 복사해 문자 · 메일로 보내고 「보완 요청으로 표시」를 눌러 주세요</p>
     <div class="sp-freq-i">${[...I.map(x => x[1]), '수업 일시를 날짜별로 다시 적어 주세요', '진행 교실(층수 포함)을 적어 주세요'].filter((x, i, a) => a.indexOf(x) === i).map((x, i) => `<label class="sp-fcb"><input type="checkbox" data-fri value="${esc(x)}" ${i < I.length ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>
     <label class="sp-kd2"><span>더 적을 말</span><textarea class="st-in" id="spFRM" rows="2" placeholder="예: 대상 학생 수를 특수학급 기준으로 다시 적어 주세요"></textarea></label>
     <div class="sp-freq-ask"><span>문의 줄</span><b>문의. ${esc(me || '담당자')}</b><input class="st-in" id="spFAP" value="${esc(ask.pos || '')}" placeholder="직위" aria-label="문의 줄 직위"><input class="st-in" id="spFAT" value="${esc(ask.tel || '')}" placeholder="연락처" aria-label="문의 줄 연락처"></div>
     <pre class="sp-fmsg" id="spFMsg">${esc(msg(I.map(x => x[1])))}</pre>
     <div class="sp-ked-f"><button type="button" class="btn sm ghost" id="spFRX">닫기</button><span class="sp"></span><button type="button" class="btn sm" id="spFCopy">문구 복사</button><button type="button" class="btn sm p" id="spFRS">보완 요청으로 표시</button></div></div>` : ''}
   <footer class="sp-fact">${f.st === 'done' ? `<button type="button" class="btn sm ghost" data-fst="check">등록 취소(검토 중으로)</button>` : f.st === 'skip' ? `<button type="button" class="btn sm ghost" data-fst="check">다시 검토</button>`
     : `<button type="button" class="btn sm ghost" data-fst="skip">넘기기</button><span class="sp"></span>${SP_FREQ === o.key ? '' : `<button type="button" class="btn sm" id="spFReq">보완 요청</button>`}<button type="button" class="btn sm p" id="spFReg">${ic('plus')}수업 등록</button>`}</footer>
  </section>`;
}
function spFormBind(B, o, el) {
  const F = DB.sp.form, f = F[o.key] = F[o.key] || { st: 'check' }, me = spByMe();
  const setSt = (st, msg, extra) => { const prev = JSON.stringify(f); Object.assign(f, { st, by: me }, extra || {}); save(); refresh();
    toastUndo(msg, () => { F[o.key] = JSON.parse(prev); save(); refresh(); }); };
  $$('[data-fgo]', B).forEach(b => b.onclick = () => spDrOpen(b.dataset.fgo));
  $$('[data-flink]', B).forEach(b => b.onclick = () => spArm(b, '한 번 더 누르면 이어요', () => setSt('done', `${o.sch} 신청을 운영현황 수업과 이었어요`, { cid: b.dataset.flink })));
  $$('[data-fst]', B).forEach(b => b.onclick = () => { const st = b.dataset.fst;
    spArm(b, st === 'skip' ? '한 번 더 누르면 넘겨요' : '한 번 더 누르면 바꿔요', () => setSt(st, st === 'skip' ? `${o.sch} 신청을 넘겼어요` : `${o.sch} 신청을 검토 중으로 돌렸어요`, f.st === 'done' ? { cid: undefined } : {})); });
  const rq = $('#spFReq', B); if (rq) rq.onclick = () => { SP_FREQ = o.key; VIEWS.apply(el); $('.sp-freq', el)?.scrollIntoView({ behavior: UI.calm ? 'auto' : 'smooth', block: 'center' }); };
  const reg = $('#spFReg', B); if (reg) reg.onclick = () => {
    const mainT = /외부강사/.test(o.mDisp) ? '외부강사' : '현직교원', asstT = /외부강사/.test(o.aDisp) ? '외부강사' : '현직교원';
    spClsDlg(null, { sch: o.sch, area: o.area, reg: o.reg, prog: o.pk || SP.P[0].k, topic: (o.topic.match(/(AIoT|Aiot|마스터피스|서브머지드|언어스드|일본편|베트남편|몽골편)/i) || [])[1] || '', n: +o.n || 0, tn: +o.tn || +o.n || 0, start: o.s, end: o.e, sched: o.sched, place: o.place, dev: o.dev,
      main: { n: o.mN, t: o.mN ? mainT : '' }, asst: { n: o.aN, t: o.aN ? asstT : '' }, title: '수업 등록 · 사전 정보 신청에서', onSaved: c => { Object.assign(f, { st: 'done', cid: c.id, by: me, done: spToday() }); } }); };
  const rx = $('#spFRX', B); if (!rx) return;
  const ask = () => { DB.sp.ask = { pos: $('#spFAP', B).value.trim(), tel: $('#spFAT', B).value.trim() }; };
  const items = () => $$('[data-fri]', B).filter(i => i.checked).map(i => i.value);
  const re = () => { ask(); const me2 = me || '담당자', a = DB.sp.ask, extra = $('#spFRM', B).value.trim();
    $('#spFMsg', B).textContent = `[호서대학교 디지털새싹] ${o.sch} ${o.tch} 선생님, 디지털새싹 사전 정보 신청을 확인했어요.\n아래 내용을 보완해 주시면 수업 등록을 이어서 진행할게요.\n${items().map((x, i) => `${i + 1}. ${x}`).join('\n')}${extra ? '\n' + extra : ''}\n구글폼 응답을 고쳐 다시 내 주시거나 회신 부탁드려요.\n문의. ${me2} ${a.pos || '직위'} ${a.tel || '연락처'}`; };
  $$('[data-fri]', B).forEach(i => i.onchange = re); ['#spFRM', '#spFAP', '#spFAT'].forEach(s => $(s, B).oninput = re);
  rx.onclick = () => { SP_FREQ = ''; VIEWS.apply(el); $('#spFReq', el)?.focus(); };
  $('#spFCopy', B).onclick = async () => { try { await navigator.clipboard.writeText($('#spFMsg', B).textContent); toast('보완 요청 문구를 복사했어요'); } catch (e) { const r = document.createRange(); r.selectNodeContents($('#spFMsg', B)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('문구를 골라 두었어요 · Ctrl+C로 복사해 주세요'); } };
  const rs = $('#spFRS', B); rs.onclick = () => { if (!items().length && !$('#spFRM', B).value.trim()) { toast('보완할 내용을 하나 이상 골라 주세요'); return; }
    rs.disabled = true; rs.textContent = '저장 중…'; ask();
    setTimeout(() => { SP_FREQ = ''; setSt('req', `${o.sch} 신청을 보완 요청으로 표시했어요`, { req: { items: items(), memo: $('#spFRM', B)?.value.trim() || '', at: spToday(), by: me } }); }, 300); };
}
/* 운영현황 맨 위 반짝 줄: 새 사전 정보 신청 */
function spFormBar() {
  const k = spFormNew(), rq = Object.values(DB.sp.form || {}).filter(f => f.st === 'req').length; if (!k && !rq) return '';
  return `<a class="sp-fbar ${k ? 'has' : ''}" href="#apply">${k ? '<i class="sp-spark lg" aria-hidden="true"></i>' : ''}<b>사전 정보 신청</b><span>${k ? `새로 들어온 신청 <em class="num">${k}건</em>` : ''}${k && rq ? ' · ' : ''}${rq ? `보완 요청 중 <em class="num">${rq}건</em>` : ''}</span><span class="sp-fbar-go">신청 접수 보기 ${ic('r')}</span></a>`;
}

/* ───────── 예산 현황 ↔ 예산 시트(호서대) (사용자 12-23: 강원대는 빼고 호서대 기준) ─────────
   시트 「2026 디지털새싹 예산」 탭 「지출 현황(사업계획서)_호서대」 → 편성표(사업운영비 · 사업관리비 · 간접비 → 비목 → 세목) + 월별 사용액을 집행 기록으로
   서버 ?action=spBudget(apps_script_sprout.gs), 미리보기는 예시. 시트에서 온 집행 기록은 src 'budsheet'(업데이트마다 새로 맞춤), 직접 등록한 지출은 그대로 */
const SP_BUD_SAMPLE = /*@@BUD@@*/null;
const SP_BUD_URL = 'https://docs.google.com/spreadsheets/d/16bmKBkB1OsfVAtPST8BjEHXP0NPXLLbvO3P1F8X-tTI/edit?gid=371865790#gid=371865790';
/* 구분: 디지털새싹은 사업운영비 · 사업관리비 · 간접비(원본의 프로그램 준비비 · 공급비 대신) */
BSEC.splice(0, BSEC.length, { k: 'ops', g: '사업운영비', s: '사업운영비', c: '#1E7A4C' }, { k: 'mgmt', g: '사업관리비', s: '사업관리비', c: '#C9862B' }, { k: 'ind', g: '간접비', s: '간접비', c: '#6B7A8F' });
/* 세목 → 연구행정 비목(학교 회계) */
const SP_RA = { '장비 임차비': '리스임차료', '교구 임차비': '리스임차료', '교육장·시설 임차비': '리스임차료', '차량렌트비': '리스임차료', '교구 구매': '교육재료비', '사무용품비(운영비)': '교육재료비', '교재 인쇄·제작·구매': '출판인쇄비', '인쇄제작비': '출판인쇄비',
  '강사료': '외부강사료', '외부 전문기술 활용비': '외부자문료', '강사 여비': '국내여비교통비', '단기근로자활용': '임시직인건비', '행사 식비·다과비': '행사개최비', '행사 임차료': '행사개최비', '행사 용역비': '행사개최비', '교육생 식비·다과비': '학생지원비',
  '보험료': '보험료', '운송비': '통신비', '참여 인력 인건비': '직원급여 · 법인부담금 · 시간외수당 · 외부인건비', '사업수당': '교원상여금', '회의식·다과비': '회의비', '국내출장여비': '국내여비교통비', '홍보물 인쇄/제작': '홍보비', '회계법인 정산 비용': '회계감사비', '사무용품비(관리비)': '소모품비', '지원인력인건비': '간접비' };
/* 비목 그림(원본 BICON 에 더함) */
{ const I = { 'ops-rent': 'sup-rent', 'ops-mat': 'sup-mat', 'ops-print': 'sup-print', 'ops-expert': 'sup-inst', 'ops-temp': 'mg-part', 'ops-meet': 'prep-meet', 'ops-fee': 'sup-fee', 'ops-post': 'sup-post', 'ops-etc': 'mg-etc',
  'mgmt-pay': 'mg-pay', 'mgmt-meet': 'prep-meet', 'mgmt-trip': 'mg-trip', 'mgmt-print': 'prep-print', 'mgmt-fee': 'sup-fee', 'mgmt-office': 'mg-etc', 'ind-ind': 'ind' }; Object.entries(I).forEach(([k, v]) => { if (!BICON[k]) BICON[k] = BICON[v] || ''; }); }
const spBudNum = v => +String(v || '').replace(/[^\d.-]/g, '') || 0;
function spBudParse(rows) {
  const hi = rows.findIndex(r => r.some(x => /집행액/.test(x))); if (hi < 0) throw new Error('「집행액」 머리 줄을 찾지 못했어요');
  const H = rows[hi], cE = H.findIndex(x => /집행액/.test(x)), cB = cE - 1, M = H.map((h, i) => [i, (String(h).match(/(\d{1,2})\s*월/) || [])[1]]).filter(x => x[1]);
  const secOfG = g => /관리/.test(g) ? 'mgmt' : /간접/.test(g) ? 'ind' : 'ops', slug = { '시설·장비 임차비': 'rent', '재료구입비': 'mat', '인쇄·복사·인화·슬라이드 제작비': 'print', '외부 전문가 기술 활용비': 'expert', '일용직활용비': 'temp', '회의비': 'meet', '제세공과·수수료·공공요금': 'fee', '우편요금·택배비': 'post', '기타 경비': 'etc', '내부 인건비': 'pay', '출장비': 'trip', '사무용품비': 'office', '지원인력 인건비': 'ind' };
  let g = '', bm = ''; const items = [], recs = [], iss = [];
  rows.slice(hi + 1).forEach(r => { if (String(r[2] || '').trim()) g = String(r[2]).trim(); if (String(r[3] || '').trim()) bm = String(r[3]).replace(/^■\s*/, '').trim(); const sub = String(r[4] || '').trim(); if (!sub || !g) return;
    const sec = secOfG(g), id = `${sec}-${slug[bm] || bm.replace(/\s/g, '')}`, bud = spBudNum(r[cB]), ex = spBudNum(r[cE]);
    let it = items.find(x => x.id === id); if (!it) items.push(it = { id, sec, name: bm, rows: [] });
    it.rows.push({ sub, unit: bud, cnt: 1, mon: 1, ppl: 1, note: SP_RA[sub] || '' });
    let ms = 0; M.forEach(([ci, m]) => { const v = spBudNum(r[ci]); if (!v) return; ms += v; const y = +m >= 3 ? 2026 : 2027, ym = `${y}-${String(m).padStart(2, '0')}`, end = new Date(y, +m, 0).getDate();
      recs.push({ sid: `bud|${sub}|${ym}`, src: 'budsheet', bm: id, item: bm, when: `${ym}-${end}`, days: [`${ym}-${end}`], desc: `${sub} ${+m}월 사용액`, payee: '', unit: v, cnt: 1, ses: 0, amt: v, note: '예산 시트(호서대)', done: ym <= spToday().slice(0, 7), method: '', pdate: '', paid: '', doc: false, evid: [] }); });
    if (Math.abs(ms - ex) > 0.5) { recs.push({ sid: `bud|${sub}|diff`, src: 'budsheet', bm: id, item: bm, when: spToday(), days: [spToday()], desc: `${sub} · 시트 집행액과 월별 합계 차이`, payee: '', unit: ex - ms, cnt: 1, ses: 0, amt: ex - ms, note: '예산 시트(호서대)', done: true, method: '', pdate: '', paid: '', doc: false, evid: [] }); iss.push(`${sub}: 월별 합계 ${n(ms)}원 · 집행액 ${n(ex)}원`); }
    if (bud && ex > bud) iss.push(`${sub}: 예산 ${n(bud)}원보다 ${n(ex - bud)}원 더 썼어요`); });
  return { items, recs, iss };
}
function spBudApply(rows, opt = {}) {
  const P = spBudParse(rows), snap = JSON.stringify({ items: DB.bplan.items, budget: DB.budget, bclose: DB.bclose || {} });
  DB.bplan.items = P.items.map(x => { const old = DB.bplan.items.find(y => y.id === x.id), it = { ...(old || {}), id: x.id, sec: x.sec, name: x.name, rows: x.rows, amt: 0, amt0: 0, basis: [] }; planItemSync(it); return it; });
  applyChg();
  const ids = new Set(P.items.map(x => x.id));
  if (opt.first) DB.budget = DB.budget.filter(b => b.src !== 'budsheet' && ids.has(b.bm) || bLocked(b));   /* 처음: 원본 예시 지출(다른 편성표 비목)은 정리 */
  const before = DB.budget.filter(b => b.src === 'budsheet').length;
  DB.budget = DB.budget.filter(b => b.src !== 'budsheet').concat(P.recs);   /* 시트가 기준: 마감한 달도 시트 값으로 맞춤 */
  DB.bclose = DB.bclose || {}; const cur = spToday().slice(0, 7), at = new Date().toISOString().slice(0, 16).replace('T', ' ');
  [...new Set(P.recs.map(r => r.when.slice(0, 7)))].filter(m => m < cur && !DB.bclose[m]).forEach(m => DB.bclose[m] = { at, by: '예산 시트' });   /* 시트에 정리된 지난 달은 마감으로 봄 */
  DB.bplan.start = '2026-06'; DB.bplan.end = '2027-02';   /* 사업 기간(예산 시트 6월 ~ 2월) */
  DB.sp.budSync = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), items: P.items.length, rows: P.items.reduce((a, x) => a + x.rows.length, 0), recs: P.recs.length, iss: P.iss, before };
  return { snap, P };
}
async function spBudUpdate(btn, el) {
  const lab = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="sp-spin" aria-hidden="true"></span>예산 시트 가져오는 중…';
  try { const API = window.ICAN_SHEET_API || ''; let rows;
    if (API && !SP_BUD_SAMPLE) { const r = await fetch(`${API}?action=spBudget`); const j = await r.json(); if (!j.ok) throw new Error(j.error === 'unknown action' ? '시트 서버를 새 버전으로 다시 배포해 주세요' : (j.error || '예산 시트를 읽지 못했어요')); rows = j.rows; if (j.krows) spBudKSet(j.krows); }
    else { if (!SP_BUD_SAMPLE) { toast('아직 예산 시트와 연결하기 전이에요'); btn.disabled = false; btn.innerHTML = lab; return; } await new Promise(r => setTimeout(r, 600)); rows = SP_BUD_SAMPLE; if (SP_BUDK_SAMPLE) spBudKSet(SP_BUDK_SAMPLE); }
    const ksnap = JSON.stringify(DB.sp.kbud || null), { snap, P } = spBudApply(rows, { first: !DB.sp.budSync }); save(); refresh();
    toastUndo(`예산 시트를 반영했어요 · 호서대학교 비목 ${P.items.length}개 · 세목 ${DB.sp.budSync.rows}개${DB.sp.kbud ? ` · 강원대학교 세목 ${DB.sp.kbud.subs.length}개` : ''}`, () => { const o = JSON.parse(snap); DB.bplan.items = o.items; DB.budget = o.budget; DB.bclose = o.bclose; DB.sp.kbud = JSON.parse(ksnap) || undefined; save(); refresh(); });
  } catch (e) { toast(`예산 시트를 가져오지 못했어요 · ${e.message || '다시 눌러 주세요'}`); btn.disabled = false; btn.innerHTML = lab; }
}
function spBudBar() {
  const S = DB.sp.budSync;
  return `<section class="sp-bsync" aria-label="예산 시트"><div class="sp-bsync-t"><b>예산 시트</b><span>${S ? `마지막 업데이트 <b class="num">${spMD(S.at.slice(0, 10))} ${S.at.slice(11, 16)}</b> · 호서대학교 · 강원대학교 탭` : '편성 · 집행 · 월별 사용액을 예산 시트의 호서대학교 · 강원대학교 탭에서 가져와요'}</span></div>
   ${(() => { const I = SP_BUDT === 'kw' ? DB.sp.kbud?.iss || [] : SP_BUDT === 'hs' ? S?.iss || [] : [...(S?.iss || []).map(x => '호서대 · ' + x), ...(DB.sp.kbud?.iss || []).map(x => '강원대 · ' + x)]; return I.length ? `<details class="sp-bsync-i"><summary>시트에서 확인할 점 ${I.length}건</summary><ul>${I.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''; })()}
   <a class="btn sm ghost" href="${SP_BUD_URL}" target="_blank" rel="noopener">시트 열기 ↗</a><button type="button" class="btn sm p sp-upd" id="spBudUpd"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-3.9M4 4v4h4M4 13a8 8 0 0 0 14.9 3.9M20 20v-4h-4"/></svg>업데이트하기</button></section>`;
}
/* ───────── 예산 현황 기관 탭: 호서대학교 · 강원대학교(보기 전용) · 두 기관 합계 ───────── */
const SP_BUDK_SAMPLE = /*@@BUDK@@*/null;
const SP_BUDK_URL = 'https://docs.google.com/spreadsheets/d/16bmKBkB1OsfVAtPST8BjEHXP0NPXLLbvO3P1F8X-tTI/edit';
let SP_BUDT = 'hs';
/* 강원대 탭 읽기: 세목마다 편성 · 월별 사용액. 이번 달까지 = 집행 완료, 그 뒤 달 = 지출 예정 */
function spBudParseK(rows) {
  const hi = rows.findIndex(r => r.some(x => /집행액/.test(x))); if (hi < 0) throw new Error('강원대 탭에서 「집행액」 머리 줄을 찾지 못했어요');
  const H = rows[hi], cE = H.findIndex(x => /집행액/.test(x)), cB = cE - 1, cur = spToday().slice(0, 7);
  const M = H.map((h, i) => [i, (String(h).match(/(\d{1,2})\s*월/) || [])[1]]).filter(x => x[1]).map(([i, m]) => [i, `${+m >= 3 ? 2026 : 2027}-${String(m).padStart(2, '0')}`]);
  const secOf = g => /관리/.test(g) ? 'mgmt' : /간접/.test(g) ? 'ind' : 'ops';
  let g = '', bm = '', sheetTot = null; const subs = [], iss = [];
  rows.slice(hi + 1).forEach(r => {
    if (/총\s*합계/.test(String(r[1] || ''))) { sheetTot = spBudNum(r[cE]); return; }
    if (String(r[2] || '').trim()) g = String(r[2]).trim(); if (String(r[3] || '').trim()) bm = String(r[3]).replace(/^■\s*/, '').trim();
    const sub = String(r[4] || '').trim(); if (!sub || !g) return;
    const bud = spBudNum(r[cB]), ex = spBudNum(r[cE]), m = {}; let dn = 0, pl = 0;
    M.forEach(([ci, ym]) => { const v = spBudNum(r[ci]); if (!v) return; m[ym] = v; ym <= cur ? dn += v : pl += v; });
    subs.push({ sec: secOf(g), bm, sub, bud, ex, dn, pl, m });
    if (Math.abs(dn + pl - ex) > 0.5) iss.push(`${sub}: 월별 합계 ${n(dn + pl)}원 · 집행액 ${n(ex)}원`);
    if (!bud) iss.push(`${sub}: 편성 금액 칸이 비어 있어요`);
    else if (dn + pl > bud) iss.push(`${sub}: 예산 ${n(bud)}원보다 ${n(dn + pl - bud)}원 더 썼어요`);
  });
  const sum = f => subs.reduce((a, x) => a + f(x), 0), tot = { bud: sum(x => x.bud), dn: sum(x => x.dn), pl: sum(x => x.pl) };
  const fut = [...new Set(subs.flatMap(x => Object.keys(x.m)))].filter(k => k > cur).sort();
  if (tot.pl) iss.push(`아직 오지 않은 달(${fut.map(k => +k.slice(5) + '월').join(' · ')}) 사용액 ${n(tot.pl)}원은 지출 예정으로 셈했어요`);
  if (sheetTot != null && Math.abs(sheetTot - tot.dn) > 0.5 && Math.abs(sheetTot - tot.dn - tot.pl) > 0.5) iss.push(`시트 「총 합계」 집행액 ${n(sheetTot)}원이 세목 합계와 달라요`);
  return { subs, tot, months: M.map(x => x[1]), iss };
}
function spBudKSet(rows) { DB.sp.kbud = { at: new Date().toISOString().slice(0, 16).replace('T', ' '), ...spBudParseK(rows) }; }
/* 호서대 숫자(회계 화면과 같은 셈) */
const spBudHs = () => { const T = bgTotals(); return { bud: T.amt, dn: T.done, pl: T.plan }; };
const spWon = v => { v = Math.round(+v || 0); const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e8 ? `${(a / 1e8).toFixed(a % 1e8 ? 2 : 0).replace(/\.?0+$/, '')}억` : a >= 1e4 ? `${n(Math.round(a / 1e4))}만` : n(a)); };
function spBudTabs() {
  const H = spBudHs(), K = DB.sp.kbud?.tot, T = [['hs', '호서대학교', H.bud - H.dn], ['kw', '강원대학교', K ? K.bud - K.dn : null], ['sum', '두 기관 합계', K ? H.bud - H.dn + K.bud - K.dn : null]];
  return `<nav class="sp-bt" role="tablist" aria-label="예산 기관">${T.map(([k, l, v]) => `<button type="button" role="tab" class="sp-bt-b" data-bt="${k}" aria-selected="${SP_BUDT === k}" tabindex="${SP_BUDT === k ? 0 : -1}"><b>${l}</b><span>${v == null ? '시트 가져오기 전' : `남은 예산 <em class="num">${spWon(v)}원</em>`}</span></button>`).join('')}</nav>`;
}
function spBudTabsWire(el) {
  const bs = $$('.sp-bt-b', el);
  bs.forEach((b, i) => { b.onclick = () => { if (SP_BUDT === b.dataset.bt) return; SP_BUDT = b.dataset.bt; VIEWS.budget(el); $(`.sp-bt-b[data-bt="${SP_BUDT}"]`, el)?.focus(); };
    b.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); bs[(i + d + bs.length) % bs.length].click(); }; });
}
/* 월별 막대(집행 완료 진하게 · 지출 예정 빗금) */
function spBudMonths(ms, dn, pl) {
  const mx = Math.max(1, ...ms.map((_, i) => dn[i] + pl[i])), cur = spToday().slice(0, 7);
  let lit = ms.reduce((li, k, i) => dn[i] + pl[i] > 0 && k <= cur ? i : li, -1); if (lit < 0) lit = 0;
  return { lit, html: ms.map((k, i) => `<button type="button" class="bd-mb sp-kmb${i === lit ? ' on' : ''}" data-i="${i}" aria-label="${+k.slice(5)}월 집행 완료 ${n(dn[i])}원${pl[i] ? ` · 지출 예정 ${n(pl[i])}원` : ''}"><span class="bd-mbt"><i style="--bh:${Math.max(4, (dn[i] + pl[i]) / mx * 100)}%;--dn:${dn[i] + pl[i] ? dn[i] / (dn[i] + pl[i]) * 100 : 100}%"></i></span><em class="num">${+k.slice(5)}</em></button>`).join('') };
}
function spBudMonthsWire(box, ms, dn, pl, lit) {
  const P = $('.bd-mop', box.parentElement), set = i => { $$('.bd-mb', box).forEach((b, j) => b.classList.toggle('on', j === i)); P.textContent = `${ms[i].slice(2).replace('-', '.')} · ${n(dn[i] + pl[i])}원${pl[i] ? ' (예정)' : ''}`; };
  set(lit); $$('.bd-mb', box).forEach(b => { b.onmouseenter = b.onfocus = () => set(+b.dataset.i); }); box.onmouseleave = () => set(lit);
}
const spBudGaugeBox = (bud, dn, pl) => { const left = bud ? Math.round((bud - dn) / bud * 1000) / 10 : 0;
  return `<div class="bd-hr">${bGauge({ pd: bud ? dn / bud : 0, pct: bud ? (dn + pl) / bud : 0 }, '#17966A', 'big')}<div class="bd-hp"><small>남은 비율</small><b class="num">${left.toFixed(1)}</b><em>%</em></div></div>`; };
const spBudChips = (dn, pl, bud) => `<div class="bd-chips"><span class="bd-c dn"><i></i>집행 완료 <b class="num">${n(dn)}</b>원</span><span class="bd-c pl"><i></i>지출 예정 <b class="num">${n(pl)}</b>원</span>${pl ? `<span class="bd-c sp-c-af">예정까지 빼면 <b class="num">${n(bud - dn - pl)}</b>원</span>` : ''}</div>`;
/* 강원대학교: 보기 전용 */
function spBudKView() {
  const K = DB.sp.kbud;
  if (!K) return `<section class="card sp-bk-empty"><h2>강원대학교 예산</h2><p>예산 시트의 「지출 현황(사업계획서)_강원대」 탭을 아직 가져오지 않았어요. 위 「업데이트하기」를 눌러 주세요.</p></section>`;
  const T = K.tot, left = T.bud - T.dn, ms = K.months, dn = ms.map(k => K.subs.reduce((a, x) => a + (k <= spToday().slice(0, 7) ? x.m[k] || 0 : 0), 0)), pl = ms.map(k => K.subs.reduce((a, x) => a + (k > spToday().slice(0, 7) ? x.m[k] || 0 : 0), 0)), MB = spBudMonths(ms, dn, pl);
  const secs = BSEC.map(s => { const L = K.subs.filter(x => x.sec === s.k), f = g => L.reduce((a, x) => a + g(x), 0); return { ...s, L, bud: f(x => x.bud), dn: f(x => x.dn), pl: f(x => x.pl) }; }).filter(s => s.L.length);
  const bar = (b, d, p) => `<span class="sp-bk-bar" aria-hidden="true"><i style="width:${b ? Math.min(100, d / b * 100) : 0}%"></i><i class="sp-pl" style="width:${b ? Math.min(100 - Math.min(100, d / b * 100), p / b * 100) : 0}%"></i></span>`;
  const pct = (b, u) => b ? `${(u / b * 100).toFixed(1)}%` : '—';
  let lastBm = '';
  return `<section class="bd-hero sp-bk-hero" aria-labelledby="spBkT">${spBudGaugeBox(T.bud, T.dn, T.pl)}
    <div class="bd-hl"><span class="bd-lb" id="spBkT"><i>${ic('won')}</i>강원대학교 남은 예산<em class="sp-bk-ro">컨소시엄 기관 · 보기 전용</em></span><div class="bd-big num${left < 0 ? ' neg' : ''}">${n(left)}<span class="sp-bk-w">원</span></div>
     <p class="bd-of">총 편성 <b class="num">${n(T.bud)}</b>원</p>${spBudChips(T.dn, T.pl, T.bud)}
     <div class="bd-ha"><a class="btn" href="${SP_BUDK_URL}" target="_blank" rel="noopener">${ic('edit')}시트에서 고치기 ↗</a></div></div>
    <div class="bd-mo"><div class="bd-moh"><b>월별 지출</b><span class="bd-mop num"></span></div><div class="bd-mob" id="spBkMo">${MB.html}</div></div></section>
   <div class="sp-bk-secs">${secs.map(s => `<section class="card sp-bk-sec" style="--sc:${s.c}"><div class="sp-bk-sh"><i></i><h3>${s.g}</h3><span class="num">${pct(s.bud, s.dn + s.pl)} 사용</span></div><b class="num${s.bud - s.dn < 0 ? ' neg' : ''}">${n(s.bud - s.dn)}<small>원 남음</small></b>${bar(s.bud, s.dn, s.pl)}<p>편성 <span class="num">${n(s.bud)}</span>원 · 집행 <span class="num">${n(s.dn)}</span>원${s.pl ? ` · 예정 <span class="num">${n(s.pl)}</span>원` : ''}</p></section>`).join('')}</div>
   <section class="card sp-bk-tc" aria-labelledby="spBkTT"><div class="card-h"><h2 id="spBkTT">비목 · 세목별 집행</h2><span class="sp"></span><span class="sp-bk-at">시트 기준 ${spMD(K.at.slice(0, 10))} ${K.at.slice(11, 16)}</span></div>
    <div class="sp-bk-sx" tabindex="0" role="region" aria-label="강원대학교 비목 · 세목별 집행 표"><table class="sp-bk-tb"><thead><tr><th scope="col">비목</th><th scope="col">세목</th><th scope="col" class="r">편성</th><th scope="col" class="r">집행 완료</th><th scope="col" class="r">지출 예정</th><th scope="col" class="r">남은 예산</th><th scope="col">사용</th></tr></thead>
    ${secs.map(s => `<tbody><tr class="sp-bk-g" style="--sc:${s.c}"><th scope="rowgroup" colspan="2"><i></i>${s.g}</th><td class="r num">${n(s.bud)}</td><td class="r num">${n(s.dn)}</td><td class="r num">${n(s.pl)}</td><td class="r num">${n(s.bud - s.dn)}</td><td>${pct(s.bud, s.dn + s.pl)}</td></tr>${(lastBm = '', s.L.map(x => { const nb = x.bm !== lastBm; lastBm = x.bm; const over = x.bud && x.dn + x.pl > x.bud;
      return `<tr class="${over ? 'over' : ''}${nb ? ' nb' : ''}"><td class="sp-bk-bm">${nb ? esc(x.bm) : ''}</td><th scope="row">${esc(x.sub)}${over ? '<span class="sp-bk-ov">초과</span>' : ''}</th><td class="r num">${x.bud ? n(x.bud) : '—'}</td><td class="r num">${n(x.dn)}</td><td class="r num">${x.pl ? n(x.pl) : ''}</td><td class="r num${x.bud - x.dn < 0 ? ' neg' : ''}">${n(x.bud - x.dn)}</td><td><div class="sp-bk-u">${bar(x.bud, x.dn, x.pl)}<span class="num">${pct(x.bud, x.dn + x.pl)}</span></div></td></tr>`; }).join(''))}</tbody>`).join('')}
    <tfoot><tr><th scope="row" colspan="2">합계</th><td class="r num">${n(T.bud)}</td><td class="r num">${n(T.dn)}</td><td class="r num">${n(T.pl)}</td><td class="r num">${n(left)}</td><td>${pct(T.bud, T.dn + T.pl)}</td></tr></tfoot></table></div></section>`;
}
/* 두 기관 합계: 총액에서 남은 예산 */
function spBudSumView() {
  const H = spBudHs(), K = DB.sp.kbud?.tot;
  if (!K) return `<section class="card sp-bk-empty"><h2>두 기관 합계</h2><p>강원대학교 탭을 가져오면 두 기관을 합친 남은 예산이 보여요. 위 「업데이트하기」를 눌러 주세요.</p></section>`;
  const A = { bud: H.bud + K.bud, dn: H.dn + K.dn, pl: H.pl + K.pl }, left = A.bud - A.dn;
  const org = [['hs', '호서대학교', H, '#17966A'], ['kw', '강원대학교', K, '#2F6FB0']];
  const seg = (v, c, cls = '') => A.bud ? `<i class="${cls}" style="width:${Math.max(0, v) / A.bud * 100}%;--c:${c}"></i>` : '';
  return `<section class="bd-hero sp-bs-hero" aria-labelledby="spBsT">${spBudGaugeBox(A.bud, A.dn, A.pl)}
    <div class="bd-hl"><span class="bd-lb" id="spBsT"><i>${ic('won')}</i>두 기관 남은 예산</span><div class="bd-big num${left < 0 ? ' neg' : ''}">${n(left)}<span class="sp-bk-w">원</span></div>
     <p class="bd-of">총 편성 <b class="num">${n(A.bud)}</b>원 <span class="sp-bs-sp">(호서대 <span class="num">${spWon(H.bud)}</span> + 강원대 <span class="num">${spWon(K.bud)}</span>)</span></p>${spBudChips(A.dn, A.pl, A.bud)}</div>
    <div class="sp-bs-mix"><b>총액 나눔</b><div class="sp-bs-bar" role="img" aria-label="총 편성 ${n(A.bud)}원 중 호서대학교 집행 ${n(H.dn)}원, 강원대학교 집행 ${n(K.dn)}원, 지출 예정 ${n(A.pl)}원, 남은 예산 ${n(left - A.pl)}원">${seg(H.dn, '#17966A')}${seg(K.dn, '#2F6FB0')}${seg(A.pl, '#9AA3B5', 'sp-pl')}</div>
     <ul class="sp-bs-leg"><li><i style="--c:#17966A"></i>호서대학교 집행<b class="num">${spWon(H.dn)}원</b></li><li><i style="--c:#2F6FB0"></i>강원대학교 집행<b class="num">${spWon(K.dn)}원</b></li>${A.pl ? `<li><i class="sp-pl" style="--c:#9AA3B5"></i>지출 예정<b class="num">${spWon(A.pl)}원</b></li>` : ''}<li><i class="sp-lf"></i>남은 예산<b class="num">${spWon(left - A.pl)}원</b></li></ul></div></section>
   <div class="sp-bs-org">${org.map(([k, l, O, c]) => { const lf = O.bud - O.dn, r = O.bud ? lf / O.bud * 100 : 0;
     return `<section class="card sp-bs-o" style="--c:${c}"><div class="sp-bs-oh"><i></i><h3>${l}</h3><button type="button" class="btn sm ghost" data-bgo="${k}">자세히 보기</button></div>
      <div class="sp-bs-ob"><b class="num${lf < 0 ? ' neg' : ''}">${n(lf)}</b><span>원 남음 · <span class="num">${r.toFixed(1)}%</span></span></div>
      <span class="sp-bk-bar big" aria-hidden="true"><i style="width:${O.bud ? Math.min(100, O.dn / O.bud * 100) : 0}%"></i><i class="sp-pl" style="width:${O.bud ? Math.min(100 - Math.min(100, O.dn / O.bud * 100), O.pl / O.bud * 100) : 0}%"></i></span>
      <dl><div><dt>총 편성</dt><dd class="num">${n(O.bud)}원</dd></div><div><dt>집행 완료</dt><dd class="num">${n(O.dn)}원</dd></div><div><dt>지출 예정</dt><dd class="num">${n(O.pl)}원</dd></div></dl></section>`; }).join('')}</div>`;
}
/* 지출 시트 자동 연동(원본) → 예산 시트(호서대) 하나로 합침: 원본 줄 · 자동 불러오기를 끔
   (켜 두면 서버의 「지출 시트」가 예산 시트에서 온 지출을 덮어쓸 수 있음) */
xsBar = () => ''; xsBarPaint = () => { }; xsBarWire = () => { }; xsAuto = async () => { };
mtAuto = async () => { }; irAuto = async () => { };   /* 소외지역형 매칭 시트 · 강사 수업 기록 연동도 디지털새싹에서는 쓰지 않음(서버에 없는 요청이라 경고가 뜸) */
const SP_BUDV0 = VIEWS.budget;
VIEWS.budget = el => { SP_BUDV0(el); const B = $('.bd', el); if (!B) return;
  if (SP_BUDT !== 'hs') { B.classList.add('sp-bk'); B.innerHTML = SP_BUDT === 'kw' ? spBudKView() : spBudSumView(); }
  B.insertAdjacentHTML('afterbegin', spBudTabs() + spBudBar()); spBudTabsWire(el); $('#spBudUpd', el).onclick = e => spBudUpdate(e.currentTarget, el);
  $$('[data-bgo]', el).forEach(b => b.onclick = () => $(`.sp-bt-b[data-bt="${b.dataset.bgo}"]`, el)?.click());
  if (SP_BUDT === 'kw' && DB.sp.kbud) { const K = DB.sp.kbud, cur = spToday().slice(0, 7), ms = K.months, dn = ms.map(k => k <= cur ? K.subs.reduce((a, x) => a + (x.m[k] || 0), 0) : 0), pl = ms.map(k => k > cur ? K.subs.reduce((a, x) => a + (x.m[k] || 0), 0) : 0);
    spBudMonthsWire($('#spBkMo', el), ms, dn, pl, spBudMonths(ms, dn, pl).lit); }
  if (!DB.sp.budSync && !SP_BUD_SAMPLE && window.ICAN_SHEET_API && !spBudUpdate.tried) { spBudUpdate.tried = 1; $('#spBudUpd', el).click(); } };   /* 처음 열 때 한 번 자동으로 가져오기 */

/* ───────── 디지털새싹 사이트 신청 확인 (사용자 요청 12-20) ─────────
   Claude가 디지털새싹 사이트(newsac.kosac.re.kr)에 들어가 프로그램별 신청 목록을 읽고 → 구글 시트 「새 신청」 → 운영센터가 spAppsApply(목록)로 받음.
   지난번 목록과 견줘 새 신청 · 바뀐 신청(무엇이 어떻게) · 사라진(취소) 신청을 가려 운영현황 위 「사이트 신청」 칸과 새싹 매니저에 알림.
   처리: 새 신청 → 「수업 등록」(등록 창이 채워진 채) / 「넘기기」, 바뀐 신청 → 「수업에 반영」 / 「확인만」, 취소 → 「확인」. 자료 DB.sp.apps, DB.sp.appsSync */
const SP_SITE = 'https://newsac.kosac.re.kr/';
const SP_AF = [['sch', '학교'], ['prog', '프로그램'], ['topic', '주제'], ['n', '인원'], ['start', '시작'], ['end', '종료'], ['sched', '일정'], ['ses', '차시']];
let SP_APPO = false, SP_APPF = 'todo';   /* 사이트 신청 칸 펼침, 보기(처리할 것 / 모두) */
const spAppTodo = a => ['new', 'changed', 'canceled'].includes(a.state);
const spAppVal = (f, v) => f === 'prog' ? (SP.PK[v]?.n || v) : f === 'start' || f === 'end' ? spMD(v) : f === 'n' ? `${v}명` : f === 'ses' ? `${v}차시` : (v || '-');
function spAppsApply(list, opt = {}) {
  const A = DB.sp.apps = DB.sp.apps || [], at = opt.at || new Date().toISOString().slice(0, 16).replace('T', ' '), seen = new Set(); let nw = 0, ch = 0, cx = 0;
  (list || []).forEach(x => { const key = x.key || `${x.prog}|${x.sch}|${x.start}`; seen.add(key); const a = A.find(y => y.key === key);
    if (!a) { A.unshift({ ...x, key, id: 'ap' + Date.now().toString(36) + nw, state: 'new', at }); nw++; return; }
    const chg = SP_AF.filter(([f]) => x[f] != null && String(x[f]) !== String(a[f] ?? '')).map(([f]) => ({ f, from: a[f], to: x[f] }));
    if (a.state === 'canceled') { a.state = a.cid ? 'done' : 'new'; }
    if (chg.length) { Object.assign(a, x); if (a.state !== 'new') { a.chg = chg; a.state = 'changed'; a.at = at; ch++; } } });
  A.forEach(a => { if (!seen.has(a.key) && !['canceled', 'skip', 'closed'].includes(a.state) && !opt.partial) { a.state = 'canceled'; a.at = at; cx++; } });
  DB.sp.appsSync = { at, ok: true, by: opt.by || 'Claude' };
  if (!opt.quiet) { save(); if (typeof ntPaint === 'function') ntPaint(true);
    if (nw + ch + cx) toast(`디지털새싹 사이트: 새 신청 ${nw}건 · 바뀜 ${ch}건 · 취소 ${cx}건`); }
  return { nw, ch, cx };
}
window.spAppsApply = spAppsApply;
window.spAppsLoginNeeded = () => { DB.sp.appsSync = { ...(DB.sp.appsSync || {}), ok: false, need: 'login', at2: new Date().toISOString().slice(0, 16).replace('T', ' ') }; save(); if (typeof ntPaint === 'function') ntPaint(true); };
/* 미리보기 예시: 사이트에서 읽어 온 셈 치는 목록(새 신청 3 · 인원 바뀜 1 · 취소 1). 다른 함수가 다 준비된 뒤(파일 끝)에 부름 */
const spAppsSeed = () => { if (DB.sp.appsSeed) return; DB.sp.appsSeed = 1; const C = DB.sp.cls, T = spToday();
  const chg = C.find(c => c.prog === 'marco' && !c.st?.class), cxl = C.find(c => c !== chg && !c.st?.class && c.start > T && c.prog === 'aesop');
  DB.sp.apps = [chg, cxl].filter(Boolean).map((c, i) => ({ key: `site-${c.id}`, prog: c.prog, sch: c.sch, sido: c.sido || spGuessLoc(c)[0], sgg: c.sgg || spGuessLoc(c)[1], topic: c.topic || '', n: c.n, start: c.start, end: c.end, sched: c.sched, ses: c.ses, id: 'apx' + i, state: 'done', cid: c.id, at: '2026-12-15 09:10' }));
  spAppsApply([
    { key: 'site-n1', prog: 'atlas', sch: '아산배방초등학교', sido: '충남', sgg: '아산시', n: 24, start: '2027-01-11', end: '2027-01-15', sched: '1/11, 1/12, 1/13, 1/14, 1/15 09:00~11:50', ses: 12 },
    { key: 'site-n2', prog: 'newton', sch: '청주혜원학교', sido: '충북', sgg: '청주시', n: 9, start: '2027-01-18', end: '2027-01-21', sched: '1/18, 1/19, 1/20, 1/21 10:00~12:50', ses: 8 },
    { key: 'site-n3', prog: 'jys', topic: 'AIoT', sch: '화성반송초등학교', sido: '경기', sgg: '화성시', n: 20, start: '2027-01-25', end: '2027-01-28', sched: '1/25, 1/26, 1/27, 1/28 13:00~15:50', ses: 8 },
    ...(chg ? [{ key: `site-${chg.id}`, prog: chg.prog, sch: chg.sch, sido: chg.sido || spGuessLoc(chg)[0], sgg: chg.sgg || spGuessLoc(chg)[1], topic: chg.topic || '', n: (+chg.n || 0) + 3, start: chg.start, end: chg.end, sched: chg.sched, ses: chg.ses }] : [])
  ], { at: `${T} 08:30`, quiet: 1 });
};
/* 운영현황 위 「사이트 신청」 칸 */
function spAppsBar() {
  const A = DB.sp.apps || [], S = DB.sp.appsSync || {}, K = st => A.filter(a => a.state === st).length, todo = A.filter(spAppTodo);
  const L = (SP_APPF === 'todo' ? todo : A).slice().sort((a, b) => (spAppTodo(b) - spAppTodo(a)) || String(b.at).localeCompare(String(a.at)));
  const pill = a => ({ new: '<span class="pill bad">새 신청</span>', changed: '<span class="pill warn">바뀜</span>', canceled: '<span class="pill mute">취소됨</span>', done: '<span class="pill good">등록함</span>', skip: '<span class="pill mute">넘김</span>', closed: '<span class="pill mute">확인함</span>' })[a.state] || '';
  const act = a => a.state === 'new' ? `<button type="button" class="btn sm p" data-apr="${a.id}">${ic('plus')}수업 등록</button><button type="button" class="btn sm ghost" data-aps="${a.id}">넘기기</button>`
    : a.state === 'changed' ? `${a.cid ? `<button type="button" class="btn sm p" data-apa="${a.id}">수업에 반영</button>` : `<button type="button" class="btn sm p" data-apr="${a.id}">${ic('plus')}수업 등록</button>`}<button type="button" class="btn sm ghost" data-apk="${a.id}">확인만</button>`
    : a.state === 'canceled' ? `${a.cid ? `<button type="button" class="btn sm ghost" data-apo="${a.cid}">수업 보기</button>` : ''}<button type="button" class="btn sm ghost" data-apk="${a.id}">확인</button>`
    : a.cid ? `<button type="button" class="btn sm ghost" data-apo="${a.cid}">수업 보기</button>` : '';
  return `<section class="sp-apps ${todo.length ? 'has' : ''}" aria-label="디지털새싹 사이트 신청">
   <div class="sp-apph"><span class="sp-appi" aria-hidden="true">${ic("doc")}</span><div class="sp-appt"><b>디지털새싹 사이트 신청</b><small>${S.ok === false ? '<em class="sp-appw">사이트 로그인이 풀려 확인이 멈췄어요</em>' : S.at ? `마지막 확인 ${spMD(S.at.slice(0, 10))} ${S.at.slice(11, 16)} · ${esc(S.by || 'Claude')}` : '아직 확인한 적이 없어요'}</small></div>
    <span class="sp-appc">${[['new', '새 신청'], ['changed', '바뀜'], ['canceled', '취소']].map(([k, l]) => `<span class="${K(k) ? 'on ' + k : ''}">${l} <b class="num">${K(k)}</b></span>`).join('')}</span>
    <span class="sp"></span><a class="btn sm ghost" href="${SP_SITE}" target="_blank" rel="noopener">사이트 열기 ↗</a><button type="button" class="btn sm" id="spAppT" aria-expanded="${SP_APPO}">${SP_APPO ? '접기' : '신청 보기'}</button></div>
   ${SP_APPO ? `<div class="sp-appb"><div class="seg" role="group" aria-label="신청 보기"><button type="button" class="seg-b" data-apf="todo" aria-pressed="${SP_APPF === 'todo'}">처리할 것 <span class="num">${todo.length}</span></button><button type="button" class="seg-b" data-apf="all" aria-pressed="${SP_APPF === 'all'}">모두 <span class="num">${A.length}</span></button></div>
    ${L.length ? `<div class="tbl-wrap" tabindex="0" role="region" aria-label="사이트 신청 표"><table class="t sp-tb sp-apt"><thead><tr><th>상태</th><th>프로그램</th><th>학교</th><th>일정</th><th class="r">인원</th><th>바뀐 내용</th><th>처리</th></tr></thead><tbody>
     ${L.map(a => `<tr class="${spAppTodo(a) ? 'todo' : ''}" data-ap="${a.id}"><td>${pill(a)}<div class="sp-sub num">${esc(String(a.at || '').slice(5, 16).replace('-', '.'))}</div></td><td><span class="sp-ptag" style="--fc:${SP_PC[a.prog] || '#55586E'}">${esc(SP.PK[a.prog]?.n || a.prog)}</span>${a.topic ? ` <small class="sp-sub">${esc(a.topic)}</small>` : ''}</td>
       <td><b>${esc(a.sch)}</b><div class="sp-sub">${esc(a.sido || '')} ${esc(a.sgg || '')}</div></td><td class="num">${spMD(a.start)} ~ ${spMD(a.end)}<div class="sp-sub">${esc(a.sched || '')}</div></td><td class="r num"><b>${a.n}</b></td>
       <td>${a.state === 'changed' && a.chg?.length ? `<ul class="sp-chg">${a.chg.map(c => `<li><span>${SP_AF.find(x => x[0] === c.f)?.[1] || c.f}</span><s>${esc(spAppVal(c.f, c.from))}</s><b>${esc(spAppVal(c.f, c.to))}</b></li>`).join('')}</ul>` : a.state === 'canceled' ? '<span class="sp-sub">사이트 목록에서 사라졌어요</span>' : '<span class="sp-sub">-</span>'}</td>
       <td><div class="sp-apa">${act(a)}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="sp-kd">처리할 신청이 없어요</p>'}
    <p class="sp-demo">Claude가 정해 둔 시간마다 사이트에 들어가 프로그램별 신청 목록을 확인해 여기에 올려요(서버 연결 뒤). 지금은 미리보기 예시예요.</p></div>` : ''}</section>`;
}
function spAppsBind(el) {
  const box = $('.sp-apps', el); if (!box) return; const A = DB.sp.apps || [], find = id => A.find(a => a.id === id);
  const re = sel => { VIEWS.cls(el); if (sel) $(sel, el)?.focus(); };
  $('#spAppT', box).onclick = () => { SP_APPO = !SP_APPO; re('#spAppT'); };
  $$('[data-apf]', box).forEach(b => b.onclick = () => { SP_APPF = b.dataset.apf; re(`[data-apf="${SP_APPF}"]`); });
  $$('[data-apo]', box).forEach(b => b.onclick = () => spDrOpen(b.dataset.apo));
  const mark = (a, st, msg) => { const prev = { state: a.state, chg: a.chg, cid: a.cid }; a.state = st; save(); re('#spAppT'); toastUndo(msg, () => { Object.assign(a, prev); save(); refresh(); }); };
  $$('[data-apr]', box).forEach(b => b.onclick = () => { const a = find(b.dataset.apr);
    spClsDlg(null, { ...a, title: '수업 등록 · 사이트 신청에서', onSaved: c => { a.cid = c.id; a.state = 'done'; delete a.chg; } }); });
  $$('[data-aps]', box).forEach(b => b.onclick = () => spArm(b, '한 번 더 누르면 넘겨요', () => mark(find(b.dataset.aps), 'skip', `${find(b.dataset.aps).sch} 신청을 넘겼어요`)));
  $$('[data-apk]', box).forEach(b => b.onclick = () => { const a = find(b.dataset.apk); mark(a, a.cid ? 'done' : 'closed', `${a.sch} 신청을 확인했어요`); });
  $$('[data-apa]', box).forEach(b => b.onclick = () => { const a = find(b.dataset.apa), c = spFind(a.cid); if (!c) { toast('연결된 수업이 없어요'); return; }
    spArm(b, `${a.chg.map(x => SP_AF.find(y => y[0] === x.f)?.[1]).join(' · ')} 바꿔요 · 한 번 더`, () => { b.disabled = true; b.textContent = '반영하는 중…';
      setTimeout(() => { const prev = JSON.parse(JSON.stringify(c)), pa = { state: a.state, chg: a.chg }; a.chg.forEach(x => { c[x.f] = x.to; if (x.f === 'n' && c.tn === prev.n) c.tn = x.to; }); a.state = 'done'; delete a.chg; save(); re();
        toastUndo(`${c.sch} 수업에 사이트 변경을 반영했어요`, () => { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, prev); Object.assign(a, pa); save(); refresh(); }); }, 300); }); });
}

VIEWS.cls = (el) => {
  const ALL = spSrc(), mons = [...new Set(ALL.map(spMonth))].sort();   /* 기관 보기(호서대학교 / 강원대학교 데이터) */
  if (SP_O.mon !== '전체' && !mons.includes(SP_O.mon)) SP_O.mon = '전체';
  if (SP_O.prog !== '전체' && !SP.PK[SP_O.prog]) SP_O.prog = '전체';
  const q = SP_O.q.trim();
  /* 거르기 하나하나. 칩 · 탭 · 고르기의 숫자는 「자기 것만 빼고」 나머지를 모두 적용해 셈 */
  const F = {
    reg: c => SP_O.reg === '전체' || (SP_O.reg.startsWith('R:') ? c.reg === SP_O.reg.slice(2) : c.area === SP_O.reg.slice(2)),
    tab: c => (SP_TABS.find(t => t[0] === SP_O.tab) || SP_TABS[0])[2](c),
    lv: c => SP_O.lv === '전체' || spLv(c) === SP_O.lv,
    prog: c => SP_O.prog === '전체' || c.prog === SP_O.prog,
    mon: c => SP_O.mon === '전체' || spMonth(c) === SP_O.mon,
    q: c => !q || [c.sch, spProg(c).n, c.topic, c.area, c.main?.n, c.asst?.n].join(' ').includes(q),
    sq: c => !SP_O.sq.trim() || c.sch.replace(/\s/g, '').includes(SP_O.sq.replace(/\s/g, ''))
  };
  const but = skip => ALL.filter(c => Object.entries(F).every(([k, f]) => k === skip || f(c)));
  const L = but('');
  const RB = but('reg'), cnt = (A, f) => A.filter(f).length;
  const regSel = SP_O.reg.startsWith('R:') ? SP_O.reg.slice(2) : SP_O.reg.startsWith('A:') ? (ALL.find(c => c.area === SP_O.reg.slice(2)) || {}).reg : '';
  const areas = regSel ? [...new Set(ALL.filter(c => c.reg === regSel).map(c => c.area))].map(a => [a, cnt(RB, c => c.area === a)]).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], 'ko')) : [];
  const chip = (v, label, k, dot) => `<button type="button" class="chip" data-rg="${esc(v)}" aria-pressed="${SP_O.reg === v}">${dot ? `<i class="rg-dot" style="background:${dot}"></i>` : ''}${esc(label)}<span class="n">${k}</span></button>`;
  const regLb = SP_O.reg === '전체' ? '' : SP_O.reg.slice(2);
  const yLb = k => `${k.slice(0, 4)}년 ${+k.slice(5, 7)}월`;
  const TB = but('tab'), PB = but('prog'), MB = but('mon'), LB = but('lv');
  const any = SP_O.reg !== '전체' || SP_O.tab !== 'all' || SP_O.lv !== '전체' || SP_O.prog !== '전체' || SP_O.mon !== '전체' || q || SP_O.sq.trim();
  const topHtml = `
   <div class="filters" role="group" aria-label="지역 필터"><span class="lb">지역</span><div class="chips">${chip('전체', '전체', RB.length)}${spRegs(ALL).map(r => chip('R:' + r, r, cnt(RB, c => c.reg === r), SP_RC[r])).join('')}</div></div>
   ${areas.length ? `<div class="filters sp-areas" role="group" aria-label="${esc(regSel)} 시 · 군"><span class="lb">시 · 군</span><div class="chips">${areas.map(([a, k]) => chip('A:' + a, a, k)).join('')}</div></div>` : ''}
   <div class="sp-trow"><div class="seg sp-tabs" role="tablist" aria-label="운영현황 구분">${SP_TABS.map(([k, l, f]) => `<button type="button" role="tab" class="seg-b" data-tab="${k}" aria-selected="${SP_O.tab === k}">${l}<span class="num">${cnt(TB, f)}</span></button>`).join('')}</div>
    <span class="sp"></span><span class="pill data num" id="spCnt">수업 ${L.length} · 학교 ${new Set(L.map(c => c.sch)).size} · ${n(L.reduce((a, c) => a + (+c.n || 0), 0))}명</span>
    <button class="btn xl" type="button" id="spXl" ${L.length ? '' : 'disabled'}>${ic('dl')}엑셀 다운로드</button>${SP_ORG === 'kw' ? '' : `<button class="btn p sp-newb" type="button" id="spNew">${ic('plus')}수업 등록</button>`}</div>
   <div class="bar sp-bar2">
    <label class="search"><span class="sr">검색</span>${ic('search')}<input id="spQ" type="search" placeholder="학교 · 프로그램 · 강사 검색…" value="${esc(SP_O.q)}" autocomplete="off"></label>
    <label><span class="sr">학교급</span><select class="sel" id="spSelL">${[['전체', '학교급 전체'], ['초', '초등학교'], ['중', '중학교'], ['고', '고등학교']].map(([k, l]) => `<option value="${k}" ${SP_O.lv === k ? 'selected' : ''}>${l}${k === '전체' ? '' : ` (${cnt(LB, c => spLv(c) === k)})`}</option>`).join('')}</select></label>
    <label><span class="sr">프로그램</span><select class="sel" id="spSelP">${[['전체', '프로그램 전체'], ...SP.P.map(p => [p.k, p.n])].map(([k, l]) => `<option value="${k}" ${SP_O.prog === k ? 'selected' : ''}>${l}${k === '전체' ? '' : ` (${cnt(PB, c => c.prog === k)})`}</option>`).join('')}</select></label>
    <label><span class="sr">월</span><select class="sel" id="spSelM">${[['전체', '월 전체'], ...mons.map(m => [m, yLb(m)])].map(([k, l]) => `<option value="${k}" ${SP_O.mon === k ? 'selected' : ''}>${l}${k === '전체' ? '' : ` (${cnt(MB, c => spMonth(c) === k)})`}</option>`).join('')}</select></label>
    ${any ? '<button type="button" class="btn sm ghost" id="spSelX">모두 보기</button>' : ''}
    </div>`;
  /* 왼쪽 = 수업 목록(프로그램 · 학교명 · 일자, 머리에서 각각 거르기), 오른쪽 = 고른 수업 자세히(사용자 12-22) */
  const R = [...L].sort((a, b) => (a.start || '').localeCompare(b.start || '') || a.sch.localeCompare(b.sch, 'ko'));
  if (!R.some(c => c.id === SP_O.open)) SP_O.open = R[0]?.id || '';
  const md = d => d ? `${+d.slice(5, 7)}.${+d.slice(8, 10)}` : '-', dd = c => c.start === c.end ? md(c.start) : `${md(c.start)}–${md(c.end)}`;   /* 목록용 짧은 날짜 12.28–12.30 */
  const colHead = `<div class="spl-h" role="group" aria-label="목록 거르기">
     <label class="spl-f"><span class="sr">프로그램</span><select id="spCP"><option value="전체">프로그램</option>${SP.P.map(p => `<option value="${p.k}" ${SP_O.prog === p.k ? 'selected' : ''}>${esc(p.n)} (${cnt(PB, c => c.prog === p.k)})</option>`).join('')}</select></label>
     <label class="spl-f"><span class="sr">학교명</span><input id="spCS" type="search" placeholder="학교명" value="${esc(SP_O.sq)}" autocomplete="off"></label>
     <label class="spl-f"><span class="sr">일자</span><select id="spCM"><option value="전체">일자</option>${mons.map(m => `<option value="${m}" ${SP_O.mon === m ? 'selected' : ''}>${+m.slice(5, 7)}월 (${cnt(MB, c => spMonth(c) === m)})</option>`).join('')}</select></label></div>`;
  el.innerHTML = `<div class="sp-ops ${SP_ORG === 'kw' ? 'kw' : ''}">${spOrgBar()}${SP_ORG === 'kw' ? '' : spFormBar() + spAppsBar()}${topHtml}
   <div class="spx spx2">
    <nav class="sn-l spl" aria-label="수업 ${R.length}건">${colHead}
     ${R.length ? `<ul class="spl-l">${R.map(c => `<li><button type="button" class="spl-i" data-id="${c.id}" aria-current="${c.id === SP_O.open}" style="--pc:${SP_PC[c.prog] || '#2E9E62'}">
       <span class="spl-p">${esc(spProg(c).n)}</span><span class="spl-s" title="${esc(c.sch)}">${esc(c.sch)}${c.no ? `<small>${c.no}분반</small>` : ''}</span><span class="spl-d num">${dd(c)}</span></button></li>`).join('')}</ul>`
       : `<p class="spl-none">조건에 맞는 수업이 없어요${any ? ' · 「모두 보기」로 거르기를 풀 수 있어요' : ''}</p>`}
     <p class="spl-n"><b class="num">${R.length}</b>건 · 일자 순</p></nav>
    <section class="sn-p spl-p2" id="spDBox" aria-live="polite"></section></div>
   <p class="sp-demo">왼쪽에서 수업을 누르면 오른쪽에 진행 단계 · 교구 · 비용 · 강사 서류가 바로 보여요.</p></div>`;
  const detail = (ani) => { const B = $('#spDBox', el); if (!B) return; const c = R.find(x => x.id === SP_O.open);
    B.innerHTML = c ? spDetail(c) : '<p class="spl-none">왼쪽에서 수업을 골라 주세요</p>';
    if (c) { spDetailBind(B, c); if (ani && !UI.calm) B.firstElementChild.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
      if (SP_O.focus) { SP_O.focus = false; $(`.spl-i[data-id="${c.id}"]`, el)?.scrollIntoView({ block: 'nearest' }); if (matchMedia('(max-width:1180px)').matches) B.scrollIntoView({ behavior: UI.calm ? 'auto' : 'smooth', block: 'start' }); $('#spDH', B)?.focus({ preventScroll: !matchMedia('(max-width:1180px)').matches }); } } };
  detail(false);
  $$('.spl-i', el).forEach(b => b.onclick = () => { if (SP_O.open === b.dataset.id) return; SP_O.open = b.dataset.id; $$('.spl-i', el).forEach(x => x.setAttribute('aria-current', String(x === b)));
    if (matchMedia('(max-width:1180px)').matches) SP_O.focus = true; detail(true); });
  const cp = $('#spCP', el); if (cp) cp.onchange = e => { SP_O.prog = e.target.value; re('#spCP'); };
  const cm = $('#spCM', el); if (cm) cm.onchange = e => { SP_O.mon = e.target.value; re('#spCM'); };
  const cs = $('#spCS', el); if (cs) cs.oninput = () => { clearTimeout(cs._t); cs._t = setTimeout(() => { SP_O.sq = cs.value; re(); const n2 = $('#spCS', el); n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); }, 220); };
  const re = id => { VIEWS.cls(el); if (id) $(id, el)?.focus(); };
  $$('[data-rg]', el).forEach(b => b.onclick = () => { const v = b.dataset.rg; SP_O.reg = SP_O.reg === v && v !== '전체' ? (v.startsWith('A:') ? 'R:' + regSel : '전체') : v; re(`[data-rg="${CSS.escape(SP_O.reg)}"]`); });
  $$('[data-tab]', el).forEach(b => b.onclick = () => { SP_O.tab = b.dataset.tab; re(`[data-tab="${SP_O.tab}"]`); });
  $('#spSelL', el).onchange = e => { SP_O.lv = e.target.value; re('#spSelL'); };
  $('#spSelP', el).onchange = e => { SP_O.prog = e.target.value; re('#spSelP'); };
  $('#spSelM', el).onchange = e => { SP_O.mon = e.target.value; re('#spSelM'); };
  const qi = $('#spQ', el); qi.oninput = () => { clearTimeout(qi._t); qi._t = setTimeout(() => { SP_O.q = qi.value; re(); const n2 = $('#spQ', el); n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); }, 220); };
  const sx = $('#spSelX', el); if (sx) sx.onclick = () => { Object.assign(SP_O, { reg: '전체', tab: 'all', lv: '전체', prog: '전체', mon: '전체', q: '', sq: '' }); re('#spQ'); };
  const nb = $('#spNew', el); if (nb) nb.onclick = spNewCls;
  spAppsBind(el); spOrgBind(el);
  $('#spXl', el).onclick = e => spXlsx(L, [regLb, SP_O.tab === 'all' ? '' : SP_TABS.find(t => t[0] === SP_O.tab)[1], SP_O.lv === '전체' ? '' : { 초: '초등학교', 중: '중학교', 고: '고등학교' }[SP_O.lv], SP_O.prog === '전체' ? '' : SP.PK[SP_O.prog].n, SP_O.mon === '전체' ? '' : yLb(SP_O.mon), q ? `검색 ${q}` : ''].filter(Boolean), e.currentTarget);
};
function spPanePaint(P, by, key, C, ani) {
  C = [...C].sort((a, b) => a.start.localeCompare(b.start));
  const sch = by === 'sch', p0 = sch ? null : SP.PK[key], c0 = C[0];
  const rc = sch ? (SP_RC[c0.reg] || '#2E9E62') : (SP_PC[key] || '#2E9E62');
  const N = C.reduce((a, c) => a + (+c.n || 0), 0), asg = C.filter(c => c.main?.n).length;
  const progs = new Set(C.map(c => c.prog)).size, schools = new Set(C.map(c => c.sch)).size;
  P.innerHTML = `<div class="sch-p sn-sch" style="--rc:${rc}"><header class="sch-h"><div class="sch-ht"><span class="sch-rg">${sch ? `${esc(c0.reg)} · ${esc(c0.area)}` : esc(p0.tgt)}</span>${sch ? '' : `<span class="sp-pfull">${esc(p0.full)}</span>`}</div>
    <h2>${esc(sch ? key : p0.n)}</h2>
    <div class="sch-kpi">${sch ? `<span><b class="num">${progs}</b>프로그램</span>` : `<span><b class="num">${schools}</b>학교</span><span><b class="num">${p0.ses}</b>차시</span>`}<span><b class="num">${C.length}</b>수업</span><span><b class="num">${n(N)}</b>명</span><span class="ok"><b class="num">${asg}</b>배정</span><span class="${C.length - asg ? 'bad' : ''}"><b class="num">${C.length - asg}</b>미배정</span>${sch ? '' : `<span>목표 <b class="num">${n(p0.goal)}</b>명</span>`}</div>
    ${sch && c0.teacher ? `<div class="sch-ct"><b>학교 담당</b>${esc(c0.teacher)}</div>` : ''}</header>
   <div class="sch-b"><p class="sch-tip">카드를 누르면 아래에 진행 단계 · 교구 · 비용이 펼쳐져요</p><div class="spc-grid">${C.map(c => spCard(c, sch)).join('')}</div></div></div>`;
  $$('.spc', P).forEach((b, i) => { b.onclick = () => spDrOpen(b.dataset.id, b); if (ani && !UI.calm) b.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(i, 12) * 30, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }); });
}
function spCard(c, sch) {
  const p = spProg(c), x = SP.next(c), ds = spDates(c), tm = spTime(c), done = SP.doneN(c), S = SP.steps(c).length;
  const st = !x ? (spFinal(c) ? ['done', '최종 완료'] : ['has', '서류 확인']) : ['has', x[1] + ' 차례'];
  return `<button type="button" class="spc sp-card" data-id="${c.id}" style="--fc:${SP_PC[c.prog] || '#8A99A3'}">
   <span class="spc-face"><span class="spc-blob" aria-hidden="true"></span><span class="spc-top"><span class="spc-f">${sch ? esc(p.tgt) : `${esc(c.area)}`}</span><span class="spc-st ${st[0]}">${esc(st[1])}</span></span>
    <b class="spc-pg">${esc(sch ? p.n : c.sch)}${sch && c.topic ? ` <small>${esc(c.topic)}</small>` : ''}</b>
    <span class="sp-dts">${ds.slice(0, 5).map(d => `<i>${esc(d)}</i>`).join('')}${ds.length > 5 ? `<i>외 ${ds.length - 5}일</i>` : ''}${!ds.length ? '<i>일정 협의</i>' : ''}</span></span>
   <span class="spc-body"><span class="spc-tm num">${esc(tm || '시간 협의')}</span>
    <span class="spc-pd num">${spMD(c.start)} – ${spMD(c.end)}${c.meal ? ' <span class="pill warn">도시락</span>' : ''}</span>
    <span class="spc-k"><span><b class="num">${c.n}</b>명${+c.tn !== +c.n ? `<small> (대상 ${c.tn})</small>` : ''}</span><span><b class="num">${c.ses}</b>차시</span>${c.no ? `<span><b class="num">${c.no}</b>분반</span>` : ''}</span>
    <span class="spc-ins ${c.main?.n ? 'ok' : ''}"><em>강사</em>${c.main?.n ? `<b>${esc(c.main.n)}</b>${c.asst?.n ? `<b>${esc(c.asst.n)}</b>` : ''}` : '<span class="un">미배정</span>'}</span>
    <span class="sp-cprog" aria-label="${S}단계 중 ${done}단계 끝">${spBar(c)}<small class="num">${done}/${S}</small></span></span>
   <span class="spc-more">아래에 펼쳐 보기 · 단계 처리<i aria-hidden="true">›</i></span></button>`;
}

/* ───────── 수업 등록 · 고치기 (운영현황 「+ 수업 등록」, 수업 자세히 「수업 고치기」, 사용자 요청 12-17) ─────────
   학교명: 직접 입력, 비슷한 학교가 있으면 아래에 목록(누르면 지역도 채움)
   지역: 시 · 도(전국 17개) → 시 · 군 · 구. 권역은 자동(충남 / 충북 · 세종 · 대전 / 경기 / 서울 · 인천, 그 밖은 「그 밖의 지역」)
   수업 날짜: 기간 안 평일 단추(수업 없는 날은 눌러서 뺌). 고칠 때 날짜 · 시간을 안 건드리면 원래 교육 일정 글을 그대로 둠 */
/* 시 · 군 · 구 목록: 강사 지원센터(ican-teacher)와 같은 목록, 2026년 하반기 기준(인천 제물포구 · 영종구 · 검단구) */
const KR_SGG = {
 '서울':'종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구',
 '부산':'중구 서구 동구 영도구 부산진구 동래구 남구 북구 해운대구 사하구 금정구 강서구 연제구 수영구 사상구 기장군',
 '대구':'중구 동구 서구 남구 북구 수성구 달서구 달성군 군위군',
 '인천':'제물포구 영종구 미추홀구 연수구 남동구 부평구 계양구 서구 검단구 강화군 옹진군',
 '광주':'동구 서구 남구 북구 광산구','대전':'동구 중구 서구 유성구 대덕구','울산':'중구 남구 동구 북구 울주군','세종':'세종시',
 '경기':'수원시 성남시 의정부시 안양시 부천시 광명시 평택시 동두천시 안산시 고양시 과천시 구리시 남양주시 오산시 시흥시 군포시 의왕시 하남시 용인시 파주시 이천시 안성시 김포시 화성시 광주시 양주시 포천시 여주시 연천군 가평군 양평군',
 '강원':'춘천시 원주시 강릉시 동해시 태백시 속초시 삼척시 홍천군 횡성군 영월군 평창군 정선군 철원군 화천군 양구군 인제군 고성군 양양군',
 '충북':'청주시 충주시 제천시 보은군 옥천군 영동군 증평군 진천군 괴산군 음성군 단양군',
 '충남':'천안시 공주시 보령시 아산시 서산시 논산시 계룡시 당진시 금산군 부여군 서천군 청양군 홍성군 예산군 태안군',
 '전북':'전주시 군산시 익산시 정읍시 남원시 김제시 완주군 진안군 무주군 장수군 임실군 순창군 고창군 부안군',
 '전남':'목포시 여수시 순천시 나주시 광양시 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군',
 '경북':'포항시 경주시 김천시 안동시 구미시 영주시 영천시 상주시 문경시 경산시 의성군 청송군 영양군 영덕군 청도군 고령군 성주군 칠곡군 예천군 봉화군 울진군 울릉군',
 '경남':'창원시 진주시 통영시 사천시 김해시 밀양시 거제시 양산시 의령군 함안군 창녕군 고성군 남해군 하동군 산청군 함양군 거창군 합천군',
 '제주':'제주시 서귀포시'};
const SP_SIDO = Object.keys(KR_SGG);
const SP_OTHER = '그 밖의 지역';
SP_RC[SP_OTHER] = '#6A5D8C';
const spRegs = (L = DB.sp.cls) => L === DB.sp.kcls ? [...new Set(Object.values(SP_KWSHEETS))].filter(r => L.some(c => c.reg === r)) : [...SP.REG, ...(L.some(c => !SP.REG.includes(c.reg)) ? [SP_OTHER] : [])];
const spAreaShort = s => /^.{2,}[시군]$/.test(s) ? s.slice(0, -1) : s;   /* 천안시 → 천안, 중구는 그대로 */
const SP_METRO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종'];
function spRegOf(sido, sgg) {   /* → { reg, area } */
  const area = SP_METRO.includes(sido) ? sido : spAreaShort(sgg);
  const reg = sido === '충남' ? '충남' : ['충북', '세종', '대전'].includes(sido) ? '충북·세종·대전' : sido === '경기' ? '경기' : ['서울', '인천'].includes(sido) ? '서울·인천' : SP_OTHER;
  return { reg, area };
}
function spGuessLoc(c) {   /* 예전 수업(시 · 도 칸 없음) → 시 · 도 · 시군구 짐작 */
  if (c.sido) return [c.sido, c.sgg || ''];
  if (SP_METRO.includes(c.area)) return [c.area, ''];
  const pv = { '충남': ['충남'], '충북·세종·대전': ['충북'], '경기': ['경기'], '서울·인천': ['서울'] }[c.reg] || SP_SIDO;
  for (const sd of pv) { const g = KR_SGG[sd].split(' ').find(x => spAreaShort(x) === c.area); if (g) return [sd, g]; }
  return ['', ''];
}
const spNorm = s => String(s || '').replace(/\s/g, '').replace(/등학교$|학교$/, '');
function spClsDlg(c0, pre) {   /* pre = 새로 등록할 때 미리 채울 값(디지털새싹 사이트 신청 등), pre.onSaved(수업) */
  const edit = !!c0, S = c0 || pre || null, today = spToday(), P0 = S && SP.PK[S.prog] ? SP.PK[S.prog] : SP.P[0];
  const known = {}; DB.sp.cls.forEach(c => { if (!known[c.sch]) known[c.sch] = c; });
  const [sd0, sg0] = S ? spGuessLoc(S) : ['', ''];
  const S0 = S?.sched ? spSessions(S) : [], ses0 = S0.map(o => o.date);
  const T = {}; S0.forEach(o => { const m = String(o.t || '').match(/(\d{1,2}:\d{2})\D+(\d{1,2}:\d{2})/); if (m) T[o.date] = [m[1].padStart(5, '0'), m[2].padStart(5, '0')]; });   /* 날짜별 시간 */
  const sel = new Set(ses0);   /* 고른 수업 날짜 */
  const tc = {}; Object.values(T).forEach(x => { const k = x.join('~'); tc[k] = (tc[k] || 0) + 1; });   /* 가장 많은 시간 = 「모든 날 같은 시간」 */
  const tm = Object.entries(tc).sort((a, b) => b[1] - a[1])[0], time0 = tm ? [, ...tm[0].split('~')] : [];
  const f = (id, lb, ctl, req, wide) => `<label class="sp-nf ${wide ? 'w' : ''}" for="${id}"><span>${lb}${req ? ' <em>필수</em>' : ''}</span>${ctl}</label>`;
  const v = (x, d = '') => esc(x == null ? d : x);
  const typeSel = (id, lb, cur) => `<select class="sel" id="${id}" aria-label="${lb}">${['현직교원', '외부강사'].map(t => `<option ${cur === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const body = `<div class="sp-new">
   <fieldset><legend>학교</legend><div class="sp-ng">
    <div class="sp-nf w sp-cb"><label for="nfSch"><span>학교명 <em>필수</em></span></label><input class="st-in" id="nfSch" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="nfSchL" autocomplete="off" placeholder="학교 이름을 입력해 주세요" value="${v(S?.sch)}"><ul class="sp-cbl" id="nfSchL" role="listbox" aria-label="비슷한 학교" hidden></ul></div>
    ${f('nfSido', '시 · 도', `<select class="sel" id="nfSido"><option value="">시 · 도 고르기</option>${SP_SIDO.map(s => `<option ${s === sd0 ? 'selected' : ''}>${s}</option>`).join('')}</select>`, 1)}
    ${f('nfSgg', '시 · 군 · 구', `<select class="sel" id="nfSgg" ${sd0 ? '' : 'disabled'}></select>`, 1)}
   </div><p class="sp-sub sp-nreg" id="nfReg" aria-live="polite"></p></fieldset>
   <fieldset><legend>프로그램</legend><div class="sp-ng">
    ${f('nfProg', '프로그램', `<select class="sel" id="nfProg">${SP.P.map(p => `<option value="${p.k}" ${p.k === P0.k ? 'selected' : ''}>${esc(p.n)} · ${esc(p.tgt)}</option>`).join('')}</select>`, 1)}
    ${f('nfTopic', '주제 · 편', `<select class="sel" id="nfTopic"></select>`)}
    ${f('nfSes', '차시', `<input class="st-in s num" id="nfSes" type="number" min="1" max="99" value="${v(S?.ses, P0.ses)}">`)}
    ${f('nfNo', '분반', `<input class="st-in s num" id="nfNo" type="number" min="1" max="999" placeholder="번호" value="${v(S?.no)}">`)}
   </div></fieldset>
   <fieldset><legend>일정</legend>
    <div class="sp-sched"><div class="sp-cal" id="nfCal"></div>
     <div class="sp-selp"><div class="sp-selh"><b>고른 날짜 <span class="num" id="nfCnt">0</span>일</b><span class="sp-sub" id="nfRange"></span><span class="sp"></span><button type="button" class="btn sm ghost" id="nfClr">모두 지우기</button></div>
      <div class="sp-allt"><span>모든 날 같은 시간</span><span class="sp-nt"><input class="st-in" id="nfT1" type="time" value="${time0[1] ? time0[1].padStart(5, '0') : '09:00'}" aria-label="모든 날 시작 시간"><b>~</b><input class="st-in" id="nfT2" type="time" value="${time0[2] ? time0[2].padStart(5, '0') : '12:10'}" aria-label="모든 날 끝 시간"></span><button type="button" class="btn sm" id="nfTAll">모든 날에 적용</button></div>
      <div id="nfTimes" class="sp-ntl" role="list" aria-label="날짜별 수업 시간"></div></div></div>
    <p class="sp-sub sp-calh">달력에서 날짜를 누르면 고르고, 다시 누르면 빠져요. Shift를 누른 채 누르면 그 사이 평일을 한 번에 골라요. 시간이 다른 날은 아래 목록에서 그 날만 바꾸면 돼요.${edit ? `<br>지금 교육 일정: ${esc(c0.sched || '-')}` : ''}</p></fieldset>
   <fieldset><legend>인원 · 강사</legend><div class="sp-ng">
    ${f('nfN', '교육 인원', `<input class="st-in s num" id="nfN" type="number" min="1" max="999" placeholder="명" value="${v(S?.n)}">`, 1)}
    ${f('nfTn', '대상 인원', `<input class="st-in s num" id="nfTn" type="number" min="0" max="999" placeholder="명" value="${v(S?.tn)}" ${edit ? 'data-set="1"' : ''}>`)}
    <span class="sp-nbr" aria-hidden="true"></span>
    ${f('nfM', '주강사', `<span class="sp-nt"><input class="st-in" id="nfM" autocomplete="off" placeholder="이름(나중에 넣어도 돼요)" value="${v(S?.main?.n)}">${typeSel('nfMt', '주강사 유형', S?.main?.t)}</span>`, 0, 1)}
    ${f('nfA', '보조강사', `<span class="sp-nt"><input class="st-in" id="nfA" autocomplete="off" placeholder="이름" value="${v(S?.asst?.n)}">${typeSel('nfAt', '보조강사 유형', S?.asst?.t)}</span>`, 0, 1)}
   </div></fieldset>
   <fieldset><legend>장소 · 준비</legend><div class="sp-ng">
    ${f('nfPl', '장소', `<input class="st-in" id="nfPl" autocomplete="off" placeholder="예: 3층 AI 융합실" value="${v(S?.place)}">`)}
    ${f('nfDev', '기기', `<select class="sel" id="nfDev">${['불필요', '태블릿', '노트북', '크롬북'].map(x => `<option ${S?.dev === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
    <label class="sp-nck"><input type="checkbox" id="nfVen" ${S?.kit?.vendor ? 'checked' : ''}><span>교구 업체 배송</span></label>
    <label class="sp-nck"><input type="checkbox" id="nfMeal" ${S?.meal ? 'checked' : ''}><span>도시락 · 햄버거 준비 학교</span></label>
   </div></fieldset>
   <p class="sp-nsum" id="nfSum" aria-live="polite"></p><p class="sp-nerr" id="nfErr" role="alert"></p></div>`;
  openDlg(edit ? '수업 고치기' : pre?.title || '수업 등록', body, `${edit ? `<button type="button" class="btn ghost sp-del" id="nfDel">${ic('trash')}수업 삭제</button><span class="sp"></span>` : ''}<button type="button" class="btn" id="dCancel">닫기</button><button type="button" class="btn p" id="dOk">${edit ? '저장' : ic('plus') + '수업 등록'}</button>`);
  const D = $('#dlg'); D.classList.add('wide', 'sp-dlg'); D.addEventListener('close', () => D.classList.remove('sp-dlg'), { once: true });
  const $f = id => $('#' + id, D); let dirty = false, schedTouched = !edit;
  const cust = new Set(Object.keys(T).filter(d => T[d].join('~') !== [time0[1], time0[2]].filter(Boolean).map(x => x.padStart(5, '0')).join('~')));   /* 시간을 따로 바꾼 날 */
  let cm = (S?.start || today).slice(0, 7), anchor = '';   /* 달력에 보이는 달, Shift 범위 시작 */
  const prog = () => SP.PK[$f('nfProg').value];
  const topics = keep => { const p = prog(), t = $f('nfTopic'), cur = keep ? S?.topic : ''; t.innerHTML = p.topics?.length ? p.topics.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('') : '<option value="">없음</option>'; t.disabled = !p.topics?.length; if (!keep) $f('nfSes').value = p.ses; };
  const sggs = keep => { const sd = $f('nfSido').value, g = $f('nfSgg'); g.disabled = !sd; g.innerHTML = sd ? `<option value="">고르기</option>${KR_SGG[sd].split(' ').map(x => `<option ${keep && x === sg0 ? 'selected' : ''}>${x}</option>`).join('')}` : '<option value="">시 · 도부터 골라 주세요</option>';
    if (sd && KR_SGG[sd].split(' ').length === 1) g.value = KR_SGG[sd]; reg(); };
  const reg = () => { const sd = $f('nfSido').value, sg = $f('nfSgg').value; $f('nfReg').textContent = sd && sg ? `권역: ${spRegOf(sd, sg).reg} · 지역 이름: ${spRegOf(sd, sg).area}` : ''; };
  const WD = '일월화수목금토', wd = d => WD[new Date(d + 'T00:00').getDay()];
  const tOf = d => cust.has(d) && T[d] ? T[d] : [$f('nfT1').value, $f('nfT2').value];
  const picked = () => [...sel].sort();
  /* 달력: 일 ~ 토, 앞뒤 달 이동, 고른 날 초록 · 오늘 테두리 */
  const cal = () => { const [y, m] = cm.split('-').map(Number), first = new Date(y, m - 1, 1), n0 = new Date(y, m, 0).getDate(), box = $f('nfCal');
    const cells = []; for (let i = 0; i < first.getDay(); i++) cells.push('<span></span>');
    for (let d = 1; d <= n0; d++) { const x = `${cm}-${String(d).padStart(2, '0')}`, w = (first.getDay() + d - 1) % 7;
      cells.push(`<button type="button" class="sp-cd ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''} ${x === today ? 'today' : ''}" data-cd="${x}" aria-pressed="${sel.has(x)}" aria-label="${m}월 ${d}일 ${WD[w]}요일">${d}</button>`); }
    const cntM = picked().filter(x => x.startsWith(cm)).length;
    box.innerHTML = `<div class="sp-calh2"><button type="button" class="btn sm ghost" data-cm="-1" aria-label="이전 달">${ic('l')}</button><b>${y}년 ${m}월</b>${cntM ? `<small class="num">${cntM}일 고름</small>` : ''}<button type="button" class="btn sm ghost" data-cm="1" aria-label="다음 달">${ic('r')}</button></div>
      <div class="sp-calg" role="group" aria-label="${y}년 ${m}월 날짜">${[...WD].map((x, i) => `<i class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${x}</i>`).join('')}${cells.join('')}</div>`;
    $$('[data-cm]', box).forEach(b => b.onclick = () => { const d = new Date(y, m - 1 + +b.dataset.cm, 1); cm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; cal(); $(`[data-cm="${b.dataset.cm}"]`, box)?.focus(); });
    $$('[data-cd]', box).forEach(b => b.onclick = e => { const x = b.dataset.cd;
      if (e.shiftKey && anchor && anchor !== x) { const [a, z] = [anchor, x].sort(); for (let d = new Date(a + 'T00:00'); ymd(d) <= z; d.setDate(d.getDate() + 1)) if (d.getDay() % 6 || ymd(d) === a || ymd(d) === z) sel.add(ymd(d)); }
      else sel.has(x) ? sel.delete(x) : sel.add(x);
      anchor = x; dirty = true; schedTouched = true; $f('nfCal').closest('fieldset').querySelector('.sp-sched').classList.remove('bad'); cal(); times(); sum(); $(`[data-cd="${x}"]`, box)?.focus(); }); };
  /* 고른 날짜 목록: 날마다 시작 ~ 끝, × 빼기. 바꾼 날은 「따로」 표시, 위 「모든 날에 적용」이면 모두 같은 시간으로 */
  const times = () => { const L = picked(), box = $f('nfTimes'), c = $f('nfCnt'); c.textContent = L.length;
    $f('nfRange').textContent = L.length ? `${spMD(L[0])} ~ ${spMD(L[L.length - 1])}` : '';
    box.innerHTML = L.length ? L.map(d => { const [a, b] = tOf(d); return `<div class="sp-ntr ${cust.has(d) ? 'cust' : ''}" role="listitem"><b>${spMD(d)} <small class="${'일토'.includes(wd(d)) ? 'we' : ''}">${wd(d)}</small></b><input class="st-in" type="time" data-ta="${d}" value="${a}" aria-label="${spMD(d)} 시작 시간"><span>~</span><input class="st-in" type="time" data-tb="${d}" value="${b}" aria-label="${spMD(d)} 끝 시간"><button type="button" class="btn sm ghost sp-ntx" data-tx="${d}" aria-label="${spMD(d)} 빼기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`; }).join('')
      : '<p class="sp-sub sp-nte">왼쪽 달력에서 수업 날짜를 골라 주세요</p>';
    $$('[data-ta],[data-tb]', box).forEach(i => i.oninput = () => { const d = i.dataset.ta || i.dataset.tb; T[d] = [...tOf(d)]; T[d][i.dataset.ta ? 0 : 1] = i.value; cust.add(d); i.closest('.sp-ntr').classList.add('cust'); dirty = true; schedTouched = true; });
    $$('[data-tx]', box).forEach(b => b.onclick = () => { sel.delete(b.dataset.tx); dirty = true; schedTouched = true; cal(); times(); sum(); }); };
  /* 교육 일정 글: 시간이 같은 날끼리 이어 쓰고 시간을 붙임 → 「12/19 10:00~12:00, 12/20 20:00~21:00」 (운영현황 · 달력이 날짜별 시간으로 읽음) */
  const sched = () => { const L = picked(); if (!L.length) return ''; const md = x => `${+x.slice(5, 7)}/${+x.slice(8)}`;
    const G = []; L.forEach(d => { const t = tOf(d).filter(Boolean).join('~'), g = G[G.length - 1]; if (g && g.t === t) g.d.push(d); else G.push({ t, d: [d] }); });
    return G.map(g => `${g.d.map(md).join(', ')}${g.t.includes('~') ? ' ' + g.t : ''}`).join(', '); };
  const sum = () => { const p = prog(), nn = +$f('nfN').value || 0, L = picked(), tmp = { prog: p.k, topic: $f('nfTopic').value, n: nn, start: L[0] || '', end: L[L.length - 1] || '', kit: edit && c0.kit?.items ? { items: c0.kit.items } : {} };
    const K = nn ? SP.kitsOf(tmp) : [];
    $f('nfSum').innerHTML = !L.length && !nn ? '' : `<b>${esc(p.n)}</b>${L.length ? ` · 수업 ${L.length}일(${spMD(L[0])} ~ ${spMD(L[L.length - 1])})` : ''}${nn ? ` · ${nn}명` : ''}${K.length ? `<br>교구${tmp.kit.items ? '(고친 수량)' : '(자동)'}: ${K.map(k => `${esc(k.n)} ${k.q}${k.back ? '' : '(소모)'}`).join(' · ')}` : nn && !p.kits.length ? '<br>교구 없는 프로그램이에요' : ''}${tmp.start && K.length ? ` · 배송 예정 ${spMD(SP.sendDue(tmp))}` : ''}`; };
  /* 학교명 자동 완성: 입력한 글자가 들어간 학교(띄어쓰기 · 「학교」 무시), 위아래 화살표 · Enter · Esc */
  const sch = $f('nfSch'), lb = $f('nfSchL'); let hi = -1, opts = [];
  const close = () => { lb.hidden = true; sch.setAttribute('aria-expanded', 'false'); sch.removeAttribute('aria-activedescendant'); hi = -1; };
  const pick = nm => { sch.value = nm; close(); const k = known[nm]; if (k) { const [sd, sg] = spGuessLoc(k); if (sd) { $f('nfSido').value = sd; sggs(false); if (sg) { $f('nfSgg').value = sg; reg(); } } } dirty = true; sch.focus(); };
  const paintL = () => { const q = spNorm(sch.value); opts = q ? Object.keys(known).filter(nm => spNorm(nm).includes(q) && nm !== sch.value.trim()).slice(0, 8) : [];
    if (!opts.length) return close();
    lb.innerHTML = opts.map((nm, i) => { const k = known[nm], j = nm.indexOf(sch.value.trim()); return `<li role="option" id="nfSchO${i}" aria-selected="${i === hi}" data-nm="${esc(nm)}"><span>${j >= 0 && sch.value.trim() ? `${esc(nm.slice(0, j))}<mark>${esc(nm.slice(j, j + sch.value.trim().length))}</mark>${esc(nm.slice(j + sch.value.trim().length))}` : esc(nm)}</span><small>${esc(k.reg === SP_OTHER ? (k.sido || '') : k.reg)} · ${esc(k.area)}</small></li>`; }).join('');
    lb.hidden = false; sch.setAttribute('aria-expanded', 'true');
    if (hi >= 0) sch.setAttribute('aria-activedescendant', 'nfSchO' + hi); else sch.removeAttribute('aria-activedescendant');
    $$('[data-nm]', lb).forEach(li => li.onmousedown = e => { e.preventDefault(); pick(li.dataset.nm); }); };
  sch.oninput = () => { hi = -1; paintL(); };
  sch.onkeydown = e => { if (lb.hidden && e.key !== 'ArrowDown') return;
    if (e.key === 'ArrowDown') { e.preventDefault(); if (lb.hidden) return paintL(); hi = Math.min(opts.length - 1, hi + 1); paintL(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(-1, hi - 1); paintL(); }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); e.stopPropagation(); pick(opts[hi]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  sch.onblur = () => setTimeout(close, 120);
  $f('nfSido').onchange = () => sggs(false); $f('nfSgg').onchange = reg;
  $f('nfProg').onchange = () => { topics(false); sum(); };
  ['nfT1', 'nfT2'].forEach(id => $f(id).addEventListener('input', () => { schedTouched = true; times(); }));
  $f('nfTAll').onclick = () => { cust.clear(); Object.keys(T).forEach(k => delete T[k]); schedTouched = dirty = true; times(); toast('모든 날을 같은 시간으로 맞췄어요'); };
  const clr = $f('nfClr'); clr.onclick = () => { if (!sel.size) return; spArm(clr, '한 번 더 누르면 모두 지워요', () => { sel.clear(); cust.clear(); schedTouched = dirty = true; cal(); times(); sum(); }); };
  $f('nfN').oninput = () => { if (!$f('nfTn').dataset.set) $f('nfTn').value = $f('nfN').value; sum(); };
  $f('nfTn').oninput = () => { $f('nfTn').dataset.set = 1; };
  $$('input,select', D).forEach(i => ['input', 'change'].forEach(ev => i.addEventListener(ev, () => { dirty = true; i.closest('.sp-nf')?.classList.remove('bad'); })));
  topics(!!S); sggs(!!S);
  cal(); times(); sum();
  const cancel = $('#dCancel'); cancel.onclick = () => dirty ? spArm(cancel, '입력한 것 버리고 닫기', closeDlg) : closeDlg();
  const del = $('#nfDel'); if (del) del.onclick = () => spArm(del, '한 번 더 누르면 삭제', () => { del.disabled = true; del.textContent = '삭제하는 중…';
    setTimeout(() => { const i = DB.sp.cls.indexOf(c0); DB.sp.cls.splice(i, 1); if (SP_O.open === c0.id) SP_O.open = ''; save(); closeDlg(); refresh();
      toastUndo(`${c0.sch} ${SP.PK[c0.prog].n} 수업을 삭제했어요`, () => { DB.sp.cls.splice(i, 0, c0); save(); spDrOpen(c0.id); }); }, 320); });
  const ok = $('#dOk'); ok.onclick = () => {
    const err = m => { $f('nfErr').textContent = m; };
    const nm = sch.value.trim(), sd = $f('nfSido').value, sg = $f('nfSgg').value, nn = +$f('nfN').value || 0, L = picked();
    const miss = [[!nm, 'nfSch', '학교명'], [!sd, 'nfSido', '시 · 도'], [!sg, 'nfSgg', '시 · 군 · 구'],  [!nn, 'nfN', '교육 인원']].filter(x => x[0]);
    $$('.sp-nf.bad', D).forEach(x => x.classList.remove('bad')); miss.forEach(([, id]) => $f(id).closest('.sp-nf').classList.add('bad'));
    if (miss.length) { err(`${miss.map(x => x[2]).join(' · ')}을(를) 넣어 주세요`); $f(miss[0][1]).focus(); return; }
    if (!L.length) { err('달력에서 수업 날짜를 하루 이상 골라 주세요'); $f('nfCal').closest('fieldset').querySelector('.sp-sched').classList.add('bad'); $('[data-cd]', D)?.focus(); return; }
    if (L.some(d => { const [a, b] = tOf(d); return a && b && b <= a; })) { err('끝 시간이 시작 시간보다 빠른 날이 있어요'); return; }
    const dup = DB.sp.cls.find(c => c !== c0 && c.sch === nm && c.prog === prog().k && c.start === L[0]);
    if (dup && !ok.dataset.dup) { ok.dataset.dup = 1; err('같은 학교 · 프로그램 · 시작일 수업이 이미 있어요. 그래도 저장하려면 한 번 더 눌러 주세요'); return; }
    if (edit && !dirty) { toast('바뀐 것이 없어요'); return closeDlg(); }
    err(''); ok.disabled = true; ok.textContent = edit ? '저장 중…' : '등록하는 중…';
    setTimeout(() => {
      const m = $f('nfM').value.trim(), a = $f('nfA').value.trim(), R = spRegOf(sd, sg);
      const x = { sch: nm, sido: sd, sgg: sg, reg: R.reg, area: R.area, no: +$f('nfNo').value || '', prog: prog().k, topic: $f('nfTopic').disabled ? '' : $f('nfTopic').value,
        ses: +$f('nfSes').value || prog().ses, n: nn, tn: $f('nfTn').value === '' ? nn : +$f('nfTn').value,
        main: { n: m, t: m ? $f('nfMt').value : '' }, asst: { n: a, t: a ? $f('nfAt').value : '' }, place: $f('nfPl').value.trim(), dev: $f('nfDev').value, meal: $f('nfMeal').checked };
      if (schedTouched) Object.assign(x, { start: L[0], end: L[L.length - 1], sched: sched() });
      if (edit) { const prev = JSON.parse(JSON.stringify(c0)); Object.assign(c0, x); c0.kit = { ...(c0.kit || {}), vendor: $f('nfVen').checked }; if (!c0.kit.vendor) delete c0.kit.vendor;
        save(); closeDlg(); spDrOpen(c0.id); toastUndo(`${nm} 수업을 고쳤어요`, () => { Object.keys(c0).forEach(k => delete c0[k]); Object.assign(c0, prev); save(); spDrOpen(c0.id); }); return; }
      const c = { id: 'n' + Date.now().toString(36), ...x, st: {}, kit: $f('nfVen').checked ? { vendor: true } : {}, memo: '' };
      DB.sp.cls.push(c); pre?.onSaved?.(c); save(); closeDlg(); spDrOpen(c.id);
      toastUndo(`${nm} ${prog().n} 수업을 등록했어요`, () => { DB.sp.cls = DB.sp.cls.filter(y => y !== c); if (SP_O.open === c.id) SP_O.open = ''; save(); refresh(); });
    }, 320);
  };
}
const spNewCls = () => spClsDlg();
/* ───────── 수업 자세히: 운영현황 카드 아래 넓은 칸 (사용자 「옆 창은 보기 힘들다, 밑에」 12-17) ─────────
   위: 진행 단계 가로 막대(지금 단계 「○○ 처리」, 끝난 단계 「되돌리기」 두 번 확인)
   아래 세 칸: 수업(기간 · 회차 · 인원 · 대상 · 장소 · 강사 · 도시락) / 교구(묶음 · 수량 · 배송 · 반납 예정) / 비용(강사료 · 간식비 · 합계)
   다른 화면(현황 요약 · 지도 · 달력)에서 수업을 누르면 운영현황으로 와서 그 수업을 펼침 */
function spDrOpen(id) {
  const c = spFind(id); if (!c) return; SP_ORG = c.org === SP_KW ? 'kw' : 'hs';
  Object.assign(SP_O, { by: 'sch', reg: '전체', tab: 'all', lv: '전체', mon: '전체', prog: '전체', q: '', sq: '' }); SP_O.sel = c.sch; SP_O.open = id; SP_O.focus = true;
  if (location.hash.slice(1) === 'cls') refresh(); else location.hash = 'cls';
}
/* ───────── 강사 서류(사전 · 사후) — 강사 지원센터에서 낸 서류가 수업에 자동으로 뜸 (사용자 요청 12-17) ─────────
   낼 서류(강사 지원센터 「서류」 탭 디지털새싹 SA1~7 · SB1~8과 같은 목록)
   강의 전: 현직교원 4종, 외부강사 7종(+ 강사 서약서 · 성범죄 조회 동의서 · 부존재 확인 서약서)
   강의 후: 8종(일회성 교구재 수령 확인서는 마르코 · 뉴턴 · 알파고만)
   자료 c.docs = { pre: { 강사 이름: { 서류: 낸 날 } }, post: {…} }. 주강사 · 보조강사 모두 다 내면 사전/사후 서류 단계가 자동으로 끝남 */
const SP_DOC = {
  pre: ['안전관리 운영 전 체크리스트', '안전관리 서약서', '강사 활동 확인서', '사회적 배려형 확인서'],
  preExt: ['강사 서약서', '성범죄 및 아동학대 전력 조회 동의서', '성범죄 및 아동학대 사실 부존재 확인 서약서'],
  post: ['강사 참여확인서', '간식 수령 확인서', '일회성 교구재 수령 확인서', '모니터링 체크리스트', '안전관리 서약서', '운영 후 체크리스트', '프로그램 결과보고서', '인건비 지급 신청서'],
  kitProg: ['marco', 'newton', 'alphago']
};
/* 서류마다 누가 내는지: 설정 > 강사 서류(DB.sp.docCfg). role 주 · 보, type 교원 · 외부강사, prog 비면 모든 프로그램 */
const SP_DOCCFG0 = () => [
  ...SP_DOC.pre.map(n => ({ w: 'pre', n, role: ['주', '보'], type: ['교원', '외부강사'], prog: [] })),
  ...SP_DOC.preExt.map(n => ({ w: 'pre', n, role: ['주', '보'], type: ['외부강사'], prog: [] })),
  ...SP_DOC.post.map(n => ({ w: 'post', n, role: ['주', '보'], type: ['교원', '외부강사'], prog: n === '일회성 교구재 수령 확인서' ? [...SP_DOC.kitProg] : [] }))];
if (!Array.isArray(DB.sp.docCfg)) DB.sp.docCfg = SP_DOCCFG0();
const spDocCfg = () => DB.sp.docCfg;
const spTType = t => t === '외부강사' ? '외부강사' : '교원';   /* 현직교원 · 빈 값 → 교원 */
const spDocNeed = (c, w, t, r = '주') => spDocCfg().filter(d => d.w === w && d.role.includes(r) && d.type.includes(spTType(t)) && (!d.prog.length || d.prog.includes(c.prog))).map(d => d.n);
function spDocState(c, w) {
  const P = [['주강사', c.main], ['보조강사', c.asst]].filter(([, v]) => v?.n).map(([r, v]) => { const got = c.docs?.[w]?.[v.n] || {}, need = spDocNeed(c, w, v.t, r[0]);
    return { r, name: v.n, t: v.t, rows: need.map(d => ({ d, at: got[d] || '' })) }; });
  const need = P.reduce((a, p) => a + p.rows.length, 0), got = P.reduce((a, p) => a + p.rows.filter(x => x.at).length, 0);
  return { P, need, got, all: !!need && got === need, last: P.flatMap(p => p.rows.map(x => x.at)).filter(Boolean).sort().pop() || '' };
}
/* 강사 지원센터 서류 제출 기록을 받아 반영: [{biz:'sprout', when:'강의 전'|'강의 후', sch, name, docs:[서류 이름], at:'yyyy-mm-dd'}]
   학교 · 강사 이름이 맞는 수업(같은 학교에 여럿이면 아직 그 서류를 덜 낸 수업 중 가장 빠른 것)에 표시, 다 냈으면 단계도 자동 완료. 바뀐 수업 수를 돌려줌 */
function spDocsApply(list, opt = {}) {   /* opt.quiet = 알림 없이(미리보기 예시 등) */
  let k = 0; const got = []; (list || []).filter(x => !x.biz || x.biz === 'sprout').forEach(x => {
    const w = /후|post/.test(x.when) ? 'post' : 'pre', nm = String(x.name || '').trim(), at = String(x.at || spToday()).slice(0, 10);
    const C = DB.sp.cls.filter(c => c.sch === x.sch && (c.main?.n === nm || c.asst?.n === nm)).sort((a, b) => (spDocState(a, w).all - spDocState(b, w).all) || a.start.localeCompare(b.start));
    const c = C[0]; if (!c) return;
    c.docs = c.docs || {}; c.docs[w] = c.docs[w] || {}; const g = c.docs[w][nm] = c.docs[w][nm] || {};
    const add = (x.docs || [x.doc]).filter(Boolean).filter(d => !g[d]); add.forEach(d => { g[d] = at; k++; });
    const s = spDocState(c, w), fin = s.all && !c.st?.[w]; if (fin) { c.st = c.st || {}; c.st[w] = s.last; spSetBy(c, w, '자동'); }
    if (add.length) got.push({ id: `${c.id}|${w}|${nm}|${Date.now().toString(36)}${got.length}`, cid: c.id, sch: c.sch, name: nm, w, docs: add, at, fin, left: s.need - s.got });
  });
  /* 새로 들어온 강사 서류 → 캔이 매니저 알림(DB.sp.docIn, 14일 지난 것은 정리) + 종 흔들기 · 알림 한 줄 */
  if (got.length && !opt.quiet) {
    DB.sp.docIn = [...got, ...(DB.sp.docIn || [])].filter(x => dday(x.at) >= -14).slice(0, 200);
    save(); if (typeof ntPaint === 'function') ntPaint(true);
    toast(got.length === 1 ? `${got[0].sch} ${got[0].name} 강사가 ${got[0].w === 'pre' ? '사전' : '사후'} 서류 ${got[0].docs.length}개를 냈어요` : `강사 서류가 ${got.length}건 들어왔어요 · 캔이 매니저에서 볼 수 있어요`);
  }
  return k;
}
/* 미리보기 예시: 이미 사전/사후 서류 단계가 끝난 수업은 모두 낸 것으로, 수업은 끝났는데 사후 서류가 안 끝난 수업은 일부만 */
(() => { if (DB.sp.docSeed) return; const L = [];
  DB.sp.cls.forEach(c => { const add = (w, n) => [['주', c.main], ['보', c.asst]].filter(([, v]) => v?.n).forEach(([r, v]) => L.push({ biz: 'sprout', when: w === 'pre' ? '강의 전' : '강의 후', sch: c.sch, name: v.n, docs: spDocNeed(c, w, v.t, r).slice(0, n), at: c.st?.[w] || c.st?.class || c.end }));
    if (c.st?.pre) add('pre', 99); else if (c.main?.n && c.start > spToday() && dday(c.start) <= 14) add('pre', 2);
    if (c.st?.post) add('post', 99); else if (c.st?.class) add('post', 4); });
  spDocsApply(L, { quiet: 1 }); DB.sp.docSeed = 1; })();
(() => { if (DB.sp.docInSeed) return; DB.sp.docInSeed = 1;
  /* 미리보기 예시: 오늘 새로 들어온 서류 두 건(캔이 매니저 알림 확인용) */
  const S = DB.sp.cls.filter(c => c.main?.n && !spDocState(c, 'pre').all).slice(0, 2), T = spToday();
  DB.sp.docIn = S.map((c, i) => { const need = spDocNeed(c, 'pre', c.main.t, '주').filter(d => !c.docs?.pre?.[c.main.n]?.[d]).slice(0, 2 + i);
    c.docs = c.docs || {}; c.docs.pre = c.docs.pre || {}; const g = c.docs.pre[c.main.n] = c.docs.pre[c.main.n] || {}; need.forEach(d => g[d] = T);
    return { id: `${c.id}|pre|${c.main.n}|seed${i}`, cid: c.id, sch: c.sch, name: c.main.n, w: 'pre', docs: need, at: T, fin: false, left: spDocState(c, 'pre').need - spDocState(c, 'pre').got }; }).filter(x => x.docs.length); })();
window.spDocsApply = spDocsApply;
/* 원본 「강사 서류」 예시 접수 자료(DB.docs)는 디지털새싹에서 쓰지 않음 → 캔이 매니저에 「새로 접수된 강사 서류」 말풍선이 겹쳐 나오지 않게 비움 */
if (Array.isArray(DB.docs) && DB.docs.length) DB.docs = [];   /* 서버 연결 뒤 강사 지원센터 서류 제출 기록을 받으면 이 함수로 넣음 */
function spDocBlock(c) {
  const box = (w, t) => { const s = spDocState(c, w);
    return `<div class="spd-dc"><div class="spd-dh"><b>${t}</b><span class="pill ${s.all ? 'good' : s.need ? (s.got ? 'warn' : 'mute') : 'mute'} num">${s.need ? `${s.got} / ${s.need}` : '강사 배정 전'}</span>${c.st?.[w] ? `<small>단계 완료 ${spMD(c.st[w])}</small>` : ''}</div>
     ${s.P.length ? s.P.map(p => { const g = p.rows.filter(x => x.at).length; if (!p.rows.length) return `<div class="spd-dp"><div class="spd-dpn"><b>${esc(p.name)}</b><small>${p.r} · ${esc(p.t || '-')}</small><span class="num ok">낼 서류 없음</span></div></div>`; return `<div class="spd-dp"><div class="spd-dpn"><b>${esc(p.name)}</b><small>${p.r} · ${esc(p.t || '-')}</small><span class="num ${g === p.rows.length ? 'ok' : ''}">${g === p.rows.length ? '모두 냄' : `${p.rows.length - g}개 안 냄`}</span></div>
       <ul class="spd-dl2">${p.rows.map(x => { const man = c.docM?.[`${w}|${p.name}|${x.d}`]; return `<li><button type="button" class="spd-dk ${x.at ? 'ok' : ''}" data-dk="${w}" data-dp="${esc(p.name)}" data-dd="${esc(x.d)}" aria-pressed="${!!x.at}" aria-label="${esc(p.name)} ${esc(x.d)} ${x.at ? `${spMD(x.at)} 냄${man ? '(직접 확인)' : ''} · 누르면 안 냄으로` : '안 냄 · 누르면 받음으로 표시'}">${x.at ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '<i aria-hidden="true"></i>'}<span>${esc(x.d)}</span><small class="num">${x.at ? `${man ? '<em>직접</em>' : ''}${spMD(x.at)}` : '안 냄'}</small></button></li>`; }).join('')}</ul></div>`; }).join('')
       : '<p class="spd-none">강사를 배정하면 낼 서류가 나와요</p>'}</div>`; };
  return `<section class="spd-docs" aria-label="강사 서류"><h3>강사 서류 <small>강사 지원센터에서 내면 자동으로 표시돼요 · 따로 받은 서류는 눌러서 체크 · 다 내면 단계도 자동 완료 · 낼 서류는 설정 > 강사 서류에서</small></h3><div class="spd-dg">${box('pre', '사전 서류 · 강의 전')}${box('post', '사후 서류 · 강의 후')}</div></section>`;
}
function spDetail(c) {
  const p = spProg(c), S = SP.steps(c), st = c.st || {}, x = SP.next(c), K = SP.kitsOf(c), f = SP.fee(c), ses = spSessions(c), out = Math.max(0, c.n - c.tn);
  const person = (r, v) => v?.n ? `<div class="spd-pp"><span class="spd-role">${r}</span><b>${esc(v.n)}</b><small>${esc(v.t || '')}</small></div>` : `<div class="spd-pp none"><span class="spd-role">${r}</span><b>${r === '주강사' ? '배정 필요' : '없음'}</b></div>`;
  return `<section class="spd" id="spD" style="--fc:${SP_PC[c.prog] || '#2E9E62'}" aria-labelledby="spDH">
   <header class="spd-h"><div><small>${esc(c.reg === SP_OTHER ? (c.sido || c.reg) : c.reg)} · ${esc(c.area)}${c.sgg && c.sgg !== c.area && !c.sgg.startsWith(c.area) ? ' ' + esc(c.sgg) : ''}${c.no ? ` · ${c.no}분반` : ''}</small><h2 id="spDH" tabindex="-1">${esc(c.sch)} <span>${esc(p.n)}${c.topic ? ' · ' + esc(c.topic) : ''}</span></h2><p>${esc(p.full)} · ${esc(p.tgt)}</p></div>
    <span class="spd-hb">${c.org === SP_KW ? `<a class="btn sm" href="${esc(SP_SHEET_URL)}" target="_blank" rel="noopener">시트에서 고치기 ↗</a>` : `<button type="button" class="btn sm" id="spDE">${ic('edit')}수업 고치기</button>`}<button type="button" class="btn sm" id="spDX">${ic('x')}닫기</button></span></header>
   <ol class="spd-steps">${S.map(([k, l], i) => { const on = !!st[k], kit = SP.KIT_STEP[k], ds = (k === 'pre' || k === 'post') ? spDocState(c, k) : null;   /* 순서 없이 아무 단계나 처리(맡은 사람이 먼저 끝내면 먼저 완료) */
     const sub = on ? spMD(st[k]) : c.org === SP_KW ? '미처리' : kit ? '교구 관리에서' : ds?.need ? `서류 ${ds.got}/${ds.need}` : '누르면 완료';
     const by = on ? (c.stBy || {})[k] || '' : '';
     return `<li class="${on ? 'on' : ''}" style="--pc:${spPColor(by)}"><button type="button" class="spd-sb" data-sk="${k}" aria-pressed="${on}" aria-label="${l} ${on ? spMD(st[k]) + (by ? ` ${by}` : '') + ' 끝남, 누르면 되돌리기' : kit ? '교구 관리에서 처리' : '누르면 처리'}"><span class="dot" aria-hidden="true">${on ? '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : i + 1}</span><b>${l}</b><small class="num">${sub}</small>${by ? `<em class="spd-by">${esc(by)}</em>` : ''}</button></li>`; }).join('')}</ol>
   ${(() => { const P = [...new Set(S.map(([k]) => st[k] && (c.stBy || {})[k]).filter(Boolean))]; return P.length ? `<p class="spd-who"><span>처리한 사람</span>${P.map(x => `<i style="--pc:${spPColor(x)}">${esc(x)}</i>`).join('')}</p>` : ''; })()}
   <div class="spd-g">
    <section class="spd-c"><h3>수업</h3>
     <div class="spd-when"><b class="num">${spMD(c.start)} – ${spMD(c.end)}</b><span>${c.ses}차시 · ${ses.length}회</span></div>
     <ul class="spd-ses">${ses.map(o => `<li><b class="num">${+o.date.slice(5, 7)}/${+o.date.slice(8, 10)}</b><span class="num">${esc(o.t || '시간 협의')}</span></li>`).join('')}</ul>
     <div class="spd-n"><span><b class="num">${c.n}</b>교육 인원</span><span><b class="num">${c.tn}</b>대상 인원</span><span class="${out ? 'w' : ''}"><b class="num">${out}</b>목표 외</span></div>
     <dl class="spd-dl"><div><dt>진행 장소</dt><dd>${esc(c.place || '-')}</dd></div><div><dt>기기 대여</dt><dd>${esc(c.dev || '-')}</dd></div></dl>
     <div class="spd-ppl">${person('주강사', c.main)}${person('보조강사', c.asst)}</div>
     <label class="spd-sw"><input type="checkbox" id="spMeal" ${c.meal ? 'checked' : ''}><span><b>도시락 · 햄버거</b><small>준비하는 학교로 표시</small></span></label></section>
    <section class="spd-c"><h3>교구 <small>인원 ${c.n}명 기준 자동</small></h3>
     ${K.length ? `<ul class="spd-kit">${K.map(k => `<li><span>${esc(k.n)}</span><b class="num">${k.q}</b><small class="${k.back ? 'bk' : ''}">${k.back ? '반납' : '소모'}</small></li>`).join('')}</ul>
      <div class="spd-kd"><span><small>배송 ${st.kout ? '완료' : '예정'}</small><b class="num">${spMD(st.kout || SP.sendDue(c)) || '미정'}</b>${c.kit?.vendor ? '<em>업체 배송</em>' : ''}</span><span><small>반납 ${st.kin ? '완료' : '예정'}</small><b class="num">${spMD(st.kin || SP.backDue(c)) || '미정'}</b>${K.some(k => !k.back) ? '<em>소모품은 반납 때 정리</em>' : ''}</span></div>`
      : `<p class="spd-none">${esc(p.n)}는 보내는 교구가 없어요</p>`}</section>
    <section class="spd-c"><h3>비용 <small>자동 계산</small></h3>
     <ul class="spd-fee"><li><span>주강사 강사료</span><b class="num">${n(f.main)}</b></li><li><span>보조강사 강사료</span><b class="num">${f.asst ? n(f.asst) : '-'}</b></li><li><span>간식비<small>${c.n + 1}명 × 8,000원</small></span><b class="num">${n(f.snack)}</b></li></ul>
     <div class="spd-tot"><span>합계</span><b class="num">${n(f.main + f.asst + f.snack)}<small>원</small></b></div></section>
   </div>${spDocBlock(c)}</section>`;
}
function spDetailBind(box, c) {
  /* 서류 직접 체크: 안 낸 서류 → 오늘 날짜로 받음(직접), 낸 서류 → 한 번 더 눌러야 안 냄으로 */
  $$('[data-dk]', box).forEach(b => b.onclick = () => { const w = b.dataset.dk, nm = b.dataset.dp, d = b.dataset.dd, key = `${w}|${nm}|${d}`, at = c.docs?.[w]?.[nm]?.[d];
    const again = () => { const sel = `[data-dk="${w}"][data-dp="${CSS.escape(nm)}"][data-dd="${CSS.escape(d)}"]`; $(sel)?.focus({ preventScroll: true }); };
    if (at) return spArm(b, `<span>${esc(d)}</span><small>한 번 더 누르면 안 냄</small>`, () => { delete c.docs[w][nm][d]; if (c.docM) delete c.docM[key]; save(); refresh(); again();
      toastUndo(`${nm} · ${d} 안 냄으로 바꿨어요`, () => { c.docs[w][nm][d] = at; save(); refresh(); }); });
    b.disabled = true; b.querySelector('small').textContent = '저장 중…';
    setTimeout(() => { c.docs = c.docs || {}; c.docs[w] = c.docs[w] || {}; (c.docs[w][nm] = c.docs[w][nm] || {})[d] = spToday(); (c.docM = c.docM || {})[key] = 1;
      const s = spDocState(c, w), fin = s.all && !c.st?.[w]; if (fin) { c.st = c.st || {}; c.st[w] = spToday(); spSetBy(c, w, '자동'); }
      save(); refresh(); again(); toastUndo(`${nm} · ${d} 받음으로 표시했어요${fin ? ` · ${w === 'pre' ? '사전' : '사후'} 서류 단계 완료` : ''}`, () => { delete c.docs[w][nm][d]; delete c.docM[key]; if (fin) delete c.st[w]; save(); refresh(); }); }, 250); });
  if (c.org === SP_KW) {   /* 강원대학교(컨소시엄) 수업은 보기 전용: 단계 · 서류 · 도시락 단추를 잠금 */
    $$('[data-sk],[data-dk],#spMeal', box).forEach(b => { b.disabled = true; b.title = '강원대학교 데이터는 보기 전용이에요'; });
    $('#spDX', box).onclick = () => { const id = SP_O.open; SP_O.open = ''; refresh(); $(`.spc[data-id="${id}"]`)?.focus(); }; return; }
  $('#spDE', box).onclick = () => spClsDlg(c);
  $('#spDX', box).onclick = () => { const id = SP_O.open; SP_O.open = ''; refresh(); $(`.spc[data-id="${id}"]`)?.focus(); };
  /* 단계 단추: 안 한 단계 → 오늘 날짜로 처리(저장 중 표시 + 되돌리기 알림), 끝난 단계 → 한 번 더 눌러야 되돌림, 교구 단계 → 교구 관리로 */
  $$('[data-sk]', box).forEach(b => { let armed = false; b.onclick = () => {
    const k = b.dataset.sk, done = !!c.st?.[k], sub = b.querySelector('small');
    if (!done && SP.KIT_STEP[k]) return spToKit(c);
    if (!done) { b.disabled = true; sub.textContent = '저장 중…'; return spMark(c, k, null); }
    if (!armed) { armed = true; b.classList.add('arm'); sub.textContent = '한 번 더 누르면 되돌려요'; setTimeout(() => { if (document.contains(b) && armed) { armed = false; b.classList.remove('arm'); sub.textContent = spMD(c.st[k]); } }, 2600); return; }
    b.disabled = true; sub.textContent = '저장 중…'; setTimeout(() => { delete c.st[k]; spSetBy(c, k, ''); save(`${SP.SL[k]} 처리를 되돌렸어요`); refresh(); }, 320); }; });
  $('#spMeal', box).onchange = e => { c.meal = e.target.checked; save(c.meal ? '도시락 준비 학교로 표시했어요' : '도시락 표시를 뺐어요'); refresh(); };
}

/* ───────── 교구 관리 ─────────
   배송: 수업 시작 7일 전 자동으로 「배송 예정」, 배송 담당자를 수업마다 지정(설정 > 담당자 목록) → 캔이 매니저가 담당자에게 알림
   「배송 완료」 → 수업의 「교구 배송」 단계가 자동으로 끝남. 반납: 수업 끝난 다음 날 자동으로 「반납 예정」, 교구가 오면 「반납 완료」 → 「교구 반납」 단계 끝남
   나중에 사업 현황 센터 교구대장과 연동 예정 */
/* ───────── 교구 그림(ANCHOR늘봄총괄센터 · 소외지역형 운영센터와 같은 그림) ───────── */
const KM_ART={"todo": "<svg aria-hidden=\"true\" viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"></rect><rect x=\"18\" y=\"58\" width=\"38\" height=\"32\" rx=\"5\" fill=\"#d9b38c\"></rect><rect x=\"33.0\" y=\"58\" width=\"8\" height=\"14.7\" rx=\"2\" fill=\"#f0d9bb\"></rect><rect x=\"26\" y=\"32\" width=\"28\" height=\"26\" rx=\"5\" fill=\"#c98a5e\"></rect><rect x=\"36.0\" y=\"32\" width=\"8\" height=\"12.0\" rx=\"2\" fill=\"#ecc7a4\"></rect><rect x=\"136\" y=\"62\" width=\"36\" height=\"28\" rx=\"5\" fill=\"#8fb0c8\"></rect><rect x=\"150.0\" y=\"62\" width=\"8\" height=\"12.9\" rx=\"2\" fill=\"#d5e5ef\"></rect><g class=\"kna-bob\"><path d=\"M78 62l-9-9 14-3zM116 62l9-9-14-3z\" fill=\"#efd5b5\"></path><g transform=\"translate(76 20) scale(.98)\"><rect x=\"6\" y=\"9\" width=\"28\" height=\"24\" rx=\"8\" fill=\"#7ba3d0\"></rect><circle cx=\"15\" cy=\"20\" r=\"3.400\" fill=\"#fff\"></circle><circle cx=\"25\" cy=\"20\" r=\"3.400\" fill=\"#fff\"></circle><circle cx=\"15\" cy=\"20\" r=\"1.500\" fill=\"#2c2a28\"></circle><circle cx=\"25\" cy=\"20\" r=\"1.500\" fill=\"#2c2a28\"></circle><path d=\"M20 9V3\" stroke=\"#3a332b\" stroke-width=\"2\" stroke-linecap=\"round\"></path><circle cx=\"20\" cy=\"2.500\" r=\"2.500\" fill=\"#b5502c\"></circle></g><rect x=\"72\" y=\"50\" width=\"50\" height=\"34\" rx=\"6\" fill=\"#dca878\"></rect><rect x=\"89\" y=\"50\" width=\"16\" height=\"13\" rx=\"3\" fill=\"#f3dfc4\"></rect></g></svg>", "out": "<svg aria-hidden=\"true\" viewBox=\"0 0 190 104\"><rect x=\"38\" y=\"6\" width=\"114\" height=\"48\" rx=\"8\" fill=\"#24524a\"></rect><rect x=\"38\" y=\"6\" width=\"114\" height=\"48\" rx=\"8\" fill=\"none\" stroke=\"#c79a5b\" stroke-width=\"4\"></rect><path d=\"M52 22h26M52 32h40M112 38l9-14 9 9 8-12\" fill=\"none\" stroke=\"#dcebe5\" stroke-width=\"2.600\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path><rect x=\"30\" y=\"46\" width=\"28\" height=\"48\" rx=\"14\" fill=\"#e5b64a\"></rect><g class=\"kna-eye\" fill=\"#2c2a28\"><circle cx=\"39\" cy=\"59\" r=\"1.900\"></circle><circle cx=\"49\" cy=\"59\" r=\"1.900\"></circle></g><path d=\"M41 64q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"1.600\" stroke-linecap=\"round\"></path><rect x=\"81\" y=\"42\" width=\"28\" height=\"52\" rx=\"14\" fill=\"#e29bb0\"></rect><g class=\"kna-eye\" fill=\"#2c2a28\"><circle cx=\"90\" cy=\"55\" r=\"1.900\"></circle><circle cx=\"100\" cy=\"55\" r=\"1.900\"></circle></g><path d=\"M92 60q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"1.600\" stroke-linecap=\"round\"></path><rect x=\"132\" y=\"47\" width=\"28\" height=\"47\" rx=\"14\" fill=\"#7ba3d0\"></rect><g class=\"kna-eye\" fill=\"#2c2a28\"><circle cx=\"141\" cy=\"60\" r=\"1.900\"></circle><circle cx=\"151\" cy=\"60\" r=\"1.900\"></circle></g><path d=\"M143 65q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"1.600\" stroke-linecap=\"round\"></path><rect x=\"8\" y=\"78\" width=\"174\" height=\"26\" rx=\"8\" fill=\"#dcb98b\"></rect><rect x=\"8\" y=\"78\" width=\"174\" height=\"6\" rx=\"3\" fill=\"#efd5b5\"></rect><g class=\"kna-go\"><rect x=\"62\" y=\"64\" width=\"19\" height=\"14\" rx=\"5\" fill=\"#4e8c78\"></rect><circle cx=\"68\" cy=\"70\" r=\"1.700\" fill=\"#fff\"></circle><circle cx=\"75\" cy=\"70\" r=\"1.700\" fill=\"#fff\"></circle></g><circle cx=\"122\" cy=\"71\" r=\"7\" fill=\"#e5934e\"></circle></svg>", "late": "<svg aria-hidden=\"true\" viewBox=\"0 0 190 104\"><rect x=\"0\" y=\"92\" width=\"190\" height=\"12\" fill=\"#4a3a30\" opacity=\".5\"></rect><g class=\"kna-rod\" stroke=\"#ffe9c9\" stroke-width=\"2.400\" stroke-linecap=\"round\"><path d=\"M-20 98h12M4 98h12M28 98h12M52 98h12M76 98h12M100 98h12M124 98h12M148 98h12M172 98h12\"></path></g><g class=\"kna-drv\"><path d=\"M18 46l9-11h29v46H18z\" fill=\"#f7d58b\"></path><path d=\"M27 46l6-7h15v17H24z\" fill=\"#cfe6ef\"></path><rect x=\"54\" y=\"22\" width=\"108\" height=\"60\" rx=\"9\" fill=\"#f2b441\"></rect><rect x=\"66\" y=\"33\" width=\"84\" height=\"38\" rx=\"6\" fill=\"#fff3d8\"></rect><rect x=\"74\" y=\"44\" width=\"24\" height=\"25\" rx=\"5\" fill=\"#d9b38c\"></rect><rect x=\"82.0\" y=\"44\" width=\"8\" height=\"11.5\" rx=\"2\" fill=\"#f0d9bb\"></rect><rect x=\"102\" y=\"38\" width=\"30\" height=\"31\" rx=\"5\" fill=\"#8fb0c8\"></rect><rect x=\"113.0\" y=\"38\" width=\"8\" height=\"14.3\" rx=\"2\" fill=\"#d5e5ef\"></rect><rect x=\"14\" y=\"74\" width=\"150\" height=\"10\" rx=\"5\" fill=\"#d9962a\"></rect></g><g fill=\"#2c2a28\"><circle cx=\"44\" cy=\"86\" r=\"11\"></circle><circle cx=\"134\" cy=\"86\" r=\"11\"></circle></g><circle cx=\"44\" cy=\"86\" r=\"4.500\" fill=\"#f1efea\"></circle><circle cx=\"134\" cy=\"86\" r=\"4.500\" fill=\"#f1efea\"></circle></svg>", "done": "<svg aria-hidden=\"true\" viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#a9a296\"></rect><rect x=\"10\" y=\"44\" width=\"170\" height=\"7\" rx=\"3.500\" fill=\"#a9a296\"></rect><path d=\"M18 44v50M172 44v50\" stroke=\"#a9a296\" stroke-width=\"5\"></path><rect x=\"26\" y=\"18\" width=\"34\" height=\"26\" rx=\"5\" fill=\"#d9b38c\"></rect><rect x=\"39.0\" y=\"18\" width=\"8\" height=\"12.0\" rx=\"2\" fill=\"#f0d9bb\"></rect><rect x=\"66\" y=\"22\" width=\"28\" height=\"22\" rx=\"5\" fill=\"#8fb0c8\"></rect><rect x=\"76.0\" y=\"22\" width=\"8\" height=\"10.1\" rx=\"2\" fill=\"#d5e5ef\"></rect><rect x=\"132\" y=\"16\" width=\"34\" height=\"28\" rx=\"5\" fill=\"#c98a5e\"></rect><rect x=\"145.0\" y=\"16\" width=\"8\" height=\"12.9\" rx=\"2\" fill=\"#ecc7a4\"></rect><rect x=\"28\" y=\"62\" width=\"30\" height=\"28\" rx=\"5\" fill=\"#a9c26a\"></rect><rect x=\"39.0\" y=\"62\" width=\"8\" height=\"12.9\" rx=\"2\" fill=\"#e1ecc4\"></rect><rect x=\"64\" y=\"58\" width=\"40\" height=\"32\" rx=\"5\" fill=\"#d9b38c\"></rect><rect x=\"80.0\" y=\"58\" width=\"8\" height=\"14.7\" rx=\"2\" fill=\"#f0d9bb\"></rect><rect x=\"134\" y=\"64\" width=\"30\" height=\"26\" rx=\"5\" fill=\"#e29bb0\"></rect><rect x=\"145.0\" y=\"64\" width=\"8\" height=\"12.0\" rx=\"2\" fill=\"#f7dbe3\"></rect><g class=\"kna-drv\"><circle cx=\"118\" cy=\"68\" r=\"16\" fill=\"#4e8c78\"></circle><path d=\"M111 68.500l5 5 9-10\" fill=\"none\" stroke=\"#fff\" stroke-width=\"3.400\" stroke-linecap=\"round\" stroke-linejoin=\"round\"></path></g></svg>", "own": "<svg aria-hidden=\"true\" viewBox=\"0 0 96 74\"><rect x=\"2\" y=\"65\" width=\"92\" height=\"7\" rx=\"3.500\" fill=\"#9a6a22\"></rect><rect x=\"8\" y=\"34\" width=\"34\" height=\"31\" rx=\"5\" fill=\"#c98a5e\"></rect><rect x=\"21.0\" y=\"34\" width=\"8\" height=\"14.3\" rx=\"2\" fill=\"#ecc7a4\"></rect><rect x=\"46\" y=\"40\" width=\"28\" height=\"25\" rx=\"5\" fill=\"#7f9fb8\"></rect><rect x=\"56.0\" y=\"40\" width=\"8\" height=\"11.5\" rx=\"2\" fill=\"#d5e5ef\"></rect><g class=\"kna-bob\"><rect x=\"24\" y=\"8\" width=\"28\" height=\"25\" rx=\"5\" fill=\"#fff3d8\"></rect><rect x=\"34.0\" y=\"8\" width=\"8\" height=\"11.5\" rx=\"2\" fill=\"#e5b64a\"></rect></g></svg>", "away": "<svg aria-hidden=\"true\" viewBox=\"0 0 96 74\"><rect x=\"2\" y=\"65\" width=\"92\" height=\"7\" rx=\"3.500\" fill=\"#8a4a28\"></rect><rect x=\"14\" y=\"14\" width=\"28\" height=\"51\" rx=\"14\" fill=\"#fff3e4\"></rect><g class=\"kna-eye\" fill=\"#2c2a28\"><circle cx=\"23\" cy=\"27\" r=\"1.900\"></circle><circle cx=\"33\" cy=\"27\" r=\"1.900\"></circle></g><path d=\"M25 32q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"1.600\" stroke-linecap=\"round\"></path><rect x=\"58\" y=\"20\" width=\"28\" height=\"45\" rx=\"14\" fill=\"#f2c94c\"></rect><g class=\"kna-eye\" fill=\"#2c2a28\"><circle cx=\"67\" cy=\"33\" r=\"1.900\"></circle><circle cx=\"77\" cy=\"33\" r=\"1.900\"></circle></g><path d=\"M69 38q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"1.600\" stroke-linecap=\"round\"></path><g class=\"kna-bob\"><rect x=\"38\" y=\"42\" width=\"24\" height=\"22\" rx=\"5\" fill=\"#c4683c\"></rect><rect x=\"46.0\" y=\"42\" width=\"8\" height=\"10.1\" rx=\"2\" fill=\"#f3d3bf\"></rect></g></svg>", "lost": "<svg aria-hidden=\"true\" viewBox=\"0 0 96 74\"><rect x=\"2\" y=\"65\" width=\"92\" height=\"7\" rx=\"3.500\" fill=\"#7f918b\"></rect><rect x=\"26\" y=\"24\" width=\"44\" height=\"41\" rx=\"8\" fill=\"none\" stroke=\"#5f716b\" stroke-width=\"3\" stroke-dasharray=\"6 6\"></rect><g class=\"kna-bob\"><path d=\"M42 40c0-9 13-9 13-1 0 6-7 5-7 11\" fill=\"none\" stroke=\"#33443f\" stroke-width=\"4.500\" stroke-linecap=\"round\"></path><circle cx=\"48\" cy=\"57\" r=\"2.900\" fill=\"#33443f\"></circle></g></svg>"};
const KM_ICO={"3D 펜": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M27 5l8 8L15 33l-10 2 2-10z\" fill=\"#e29bb0\"></path><path d=\"M27 5l8 8-4 4-8-8z\" fill=\"#a8465f\"></path><path d=\"M7 27l6 6\"></path></svg>", "뉴스포츠 공": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M6 20a14 14 0 1 0 28 0a14 14 0 1 0 -28 0z\" fill=\"#e5934e\"></path><path d=\"M20 6a14 14 0 0 1 14 14H20z\" fill=\"#f4bd86\"></path><path d=\"M6 20h28M20 6v28\"></path></svg>", "온습도계": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M20 4h0a5 5 0 0 1 5 5v14a5 5 0 0 1 -5 5h0a5 5 0 0 1 -5 -5v-14a5 5 0 0 1 5 -5zM12.5 29a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0z\" fill=\"#dcebe5\"></path><path d=\"M20 14h0a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2zM15.2 29a4.8 4.8 0 1 0 9.6 0a4.8 4.8 0 1 0 -9.6 0z\" fill=\"#c4502c\"></path><path d=\"\"></path></svg>", "태블릿": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 8h22a4 4 0 0 1 4 4v16a4 4 0 0 1 -4 4h-22a4 4 0 0 1 -4 -4v-16a4 4 0 0 1 4 -4z\" fill=\"#4b5a66\"></path><path d=\"M10 11h20a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-20a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z\" fill=\"#a9d5e6\"></path><path d=\"M13 24l5-6 4 4 3-3 3 5\"></path></svg>", "감정 카드": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M17 5h11a4 4 0 0 1 4 4v19a4 4 0 0 1 -4 4h-11a4 4 0 0 1 -4 -4v-19a4 4 0 0 1 4 -4z\" fill=\"#c9b8ea\"></path><path d=\"M11 9h11a4 4 0 0 1 4 4v19a4 4 0 0 1 -4 4h-11a4 4 0 0 1 -4 -4v-19a4 4 0 0 1 4 -4z\" fill=\"#fff\"></path><path d=\"M12 20h.1M21 20h.1M12.500 26c2 2.500 6 2.500 8 0\"></path></svg>", "도예 도구 상자": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M5 13l15-7 15 7v16l-15 7-15-7z\" fill=\"#d9b38c\"></path><path d=\"M5 13l15 7 15-7-15-7z\" fill=\"#efd5b5\"></path><path d=\"M20 20v16M12 9.500l15 7\"></path></svg>", "돋보기": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M6 17a11 11 0 1 0 22 0a11 11 0 1 0 -22 0z\" fill=\"#cf8a5f\"></path><path d=\"M10 17a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z\" fill=\"#dcefF6\"></path><path d=\"M25 25l9 9\"></path></svg>", "리듬 악기": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M6 14h28v13c0 5-28 5-28 0z\" fill=\"#c4683c\"></path><path d=\"M6 14c0-6 28-6 28 0s-28 6-28 0z\" fill=\"#fff3e4\"></path><path d=\"M10 20l5 8 5-8 5 8 5-8\"></path></svg>", "마을 지도 판": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M8 8h24a3 3 0 0 1 3 3v18a3 3 0 0 1 -3 3h-24a3 3 0 0 1 -3 -3v-18a3 3 0 0 1 3 -3z\" fill=\"#cfe0b4\"></path><path d=\"M5 24l9-7 8 8 13-9v13a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z\" fill=\"#8fb0c8\"></path><path d=\"M15 8v24M25 8v24\"></path></svg>", "물감 세트": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M20 6c10 0 16 6 15 14-1 6-7 5-10 5s-3 4-1 6-1 4-4 4C10 35 5 28 5 20S11 6 20 6z\" fill=\"#ead9bd\"></path><path d=\"M10.2 17a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0zM17.2 12.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0zM25.2 16a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0z\" fill=\"#b5502c\"></path><path d=\"\"></path></svg>", "보드게임": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M13 6h14a7 7 0 0 1 7 7v14a7 7 0 0 1 -7 7h-14a7 7 0 0 1 -7 -7v-14a7 7 0 0 1 7 -7z\" fill=\"#a996d6\"></path><path d=\"M11 14a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM23 14a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM17 20a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM11 26a3 3 0 1 0 6 0a3 3 0 1 0 -6 0zM23 26a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z\" fill=\"#fff\"></path><path d=\"\"></path></svg>", "보호 안경": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M10 13h20a7 7 0 0 1 7 7v1a7 7 0 0 1 -7 7h-20a7 7 0 0 1 -7 -7v-1a7 7 0 0 1 7 -7z\" fill=\"#e9c46a\"></path><path d=\"M8 20.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM22 20.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z\" fill=\"#fff6dc\"></path><path d=\"M18 20h4\"></path></svg>", "블루투스 스피커": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M16 4h8a6 6 0 0 1 6 6v20a6 6 0 0 1 -6 6h-8a6 6 0 0 1 -6 -6v-20a6 6 0 0 1 6 -6z\" fill=\"#5f7f78\"></path><path d=\"M13.5 25a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0zM17 11.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0z\" fill=\"#dcebe5\"></path><path d=\"\"></path></svg>", "손 인형": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M10 15a10 10 0 1 0 20 0a10 10 0 1 0 -20 0zM10 36c0-9 4-13 10-13s10 4 10 13z\" fill=\"#e39a72\"></path><path d=\"M14.7 15a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0zM21.7 15a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0z\" fill=\"#4b2c1c\"></path><path d=\"M17 20c2 2 4 2 6 0\"></path></svg>", "연극 소품 상자": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M5 13l15-7 15 7v16l-15 7-15-7z\" fill=\"#d9b38c\"></path><path d=\"M5 13l15 7 15-7-15-7z\" fill=\"#efd5b5\"></path><path d=\"M20 20v16M12 9.500l15 7\"></path></svg>", "연습용 드론": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M3 12a6 6 0 1 0 12 0a6 6 0 1 0 -12 0zM25 12a6 6 0 1 0 12 0a6 6 0 1 0 -12 0zM3 29a6 6 0 1 0 12 0a6 6 0 1 0 -12 0zM25 29a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z\" fill=\"#bcd3e6\"></path><path d=\"M18 14h4a5 5 0 0 1 5 5v3a5 5 0 0 1 -5 5h-4a5 5 0 0 1 -5 -5v-3a5 5 0 0 1 5 -5z\" fill=\"#3f6a9f\"></path><path d=\"M9 12l8 6M31 12l-8 6M9 29l8-5M31 29l-8-5\"></path></svg>", "영어 그림책": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M20 10c-4-3-9-4-15-3v23c6-1 11 0 15 3z\" fill=\"#6bb3d3\"></path><path d=\"M20 10c4-3 9-4 15-3v23c-6-1-11 0-15 3z\" fill=\"#a7d5e8\"></path><path d=\"M20 10v23\"></path></svg>", "전통 놀이 상자": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M5 13l15-7 15 7v16l-15 7-15-7z\" fill=\"#d9b38c\"></path><path d=\"M5 13l15 7 15-7-15-7z\" fill=\"#efd5b5\"></path><path d=\"M20 20v16M12 9.500l15 7\"></path></svg>", "줄넘기": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M8 19h0a3 3 0 0 1 3 3v9a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-9a3 3 0 0 1 3 -3zM32 19h0a3 3 0 0 1 3 3v9a3 3 0 0 1 -3 3h0a3 3 0 0 1 -3 -3v-9a3 3 0 0 1 3 -3z\" fill=\"#e5b64a\"></path><path d=\"M7.5 19h1a2.5 2.5 0 0 1 2.5 2.5v0a2.5 2.5 0 0 1 -2.5 2.5h-1a2.5 2.5 0 0 1 -2.5 -2.5v0a2.5 2.5 0 0 1 2.5 -2.5zM31.5 19h1a2.5 2.5 0 0 1 2.5 2.5v0a2.5 2.5 0 0 1 -2.5 2.5h-1a2.5 2.5 0 0 1 -2.5 -2.5v0a2.5 2.5 0 0 1 2.5 -2.5z\" fill=\"#8a6108\"></path><path d=\"M8 19C8 1 32 1 32 19\"></path></svg>", "코딩 로봇": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M14 11h12a7 7 0 0 1 7 7v6a7 7 0 0 1 -7 7h-12a7 7 0 0 1 -7 -7v-6a7 7 0 0 1 7 -7z\" fill=\"#7ba3d0\"></path><path d=\"M11.8 20a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0zM21.8 20a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z\" fill=\"#ffffff\"></path><path d=\"M20 11V6M15 27h10M4 19v5M36 19v5\"></path></svg>", "토론 도서": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M20 10c-4-3-9-4-15-3v23c6-1 11 0 15 3z\" fill=\"#6bb3d3\"></path><path d=\"M20 10c4-3 9-4 15-3v23c-6-1-11 0-15 3z\" fill=\"#a7d5e8\"></path><path d=\"M20 10v23\"></path></svg>", "팀 조끼": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M12 5l5 4h6l5-4 6 6-4 6v18H10V17l-4-6z\" fill=\"#b9d56f\"></path><path d=\"M18 9h4v26h-4z\" fill=\"#fffbe0\"></path><path d=\"M10 26h20\"></path></svg>", "과학 실험 꾸러미": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 14h22l3 18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z\" fill=\"#dfae87\"></path><path d=\"M15 19h10a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3z\" fill=\"#fff3e4\"></path><path d=\"M14 14c0-10 12-10 12 0\"></path></svg>", "만들기 재료 꾸러미": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 14h22l3 18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z\" fill=\"#dfae87\"></path><path d=\"M15 19h10a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3z\" fill=\"#fff3e4\"></path><path d=\"M14 14c0-10 12-10 12 0\"></path></svg>", "미술 재료 꾸러미": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 14h22l3 18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z\" fill=\"#dfae87\"></path><path d=\"M15 19h10a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3z\" fill=\"#fff3e4\"></path><path d=\"M14 14c0-10 12-10 12 0\"></path></svg>", "점토 꾸러미": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 14h22l3 18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z\" fill=\"#dfae87\"></path><path d=\"M15 19h10a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3z\" fill=\"#fff3e4\"></path><path d=\"M14 14c0-10 12-10 12 0\"></path></svg>", "환경 실험 꾸러미": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M9 14h22l3 18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z\" fill=\"#dfae87\"></path><path d=\"M15 19h10a3 3 0 0 1 3 3v3a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-3a3 3 0 0 1 3 -3z\" fill=\"#fff3e4\"></path><path d=\"M14 14c0-10 12-10 12 0\"></path></svg>", "활동지 묶음": "<svg aria-hidden=\"true\" viewBox=\"0 0 40 40\"><path d=\"M13 4h16a3 3 0 0 1 3 3v24a3 3 0 0 1 -3 3h-16a3 3 0 0 1 -3 -3v-24a3 3 0 0 1 3 -3z\" fill=\"#d9d4ca\"></path><path d=\"M10 7h16a3 3 0 0 1 3 3v24a3 3 0 0 1 -3 3h-16a3 3 0 0 1 -3 -3v-24a3 3 0 0 1 3 -3z\" fill=\"#ffffff\"></path><path d=\"M12 15h12M12 21h12M12 27h7\"></path></svg>"};
/* 회계 화면 그림(ANCHOR 그림과 같은 결) */
const AK_ART={"coins": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"18\" y=\"84\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"18\" y=\"77\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"18\" y=\"70\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"18\" y=\"63\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"140\" y=\"84\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"140\" y=\"77\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"140\" y=\"70\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"140\" y=\"63\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"140\" y=\"56\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"140\" y=\"49\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"58\" y=\"84\" width=\"30\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"58\" y=\"77\" width=\"30\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><g class=\"kna-bob\"><circle cx=\"102\" cy=\"50\" r=\"26\" fill=\"#f2c94c\" stroke=\"#d39b2f\" stroke-width=\"4\"/><g class=\"kna-eye\"><circle cx=\"94\" cy=\"47\" r=\"3.2\" fill=\"#2c2a28\"/><circle cx=\"110\" cy=\"47\" r=\"3.2\" fill=\"#2c2a28\"/></g><path d=\"M95 58q7 6 14 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><circle cx=\"88\" cy=\"55\" r=\"3\" fill=\"#f0a07a\" opacity=\".7\"/><circle cx=\"116\" cy=\"55\" r=\"3\" fill=\"#f0a07a\" opacity=\".7\"/></g></svg>", "envelope": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><g class=\"kna-bob\"><rect x=\"62\" y=\"22\" width=\"56\" height=\"30\" rx=\"4\" fill=\"#9cc5a1\"/><circle cx=\"90\" cy=\"37\" r=\"8\" fill=\"none\" stroke=\"#5e8f69\" stroke-width=\"2.4\"/></g><rect x=\"50\" y=\"40\" width=\"80\" height=\"50\" rx=\"7\" fill=\"#fbf3e4\" stroke=\"#e2cfae\" stroke-width=\"2\"/><path d=\"M50 46l40 26 40-26\" fill=\"none\" stroke=\"#e2cfae\" stroke-width=\"2.4\" stroke-linejoin=\"round\"/><circle cx=\"90\" cy=\"72\" r=\"7\" fill=\"#b5502c\"/><path d=\"M148 90c-14 0-16-12-16-22 0-11 7-19 16-19s16 8 16 19c0 10-2 22-16 22z\" fill=\"#e8a0b0\"/><g class=\"kna-eye\"><circle cx=\"143\" cy=\"66\" r=\"2.6\" fill=\"#2c2a28\"/><circle cx=\"153\" cy=\"66\" r=\"2.6\" fill=\"#2c2a28\"/></g><path d=\"M145 74q3 3 6 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M32 90c-11 0-13-9-13-17 0-9 6-15 13-15s13 6 13 15c0 8-2 17-13 17z\" fill=\"#7ba3d0\"/><g class=\"kna-eye\"><circle cx=\"28\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/><circle cx=\"36\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/></g></svg>", "hourglass": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"70\" y=\"14\" width=\"50\" height=\"8\" rx=\"4\" fill=\"#a87a45\"/><rect x=\"70\" y=\"82\" width=\"50\" height=\"8\" rx=\"4\" fill=\"#a87a45\"/><path d=\"M76 22h38c0 18-14 22-14 30s14 12 14 30H76c0-18 14-22 14-30S76 40 76 22z\" fill=\"#e8f1f4\" stroke=\"#c9d8de\" stroke-width=\"2\"/><path d=\"M82 28h26c-2 9-10 13-13 18-3-5-11-9-13-18z\" fill=\"#e9b949\"/><path d=\"M80 82c2-9 9-13 15-13s13 4 15 13z\" fill=\"#e9b949\"/><g class=\"kna-drv\"><circle cx=\"95\" cy=\"58\" r=\"2\" fill=\"#d39b2f\"/></g><rect x=\"140\" y=\"84\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"140\" y=\"77\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"140\" y=\"70\" width=\"34\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><path d=\"M34 90c-12 0-14-10-14-19 0-10 6-17 14-17s14 7 14 17c0 9-2 19-14 19z\" fill=\"#f2c94c\"/><g class=\"kna-eye\"><circle cx=\"30\" cy=\"70\" r=\"2.5\" fill=\"#2c2a28\"/><circle cx=\"39\" cy=\"70\" r=\"2.5\" fill=\"#2c2a28\"/></g><path d=\"M31 78h7\" stroke=\"#2c2a28\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>", "calendar": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"52\" y=\"26\" width=\"86\" height=\"62\" rx=\"9\" fill=\"#fff\" stroke=\"#e5ded2\" stroke-width=\"2\"/><path d=\"M52 35a9 9 0 0 1 9-9h68a9 9 0 0 1 9 9v9H52z\" fill=\"#b5502c\"/><rect x=\"70\" y=\"18\" width=\"6\" height=\"16\" rx=\"3\" fill=\"#6e5a46\"/><rect x=\"114\" y=\"18\" width=\"6\" height=\"16\" rx=\"3\" fill=\"#6e5a46\"/><rect x=\"62\" y=\"52\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"77\" y=\"52\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"92\" y=\"52\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"107\" y=\"52\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"122\" y=\"52\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"62\" y=\"64\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"77\" y=\"64\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"92\" y=\"64\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"107\" y=\"64\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"122\" y=\"64\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"62\" y=\"76\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"77\" y=\"76\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"92\" y=\"76\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"107\" y=\"76\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><rect x=\"122\" y=\"76\" width=\"9\" height=\"7\" rx=\"2\" fill=\"#efe8dc\"/><g class=\"kna-bob\"><circle cx=\"111\" cy=\"67\" r=\"8\" fill=\"#6fa592\"/><path d=\"M107 67l3 3 5-6\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M158 90c-11 0-13-9-13-17 0-9 6-15 13-15s13 6 13 15c0 8-2 17-13 17z\" fill=\"#a99bd8\"/><g class=\"kna-eye\"><circle cx=\"154\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/><circle cx=\"162\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/></g></svg>", "people": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"28\" y=\"76\" width=\"134\" height=\"14\" rx=\"5\" fill=\"#dcc3a0\"/><g class=\"kna-bob\"><path d=\"M62 78c-15 0-17-13-17-24 0-12 8-21 17-21s17 9 17 21c0 11-2 24-17 24z\" fill=\"#f2c94c\"/><g class=\"kna-eye\"><circle cx=\"57\" cy=\"52\" r=\"3.2\" fill=\"#2c2a28\"/><circle cx=\"67\" cy=\"52\" r=\"3.2\" fill=\"#2c2a28\"/></g><path d=\"M58 61q4 4 8 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"2\" stroke-linecap=\"round\"/></g><path d=\"M100 78c-15 0-17-14-17-26 0-13 8-22 17-22s17 9 17 22c0 12-2 26-17 26z\" fill=\"#e8a0b0\"/><g class=\"kna-eye\"><circle cx=\"95\" cy=\"48\" r=\"3.2\" fill=\"#2c2a28\"/><circle cx=\"105\" cy=\"48\" r=\"3.2\" fill=\"#2c2a28\"/></g><path d=\"M96 57q4 4 8 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M138 78c-14 0-16-12-16-22 0-11 7-19 16-19s16 8 16 19c0 10-2 22-16 22z\" fill=\"#7ba3d0\"/><g class=\"kna-eye\"><circle cx=\"133\" cy=\"55\" r=\"3.2\" fill=\"#2c2a28\"/><circle cx=\"143\" cy=\"55\" r=\"3.2\" fill=\"#2c2a28\"/></g><rect x=\"88\" y=\"66\" width=\"24\" height=\"14\" rx=\"3\" fill=\"#fff\"/><path d=\"M92 71h16M92 75h10\" stroke=\"#c9c1b4\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>", "check": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"58\" y=\"18\" width=\"74\" height=\"72\" rx=\"8\" fill=\"#c79a5b\"/><rect x=\"64\" y=\"26\" width=\"62\" height=\"60\" rx=\"4\" fill=\"#fff\"/><rect x=\"80\" y=\"13\" width=\"30\" height=\"12\" rx=\"4\" fill=\"#8a6a45\"/><circle cx=\"74\" cy=\"40\" r=\"5\" fill=\"#6fa592\"/><path d=\"M71.5 40l2 2 3.5-4\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"84\" y=\"37\" width=\"34\" height=\"6\" rx=\"3\" fill=\"#e5ded2\"/><circle cx=\"74\" cy=\"55\" r=\"5\" fill=\"#6fa592\"/><path d=\"M71.5 55l2 2 3.5-4\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"84\" y=\"52\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#e5ded2\"/><circle cx=\"74\" cy=\"70\" r=\"5\" fill=\"#6fa592\"/><path d=\"M71.5 70l2 2 3.5-4\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"84\" y=\"67\" width=\"22\" height=\"6\" rx=\"3\" fill=\"#e5ded2\"/><g class=\"kna-bob\"><rect x=\"142\" y=\"38\" width=\"10\" height=\"44\" rx=\"3\" fill=\"#f2c94c\" transform=\"rotate(18 147 60)\"/><path d=\"M140 82l6 9 3-11z\" fill=\"#2c2a28\" transform=\"rotate(18 147 60)\"/></g><path d=\"M30 90c-11 0-13-9-13-17 0-9 6-15 13-15s13 6 13 15c0 8-2 17-13 17z\" fill=\"#9cc5a1\"/><g class=\"kna-eye\"><circle cx=\"26\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/><circle cx=\"34\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/></g></svg>", "piggy": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><g class=\"kna-bob\"><circle cx=\"100\" cy=\"20\" r=\"9\" fill=\"#f2c94c\" stroke=\"#d39b2f\" stroke-width=\"3\"/></g><ellipse cx=\"96\" cy=\"62\" rx=\"40\" ry=\"26\" fill=\"#f2b8c6\"/><path d=\"M70 44l-6-12 14 6z\" fill=\"#e89cae\"/><rect x=\"88\" y=\"38\" width=\"18\" height=\"4\" rx=\"2\" fill=\"#c97b8f\"/><ellipse cx=\"136\" cy=\"62\" rx=\"9\" ry=\"10\" fill=\"#e89cae\"/><circle cx=\"134\" cy=\"59\" r=\"1.8\" fill=\"#b0566c\"/><circle cx=\"134\" cy=\"65\" r=\"1.8\" fill=\"#b0566c\"/><g class=\"kna-eye\"><circle cx=\"118\" cy=\"54\" r=\"3\" fill=\"#2c2a28\"/><circle cx=\"118\" cy=\"54\" r=\"3\" fill=\"#2c2a28\"/></g><rect x=\"68\" y=\"82\" width=\"10\" height=\"9\" rx=\"3\" fill=\"#e89cae\"/><rect x=\"112\" y=\"82\" width=\"10\" height=\"9\" rx=\"3\" fill=\"#e89cae\"/><path d=\"M56 60q-8-2-6 6\" fill=\"none\" stroke=\"#e89cae\" stroke-width=\"3\" stroke-linecap=\"round\"/><rect x=\"150\" y=\"84\" width=\"26\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"150\" y=\"77\" width=\"26\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"150\" y=\"70\" width=\"26\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"18\" y=\"84\" width=\"26\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"18\" y=\"77\" width=\"26\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/></svg>", "ledger": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><path d=\"M95 34c-14-8-32-9-46-6v58c14-3 32-2 46 6z\" fill=\"#fff\" stroke=\"#e5ded2\" stroke-width=\"2\"/><path d=\"M95 34c14-8 32-9 46-6v58c-14-3-32-2-46 6z\" fill=\"#fbf3e4\" stroke=\"#e5ded2\" stroke-width=\"2\"/><path d=\"M58 44h28M104 44h28\" stroke=\"#d9cfbf\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M58 53h28M104 53h28\" stroke=\"#d9cfbf\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M58 62h28M104 62h28\" stroke=\"#d9cfbf\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M58 71h28M104 71h28\" stroke=\"#d9cfbf\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><g class=\"kna-bob\"><path d=\"M122 26h10v20l-5-4-5 4z\" fill=\"#b5502c\"/></g><path d=\"M162 90c-10 0-12-8-12-15 0-8 5-14 12-14s12 6 12 14c0 7-2 15-12 15z\" fill=\"#f2c94c\"/><g class=\"kna-eye\"><circle cx=\"158\" cy=\"73\" r=\"2.3\" fill=\"#2c2a28\"/><circle cx=\"166\" cy=\"73\" r=\"2.3\" fill=\"#2c2a28\"/></g></svg>", "swap": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"22\" y=\"48\" width=\"46\" height=\"42\" rx=\"7\" fill=\"#d9b38c\"/><rect x=\"39\" y=\"48\" width=\"12\" height=\"16\" rx=\"3\" fill=\"#f0d9bb\"/><rect x=\"122\" y=\"40\" width=\"50\" height=\"50\" rx=\"7\" fill=\"#8fb0c8\"/><rect x=\"141\" y=\"40\" width=\"12\" height=\"18\" rx=\"3\" fill=\"#d5e5ef\"/><g class=\"kna-go\"><path d=\"M78 56h30l-7-7M108 56l-7 7\" fill=\"none\" stroke=\"#6fa592\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M112 74H82l7-7M82 74l7 7\" fill=\"none\" stroke=\"#b5502c\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></svg>", "meeting": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><path d=\"M50 70c-13 0-15-12-15-22 0-11 7-19 15-19s15 8 15 19c0 10-2 22-15 22z\" fill=\"#7ba3d0\"/><g class=\"kna-eye\"><circle cx=\"45\" cy=\"46\" r=\"2.6\" fill=\"#2c2a28\"/><circle cx=\"55\" cy=\"46\" r=\"2.6\" fill=\"#2c2a28\"/></g><g class=\"kna-bob\"><path d=\"M95 66c-14 0-16-13-16-24 0-12 7-20 16-20s16 8 16 20c0 11-2 24-16 24z\" fill=\"#f2c94c\"/><g class=\"kna-eye\"><circle cx=\"90\" cy=\"40\" r=\"2.8\" fill=\"#2c2a28\"/><circle cx=\"100\" cy=\"40\" r=\"2.8\" fill=\"#2c2a28\"/></g><path d=\"M91 49q4 3 8 0\" fill=\"none\" stroke=\"#2c2a28\" stroke-width=\"2\" stroke-linecap=\"round\"/></g><path d=\"M140 70c-13 0-15-12-15-22 0-11 7-19 15-19s15 8 15 19c0 10-2 22-15 22z\" fill=\"#e8a0b0\"/><g class=\"kna-eye\"><circle cx=\"135\" cy=\"46\" r=\"2.6\" fill=\"#2c2a28\"/><circle cx=\"145\" cy=\"46\" r=\"2.6\" fill=\"#2c2a28\"/></g><rect x=\"22\" y=\"66\" width=\"146\" height=\"14\" rx=\"6\" fill=\"#c79a5b\"/><rect x=\"30\" y=\"80\" width=\"8\" height=\"10\" fill=\"#a87a45\"/><rect x=\"152\" y=\"80\" width=\"8\" height=\"10\" fill=\"#a87a45\"/><rect x=\"82\" y=\"58\" width=\"26\" height=\"10\" rx=\"2\" fill=\"#fff\"/><rect x=\"120\" y=\"58\" width=\"9\" height=\"9\" rx=\"2\" fill=\"#fbf3e4\" stroke=\"#d9cfbf\"/></svg>", "doc": "<svg viewBox=\"0 0 190 104\"><rect x=\"10\" y=\"90\" width=\"170\" height=\"8\" rx=\"4\" fill=\"#c79a5b\"/><rect x=\"66\" y=\"30\" width=\"58\" height=\"60\" rx=\"5\" fill=\"#efe8dc\" transform=\"rotate(-6 95 60)\"/><rect x=\"66\" y=\"26\" width=\"58\" height=\"64\" rx=\"5\" fill=\"#fff\" stroke=\"#e5ded2\" stroke-width=\"2\"/><rect x=\"74\" y=\"38\" width=\"42\" height=\"5\" rx=\"2.5\" fill=\"#e5ded2\"/><rect x=\"74\" y=\"47\" width=\"30\" height=\"5\" rx=\"2.5\" fill=\"#e5ded2\"/><rect x=\"74\" y=\"56\" width=\"42\" height=\"5\" rx=\"2.5\" fill=\"#e5ded2\"/><rect x=\"74\" y=\"65\" width=\"30\" height=\"5\" rx=\"2.5\" fill=\"#e5ded2\"/><g class=\"kna-bob\"><circle cx=\"112\" cy=\"78\" r=\"11\" fill=\"none\" stroke=\"#b5502c\" stroke-width=\"3\"/><path d=\"M107 78l4 4 6-7\" fill=\"none\" stroke=\"#b5502c\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M34 90c-11 0-13-9-13-17 0-9 6-15 13-15s13 6 13 15c0 8-2 17-13 17z\" fill=\"#a99bd8\"/><g class=\"kna-eye\"><circle cx=\"30\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/><circle cx=\"38\" cy=\"71\" r=\"2.4\" fill=\"#2c2a28\"/></g><rect x=\"146\" y=\"84\" width=\"28\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"146\" y=\"77\" width=\"28\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/><rect x=\"146\" y=\"70\" width=\"28\" height=\"7\" rx=\"3.5\" fill=\"#e9b949\"/><rect x=\"146\" y=\"63\" width=\"28\" height=\"7\" rx=\"3.5\" fill=\"#d39b2f\"/></svg>"};
const akArt=k=>AK_ART[k]?AK_ART[k].replace("<svg ","<svg class=\"ak-art\" aria-hidden=\"true\" "):"";
/* 교구 이름으로 그림 고르기(이름에 든 낱말로, 없으면 상자) */
const KM_ICO_K=[['로봇','코딩 로봇'],['태블릿','태블릿'],['드론','연습용 드론'],['3D','3D 펜'],['펜','3D 펜'],['뉴스포츠','뉴스포츠 공'],['공','뉴스포츠 공'],['조끼','팀 조끼'],['돋보기','돋보기'],['카드','감정 카드'],['보드','보드게임'],['게임','보드게임'],['활동지','활동지 묶음'],['교재','활동지 묶음'],['파일','활동지 묶음'],['실험','과학 실험 꾸러미'],['점토','점토 꾸러미'],['물감','물감 세트'],['미술','미술 재료 꾸러미'],['꾸러미','만들기 재료 꾸러미'],['재료','만들기 재료 꾸러미'],['키트','만들기 재료 꾸러미'],['그림책','영어 그림책'],['책','토론 도서'],['도서','토론 도서'],['악기','리듬 악기'],['스피커','블루투스 스피커'],['안경','보호 안경'],['지도','마을 지도 판'],['인형','손 인형'],['줄넘기','줄넘기'],['온습도','온습도계'],['온도','온습도계'],['소품','연극 소품 상자'],['상자','도예 도구 상자']];
KM_ICO_K.unshift(...[['스파이크','코딩 로봇'],['큐로','코딩 로봇'],['위즈브릭','코딩 로봇'],['오즈','코딩 로봇'],['코드위즈','태블릿'],['노트북','태블릿'],['라우터','블루투스 스피커'],['메이킹','만들기 재료 꾸러미'],['E-Book','영어 그림책'],['맵','마을 지도 판']]);   /* 디지털새싹 교구 이름 */
const kmIco=n=>{ n=String(n||''); const k=KM_ICO_K.find(([w])=>n.includes(w)); return KM_ICO[(k&&k[1])||'도예 도구 상자']||''; };
let SP_KF = 'all', SP_KSORT = 'urgent', SP_KQ = '', SP_KSEL = '', SP_KHL = '', SP_KP = '전체', SP_KED = '', SP_KTOT = '';   /* SP_KTOT = 합계 고치는 칸 「카드|프로그램|교구」(프로그램 비면 공용 교구 전체) */   /* 상태 고르기 · 정렬 · 찾기 · 자세히 볼 수업 · 강조할 수업 · 고른 프로그램 · 교구 고치는 수업 */
const SP_KOPEN = new Set();   /* 펼친 묶음(카드:프로그램). 처음엔 모두 접힘, 프로그램 하나를 고르면 펼침 */
const spDd = d => { const k = dday(d); return k > 0 ? `D-${k}` : k === 0 ? '오늘' : `${-k}일 지남`; };
/* 교구 배송 담당자: 한 명, 설정 > 담당자에서 정함(DB.sp.kitWho). 알림 · 현황 센터에 이 이름이 뜸 */
const spKitWho = () => String(DB.sp?.kitWho || '').trim();
/* 공용 교구: 두 프로그램 이상의 묶음에 같은 이름으로 들어 있는 교구(예: 코드위즈 = 뉴턴 · 다빈치). 실제 재고는 하나라 합계로 봄 */
let SP_SHARED = {}; const spShareCalc = () => SP_SHARED = (() => { const m = {}; SP.P.forEach(p => p.kits.filter(k => k.n !== '@topic').forEach(k => (m[k.n] = m[k.n] || new Set()).add(p.k))); return Object.fromEntries(Object.entries(m).filter(([, v]) => v.size > 1).map(([k, v]) => [k, [...v]])); })();
/* 교구 짝(프로그램별 교구 구성) 직접 고친 것: DB.sp.kitSet[프로그램] = [{n, q:'n1'|'half'|숫자|{주제:규칙,'*':규칙}, back}] → 프로그램 정의에 덮어씀 */
const spKitSet0 = (() => { const o = {}; SP.P.forEach(p => o[p.k] = p.kits.map(k => ({ n: k.n, back: k.back ? 1 : 0, q: typeof k.q === 'function' ? Object.fromEntries([...(p.topics || []).map(t => [t, k.q(t)]), ['*', k.q('')]]) : k.q }))); return JSON.parse(JSON.stringify(o)); })();
const spKitSetApply = () => { const S = DB.sp.kitSet || {}; SP.P.forEach(p => { p.kits = JSON.parse(JSON.stringify(S[p.k] || spKitSet0[p.k])); }); spShareCalc(); };
spKitSetApply();
/* 교구 합계 칸: 공용 교구 합계 + 프로그램별 묶음(접고 펼침). 소모품은 점선 · 「소모」 */
function spKitSum(box, C, empty, CA) {   /* C = 보여 줄 수업, CA = 같은 상태의 모든 프로그램 수업(공용 교구 합계용) */
  if (!C.length) return `<p class="sp-kd">${empty}</p>`;
  const by = {}; C.forEach(c => SP.kitsOf(c).forEach(k => { const g = by[c.prog] = by[c.prog] || { it: {}, cls: new Set() }; g.cls.add(c.id); const it = g.it[k.n] = g.it[k.n] || { q: 0, back: k.back }; it.q += k.q; }));
  const here = new Set(); Object.values(by).forEach(g => Object.keys(g.it).forEach(nm => SP_SHARED[nm] && here.add(nm)));
  const tot = {}; (CA || C).forEach(c => SP.kitsOf(c).forEach(k => { if (!here.has(k.n)) return; const t = tot[k.n] = tot[k.n] || { q: 0, m: {} }; t.q += k.q; t.m[c.prog] = (t.m[c.prog] || 0) + k.q; }));
  const shared = Object.entries(tot).map(([nm, t]) => [nm, { q: t.q, by: Object.entries(t.m) }]).filter(([, t]) => t.by.length > 1);
  const item = (nm, it, pk) => `<li class="${it.back ? '' : 'use'} ${SP_KTOT === `${box}|${pk}|${nm}` ? 'on' : ''}"><button type="button" class="sp-tile" data-kedit="${box}|${pk}|${esc(nm)}" aria-expanded="${SP_KTOT === `${box}|${pk}|${nm}`}" aria-label="${esc(nm)} ${n(it.q)}개 · 수량 고치기"><span>${esc(nm)}${SP_SHARED[nm] ? `<em class="sp-shr" title="${SP_SHARED[nm].map(k => SP.PK[k].n).join(' · ')} 공용">공용</em>` : ''}${it.back ? '' : '<em class="sp-use">소모</em>'}</span><b class="num">${n(it.q)}</b></button></li>`;
  return `${shared.length ? `<div class="sp-kshared"><h3>공용 교구 <small>${SP_KP === '전체' ? '여러 프로그램이 같이 쓰는 교구 · 재고는 합쳐서 봐요' : '다른 프로그램과 같이 쓰는 교구 · 전체 합계'}</small></h3><ul>${shared.map(([nm, t]) =>
      `<li class="${SP_KTOT === `${box}||${nm}` ? 'on' : ''}"><button type="button" class="sp-tile" data-kedit="${box}||${esc(nm)}" aria-expanded="${SP_KTOT === `${box}||${nm}`}" aria-label="${esc(nm)} 전체 ${n(t.q)}개 · 수량 고치기"><span>${esc(nm)}</span><b class="num">${n(t.q)}</b></button><small>${SP_KP !== '전체' ? '전체 · ' : ''}${t.by.sort((x, y) => (y[0] === SP_KP) - (x[0] === SP_KP) || y[1] - x[1]).map(([pk, q]) => `${SP.PK[pk].n} ${q}`).join(' · ')}</small></li>`).join('')}</ul>${SP_KTOT.startsWith(box + '||') ? spTotPanel(CA || C) : ''}</div>` : ''}
   ${SP.P.filter(p => by[p.k]).map(p => { const g = by[p.k], E = Object.entries(g.it).sort((a, b) => (b[1].back - a[1].back) || b[1].q - a[1].q), key = `${box}:${p.k}`, open = SP_KP !== '전체' || SP_KOPEN.has(key) || SP_KTOT.startsWith(`${box}|${p.k}|`), use = E.filter(([, it]) => !it.back).length;
     return `<section class="sp-kgrp ${open ? 'open' : ''}" style="--fc:${SP_PC[p.k]}"><h3><button type="button" class="sp-kfold" data-fold="${key}" aria-expanded="${open}" aria-controls="spkg-${key.replace(':', '-')}">
       <span class="sp-kname">${esc(p.n)}</span><small class="num">${g.cls.size}개 수업 · ${E.length}종${use ? ` (소모 ${use})` : ''}</small><span class="sp-kpeek">${E.slice(0, 3).map(([nm, it]) => `${esc(nm)} ${n(it.q)}`).join(' · ')}${E.length > 3 ? ' …' : ''}</span>${ic('chev')}</button></h3>
       <div class="sp-kbody" id="spkg-${key.replace(':', '-')}"><div><ul class="sp-sum">${E.map(([nm, it]) => item(nm, it, p.k)).join('')}</ul>${SP_KTOT.startsWith(`${box}|${p.k}|`) ? spTotPanel(C) : ''}</div></div></section>`; }).join('')}`;
}
/* 수업 하나의 교구 고치기(표 아래 펼침): 수량 바꾸기 · 빼기(두 번 확인) · 추가 · 자동 수량으로 되돌리기(두 번 확인) */
function spKitEditor(c) {
  const L = SP.kitsOf(c), all = [...new Set([...SP.P.flatMap(p => p.kits.map(k => k.n)), ...Object.keys(DB.sp.stock || {})].filter(x => x !== '@topic'))];
  const st = c.st || {}, k0 = c.kit || {};
  const row = (k, i) => `<li data-i="${i}" data-back="${k.back ? 1 : 0}"><span class="sp-ked-n">${esc(k.n)}</span>
     <button type="button" class="sp-tg sp-kb ${k.back ? '' : 'use'}" data-tb aria-pressed="${!k.back}" aria-label="${esc(k.n)} 반납/소모 바꾸기">${k.back ? '반납' : '소모'}</button>
     <span class="sp-step"><button type="button" class="btn sm ghost" data-q="-1" aria-label="${esc(k.n)} 하나 줄이기">−</button><input type="number" class="st-in s num" min="1" max="999" value="${k.q}" data-n="${esc(k.n)}" aria-label="${esc(k.n)} 수량"><button type="button" class="btn sm ghost" data-q="1" aria-label="${esc(k.n)} 하나 늘리기">+</button></span>
     <button type="button" class="btn sm ghost sp-rm" data-rm aria-label="${esc(k.n)} 빼기">${ic('x')}<span>빼기</span></button></li>`;
  const dt = (id, lb, v, auto, hint) => `<label class="sp-kd2"><span>${lb}</span><input class="st-in" type="date" id="${id}" value="${v || ''}" ${auto ? `data-auto="${auto}"` : ''}><small>${hint}</small></label>`;
  return `<div class="sp-ked" data-ked="${c.id}"><div class="sp-ked-h"><b>${esc(c.sch)} 교구 고치기</b><span class="sp-sub">${c.kit?.items ? '수량을 고친 수업이에요' : `자동 계산 · ${c.n}명 기준`}</span></div>
   <div class="sp-ked-g"><div class="sp-ked-c"><h4>교구 · 수량</h4>
    <ul class="sp-ked-l">${L.map(row).join('') || '<li class="sp-sub">교구가 없어요. 아래에서 추가해 주세요</li>'}</ul>
    <div class="sp-ked-add"><input class="st-in" id="spKAddN" list="spKNames" placeholder="교구 이름" autocomplete="off" aria-label="추가할 교구 이름"><datalist id="spKNames">${all.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
     <input class="st-in s num" id="spKAddQ" type="number" min="1" max="999" value="1" aria-label="추가할 교구 수량">
     <div class="seg" role="group" aria-label="반납 여부"><button type="button" class="seg-b" data-kb="1" aria-pressed="true">반납</button><button type="button" class="seg-b" data-kb="0" aria-pressed="false">소모</button></div>
     <button type="button" class="btn sm" id="spKAdd">${ic('plus')}추가</button></div></div>
   <div class="sp-ked-c"><h4>날짜 · 처리</h4><div class="sp-ked-d">
    ${dt('spKSend', '배송 예정일', SP.sendDue(c), SP.sendAuto(c), `자동 ${spMD(SP.sendAuto(c)) || '-'}${k0.sendAt ? ' · 직접 정함' : ''}`)}
    ${dt('spKBack', '반납 예정일', SP.backDue(c), SP.backAuto(c), `자동 ${spMD(SP.backAuto(c)) || '-'}${k0.backAt ? ' · 직접 정함' : ''}`)}
    ${dt('spKOut', '배송 완료일', st.kout, '', st.kout ? '비우면 배송 전으로' : '아직 안 보냄')}
    ${dt('spKIn', '반납 완료일', st.kin, '', st.kin ? '비우면 반납 전으로' : '아직 안 돌아옴')}
    <label class="sp-nck"><input type="checkbox" id="spKVen" ${k0.vendor ? 'checked' : ''}><span>업체가 바로 배송</span></label>
    <label class="sp-kd2 w"><span>메모</span><input class="st-in" id="spKMemo" value="${esc(k0.memo || '')}" placeholder="예: 큐로 2개 배터리 교체 필요" autocomplete="off"></label></div></div></div>
   <div class="sp-ked-f">${c.kit?.items ? '<button type="button" class="btn sm ghost" id="spKAuto">자동 수량으로 되돌리기</button>' : ''}<span class="sp"></span><button type="button" class="btn sm ghost" id="spKCancel">닫기</button><button type="button" class="btn sm p" id="spKSave">저장</button></div></div>`;
}
/* 두 번 눌러야 되는 단추: 처음엔 빨갛게 「한 번 더 …」, 3초 지나면 원래대로 */
/* 합계 칸 고치기: 합계는 수업별 수량의 합이라 수업마다 고침. 합계 숫자를 바꾸면 차이를 가장 빠른 수업부터 반영 */
function spTotPanel(CL) {
  const [box, pk, nm] = SP_KTOT.split('|'), L = CL.filter(c => (!pk || c.prog === pk) && SP.kitsOf(c).some(k => k.n === nm))
    .sort((a, b) => (box === 'out' ? SP.backDue(a).localeCompare(SP.backDue(b)) : SP.sendDue(a).localeCompare(SP.sendDue(b))));
  const q = c => SP.kitsOf(c).find(k => k.n === nm)?.q || 0, tot = L.reduce((a, c) => a + q(c), 0);
  return `<div class="sp-tot" data-tot><div class="sp-tot-h"><b>${esc(nm)}</b><span class="sp-sub">${box === 'out' ? '학교에 나가 있는' : '보낼'} 수량${pk ? ' · ' + esc(SP.PK[pk].n) : ' · 전체 프로그램'}</span><span class="sp"></span>
    <label class="sp-tot-sum">합계<span class="sp-step"><button type="button" class="btn sm ghost" data-tq="-1" aria-label="합계 하나 줄이기">−</button><input type="number" class="st-in s num" id="spTotN" min="0" max="9999" value="${tot}" aria-label="${esc(nm)} 합계"><button type="button" class="btn sm ghost" data-tq="1" aria-label="합계 하나 늘리기">+</button></span></label></div>
   <p class="sp-sub sp-tot-d">합계를 바꾸면 차이는 가장 빠른 수업부터 반영돼요. 아래에서 수업별로 직접 고쳐도 돼요. 0개면 그 수업에서 빠져요.</p>
   <ul class="sp-ked-l">${L.map(c => `<li data-c="${c.id}" data-q0="${q(c)}"><span class="sp-ked-n">${esc(c.sch)} <small class="sp-sub">${esc(spProg(c).n)} · ${c.n}명 · ${spMD(box === 'out' ? SP.backDue(c) : SP.sendDue(c))} ${box === 'out' ? '반납' : '배송'}</small></span>
     <span class="sp-step"><button type="button" class="btn sm ghost" data-q="-1" aria-label="${esc(c.sch)} 하나 줄이기">−</button><input type="number" class="st-in s num" min="0" max="999" value="${q(c)}" aria-label="${esc(c.sch)} ${esc(nm)} 수량"><button type="button" class="btn sm ghost" data-q="1" aria-label="${esc(c.sch)} 하나 늘리기">+</button></span></li>`).join('')}</ul>
   <div class="sp-ked-f"><span class="sp-sub" id="spTotNote" aria-live="polite"></span><span class="sp"></span><button type="button" class="btn sm ghost" id="spTotX">닫기</button><button type="button" class="btn sm p" id="spTotS">저장</button></div></div>`;
}
function spTotBind(el) {
  const box = $('[data-tot]', el); if (!box) return; const nm = SP_KTOT.split('|')[2];
  const rows = $$('li[data-c]', box), ins = rows.map(li => li.querySelector('input')), T = $('#spTotN', box), note = $('#spTotNote', box);
  const clamp = v => Math.max(0, Math.min(999, Math.round(+v || 0)));
  const sum = () => ins.reduce((a, i) => a + clamp(i.value), 0);
  const paint = () => { T.value = sum(); const ch = rows.filter(li => clamp(li.querySelector('input').value) !== +li.dataset.q0).length, z = ins.filter(i => clamp(i.value) === 0).length;
    rows.forEach(li => li.classList.toggle('chg', clamp(li.querySelector('input').value) !== +li.dataset.q0));
    note.textContent = ch ? `수업 ${ch}곳 바뀜${z ? ` · ${z}곳은 빠짐` : ''}` : ''; };
  const setTot = v => { let d = clamp(v) - sum(), k = 0;   /* 늘리면 첫 수업에, 줄이면 앞 수업부터 0까지 */
    if (d > 0) ins[0].value = clamp(ins[0].value) + d;
    else while (d < 0 && k < ins.length) { const cur = clamp(ins[k].value), take = Math.min(cur, -d); ins[k].value = cur - take; d += take; k++; }
    paint(); };
  $$('[data-q]', box).forEach(b => b.onclick = () => { const i = b.parentNode.querySelector('input'); i.value = clamp(+i.value + +b.dataset.q); paint(); });
  ins.forEach(i => i.oninput = paint);
  $$('[data-tq]', box).forEach(b => b.onclick = () => setTot(clamp(T.value) + +b.dataset.tq));
  T.onchange = () => setTot(T.value); T.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); setTot(T.value); } };
  const close = () => { const k = SP_KTOT; SP_KTOT = ''; VIEWS.kits(el); $(`[data-kedit="${CSS.escape(k)}"]`, el)?.focus(); };
  $('#spTotX', box).onclick = e => rows.some(li => li.classList.contains('chg')) ? spArm(e.currentTarget, '고친 것 버리고 닫기', close) : close();
  const sv = $('#spTotS', box);
  const go = () => { sv.disabled = true; sv.textContent = '저장 중…';
    setTimeout(() => { const prev = []; rows.forEach(li => { const v = clamp(li.querySelector('input').value); if (v === +li.dataset.q0) return; const c = spFind(li.dataset.c);
        c.kit = c.kit || {}; prev.push([c, c.kit.items]); const L = SP.kitsOf(c).map(k => k.n === nm ? { ...k, q: v } : k).filter(k => k.q > 0);
        if (JSON.stringify(L) === JSON.stringify(SP.kitAuto(c))) delete c.kit.items; else c.kit.items = L; });
      save(); SP_KTOT = ''; refresh();
      toastUndo(`${nm} 수량을 고쳤어요(수업 ${prev.length}곳)`, () => { prev.forEach(([c, it]) => { if (it) c.kit.items = it; else delete c.kit.items; }); save(); refresh(); }); }, 300); };
  sv.onclick = () => { if (!rows.some(li => li.classList.contains('chg'))) { toast('바뀐 것이 없어요'); return close(); }
    if (ins.some(i => clamp(i.value) === 0)) return spArm(sv, '0개 수업은 빠져요 · 한 번 더 누르면 저장', go); go(); };
  paint();
}
function spArm(b, msg, go) {
  if (b.dataset.arm) { clearTimeout(+b.dataset.arm); delete b.dataset.arm; b.classList.remove('arm'); return go(); }
  const html = b.innerHTML; b.classList.add('arm'); b.innerHTML = msg;
  b.dataset.arm = setTimeout(() => { delete b.dataset.arm; b.classList.remove('arm'); b.innerHTML = html; }, 3000);
}
function spKitEditBind(el, c) {
  const box = $(`[data-ked="${c.id}"]`, el); if (!box) return;
  let dirty = false; const mark = () => { dirty = true; };
  const rows = () => $$('.sp-ked-l li[data-i]', box);
  const wireRow = li => { $$('[data-q]', li).forEach(b => b.onclick = () => { const i = li.querySelector('input'); i.value = Math.max(1, Math.min(999, (+i.value || 0) + +b.dataset.q)); mark(); });
    li.querySelector('input').oninput = mark;
    const tb = li.querySelector('[data-tb]'); tb.onclick = () => { const bk = li.dataset.back !== '1'; li.dataset.back = bk ? 1 : 0; tb.textContent = bk ? '반납' : '소모'; tb.setAttribute('aria-pressed', String(!bk)); tb.classList.toggle('use', !bk); mark(); };
    const rb = li.querySelector('[data-rm]'); rb.onclick = () => spArm(rb, '한 번 더 누르면 빼요', () => { li.classList.add('gone'); setTimeout(() => li.remove(), UI.calm ? 0 : 180); mark(); }); };
  rows().forEach(wireRow);
  $$('.sp-ked-d input', box).forEach(i => i.addEventListener('input', mark));
  let back = true; $$('[data-kb]', box).forEach(b => b.onclick = () => { back = b.dataset.kb === '1'; $$('[data-kb]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  $('#spKAdd', box).onclick = () => {
    const nm = $('#spKAddN', box).value.trim(), q = Math.max(1, Math.min(999, +$('#spKAddQ', box).value || 0));
    if (!nm) { toast('교구 이름을 넣어 주세요'); $('#spKAddN', box).focus(); return; }
    const same = rows().find(li => li.querySelector('input').dataset.n === nm);
    if (same) { const i = same.querySelector('input'); i.value = Math.min(999, +i.value + q); toast(`${nm}이(가) 이미 있어 수량을 더했어요`); }
    else { const ul = $('.sp-ked-l', box); ul.querySelector('li:not([data-i])')?.remove();
      ul.insertAdjacentHTML('beforeend', `<li data-i="new" data-back="${back ? 1 : 0}" class="add"><span class="sp-ked-n">${esc(nm)}</span><button type="button" class="sp-tg sp-kb ${back ? '' : 'use'}" data-tb aria-pressed="${!back}" aria-label="${esc(nm)} 반납/소모 바꾸기">${back ? '반납' : '소모'}</button><span class="sp-step"><button type="button" class="btn sm ghost" data-q="-1" aria-label="${esc(nm)} 하나 줄이기">−</button><input type="number" class="st-in s num" min="1" max="999" value="${q}" data-n="${esc(nm)}" aria-label="${esc(nm)} 수량"><button type="button" class="btn sm ghost" data-q="1" aria-label="${esc(nm)} 하나 늘리기">+</button></span><button type="button" class="btn sm ghost sp-rm" data-rm aria-label="${esc(nm)} 빼기">${ic('x')}<span>빼기</span></button></li>`);
      wireRow(ul.lastElementChild); }
    $('#spKAddN', box).value = ''; $('#spKAddQ', box).value = 1; $('#spKAddN', box).focus(); mark();
  };
  const close = () => { SP_KED = ''; VIEWS.kits(el); $(`tr[data-kid="${c.id}"] [data-ke]`, el)?.focus(); };
  $('#spKCancel', box).onclick = e => dirty ? spArm(e.currentTarget, '고친 것 버리고 닫기', close) : close();
  const au = $('#spKAuto', box); if (au) au.onclick = () => spArm(au, '한 번 더 누르면 자동 수량으로 바꿔요', () => { au.disabled = true; setTimeout(() => { delete c.kit.items; save(`${c.sch} 교구를 자동 수량으로 되돌렸어요`); SP_KED = ''; refresh(); }, 250); });
  const sv = $('#spKSave', box);
  const go = () => { sv.disabled = true; sv.textContent = '저장 중…';
    const L = rows().map(li => ({ n: li.querySelector('input').dataset.n, q: Math.max(1, Math.min(999, +li.querySelector('input').value || 1)), back: li.dataset.back === '1' }));
    const v = id => $('#' + id, box).value;
    setTimeout(() => { const prev = JSON.parse(JSON.stringify({ kit: c.kit || {}, st: c.st || {} }));
      c.kit = c.kit || {}; c.st = c.st || {};
      const auto = SP.kitAuto(c); if (JSON.stringify(L) === JSON.stringify(auto)) delete c.kit.items; else c.kit.items = L;
      const sd = v('spKSend'), bd = v('spKBack'); if (sd && sd !== SP.sendAuto(c)) c.kit.sendAt = sd; else delete c.kit.sendAt; if (bd && bd !== SP.backAuto(c)) c.kit.backAt = bd; else delete c.kit.backAt;
      ['kout', 'kin'].forEach((k, i) => { const x = v(i ? 'spKIn' : 'spKOut'); if (x) { if (c.st[k] !== x) spSetBy(c, k, spByMe()); c.st[k] = x; } else { delete c.st[k]; spSetBy(c, k, ''); } });
      if (c.st.kin && !c.st.kout) c.st.kout = c.st.kin;   /* 반납만 있고 배송이 없으면 배송도 같은 날로 */
      if ($('#spKVen', box).checked) c.kit.vendor = true; else delete c.kit.vendor;
      const m = v('spKMemo').trim(); if (m) c.kit.memo = m; else delete c.kit.memo;
      save(); SP_KED = ''; SP_KSEL = c.id; if (SP_KF !== 'all' && spKnS(c) !== SP_KF) SP_KF = 'all';
      SP_KHL = c.id; refresh();
      toastUndo(`${c.sch} 교구를 고쳤어요`, () => { c.kit = prev.kit; c.st = prev.st; save(); refresh(); }); }, 300); };
  sv.onclick = () => { if (!dirty) { toast('바뀐 것이 없어요'); return close(); }
    const undo = (c.st?.kout && !$('#spKOut', box).value) || (c.st?.kin && !$('#spKIn', box).value);
    if (undo) return spArm(sv, '배송 · 반납 완료가 지워져요 · 한 번 더 누르면 저장', go); go(); };
}
VIEWS.kits = (el) => {
  if (SP_KV === 'stock') return spStockView(el);
  if (SP_KV === 'set') return spKitSetView(el);
  /* 배송 · 반납 — ANCHOR늘봄총괄센터 교구 관리 모양: 그림 카드 4개 → 알림 띠 → 고르기 → 수업 한 줄 목록(누르면 오른쪽에 자세히) */
  const today = spToday(), ALL = DB.sp.cls.filter(c => SP.kitsOf(c).length || c.kit?.items), C = spKnCount(ALL), who = spKitWho();
  if (SP_KP !== '전체' && !SP.PK[SP_KP]) SP_KP = '전체';
  const q = SP_KQ.trim(), UR = { late: 0, todo: 1, out: 2, done: 3 };
  const L = ALL.filter(c => (SP_KF === 'all' || spKnS(c) === SP_KF) && (SP_KP === '전체' || c.prog === SP_KP) && (!q || `${c.sch} ${spProg(c).n} ${c.area} ${c.topic || ''}`.includes(q)));
  const due = c => { const s = spKnS(c); return s === 'todo' ? SP.sendDue(c) : s === 'done' ? '9' : SP.backDue(c); };
  if (SP_KSORT === 'prog') L.sort((a, b) => SP.P.indexOf(SP.PK[a.prog]) - SP.P.indexOf(SP.PK[b.prog]) || due(a).localeCompare(due(b)));
  else if (SP_KSORT === 'name') L.sort((a, b) => a.sch.localeCompare(b.sch, 'ko'));
  else L.sort((a, b) => UR[spKnS(a)] - UR[spKnS(b)] || due(a).localeCompare(due(b)));
  const sel = spFind(SP_KSEL); if (!sel || !ALL.includes(sel)) SP_KSEL = '';
  const short = spKnShort(), sendLate = ALL.filter(c => spKnS(c) === 'todo' && SP.sendDue(c) < today).length;
  const card = (k, t, sub) => `<button type="button" class="kn-k ${k} ${SP_KF === k ? 'kn-on' : ''}" data-go="${k}" aria-pressed="${SP_KF === k}"><span class="kn-kt">${t}</span><b class="num">${C[k]}<small>건</small></b><span class="kn-ks">${sub}</span>${KM_ART[k]}</button>`;
  const inTab = { prep: c => !c.st?.kout, out: c => c.st?.kout && !c.st?.kin };
  const G = { prep: ALL.filter(c => inTab.prep(c) && (SP_KP === '전체' || c.prog === SP_KP)), out: ALL.filter(c => inTab.out(c) && (SP_KP === '전체' || c.prog === SP_KP)) };
  const anyOpen = box => SP.P.some(p => SP_KOPEN.has(`${box}:${p.k}`));
  const foldAll = box => SP_KP === '전체' ? `<button type="button" class="btn sm ghost sp-fall" data-fall="${box}">${anyOpen(box) ? '모두 접기' : '모두 펼치기'}</button>` : '';
  el.innerHTML = `<div class="kn sp-kn">${spKvSeg(C.todo + C.late, short.length)}
   <section class="kn-kpi" aria-label="교구 배송 · 반납 요약">${card('todo', '배송할 차례', '학교로 보낼 교구')}${card('out', '학교에 있음', '수업이 끝나면 돌려받음')}${card('late', '반납할 차례', '수업이 끝났는데 아직')}${card('done', '끝남', '돌려받거나 다 씀')}</section>
   <div class="kn-al">${short.length ? `<p class="kn-a bad"><span><b>모자란 교구</b> ${short.slice(0, 3).map(s => `${esc(s.n)} ${s.short}개`).join(', ')}${short.length > 3 ? ` 외 ${short.length - 3}종` : ''}</span><button type="button" class="btn" data-kv="stock">재고 보기</button></p>` : ''}
    ${sendLate ? `<p class="kn-a bad"><span><b>배송 예정일 지남 ${sendLate}건</b> 「배송 완료」 전이에요</span><button type="button" class="btn" data-go="todo">보기</button></p>` : ''}
    <p class="kn-a"><span><b>배송 담당</b> ${who ? esc(who) : '아직 정하지 않았어요 · 새싹 매니저가 이 사람에게 배송 알림을 보내요'}</span><button type="button" class="btn" id="spKWho">${who ? '바꾸기' : '설정에서 정하기'}</button></p></div>
   <div class="kn-bar"><div class="seg kn-f" role="group" aria-label="상태로 고르기">${[['all', '모두', ALL.length], ['todo', '배송할 차례', C.todo], ['out', '학교에 있음', C.out], ['late', '반납할 차례', C.late], ['done', '끝남', C.done]].map(([k, l, n]) => `<button type="button" class="seg-b" data-f="${k}" aria-pressed="${SP_KF === k}">${l}<span class="num">${n}</span></button>`).join('')}</div>
    <select class="kn-sel" id="spKnP" aria-label="프로그램으로 고르기"><option value="전체">모든 프로그램</option>${SP.P.filter(p => p.kits.length).map(p => `<option value="${p.k}" ${SP_KP === p.k ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select>
    <select class="kn-sel" id="spKnSort" aria-label="정렬">${[['urgent', '급한 순'], ['prog', '프로그램 순'], ['name', '학교 이름 순']].map(([k, l]) => `<option value="${k}" ${SP_KSORT === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <label class="kn-q"><span class="sr">학교 · 프로그램 찾기</span>${ic('search')}<input id="spKnQ" type="search" placeholder="학교, 프로그램 찾기…" value="${esc(SP_KQ)}" autocomplete="off"></label></div>
   <p class="kn-cnt">모두 <b class="num">${L.length}</b>건</p>
   ${L.length ? `<div class="kn-lw ${sel ? 'open' : ''}"><div class="kn-list">${L.map(spKnRow).join('')}</div>${sel ? spKnPanel(sel) : ''}</div>` : `<p class="kn-empty">${ALL.length ? '조건에 맞는 수업이 없어요' : '교구가 있는 수업이 아직 없어요'}</p>`}
   <details class="kn-tot"${SP_KTOT ? ' open' : ''}><summary><b>교구 합계</b><span>보낼 교구 · 학교에 나가 있는 교구를 프로그램별로 모아 보고, 합계에서 바로 고쳐요</span></summary>
    <div class="sp-krow">
     <section class="card"><div class="card-h"><h2>보낼 교구</h2><span class="sp"></span><span class="pill mute">${G.prep.length}개 수업</span>${foldAll('prep')}</div>${spKitSum('prep', G.prep, '보낼 교구가 없어요', ALL.filter(inTab.prep))}</section>
     <section class="card"><div class="card-h"><h2>학교에 나가 있는 교구</h2><span class="sp"></span><span class="pill mute">${G.out.length}개 수업</span>${foldAll('out')}</div>${spKitSum('out', G.out, '나가 있는 교구가 없어요', ALL.filter(inTab.out))}<p class="sp-knote">소모품은 「반납 완료」를 누르면 목록에서 정리돼요(돌려받지 않음).</p></section></div></details>
   <p class="sp-demo">배송 예정일은 수업 시작 7일 전, 반납 예정일은 수업 끝난 다음 날로 자동으로 잡혀요. 배송 · 반납 완료를 누르면 그 수업의 진행 단계도 함께 끝나요. 교구 수량은 인원으로 자동 계산하고, 「교구 고치기」로 수업마다 바꿀 수 있어요.</p></div>`;
  $$('[data-kv]', el).forEach(b => b.onclick = () => spKvGo(el, b.dataset.kv));
  $$('[data-go]', el).forEach(b => b.onclick = () => { SP_KF = SP_KF === b.dataset.go && b.classList.contains('kn-k') ? 'all' : b.dataset.go; SP_KSEL = ''; SP_KED = ''; VIEWS.kits(el); $(`.kn-k[data-go="${b.dataset.go}"]`, el)?.focus(); });
  $$('[data-f]', el).forEach(b => b.onclick = () => { SP_KF = b.dataset.f; SP_KSEL = ''; SP_KED = ''; VIEWS.kits(el); $(`[data-f="${SP_KF}"]`, el)?.focus(); });
  $('#spKnP', el).onchange = e => { SP_KP = e.target.value; SP_KSEL = ''; SP_KED = ''; SP_KTOT = ''; VIEWS.kits(el); $('#spKnP', el)?.focus(); };
  $('#spKnSort', el).onchange = e => { SP_KSORT = e.target.value; VIEWS.kits(el); $('#spKnSort', el)?.focus(); };
  const qi = $('#spKnQ', el); let qt; qi.oninput = () => { clearTimeout(qt); qt = setTimeout(() => { SP_KQ = qi.value; const at = qi.selectionStart; VIEWS.kits(el); const n = $('#spKnQ', el); n.focus(); n.setSelectionRange(at, at); }, 220); };
  const pick = id => { SP_KSEL = SP_KSEL === id ? '' : id; SP_KED = ''; VIEWS.kits(el); const p = $('#spKnX', el);
    if (p) { if (matchMedia('(max-width:1180px)').matches) p.scrollIntoView({ block: 'start', behavior: UI.calm ? 'auto' : 'smooth' }); p.querySelector('#spKnXClose')?.focus({ preventScroll: true }); } else $(`.kn-r[data-kid="${id}"]`, el)?.focus(); };
  $$('.kn-r', el).forEach(r => { r.onclick = () => pick(r.dataset.kid); r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(r.dataset.kid); } }; });
  const xc = $('#spKnXClose', el); if (xc) xc.onclick = () => { const id = SP_KSEL; SP_KSEL = ''; SP_KED = ''; VIEWS.kits(el); $(`.kn-r[data-kid="${id}"]`, el)?.focus(); };
  /* 접고 펼치기(교구 합계): 다시 그리지 않고 칸만 여닫음 */
  $$('[data-fold]', el).forEach(b => b.onclick = () => { const g = b.closest('.sp-kgrp'), on = !g.classList.contains('open'); g.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on));
    if (SP_KP === '전체') { on ? SP_KOPEN.add(b.dataset.fold) : SP_KOPEN.delete(b.dataset.fold); const box = b.dataset.fold.split(':')[0], fa = $(`[data-fall="${box}"]`, el); if (fa) fa.textContent = anyOpen(box) ? '모두 접기' : '모두 펼치기'; } });
  $$('[data-fall]', el).forEach(b => b.onclick = () => { const box = b.dataset.fall, on = !anyOpen(box);
    $$(`[data-fold^="${box}:"]`, el).forEach(f => { f.closest('.sp-kgrp').classList.toggle('open', on); f.setAttribute('aria-expanded', String(on)); on ? SP_KOPEN.add(f.dataset.fold) : SP_KOPEN.delete(f.dataset.fold); });
    b.textContent = on ? '모두 접기' : '모두 펼치기'; });
  $$('[data-kk]', el).forEach(b => b.onclick = () => { const c = spFind(b.dataset.id), K = SP.kitsOf(c), bk = K.filter(k => k.back), use = K.filter(k => !k.back);
    if (b.dataset.kk === 'kout' && !c.kit?.who && who) { c.kit = c.kit || {}; c.kit.who = who; }   /* 누가 보냈는지 기록(그때의 배송 담당) */
    spMark(c, b.dataset.kk, b, null, b.dataset.kk === 'kin' ? `${c.sch} 반납 완료${bk.length ? ' · ' + bk.map(k => `${k.n} ${k.q}`).join(', ') : ''}${use.length ? ` · 소모품 ${use.length}종 정리` : ''}` : `${c.sch} 교구 배송 완료`); });
  $$('[data-ke]', el).forEach(b => b.onclick = () => { SP_KED = SP_KED === b.dataset.ke ? '' : b.dataset.ke; SP_KTOT = ''; VIEWS.kits(el); const box = $(`[data-ked="${SP_KED}"]`, el);
    if (box) { box.querySelector('input')?.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest', behavior: UI.calm ? 'auto' : 'smooth' }); } else $(`[data-ke="${b.dataset.ke}"]`, el)?.focus(); });
  if (SP_KED) { const c = spFind(SP_KED); if (c) spKitEditBind(el, c); }
  $$('[data-kedit]', el).forEach(b => b.onclick = () => { SP_KTOT = SP_KTOT === b.dataset.kedit ? '' : b.dataset.kedit; SP_KED = ''; const k = b.dataset.kedit; VIEWS.kits(el);
    const p = $('[data-tot]', el); if (p) { p.querySelector('#spTotN')?.focus({ preventScroll: true }); p.scrollIntoView({ block: 'nearest', behavior: UI.calm ? 'auto' : 'smooth' }); } else $(`[data-kedit="${CSS.escape(k)}"]`, el)?.focus(); });
  spTotBind(el);
  $('#spKWho', el).onclick = () => { SET.tab = 'staff'; SET.d = null; location.hash = 'set'; };
  if (SP_KHL) { const r = $(`.kn-r[data-kid="${SP_KHL}"]`, el); if (r) { r.scrollIntoView({ block: 'center', behavior: UI.calm ? 'auto' : 'smooth' }); r.focus({ preventScroll: true }); } SP_KHL = ''; }
};
/* 교구 상태(보기용): 배송할 차례 · 학교에 있음 · 반납할 차례(반납 예정일이 됨) · 끝남 */
const spKnS = c => !c.st?.kout ? 'todo' : c.st?.kin ? 'done' : SP.backDue(c) <= spToday() ? 'late' : 'out';
const SP_KNL = { todo: '배송할 차례', out: '학교에 있음', late: '반납할 차례', done: '끝남' };
const spKnCount = A => { const C = { todo: 0, out: 0, late: 0, done: 0 }; A.forEach(c => C[spKnS(c)]++); return C; };
/* 모자란 교구: 처음 보유 수를 적은 교구만(반납 교구 = 보유 − 나가 있음, 소모품 = 보유 − 이미 보냄) 보낼 수보다 적으면 */
const spKnShort = () => { const S = DB.sp.stock || {}; return spStockRows().map(r => { const own = S[r.n]; if (own == null || own === '') return null; const left = r.back ? +own - r.out : +own - r.gone; return { ...r, short: r.send - left }; }).filter(r => r && r.short > 0).sort((a, b) => b.short - a.short); };
function spKnRow(c) {
  const s = spKnS(c), K = SP.kitsOf(c), p = spProg(c), sd = SP.sendDue(c), bd = SP.backDue(c);
  const d = s === 'todo' ? dday(sd) : dday(bd);
  const due = s === 'todo' ? (d > 0 ? `배송 D-${d}` : d === 0 ? '오늘 배송' : `배송 ${-d}일 지남`) : s === 'out' ? (d > 0 ? `반납 D-${d}` : '오늘 반납') : s === 'late' ? (d === 0 ? '오늘 반납' : `반납 ${-d}일 지남`) : `반납 ${spMD(c.st.kin)}`;
  const chips = K.map(k => `<span class="kn-ch ${k.back ? '' : 'use'}" title="${esc(k.n)}${k.back ? '' : ' (소모품)'}">${kmIco(k.n)}<b class="num">${k.q}</b></span>`).join('');
  return `<article class="kn-r ${s} ${SP_KSEL === c.id ? 'kn-on' : ''} ${s === 'todo' && d < 0 ? 'over' : ''}" data-kid="${c.id}" tabindex="0" role="button" aria-pressed="${SP_KSEL === c.id}" aria-label="${esc(c.sch)} ${esc(p.n)} ${SP_KNL[s]} ${due} 자세히" style="--fc:${SP_PC[c.prog] || '#8E968F'}">
   <span class="kn-av" aria-hidden="true">${esc((c.sch || '?').slice(0, 1))}</span>
   <span class="kn-who"><b>${esc(c.sch)}</b><small>${esc(c.area || '')} · ${c.n}명</small></span>
   <span class="kn-pg"><b>${esc(p.n)}</b><small>${spMD(c.start)} ~ ${spMD(c.end)}${c.topic ? ` · ${esc(c.topic)}` : ''}</small></span>
   <span class="kn-chs">${chips || '<em class="kn-none">교구 없음</em>'}</span>
   <span class="kn-st"><em class="kn-pill ${s}">${SP_KNL[s]}</em><b class="kn-due ${s} ${s === 'todo' && d < 0 ? 'late' : ''}">${due}</b></span></article>`;
}
/* 오른쪽 자세히: 보낼 · 돌려받을 교구, 예정일, 처리 단추, 교구 고치기(이 칸 안에서 펼침) */
function spKnPanel(c) {
  const s = spKnS(c), K = SP.kitsOf(c), p = spProg(c), sd = SP.sendDue(c), bd = SP.backDue(c), B = K.filter(k => k.back), U = K.filter(k => !k.back), k0 = c.kit || {};
  const it = k => `<div class="kn-it"><span class="kn-ic">${kmIco(k.n)}</span><span class="kn-in"><b>${esc(k.n)}</b><small>${k.back ? '반납 교구' : '소모품 · 돌려받지 않음'}${SP_SHARED[k.n] ? ' · 공용' : ''}</small></span><b class="kn-iq num">${k.q}<small>개</small></b></div>`;
  const head = s === 'todo' ? '보낼 교구' : s === 'done' ? '보낸 교구' : '학교에 있는 교구';
  const dates = `<dl class="kn-dt"><div><dt>배송</dt><dd class="num">${c.st?.kout ? `${spMD(c.st.kout)} 보냄${k0.who ? ` · ${esc(k0.who)}` : ''}` : `${spMD(sd)} 예정 · ${spDd(sd)}`}</dd></div><div><dt>반납</dt><dd class="num">${c.st?.kin ? `${spMD(c.st.kin)} 돌아옴` : `${spMD(bd)} 예정${c.st?.kout ? ' · ' + spDd(bd) : ''}`}</dd></div></dl>`;
  const tags = [k0.items ? '수량 고침' : '', k0.sendAt || k0.backAt ? '날짜 직접 정함' : '', k0.vendor ? '업체가 바로 배송' : ''].filter(Boolean);
  const act = s === 'todo' ? `<button type="button" class="btn p" data-kk="kout" data-id="${c.id}">배송 완료</button>` : s === 'out' || s === 'late' ? `<button type="button" class="btn p" data-kk="kin" data-id="${c.id}">반납 완료</button>` : '';
  return `<aside class="kn-p" id="spKnX" aria-labelledby="spKnXT" style="--fc:${SP_PC[c.prog] || '#8E968F'}">
   <header><span class="kn-av" aria-hidden="true">${esc((c.sch || '?').slice(0, 1))}</span><div><b id="spKnXT">${esc(c.sch)}</b><em class="kn-pill ${s}">${SP_KNL[s]}</em></div><button type="button" class="btn sm" id="spKnXClose">닫기</button></header>
   <div class="kn-pp"><b>${esc(p.n)}${c.topic ? ` · ${esc(c.topic)}` : ''}</b><small>${esc(c.area || '')} · ${c.n}명 · ${spMD(c.start)} ~ ${spMD(c.end)}</small></div>
   ${SP_KED === c.id ? spKitEditor(c) : `<h3>${head}</h3><div class="kn-pi">${(s === 'done' ? B : K).map(it).join('') || '<p class="kn-pe">교구가 없어요</p>'}</div>
   ${s === 'done' && U.length ? `<p class="kn-pu">다 쓴 소모품 ${U.map(k => `${esc(k.n)} ${k.q}개`).join(', ')}</p>` : ''}
   ${dates}${tags.length || k0.memo ? `<p class="kn-tags">${tags.map(t => `<span class="pill data">${t}</span>`).join('')}${k0.memo ? `<span class="kn-memo">${esc(k0.memo)}</span>` : ''}</p>` : ''}`}
   ${SP_KED === c.id ? '' : `<footer><button type="button" class="btn ghost" data-ke="${c.id}">${ic('edit')}교구 고치기</button><span class="sp"></span>${act}</footer>`}</aside>`;
}
/* ───────── 전체 교구(재고) — 처음 보유 수를 적어 두면 보낼 · 나가 있는 · 남은 수를 자동으로 셈 (사용자 요청 12-17) ─────────
   DB.sp.stock = { 교구 이름: 처음 보유 수 }. 반납 교구: 창고에 남은 = 보유 − 학교에 나가 있는, 보낸 뒤 남는 = 남은 − 보낼.
   소모품: 창고에 남은 = 보유 − 이미 보낸(반납 완료 포함, 돌아오지 않음), 보낸 뒤 남는 = 남은 − 보낼. 공용 교구는 프로그램을 합쳐서 셈 */
let SP_KV = 'ship', SP_STK = null, SP_KSF = 'all';   /* 교구 관리 보기(배송 · 반납 / 전체 교구), 저장 전에 고친 보유 수 */
const spKvSeg = (nShip, nShort) => { if (nShip == null) { const A = DB.sp.cls.filter(c => SP.kitsOf(c).length || c.kit?.items), C = spKnCount(A); nShip = C.todo + C.late; nShort = spKnShort().length; }
  return `<div class="kn-hd"><span class="sp"></span><div class="kn-tabs" role="tablist" aria-label="교구 관리 보기">${[['ship', '배송 · 반납', nShip], ['stock', '재고', nShort], ['set', '교구 구성', 0]].map(([k, l, n]) => `<button type="button" role="tab" data-kv="${k}" aria-selected="${SP_KV === k}">${l}${n ? `<em class="num">${n}</em>` : ''}</button>`).join('')}</div></div>`; };
function spStockRows() {
  const M = {}, add = (nm, back, pk) => { const r = M[nm] = M[nm] || { n: nm, back, P: new Set(), send: 0, out: 0, gone: 0 }; if (pk) r.P.add(pk); if (!back) r.back = false; return r; };
  SP.P.forEach(p => p.kits.filter(k => k.n !== '@topic').forEach(k => add(k.n, !!k.back, p.k)));
  DB.sp.cls.forEach(c => SP.kitsOf(c).forEach(k => { const r = add(k.n, k.back, c.prog), st = c.st || {};
    if (!st.kout) r.send += k.q; else if (!st.kin) r.out += k.q; if (st.kout && !k.back) r.gone += k.q; }));
  Object.keys(DB.sp.stock || {}).forEach(nm => M[nm] || add(nm, true));
  return Object.values(M).map(r => ({ ...r, P: [...r.P] }));
}
/* 전체 교구 한 줄 고치기: 이름 바꾸기 · 반납/소모 바꾸기 · 목록에서 지우기(교구 짝 · 진행 중 수업에 없을 때만) */
let SP_SE = '';
function spRenameKit(a, b, back) {   /* 교구 짝 · 아직 반납 전 수업 · 보유 수에 같이 반영 */
  if (!DB.sp.kitSet) DB.sp.kitSet = JSON.parse(JSON.stringify(Object.fromEntries(SP.P.map(p => [p.k, spKitSet0[p.k]]))));
  Object.values(DB.sp.kitSet).forEach(L => L.forEach(k => { if (k.n === a) { k.n = b; if (back != null) k.back = back ? 1 : 0; } }));
  DB.sp.cls.forEach(c => { if (c.st?.kin) return; if (!c.kit?.items && SP.kitsOf(c).some(k => k.n === a)) { c.kit = c.kit || {}; if (c.st?.kout) c.kit.items = SP.kitsOf(c); }
    (c.kit?.items || []).forEach(k => { if (k.n === a) { k.n = b; if (back != null) k.back = !!back; } }); });
  const S = DB.sp.stock || {}; if (a !== b && a in S) { S[b] = (S[b] || 0) + S[a]; delete S[a]; }
  spKitSetApply();
}
function spStockEditBind(el, r) {
  const box = $('.sp-sed', el); if (!box || !r) return; let back = r.back;
  $$('[data-seb]', box).forEach(b => b.onclick = () => { back = b.dataset.seb === '1'; $$('[data-seb]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  const close = () => { SP_SE = ''; VIEWS.kits(el); $(`[data-se="${CSS.escape(r.n)}"]`, el)?.focus(); };
  $('#spSeX', box).onclick = close;
  const sv = $('#spSeS', box);
  const go = () => { const nm = $('#spSeN', box).value.trim(); sv.disabled = true; sv.textContent = '저장 중…';
    setTimeout(() => { const snap = JSON.stringify({ set: DB.sp.kitSet || null, cls: DB.sp.cls.map(c => c.kit || null), stock: DB.sp.stock || {} });
      spRenameKit(r.n, nm, back); save(); SP_SE = ''; refresh();
      toastUndo(`${r.n}${nm !== r.n ? ` → ${nm}` : ''} 고쳤어요`, () => { const o = JSON.parse(snap); if (o.set) DB.sp.kitSet = o.set; else delete DB.sp.kitSet; DB.sp.cls.forEach((c, i) => { if (o.cls[i]) c.kit = o.cls[i]; else delete c.kit; }); DB.sp.stock = o.stock; spKitSetApply(); save(); refresh(); }); }, 300); };
  sv.onclick = () => { const nm = $('#spSeN', box).value.trim();
    if (!nm) { toast('교구 이름을 넣어 주세요'); $('#spSeN', box).focus(); return; }
    if (nm === r.n && back === r.back) { toast('바뀐 것이 없어요'); return close(); }
    spArm(sv, nm !== r.n ? `「${esc(nm)}」(으)로 바꿔요 · 한 번 더 누르면 저장` : '구분을 바꿔요 · 한 번 더 누르면 저장', go); };
  const del = $('#spSeDel', box); del.onclick = () => {
    const inSet = SP.P.filter(p => p.kits.some(k => k.n === r.n)).map(p => p.n), busy = r.send + r.out;
    if (inSet.length) { toast(`${inSet.join(' · ')} 교구 짝에 들어 있어요. 「교구 짝」에서 먼저 빼 주세요`); return; }
    if (busy) { toast('보낼 교구나 학교에 나가 있는 교구가 있어 지울 수 없어요'); return; }
    spArm(del, '한 번 더 누르면 지워요', () => { const prev = DB.sp.stock?.[r.n]; if (DB.sp.stock) delete DB.sp.stock[r.n]; save(); SP_SE = ''; refresh();
      toastUndo(`${r.n}을(를) 목록에서 지웠어요`, () => { if (prev != null) { DB.sp.stock = DB.sp.stock || {}; DB.sp.stock[r.n] = prev; } save(); refresh(); }); }); };
}
/* ───────── 전체 교구: 한눈에 보는 카드(추이 · 원형 두 개 · 주별 막대) + 교구 카드 (사용자 12-22 참고 이미지) ───────── */
const spAddD = (d, k) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + k); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const spMon = d => { const t = new Date(d + 'T00:00:00'), w = (t.getDay() + 6) % 7; return spAddD(d, -w); };   /* 그 주 월요일 */
/* 원형 그래프(SVG). S = [[이름, 값, 색]] */
function spDonutSvg(S, mid, sub) {
  const T = S.reduce((a, s) => a + s[1], 0) || 1, R = 15.9155; let o = 25;
  return `<svg viewBox="0 0 42 42" class="sp-dn" role="img" aria-label="${esc(S.map(s => `${s[0]} ${s[1]}`).join(', '))}"><circle cx="21" cy="21" r="${R}" fill="none" stroke="#EEF0F4" stroke-width="6"/>
   ${S.filter(s => s[1] > 0).map(s => { const p = s[1] / T * 100, d = `<circle cx="21" cy="21" r="${R}" fill="none" stroke="${s[2]}" stroke-width="6" stroke-dasharray="${Math.max(0, p - .6)} ${100 - Math.max(0, p - .6)}" stroke-dashoffset="${o}" pathLength="100"/>`; o -= p; return d; }).join('')}
   <text x="21" y="21" text-anchor="middle" class="m">${esc(mid)}</text><text x="21" y="26.5" text-anchor="middle" class="s">${esc(sub)}</text></svg>`;
}
function spStockView(el) {
  DB.sp.stock = DB.sp.stock || {}; const S0 = DB.sp.stock, S = SP_STK || S0;
  const all = spStockRows(), L0 = all.filter(r => SP_KP === '전체' || r.P.includes(SP_KP));
  const calc = r => { const have = S[r.n], has = have !== undefined && have !== '' && have !== null, left = has ? +have - (r.back ? r.out : r.gone) : null; return { has, have: has ? +have : null, left, after: has ? left - r.send : null }; };
  const short = all.filter(r => { const x = calc(r); return x.has && x.after < 0; }), none = all.filter(r => !calc(r).has && (r.send || r.out));
  const isShort = r => { const x = calc(r); return x.has && x.after < 0; }, L = L0.filter(r => SP_KSF === 'all' || (SP_KSF === 'back' ? r.back : SP_KSF === 'cons' ? !r.back : isShort(r)));
  /* 재고 판(ANCHOR 모양): 반납 교구 기준 창고에 있음 · 학교에 있음 · 모자람 */
  const BK = all.filter(r => r.back), BH = BK.filter(r => calc(r).has), own = BH.reduce((a, r) => a + calc(r).have, 0), left = BH.reduce((a, r) => a + Math.max(0, calc(r).left), 0), away = BK.reduce((a, r) => a + r.out, 0), lack = short.reduce((a, r) => a - calc(r).after, 0);
  const base = Math.max(1, own, left + away), pt = v => { const x = v / base * 100; return x > 0 && x < 1 ? '1% 미만' : Math.round(x) + '%'; };
  const sb = (k, t, v, art, em) => `<div class="kn-sb ${k}"><span><small>${t}</small><b class="num">${n(v)}<i>개</i></b><em>${em}</em></span>${art}<span class="kn-bar2" aria-hidden="true"><i style="width:${Math.min(100, v / base * 100).toFixed(1)}%"></i></span></div>`;
  const late = DB.sp.cls.filter(c => (SP.kitsOf(c).length || c.kit?.items) && spKnS(c) === 'late').length;
  const hero = `<section class="kn-hero" aria-label="재고 요약"><div class="kn-hh"><span><small>반납 교구 ${BK.length}종</small><b class="num">${n(own)}<i>개</i></b><em>${BK.length - BH.length ? `보유 수를 모르는 ${BK.length - BH.length}종은 뺀 수` : '센터가 가진 반납 교구 전체'}</em></span><span class="sp"></span>
    ${late ? `<button type="button" class="btn kn-late" data-golate>반납할 차례 ${late}건 보기</button>` : ''}</div>
    <div class="kn-sbs">${sb('own', '창고에 있음', left, KM_ART.own, `전체의 ${pt(left)}`)}${sb('away', '학교에 있음', away, KM_ART.away, `전체의 ${pt(away)}`)}${sb('lost', '모자람', lack, KM_ART.lost, short.length ? `${short.length}종 · 보낸 뒤 기준` : '모자란 교구 없음')}</div></section>`;
  const dirty = SP_STK ? Object.keys({ ...S0, ...SP_STK }).filter(k => String(S0[k] ?? '') !== String(SP_STK[k] ?? '')).length : 0;
  const grp = (t, d, R) => !R.length ? '' : `<section class="sp-stk2" aria-label="${t}"><div class="sp-stk2-h"><h2>${t}</h2><span class="sp-sub">${d}</span><span class="sp"></span><span class="sp-sub num">${R.length}종</span></div>
   <ul class="sp-kc-g">${R.map(r => { const x = calc(r), bad = x.has && x.after < 0, need = !x.has && (r.send || r.out);
     return `<li class="sp-kc ${bad ? 'bad' : ''} ${SP_SE === r.n ? 'ed' : ''}"><div class="sp-kc-im kn-ic">${kmIco(r.n)}</div>
      <div class="sp-kc-b"><div class="sp-kc-t"><b title="${esc(r.n)}">${esc(r.n)}</b>${SP_SHARED[r.n] ? '<em class="sp-shr">공용</em>' : ''}<button type="button" class="btn sm ghost sp-ke" data-se="${esc(r.n)}" aria-expanded="${SP_SE === r.n}" aria-label="${esc(r.n)} 고치기">${ic('edit')}</button></div>
       <span class="sp-pgs">${r.P.map(k => `<span style="--fc:${SP_PC[k]}">${esc(SP.PK[k].n)}</span>`).join('') || '<span class="sp-sub">쓰는 프로그램 없음</span>'}</span>
       <dl class="sp-kc-n"><div><dt>창고에 남은</dt><dd class="num">${x.has ? n(x.left) : '-'}</dd></div><div><dt>보낼</dt><dd class="num">${n(r.send)}</dd></div><div><dt>${r.back ? '나가 있는' : '이미 보낸'}</dt><dd class="num">${n(r.back ? r.out : r.gone)}</dd></div></dl>
       <div class="sp-kc-f"><label class="sp-kc-have"><span>처음 보유</span><input type="number" class="st-in s num" min="0" max="99999" data-stk="${esc(r.n)}" value="${x.has ? x.have : ''}" placeholder="입력" aria-label="${esc(r.n)} 처음 보유 수"></label>
        <span class="sp-kc-st ${bad ? 'bad' : need ? 'need' : x.has ? 'ok' : ''}"><i></i>${bad ? `보낸 뒤 ${n(-x.after)}개 부족` : need ? '보유 입력 필요' : x.has ? `보낸 뒤 ${n(x.after)}개 남음` : '쓰는 수업 없음'}</span></div></div>
      ${SP_SE === r.n ? `<div class="sp-ked sp-sed sp-kc-ed" data-sed="${esc(r.n)}"><div class="sp-ked-h"><b>${esc(r.n)} 고치기</b><span class="sp-sub">이름 · 구분을 바꾸면 교구 짝과 아직 반납 전인 수업에도 같이 바뀌어요</span></div>
       <div class="sp-sedr"><label class="sp-kd2"><span>교구 이름</span><input class="st-in" id="spSeN" value="${esc(r.n)}" autocomplete="off"></label>
        <div class="sp-kd2"><span>구분</span><div class="seg" role="group" aria-label="반납 여부"><button type="button" class="seg-b" data-seb="1" aria-pressed="${r.back}">반납</button><button type="button" class="seg-b" data-seb="0" aria-pressed="${!r.back}">소모</button></div></div></div>
       <div class="sp-ked-f"><button type="button" class="btn sm ghost sp-del" id="spSeDel">${ic('trash')}목록에서 지우기</button><span class="sp"></span><button type="button" class="btn sm ghost" id="spSeX">닫기</button><button type="button" class="btn sm p" id="spSeS">저장</button></div></div>` : ''}</li>`; }).join('')}</ul></section>`;
  const sortR = R => R.sort((a, b) => { const A = calc(a), B = calc(b); return ((B.has && B.after < 0) - (A.has && A.after < 0)) || (b.send + b.out) - (a.send + a.out) || a.n.localeCompare(b.n); });
  el.innerHTML = `<div class="sp-kit">
   ${spKvSeg()}
   ${hero}
   <div class="kn-bar"><div class="seg kn-f" role="group" aria-label="교구 고르기">${[['all', '모두', L0.length], ['back', '반납 교구', L0.filter(r => r.back).length], ['cons', '소모품', L0.filter(r => !r.back).length], ['short', '모자란 것', L0.filter(isShort).length]].map(([k, l, c]) => `<button type="button" class="seg-b" data-sf="${k}" aria-pressed="${SP_KSF === k}">${l}<span class="num">${c}</span></button>`).join('')}</div>
    <select class="kn-sel" id="spKsP" aria-label="프로그램으로 고르기"><option value="전체">모든 프로그램</option>${SP.P.filter(p => p.kits.length).map(p => `<option value="${p.k}" ${SP_KP === p.k ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select></div>
   ${grp('반납 교구', '수업이 끝나면 돌아오는 교구 · 창고에 남은 = 처음 보유 − 학교에 나가 있는', sortR(L.filter(r => r.back)))}
   ${grp('소모품', '돌려받지 않는 교구 · 창고에 남은 = 처음 보유 − 이미 보낸', sortR(L.filter(r => !r.back)))}
   ${!L.length ? '<div class="card empty">해당하는 교구가 없어요</div>' : ''}
   <div class="sp-stk-add card"><b>목록에 없는 교구 추가</b><input class="st-in" id="spStkN" placeholder="교구 이름" autocomplete="off" aria-label="추가할 교구 이름"><input class="st-in s num" id="spStkQ" type="number" min="0" placeholder="보유" aria-label="추가할 교구 보유 수"><button type="button" class="btn sm" id="spStkAdd">${ic('plus')}추가</button><span class="sp-sub">구입했지만 아직 수업에 안 쓰는 교구도 적어 둘 수 있어요</span></div>
   <p class="sp-demo">공용 교구(여러 프로그램이 같이 쓰는 교구)는 프로그램을 합쳐서 셈해요. 보낼 교구 · 나가 있는 교구는 「배송 · 반납」 화면의 수업별 수량(고친 수량 포함)에서 자동으로 와요. 나중에 현황 센터 교구대장과 연결하면 보유 수를 거기서 받아요.</p>
   <div class="st-bar sp-stbar" ${dirty ? '' : 'hidden'}><span>바뀐 보유 수 ${dirty}개</span><button type="button" class="btn" id="spStkUndo">되돌리기</button><button type="button" class="btn p" id="spStkSave">저장</button></div></div>`;
  $$('[data-kv]', el).forEach(b => b.onclick = () => spKvGo(el, b.dataset.kv));
  $$('[data-sf]', el).forEach(b => b.onclick = () => { SP_KSF = b.dataset.sf; VIEWS.kits(el); $(`[data-sf="${SP_KSF}"]`, el)?.focus(); });
  $('#spKsP', el).onchange = e => { SP_KP = e.target.value; VIEWS.kits(el); $('#spKsP', el)?.focus(); };
  const gl = $('[data-golate]', el); if (gl) gl.onclick = () => { SP_KF = 'late'; SP_KSEL = ''; spKvGo(el, 'ship'); };
  $$('[data-stk]', el).forEach(i => i.onchange = () => { SP_STK = SP_STK || { ...S0 }; const v = i.value.trim(); if (v === '') delete SP_STK[i.dataset.stk]; else SP_STK[i.dataset.stk] = Math.max(0, Math.round(+v || 0));
    const k = i.dataset.stk; VIEWS.kits(el); $(`[data-stk="${CSS.escape(k)}"]`, el)?.focus(); });
  $$('[data-se]', el).forEach(b => b.onclick = () => { SP_SE = SP_SE === b.dataset.se ? '' : b.dataset.se; VIEWS.kits(el); ($('#spSeN', el) || $(`[data-se="${CSS.escape(b.dataset.se)}"]`, el))?.focus(); });
  if (SP_SE) spStockEditBind(el, all.find(r => r.n === SP_SE));
  $('#spStkAdd', el).onclick = () => { const nm = $('#spStkN', el).value.trim(), q = $('#spStkQ', el).value.trim();
    if (!nm) { toast('교구 이름을 넣어 주세요'); $('#spStkN', el).focus(); return; }
    SP_STK = SP_STK || { ...S0 }; SP_STK[nm] = Math.max(0, Math.round(+q || 0)); SP_KP = '전체'; VIEWS.kits(el); $(`[data-stk="${CSS.escape(nm)}"]`, el)?.focus(); };
  const un = $('#spStkUndo', el); if (un) un.onclick = () => spArm(un, '한 번 더 누르면 되돌려요', () => { SP_STK = null; VIEWS.kits(el); toast('바꾼 보유 수를 되돌렸어요'); });
  const sv = $('#spStkSave', el); if (sv) sv.onclick = () => { sv.disabled = true; sv.textContent = '저장 중…';
    setTimeout(() => { const prev = { ...S0 }; DB.sp.stock = { ...SP_STK }; SP_STK = null; save(); VIEWS.kits(el); toastUndo('교구 보유 수를 저장했어요', () => { DB.sp.stock = prev; save(); refresh(); }); }, 300); };
}
/* ───────── 교구 짝(프로그램별 교구 구성) 고치기 (사용자 요청 12-20: 교구 관리는 모두 고칠 수 있게) ─────────
   프로그램마다 교구 · 반납/소모 · 수량 규칙(인원 + 1 / 2인 1조 = 인원 ÷ 2 + 1 / 고정 n개, 주제 · 편 교구는 주제별로)
   저장하면 앞으로 자동 계산이 바뀜. 이미 배송한 수업은 그때 수량을 그대로 남김(그 수업에 고친 수량으로 굳힘) */
let SP_KS = null;   /* 저장 전 고친 교구 짝 */
const SP_RULE = [['n1', '인원 + 1'], ['half', '2인 1조 (인원 ÷ 2 + 1)'], ['fix', '고정 개수']];
const spRuleTxt = q => q === 'n1' ? '인원 + 1' : q === 'half' ? '2인 1조' : `${+q || 0}개`;
function spKitSetView(el) {
  const base = DB.sp.kitSet || spKitSet0; SP_KS = SP_KS || JSON.parse(JSON.stringify(Object.fromEntries(SP.P.map(p => [p.k, base[p.k] || spKitSet0[p.k]]))));
  const cur = JSON.stringify(Object.fromEntries(SP.P.map(p => [p.k, base[p.k] || spKitSet0[p.k]]))), dirtyN = SP.P.filter(p => JSON.stringify(SP_KS[p.k]) !== JSON.stringify((base[p.k] || spKitSet0[p.k]))).length;
  const all = [...new Set([...SP.P.flatMap(p => SP_KS[p.k].map(k => k.n)), ...Object.keys(DB.sp.stock || {})].filter(x => x !== '@topic'))];
  const rule = (id, q, lb) => { const fx = !['n1', 'half'].includes(q); return `<span class="sp-rule"><select class="sel" data-rs="${id}" aria-label="${esc(lb)} 수량 규칙">${SP_RULE.map(([v, l]) => `<option value="${v}" ${(fx ? 'fix' : q) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${fx ? `<input class="st-in s num" type="number" min="0" max="999" data-rn="${id}" value="${+q || 0}" aria-label="${esc(lb)} 고정 개수"><span>개</span>` : ''}</span>`; };
  const ex = (k, n0) => { const q = k.q && typeof k.q === 'object' ? k.q['*'] : k.q; return SP.kitQty(q, n0); };
  const card = p => { const L = SP_KS[p.k], ch = JSON.stringify(L) !== JSON.stringify(base[p.k] || spKitSet0[p.k]);
    return `<section class="sp-ksc ${ch ? 'ch' : ''}" style="--fc:${SP_PC[p.k]}"><header><b>${esc(p.n)}</b><small>${esc(p.tgt)} · ${p.ses}차시</small>${ch ? '<span class="pill warn">고침</span>' : ''}<span class="sp"></span>
      ${JSON.stringify(L) !== JSON.stringify(spKitSet0[p.k]) ? `<button type="button" class="btn sm ghost" data-kr0="${p.k}">처음 구성으로</button>` : ''}</header>
     ${L.length ? `<ul class="sp-ksl">${L.map((k, i) => { const id = `${p.k}|${i}`, tp = k.n === '@topic', obj = k.q && typeof k.q === 'object';
       return `<li><div class="sp-ksr">${tp ? `<span class="sp-ksn">주제 · 편 교구<small>수업의 주제 · 편 이름으로 보내요</small></span>` : `<input class="st-in sp-ksn" data-kn="${id}" value="${esc(k.n)}" list="spKsNames" aria-label="교구 이름" autocomplete="off">`}
         <button type="button" class="sp-tg sp-kb ${k.back ? '' : 'use'}" data-kt2="${id}" aria-pressed="${!k.back}" aria-label="${tp ? '주제 교재' : esc(k.n)} 반납/소모 바꾸기">${k.back ? '반납' : '소모'}</button>
         ${obj ? `<span class="sp-sub">주제별 규칙</span>` : rule(id, k.q, tp ? '주제 교재' : k.n)}
         <button type="button" class="btn sm ghost sp-rm" data-krm="${id}" aria-label="${tp ? '주제 교재' : esc(k.n)} 빼기">${ic('x')}<span>빼기</span></button></div>
         ${obj ? `<div class="sp-kst">${Object.keys(k.q).map(t => `<label><span>${t === '*' ? '그 밖의 주제' : esc(t)}</span>${rule(`${id}|${t}`, k.q[t], t)}</label>`).join('')}</div>` : ''}</li>`; }).join('')}</ul>` : '<p class="sp-kd">교구가 없는 프로그램이에요</p>'}
     <div class="sp-ksadd"><input class="st-in" data-kan="${p.k}" list="spKsNames" placeholder="교구 이름 추가" autocomplete="off" aria-label="${esc(p.n)}에 추가할 교구 이름"><button type="button" class="btn sm" data-ka="${p.k}">${ic('plus')}추가</button>
      ${p.topics?.length && !L.some(k => k.n === '@topic') ? `<button type="button" class="btn sm ghost" data-kat="${p.k}">주제 · 편 교구 넣기</button>` : ''}</div>
     <p class="sp-ksx">20명 수업이면 ${L.length ? L.map(k => `${k.n === '@topic' ? '주제 교구' : esc(k.n)} ${ex(k, 20)}`).join(' · ') : '교구 없음'}</p></section>`; };
  el.innerHTML = `<div class="sp-kit">
   ${spKvSeg()}
   <p class="sp-ksi">프로그램마다 보내는 교구와 수량 규칙이에요. 여기서 바꾸면 앞으로 자동 계산되는 수량이 바뀌어요. <b>이미 배송한 수업은 그때 수량 그대로</b> 남아요. 같은 이름의 교구를 두 프로그램에 넣으면 공용 교구로 셈해요.</p>
   <datalist id="spKsNames">${all.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
   <div class="sp-ksg">${SP.P.map(card).join('')}</div>
   <div class="st-bar sp-stbar" ${dirtyN ? '' : 'hidden'}><span>바뀐 프로그램 ${dirtyN}곳</span><button type="button" class="btn" id="spKsUndo">되돌리기</button><button type="button" class="btn p" id="spKsSave">저장</button></div></div>`;
  const at = id => { const [pk, i, t] = id.split('|'); return { pk, k: SP_KS[pk][+i], t }; };
  const keep = sel => { VIEWS.kits(el); if (sel) $(sel, el)?.focus(); };
  $$('[data-kv]', el).forEach(b => b.onclick = () => spKvGo(el, b.dataset.kv));
  $$('[data-rs]', el).forEach(s => s.onchange = () => { const { k, t } = at(s.dataset.rs), v = s.value === 'fix' ? 1 : s.value; if (t) k.q[t] = v; else k.q = v; keep(`[data-rs="${CSS.escape(s.dataset.rs)}"]`); });
  $$('[data-rn]', el).forEach(i => i.onchange = () => { const { k, t } = at(i.dataset.rn), v = Math.max(0, Math.min(999, Math.round(+i.value || 0))); if (t) k.q[t] = v; else k.q = v; keep(`[data-rn="${CSS.escape(i.dataset.rn)}"]`); });
  $$('[data-kn]', el).forEach(i => i.onchange = () => { const v = i.value.trim(); if (!v) { toast('교구 이름을 넣어 주세요'); i.value = at(i.dataset.kn).k.n; return; } at(i.dataset.kn).k.n = v; keep(`[data-kn="${CSS.escape(i.dataset.kn)}"]`); });
  $$('[data-kt2]', el).forEach(b => b.onclick = () => { const { k } = at(b.dataset.kt2); k.back = k.back ? 0 : 1; keep(`[data-kt2="${CSS.escape(b.dataset.kt2)}"]`); });
  $$('[data-krm]', el).forEach(b => b.onclick = () => spArm(b, '한 번 더 누르면 빼요', () => { const [pk, i] = b.dataset.krm.split('|'); SP_KS[pk].splice(+i, 1); keep(`[data-kan="${pk}"]`); }));
  $$('[data-ka]', el).forEach(b => b.onclick = () => { const pk = b.dataset.ka, inp = $(`[data-kan="${pk}"]`, el), v = inp.value.trim(); if (!v) { toast('교구 이름을 넣어 주세요'); inp.focus(); return; }
    if (SP_KS[pk].some(k => k.n === v)) { toast(`${v}은(는) 이미 있어요`); return; }
    const other = SP.P.flatMap(p => SP_KS[p.k]).find(k => k.n === v); SP_KS[pk].push({ n: v, back: other ? other.back : 1, q: 'half' }); keep(`[data-rs="${pk}|${SP_KS[pk].length - 1}"]`); });
  $$('[data-kan]', el).forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $(`[data-ka="${i.dataset.kan}"]`, el).click(); } });
  $$('[data-kat]', el).forEach(b => b.onclick = () => { const p = SP.PK[b.dataset.kat]; SP_KS[p.k].unshift({ n: '@topic', back: 0, q: 'n1' }); keep(); });
  $$('[data-kr0]', el).forEach(b => b.onclick = () => spArm(b, '한 번 더 누르면 처음 구성으로', () => { SP_KS[b.dataset.kr0] = JSON.parse(JSON.stringify(spKitSet0[b.dataset.kr0])); keep(); }));
  const un = $('#spKsUndo', el); if (un) un.onclick = () => spArm(un, '한 번 더 누르면 되돌려요', () => { SP_KS = null; keep(); toast('고친 교구 짝을 되돌렸어요'); });
  const sv = $('#spKsSave', el); if (sv) sv.onclick = () => { sv.disabled = true; sv.textContent = '저장 중…';
    setTimeout(() => { const prevSet = DB.sp.kitSet ? JSON.parse(JSON.stringify(DB.sp.kitSet)) : null, frozen = [];
      DB.sp.cls.forEach(c => { if (c.st?.kout && !c.kit?.items) { c.kit = c.kit || {}; c.kit.items = SP.kitsOf(c); frozen.push(c); } });   /* 이미 보낸 수업은 그때 수량으로 굳힘 */
      DB.sp.kitSet = JSON.parse(JSON.stringify(SP_KS)); SP_KS = null; spKitSetApply(); save(); keep();
      toastUndo(`교구 짝을 저장했어요${frozen.length ? ` · 이미 배송한 수업 ${frozen.length}건은 그대로` : ''}`, () => { if (prevSet) DB.sp.kitSet = prevSet; else delete DB.sp.kitSet; frozen.forEach(c => delete c.kit.items); spKitSetApply(); save(); refresh(); }); }, 320); };
}
function spKvGo(el, k) {
  if (SP_KV === k) return;
  const go = () => { SP_KV = k; SP_STK = null; SP_KS = null; SP_KED = ''; SP_KTOT = ''; VIEWS.kits(el); $(`[data-kv="${k}"]`, el)?.focus(); };
  const ksDirty = SP_KS && SP.P.some(p => JSON.stringify(SP_KS[p.k]) !== JSON.stringify((DB.sp.kitSet || spKitSet0)[p.k] || spKitSet0[p.k]));
  if (ksDirty) { const b = $(`[data-kv="${k}"]`, el); return spArm(b, '저장 안 한 교구 짝 버리고 이동', go); }
  if (SP_STK) { const b = $(`[data-kv="${k}"]`, el); return spArm(b, '저장 안 한 보유 수 버리고 이동', go); }
  go();
}
/* 설정 > 운영 > 「강사 서류」: 서류마다 시기 · 내는 사람(주강사 · 보조강사) · 강사 구분(교원 · 외부강사) · 프로그램을 정함. 저장 단추로 같이 저장 */
SET_TABS.find(g => g[0] === '운영')?.[1].push(['spdoc', '강사 서류']);
function spDocSetBody() {
  const L = SET.d.docCfg, tg = (i, f, v, on, lb) => `<button type="button" class="sp-tg" data-di="${i}" data-df="${f}" data-dv="${esc(v)}" aria-pressed="${on}">${esc(lb)}</button>`;
  const row = (d, i) => `<li class="sp-dr" data-row="${i}">
    <div class="sp-dr-n"><input class="st-in" data-dn="${i}" value="${esc(d.n)}" aria-label="서류 이름" autocomplete="off"><button type="button" class="btn sm ghost sp-rm" data-drm="${i}" aria-label="${esc(d.n)} 빼기">${ic('x')}<span>빼기</span></button></div>
    <div class="sp-dr-o"><span class="sp-dr-l">내는 사람</span><span class="sp-tgs" role="group" aria-label="${esc(d.n)} 내는 사람">${tg(i, 'role', '주', d.role.includes('주'), '주강사')}${tg(i, 'role', '보', d.role.includes('보'), '보조강사')}</span>
     <span class="sp-dr-l">강사 구분</span><span class="sp-tgs" role="group" aria-label="${esc(d.n)} 강사 구분">${tg(i, 'type', '교원', d.type.includes('교원'), '교원')}${tg(i, 'type', '외부강사', d.type.includes('외부강사'), '외부강사')}</span>
     <span class="sp-dr-l">프로그램</span><span class="sp-tgs sp-tgp" role="group" aria-label="${esc(d.n)} 프로그램">${tg(i, 'prog', '', !d.prog.length, '모든 프로그램')}${SP.P.map(p => tg(i, 'prog', p.k, d.prog.includes(p.k), p.n)).join('')}</span></div></li>`;
  const sec = (w, t) => `<div class="sp-dsec"><div class="sp-dsec-h"><h4>${t}</h4><span class="sp-sub">${L.filter(d => d.w === w).length}종</span><span class="sp"></span><button type="button" class="btn sm" data-dadd="${w}">${ic('plus')}서류 추가</button></div>
    <ul class="sp-dl">${L.map((d, i) => d.w === w ? row(d, i) : '').join('') || '<li class="sp-sub">서류가 없어요</li>'}</ul></div>`;
  return `<h3>강사 서류</h3><p class="st-d">강사가 강의 전 · 강의 후에 내는 서류예요. 서류마다 내는 사람 · 강사 구분 · 프로그램을 고르면 수업 자세히에 그 강사가 낼 서류만 보여요. 강사 지원센터에서 낸 서류는 이름이 같아야 맞춰져요.</p>
   <div class="sp-dsum">${[['주', '교원'], ['주', '외부강사'], ['보', '교원'], ['보', '외부강사']].map(r => `<span><b>${r[0] === '주' ? '주강사' : '보조강사'} · ${r[1]}</b> 강의 전 ${L.filter(d => d.w === 'pre' && d.role.includes(r[0]) && d.type.includes(r[1])).length} · 강의 후 ${L.filter(d => d.w === 'post' && d.role.includes(r[0]) && d.type.includes(r[1])).length}</span>`).join('')}</div>
   ${sec('pre', '강의 전 (사전 서류)')}${sec('post', '강의 후 (사후 서류)')}
   <div class="sp-dfoot"><button type="button" class="btn sm ghost" id="spDocReset">처음 목록으로 되돌리기</button></div>`;
}
const SP_SETWIRE0 = setWire;
setWire = function (w) {
  SP_SETWIRE0(w);
  if (SET.tab === 'staff') $$('[data-pcol]', w).forEach(b => b.onclick = () => { const nm = b.dataset.pcol; SET.d.pColor = { ...(SET.d.pColor || {}), [nm]: b.dataset.hx };
    $$(`[data-pcol="${CSS.escape(nm)}"]`, w).forEach(x => x.setAttribute('aria-checked', String(x === b))); const t = b.closest('li')?.querySelector('.nm'); if (t) t.style.setProperty('--pc', b.dataset.hx); setBar(); });
  if (SET.tab !== 'spdoc') return; const L = SET.d.docCfg;
  const keep = () => { const a = document.activeElement, k = a && (a.dataset.di != null ? `[data-di="${a.dataset.di}"][data-df="${a.dataset.df}"][data-dv="${CSS.escape(a.dataset.dv)}"]` : a.dataset.dn != null ? `[data-dn="${a.dataset.dn}"]` : ''); setPaint(false); if (k) $(k, $('#stBody'))?.focus(); };
  $$('[data-df]', w).forEach(b => b.onclick = () => { const d = L[+b.dataset.di], f = b.dataset.df, v = b.dataset.dv;
    if (f === 'prog') d.prog = !v ? [] : d.prog.includes(v) ? d.prog.filter(x => x !== v) : [...d.prog, v];
    else { const nx = d[f].includes(v) ? d[f].filter(x => x !== v) : [...d[f], v]; if (!nx.length) return toast(f === 'role' ? '내는 사람은 한 명은 골라야 해요. 필요 없는 서류면 「빼기」를 눌러 주세요' : '강사 구분은 하나는 골라야 해요'); d[f] = nx; }
    keep(); });
  $$('[data-dn]', w).forEach(i => i.oninput = () => { L[+i.dataset.dn].n = i.value; setBar(); });
  $$('[data-dn]', w).forEach(i => i.onchange = () => { const v = i.value.trim(); if (!v) { toast('서류 이름을 넣어 주세요'); i.value = L[+i.dataset.dn].n = '새 서류'; } else L[+i.dataset.dn].n = v; setBar(); });
  $$('[data-drm]', w).forEach(b => b.onclick = () => spArm(b, '한 번 더 누르면 빼요', () => { L.splice(+b.dataset.drm, 1); setPaint(false); }));
  $$('[data-dadd]', w).forEach(b => b.onclick = () => { L.push({ w: b.dataset.dadd, n: '새 서류', role: ['주', '보'], type: ['교원', '외부강사'], prog: [] }); setPaint(false); const i = $(`[data-dn="${L.length - 1}"]`, $('#stBody')); i?.focus(); i?.select(); });
  const rs = $('#spDocReset', w); if (rs) rs.onclick = () => spArm(rs, '한 번 더 누르면 처음 목록으로 바꿔요', () => { SET.d.docCfg = SP_DOCCFG0(); setPaint(false); toast('처음 목록으로 바꿨어요 · 저장을 눌러야 적용돼요'); });
};
/* 설정 > 담당자에 「교구 배송 담당자」 한 명 고르기(저장 단추로 같이 저장) */
const SP_SETNOW0 = setNow, SP_SETAPPLY0 = setApply, SP_SETBODY0 = setBody;
setNow = function () { return { ...SP_SETNOW0(), kitWho: spKitWho(), docCfg: JSON.parse(JSON.stringify(spDocCfg())), pColor: { ...(DB.sp.pColor || {}) } }; };
setApply = function (d) { SP_SETAPPLY0(d); DB.sp.kitWho = d.kitWho || ''; DB.sp.pColor = { ...(d.pColor || {}) };
  if (d.docCfg) { DB.sp.docCfg = JSON.parse(JSON.stringify(d.docCfg)).filter(x => String(x.n).trim()); DB.sp.cls.forEach(c => ['pre', 'post'].forEach(w => { const s = spDocState(c, w); if (s.all && !c.st?.[w]) { c.st = c.st || {}; c.st[w] = s.last; } })); } };
setBody = function () {
  if (SET.tab === 'spdoc') return spDocSetBody();
  const h = SP_SETBODY0(); if (SET.tab !== 'staff') return h; const d = SET.d, S = d.staff, w = d.kitWho || '';
  const box = chips('kitWho', [['', '정하지 않음'], ...S.map(x => [x, x]), ...(w && !S.includes(w) ? [[w, w + '(목록에 없음)']] : [])], w, false, '교구 배송 담당자');
  const pc = `<ul class="sp-pcs">${S.map(x => { const cur = spPColor(x, d.pColor); return `<li><span class="nm" style="--pc:${cur}"><i></i>${esc(x)}</span><span class="sw" role="radiogroup" aria-label="${esc(x)} 색">${SP_PCOL.map(([hx, l]) => `<button type="button" role="radio" data-pcol="${esc(x)}" data-hx="${hx}" aria-checked="${cur === hx}" aria-label="${l}" title="${l}" style="--sw:${hx}"></button>`).join('')}</span></li>`; }).join('')}</ul>`;
  return h.replace(/(<div class="st-add">)/, `${row('교구 배송 담당자', '교구를 보내는 사람 한 명이에요. 캔이 매니저 배송 알림과 현황 센터 교구대장에 이 이름이 떠요', box, 'sp-setkit')}${row('담당자 색', '수업 단계를 누르면 누른 사람의 색과 이름이 단계에 남아요. 시트에서 온 단계 · 서류가 다 들어와 끝난 단계는 회색이에요', pc, 'sp-setpc')}$1`);
};
/* 수업 자세히에서 교구 단계를 누르면: 교구 관리의 그 수업 줄로 */
function spToKit(c) { SP_KV = 'ship'; SP_KF = 'all'; SP_KQ = ''; SP_KP = '전체'; SP_KSEL = c.id; SP_KHL = c.id; if (location.hash.slice(1) === 'kits') refresh(); else location.hash = 'kits'; }

/* ───────── 실적 (사용자 요청 12-18: 보기 쉽게, 현황 요약보다 자세히) ─────────
   ① 기수 · 권역 고르기 ② 큰 숫자 4개(목표 달성률 · 교육 인원 · 목표 외 · 운영 완료) ③ 월별 교육 인원(프로그램별 쌓은 막대) + 운영 단계 현황
   ④ 프로그램별 카드(목표 대비 막대, 목표 외는 옅게, 월별 작은 그래프) ⑤ 권역 × 프로그램 칸 색 표
   셈: 목표 실적 = 대상 인원(SP.target), 목표 외 = 교육 인원 − 대상 인원, 운영 완료 = 출석 확인이 끝난 수업의 교육 인원 */
let SP_TERM = '전체', SP_PREG = '전체', SP_PMON = '전체';   /* SP_PMON = 다각형 그래프에서 고른 달 */
/* 실적 엑셀: 지금 고른 기수 · 권역 기준. 시트 요약 · 프로그램별 실적 · 월별 교육 인원 · 권역 × 프로그램 · 운영 단계 · 수업별 실적 (합계 · 달성률은 엑셀 수식) */
async function spPerfXlsx(L, all, tags, btn) {
  if (!L.length) { toast('내려받을 실적이 없어요'); return; }
  const lab = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="sp-spin" aria-hidden="true"></span>엑셀 만드는 중…';
  try {
    const EJ = await xlLoad(), wb = new EJ.Workbook(); wb.creator = 'I CAN 해요 운영센터(디지털새싹)';
    const F = '맑은 고딕', thin = { style: 'thin', color: { argb: 'FFBFBFBF' } }, B4 = { top: thin, left: thin, bottom: thin, right: thin };
    const HF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E7A4C' } }, SF = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
    const sheet = (name, cols, rows, opt = {}) => {
      const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
      ws.columns = cols.map(([h, w]) => ({ header: h, width: w })); rows.forEach(r => ws.addRow(r)); ws.getRow(1).height = 24;
      ws.getRow(1).eachCell(c => { c.font = { name: F, size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HF; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.border = B4; });
      ws.eachRow((row, i) => { if (i === 1) return; row.eachCell({ includeEmpty: true }, c => { c.font = { name: F, size: 10 }; c.border = B4; c.alignment = { vertical: 'middle' }; if (typeof c.value === 'number') c.numFmt = '#,##0'; }); });
      if (opt.filter) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
      return ws; };
    const totRow = (ws, from, to, cols, label = '합계') => { const r = ws.addRow([label]); cols.forEach(j => { const L1 = ws.getColumn(j).letter; r.getCell(j).value = { formula: `SUM(${L1}${from}:${L1}${to})` }; });
      r.eachCell({ includeEmpty: true }, c => { c.font = { name: F, size: 10, bold: true }; c.fill = SF; c.border = B4; c.numFmt = '#,##0'; }); return r; };
    const ppl = C => C.reduce((a, c) => a + (+c.n || 0), 0), tgt = C => C.reduce((a, c) => a + SP.target(c), 0), done = C => ppl(C.filter(c => c.st?.att));
    const gk = SP_TERM === '1' ? 'g1' : SP_TERM === '2' ? 'g2' : 'goal', regOnly = SP_PREG !== '전체', d = v => v ? new Date(v + 'T00:00:00') : null;
    /* ① 요약 */
    const G = regOnly ? 0 : SP.P.reduce((a, p) => a + (p[gk] || 0), 0);
    const sum = sheet('요약', [['항목', 22], ['값', 18], ['메모', 44]], [
      ['기수', SP_TERM === '전체' ? '전체 기간' : SP_TERM + '기', ''], ['권역', SP_PREG === '전체' ? '전체 권역' : SP_PREG, ''], ['만든 날', ymd(new Date()), ''],
      ['목표 인원', G || '', regOnly ? '권역별 목표는 없어요' : SP_TERM === '전체' ? '당초 목표' : SP_TERM + '기 목표'], ['목표 실적', tgt(L), '대상 인원 합계'], ['목표 달성률', null, '목표 실적 ÷ 목표 인원'],
      ['교육 인원', ppl(L), ''], ['목표 외 실적', ppl(L) - tgt(L), '교육 인원 − 대상 인원'], ['운영 완료', done(L), '출석 확인이 끝난 수업의 교육 인원'],
      ['수업', L.length, ''], ['학교', new Set(L.map(c => c.sch)).size, ''], ['차시', L.reduce((a, c) => a + (+c.ses || 0), 0), '']]);
    sum.getCell('B7').value = G ? { formula: 'B6/B5' } : '-'; sum.getCell('B7').numFmt = '0.0%';
    /* ② 프로그램별 실적 */
    const pr = sheet('프로그램별 실적', [['프로그램', 10], ['정식 명칭', 26], ['교육 대상', 18], ['차시', 6], ['당초 목표', 10], ['1기 목표', 9], ['2기 목표', 9], ['이번 목표', 10], ['수업', 7], ['학교', 7], ['교육 인원', 10], ['목표 실적', 10], ['목표 외', 9], ['운영 완료', 10], ['달성률', 9]],
      SP.P.map(p => { const C = L.filter(c => c.prog === p.k); return [p.n, p.full, p.tgt, p.ses, p.goal, p.g1 || '', p.g2 || '', regOnly ? '' : p[gk] || '', C.length, new Set(C.map(c => c.sch)).size, ppl(C), tgt(C), ppl(C) - tgt(C), done(C), null]; }), { filter: 1 });
    SP.P.forEach((_, i) => { const r = i + 2, c = pr.getCell(`O${r}`); c.value = { formula: `IF(N(H${r})>0,L${r}/H${r},"-")` }; c.numFmt = '0.0%'; });
    const pt = totRow(pr, 2, SP.P.length + 1, [5, 6, 7, 8, 9, 11, 12, 13, 14]); const tr = SP.P.length + 2; pt.getCell(15).value = { formula: `IF(N(H${tr})>0,L${tr}/H${tr},"-")` }; pt.getCell(15).numFmt = '0.0%';
    /* ③ 월별 교육 인원 */
    const M = [...new Set(L.map(c => c.start.slice(0, 7)))].sort();
    const mw = sheet('월별 교육 인원', [['프로그램', 10], ...M.map(m => [`${m.slice(0, 4)}년 ${+m.slice(5)}월`, 12]), ['합계', 10]],
      SP.P.map(p => [p.n, ...M.map(m => ppl(L.filter(c => c.prog === p.k && c.start.startsWith(m)))), null]));
    SP.P.forEach((_, i) => { const r = i + 2; mw.getCell(r, M.length + 2).value = { formula: `SUM(B${r}:${mw.getColumn(M.length + 1).letter}${r})` }; mw.getCell(r, M.length + 2).numFmt = '#,##0'; });
    totRow(mw, 2, SP.P.length + 1, M.map((_, i) => i + 2).concat(M.length + 2));
    /* ④ 권역 × 프로그램 (권역 고르기와 상관없이 전체 권역) */
    const regs = spRegs(), rw = sheet('권역 × 프로그램', [['권역', 14], ...SP.P.map(p => [p.n, 10]), ['계', 10]], regs.map(r => [r, ...SP.P.map(p => ppl(all.filter(c => c.reg === r && c.prog === p.k))), null]));
    regs.forEach((_, i) => { const r = i + 2; rw.getCell(r, SP.P.length + 2).value = { formula: `SUM(B${r}:${rw.getColumn(SP.P.length + 1).letter}${r})` }; rw.getCell(r, SP.P.length + 2).numFmt = '#,##0'; });
    totRow(rw, 2, regs.length + 1, SP.P.map((_, i) => i + 2).concat(SP.P.length + 2), '계');
    /* ⑤ 운영 단계 */
    const sw = sheet('운영 단계', [['단계', 14], ['끝낸 수업', 10], ['전체 수업', 10], ['비율', 9]], SP.STEP.map(([k, l]) => [l, L.filter(c => c.st?.[k]).length, L.length, null]));
    SP.STEP.forEach((_, i) => { const c = sw.getCell(`D${i + 2}`); c.value = { formula: `IF(C${i + 2}>0,B${i + 2}/C${i + 2},0)` }; c.numFmt = '0%'; });
    /* ⑥ 수업별 실적 */
    const R = [...L].sort((a, b) => a.start.localeCompare(b.start) || a.sch.localeCompare(b.sch, 'ko'));
    const cw = sheet('수업별 실적', [['분반', 6], ['권역', 13], ['지역', 8], ['학교명', 22], ['학교급', 7], ['프로그램', 10], ['주제 · 편', 11], ['교육 시작', 11], ['교육 종료', 11], ['차시', 6], ['교육 인원', 9], ['대상 인원', 9], ['목표 외', 8], ['출석 확인', 11], ['운영 완료 인원', 12]],
      R.map(c => [c.no, c.reg, c.area, c.sch, spLv(c), spProg(c).n, c.topic || '', d(c.start), d(c.end), +c.ses, +c.n, SP.target(c), (+c.n || 0) - SP.target(c), d(c.st?.att), c.st?.att ? +c.n : 0]), { filter: 1 });
    ['H', 'I', 'N'].forEach(k => cw.getColumn(k).eachCell((c, i) => { if (i > 1 && c.value) c.numFmt = 'yyyy-mm-dd'; }));
    totRow(cw, 2, R.length + 1, [10, 11, 12, 13, 15]);
    const buf = await wb.xlsx.writeBuffer();
    const name = `디지털새싹 실적${tags.length ? ' ' + tags.join(' ') : ''} ${ymd(new Date()).replace(/-/g, '')}.xlsx`.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ');
    const dn = await dlNS();
    if (dn) { await dn.save({ filename: name, data: new Blob([buf]) }); toast(`${name} 저장했어요`); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); toast(`${name} 내려받았어요`); }
  } catch (e) { toast(e && e.code === 'declined' ? '저장을 취소했어요' : '엑셀을 만들지 못했어요. 다시 눌러 주세요'); }
  finally { btn.disabled = false; btn.innerHTML = lab; }
}
/* ───────── 실적 움직임 (emil choreograph 기준) ─────────
   들어올 때: 상자는 움직이지 않고(한 화면에 들어오는 움직임은 한 겹) 숫자 · 그래프만 드러남.
     주인공 = 목표 달성률(고리 · 숫자, 0ms) → 큰 숫자들(40 · 70 · 90ms, 간격이 줄어듦) → 다각형(120ms) → 막대(160ms~) → 프로그램 카드 · 작은 그래프(220ms~) → 칸 색 표(260ms~, 최대 0.5초)
   고르기 바꿀 때: 같은 자리의 값이 예전 값에서 새 값으로 이어짐(숫자 · 막대 · 고리 · 다각형 모양 · 순위 줄 자리 바꿈 · 칸 색), 0.38초, 빠르게 여러 번 눌러도 마지막 값으로 */
const spMotionOK = () => !UI.calm && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const spEase = k => 1 - Math.pow(1 - k, 3);
function spTween(D, f) { const t0 = performance.now(); let id; const tick = t => { const k = Math.min(1, (t - t0) / D); f(spEase(k)); if (k < 1) id = requestAnimationFrame(tick); }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id); }
let SP_PSTOP = [];   /* 진행 중인 움직임 멈추기(다시 누르면 겹치지 않게) */
function spPerfAnim(el) {
  SP_PSTOP.forEach(f => f()); SP_PSTOP = [];
  if (!spMotionOK()) return;
  const box = $('.sp-perf', el); box.classList.add('anim'); setTimeout(() => box.classList.remove('anim'), 1500);
  const D = [0, 40, 70, 90, 105, 115];   /* 간격이 점점 줄어드는 차례 */
  $$('[data-cnt]', el).forEach((e, i) => { const to = +e.dataset.cnt; if (!to) return; const delay = i < D.length ? D[i] : 220 + (i - D.length) * 18; e.textContent = '0';
    const t = setTimeout(() => SP_PSTOP.push(spTween(i ? 800 : 1000, k => { e.textContent = n(Math.round(to * k)); })), delay); SP_PSTOP.push(() => { clearTimeout(t); e.textContent = n(to); }); });
}
function spPerfSnap(el) {
  const q = sel => $$(sel, el);
  return { cnt: Object.fromEntries(q('[data-ck]').map(e => [e.dataset.ck, +e.dataset.cnt])), bar: q('.sp-pf-mini i,.sp-pf-sb i,.sp-rdb i,.sp-pf-pb i').map(e => e.style.width),
    ring: $('.sp-pf-ring', el)?.style.getPropertyValue('--p'), area: $('.sp-rd .area', el)?.getAttribute('points'), dots: q('.sp-rd .vx circle').map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]),
    rows: Object.fromEntries(q('.sp-rdl li[data-rk]').map(li => [li.dataset.rk, li.getBoundingClientRect().top])), hm: q('.sp-pf-hm td').map(td => td.style.background) };
}
function spPerfMorph(el, S) {
  SP_PSTOP.forEach(f => f()); SP_PSTOP = [];
  if (!S || !spMotionOK()) return;
  $$('[data-ck]', el).forEach(e => { const a = S.cnt[e.dataset.ck], b = +e.dataset.cnt; if (a == null || a === b) return; e.textContent = n(a); SP_PSTOP.push(spTween(380, k => { e.textContent = n(Math.round(a + (b - a) * k)); })); });
  const swap = (L, old, prop) => { if (L.length !== old.length) return; L.forEach((e, i) => { const nv = e.style[prop]; if (!old[i] || old[i] === nv) return; e.style.transition = 'none'; e.style[prop] = old[i]; e.offsetWidth; e.style.transition = ''; e.classList.add('sp-mv'); e.style[prop] = nv; }); };
  swap($$('.sp-pf-mini i,.sp-pf-sb i,.sp-rdb i,.sp-pf-pb i', el), S.bar, 'width');
  swap($$('.sp-pf-hm td', el), S.hm, 'background');
  const ring = $('.sp-pf-ring', el); if (ring && S.ring) { const nv = ring.style.getPropertyValue('--p'); ring.style.transition = 'none'; ring.style.setProperty('--p', S.ring); ring.offsetWidth; ring.style.transition = ''; ring.classList.add('sp-mv'); ring.style.setProperty('--p', nv); }
  /* 다각형 모양이 예전 모양에서 새 모양으로 */
  const area = $('.sp-rd .area', el), dots = $$('.sp-rd .vx circle', el);
  if (area && S.area) { const P = s => s.trim().split(/\s+/).map(x => x.split(',').map(Number)), A = P(S.area), B = P(area.getAttribute('points'));
    if (A.length === B.length) { const D0 = S.dots, D1 = dots.map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
      SP_PSTOP.push(spTween(420, k => { area.setAttribute('points', A.map((a, i) => `${(a[0] + (B[i][0] - a[0]) * k).toFixed(1)},${(a[1] + (B[i][1] - a[1]) * k).toFixed(1)}`).join(' '));
        if (D0.length === D1.length) dots.forEach((c, i) => { c.setAttribute('cx', (D0[i][0] + (D1[i][0] - D0[i][0]) * k).toFixed(1)); c.setAttribute('cy', (D0[i][1] + (D1[i][1] - D0[i][1]) * k).toFixed(1)); }); })); } }
  /* 순위 줄: 자리가 바뀐 줄만 예전 자리에서 미끄러져 옴(FLIP) */
  $$('.sp-rdl li[data-rk]', el).forEach(li => { const o = S.rows[li.dataset.rk]; if (o == null) return; const dy = o - li.getBoundingClientRect().top; if (Math.abs(dy) < 2) return;
    li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' }); });
}
/* 연결해서 보기: 다각형 꼭짓점 ↔ 순위 줄(같은 프로그램을 함께 밝힘), 칸 색 표는 가리킨 칸의 줄 · 열을 함께 */
function spPerfLink(el) {
  const w = $('.sp-rdw', el);
  if (w) { const on = k => { w.classList.toggle('hl', !!k); $$('[data-rk]', w).forEach(x => x.classList.toggle('hi', x.dataset.rk === k)); };
    $$('[data-rk]', w).forEach(x => { x.addEventListener('mouseenter', () => on(x.dataset.rk)); x.addEventListener('mouseleave', () => on('')); x.addEventListener('focus', () => on(x.dataset.rk)); x.addEventListener('blur', () => on('')); }); }
  const hm = $('.sp-pf-hm', el);
  if (hm) { hm.addEventListener('mouseover', e => { const td = e.target.closest('td,th'); if (!td) return; const ci = td.cellIndex; $$('.hx', hm).forEach(x => x.classList.remove('hx')); if (ci > 0) $$('tr', hm).forEach(tr => tr.cells[ci]?.classList.add('hx')); });
    hm.addEventListener('mouseleave', () => $$('.hx', hm).forEach(x => x.classList.remove('hx'))); }
}
/* 부드러운 선(카디널 스플라인 → 베지어) */
const spSmooth = P => P.length < 2 ? '' : P.map((p, i) => { if (!i) return `M${p[0]},${p[1]}`; const a = P[i - 2] || P[i - 1], b = P[i - 1], c = p, d = P[i + 1] || p, t = .18;
  return `C${b[0] + (c[0] - a[0]) * t},${b[1] + (c[1] - a[1]) * t} ${c[0] - (d[0] - b[0]) * t},${c[1] - (d[1] - b[1]) * t} ${c[0]},${c[1]}`; }).join('');
/* 프로그램별 교육 인원 다각형 그래프: 꼭짓점 = 프로그램(프로그램이 늘면 각도 늘어남), 고른 달(또는 전체)의 교육 인원 */
function spRadar(V) {   /* V = [{p, v}] 프로그램 순서 */
  const N = V.length, S = 360, c = S / 2, R = 118, mx = Math.max(1, ...V.map(x => x.v)), step = mx <= 20 ? 5 : mx <= 50 ? 10 : mx <= 100 ? 25 : mx <= 250 ? 50 : 100, top = Math.ceil(mx / step) * step;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  const poly = r => V.map((_, i) => pt(i, r).map(v => v.toFixed(1)).join(',')).join(' ');
  const rings = Array.from({ length: top / step }, (_, k) => (k + 1) * step);
  const P = V.map((x, i) => pt(i, x.v / top * R));
  return `<svg class="sp-rd" viewBox="0 0 ${S} ${S}" role="group" aria-label="프로그램별 교육 인원 다각형 그래프">
    ${rings.map((v, k) => `<polygon points="${poly(v / top * R)}" class="ring ${k === rings.length - 1 ? 'out' : ''}"/>`).join('')}
    ${V.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="ax"/>`; }).join('')}
    ${rings.map(v => { const [x, y] = pt(0, v / top * R); return `<text x="${x + 4}" y="${y + 3}" class="tick">${n(v)}</text>`; }).join('')}
    <polygon points="${P.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ')}" class="area"/>
    ${V.map((x, i) => { const [lx, ly] = pt(i, R + 26), [px, py] = P[i], anc = Math.abs(lx - c) < 8 ? 'middle' : lx > c ? 'start' : 'end';
      return `<g class="vx" style="--vi:${i}" tabindex="0" data-ri="${i}" data-rk="${x.p.k}" role="img" aria-label="${esc(x.p.n)} ${x.v}명"><circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" style="--fc:${SP_PC[x.p.k]}"/>
        <text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="${anc}" class="lb" style="--fc:${SP_PC[x.p.k]}">${esc(x.p.n)}</text><text x="${lx.toFixed(1)}" y="${(ly + 13).toFixed(1)}" text-anchor="${anc}" class="val">${n(x.v)}명</text></g>`; }).join('')}
  </svg>`;
}
/* 프로그램 그림에 쓰는 선 그림 모음 */
const SP_KIC = {
  robot: '<rect x="6" y="8" width="12" height="10" rx="2.5"/><path d="M12 8V5"/><circle cx="12" cy="4" r="1"/><circle cx="9.5" cy="12.5" r="1.1"/><circle cx="14.5" cy="12.5" r="1.1"/><path d="M4 12v3M20 12v3M9.5 18v2M14.5 18v2"/>',
  board: '<rect x="4" y="6" width="16" height="12" rx="2"/><circle cx="9" cy="12" r="2"/><path d="M14 10h3M14 14h3M7 6V4M12 6V4M17 6V4"/>',
  speaker: '<rect x="6" y="3.5" width="12" height="17" rx="3"/><circle cx="12" cy="14" r="3.2"/><circle cx="12" cy="7.5" r="1.2"/>',
  router: '<rect x="3.5" y="12" width="17" height="6" rx="2"/><path d="M7 15h.01M10 15h.01M8 12V8M16 12V8M9.5 6.5a4 4 0 0 1 5 0"/>',
  book: '<path d="M5 5.5A2 2 0 0 1 7 3.5h12v15H7a2 2 0 0 0-2 2z"/><path d="M5 20.5V5.5M9 8h6M9 11h4"/>',
  mat: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 12h17M12 5v14M8 8.5h.01M16 15.5h.01"/>',
  block: '<path d="M4 10h16v9H4z"/><path d="M6 10V7.5h4V10M14 10V7.5h4V10"/>',
  box: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>'
};
/* 프로그램 그림(실적 카드) */
const SP_PGIC = { aesop: 'book', jys: 'robot', atlas: 'mat', davinci: 'board', alphago: 'chip', newton: 'block', marco: 'globe' };
const spPgIc = k => { const t = SP_PGIC[k] || 'box'; return t === 'chip' ? '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></svg>'
  : t === 'globe' ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/></svg>' : `<svg viewBox="0 0 24 24">${SP_KIC[t]}</svg>`; };
/* 프로그램 카드 속 월별 작은 그래프 */
function spSpark(k, mon) {
  const v = mon.map(x => x.by[k] || 0), mx = Math.max(1, ...v); if (!mon.length) return '';
  const W = 200, H = 44, P = v.map((y, i) => [mon.length === 1 ? W / 2 : 4 + i * (W - 8) / (mon.length - 1), H - 4 - y / mx * (H - 10)]);
  const line = mon.length === 1 ? `M4,${P[0][1]}L${W - 4},${P[0][1]}` : spSmooth(P);
  return `<div class="sp-spark"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${line}L${W - 4},${H}L4,${H}Z" fill="color-mix(in srgb,var(--fc) 16%,transparent)"/><path d="${line}" fill="none" stroke="var(--fc)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <span class="sp-sub">${mon.map((x, i) => `<span>${+x.m.slice(5)}월 <b class="num">${v[i]}</b></span>`).join('')}</span></div>`;
}
/* 실적 — 참고 이미지 톤(산호 · 모래 · 숯 · 회갈색) */
let SP_PMORE = false;   /* 실적 「자세히 보기」 펼침 기억 */
const PF3_PAL = ['#E2574C', '#CDB892', '#57524D', '#A39689', '#EBA39B'];
const PF3_SUMIC = '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
function pf3Item(o) {   /* 프로그램(또는 합계) 카드: 왼쪽 그림 칸 + 이름 · 숫자 · 막대 (자세한 숫자는 마우스를 올리면) */
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0, w1 = o.g ? Math.min(100, o.tg / o.g * 100) : (o.tot ? o.tg / o.tot * 100 : 0), w2 = o.g ? Math.min(100 - w1, o.out / o.g * 100) : (o.tot ? o.out / o.tot * 100 : 0);
  const tip = `${o.nm} · ${o.tag} · ${o.fl}\n수업 ${o.k} · 학교 ${o.sch} · 목표 외 ${n(o.out)}명 · 운영 완료 ${n(o.dn)}명`;
  return `<article class="pf3-it${o.sum ? ' sum' : ''}" title="${esc(tip)}"><div class="pf3-ill" aria-hidden="true">${o.ic}</div>
   <div class="pf3-ib"><header><b>${esc(o.nm)}</b></header>
    <div class="pf3-num"><b class="num" data-cnt="${o.tg}" data-ck="${o.ck}">${n(o.tg)}</b><span>${o.g ? `/ ${n(o.g)}명` : '명'}</span><em class="num">${o.g ? pct(o.tg, o.g) + '%' : ''}</em></div>
    <div class="sp-pf-pb pf3-pb" aria-hidden="true"><i style="width:${w1}%"></i><i class="o" style="width:${w2}%"></i></div>
    <span class="sr">수업 ${o.k} · 학교 ${o.sch} · 목표 외 ${n(o.out)}명 · 운영 완료 ${n(o.dn)}명</span></div></article>`;
}
VIEWS.perf = (el, quiet) => {   /* quiet = 기수 · 권역 · 달만 바꿀 때: 들어오는 움직임 대신 예전 값에서 새 값으로 바뀌는 움직임 */
  const snap = quiet ? spPerfSnap(el) : null;
  const all = DB.sp.cls.filter(c => SP_TERM === '전체' || SP.termOf(c) === SP_TERM);
  const L = all.filter(c => SP_PREG === '전체' || c.reg === SP_PREG);
  const gk = SP_TERM === '1' ? 'g1' : SP_TERM === '2' ? 'g2' : 'goal', regOnly = SP_PREG !== '전체';
  const sum = (C, f) => C.reduce((a, c) => a + (+f(c) || 0), 0);
  const ppl = C => sum(C, c => c.n), tgt = C => sum(C, c => SP.target(c)), done = C => sum(C.filter(c => c.st?.att), c => c.n);
  const R = SP.P.map(p => { const C = L.filter(c => c.prog === p.k), g = regOnly ? 0 : p[gk] || 0, tg = tgt(C), tot = ppl(C);
    return { p, C, g, tot, tg, out: tot - tg, dn: done(C), sch: new Set(C.map(c => c.sch)).size, r: g ? tg / g : 0 }; });
  const T = { g: sum(R, x => x.g), tot: ppl(L), tg: tgt(L), dn: done(L), k: L.length, sch: new Set(L.map(c => c.sch)).size };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0, rate = pct(T.tg, T.g);
  /* 월별 교육 인원(수업 시작 달 기준) */
  const M = [...new Set(L.map(c => c.start.slice(0, 7)))].sort(), mon = M.map(m => { const by = {}; L.filter(c => c.start.startsWith(m)).forEach(c => by[c.prog] = (by[c.prog] || 0) + (+c.n || 0)); return { m, by, t: Object.values(by).reduce((a, b) => a + b, 0) }; });
  if (SP_PMON !== '전체' && !M.includes(SP_PMON)) SP_PMON = '전체';
  const mMax = Math.max(1, ...mon.map(x => x.t)), step = mMax <= 50 ? 10 : mMax <= 100 ? 25 : mMax <= 250 ? 50 : mMax <= 500 ? 100 : 250, top = Math.ceil(mMax / step) * step;
  /* 운영 단계 현황 */
  const ST = [['conf', '확정'], ['inst', '강사 배정'], ['pre', '사전 서류'], ['class', '수업'], ['att', '출석 확인'], ['post', '사후 서류']].map(([k, l]) => ({ k, l, v: L.filter(c => c.st?.[k]).length }));
  /* 권역 × 프로그램 */
  const regs = spRegs(), cell = (r, p) => ppl(all.filter(c => c.reg === r && c.prog === p)), cMax = Math.max(1, ...regs.flatMap(r => SP.P.map(p => cell(r, p.k))));
  const shade = v => !v ? '#F6F2EC' : `color-mix(in srgb,#E2574C ${Math.round(12 + v / cMax * 62)}%,#fff)`;
  const termLb = SP_TERM === '전체' ? '전체 기간' : `${SP_TERM}기`;
  el.innerHTML = `<div class="sp-perf pf3">
   <div class="sp-pf-bar"><div class="seg" role="group" aria-label="기수">${[['전체', '전체'], ...SP.TERM.map(t => [t[0], `${t[1]} <small>${spMD(t[2])}~${spMD(t[3])}</small>`])].map(([k, l]) => `<button type="button" class="seg-b" data-tm="${k}" aria-pressed="${SP_TERM === k}">${l}</button>`).join('')}</div>
    <span class="sp"></span><div class="seg" role="group" aria-label="권역">${['전체', ...regs].map(r => `<button type="button" class="seg-b" data-pr="${r}" aria-pressed="${SP_PREG === r}">${r === '전체' ? '전체 권역' : r}</button>`).join('')}</div>
    <button class="btn xl" type="button" id="spPXl">${ic('dl')}엑셀 다운로드</button></div>
   ${(() => { /* 위: 월별 추이(교육 인원 · 목표 실적) + 큰 숫자 — 참고 이미지의 추이 카드 */
     const V = mon.map(x => x.t), G = mon.map(x => tgt(L.filter(c => c.start.startsWith(x.m)))), mx = Math.max(4, ...V), W = 600, H = 150, nn = Math.max(1, mon.length - 1);
     const X = i => mon.length === 1 ? W / 2 : 14 + i * (W - 28) / nn, Y = v => H - 16 - v / mx * (H - 34);
     const P1 = V.map((v, i) => [X(i), Y(v)]), P2 = G.map((v, i) => [X(i), Y(v)]), l1 = mon.length > 1 ? spSmooth(P1) : '', l2 = mon.length > 1 ? spSmooth(P2) : '';
     return `<section class="card sp-pf-hero"><div class="sp-pf-hl"><div class="card-h"><h2>월별 교육 인원</h2><span class="sp-sub">${termLb}${regOnly ? ' · ' + esc(SP_PREG) : ''} · 수업 시작 달 기준</span></div>
      ${mon.length > 1 ? `<svg viewBox="0 0 ${W} ${H}" class="sp-pf-ln" role="img" aria-label="월별 교육 인원 ${mon.map((x, i) => `${+x.m.slice(5)}월 ${V[i]}명`).join(', ')}"><defs><linearGradient id="spPfG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2574C" stop-opacity=".28"/><stop offset="1" stop-color="#E2574C" stop-opacity="0"/></linearGradient></defs>
        <path d="${l1}L${X(mon.length - 1)},${H - 12}L${X(0)},${H - 12}Z" fill="url(#spPfG)"/><path d="${l2}" class="l2" pathLength="1"/><path d="${l1}" class="l1" pathLength="1"/>
        ${P1.map((q, i) => `<g class="pt"><circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${i === V.length - 1 || V[i] === Math.max(...V) ? 4.5 : 3}"/>${i === V.length - 1 || V[i] === Math.max(...V) ? '' : '<!--'}<text x="${q[0].toFixed(1)}" y="${(q[1] - 10).toFixed(1)}" text-anchor="middle">${n(V[i])}</text>${i === V.length - 1 || V[i] === Math.max(...V) ? '' : '-->'}</g>`).join('')}</svg>
        <div class="sp-pf-ax">${mon.map(x => `<span>${+x.m.slice(5)}월</span>`).join('')}</div>
        <ul class="sp-pf-lg"><li><i class="a"></i>교육 인원</li><li><i class="b"></i>목표 실적(대상 인원)</li></ul>` : `<p class="sp-kd">${mon.length ? `${+mon[0].m.slice(5)}월 한 달만 있어요 · 교육 인원 ${n(V[0])}명` : '해당하는 수업이 없어요'}</p>`}</div>
      <div class="pf3-sum">
       <small class="pf3-lb">교육 인원</small>
       <b class="pf3-big num"><span data-cnt="${T.tot}" data-ck="tot">${n(T.tot)}</span><em>명</em></b>
       <p class="pf3-sub">수업 ${T.k}건 · 학교 ${T.sch}곳 · 차시 ${n(sum(L, c => c.ses))}</p>
       <div class="pf3-goal"><div class="pf3-gh"><span>목표 달성률</span><b class="num">${regOnly || !T.g ? '—' : `<span data-cnt="${rate}" data-ck="rate">${rate}</span>%`}</b></div>
        <div class="sp-kd-sl pf3-sl" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${regOnly || !T.g ? 0 : Math.min(100, rate)}" aria-label="목표 달성률 ${regOnly || !T.g ? '셈하지 않음' : rate + '%'}"><i style="width:${regOnly || !T.g ? 0 : Math.min(100, rate)}%"></i><b style="left:${regOnly || !T.g ? 0 : Math.min(100, rate)}%"></b></div>
        <small>${regOnly ? '권역을 고르면 목표는 셈하지 않아요' : T.g ? `목표 실적 <b class="num" data-cnt="${T.tg}" data-ck="tg">${n(T.tg)}</b>명 / 목표 ${n(T.g)}명` : '이 기수 목표가 아직 없어요'}</small></div>
</div></section>`; })()}
   ${(() => { /* 원형 두 장: 권역별 · 학교급별 교육 인원 */
     const RG = regs.map(r => [r, ppl(L.filter(c => c.reg === r))]).filter(d => d[1]).sort((a, b) => b[1] - a[1]).map((d, i) => [...d, PF3_PAL[i % PF3_PAL.length]]), LV = [['초등학교', '초', PF3_PAL[0]], ['중학교', '중', PF3_PAL[1]], ['고등학교', '고', PF3_PAL[2]]].map(([l, v, c]) => [l, ppl(L.filter(c2 => spLv(c2) === v)), c]).filter(d => d[1]);
     const lg = D => `<ul class="sp-dlg">${D.map(d => `<li title="${esc(d[0])} ${n(d[1])}명"><i style="background:${d[2]}"></i><span>${esc(d[0])}</span><b class="num">${pct(d[1], T.tot)}%</b></li>`).join('')}</ul>`;
     return `<div class="sp-pf-dn2 pf3-two"><section class="card sp-kd-dn pf3-dn"><h2>권역별 교육 인원</h2><div class="sp-kd-dw">${spDonutSvg(RG.length ? RG : [['없음', 0, '#ccc']], n(T.tot), '명')}${lg(RG)}</div></section>
      <section class="card sp-kd-dn pf3-dn"><h2>학교급별 교육 인원</h2><div class="sp-kd-dw">${spDonutSvg(LV.length ? LV : [['없음', 0, '#ccc']], n(T.tot), '명')}${lg(LV)}</div></section></div>`; })()}
    <section class="card pf3-stage"><div class="pf3-stl"><div class="card-h"><h2>운영 단계 현황</h2><span class="sp-sub">수업 ${T.k}건 중 끝낸 수</span></div>
      <div class="pf3-use"><div class="pf3-gh"><span>운영 완료율</span><b class="num">${pct(ST[4].v, T.k)}%</b></div><div class="sp-kd-sl pf3-sl" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(ST[4].v, T.k)}" aria-label="출석 확인까지 끝난 수업 ${pct(ST[4].v, T.k)}%"><i style="width:${pct(ST[4].v, T.k)}%"></i><b style="left:${pct(ST[4].v, T.k)}%"></b></div><small>출석 확인까지 끝난 수업 ${ST[4].v}건</small></div></div>
     <div class="sp-pf-vb pf3-bars" role="img" aria-label="${ST.map(x => `${x.l} ${x.v}건`).join(', ')}">${ST.map((x, i) => `<div class="col"><b class="num">${x.v}</b><div class="bb"><i style="height:${Math.max(3, pct(x.v, T.k))}%;--d:${i * 50}ms"></i></div><span>${x.l}</span></div>`).join('')}</div></section>
   <section class="pf3-items" aria-label="프로그램별 실적"><div class="pf3-ih"><h2>프로그램별 실적</h2><span class="sp-sub">${termLb}${regOnly ? ' · ' + esc(SP_PREG) : ''} · 목표 대비</span></div>
    <div class="pf3-grid">${R.map(x => pf3Item({ ic: spPgIc(x.p.k), nm: x.p.n, tag: x.p.tgt, fl: x.p.full, tg: x.tg, g: x.g, tot: x.tot, out: x.out, k: x.C.length, sch: x.sch, dn: x.dn, ck: 'p-' + x.p.k })).join('')}
     ${pf3Item({ ic: PF3_SUMIC, nm: '모든 프로그램', tag: '합계', fl: `${termLb}${regOnly ? ' · ' + SP_PREG : ''} 프로그램 ${R.filter(x => x.C.length).length}개`, tg: T.tg, g: T.g, tot: T.tot, out: T.tot - T.tg, k: T.k, sch: T.sch, dn: T.dn, ck: 'p-all', sum: 1 })}</div></section>
   <details class="pf3-more"${SP_PMORE ? ' open' : ''}><summary><span class="pf3-mt">자세히 보기</span><span class="pf3-ms">달별 프로그램 교육 인원 · 권역 × 프로그램 표 · 셈 기준</span></summary><div class="pf3-mb">
    <section class="card sp-rdc pf3-radar"><div class="card-h"><h2>프로그램별 교육 인원</h2><span class="sp-sub">${termLb} · 수업 시작 달 기준</span><span class="sp"></span>
      <label><span class="sr">달 고르기</span><select class="sel" id="spPMon">${[['전체', '전체 달'], ...M.map(m => [m, `${m.slice(0, 4)}년 ${+m.slice(5)}월`])].map(([k, l]) => `<option value="${k}" ${SP_PMON === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
     ${(() => { const C = SP_PMON === '전체' ? L : L.filter(c => c.start.startsWith(SP_PMON)), V = SP.P.map(p => ({ p, v: ppl(C.filter(c => c.prog === p.k)), k: C.filter(c => c.prog === p.k).length })), tot = V.reduce((a, x) => a + x.v, 0);
       return !L.length ? '<p class="sp-kd">해당하는 수업이 없어요</p>' : `<div class="sp-rdw"><div class="sp-rdbox">${spRadar(V)}<div class="sp-ptip" hidden></div></div>
       <ol class="sp-rdl">${[...V].sort((a, b) => b.v - a.v).map(x => `<li data-rk="${x.p.k}" style="--fc:${SP_PC[x.p.k]}"><span class="nm"><i></i>${esc(x.p.n)}</span><span class="sp-rdb"><i style="width:${tot ? x.v / Math.max(...V.map(y => y.v)) * 100 : 0}%"></i></span><b class="num">${n(x.v)}<small>명</small></b><small class="num">${tot ? Math.round(x.v / tot * 100) : 0}%</small></li>`).join('')}
        <li class="tot"><span class="nm">합계</span><span></span><b class="num">${n(tot)}<small>명</small></b><small class="num">${SP_PMON === '전체' ? '' : `수업 ${C.length}건`}</small></li></ol></div>`; })()}</section>
   <section class="card pf3-hm"><div class="card-h"><h2>권역 × 프로그램 교육 인원</h2><span class="sp-sub">${termLb} · 진할수록 많음</span></div>
    <div class="tbl-wrap sp-flat" tabindex="0" role="region" aria-label="권역 프로그램 교육 인원 표"><table class="sp-pf-hm"><thead><tr><th>권역</th>${SP.P.map(p => `<th>${esc(p.n)}</th>`).join('')}<th>계</th></tr></thead><tbody>
     ${regs.map(r => `<tr class="${SP_PREG === r ? 'on' : ''}"><th>${esc(r)}</th>${SP.P.map(p => { const v = cell(r, p.k); return `<td style="--i:${SP.P.indexOf(p) + regs.indexOf(r)};background:${shade(v)};color:${v ? '#3A2622' : '#8A8178'}"><span class="num">${v ? n(v) : '·'}</span></td>`; }).join('')}<td class="sum num">${n(ppl(all.filter(c => c.reg === r)))}</td></tr>`).join('')}
     <tr class="tot"><th>계</th>${SP.P.map(p => `<td class="sum num">${n(ppl(all.filter(c => c.prog === p.k)))}</td>`).join('')}<td class="sum num">${n(ppl(all))}</td></tr></tbody></table></div></section>
   <p class="sp-demo">목표 실적 = 교육 대상에 맞는 학생(대상 인원), 목표 외 = 교육 인원에서 대상 인원을 뺀 인원, 운영 완료 = 출석 확인이 끝난 수업의 교육 인원. 운영 시트 「실적」 시트와 같은 셈이에요. 미리보기 예시 수업 기준이에요.</p></div></details></div>`;
  $$('[data-tm]', el).forEach(b => b.onclick = () => { SP_TERM = b.dataset.tm; VIEWS.perf(el, 1); $(`[data-tm="${SP_TERM}"]`, el)?.focus(); });
  $$('[data-pr]', el).forEach(b => b.onclick = () => { SP_PREG = b.dataset.pr; VIEWS.perf(el, 1); $(`[data-pr="${CSS.escape(SP_PREG)}"]`, el)?.focus(); });
  $('#spPXl', el).onclick = e => spPerfXlsx(L, all, [SP_TERM === '전체' ? '' : SP_TERM + '기', SP_PREG === '전체' ? '' : SP_PREG].filter(Boolean), e.currentTarget);
  if (!quiet) spPerfAnim(el); else spPerfMorph(el, snap);
  spPerfLink(el);
  const mo = $('.pf3-more', el); if (mo) mo.ontoggle = () => { SP_PMORE = mo.open; };
  const pm = $('#spPMon', el); if (pm) pm.onchange = () => { SP_PMON = pm.value; VIEWS.perf(el, 1); $('#spPMon', el)?.focus(); };
  /* 꼭짓점 설명: 마우스 · 키보드 초점 */
  const rb = $('.sp-rdbox', el); if (rb) { const tip = $('.sp-ptip', rb), C = SP_PMON === '전체' ? L : L.filter(c => c.start.startsWith(SP_PMON));
    $$('.vx', rb).forEach(g => { const p = SP.P[+g.dataset.ri], CC = C.filter(c => c.prog === p.k), r = R.find(x => x.p.k === p.k);
      const show = () => { tip.innerHTML = `<b>${esc(p.n)} · ${n(ppl(CC))}명</b><span style="--fc:${SP_PC[p.k]}"><i></i>수업<b class="num">${CC.length}건</b></span><span style="--fc:${SP_PC[p.k]}"><i></i>학교<b class="num">${new Set(CC.map(c => c.sch)).size}곳</b></span><span style="--fc:${SP_PC[p.k]}"><i></i>목표 실적<b class="num">${n(tgt(CC))}명</b></span>${SP_PMON === '전체' && r.g ? `<span style="--fc:${SP_PC[p.k]}"><i></i>목표 대비<b class="num">${pct(r.tg, r.g)}%</b></span>` : ''}`;
        tip.hidden = false; const br = rb.getBoundingClientRect(), gr = g.getBoundingClientRect(); let x = gr.right - br.left + 10; if (x + 180 > br.width) x = gr.left - br.left - 186; tip.style.left = `${Math.max(0, x)}px`; tip.style.top = `${Math.max(0, gr.top - br.top - 10)}px`; g.classList.add('on'); };
      g.onmouseenter = g.onfocus = show; g.onmouseleave = g.onblur = () => { tip.hidden = true; g.classList.remove('on'); }; }); }
};

/* ───────── 수업 회차 읽기 ─────────
   수업 날짜는 교육 일정 글(예: 「11/24, 11/26, 12/1 13:40~16:30」)에서 읽음. 시간이 뒤에 한 번만 있으면 앞 날짜들에 같이 붙임 */
function spSessions(c) {
  const out = [], pend = [], y0 = +c.start.slice(0, 4), m0 = +c.start.slice(5, 7);
  String(c.sched || '').replace(/(\d{1,2})\/(\d{1,2})|(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})/g, (_, m, d, t1, t2) => {
    if (m) { const y = +m < m0 ? y0 + 1 : y0; const o = { date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t: '' }; out.push(o); pend.push(o); }
    else { pend.splice(0).forEach(o => o.t = `${t1}–${t2}`); }
  });
  if (!out.length && c.start) { out.push({ date: c.start, t: '' }); if (c.end && c.end !== c.start) out.push({ date: c.end, t: '' }); }
  return out.map((o, i) => ({ ...o, no: i + 1, of: out.length }));
}
/* 날짜별 수업 회차 · 교구 배송 · 반납 (달력에 씀) */
function spCalEvents(opt) {
  opt = opt || { cls: true, kit: true };
  const E = {}, add = (d, e) => (E[d] = E[d] || []).push(e);
  DB.sp.cls.forEach(c => {
    if (opt.cls) spSessions(c).forEach(s => add(s.date, { k: 'cls', c, t: s.t, no: s.no, of: s.of }));
    if (opt.kit && SP.kitsOf(c).length) {
      const sd = c.st?.kout || SP.sendDue(c), bd = c.st?.kin || SP.backDue(c);
      if (sd) add(sd, { k: 'out', c, done: !!c.st?.kout });
      if (bd) add(bd, { k: 'in', c, done: !!c.st?.kin });
    }
  });
  Object.values(E).forEach(L => L.sort((a, b) => ({ out: 0, cls: 1, in: 2 }[a.k] - { out: 0, cls: 1, in: 2 }[b.k]) || (a.t || '').localeCompare(b.t || '')));
  return E;
}
const spShort = c => c.sch.replace(/(초등|중|고등|여자고등|여자중)?학교$/, m => m.startsWith('초') ? '초' : m.includes('중') ? '중' : '고');

/* ───────── 달력(방학집중형과 같은 화면)에 「수업」 「교구」 층을 더함 ─────────
   원래 달력(쓴 날 · 지급일 · 팀 일정 · 행사)을 그대로 그린 뒤 덧붙임. 행사 · 팀 일정 · 수업은 「현황 센터로 보내기」로 사업 현황 센터에 감 */
XC.lay.cls = XC.lay.cls ?? 1; XC.lay.kit = XC.lay.kit ?? 1;
const SP_VOUCH0 = VIEWS.vouch;
VIEWS.vouch = (el, re) => {
  SP_VOUCH0(el, re);
  const L = XC.lay, E = spCalEvents({ cls: !!L.cls, kit: !!L.kit });
  /* 층 단추 */
  const ev = $('.xc-ly[data-ly="ev"]', el);
  if (ev) {
    ev.insertAdjacentHTML('afterend', `<button type="button" class="xc-ly sp-lc" data-ly="cls" aria-pressed="${!!L.cls}"><i></i>수업</button><button type="button" class="xc-ly sp-lk" data-ly="kit" aria-pressed="${!!L.kit}"><i></i>교구</button>`);
    $$('.xc-ly.sp-lc,.xc-ly.sp-lk', el).forEach(b => b.onclick = () => { L[b.dataset.ly] = L[b.dataset.ly] ? 0 : 1; refresh(); });
  }
  /* 날짜 칸: 수업(학교 줄인 이름, 프로그램 색) + 교구 배송 · 반납 수 */
  $$('.xc-d[data-k]', el).forEach(d => {
    const X = E[d.dataset.k] || [], box = $('.xc-ev', d); if (!X.length || !box) return;
    const C = X.filter(e => e.k === 'cls'), O = X.filter(e => e.k === 'out'), I = X.filter(e => e.k === 'in');
    const mine = C.map(e => `<i class="sp-xc" style="--pc:${SP_PC[e.c.prog] || '#999'}" title="${esc(e.c.sch)} · ${esc(spProg(e.c).n)}${e.t ? ' · ' + e.t : ''}"><b>${esc(spShort(e.c))}</b></i>`)
      .concat(O.length || I.length ? [`<i class="sp-xk">${O.length ? `<b class="${O.every(e => e.done) ? 'sp-done' : ''}">배송 ${O.length}</b>` : ''}${I.length ? `<b class="in ${I.every(e => e.done) ? 'sp-done' : ''}">반납 ${I.length}</b>` : ''}</i>`] : []);
    const old = $$(':scope > i:not(.xc-more)', box).map(x => x.outerHTML), more0 = +(($('.xc-more', box)?.textContent || '').replace(/\D/g, '')) || 0;
    const all = mine.concat(old), hid = all.length - 4 + more0;
    box.innerHTML = all.slice(0, 4).join('') + (hid > 0 ? `<i class="xc-more">+${hid}</i>` : '');
    /* 휴대폰: 칸이 좁아 글 대신 색 점(수업 = 프로그램 색, 교구 = 노랑 · 청록) */
    box.insertAdjacentHTML('beforeend', `<span class="sp-xdots" aria-hidden="true">${C.map(e => `<i style="--pc:${SP_PC[e.c.prog] || '#999'}"></i>`).join('')}${O.map(() => '<i class="o"></i>').join('')}${I.map(() => '<i class="n"></i>').join('')}</span>`);
    d.setAttribute('aria-label', `${+d.dataset.k.slice(8)}일 ${C.length ? `수업 ${C.length}건` : ''}`.trim());
  });
  /* 고른 날 오른쪽 칸: 수업 · 교구를 맨 위에 */
  const side = $('#xcSide', el); if (!side) return;
  const paint = () => {
    if (side.querySelector('.sp-xside')) return;
    const k = XC.sel, X = E[k] || []; if (!X.length) return;
    const C = X.filter(e => e.k === 'cls'), K = X.filter(e => e.k !== 'cls');
    const html = `<div class="sp-xside">${C.length ? `<h4 class="xc-h4">수업 <span class="num">${C.length}</span></h4><ol class="xc-ls">${C.map(e => `<li><button type="button" data-spo="${e.c.id}" style="--c:${SP_PC[e.c.prog] || '#999'}"><i></i><span><small>${esc(e.t || '시간 협의')} · ${esc(spProg(e.c).n)} · ${e.no}/${e.of}회차</small><b>${esc(e.c.sch)}</b><em>${e.c.main?.n ? `강사 ${esc(e.c.main.n)}${e.c.asst?.n ? ' · ' + esc(e.c.asst.n) : ''}` : '주강사 배정 필요'} · ${e.c.n}명${e.c.meal ? ' · 도시락' : ''}</em></span></button></li>`).join('')}</ol>` : ''}
      ${K.length ? `<h4 class="xc-h4">교구</h4><ol class="xc-ls">${K.map(e => `<li><button type="button" data-spo="${e.c.id}" style="--c:${e.k === 'out' ? '#E8A33D' : '#1E8A9A'}" class="${e.done ? 'dn' : ''}"><i></i><span><small>교구 ${e.k === 'out' ? '배송' : '반납'}${e.c.kit?.vendor && e.k === 'out' ? ' · 업체 배송' : ''}</small><b>${esc(e.c.sch)}</b><em>${SP.kitsOf(e.c).filter(x => e.k === 'out' || x.back).map(x => `${esc(x.n)} ${x.q}`).join(' · ')}</em></span><u>${e.done ? '완료' : '예정'}</u></button></li>`).join('')}</ol>` : ''}</div>`;
    const sh = side.querySelector('.xc-sh'); if (sh) sh.insertAdjacentHTML('afterend', html); else side.insertAdjacentHTML('afterbegin', html);
    side.querySelector('.xc-empty')?.remove();
    $$('[data-spo]', side).forEach(b => b.onclick = () => spDrOpen(b.dataset.spo, b));
  };
  paint();
  if (!side._spObs) { side._spObs = new MutationObserver(() => paint()); side._spObs.observe(side, { childList: true }); }
};

/* ───────── 캔이 매니저 알림 (종 · 대화) ─────────
   교구 배송: 배송 예정일(수업 7일 전) 3일 전부터, 담당자 이름을 붙여서. 로그인한 사람이 담당자면 「내 배송」으로 먼저
   교구 반납: 반납 예정일(수업 다음 날)이 지났는데 반납 완료가 아닐 때
   사전 서류: 수업 7일 전부터, LMS 학생 명단 확인: 수업 3일 전부터 (아직 처리 안 했을 때) */
const spMe = () => String(($('#meName') || {}).textContent || '').trim();
function spAlerts() {
  const today = spToday(), me = spMe(), out = [];
  (DB.sp.apps || []).filter(spAppTodo).forEach(a => out.push({ k: `sp-app:${a.id}:${a.state}:${a.at}`, kind: '사이트 신청', c: a.state === 'new' ? '#C0392B' : a.state === 'changed' ? '#E8A33D' : '#8A8DA0', d: String(a.at || '').slice(0, 10),
    t: `${a.sch} ${SP.PK[a.prog]?.n || ''} ${a.state === 'new' ? '새 신청' : a.state === 'changed' ? '신청 바뀜' : '신청 취소'}`, s: a.state === 'changed' && a.chg ? a.chg.map(x => `${SP_AF.find(y => y[0] === x.f)?.[1]} ${spAppVal(x.f, x.from)} → ${spAppVal(x.f, x.to)}`).join(' · ') : `${spMD(a.start)} ~ ${spMD(a.end)} · ${a.n}명`, go: 'cls', st: a.state }));
  (DB.sp.formRows || []).forEach(o => { const f = (DB.sp.form || {})[o.key]; if (f && (f.st === 'new' || f.st === 'changed')) out.push({ k: `sp-form:${o.key}:${f.st}:${f.at}`, kind: '사전 정보 신청', c: f.st === 'new' ? '#C0392B' : '#E8A33D', d: String(f.at || '').slice(0, 10),
    t: `${o.sch} ${SP.PK[o.pk]?.n || ''} ${f.st === 'new' ? '사전 정보 신청' : '신청 내용 바뀜'}`, s: `${o.tch} 선생님 · ${o.s ? spMD(o.s) : '일자 미정'} · ${o.n || '-'}명`, go: 'apply', st: f.st }); });
  const AS = DB.sp.appsSync; if (AS && AS.ok === false) out.push({ k: `sp-applogin:${AS.at2}`, kind: '사이트 로그인', c: '#C0392B', d: today, t: '디지털새싹 사이트 로그인이 풀렸어요', s: '로그인해 주시면 신청 확인을 이어서 해요', go: 'cls', hot: true });
  (DB.sp.docIn || []).filter(x => dday(x.at) >= -7).forEach(x => out.push({ k: `sp-docin:${x.id}`, kind: '서류 접수', c: '#2E9E62', d: x.at,
    t: `${x.sch} ${x.name} ${x.w === 'pre' ? '사전' : '사후'} 서류 ${x.docs.length}개`, s: `${x.docs.slice(0, 2).join(' · ')}${x.docs.length > 2 ? ` 외 ${x.docs.length - 2}개` : ''}${x.fin ? ' · 모두 냄' : x.left ? ` · 남은 ${x.left}개` : ''}`, go: 'docs', w2: x.w }));
  DB.sp.cls.filter(c => !c.past).forEach(c => {   /* 이미 끝난 수업(past)은 알림 없음 */
    const K = SP.kitsOf(c), st = c.st || {}, sd = SP.sendDue(c), bd = SP.backDue(c), who = spKitWho();
    if (K.length && !st.kout && dday(sd) <= 3) out.push({ k: `sp-send:${c.id}:${sd}:${who}`, kind: '교구 배송', c: '#E8A33D', d: sd, mine: !!me && who === me, who,
      t: `${c.sch} 교구 배송`, s: `${spDd(sd)} · ${who ? (who === me ? '내 담당' : '담당 ' + who) : '담당자 없음'}`, go: 'kits', hot: sd <= today, id: c.id });
    if (K.length && st.kout && !st.kin && bd <= today) out.push({ k: `sp-back:${c.id}:${bd}`, kind: '교구 반납', c: '#1E8A9A', d: bd, who,
      t: `${c.sch} 교구 반납 확인`, s: `반납 예정 ${spMD(bd)} · ${spDd(bd)}`, go: 'kits', hot: bd < today, id: c.id });
    if (!st.class && !st.pre && c.start >= today && dday(c.start) <= 7) out.push({ k: `sp-pre:${c.id}`, kind: '사전 서류', c: '#7A5AF8', d: c.start,
      t: `${c.sch} 사전 서류`, s: `수업 ${spDd(c.start)}`, go: 'cls', hot: dday(c.start) <= 3, id: c.id });
    const pd = spDocState(c, 'post');
    if (!st.post && pd.need && !pd.all && c.end < today) out.push({ k: `sp-post:${c.id}:${pd.got}`, kind: '사후 서류', c: '#C0392B', d: c.end,
      t: `${c.sch} 사후 서류 ${pd.need - pd.got}개 안 냄`, s: `수업 끝남 ${spMD(c.end)} · ${pd.P.filter(p => p.rows.some(x => !x.at)).map(p => p.name).join(' · ')}`, go: 'cls', hot: dday(c.end) <= -3, id: c.id });
    if (!st.class && !st.lms && c.start >= today && dday(c.start) <= 3) out.push({ k: `sp-lms:${c.id}`, kind: 'LMS', c: '#2C7BD0', d: c.start,
      t: `${c.sch} LMS 학생 명단 확인`, s: `수업 ${spDd(c.start)}`, go: 'cls', hot: true, id: c.id });
  });
  return out.sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || a.d.localeCompare(b.d));
}
const SP_NT0 = ntItems;
let SP_MG_IN = false;   /* 캔이 매니저 대화를 만드는 동안은 원본이 알림을 한 건씩 말하지 않게(디지털새싹 알림은 아래에서 종류별로 묶어서 말함) */
ntItems = function () { return SP_MG_IN ? SP_NT0() : [...spAlerts().map(x => ({ ...x, t: x.mine ? `[내 배송] ${x.t}` : x.t })), ...SP_NT0()]; };
const SP_MG0 = mgScript;
/* 같은 종류 알림은 한 말풍선에 묶음: 학교 목록 6개까지 + 「외 n건」, 급한 것이 있으면 주황 */
mgScript = function () {
  SP_MG_IN = true; let out; try { out = SP_MG0(); } finally { SP_MG_IN = false; }
  const A = spAlerts(), me = spMe(), K = k => A.filter(x => x.kind === k);
  const li = L => mgList(L.slice(0, 6).map(x => ({ c: x.c, tm: x.kind === '사이트 신청' ? ({ new: '새로', changed: '바뀜', canceled: '취소' })[x.st] : x.kind === '서류 접수' ? (x.d === spToday() ? '오늘' : spMD(x.d)) : x.kind === '교구 반납' || x.kind === '사후 서류' ? spMD(x.d) : spDd(x.d), t: x.t.replace(/ (교구 배송|교구 반납 확인|사전 서류|LMS 학생 명단 확인)$/, ''), s: x.s }))) + (L.length > 6 ? `<p class="mg-more">외 ${L.length - 6}건</p>` : '');
  const G = [
    [K('사이트 신청'), L => { const c = s => L.filter(x => x.st === s).length; return `디지털새싹 사이트에서 신청을 확인했어요. 새 신청 <b>${c('new')}건</b>${c('changed') ? ` · 바뀐 신청 <b>${c('changed')}건</b>` : ''}${c('canceled') ? ` · 취소 <b>${c('canceled')}건</b>` : ''}이에요.`; }, '<a class="mg-act" href="#cls" data-mg-apps="1">신청 보기</a>'],
    [K('사전 정보 신청'), L => `선생님이 구글폼으로 사전 정보 신청을 냈어요. 새 신청 <b>${L.filter(x => x.st === 'new').length}건</b>${L.some(x => x.st === 'changed') ? ` · 고쳐서 다시 낸 신청 <b>${L.filter(x => x.st === 'changed').length}건</b>` : ''}이에요. 내용을 보고 보완 요청을 하거나 수업으로 등록해 주세요.`, mgBtn('apply', '신청 접수')],
    [K('사이트 로그인'), () => '디지털새싹 사이트 로그인이 풀려서 신청 확인을 멈췄어요. 로그인해 주시면 이어서 확인할게요.', `<a class="mg-act" href="${SP_SITE}" target="_blank" rel="noopener">사이트 열기 ↗</a>`],
    [K('서류 접수'), L => `강사 지원센터로 서류가 새로 들어왔어요. <b>${L.length}건</b>이에요.`, `<a class="mg-act" href="#docs" data-mg-dw="${(DB.sp.docIn || []).some(x => !x.seen && x.w === 'pre') ? 'pre' : 'post'}">서류 보기</a>`],
    [A.filter(x => x.mine), L => `${esc(me)}님이 배송할 교구가 <b>${L.length}건</b> 있어요. 보내고 나면 「배송 완료」를 눌러 주세요.`, mgBtn('kits', '교구 관리')],
    [K('교구 배송').filter(x => !x.mine), L => `곧 배송할 교구가 <b>${L.length}건</b> 있어요${spKitWho() ? '' : ' · 배송 담당자를 설정에서 정해 주세요'}.`, mgBtn(spKitWho() ? 'kits' : 'set', spKitWho() ? '교구 관리' : '설정')],
    [K('교구 반납'), L => `반납 예정일이 된 교구가 <b>${L.length}건</b>이에요. 교구가 오면 「반납 완료」를 눌러 주세요.`, mgBtn('kits', '교구 관리')],
    [K('사전 서류'), L => `수업 전에 사전 서류를 챙길 학교가 <b>${L.length}곳</b>이에요.`, mgBtn('cls', '운영현황')],
    [K('LMS'), L => `수업 전에 LMS 학생 명단을 확인할 학교가 <b>${L.length}곳</b>이에요.`, mgBtn('cls', '운영현황')],
    [K('사후 서류'), L => `수업이 끝났는데 사후 서류가 다 안 들어온 학교가 <b>${L.length}곳</b>이에요.`, mgBtn('cls', '운영현황')]];
  const add = G.filter(([L]) => L.length).map(([L, h, a]) => ({ h: h(L) + li(L), a, warn: L.some(x => x.hot) }));
  out.splice(1, 0, ...add);
  return out;
};

/* ───────── 사업 현황 센터와 주고받는 일정 (사용자 정함 12-17) ─────────
   보냄: 행사 · 연차(오전 · 오후 반차 포함)만. 수업 · 교구 · 출장 · 청소는 보내지 않음. 예산 · 지출 · 큰 숫자는 원래대로 보냄(큰 숫자는 디지털새싹 기준)
   받음: 현황 센터의 공통 행사(사업이 정해지지 않은 일정)와 지출일 · 법인카드 결제일(원래 hubPayApply)만 */
const SP_HUB0 = hubSummary;   /* 교구 배송 담당자 이름(kitWho)도 같이 보냄 → 현황 센터 교구대장 연동 때 씀 */
hubSummary = function () {
  const r = SP_HUB0();
  r.kitWho = spKitWho();
  r.sched = r.sched.filter(x => x.kind === '행사' || (x.kind === '팀 일정' && /연차|반차/.test(x.title || '')));
  const L = DB.sp.cls, ses = L.reduce((a, c) => a + (+c.ses || 0), 0), ppl = L.reduce((a, c) => a + (+c.n || 0), 0);
  r.kpi = [{ name: '운영 수업', done: L.length, unit: '건', memo: '운영 시트 기준' }, { name: '운영 학교', done: new Set(L.map(c => c.sch)).size, unit: '곳', memo: '초 · 중 · 고' },
    { name: '총 차시', done: ses, unit: '차시', memo: `수업당 평균 ${L.length ? (ses / L.length).toFixed(1) : 0}차시` }, { name: '교육 인원', done: ppl, unit: '명', memo: `목표 ${n(SP.P.reduce((a, p) => a + p.goal, 0))}명` }];
  return r;
};
const SP_HUBIN0 = hubSchedApply;
hubSchedApply = function (list) {
  if (!Array.isArray(list)) return SP_HUBIN0(list);
  const NO = ['지출일', '팀 일정', '수업', '교구 발송', '교구 회수', '마감'];
  return SP_HUBIN0(list.filter(x => !String(x.pj || '').trim() && x.src !== '운영센터' && !NO.includes(x.kind || x.type || '')));
};

/* ── 메뉴: 디지털새싹에 맞게 ──
   새로: 운영현황 · 교구 관리 · 실적 (운영 묶음). 달력은 원래 화면(vouch)을 운영 묶음으로 옮기고 수업 · 교구 층을 더함
   숨김: 운영현황 · 프로그램 · 운영 월별 현황 · 수업 일정 · 강사 현황(소외지역형 운영현황 자료 기준이라 디지털새싹 수업과 맞지 않음) */
(() => {
  const HIDE = ['ops', 'prog', 'hsync', 'cal', 'insts'];
  for (let i = ROUTES.length - 1; i >= 0; i--) if (HIDE.includes(ROUTES[i].id)) ROUTES.splice(i, 1);
  const at = ROUTES.findIndex(r => r.grp === 'op') + 1;
  ROUTES.splice(at, 0,
    { id: 'cls', label: '운영현황', icon: 'list', parent: 'op', cnt: () => DB.sp.cls.filter(c => !c.past && SP.next(c) && c.start <= spToday()).length },
    { id: 'apply', label: '신청 접수', icon: 'doc', parent: 'op', cnt: () => spFormNew() },
    { id: 'kits', label: '교구 관리', icon: 'kit', parent: 'op', cnt: () => DB.sp.cls.filter(c => !c.past && c.st?.kout && !c.st?.kin && SP.backDue(c) && SP.backDue(c) < spToday() && SP.kitsOf(c).some(k => k.back)).length },
    { id: 'perf', label: '실적', icon: 'chart', parent: 'op' });
  /* 달력(방학집중형과 같은 화면, 원래 회계 묶음)을 수업 운영 묶음의 운영현황 다음으로 */
  const vi = ROUTES.findIndex(r => r.id === 'vouch');
  if (vi >= 0) { const [v] = ROUTES.splice(vi, 1); v.parent = 'op'; ROUTES.splice(ROUTES.findIndex(r => r.id === 'cls') + 1, 0, v); }
  const g = ROUTES.find(r => r.grp === 'op'); if (g) g.label = '수업 운영';
})();

/* ───────── 강사 서류 메뉴 (사용자 요청 12-20): 강의 전 · 강의 후 두 갈래만 ─────────
   강사 지원센터로 들어온 서류(DB.sp.docIn)를 시기별로 보여 주고, 시기마다 구글 드라이브 폴더 바로가기(DB.sp.docFolders = {pre, post}).
   캔이 매니저 알림과 같은 자료라 따로 쌓지 않음. 화면을 보면 그 시기 새 서류는 확인한 것으로(메뉴 숫자 줄어듦) */
let SP_DW = 'all', SP_DFE = '';   /* 보고 있는 시기, 폴더 주소 고치는 중인 시기 */
const spDocUnseen = w => (DB.sp.docIn || []).filter(x => !x.seen && (!w || x.w === w)).length;
VIEWS.docs = (el) => {
  /* SP_DW: all(전체 · 강의 전 + 강의 후 함께, 사용자 12-22) | pre | post */
  const F = DB.sp.docFolders || {}, W = { all: '전체', pre: '강의 전', post: '강의 후' }, WS = SP_DW === 'all' ? ['pre', 'post'] : [SP_DW], ALL = SP_DW === 'all';
  const L = (DB.sp.docIn || []).filter(x => WS.includes(x.w)).sort((a, b) => b.at.localeCompare(a.at));
  const missW = (c, w) => { const s = spDocState(c, w); return s.need && !s.all && (w === 'pre' ? c.start >= spToday() || !c.st?.class : c.st?.class || c.end < spToday()); };
  const stOf = c => WS.reduce((o, w) => { const s = spDocState(c, w); o.got += s.got; o.need += s.need; if (missW(c, w)) o.left.push(`${W[w]} ${s.need - s.got}개`); return o; }, { got: 0, need: 0, left: [] });
  const miss = DB.sp.cls.filter(c => WS.some(w => missW(c, w)));
  const byDay = L.reduce((a, x) => ((a[x.at] = a[x.at] || []).push(x), a), {});
  const folder = w => { const u = F[w];
    return SP_DFE === w ? `<div class="sp-dfe"><label class="sp-kd2 w"><span>${W[w]} 서류 드라이브 폴더 주소</span><input class="st-in" id="spDfU" value="${esc(u || '')}" placeholder="https://drive.google.com/drive/folders/…" autocomplete="off"></label>
        <span class="sp"></span><button type="button" class="btn sm ghost" id="spDfX">닫기</button><button type="button" class="btn sm p" id="spDfS">저장</button></div>`
      : `<div class="sp-dfb">${u ? `<a class="btn p sp-dfo" href="${esc(u)}" target="_blank" rel="noopener">${ic('link')}${W[w]} 서류 폴더 열기<span aria-hidden="true">↗</span></a>` : `<span class="sp-sub">아직 연결하지 않았어요</span>`}
        <button type="button" class="btn sm ghost" data-dfe="${w}">${u ? '폴더 주소 바꾸기' : `${ic('plus')}폴더 연결하기`}</button></div>`; };
  el.innerHTML = `<div class="sp-docs">
   <div class="sp-krow1"><div class="seg sp-kv" role="tablist" aria-label="서류 시기">${['all', 'pre', 'post'].map(w => { const u = w === 'all' ? spDocUnseen('pre') + spDocUnseen('post') : spDocUnseen(w); return `<button type="button" role="tab" class="seg-b" data-dw="${w}" aria-selected="${SP_DW === w}">${W[w]}${u ? `<span class="sp-nb num">${u}</span>` : ''}</button>`; }).join('')}</div>
</div>
   <div class="kpis sp-skpi">${[['새로 들어온 서류', L.filter(x => dday(x.at) >= -7).reduce((a, x) => a + x.docs.length, 0), '개', '최근 7일 · 강사 지원센터'], ['낸 강사', new Set(L.map(x => x.sch + x.name)).size, '명', ALL ? '서류를 낸 강사' : `${W[SP_DW]} 서류를 낸 강사`],
      ['다 낸 수업', DB.sp.cls.filter(c => WS.every(w => { const d = spDocState(c, w); return d.all || !d.need; }) && WS.some(w => spDocState(c, w).need)).length, '건', ALL ? '강의 전 · 후 서류가 모두 들어온 수업' : `${W[SP_DW]} 서류가 모두 들어온 수업`], ['덜 들어온 수업', miss.length, '건', miss.slice(0, 2).map(c => c.sch).join(' · ') || '모두 들어왔어요']]
     .map(([lb, v, u, sub]) => `<div class="kpi"><span class="lb">${lb}</span><span class="v"><b class="num">${n(v)}</b><small>${u}</small></span><span class="sub">${esc(sub)}</span></div>`).join('')}</div>
   <div class="sp-dg">
    <section class="card"><div class="card-h"><h2>들어온 서류</h2><span class="sp-sub">${ALL ? '강의 전 · 후' : W[SP_DW]} · 강사 지원센터에서 낸 것 · 최근 14일</span></div>
     ${L.length ? Object.entries(byDay).map(([d, X]) => `<div class="sp-dday"><h3>${d === spToday() ? '오늘' : spMD(d)}<small class="num">${X.length}건</small></h3><ul class="sp-din">${X.map(x => `<li class="${x.seen ? '' : 'new'}">
       <div>${ALL ? `<span class="sp-dwt ${x.w}">${W[x.w]}</span>` : ''}<b>${esc(x.sch)}</b> <span class="sp-sub">${esc(x.name)} 강사</span>${x.seen ? '' : '<em class="sp-nb">새로</em>'}</div>
       <div class="sp-dchips">${x.docs.map(t => `<span>${esc(t)}</span>`).join('')}</div>
       <div class="sp-dst">${x.fin ? '<span class="pill good">모두 냄</span>' : x.left ? `<span class="pill warn">남은 ${x.left}개</span>` : ''}<button type="button" class="btn sm ghost" data-dgo="${x.cid}">수업 보기 ${ic('r')}</button></div></li>`).join('')}</ul></div>`).join('')
       : `<p class="sp-kd">아직 들어온 ${ALL ? '' : W[SP_DW] + ' '}서류가 없어요</p>`}
     <div class="sp-dfolds">${WS.map(w => `<div class="sp-dfold"><div class="sp-dfi" aria-hidden="true">${ic('doc')}</div><div class="sp-dft"><b>${W[w]} 서류 드라이브 폴더</b><small>서류 파일은 이 폴더에서 열어 보고 관리해요</small></div>${folder(w)}</div>`).join('')}</div></section>
    <section class="card"><div class="card-h"><h2>덜 들어온 수업</h2><span class="sp-sub">${ALL ? '강의 전 · 후' : W[SP_DW]} 서류 · 낸 수 / 낼 수</span></div>
     ${miss.length ? `<ul class="sp-dmiss">${miss.sort((a, b) => a.start.localeCompare(b.start)).map(c => { const s = stOf(c); return `<li><button type="button" data-dgo="${c.id}"><span><b>${esc(c.sch)}</b><small>${esc(spProg(c).n)} · ${spMD(c.start)} ~ ${spMD(c.end)}</small>${ALL && s.left.length ? `<small class="lf">남은 서류 · ${s.left.join(' · ')}</small>` : ''}</span><span class="sp-pf-sb"><i style="width:${s.got / s.need * 100}%"></i></span><b class="num">${s.got}<small>/${s.need}</small></b></button></li>`; }).join('')}</ul>` : '<p class="sp-kd">모든 수업의 서류가 들어왔어요</p>'}</section>
   </div>
   <p class="sp-demo">서류 파일은 드라이브 폴더에서 관리해요. 여기서는 누가 무엇을 냈는지만 보여 줘요. 수업별로 낼 서류는 설정 > 강사 서류에서 정하고, 따로 받은 서류는 수업 자세히에서 체크하면 돼요.</p></div>`;
  $$('[data-dw]', el).forEach(b => b.onclick = () => { SP_DW = b.dataset.dw; SP_DFE = ''; VIEWS.docs(el); $(`[data-dw="${SP_DW}"]`, el)?.focus(); });
  $$('[data-dgo]', el).forEach(b => b.onclick = () => spDrOpen(b.dataset.dgo));
  $$('[data-dfe]', el).forEach(b => b.onclick = () => { SP_DFE = b.dataset.dfe; VIEWS.docs(el); $('#spDfU', el)?.focus(); });
  const fx = $('#spDfX', el); if (fx) fx.onclick = () => { const w = SP_DFE; SP_DFE = ''; VIEWS.docs(el); $(`[data-dfe="${w}"]`, el)?.focus(); };
  const FW = SP_DFE;   /* 고치는 중인 폴더(강의 전 / 후) */
  const fs = $('#spDfS', el); if (fs) { const go = () => { const u = $('#spDfU', el).value.trim(); fs.disabled = true; fs.textContent = '저장 중…';
      setTimeout(() => { const prev = { ...(DB.sp.docFolders || {}) }; DB.sp.docFolders = { ...prev, [FW]: u }; if (!u) delete DB.sp.docFolders[FW]; SP_DFE = ''; save(); VIEWS.docs(el);
        toastUndo(u ? `${W[FW]} 서류 폴더를 연결했어요` : `${W[FW]} 서류 폴더 연결을 풀었어요`, () => { DB.sp.docFolders = prev; save(); refresh(); }); }, 300); };
    fs.onclick = () => { const u = $('#spDfU', el).value.trim();
      if (u && !/^https:\/\/(drive|docs)\.google\.com\//.test(u)) { toast('구글 드라이브 폴더 주소(https://drive.google.com/…)를 넣어 주세요'); $('#spDfU', el).focus(); return; }
      if (F[FW] && u !== F[FW]) return spArm(fs, u ? '주소를 바꿔요 · 한 번 더 누르면 저장' : '연결을 풀어요 · 한 번 더 누르면 저장', go); go(); }; }
  /* 본 시기의 새 서류는 확인한 것으로(메뉴 숫자 · 탭 숫자 줄어듦), 이번 화면에는 「새로」 표시를 남김 */
  const un = (DB.sp.docIn || []).filter(x => WS.includes(x.w) && !x.seen); if (un.length) { un.forEach(x => x.seen = 1); save(); }
};

/* ───────── 캔이 매니저를 옆 메뉴 아래(사업 현황 센터 위)로, 위쪽 종은 없앰 (사용자 요청 12-18) ─────────
   원래 알림 단추(#ntBtn) · 창(#ntPanel)을 그대로 옮겨 씀(ntPaint · ntOpen 그대로). 창은 옆 메뉴 오른쪽에 아래 맞춤으로 열림 */
(() => { const nt = $('.tb-r .nt'), foot = $('.side-foot'); if (!nt || !foot) return;
  foot.insertBefore(nt, foot.firstChild); nt.classList.add('sp-mgdock');
  const b = $('#ntBtn'); b.classList.add('sp-mgb');
  b.innerHTML = `<span class="mg-av big sp-mgav" aria-hidden="true">${MG_AV}</span><span class="sp-mgt"><strong>캔이 매니저</strong><small id="spMgS">오늘 할 일 보기</small></span><span class="nt-c num" id="ntCnt" hidden>0</span>`;
  const place = () => { const p = $('#ntPanel'), r = $('.side')?.getBoundingClientRect(); if (!p || !r) return;
    if (innerWidth > 900 && r.width > 0 && r.right > 0) { p.style.left = `${Math.round(r.right + 12)}px`; p.style.right = 'auto'; } else { p.style.left = ''; p.style.right = ''; } };
  const open0 = ntOpen; ntOpen = function () { place(); return open0.apply(this, arguments); }; b.onclick = ntOpen;
  const paint0 = ntPaint; ntPaint = function (ring) { paint0(ring); const c = $('#ntCnt'), t = $('#spMgS'); if (t) t.textContent = c && !c.hidden ? `새 알림 ${c.textContent}건` : '오늘 할 일 보기'; };
  addEventListener('resize', () => { if (!$('#ntPanel').hidden) place(); });
})();

/* 강사 서류 메뉴 숫자 = 아직 안 본 새 서류(강의 전 + 강의 후) */
(() => { const r = ROUTES.find(x => x.id === 'docs'); if (r) r.cnt = () => spDocUnseen(); })();

spAppsSeed();
if (SP_DEMO && !DB.sp.formRows && SP_FORM_SAMPLE) spFormSeed();   /* 미리보기: 사전 정보 신청 예시 */
DB.mig = DB.mig || {}; DB.mig.plan27 = DB.mig.plan27 || 'sprout';   /* 원본(방과후) 편성표를 넣지 않음 */
if (DB.bplan?.items) DB.bplan.items = DB.bplan.items.filter(x => /^(ops|mgmt|ind)-/.test(x.id) || DB.budget.some(b => b.bm === x.id));   /* 원본 편성표 비목은 빼고 예산 시트 비목만 */
if (SP_DEMO && !DB.sp.kbud && SP_BUDK_SAMPLE) try { spBudKSet(SP_BUDK_SAMPLE); } catch (e) { console.error(e); }   /* 미리보기: 예산 시트(강원대) 예시 */
if (SP_DEMO && !DB.sp.budSync && SP_BUD_SAMPLE) try { spBudApply(SP_BUD_SAMPLE, { first: true }); } catch (e) { console.error(e); }   /* 미리보기: 예산 시트(호서대) 예시 */

/* 새싹 매니저 단추가 화면을 열 때 필요한 상태(사이트 신청 칸 펼치기 · 서류 시기)는 누를 때만 바꿈 */
document.addEventListener('click', e => { const a = e.target.closest?.('[data-mg-apps],[data-mg-dw]'); if (!a) return;
  if (a.dataset.mgApps) { SP_APPO = true; SP_APPF = 'todo'; } if (a.dataset.mgDw) SP_DW = a.dataset.mgDw; }, true);

/* 옆 메뉴 아래 「서류 센터」(디지털새싹 강사 지원센터) 이동 카드: 「사업 현황 센터」와 같은 모양으로 바로 위에 (사용자 요청 12-20)
   주소는 config.js 의 ICAN_DOC_SITE, 비어 있으면 강사 지원센터 미리보기 주소 */
(() => { const hub = $('#toDoc'); if (!hub || $('#toDocs')) return;
  const url = window.ICAN_DOC_SITE || 'https://claude.ai/artifact/18UJty6SMGMf8KCPPphDB2';
  hub.insertAdjacentHTML('beforebegin', `<a class="to-doc sp-todocs" href="${esc(url)}" id="toDocs" target="_blank" rel="noopener" title="디지털새싹 강사 서류 센터로 이동"><span class="td-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg></span><span class="td-t"><b>디지털새싹</b>강사 서류 센터</span><span class="td-go">이동하기<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg></span></a>`); })();

/* 달력에서 날짜를 누르면, 아래 자세히 칸이 화면 밖이면 그 칸까지 살짝 내려 줌 (12-21) */
document.addEventListener('click', e => { const d = e.target.closest?.('.xc-d[data-k]'); if (!d) return;
  setTimeout(() => { const sd = $('#xcSide'); if (!sd) return; const r = sd.getBoundingClientRect(); if (r.top > innerHeight - 120) sd.scrollIntoView({ block: 'nearest', behavior: UI.calm || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 60); });

/* ───────── 월별 결과보고: 원본은 학급(DB.ops)에서 읽음 → 디지털새싹은 운영현황 수업(DB.sp.cls, 호서대학교만)에서 ───────── */
rpRows = m => { const R = rpM(m);
  return (DB.sp?.cls || []).map(c => {
    const all = spSessions(c).map(x => x.date).filter(Boolean).sort(), ds = all.filter(d => d.slice(0, 7) === m); if (!ds.length) return null;
    const S = +c.ses || all.length, D = all.length, sesOf = i => Math.floor((i + 1) * S / D) - Math.floor(i * S / D);   /* 총 차시를 수업 날짜에 고르게 나눔 */
    const ses = all.reduce((a, d, i) => a + (d.slice(0, 7) === m ? sesOf(i) : 0), 0), cumSes = all.reduce((a, d, i) => a + (d.slice(0, 7) <= m ? sesOf(i) : 0), 0), p = SP.PK[c.prog];
    return { o: c, no: c.id, rg: c.area || c.reg || '', org: c.sch || '', prog: p ? p.n : (c.prog || ''), field: '창의과학', first: ds[0], last: ds[ds.length - 1], days: ds.length, ses, cumSes,
      n: R.nOv[c.id] != null ? +R.nOv[c.id] : (+c.n || 0), inst: c.main?.n || '', asst: c.asst?.n || '', rural: false, opt: '', unconf: 0 };
  }).filter(Boolean).sort((a, b) => a.rg.localeCompare(b.rg, 'ko') || a.org.localeCompare(b.org, 'ko') || String(a.prog).localeCompare(String(b.prog), 'ko')); };
/* 운영 일정 표: 「강사」 한 칸(보조는 작은 글씨) → 「주강사」 · 「보조강사」 두 칸으로 나란히 */
function spRpInst() {
  const T = $('#rqT4'); if (!T || T.dataset.sp) return; T.dataset.sp = 1;
  const rows = rpData(RP.m).rows, hd = T.querySelector('thead tr th:last-child');
  if (hd) hd.outerHTML = '<th class="c">주강사</th><th class="c">보조강사</th>';
  $$('tbody tr', T).forEach((tr, i) => { const r = rows[i], td = tr.lastElementChild; if (!r || !td) { const e = tr.querySelector('.rq-empty'); if (e) e.colSpan = 9; return; }
    td.outerHTML = `<td class="c sp-rq-in">${esc(r.inst || '—')}</td><td class="c sp-rq-in${r.asst ? '' : ' none'}">${esc(r.asst || '—')}</td>`; });
  T.querySelector('tfoot tr')?.insertAdjacentHTML('beforeend', '<td></td>');
}
{ const RD0 = rpDraw; rpDraw = a => { RD0(a); $$('#rpBody a[href="#cal"]').forEach(x => { x.href = '#ops'; x.textContent = '운영현황으로'; }); spRpInst(); $$('#rpBody .rq-tw').forEach(x => { x.tabIndex = 0; x.setAttribute('role', 'region'); x.setAttribute('aria-label', (x.closest('.rq')?.querySelector('h2')?.textContent || '표') + ' 표'); }); }; }   /* 디지털새싹은 수업 일정 메뉴 대신 운영현황 */
/* 결과보고 프로그램 글자색: 흰 바탕에서 읽히게 진한 색으로(대비 4.5 이상) */
RP_PAL.splice(0, RP_PAL.length, '#0E6134', '#2563C9', '#9A5B00', '#B03A2E', '#0A7A3E', '#3F6F0C', '#8B5A2B', '#1E3A8A', '#A82A68', '#5E6B00', '#0B7A44', '#A84E00', '#2367AE', '#A33E55', '#3A5948', '#7A5C00');

/* 앵커 톤: 지금 화면 id를 body[data-rt]에 (현황 요약은 앵커 톤의 내용 규칙에서 빠짐 — 소외지역형과 같은 방식) */
{ const DN0 = drawNav; drawNav = () => { const id = location.hash.slice(1) || 'dash'; document.body.dataset.rt = (ROUTES.find(x => x.id === id) || { id: 'dash' }).id; DN0(); }; }
