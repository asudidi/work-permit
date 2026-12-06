/*
 * 장비 서류 (2026-12-05) — 차량계 하역운반/건설기계 작업계획서 (공무팀이 직접 작성)
 *  - 등록증·면허증·보험증권은 사이트에 올리지 않음 (업체에서 받은 파일을 그대로 인쇄)
 *  - 인쇄 양식: 회사 엑셀 원본(3쪽)을 PDF로 뽑아 잰 좌표 그대로 (200dpi px, A4 = 1654 × 2338)
 *  - 장비 종류를 고르면 작업방법·위험성평가·주용도·자격 기본값이 채워짐 (고칠 수 있음)
 *  - 투입 현황: 계획서 결재(종이) · 검사/보험 만료 · 운전원 교육이수 확인서(같은 공사 안전교육) → 투입 가능
 *  - 작업장소 및 운행경로 칸: 도면 편집기(mapkit.js)로 그린 그림. 배치도가 없거나 안 그리면 빈칸(손으로 그림)
 */
(function () {
  'use strict';
  const K = window.Kit, S = window.SignKit;
  const esc = K.esc;
  const GULIM = "'Gulim','굴림','New Gulim','Malgun Gothic',sans-serif";
  const HEAD = "'HY견고딕','HYGothic-Extra','Malgun Gothic','맑은 고딕',sans-serif";
  const YEL = '#ffff99';
  const KINDS = ['덤프트럭', '굴삭기', '지게차', '크레인'];   // 그 밖의 장비는 「기타」 → 직접 입력
  const toastMsg = msg => { const t = document.getElementById('toast'); if (!t) return alert(msg); t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 3500); };
  const today = () => K.today();

  /* ---------- 장비별 기본값 ---------- */
  const PRESET = {
    '덤프트럭': {
      use: '굴착토 및 토사 운반', license: '제1종 대형 운전면허',
      method: '① 유도자 신호에 따라 상차 위치 정차 (상차 중 운전원 운전석 대기)\n② 굴착토·폐아스콘 상차 (적재정량 준수, 적재함 덮개 설치)\n③ 서행(10km/h 이하) 운반 → ④ 지정 사토장 하역',
      cargo: { kind: '굴착토, 폐아스콘', size: '-', weight: '', tie: '적재함 덮개 설치' },
      risks: [['상차 작업', '굴착기 버킷 선회 시 운전석 충돌·토사 낙하', '버킷의 운전석 상부 통과 금지, 상차 중 차량 주변 접근 금지'],
        ['운반(후진)', '후진 중 근로자 협착·충돌', '유도자 신호 준수, 후진경보기·후방카메라 작동 확인'],
        ['운반', '과속·과적으로 인한 전도 및 적재물 낙하', '제한속도 10km/h 준수, 적재정량 준수, 덮개 설치'],
        ['하역', '적재함 상승 중 가공선 접촉·전도', '평탄·견고한 장소에서 하역, 상부 지장물 확인']]
    },
    '굴삭기': {
      use: '굴착 및 상차', license: '굴삭기 조종사 면허',
      method: '① 작업 전 지하매설물 위치 확인 및 작업반경 출입통제 (신호수 배치)\n② 굴착·상차 작업 (버킷 운전석 상부 통과 금지, 굴착면 기울기 준수)\n③ 작업 종료 시 버킷을 지면에 내려놓고 원동기 정지·잠금',
      cargo: { kind: '', size: '', weight: '', tie: '' },
      risks: [['굴착 작업', '지하매설물 파손·굴착면 붕괴', '매설물 사전 확인, 굴착면 기울기·흙막이 준수'],
        ['선회 작업', '선회 반경 내 근로자 협착·충돌', '작업반경 출입통제, 신호수 배치'],
        ['상차 작업', '버킷 선회 시 덤프 운전석 충돌·토사 낙하', '버킷의 운전석 상부 통과 금지'],
        ['이동·후진', '후진 중 근로자 충돌', '후진경보기 작동 확인, 유도자 신호 준수']]
    },
    '지게차': {
      use: '자재 하역 및 운반', license: '지게차 운전기능사',
      method: '① 작업 전 제동·조정장치 점검\n② 정격하중 이내로 화물 적재·결속 후 서행 운반\n③ 하역 후 포크를 지면에 내리고 키 제거',
      cargo: { kind: '', size: '', weight: '', tie: '' },
      risks: [['하역·운반', '화물 낙하·차량 전도', '정격하중 준수, 화물 결속'], ['주행', '시야 미확보로 보행자 충돌', '제한속도 준수, 유도자 배치, 전후방 확인'],
        ['포크 상승', '포크 위 탑승·추락', '포크 위 탑승 금지'], ['주차', '미끄럼·임의 조작', '포크 내리고 키 제거, 고임목 설치']]
    },
    '크레인': {
      use: '자재 인양', license: '기중기 조종사 면허',
      method: '① 아웃트리거·받침목 설치 및 지반 확인\n② 줄걸이 상태 점검 후 신호수 신호에 따라 인양\n③ 인양 중 하부 출입통제, 작업 후 붐 격납',
      cargo: { kind: '', size: '', weight: '', tie: '' },
      risks: [['인양 작업', '화물 낙하', '줄걸이 상태 점검, 신호수 배치, 하부 출입통제'], ['아웃트리거 설치', '지반 침하로 전도', '받침목 설치, 지반 확인'],
        ['선회', '붐의 가공선 접촉', '가공선 이격거리 확보'], ['작업 반경', '근로자 협착', '작업반경 출입통제']]
    }
  };
  const SURVEY = ['운반로 노폭·경사 및 포장상태', '상·하차 장소 지반상태 (부동침하·갓길 붕괴)', '운반로상 지장물(가공선·구조물) 및 보행자 동선'];
  // 위험성평가 문구 모음 (고르면 빈 줄부터 채움) — 장비별 + 공통. 필요하면 여기 줄을 더하면 됨
  const RISK_COMMON = [
    ['장비 이동', '작업장 내 주행 중 근로자 충돌', '제한속도 10km/h 준수, 유도자 배치, 경광등·후진경보기 작동'],
    ['후진', '후방 사각지대 근로자 협착·충돌', '후진경보기·후방카메라 확인, 유도자 신호 준수'],
    ['운전위치 이탈', '장비 미끄러짐·임의 작동', '작업장치를 지면에 내림, 원동기 정지·키 제거, 고임목 설치'],
    ['가공선 주변 작업', '붐·적재함의 가공선 접촉으로 감전', '가공선 이격거리 확보, 신호수 배치, 필요 시 절연 방호'],
    ['지반 불량 구간', '부동침하·갓길 붕괴로 장비 전도', '지반 상태 사전 확인, 철판 깔기, 갓길 접근 금지'],
    ['정비·점검', '작업장치 낙하로 협착', '안전지주·안전블록 사용, 원동기 정지 후 작업'],
    ['야간·우천 작업', '시야 불량으로 충돌·추락', '조명 설치, 작업 중지 기준 준수'],
    ['PSM 설비 인근 작업', '배관·설비 충돌로 가스(암모니아·LNG) 누출', '설비 이격·방호 설치, 작업반경 통제, 누출 시 비상조치'],
    ['보행자 동선 교차', '작업구간 통과 근로자·차량과 충돌', '통제구역 설정, 우회로 안내, 유도자 배치']
  ];
  const RISK_EXTRA = {
    '덤프트럭': [['적재', '과적으로 제동 불량·전도', '적재정량 준수, 적재함 덮개 설치']],
    '굴삭기': [['인양 작업', '굴삭기 자재 인양 중 낙하', '주용도 외 사용 금지(인양 금지), 인양은 기중기 사용']],
    '크레인': [['줄걸이', '와이어로프 파단·훅 해지로 낙하', '와이어로프·훅 해지장치 점검, 정격하중 준수']]
  };
  const APPR = { staff: '담당', safety: '안전관리자', super: '관리감독자' };
  const SURVEY_LIB = ['운반로 노폭·경사 및 포장상태', '상·하차 장소 지반상태 (부동침하·갓길 붕괴)', '운반로상 지장물(가공선·구조물) 및 보행자 동선',
    '작업장소 지형 및 지반상태', '지하매설물(배관·전선) 유무 및 위치', '작업반경 내 장애물·인접 설비', '가공선(전선) 높이 및 이격거리', '장비 설치 장소 지내력(아웃트리거 받침)'];
  const STATE_LIB = ['양호', '보통', '불량 → 조치 후 작업', '해당 없음'];
  const CHECKS = ['운전자 교육은 실시하였는가(운전위치 이탈시 조치포함)?', '지반의 부동침하 대책,장비의 전도방지 대책은 양호한가?',
    '작업장소 주변 근로자 출입통제 또는 유도자는 배치하였는가(신호방법 포함)?', '자재의 낙하,전도방지조치는 하였는가?', '기타 차량계 하역운반/건설기계 사용 작업시 안전대책 수립상태는 양호한가?'];
  const METHODS = ['1. 사전 작업장소 파악 및 작업계획 숙지', '2. 현장내 제한속도 시속 10km이하 준수 철저', '3. 전도등의 위험을 방지하기 위하여 신호수 배치철저',
    '4.작업구간내 근로자의 접근금지 지시 철저', '5. 운전위치 이탈시 버킷, 디퍼등 작업장치를 지면에 내려놓고 원동기 정지 및 브레이크 및 쐐기고정 철저',
    '6. 수리시 안전지주 또는 안전블럭등을 사용할것', '7. 작업중 장비 이상 수시 확인점검 할것', '8. 이송시 발판을 사용할경우 충분한 길이,폭,강도를 가진것을 사용, 적당한 경사유지를 위해 견고히 설치',
    '9. 이송시 마대, 가설재등을 사용할경우 충분한 폭, 강도, 경사를 확보할것', '10. 승차석 이외의 위치에 근로자 탑승을 금지할것', '11. 작업 전 브레이크, 클러치 및 조정장치의 기능의 점검 철저',
    '12. 운전위치 이탈후 현장도보 및 장비점검시 안전모 착용철저', '13. 후진경보기 및 후사경 설치상태 준수 철저', '14. 기존도로 및 현장내 공사완료구간 서행할것',
    '15. 작업지휘자를 지정하며 작업순서를 결정하고 작업을지휘, 안전지주 쪼는 안전블록등의 사용, 장황등을 점검할것', '16. 주용도 외의 사용금지 철저히 지킬것',
    '17. 유도자를 배치하여 일정한 신호방법을 정하여 신호할것', '18. 지반의 부동침하 방지, 갓길의 붕괴방지, 도로의 폭 유지등 필요한 조치를 취할것',
    '19. 기계에 대한 구조 및 사용상의 안전도, 최대사용하중을 준수하여 사용할것', '20. 싣거나 내리는 작업은 평탄하고 견고한 장소에서 할것'];

  function blank(prj) {
    return { projectId: prj ? prj.id : '', planDate: today(), vendor: '', workKind: '', mgrName: '', mgrPhone: '',
      period: prj && prj.dateFrom ? `${prj.dateFrom.slice(2).replace(/-/g, '.')}~${(prj.dateTo || '').slice(5).replace(/-/g, '.')}` : '', place: '', route: '', speed: '10 km/h',
      commander: '', guide: '', roadState: '노폭 :        m,  포장 : ', signal: '무전기 및 수신호(호루라기)', eduDate: '', ppe: '안전모, 안전화, 반사조끼, 장갑', method: '',
      kind: '', no: '', model: '', inspect: '', inspectTo: '', insurer: '', insurance: '', insTo: '', spec: '', width: '', use: '',
      driver: { name: '', license: '', phone: '' }, cargo: { kind: '', size: '', weight: '', tie: '' },
      checks: ['', '', '', '', ''], risks: [0, 1, 2, 3].map(() => ({ work: '', hazard: '', measure: '' })), survey: SURVEY.map(item => ({ item, state: '' })) };
  }
  function applyPreset(d, kind) {
    const p = PRESET[kind]; if (!p) return;
    if (!d.use) d.use = p.use;
    if (!d.driver.license) d.driver.license = p.license;
    if (!d.method) d.method = p.method;
    ['kind', 'size', 'weight', 'tie'].forEach(k => { if (!d.cargo[k] && p.cargo[k]) d.cargo[k] = p.cargo[k]; });
    if (d.risks.every(r => !r.work && !r.hazard && !r.measure)) d.risks = p.risks.map(([work, hazard, measure]) => ({ work, hazard, measure }));
  }
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const longDate = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return '&nbsp;&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;일&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;요일'; const w = WEEK[new Date(+m[1], +m[2] - 1, +m[3]).getDay()]; return `${m[1]}년&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${m[2]}월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${m[3]}일&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;${w}요일`; };

  /* ---------- 인쇄 양식 (3쪽) ---------- */
  function pen() {
    const o = [];
    const P = {
      hl: (y, x0, x1, w = 2.7) => o.push(`<i class="fl-h" style="left:${x0}px;top:${y - w / 2}px;width:${x1 - x0}px;height:${w}px"></i>`),
      vl: (x, y0, y1, w = 2.7) => o.push(`<i class="fl-v" style="left:${x - w / 2}px;top:${y0}px;width:${w}px;height:${y1 - y0}px"></i>`),
      fill: (x0, y0, x1, y1, c) => o.push(`<i style="position:absolute;left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;background:${c}"></i>`),
      tx(x0, y0, x1, y1, html, opt = {}) {
        if (html == null || html === '') return;
        const fs = opt.fs || 27.7;
        if (!opt.wrap) { const need = fs * 1.45; if (y1 - y0 < need) { const c = (y0 + y1) / 2; y0 = c - need / 2; y1 = c + need / 2; } }
        const j = opt.a === 'l' ? 'flex-start' : opt.a === 'r' ? 'flex-end' : 'center';
        o.push(`<div class="fl-t ${opt.b ? 'b' : ''} ${opt.wrap ? 'wrap' : ''} ${opt.pre ? 'pre' : ''}" ${opt.fit === false ? '' : 'data-fit'} style="left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px;justify-content:${j};font-size:${fs}px;${opt.font ? `font-family:${opt.font};` : ''}${opt.lh ? `line-height:${opt.lh};` : ''}${opt.wrap ? `text-align:${opt.a === 'c' ? 'center' : 'left'};` : ''}">${opt.raw ? html : `<span>${html}</span>`}</div>`);
      },
      html: h => o.push(h),
      sheet: () => `<article class="sheet pdf form"><div class="pdf-in fl" style="font-family:${GULIM}">${o.join('')}</div></article>`
    };
    return P;
  }
  // 칸: 라벨(노란 바탕, 가운데) / 값(가운데)
  function page1(d, opt) {
    const p = pen(), { hl, vl, tx } = p;
    const L = (x0, y0, x1, y1, s) => { p.fill(x0, y0, x1, y1, YEL); tx(x0, y0, x1, y1, s, { raw: true }); };
    const V = (x0, y0, x1, y1, s, o = {}) => tx(x0 + 6, y0 + 2, x1 - 6, y1 - 2, esc(s), Object.assign({}, o));
    // 노란 칸
    [[424, 490, '업&nbsp;체&nbsp;명'], [490, 560, '공&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;종'], [560, 629, '작업기간'], [629, 698, '운반/이동경로'], [698, 768, '작업지휘자'], [768, 837, '장비유도자'], [837, 906, '근로자교육일시']]
      .forEach(([a, b, s]) => L(80, a, 323, b, s));
    L(823, 421, 945, 560, '관&nbsp;&nbsp;&nbsp;리<br>책임자'); L(945, 421, 1067, 490, '성&nbsp;&nbsp;&nbsp;명'); L(945, 490, 1067, 560, '연락처');
    [[560, 629, '작업장소'], [629, 698, '제한속도'], [698, 768, '운반/이동로상태'], [768, 837, '신호방법'], [837, 906, '개인보호구']].forEach(([a, b, s]) => L(823, a, 1067, b, s));
    L(80, 906, 323, 1072, '작업방법<br>및&nbsp;&nbsp;순서');
    [[1153, 1222, '장&nbsp;비&nbsp;명'], [1222, 1291, '제조사/모델명'], [1291, 1361, '가입보험사']].forEach(([a, b, s]) => L(80, a, 323, b, s));
    [[1153, 1222, '차량번호'], [1222, 1291, '안전검사일자'], [1291, 1361, '보험유효기간']].forEach(([a, b, s]) => L(823, a, 1067, b, s));
    L(80, 1361, 201, 1569, '장&nbsp;비<br>능&nbsp;력'); L(201, 1361, 323, 1430, '규&nbsp;&nbsp;&nbsp;격'); L(201, 1430, 323, 1500, '장비폭'); L(201, 1500, 323, 1569, '주용도');
    L(823, 1361, 945, 1569, '운전자'); L(945, 1361, 1067, 1430, '성&nbsp;&nbsp;&nbsp;명'); L(945, 1430, 1067, 1500, '자&nbsp;&nbsp;&nbsp;격'); L(945, 1500, 1067, 1569, '연락처');
    L(80, 1650, 323, 1719, '화물종류'); L(80, 1719, 323, 1789, '화물중량'); L(823, 1650, 1067, 1719, '화물규격(mm)'); L(823, 1719, 1067, 1789, '결속방법');
    L(80, 1870, 323, 2216, '안전점검');
    // 선
    [156, 340, 421, 560, 629, 698, 768, 837, 906, 1072, 1153, 1222, 1291, 1361, 1569, 1650, 1719, 1789, 1870, 2216].forEach(y => hl(y, 79, 1570));
    hl(215, 1131, 1570); hl(490, 79, 823); hl(490, 945, 1570);
    [1430, 1500].forEach(y => { hl(y, 201, 823); hl(y, 945, 1570); });
    [1940, 2010, 2079, 2148].forEach(y => hl(y, 323, 1569, 1));
    vl(79, 156, 2217); vl(1569, 156, 2217);
    vl(201, 1361, 1569); vl(945, 421, 560); vl(945, 1361, 1569);
    [[421, 906], [1153, 1569], [1650, 1789]].forEach(([a, b]) => { vl(323, a, b); vl(823, a, b); vl(1067, a, b); });
    vl(323, 906, 1072); vl(323, 1870, 2216); vl(1423, 1870, 2216);
    vl(1067, 156, 340); vl(1131, 156, 340); vl(1277, 156, 340); vl(1423, 156, 340);
    // 제목 · 결재
    tx(100, 215, 1050, 290, '차량계 하역운반/건설기계 작업계획서', { fs: 52.7, b: true, pre: true, font: HEAD });   // 제목 글꼴에 &nbsp; 글자가 없어 □로 나옴 → 보통 공백
    tx(1067, 202, 1131, 229, '결'); tx(1067, 270, 1131, 298, '재');
    tx(1131, 175, 1277, 203, '담&nbsp;&nbsp;당', { raw: true }); tx(1277, 175, 1423, 203, '안전관리자'); tx(1423, 175, 1569, 203, '관리감독자');
    // 머리글 줄
    tx(86, 369, 600, 396, '■&nbsp;작업개요', { a: 'l', raw: true, b: true });
    tx(900, 369, 1536, 396, longDate(d.planDate), { a: 'r', raw: true });
    tx(86, 1100, 700, 1128, '■&nbsp;건설기계제원', { a: 'l', raw: true, b: true });
    tx(86, 1597, 900, 1625, '■&nbsp;화물제원&nbsp;(차량계&nbsp;하역운반기계에&nbsp;한함)', { a: 'l', raw: true, b: true });
    tx(86, 1817, 700, 1845, '■&nbsp;위험포인트&nbsp;안전점검', { a: 'l', raw: true, b: true });
    // 값
    V(323, 421, 823, 490, d.vendor); V(1067, 421, 1569, 490, d.mgrName); V(323, 490, 823, 560, d.workKind); V(1067, 490, 1569, 560, d.mgrPhone);
    V(323, 560, 823, 629, d.period); V(1067, 560, 1569, 629, d.place);
    V(323, 629, 823, 698, d.route, { a: 'l' }); V(1067, 629, 1569, 698, d.speed, { a: 'r' });
    V(323, 698, 823, 768, d.commander); V(1067, 698, 1569, 768, d.roadState, { pre: true });
    V(323, 768, 823, 837, d.guide); V(1067, 768, 1569, 837, d.signal);
    tx(323, 837, 823, 906, d.eduDate ? longDate(d.eduDate) : '', { raw: true }); V(1067, 837, 1569, 906, d.ppe);
    tx(330, 912, 1560, 1066, esc(d.method).replace(/\n/g, '<br>'), { a: 'l', wrap: true, raw: true, lh: 1.25 });
    V(323, 1153, 823, 1222, d.kind); V(1067, 1153, 1569, 1222, d.no);
    V(323, 1222, 823, 1291, d.model); V(1067, 1222, 1569, 1291, d.inspect);
    V(323, 1291, 823, 1361, d.insurer); V(1067, 1291, 1569, 1361, d.insurance);
    V(323, 1361, 823, 1430, d.spec); V(323, 1430, 823, 1500, d.width); V(323, 1500, 823, 1569, d.use);
    V(1067, 1361, 1569, 1430, d.driver.name); V(1067, 1430, 1569, 1500, d.driver.license); V(1067, 1500, 1569, 1569, d.driver.phone);
    V(323, 1650, 823, 1719, d.cargo.kind); V(1067, 1650, 1569, 1719, d.cargo.size); V(323, 1719, 823, 1789, d.cargo.weight); V(1067, 1719, 1569, 1789, d.cargo.tie);
    const CY = [1870, 1940, 2010, 2079, 2148, 2216];
    // 오른쪽 칸: 고른 값(O·X)이 있으면 그 글자, 없으면 「O / X」를 찍어 현장에서 손으로 표시
    CHECKS.forEach((s, i) => { tx(330, CY[i], 1418, CY[i + 1], esc(s), { a: 'l' }); tx(1423, CY[i], 1569, CY[i + 1], d.checks[i] ? esc(d.checks[i]) : 'O&nbsp;&nbsp;/&nbsp;&nbsp;X', { raw: true, fs: d.checks[i] ? 30 : 27.7, b: !!d.checks[i] }); });
    const ap = (opt && opt.appr) || {};
    [['staff', 1131], ['safety', 1277], ['super', 1423]].forEach(([k, x]) => { const a = ap[k]; if (a && a.image) p.html(`<img class="fl-sig" src="${esc(a.image)}" alt="" style="left:${x + 4}px;top:219px;width:138px;height:117px">`); });
    return p.sheet();
  }
  function page2() {
    const p = pen(), { hl, vl, tx } = p;
    const ys = [179]; for (let i = 0; i < 21; i++) ys.push(273 + i * 96.05);
    ys.forEach(y => hl(y, 79, 1570)); vl(79, 179, 2196); vl(1569, 179, 2196);
    tx(86, 214, 900, 242, '■&nbsp;차량계건설기계의&nbsp;작업방법', { a: 'l', raw: true, b: true });
    METHODS.forEach((s, i) => tx(86, ys[i + 1] + 30, 1560, ys[i + 1] + 66, esc(s), { a: 'l' }));
    return p.sheet();
  }
  function page3(d, opt) {
    const p = pen(), { hl, vl, tx } = p;
    p.fill(80, 175, 1569, 243, YEL); p.fill(80, 1081, 1569, 1149, YEL); p.fill(80, 1536, 1569, 1604, YEL);
    [174, 243, 999, 1080, 1149, 1465, 1535, 1604, 1812, 2067, 2199].forEach(y => hl(y, 79, 1570));
    [1229, 1308, 1388].forEach(y => hl(y, 79, 1569, 1.2)); [1675, 1744].forEach(y => hl(y, 79, 1569, 1.2));
    vl(79, 174, 2200); vl(1569, 174, 2200); vl(605, 1080, 1465); vl(1067, 1080, 1465); vl(1067, 1535, 1812);
    tx(600, 197, 1050, 224, '작업장소&nbsp;및&nbsp;운행경로', { raw: true, b: true });
    tx(85, 272, 1560, 297, '☞&nbsp;도면에&nbsp;의거&nbsp;장비(<b style="color:#c00">▣</b>)위치&nbsp;및&nbsp;동선(→),&nbsp;작업지휘자(<b style="color:#1f4fd8">★</b>),&nbsp;유도자(<b style="color:#2a9d3a">▲</b>),&nbsp;작업원(●)&nbsp;표시', { fs: 25, a: 'l', raw: true });
    tx(85, 304, 1560, 329, '☞ 장비위치 및 작업진행 방향, 화물(시점, 종점)위치 및 운반경로, 운반로 주요사항(노폭, 경사등), 전도 방지대책,', { fs: 25, a: 'l' });
    tx(85, 335, 1560, 360, '&nbsp;&nbsp;&nbsp;&nbsp;유도자/작업자&nbsp;위치,&nbsp;지장물(전선등)&nbsp;위치,&nbsp;타&nbsp;작업자&nbsp;이동로&nbsp;및&nbsp;작업자&nbsp;통제&nbsp;구역', { fs: 25, a: 'l', raw: true });
    if (opt && opt.mapHtml) p.html(`<div style="position:absolute;left:90px;top:372px;width:1470px;height:620px;overflow:hidden">${opt.mapHtml}</div>`);
    tx(86, 1027, 600, 1055, '■&nbsp;위험성평가', { a: 'l', raw: true, b: true });
    tx(79, 1102, 605, 1130, '작업내용'); tx(605, 1102, 1067, 1130, '위험요인'); tx(1067, 1102, 1569, 1130, '안전대책');
    const RY = [1149, 1229, 1308, 1388, 1465];
    (d.risks || []).forEach((r, i) => {
      if (i > 3) return;
      tx(84, RY[i] + 3, 600, RY[i + 1] - 3, esc(r.work), { fs: 25 });
      tx(611, RY[i] + 3, 1062, RY[i + 1] - 3, esc(r.hazard), { fs: 25, a: 'l', wrap: true, lh: 1.25 });
      tx(1074, RY[i] + 3, 1565, RY[i + 1] - 3, esc(r.measure), { fs: 25, a: 'l', wrap: true, lh: 1.25 });
    });
    tx(86, 1488, 600, 1515, '■&nbsp;사전조사', { a: 'l', raw: true, b: true });
    tx(79, 1557, 1067, 1585, '사전조사내용'); tx(1067, 1557, 1569, 1585, '상태');
    const SY = [1604, 1675, 1744, 1812];
    (d.survey || []).forEach((r, i) => { if (i > 2) return; tx(85, SY[i] + 3, 1062, SY[i + 1] - 3, esc(r.item), { fs: 25, a: 'l' }); tx(1072, SY[i] + 3, 1565, SY[i + 1] - 3, esc(r.state), { fs: 25 }); });
    tx(85, 1825, 1560, 1848, '※&nbsp;<b>첨부서류</b>&nbsp;&nbsp;&nbsp;1.&nbsp;건설기계등록증&nbsp;&nbsp;&nbsp;2.&nbsp;장비&nbsp;운전자&nbsp;면허증(건설기계조종면허)&nbsp;&nbsp;3.&nbsp;보험가입증권&nbsp;&nbsp;사본&nbsp;&nbsp;각&nbsp;1부', { fs: 22.3, a: 'l', raw: true });
    tx(400, 1898, 1250, 1926, longDate(d.planDate), { raw: true });
    tx(600, 2001, 1050, 2034, '안산도시개발㈜', { fs: 33.3 });
    tx(85, 2095, 1560, 2118, '☞&nbsp;<b>차량계&nbsp;하역운반기계</b>&nbsp;:&nbsp;이동식크레인,&nbsp;지게차,&nbsp;고소작업대,&nbsp;구내운반차', { fs: 22.3, a: 'l', raw: true });
    tx(85, 2123, 1560, 2146, '&nbsp;&nbsp;&nbsp;&nbsp;<b>차량계&nbsp;건설기계</b>&nbsp;:&nbsp;불도저,&nbsp;그레이더,로더,&nbsp;스크레이퍼,&nbsp;스크레이퍼도저,&nbsp;파워셔블,&nbsp;드래그라인,&nbsp;크렘셀,&nbsp;백호우,&nbsp;트렌취,&nbsp;항타기,&nbsp;항발기,', { fs: 22.3, a: 'l', raw: true });
    tx(85, 2151, 1560, 2174, '&nbsp;'.repeat(36) + '어스드릴,&nbsp;리버스서큘레이션드릴,&nbsp;천공기,&nbsp;어스오거,&nbsp;페이퍼드레인머신,&nbsp;로울러,&nbsp;콘크리트&nbsp;펌프카등', { fs: 22.3, a: 'l', raw: true });
    return p.sheet();
  }
  /* ---------- 투입 현황 ---------- */
  function status(q, prj) {
    const miss = [], warn = [];
    if (!q.approved) miss.push('계획서 결재');
    const t = today(), end = prj && prj.dateTo;
    [['insTo', '보험'], ['inspectTo', '검사']].forEach(([k, s]) => {
      if (!q[k]) return;
      if (q[k] < t) miss.push(s + ' 만료(' + q[k] + ')');
      else if (end && q[k] < end) warn.push(s + ' 공사 중 만료(' + q[k] + ')');
    });
    const drvName = q.driver && q.driver.name != null ? q.driver.name : q.driver;   // 목록(meta)은 이름, 보기(rec)는 {name}
    if (!q.driverEdu) miss.push('운전원 교육 확인서');
    else if (drvName && q.driverEdu.name !== drvName) miss.push(`운전원 교육 확인서(현 운전원 ${drvName} — 확인서는 ${q.driverEdu.name})`);
    return { ok: !miss.length, miss, warn };
  }
  function statusTable(rows, projects) {
    if (!rows.length) return '<div class="card empty">등록된 장비가 없습니다.</div>';
    const pj = id => (projects || []).find(p => p.id === id);
    const mk = (ok, s) => `<span class="${ok ? 'ok-t' : 'warn-t'}">${ok ? '✓' : '✗'} ${esc(s)}</span>`;
    return `<div class="card" style="padding:0;overflow-x:auto"><table class="ed-tbl"><thead><tr><th>장비 · 차량번호</th><th>업체 · 운전원</th><th>계획서</th><th>도면</th><th>운전원 교육</th><th>상태</th></tr></thead><tbody>
      ${rows.map(q => {
        const st = status(q, pj(q.projectId));
        return `<tr class="click" data-eq="${esc(q.id)}"><td><b>${esc(q.kind)}</b><div class="muted small">${esc(q.no)}</div></td>
          <td>${esc(q.vendor)}<div class="small">${esc((q.driver && q.driver.name != null ? q.driver.name : q.driver) || '')}</div></td>
          <td>${mk(!!q.approved, q.approved ? '결재 완료' : '결재 대기')}</td>
          <td class="small">${q.hasMap ? '<span class="ok-t">✓ 그림</span>' : '<span class="muted">손으로</span>'}</td>
          <td class="small">${q.driverEdu ? mk(true, q.driverEdu.name + ' ' + String(q.driverEdu.at).slice(5, 10)) : mk(false, '아직')}</td>
          <td>${st.ok ? '<span class="eq-st ok">투입 가능</span>' : `<span class="eq-st bad">${esc(st.miss.length)}개 미비</span><div class="muted small">${esc(st.miss.join(', '))}</div>`}
            ${st.warn.length ? `<div class="warn-t small">⚠ ${esc(st.warn.join(', '))}</div>` : ''}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }
  function bindTable(root, go) { root.querySelectorAll('tr[data-eq]').forEach(tr => { tr.onclick = () => go('#/equip/' + tr.dataset.eq); }); }

  /* ---------- 목록 ---------- */
  async function list(v, ctx) {
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let rows, prj;
    try { [rows, prj] = await Promise.all([window.api('listEquips', ctx.token, ''), window.api('listProjects', ctx.token)]); } catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    v.innerHTML = `<div class="page-head"><div><h1>장비 서류</h1><div class="muted small">차량계 하역운반/건설기계 작업계획서(공무팀 작성). 종이 결재 후 「결재 완료」를 누르고, 착공일 안전교육에서 운전원이 확인서에 서명하면 「투입 가능」이 됩니다. 등록증·면허증·보험증권은 받은 파일을 그대로 인쇄하세요.</div></div>
        <div class="actions"><a class="btn" id="eqNew" href="#/equip-new/">＋ 장비 작업계획서</a></div></div>
      <div class="filters"><select id="eqPrj"><option value="">전체 공사</option>${prj.projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></div>
      <div id="eqBox"></div>
      ${ctx.isAdmin() ? '<section class="card" id="mkAdmin"></section>' : ''}`;
    if (ctx.isAdmin()) window.MapKit.adminCard(v.querySelector('#mkAdmin'), ctx);
    const sel = v.querySelector('#eqPrj');
    const draw = () => {
      v.querySelector('#eqNew').setAttribute('href', '#/equip-new/' + encodeURIComponent(sel.value));
      const box = v.querySelector('#eqBox');
      box.innerHTML = statusTable(rows.filter(q => !sel.value || q.projectId === sel.value), prj.projects);
      bindTable(box, ctx.go);
    };
    sel.onchange = draw; draw();
  }

  /* ---------- 작성 / 수정 ---------- */
  async function form(v, ctx, id, projectId, copyFrom) {
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let d, projects;
    try {
      projects = (await window.api('listProjects', ctx.token)).projects;
      if (id || copyFrom) {
        d = await window.api('getEquip', ctx.token, id || copyFrom);
        if (copyFrom) { ['id', 'approved', 'appr', 'link', 'no', 'model', 'inspect', 'inspectTo', 'insurer', 'insurance', 'insTo', 'driverEdu'].forEach(k => delete d[k]); d.driver = { name: '', license: d.driver.license, phone: '' }; d.planDate = today(); }
      } else {
        d = blank(projects.find(p => p.id === projectId));
        const pj = projects.find(p => p.id === projectId);
        if (pj && pj.vendors) d.vendor = pj.vendors.split(/[·,]/)[0].trim();
      }
    } catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    const b0 = blank(); Object.keys(b0).forEach(k => { if (d[k] == null) d[k] = b0[k]; });
    while (d.risks.length < 4) d.risks.push({ work: '', hazard: '', measure: '' });
    while (d.survey.length < 3) d.survey.push({ item: SURVEY[d.survey.length], state: '' });
    while (d.checks.length < 5) d.checks.push('');
    const g = path => esc(K.getPath(d, path) || '');
    const F = (label, path, o = {}) => `<label class="fld ${o.cls || ''}"><span>${label}${o.req ? ' <em>*</em>' : ''}</span>${o.area ? `<textarea data-p="${path}" rows="${o.rows || 3}">${g(path)}</textarea>`
      : o.date ? `<input type="date" data-p="${path}" value="${g(path)}">` : `<input data-p="${path}" value="${g(path)}" placeholder="${esc(o.ph || '')}" ${o.list ? `list="${o.list}"` : ''}>`}</label>`;
    v.innerHTML = `
      <div class="page-head"><div><h1>${id ? '장비 작업계획서 수정' : '새 장비 작업계획서'}</h1><div class="muted small">회사 「차량계 하역운반/건설기계 작업계획서」 양식(3쪽) 그대로 출력됩니다. 빈칸은 인쇄물에 빈칸으로 나옵니다.</div></div>
        <div class="actions"><a class="btn ghost" href="${id ? '#/equip/' + esc(id) : '#/equip'}">취소</a><button class="btn" data-save>저장</button></div></div>
      <div class="ed-wrap"><div class="ed-left">
      <section class="card" data-pg="1"><h2><span class="step">1</span>장비 <small class="muted">장비를 고르면 작업방법·위험성평가·주용도·자격 기본값이 채워집니다</small></h2>
        <div class="grid3">
          <label class="fld"><span>공사</span><select data-p="projectId"><option value="">(공사 미지정)</option>${projects.map(p => `<option value="${esc(p.id)}" ${p.id === d.projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
          <div class="fld" id="eqKindBox"><span>장비명 <em>*</em></span>
            <select id="eqKindSel"><option value="">(고르세요)</option>${KINDS.map(k => `<option ${k === d.kind ? 'selected' : ''}>${k}</option>`).join('')}<option value="기타" ${d.kind && KINDS.indexOf(d.kind) < 0 ? 'selected' : ''}>기타 (직접 입력)</option></select>
            <input id="eqKindEtc" value="${d.kind && KINDS.indexOf(d.kind) < 0 ? g('kind') : ''}" placeholder="장비명을 적으세요 (예: 펌프카, 로더, 롤러)" style="margin-top:6px;${d.kind && KINDS.indexOf(d.kind) < 0 ? '' : 'display:none'}"></div>
          ${F('차량번호', 'no', { req: true, ph: '예) 12가3456' })}
        </div>
        <div class="grid3">${F('제조사/모델명', 'model')}${F('규격', 'spec', { ph: '예) 15 ton, 적재함 10 ㎥' })}${F('장비폭', 'width', { ph: '예) 2.49 m' })}</div>
        <div class="grid3">${F('주용도', 'use')}${F('안전검사일자 (인쇄 문구)', 'inspect', { ph: '예) 2026.11.26 (~2027.11.25)' })}${F('검사 만료일 (경고용)', 'inspectTo', { date: true })}</div>
        <div class="grid3">${F('가입보험사', 'insurer')}${F('보험유효기간 (인쇄 문구)', 'insurance', { ph: '예) 2026.11.26 ~ 2027.11.26' })}${F('보험 만료일 (경고용)', 'insTo', { date: true })}</div>
        <div class="grid3">${F('운전자 성명', 'driver.name')}${F('자격', 'driver.license')}${F('운전자 연락처', 'driver.phone')}</div>
      </section>
      <section class="card" data-pg="1"><h2><span class="step">2</span>작업개요</h2>
        <div class="grid3">${F('작성일 (인쇄 날짜)', 'planDate', { date: true })}${F('업체명', 'vendor', { req: true })}${F('공종', 'workKind', { ph: '예) 토목공사 (굴착토·토사 운반)' })}</div>
        <div class="grid3">${F('관리책임자 성명', 'mgrName')}${F('관리책임자 연락처', 'mgrPhone')}${F('작업기간', 'period', { ph: '예) 26.12.01~12.30' })}</div>
        <div class="grid3">${F('작업장소', 'place')}${F('운반/이동경로', 'route', { ph: '예) 작업구간(상차) → 정문 → 사토장(하차)' })}${F('제한속도', 'speed')}</div>
        <div class="grid3">${F('작업지휘자', 'commander')}${F('장비유도자', 'guide')}${F('운반/이동로상태', 'roadState')}</div>
        <div class="grid3">${F('신호방법', 'signal')}${F('근로자교육일시', 'eduDate', { date: true })}${F('개인보호구', 'ppe')}</div>
        ${F('작업방법 및 순서 (3줄 정도)', 'method', { area: true, rows: 3 })}
      </section>
      <section class="card" data-pg="1"><h2><span class="step">3</span>화물제원 <small class="muted">차량계 하역운반기계에 한함</small></h2>
        <div class="grid4">${F('화물종류', 'cargo.kind')}${F('화물규격(mm)', 'cargo.size')}${F('화물중량', 'cargo.weight')}${F('결속방법', 'cargo.tie')}</div></section>
      <section class="card" data-pg="1"><h2><span class="step">4</span>위험포인트 안전점검 <small class="muted">인쇄물에 「O / X」가 찍힘 — 현장에서 손으로 체크</small></h2>
        ${CHECKS.map(x => `<div class="eq-chk"><span>${esc(x)}</span><b class="eq-ox">O / X</b></div>`).join('')}</section>
      <section class="card" data-pg="3"><h2><span class="step">5</span>위험성평가 · 사전조사 <button type="button" class="btn ghost sm" id="eqRiskLib">📚 위험요인 문구 고르기</button></h2>
        <p class="hint">문구 모음에서 체크하면 빈 줄부터 채워집니다. 채운 뒤 현장에 맞게 고치세요. 사전조사 항목·상태도 칸을 누르면 고를 수 있는 목록이 나옵니다.</p>
        <table class="eq-risk"><thead><tr><th>작업내용</th><th>위험요인</th><th>안전대책</th></tr></thead><tbody>
          ${[0, 1, 2, 3].map(i => `<tr><td><input data-p="risks.${i}.work" value="${g('risks.' + i + '.work')}"></td><td><textarea rows="2" data-p="risks.${i}.hazard">${g('risks.' + i + '.hazard')}</textarea></td><td><textarea rows="2" data-p="risks.${i}.measure">${g('risks.' + i + '.measure')}</textarea></td></tr>`).join('')}
        </tbody></table>
        <table class="eq-risk" style="margin-top:10px"><thead><tr><th>사전조사내용</th><th style="width:30%">상태</th></tr></thead><tbody>
          ${[0, 1, 2].map(i => `<tr><td><input data-p="survey.${i}.item" list="eqSurveyLib" value="${g('survey.' + i + '.item')}"></td><td><input data-p="survey.${i}.state" list="eqStateLib" value="${g('survey.' + i + '.state')}" placeholder="예) 양호"></td></tr>`).join('')}
        </tbody></table>
        <datalist id="eqSurveyLib">${SURVEY_LIB.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
        <datalist id="eqStateLib">${STATE_LIB.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
</section>
      </div>
      <div class="ed-right"><div class="fpv-tabs"><span class="muted small">인쇄 미리보기 (입력하면 바로 바뀜)</span>${[1, 2, 3].map(n => `<button type="button" class="${n === 1 ? 'on' : ''}" data-pvp="${n}">${n}쪽</button>`).join('')}</div><div class="sheets" id="eqPv"></div></div>
      </div>
      <section class="card" data-pg="3"><h2><span class="step">6</span>작업장소 및 운행경로 <small class="muted">회사 배치도 위에 장비·지휘자·유도자·작업원·동선·통제구역 표시 (PC에서)</small></h2>
        <div id="eqMap"><div class="muted small">배치도 불러오는 중…</div></div></section>
      <div class="form-foot"><button class="btn big" data-save>저장</button></div>`;
    // 미리보기 (한 쪽씩)
    let pvPage = 1, pvT = null, BASE = null;
    const pv = v.querySelector('#eqPv');
    const preview = () => {
      clearTimeout(pvT);
      pvT = setTimeout(() => {
        const h = pvPage === 1 ? page1(d, { appr: d.appr }) : pvPage === 2 ? page2() : page3(d, { mapHtml: d.map && d.map.items && d.map.items.length && BASE ? window.MapKit.printHtml(d.map, BASE) : '' });
        pv.innerHTML = `<div class="sheet-wrap">${h}</div>`;
        window.PrintKit.fitPdfText(pv); window.PrintKit.fitSheets(pv);
      }, 150);
    };
    // 미리보기 쪽 바꾸기 — 퀵 메뉴(1·2·3쪽)를 누르면 그 쪽의 입력칸으로 이동, 입력·스크롤하면 그 쪽으로 자동 전환 (2026-12-06)
    let hold = 0;
    const setPage = (n, jump) => {
      if (n !== pvPage) { pvPage = n; v.querySelectorAll('[data-pvp]').forEach(x => x.classList.toggle('on', +x.dataset.pvp === n)); preview(); }
      if (jump) { const sec = v.querySelector(`[data-pg="${n}"]`); if (sec) { hold = Date.now() + 1200; K.scrollToEl(sec); } }
    };
    v.querySelectorAll('[data-pvp]').forEach(b => { b.onclick = () => setPage(+b.dataset.pvp, true); });
    v.addEventListener('focusin', e => { const sec = e.target.closest('[data-pg]'); if (sec) { hold = Date.now() + 800; setPage(+sec.dataset.pg); } });
    const onScroll = () => {
      if (!document.body.contains(v)) return window.removeEventListener('scroll', onScroll);
      if (Date.now() < hold) return;
      const mid = window.innerHeight * 0.4;
      const sec = [...v.querySelectorAll('[data-pg]')].find(x => { const r = x.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
      if (sec) setPage(+sec.dataset.pg);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    v.addEventListener('input', e => { const p = e.target.dataset.p; if (p) K.setPath(d, p, e.target.value); preview(); });
    v.addEventListener('change', e => {
      const el = e.target, p = el.dataset.p;
      if (p) K.setPath(d, p, el.value);
      preview();
    });
    // 위험요인 문구 고르기
    v.querySelector('#eqRiskLib').onclick = () => {
      const lib = (PRESET[d.kind] ? PRESET[d.kind].risks : []).concat(RISK_EXTRA[d.kind] || []).map(x => [x, d.kind]).concat(RISK_COMMON.map(x => [x, '공통']));
      const m = S.modal('위험요인 문구 고르기', `<p class="hint" style="margin-top:0">체크한 문구가 위험성평가의 빈 줄부터 들어갑니다 (최대 4줄). ${d.kind ? `「${esc(d.kind)}」 문구가 위에 있습니다.` : '장비를 먼저 고르면 그 장비 문구도 나옵니다.'}</p>
        <div class="eq-lib">${lib.map(([r, g2], i) => `<label class="check"><input type="checkbox" data-li="${i}"><span><span class="badge" style="--c:${g2 === '공통' ? '#7a8794' : '#1f5fae'}">${esc(g2)}</span> <b>${esc(r[0])}</b> — ${esc(r[1])}<br><small class="muted">대책: ${esc(r[2])}</small></span></label>`).join('')}</div>
        <div class="sg-btns"><button class="btn ghost" data-x2>취소</button><button class="btn" data-ok>넣기</button></div>`);
      m.root.querySelector('[data-x2]').onclick = m.close;
      m.root.querySelector('[data-ok]').onclick = () => {
        const picked = [...m.root.querySelectorAll('[data-li]:checked')].map(c => lib[+c.dataset.li][0]);
        let slot = 0, put = 0;
        picked.forEach(r => {
          while (slot < 4 && (d.risks[slot].work || d.risks[slot].hazard || d.risks[slot].measure)) slot++;
          if (slot < 4) { d.risks[slot] = { work: r[0], hazard: r[1], measure: r[2] }; slot++; put++; }
        });
        d.risks.forEach((r, i) => ['work', 'hazard', 'measure'].forEach(f => { const x = v.querySelector(`[data-p="risks.${i}.${f}"]`); if (x) x.value = r[f]; }));
        if (put < picked.length) toastMsg(`빈 줄이 모자라 ${put}개만 넣었습니다. 바꿀 줄을 비운 뒤 다시 고르세요.`);
        m.close(); preview();
      };
    };
    const ks = v.querySelector('#eqKindSel'), ke = v.querySelector('#eqKindEtc');
    const setKind = val => {
      d.kind = val;
      if (PRESET[val]) {
        applyPreset(d, val);
        ['use', 'driver.license', 'method', 'cargo.kind', 'cargo.size', 'cargo.weight', 'cargo.tie'].forEach(k => { const x = v.querySelector(`[data-p="${k}"]`); if (x) x.value = K.getPath(d, k) || ''; });
        d.risks.forEach((r, i) => ['work', 'hazard', 'measure'].forEach(f => { const x = v.querySelector(`[data-p="risks.${i}.${f}"]`); if (x) x.value = r[f]; }));
      }
    };
    ks.onchange = () => { const etc = ks.value === '기타'; ke.style.display = etc ? '' : 'none'; if (etc) { ke.focus(); setKind(ke.value.trim()); } else setKind(ks.value); };
    ke.oninput = () => { d.kind = ke.value.trim(); };
    // 도면 편집기
    window.MapKit.loadBase(ctx.token).then(base => {
      const box = v.querySelector('#eqMap');
      if (!box) return;
      if (!base) { box.innerHTML = `<p class="warn-t">회사 배치도가 아직 등록되지 않았습니다. ${ctx.isAdmin() ? '<a href="#/equip">장비 서류 목록</a> 아래 「회사 배치도」에서 올려 주세요.' : '관리자에게 등록을 부탁하세요.'} (그 전까지는 빈칸으로 인쇄 — 손으로 그림)</p>`; return; }
      if (!d.map || !d.map.crop) d.map = window.MapKit.defaultMap(base);
      BASE = base; preview();
      window.MapKit.editor(box, d.map, base, m => { d.map = m; if (pvPage === 3) preview(); });
    }).catch(e => { const box = v.querySelector('#eqMap'); if (box) box.innerHTML = `<p class="warn-t">배치도를 불러오지 못했습니다: ${esc(e.message)}</p>`; });
    preview();
    v.querySelectorAll('[data-save]').forEach(b => {
      b.onclick = async () => {
        const q = s => v.querySelector(`[data-p="${s}"]`), need = [];
        if (!d.kind) need.push([v.querySelector(ks.value === '기타' ? '#eqKindEtc' : '#eqKindSel'), ks.value === '기타' ? '장비명을 적으세요.' : '장비명을 고르세요.']);
        if (!d.no) need.push([q('no'), '차량번호를 입력하세요.']);
        if (!d.vendor) need.push([q('vendor'), '업체명을 입력하세요.']);
        if (K.markNeed(v, need)) return;
        const btns = v.querySelectorAll('[data-save]'); btns.forEach(x => { x.disabled = true; });
        try {
          const body = Object.assign({}, d, { id: id || null, checks: ['', '', '', '', ''] }); ['project', 'driverEdu', 'appr', 'link'].forEach(k => delete body[k]);
          const r = await window.api('saveEquip', ctx.token, body);
          toastMsg('저장했습니다.'); ctx.go('#/equip/' + r.id);
        } catch (e) { ctx.fail(e); } finally { btns.forEach(x => { x.disabled = false; }); }
      };
    });
  }

  /* ---------- 보기 ---------- */
  async function view(v, ctx, id) {
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let d, base = null;
    try { [d, base] = await Promise.all([window.api('getEquip', ctx.token, id), window.MapKit.loadBase(ctx.token).catch(() => null)]); } catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    const canEdit = ctx.isAdmin() || d.authorId === ctx.me.userId;
    function drawSheets() {
      const box = v.querySelector('#eqSheets');
      const mapHtml = d.map && d.map.items && d.map.items.length ? window.MapKit.printHtml(d.map, base) : '';
      box.innerHTML = [page1(d, { appr: d.appr }), page2(), page3(d, { mapHtml })].map((h, i) => `<div class="sheet-wrap ${i ? '' : 'first'}">${h}</div>`).join('');
      window.PrintKit.fitPdfText(box); window.PrintKit.fitSheets(box);
    }
    function draw() {
      const st = status(Object.assign({}, d, { driver: d.driver }), d.project);
      v.innerHTML = `
        <div class="no-print">
          <div class="page-head"><div><h1>${esc(d.kind)} ${esc(d.no)} ${st.ok ? '<span class="eq-st ok">투입 가능</span>' : '<span class="eq-st bad">미비</span>'}</h1>
            <div class="muted small">${d.project ? `<a href="#/project/${esc(d.project.id)}">${esc(d.project.name)}</a> · ` : ''}${esc(d.vendor)} · 운전원 ${esc(d.driver.name || '-')} · 작성 ${esc(d.authorName)}</div></div>
            <div class="actions"><a class="btn ghost" href="#/equip">목록</a><button class="btn" id="eqPrint">🖨 인쇄</button>
              ${canEdit ? `<a class="btn ghost" href="#/equip-edit/${esc(d.id)}">수정 · 도면 · 운전원 변경</a>` : ''}
              <a class="btn ghost" href="#/equip-copy/${esc(d.id)}">복사해서 새 장비</a>
              ${canEdit ? '<button class="btn bad" id="eqDel">삭제</button>' : ''}</div></div>
          ${!st.ok ? `<div class="lock-note" style="background:#fdecea;border-color:#f1b0a8">미비: <b>${esc(st.miss.join(', '))}</b></div>` : ''}
          ${st.warn.length ? `<div class="lock-note">⚠ ${esc(st.warn.join(', '))}</div>` : ''}
          <section class="card"><h2 style="margin:0 0 8px">투입 전 확인</h2>
            <div class="ed-appr"><b>계획서 결재</b> ${d.approved ? `<span class="ok-t">✓ 결재 완료 ${esc(String(d.approved).slice(0, 10))}</span>` : '<span class="warn-t">결재 대기</span>'}
              ${!d.approved ? `<button class="btn sm ok" id="eqQr">📱 결재 QR·링크</button>` : ''}
              ${canEdit ? `<button class="btn sm ghost" id="eqAppr">${d.approved ? '결재 완료 취소' : '종이로 결재함 (완료 표시)'}</button>` : ''}</div>
            <div class="eq-appr">${Object.keys(APPR).map(k => { const a = (d.appr || {})[k]; return `<div><b>${APPR[k]}</b>
              ${a ? `<span class="ok-t">✓ ${esc(a.name)} · ${esc(String(a.at).slice(5, 16))} (${a.via === 'QR' ? 'QR' : '직접'})</span><img class="ed-sig" src="${esc(a.image)}" alt="">${canEdit ? `<button class="link" data-apdel="${k}" style="color:var(--bad)">지우기</button>` : ''}`
              : `<span class="warn-t">서명 대기</span> <button class="btn sm" data-apsign="${k}">직접 서명</button>`}</div>`; }).join('')}</div>
            <p class="hint" style="margin:0 0 6px">세 칸이 모두 서명되면 자동으로 「결재 완료」가 됩니다. QR을 열면 결재자가 폰에서 계획서 3쪽을 확인하고 자기 칸에 서명합니다.</p>
            <div class="ed-appr"><b>운전원 교육이수 확인서</b> ${d.driverEdu ? `<span class="ok-t">✓ ${esc(d.driverEdu.name)} · ${esc(d.driverEdu.at)}</span> <a href="#/edu/${esc(d.driverEdu.eduId)}">교육 보기</a>`
              : `<span class="warn-t">아직 — 안전교육 QR에서 이 장비(${esc(d.no)})를 고르고 확인서에 서명하면 자동으로 표시됩니다.</span>`}</div>
            <div class="ed-appr"><b>작업장소 도면</b> ${d.map && d.map.items && d.map.items.length ? `<span class="ok-t">✓ 기호 ${d.map.items.length}개</span>` : '<span class="muted">안 그림 — 빈칸으로 인쇄 (손으로 그림)</span>'}
              ${!base ? '<span class="warn-t">배치도 미등록</span>' : ''}</div>
            <p class="hint" style="margin-bottom:0">등록증·면허증·보험증권은 업체에서 받은 파일을 그대로 인쇄해 함께 철하세요.</p>
          </section>
          <section class="card"><p class="hint" style="margin:0">인쇄 창에서 용지 A4, 배율 100%, 여백 '없음', '배경 그래픽' 사용을 확인하세요 (노란 칸·도면).</p></section>
          <section class="card"><div class="sg-head"><h2 style="margin:0">📜 변경 기록</h2><button class="btn ghost sm" id="eqHist">기록 보기</button></div><div id="eqHistBox"></div></section>
        </div>
        <div class="sheets" id="eqSheets"></div>`;
      drawSheets();
      bind();
    }
    async function reload() { d = await window.api('getEquip', ctx.token, id); draw(); }
    function bind() {
      const $ = s => v.querySelector(s);
      $('#eqPrint').onclick = () => window.print();
      const ap = $('#eqAppr');
      if (ap) ap.onclick = async () => {
        if (!d.approved && !confirm('종이 결재(담당·안전관리자·관리감독자)가 끝났나요? 「결재 완료」로 표시합니다.')) return;
        try { await window.api('setEquipApproved', ctx.token, d.id, !d.approved); await reload(); } catch (e) { ctx.fail(e); }
      };
      v.querySelectorAll('[data-apsign]').forEach(b => {
        b.onclick = () => {
          const k = b.dataset.apsign;
          const m = S.modal(`결재 서명 (${APPR[k]})`, '<div id="apF"></div>');
          S.signFlow(m.root.querySelector('#apF'), { name: k === 'staff' ? ctx.me.name : '', cancel: m.close,
            what: `<b>${esc(d.kind)} ${esc(d.no)}</b> 작업계획서 결재란 「${APPR[k]}」에 들어갑니다.`,
            submit: async (name, png) => { await window.api('saveEquipAppr', ctx.token, d.id, k, name, png); m.close(); toastMsg('결재 서명을 저장했습니다.'); await reload(); } });
        };
      });
      v.querySelectorAll('[data-apdel]').forEach(b => {
        b.onclick = async () => {
          const why = prompt(`「${APPR[b.dataset.apdel]}」 결재 서명을 지우는 사유를 적어 주세요 (기록에 남음)`) || '';
          if (why.trim().length < 2) return;
          try { await window.api('deleteEquipAppr', ctx.token, d.id, b.dataset.apdel, why); await reload(); } catch (e) { ctx.fail(e); }
        };
      });
      const qr = $('#eqQr');
      if (qr) qr.onclick = async () => {
        try {
          const link = d.link || await window.api('openEquipLink', ctx.token, d.id);
          const url = location.origin + location.pathname + '#/qsign/' + encodeURIComponent(d.id) + '/' + encodeURIComponent(link.code);
          const m = S.modal('작업계획서 결재 서명 받기', `<div style="text-align:center">${S.qrImg(url)}</div>
            <p class="small">담당·안전관리자·관리감독자가 QR을 찍거나 링크를 받아, 폰에서 계획서를 확인하고 자기 칸에 서명합니다.</p>
            <div class="sg-share"><button class="btn sm" data-c="msg">안내 문구 + 링크 복사</button><button class="btn sm ghost" data-c="url">링크만 복사</button><button class="btn sm bad" data-c="close">결재 QR 닫기</button></div>
            <div class="sg-url">${esc(url)}</div>`);
          m.root.querySelectorAll('[data-c]').forEach(x => {
            x.onclick = async () => {
              if (x.dataset.c === 'close') { await window.api('closeEquipLink', ctx.token, d.id); m.close(); return reload(); }
              const msg = `[작업계획서 결재 요청]\n${d.project ? d.project.name + ' · ' : ''}${d.kind} ${d.no} (${d.vendor})\n아래 링크에서 계획서를 확인하고 본인 결재 칸에 서명해 주세요.\n${url}`;
              if (await S.copyText(x.dataset.c === 'msg' ? msg : url)) toastMsg('복사했습니다.');
            };
          });
          if (!d.link) d.link = link;
        } catch (e) { ctx.fail(e); }
      };
      const del = $('#eqDel');
      if (del) del.onclick = async () => {
        if (!confirm('이 장비 서류를 삭제할까요?')) return;
        try { await window.api('deleteEquip', ctx.token, d.id); toastMsg('삭제했습니다.'); ctx.go('#/equip'); } catch (e) { ctx.fail(e); }
      };
      $('#eqHist').onclick = async e => {
        const box = $('#eqHistBox'), b = e.currentTarget;
        if (box.innerHTML) { box.innerHTML = ''; b.textContent = '기록 보기'; return; }
        try { const res = await window.api('listLogs', ctx.token, { permitId: d.id }); box.innerHTML = ctx.logTable(res.rows, true); b.textContent = '기록 닫기'; } catch (err) { ctx.fail(err); }
      };
    }
    draw();
  }

  /* ---------- QR·링크: 작업계획서 결재 (로그인 없음) ---------- */
  function apprVisitor(app, id, code) {
    app.innerHTML = '<header class="top"><h1>작업계획서 결재</h1></header><main class="sgv" id="qsv"><div class="card empty">불러오는 중…</div></main>';
    const v = app.querySelector('#qsv');
    const closed = msg => { v.innerHTML = `<div class="card sg-closed"><div class="sg-big">🔒</div><h2>결재 서명 받기가 닫혀 있습니다</h2><p class="muted">${esc(msg)}</p></div>`; };
    const load = () => window.api('equipApprInfo', id, code).then(info => {
      const d = info.rec, left = Object.keys(APPR).filter(k => info.signed.indexOf(k) < 0);
      if (!left.length) return closed('세 칸 모두 서명되었습니다.');
      v.innerHTML = `<div class="card sg-sum"><div class="muted small">${esc(info.project)}</div>
          <h2 style="margin:4px 0">${esc(d.kind)} ${esc(d.no)}</h2><div class="muted small">${esc(d.vendor)} · 운전원 ${esc((d.driver || {}).name || '-')}</div></div>
        <div class="card"><b>작업계획서 (인쇄물 그대로)</b> <span class="muted small">두 손가락으로 확대</span><div class="sheets" id="qsPv" style="margin-top:8px"></div></div>
        <div class="card"><h2>결재 서명</h2>
          <div class="es-gender" id="qsWho">${left.map((k, i) => `<label><input type="radio" name="qsW" value="${k}" ${i ? '' : 'checked'}> ${APPR[k]}</label>`).join('')}</div>
          <p class="hint">서명된 칸: ${info.signed.map(k => APPR[k]).join(', ') || '없음'}</p><div id="qsFlow"></div></div>`;
      const pv = v.querySelector('#qsPv');
      pv.innerHTML = [page1(d, {}), page2(), page3(d, { mapHtml: '' })].map(h => `<div class="sheet-wrap">${h}</div>`).join('');
      window.PrintKit.fitPdfText(pv); window.PrintKit.fitSheets(pv);
      S.signFlow(v.querySelector('#qsFlow'), {
        what: '고른 결재 칸에 서명이 들어갑니다.',
        submit: async (name, png) => {
          const k = (v.querySelector('input[name="qsW"]:checked') || {}).value;
          try { await window.api('equipApprSubmit', id, code, k, name, png); }
          catch (e) { if (/닫혀|이미/.test(S.errMsg(e))) return closed(S.errMsg(e)); throw e; }
          v.innerHTML = `<div class="card sg-closed"><div class="sg-big">✅</div><h2>결재 서명이 저장되었습니다</h2><p><b>${esc(name)}</b> · ${APPR[k]}</p><p class="muted">이 창을 닫아도 됩니다.</p></div>`;
        }
      });
    }).catch(e => closed(S.errMsg(e)));
    load();
  }

  window.EquipKit = { apprVisitor, list, form, view, statusTable, bindTable, page1, page2, page3, KINDS };
})();
