/*
 * 안전교육 인쇄 양식 4종 — 회사 원본 양식(hwp·xls를 PDF로 뽑은 것)의 선·글자 위치를 그대로 옮김
 *  - 좌표 단위: PDF를 200dpi로 본 픽셀 (A4 = 1654 × 2338). 허가서(layout.js)와 같은 방식, 여백·배율 조정 없음(원본 위치 그대로)
 *  - 글자 수와 상관없이 칸 크기는 고정. 긴 내용은 칸 안에서 글자만 작아짐
 *  1) 안전보건 교육일지   2) 산업안전보건교육 참석자 명단(한 장 42명)   3) 안전수칙 준수 서약서(1인 1장)
 *  4) 건설기계 운전원 안전교육 이수 확인서(운전원 1인 1장)
 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 글꼴 이름은 작은따옴표로 (style="…" 속성 안에 들어가므로)
  const BATANG = "'Batang','바탕','BatangChe','AppleMyungjo','Noto Serif KR',serif";
  const MALGUN = "'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo','Noto Sans KR',sans-serif";
  const GULIM = "'New Gulim','새굴림','Gulim','굴림','Malgun Gothic',sans-serif";
  const HEAD = "'HY헤드라인M','HYHeadLine-Medium','Malgun Gothic','맑은 고딕',sans-serif";

  // 작업별 교육 문구 (교육내용 2번 항목의 ○ 줄) — 2026-12-05 사용자 확인
  const TYPES = [
    ['general', '일반위험', '작업구역 출입통제, 회전체·협착 부위 방호 및 공구·보호구 상태 점검'],
    ['hot', '화기', '반경 11m 내 가연물 제거·방화포 설치, 소화기 비치 및 화재감시자 배치'],
    ['power', '정전', '전원 차단 후 잠금·표지(LOTO), 검전기로 무전압 확인 및 접지'],
    ['heavy', '중장비', '작업계획서 숙지, 신호수 배치·작업반경 내 출입금지, 제한속도 10km/h 준수'],
    ['confined', '밀폐공간', '출입 전·작업 중 산소·유해가스 측정, 환기 유지 및 감시인 상주'],
    ['height', '고소', '2m 이상 작업 시 안전대 체결, 작업발판·안전난간 확인, 하부 출입통제'],
    ['excavation', '굴착', '지하매설물 사전 확인, 굴착면 기울기·흙막이 준수, 단부 추락·장비 접근 통제'],
    ['radiation', '방사선', '관리구역 설정·출입통제, 개인선량계 착용, 선원 보관·이동 관리'],
    ['psm', 'PSM 대상설비(암모니아·LNG)', '누출·화재 시 비상조치 및 대피경로 숙지, 점화원 반입 통제, 허가 범위 외 설비·밸브 조작 금지']
  ];
  const DEFAULT_LINE = '○ 공정별 유해·위험요인 파악 및 현장 내 안전 표지판 식별';
  const typeName = id => (TYPES.find(t => t[0] === id) || [id, id])[1];
  const typeShort = id => (id === 'psm' ? 'PSM' : typeName(id));
  function autoLines(types) {
    const on = TYPES.filter(t => (types || []).indexOf(t[0]) >= 0);
    return on.length ? on.map(t => '○ ' + t[1] + ': ' + t[2]) : [DEFAULT_LINE];
  }
  const CONTENT = [
    '1. 현장 출입 절차 및 작업지역 내 공통 안전수칙 숙지',
    '○ 보호구 착용 점검, 지정 동선 준수 및 임의 출입 금지',
    '2. 당일 작업별 위험성평가 결과 및 핵심 위험요인 공유',
    null,   // ← 작업별 ○ 줄
    '3. 비상상황 발생 시 대피 경로 및 지정 대피소 안내',
    '○ 화재·재해 발생 시 부서별 피난 동선과 최종 집결지 위치 확인',
    '4. 사고 발생 시 즉시 보고 및 비상 연락 체계 숙지',
    '○ 발주부서 관리감독자 및 수급인 사업주로의 신속한 비상 연락 절차'
  ];
  function contentLines(rec) {
    const l2 = (rec.lines2 && rec.lines2.length) ? rec.lines2 : autoLines(rec.types);
    const out = [];
    CONTENT.forEach(x => { if (x === null) l2.forEach(y => out.push(y)); else out.push(x); });
    return out;
  }
  const KINDS = ['신규채용자 교육(8시간)', '작업내용 변경시 교육(2시간)', '안전보건 특별교육(16시간)', '관리감독자 교육(년간 16시간)',
    '근로자 정기교육(생산직 : 매월 2시간, 사무직 : 매월 1시간)', '기타'];

  // 서약서 본문 (원본 그대로)
  const PLEDGE = {
    intro: ['본인은 안산도시개발(주) 현장에서 계약사항을 수행함에 있어 산업재해예방을', '위하여 관련 법규 및 필수 안전수칙을 철저히 준수할 것을 다음과 같이 서약합니다.'],
    items: ['1. 나는 관련 법규 및 안산도시개발(주)에서 정한 필수안전수칙을 준수한다.', '2. 나는 감독부서 및 안전관리부서의 지시에 따르고, 제반 안전수칙을 지킨다.',
      '3. 나는 위험요인 발견 및 경미한 사고 발생 시에도 감독부서에 즉시 보고한다.', '4. 위 서약의 일부를 위반했을 때 취하는 회사의 조치를 이의 없이 따르겠다.'],
    rules: [['1', '작업 전 안전교육 이행'], ['2', '밀폐공간 작업 전 산소, 유해가스\n농도 측정'], ['3', '고소작업 시 안전벨트 체결'], ['4', '위험작업허가서 승인 후 작업'],
      ['5', '음주금지, 흡연 및 휴대폰\n사용규정 준수'], ['6', '전기 작업 전 전원차단 및 검전'], ['7', '작업에 적합한 안전보호구 착용'], ['8', '위험성 평가 시행 및 작업절차\n준수'],
      ['9', '위험통제구역 허가 없이 출입금지'], ['10', '작업장 정리정돈 철저']]
  };
  // 운전원 확인서 장비 칸 (3. 작업 중 준수사항)
  const EQUIP_KINDS = ['덤프트럭', '굴삭기', '지게차', '크레인', '기타'];   // 기타 → 직접 입력
  const equipGroup = k => (/크레인|crane/i.test(k) ? 0 : /지게차|덤프/.test(k) ? 1 : /펌프|pump/i.test(k) ? 2 : /굴삭|굴착|백호|포크레인/.test(k) ? 3 : -1);

  /* ---------- 그리기 도구 ---------- */
  function pen(font) {
    const o = [];
    const P = {
      o,
      hl: (y, x0, x1, w = 1.2, cls = '') => o.push(`<i class="fl-h ${cls}" style="left:${x0}px;top:${(y - w / 2).toFixed(1)}px;width:${x1 - x0}px;height:${w}px"></i>`),
      vl: (x, y0, y1, w = 1.2, cls = '') => o.push(`<i class="fl-v ${cls}" style="left:${(x - w / 2).toFixed(1)}px;top:${y0}px;width:${w}px;height:${y1 - y0}px"></i>`),
      fill: (x0, y0, x1, y1, c) => o.push(`<i style="position:absolute;left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;background:${c}"></i>`),
      // 글자 칸 [x0,y0,x1,y1]: a=l/c/r, fs=글자 크기, b=굵게, pre=공백 유지, just=양쪽 맞춤, fit=넘치면 줄이기, wrap=여러 줄
      tx(x0, y0, x1, y1, html, opt = {}) {
        if (html == null || html === '') return;
        // 한 줄 글자칸은 줄 높이만큼은 확보 (PDF 글자 상자는 줄 높이보다 낮아서, 그대로 두면 '넘침'으로 보고 글자를 줄여 버림)
        if (!opt.wrap) { const need = (opt.fs || 33) * 1.45, h = y1 - y0; if (h < need) { const c = (y0 + y1) / 2; y0 = c - need / 2; y1 = c + need / 2; } }
        const j = opt.a === 'l' ? 'flex-start' : opt.a === 'r' ? 'flex-end' : 'center';
        const ind = opt.indent ? 'padding-left:1.25em;text-indent:-1.05em;' : '';
        const cls = ['fl-t', opt.b ? 'b' : '', opt.wrap ? 'wrap' : '', opt.top ? 'top' : '', opt.pre ? 'pre' : '', opt.just ? 'just' : ''].join(' ');
        o.push(`<div class="${cls}" ${opt.fit ? 'data-fit' : ''} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;justify-content:${j};font-size:${opt.fs || 33}px;${opt.font ? `font-family:${opt.font};` : ''}${opt.color ? `color:${opt.color};` : ''}${opt.lh ? `line-height:${opt.lh};` : ''}${opt.wrap ? `text-align:${opt.a === 'c' ? 'center' : 'left'};` : ''}${ind}">${opt.raw ? html : `<span>${html}</span>`}</div>`);
      },
      img(src, x0, y0, w, h) { if (src) o.push(`<img class="fl-sig" src="${esc(src)}" alt="" style="left:${x0}px;top:${y0}px;width:${w}px;height:${h}px">`); },
      diag(x0, y0, x1, y1, w = 1.2) {
        const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
        o.push(`<i class="fl-h" style="left:${x0}px;top:${y0 - w / 2}px;width:${len}px;height:${w}px;transform-origin:0 50%;transform:rotate(${ang}deg)"></i>`);
      },
      sheet: (extraCls = '') => `<article class="sheet pdf form ${extraCls}"><div class="pdf-in fl" style="font-family:${font}">${o.join('')}</div></article>`
    };
    return P;
  }
  const dparts = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? [m[1], String(+m[2]), String(+m[3])] : ['', '', '']; };
  function hours(a, b) {
    if (!a || !b) return '';
    const t = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
    const d = (t(b) - t(a)) / 60;
    return d > 0 ? String(Math.round(d * 10) / 10) : '';
  }

  /* ---------- 1) 안전보건 교육일지 ---------- */
  function journal(rec, opt = {}) {
    const p = pen(BATANG), { hl, vl, tx } = p;
    const T = 3, M = 1.7, t = 1.2, FS = 33.3;
    // 제목 + 이중 밑줄
    tx(230, 247, 900, 314, '안전보건 교육일지', { fs: 66.6, fit: true });
    p.fill(269, 323, 853, 326, '#000'); p.fill(269, 329, 853, 335, '#000');
    // 결재란
    hl(244, 961, 1578, T); hl(316, 1103, 1578, M); hl(501, 165, 1578, T);
    vl(961, 244, 501, T); vl(1103, 244, 501, M); vl(1341, 244, 501, M); vl(1578, 244, 501, T);
    tx(961, 356, 1103, 389, '결&nbsp;&nbsp;재', { fs: FS, raw: true });
    tx(1103, 264, 1341, 297, '담&nbsp;&nbsp;당', { fs: FS, raw: true });
    tx(1341, 264, 1578, 297, '팀&nbsp;&nbsp;&nbsp;장', { fs: FS, raw: true });
    const ap = opt.appr || {};
    if (ap.staff) p.img(ap.staff.image, 1112, 330, 220, 160);
    if (ap.lead) p.img(ap.lead.image, 1350, 330, 220, 160);
    // 본 표 선
    [[566, t], [782, t], [1010, t], [1091, t], [1156, t], [1220, t], [1697, t], [1845, t], [1938, t]].forEach(([y, w]) => hl(y, 165, 1578, w));
    [839, 896, 953, 1776].forEach(y => hl(y, 365, 1578, t));
    hl(1995, 165, 1578, T);
    vl(165, 501, 1995, T); vl(1578, 501, 1995, T); vl(365, 501, 1995, t);
    [[517, 1010, 1091], [687, 782, 1091], [758, 1697, 1845], [820, 1010, 1091], [924, 782, 1091], [1029, 1010, 1091], [1150, 1697, 1845], [1162, 782, 1091], [1368, 782, 1091]]
      .forEach(([x, a, b]) => vl(x, a, b, t));
    p.diag(365, 782, 687, 839);
    // 왼쪽 제목칸
    const lab = (y0, y1, s) => tx(165, y0, 365, y1, s, { fs: FS });
    lab(501, 566, '교육일시'); lab(566, 782, '교육구분'); lab(782, 1010, '교육인원'); lab(1010, 1091, '교육자료'); lab(1091, 1156, '교육장소');
    lab(1156, 1220, '교육시간'); lab(1220, 1697, '교육내용'); lab(1697, 1845, '교육실시자'); lab(1938, 1995, '특기사항');
    tx(165, 1850, 365, 1935, '교육평가<br>및&nbsp;&nbsp;의견', { fs: FS, raw: true, wrap: true, a: 'c', lh: 1.3 });
    // 교육일시
    const [yy, mm, dd] = dparts(rec.eduDate);
    tx(380, 517, 1570, 550, yy ? `${yy}년&nbsp;&nbsp;&nbsp;${mm}월&nbsp;&nbsp;&nbsp;${dd}일` : '2026년&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;일', { fs: FS, a: 'l', raw: true });
    // 교육구분 (고른 항목은 굵게)
    const kinds = rec.kinds || [];
    const kb = n => kinds.indexOf(n) >= 0;
    const kt = (n, x, y, s) => tx(x, y, x + 700, y + 33, esc(s), { fs: FS, a: 'l', b: kb(n) });
    kt(1, 380, 578, '1. ' + KINDS[0]); kt(2, 977, 578, '2. ' + KINDS[1]);
    kt(3, 380, 631, '3. ' + KINDS[2]); kt(4, 977, 631, '4.' + KINDS[3]);
    tx(380, 685, 1570, 718, esc('5. ' + KINDS[4]), { fs: FS, a: 'l', b: kb(5) });
    const names = (rec.types || []).map(typeShort).join(', ');
    tx(380, 738, 1570, 771, esc(`6. 기타 ( ${names || '   '} ) 교육`), { fs: FS, a: 'l', b: kb(6), fit: true });
    // 교육인원
    [['계', 687, 924], ['남', 924, 1162], ['여', 1162, 1368], ['비&nbsp;&nbsp;고', 1368, 1578]].forEach(([s, a, b]) => tx(a, 795, b, 828, s, { fs: FS, raw: true }));
    const c = rec.counts || {};
    [['workers', '근로자수', 852], ['target', '대상인원', 909], ['attend', '참석인원', 966]].forEach(([k, s, y]) => {
      tx(365, y, 687, y + 33, s, { fs: FS });
      const v = c[k] || {};
      // 참석인원: 비워 두면 참석자 명단(서명·종이 등록)에서 자동으로 계·남·여
      const au = k === 'attend' ? (opt.attend || {}) : {};
      const val = c2 => (v[c2] || (au[c2] ? String(au[c2]) : ''));
      tx(687, y, 924, y + 33, esc(val('t')), { fs: FS }); tx(924, y, 1162, y + 33, esc(val('m')), { fs: FS }); tx(1162, y, 1368, y + 33, esc(val('f')), { fs: FS });
    });
    if (rec.countNote) tx(1372, 844, 1574, 1005, esc(rec.countNote), { fs: 26, wrap: true, a: 'c', fit: true });
    // 교육자료
    const mt = rec.materials || { plan: true };
    tx(365, 1035, 517, 1068, '교안', { fs: FS }); tx(687, 1035, 820, 1068, 'TP', { fs: FS }); tx(924, 1035, 1029, 1068, 'VTR', { fs: FS }); tx(1162, 1035, 1368, 1068, '기타', { fs: FS });
    if (mt.plan) tx(517, 1035, 687, 1068, '○', { fs: FS });
    if (mt.tp) tx(820, 1035, 924, 1068, '○', { fs: FS });
    if (mt.vtr) tx(1029, 1035, 1162, 1068, '○', { fs: FS });
    if (rec.matEtc) tx(1372, 1020, 1574, 1082, esc(rec.matEtc), { fs: 28, fit: true });
    else if (mt.etc) tx(1368, 1035, 1578, 1068, '○', { fs: FS });
    // 교육장소 · 교육시간
    tx(380, 1108, 1570, 1141, esc(rec.place), { fs: FS, a: 'l', fit: true });
    const h = hours(rec.timeFrom, rec.timeTo);
    tx(380, 1172, 1570, 1206, (rec.timeFrom || rec.timeTo)
      ? `${esc(rec.timeFrom || '　:　')}&nbsp;&nbsp;~&nbsp;&nbsp;${esc(rec.timeTo || '　:　')}&nbsp;&nbsp;&nbsp;(&nbsp;${h || '&nbsp;&nbsp;'}&nbsp;시간)`
      : ':&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;~&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;:&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(&nbsp;&nbsp;시간)', { fs: FS, a: 'l', raw: true });
    // 교육내용 — 칸(1220~1697)은 고정, 줄이 많으면 줄 간격·글자만 줄임
    // 글자 폭으로 어림 (한글 1칸, 영문·숫자·기호 0.55칸) — 원본 글자 크기로 한 줄(약 49칸, 화면 측정)을 넘는 줄은 두 줄 칸을 씀
    const lines = contentLines(rec);
    const em = s => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0);
    const rowsOf = s => (em(s) > 49 ? 2 : 1);
    const nRows = lines.reduce((a, s) => a + rowsOf(s), 0);
    const top = 1250, room = 1684 - top;
    const step = Math.min(49, room / nRows), fs = Math.min(30.7, step * 0.64);
    let row = 0;
    lines.forEach(s => {
      const sub = /^○/.test(s), n = rowsOf(s);
      const y0 = top + row * step, y1 = top + (row + n) * step;
      if (n === 1) tx(380, y0, 1570, y1, esc(sub ? ' ' + s : s), { fs, a: 'l', pre: true, fit: true });
      else tx(380, y0, 1570, y1, esc(s), { fs, a: 'l', wrap: true, fit: true, lh: (step / fs).toFixed(2), raw: false, indent: sub });
      row += n;
    });
    // 교육실시자
    [['성&nbsp;&nbsp;명', 365, 758], ['직&nbsp;&nbsp;명', 758, 1150], ['기&nbsp;타', 1150, 1578]].forEach(([s, a, b]) => tx(a, 1721, b, 1755, s, { fs: FS, raw: true }));
    const ins = rec.instructor || {};
    tx(365, 1776, 758, 1845, esc(ins.name), { fs: FS, fit: true }); tx(758, 1776, 1150, 1845, esc(ins.title), { fs: FS, fit: true });
    tx(1150, 1776, 1578, 1845, esc(ins.etc), { fs: FS, fit: true });
    if (opt.instructorSign) p.img(opt.instructorSign, 1270, 1770, 180, 80);
    // 교육평가 및 의견 · 특기사항
    tx(380, 1850, 1570, 1934, esc(rec.evalText), { fs: 28, a: 'l', wrap: true, fit: true, lh: 1.35 });
    tx(380, 1941, 1570, 1992, esc(rec.special), { fs: 28, a: 'l', wrap: true, fit: true, lh: 1.3 });
    tx(157, 2054, 1000, 2088, '※&nbsp;첨부&nbsp;:&nbsp;안전보건&nbsp;교육&nbsp;참석자&nbsp;명단', { fs: FS, a: 'l', raw: true });
    return p.sheet();
  }

  /* ---------- 2) 참석자 명단 — 한 줄 = 업체 하나(한 줄에 3명), 한 장 14줄 ----------
   * 맨 왼쪽 칸(원본 '참석자')을 '업체명'으로: 업체별로 줄을 나누고, 업체 첫 줄에 업체명 (2026-12-05 요청)
   */
  const ROSTER_ROWS = 14;
  function rosterRows(people) {
    const groups = [], idx = {};
    (people || []).forEach(p => { const k = p.org || ''; if (!(k in idx)) { idx[k] = groups.length; groups.push({ org: k, ps: [] }); } groups[idx[k]].ps.push(p); });
    const rows = [];
    groups.forEach(g => { for (let i = 0; i < g.ps.length; i += 3) rows.push({ org: g.org, first: i === 0, ps: g.ps.slice(i, i + 3) }); });
    return rows;
  }
  function rosterPages(rec, people, opt = {}) {
    const rows = rosterRows(people), pages = [];
    for (let i = 0; i < Math.max(1, rows.length); i += ROSTER_ROWS) {
      const chunk = rows.slice(i, i + ROSTER_ROWS);
      if (chunk.length && !chunk[0].first) chunk[0] = Object.assign({}, chunk[0], { first: true, cont: true });   // 다음 장 첫 줄에도 업체명
      pages.push(roster(rec, chunk, opt));
    }
    return pages;
  }
  function roster(rec, rows, opt = {}) {
    const p = pen(BATANG), { hl, vl, tx } = p;
    const t = 1.2, T = 3, PURPLE = '#bfb9e0';
    tx(300, 236, 1275, 302, '산업안전보건교육&nbsp;&nbsp;참석자&nbsp;&nbsp;명단', { fs: 66.7, raw: true, fit: true });
    hl(304, 320, 1254, 2.7);
    const [yy, mm, dd] = dparts(rec.eduDate);
    tx(900, 390, 1376, 417, `${yy || '2026'}년&nbsp;&nbsp;${mm ? mm : '&nbsp;'}&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${dd ? dd : '&nbsp;'}&nbsp;일`, { fs: 27.7, a: 'r', raw: true });
    const ROWS = [525, 607, 690, 777, 867, 950, 1033, 1115, 1198, 1281, 1364, 1446, 1529, 1612, 1694];
    p.fill(165, 442, 1401, 522, PURPLE); p.fill(165, 525, 345, 1694, PURPLE);
    hl(442, 165, 1401, T); hl(522, 165, 1401, t); hl(525, 165, 1401, t);
    ROWS.slice(1, -1).forEach(y => hl(y, 165, 1401, t));
    hl(1694, 165, 1401, T);
    vl(165, 442, 1694, T); vl(1401, 442, 1694, T);
    [345, 348, 695, 697, 1051, 1053].forEach(x => vl(x, 442, 1694, t));
    [521, 870, 1218].forEach(x => vl(x, 442, 1694, 1.5, 'dot'));
    tx(165, 466, 345, 500, '업&nbsp;체&nbsp;명', { fs: 33.3, raw: true });
    const G = [[348, 521, 696], [697, 870, 1052], [1053, 1218, 1401]];
    G.forEach(([a, m, b]) => { tx(a, 466, m, 500, '이&nbsp;&nbsp;름', { fs: 33.3, raw: true }); tx(m, 466, b, 500, '서&nbsp;&nbsp;명', { fs: 33.3, raw: true }); });
    (rows || []).forEach((row, r) => {
      const y0 = ROWS[r], y1 = ROWS[r + 1];
      if (row.first) tx(170, y0 + 4, 341, y1 - 4, esc(row.org), { fs: 27, fit: true });   // 한 줄 — 길면 글자만 작아짐
      row.ps.forEach((x, k) => {
        const g = G[k];
        tx(g[0] + 4, y0 + 4, g[1] - 4, y1 - 4, esc(x.name), { fs: 31, fit: true });
        const s = x.docs && x.docs.edu;
        if (s && s.image && !opt.blank) p.img(s.image, g[1] + 6, y0 + 4, g[2] - g[1] - 12, y1 - y0 - 8);
      });
    });
    return p.sheet();
  }

  /* ---------- 3) 안전수칙 준수 서약서 (1인 1장) ---------- */
  function pledge(rec, person, opt = {}) {
    const p = pen(MALGUN), { hl, vl, tx } = p;
    const t = 1.2, T = 2.2, GREEN = '#dbeed6';
    tx(560, 190, 1092, 243, '안전수칙&nbsp;준수&nbsp;서약서', { fs: 50, b: true, raw: true, font: HEAD });
    hl(244, 576, 1076, 2.2);
    tx(194, 344, 1506, 380, esc(PLEDGE.intro[0]), { fs: 36, a: 'l', just: true, font: BATANG });
    tx(157, 409, 1506, 445, esc(PLEDGE.intro[1]), { fs: 36, a: 'l', just: true, font: BATANG });
    PLEDGE.items.forEach((s, i) => tx(194, 535 + i * 64.6, 1490, 571 + i * 64.6, esc(s), { fs: 36, a: 'l', just: true }));
    tx(194, 853, 250, 893, '▢', { fs: 39, a: 'l', b: true });
    tx(252, 854, 600, 893, '필수&nbsp;안전수칙', { fs: 39, a: 'l', b: true, raw: true });
    // 표
    p.fill(202, 930, 1510, 1011, GREEN);
    hl(930, 202, 1510, T); hl(1011, 202, 1510, t); hl(1014, 202, 1510, t);
    [1111, 1217, 1331, 1433].forEach(y => hl(y, 202, 1510, t));
    hl(1547, 202, 1510, T);
    vl(202, 930, 1547, T); vl(1510, 930, 1547, T); [317, 856, 970].forEach(x => vl(x, 930, 1547, t));
    [[202, 317, '번&nbsp;호'], [317, 856, '수칙&nbsp;내용'], [856, 970, '번&nbsp;호'], [970, 1510, '수칙&nbsp;내용']].forEach(([a, b, s]) => tx(a, 958, b, 991, s, { fs: 33.3, b: true, raw: true }));
    const RY = [1014, 1111, 1217, 1331, 1433, 1547];
    PLEDGE.rules.forEach(([n, s], i) => {
      const r = i % 5, left = i < 5, y0 = RY[r], y1 = RY[r + 1];
      tx(left ? 202 : 856, y0, left ? 317 : 970, y1, n, { fs: 33.3 });
      tx(left ? 331 : 985, y0 + 4, left ? 850 : 1508, y1 - 4, esc(s).replace('\n', '<br>'), { fs: 33.3, a: 'l', raw: true, wrap: true, lh: 1.55 });
    });
    // 날짜 · 서약인
    const sd = person && person.docs && person.docs.pledge ? person.docs.pledge.at.slice(0, 10) : (opt.date || '');
    const [yy, mm, dd] = dparts(sd);
    tx(617, 1645, 718, 1678, yy ? yy : '20', { fs: 33.3, a: 'l' });
    tx(720, 1645, 760, 1678, '년', { fs: 33.3, a: 'l' }); tx(855, 1645, 890, 1678, '월', { fs: 33.3, a: 'l' }); tx(1010, 1645, 1045, 1678, '일', { fs: 33.3, a: 'l' });
    if (mm) tx(760, 1645, 855, 1678, mm, { fs: 33.3 });
    if (dd) tx(890, 1645, 1010, 1678, dd, { fs: 33.3 });
    tx(491, 1885, 640, 1918, '서&nbsp;약&nbsp;인', { fs: 33.3, a: 'l', raw: true });
    const L = [['소&nbsp;&nbsp;&nbsp;&nbsp;속&nbsp;:', 1885, person && person.org], ['연&nbsp;락&nbsp;처&nbsp;:', 1945, person && person.phone], ['성&nbsp;&nbsp;&nbsp;&nbsp;명&nbsp;:', 2005, person && person.name]];
    L.forEach(([s, y, v]) => { tx(760, y, 956, y + 33, s, { fs: 33.3, a: 'r', raw: true }); tx(980, y, 1480, y + 33, esc(v), { fs: 33.3, a: 'l', fit: true }); });
    const sg = person && person.docs && person.docs.pledge;
    if (sg && sg.image && !opt.blank) p.img(sg.image, 1250, 1975, 220, 100);
    return p.sheet();
  }

  /* ---------- 4) 건설기계 운전원 안전교육 이수 확인서 ---------- */
  function driver(rec, person, opt = {}) {
    const p = pen(GULIM), { tx } = p;
    const eq = (person && person.equip) || {};
    // 바깥 굵은 테두리 + 회색 제목띠
    p.fill(139, 149, 1514, 154, '#000'); p.fill(139, 2087, 1514, 2092, '#000'); p.fill(139, 149, 144, 2092, '#000'); p.fill(1509, 149, 1514, 2092, '#000');
    p.fill(144, 154, 1509, 241, '#808080');
    tx(144, 170, 1509, 225, '건설기계&nbsp;운전원&nbsp;안전교육&nbsp;이수&nbsp;확인서', { fs: 42.3, b: true, raw: true, font: HEAD, color: '#fff' });
    const H = (y, n, s) => { tx(217, y, 260, y + 29, n, { fs: 29, a: 'l', b: true }); tx(263, y, 1490, y + 29, s, { fs: 29, a: 'l', b: true }); };
    const BX = (y, on) => tx(273, y, 301, y + 32, on ? '☑' : '□', { fs: 31.7 });
    const L = (x, y, s, o = {}) => tx(x, y, Math.min(x + 1180, 1500), y + 27, s, Object.assign({ fs: 26.3, a: 'l', raw: true }, o));
    H(255, '1.', '현장 출입전 공통 준비사항');
    [[333, '안전모는 항상 건설기계내에 비치하고 현장에서 하차시 반드시 착용한다'],
     [383, '<b>장비검사증, 보험증, 운전사 면허증 사본</b>을 협력사 또는 당사에 제출한 후 작업한다.'],
     [433, '건설기계의 기능 및 안전장치를 점검한 후 작업한다'],
     [482, '모든 작업시는 사전 작업계획 수립 및 작업지휘자가 지정된 상태에서 시행한다']].forEach(([y, s]) => { BX(y); L(320, y + 2, s); });
    H(565, '2.', '작업시작전 점검 해야할 건설기계의 기능 및 안전장치');
    BX(643); L(320, 645, 'CRANE의 후크해지장치, 과부하 방지장치의 작동, 권과방지장치, OUTRIGGER의 이상유무,'); L(320, 695, '받침목의 상태, 브레이크의 성능, WIRE ROFE의 상태');
    BX(743); L(320, 745, '굴삭기의 후진경보음, 전조등, 방향지시등, 브레이크의 성능');
    BX(792); L(320, 794, '지게차는 제동장치 및 조정장치, 전조등 및 후조등, 방향지시기 등 관련장치의 점검을 철저히'); L(320, 844, '한다');
    H(923, '3.', '작업 중 준수사항');
    const g = equipGroup(eq.kind || '');
    const block = (gi, y, names, nx, tx0, items) => {
      BX(y, g === gi);
      names.forEach((s, k) => L(320, y + 3 + k * 50, s));
      items.forEach((s, k) => { L(nx, y + 3 + k * 49.7, (k + 1) + ')'); L(tx0, y + 3 + k * 49.7, s); });
    };
    block(0, 1001, ['CRANE'], 446, 491, ['정격하중을 초과하는 하물 인양금지 및 지브의 경사각내 사용', '지반의 상태 및 침목의 상태를 수시로 점검', '하물을 달아 올린상태나 시동을 건 채로 운전석 이탈금지', '주위의 다른 작업자가 접근하지 않도록 조치']);
    block(1, 1228, ['지게차', '덤프'], 446, 491, ['운전자 외 탑승금지', '화물의 적재, 하역 등 주 용도 외 사용금지', '허용하중 등 기타의 능력 초과 사용금지 및 운행시 과속금지', '시야를 가리지 않도록 화물을 적재']);
    block(2, 1455, ['PUMP CAR'], 503, 548, ['레미콘 트럭의 접근시 주의', '콘크리트 압송관의 연결부 상태 등을 점검하고, 신호자의 지시에 따라 운전', 'OUTRIGGER 고임목의 상태는 수시 점검']);
    block(3, 1629, ['굴삭기'], 446, 491, ['굴삭기로 자재 인양 금지', '회전시 주위를 살펴 작업자 및 기타 물체 유무 확인', '지반이 침하하거나 급경사 지역에서 작업시 유도원 배치', '후진시 경고음을 반드시 울린다']);
    tx(400, 1860, 1300, 1889, '상기&nbsp;사항을&nbsp;교육&nbsp;받았으며&nbsp;준수할&nbsp;것을&nbsp;각서&nbsp;합니다', { fs: 29, b: true, raw: true });
    const sd = person && person.docs && person.docs.driver ? person.docs.driver.at.slice(0, 10) : (opt.date || '');
    const [yy, mm, dd] = dparts(sd);
    tx(520, 1916, 660, 1942, yy ? yy.split('').join('&nbsp;') : '2&nbsp;0&nbsp;2&nbsp;6', { fs: 26.3, raw: true });
    tx(719, 1916, 745, 1942, '년', { fs: 26.3 }); tx(890, 1916, 916, 1942, '월', { fs: 26.3 }); tx(1061, 1916, 1087, 1942, '일', { fs: 26.3 });
    if (mm) tx(760, 1916, 880, 1942, mm, { fs: 26.3 });
    if (dd) tx(930, 1916, 1050, 1942, dd, { fs: 26.3 });
    L(206, 1969, '업&nbsp;체&nbsp;명:'); L(330, 1969, esc(person && person.org), { fit: true });
    L(890, 1969, '공&nbsp;종&nbsp;명:'); tx(1004, 1969, 1490, 1996, esc(eq.work || rec.driverWork || ''), { fs: 26.3, a: 'l', fit: true });
    const sg = person && person.docs && person.docs.driver;
    const sig = sg && sg.image && !opt.blank ? `<img src="${esc(sg.image)}" alt="" style="position:absolute;left:50%;top:50%;width:190px;height:96px;transform:translate(-50%,-55%);object-fit:contain;mix-blend-mode:multiply">` : '';
    tx(206, 2010, 1500, 2062, `건설기계명:&nbsp;&nbsp;&nbsp;${esc(eq.kind || '')}&nbsp;&nbsp;&nbsp;(차량번호:&nbsp;${esc(eq.no || '')}&nbsp;)운전원명:&nbsp;${esc(person ? person.name : '')}&nbsp;&nbsp;<span style="position:relative;display:inline-block">(서명)${sig}</span>`,
      { fs: 26.3, a: 'l', raw: true });
    tx(1300, 2105, 1507, 2128, '안산도시개발㈜', { fs: 23.7, a: 'r' });
    return p.sheet();
  }

  window.EduLayout = { journal, roster, rosterPages, pledge, driver, TYPES, KINDS, autoLines, contentLines, typeShort, EQUIP_KINDS, PLEDGE, hours };
})();
