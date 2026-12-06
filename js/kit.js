/* 공통 도우미: 허가서 데이터 구조, 가스 측정시간, 표시용 함수 */
(function () {
  'use strict';
  const TYPES = window.PERMIT_TYPES;
  const typeById = id => TYPES.find(t => t.id === id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl = s => esc(s).replace(/\n/g, '<br>');
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const STATUSES = ['발행', '작업중', '작업완료', '취소'];
  const GAS_ROUNDS = 4;

  function setPath(obj, path, val) {
    const ks = path.split('.');
    let o = obj;
    ks.slice(0, -1).forEach(k => { if (o[k] == null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
    o[ks[ks.length - 1]] = val;
  }
  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

  // ---------- 가스 측정시간 (4회, 2시간 간격 · 점심시간 건너뜀) ----------
  const toMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : NaN; };
  const fromMin = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
  function fillGasTimes(times) {
    const c = window.CONFIG || {};
    const lf = toMin(c.LUNCH_FROM || '12:00'), lt = toMin(c.LUNCH_TO || '13:00');
    let t = toMin(times[0]);
    if (isNaN(t)) throw new Error('1차 측정시간을 먼저 고르세요.');
    const out = [times[0]];
    for (let i = 1; i < GAS_ROUNDS; i++) {
      t += 120;
      if (t >= lf && t < lt) t = lt;
      out.push(t < 24 * 60 ? fromMin(t) : '');
    }
    return out;
  }

  // ---------- 허가서 데이터 ----------
  function blankDraft() {
    let last = {};
    try { last = JSON.parse(localStorage.getItem('wp_lastPeople') || '{}'); } catch (e) { last = {}; }
    const p = k => Object.assign({ dept: '', title: '', name: '' }, last[k]);
    return {
      id: null, status: '발행', noMode: 'auto', no: '', issueDate: '', workDate: '', timeFrom: '', timeTo: '', doneTime: '',
      applicant: p('applicant'), issuer: p('issuer'), approver: p('approver'),
      title: '', area: '', equipNo: '', equipName: '', summary: '',
      contractor: '', worker: '', supervisor: '', witness: '',
      names: {}, types: [], sheets: {}
    };
  }
  function rememberPeople(d) {
    try {
      localStorage.setItem('wp_lastPeople', JSON.stringify({ applicant: d.applicant, issuer: d.issuer, approver: d.approver }));
    } catch (e) { /* 저장 불가 환경이면 무시 */ }
  }

  function ensureSheet(d, tid) {
    const t = typeById(tid);
    if (!d.sheets[tid]) {
      const extra = {};
      (t.extraFields || []).forEach(f => { extra[f.key] = f.default || ''; });
      d.sheets[tid] = { checks: {}, attach: {}, linked: {}, special: t.special || '', extra, gasTimes: ['', '', '', ''] };
    }
    const sh = d.sheets[tid];
    sh.checks = sh.checks || {}; sh.attach = sh.attach || {}; sh.linked = sh.linked || {}; sh.extra = sh.extra || {};
    sh.gasTimes = (sh.gasTimes || []).concat(['', '', '', '']).slice(0, GAS_ROUNDS);
    return sh;
  }
  function normalize(r) {
    r.types = r.types || []; r.sheets = r.sheets || {}; r.names = r.names || {};
    ['applicant', 'issuer', 'approver'].forEach(k => { r[k] = Object.assign({ dept: '', title: '', name: '' }, r[k]); });
    r.types.forEach(t => ensureSheet(r, t));
    return r;
  }
  function copyOf(rec) {
    const d = normalize(JSON.parse(JSON.stringify(rec)));
    d.id = null; d.no = ''; d.noMode = 'auto'; d.status = '발행';
    d.issueDate = ''; d.workDate = ''; d.timeFrom = ''; d.timeTo = ''; d.doneTime = '';
    Object.values(d.sheets).forEach(s => { s.gasTimes = ['', '', '', '']; });
    ['createdAt', 'updatedAt', 'authorId', 'authorName', 'authorDept', 'permitNo', 'signs'].forEach(k => delete d[k]);   // 서명은 복사하지 않음
    return d;
  }

  const recNo = r => r.no || r.permitNo || '';
  // 보충/관련 허가서 체크: 직접 바꾼 값이 있으면 그 값, 없으면 함께 발행한 허가서면 자동 체크
  const linkedOn = (r, sh, id) => (sh.linked && id in sh.linked) ? !!sh.linked[id] : r.types.includes(id);

  function fmtWorkTime(r) {
    const [y, m, d] = (r.workDate || '').split('-');
    const [h1, n1] = (r.timeFrom || ':').split(':');
    const [h2, n2] = (r.timeTo || ':').split(':');
    const v = x => x ? String(x) : '__';
    return `${y ? y + '년 ' : ''}${m ? (+m) + '월 ' : ''}${d ? (+d) + '일 ' : ''}${h1 ? h1 + ':' + n1 : '--:--'} ~ ${h2 ? h2 + ':' + n2 : '--:--'}`;
  }

  // 30분 단위 시간 선택 (작업 시작·종료, 가스 측정, 완료시간): 0:00 ~ 24:00 (빈칸 = 인쇄물에 수기)
  //  예전에 5분 단위로 저장된 값(09:05 등)은 목록 끝에 그대로 남겨서 지워지지 않게 함
  const DONE_TIMES = [];
  for (let m = 0; m <= 24 * 60; m += 30) DONE_TIMES.push(pad(Math.floor(m / 60)) + ':' + pad(m % 60));
  const doneTimeOptions = val => `<option value="" ${val ? '' : 'selected'}>(빈칸)</option>` +
    DONE_TIMES.map(t => `<option ${t === val ? 'selected' : ''}>${t}</option>`).join('') +
    (val && DONE_TIMES.indexOf(val) < 0 ? `<option selected>${esc(val)}</option>` : '');
  const fmtDoneTime = v => { const [h, m] = String(v || '').split(':'); return h ? `${+h}시 ${m || '00'}분` : ''; };

  // 발행 후 잠금 (서버 Code.gs 와 같은 규칙) — 잠긴 허가서에서 입력 칸이 고칠 수 있는지
  //  'free' = 고칠 수 있음, 'fill' = 빈칸일 때만 채울 수 있음, false = 고칠 수 없음
  function lockEditable(path) {
    if (/^names\./.test(path) || path === 'doneTime') return 'free';
    if (/^sheets\.[a-z]+\.gasTimes\.\d+$/.test(path)) return 'fill';
    if (/^sheets\.[a-z]+\.extra\.(gasMeter|measurer|watcher)$/.test(path)) return 'fill';
    return false;
  }

  /* 필수 입력 표시 (2026-12-05): 빈 칸을 빨간 테두리 + 안내 글로 표시하고 첫 칸으로 이동. 입력하면 표시가 사라짐
   *  list: [[요소, '안내 문구'], …] — 요소를 감싼 .fld / .chips / .es-chk 칸에 표시 */
  function markNeed(root, list) {
    (root || document).querySelectorAll('.need-msg').forEach(e => e.remove());
    (root || document).querySelectorAll('.need').forEach(e => e.classList.remove('need'));
    list.forEach(([el, msg]) => {
      if (!el) return;
      const box = el.closest('.fld, .chips, .es-chk, .need-box') || el;
      box.classList.add('need');
      const m = document.createElement('div'); m.className = 'need-msg'; m.textContent = '⚠ ' + msg;
      box.appendChild(m);
      const clear = () => { box.classList.remove('need'); m.remove(); };
      box.addEventListener('input', clear, { once: true }); box.addEventListener('change', clear, { once: true });
    });
    const first = list.find(x => x[0]);
    if (first) {
      first[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      try { if (/INPUT|SELECT|TEXTAREA/.test(first[0].tagName)) first[0].focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
      const t = document.getElementById('toast');
      if (t) { t.textContent = `빨간 칸 ${list.length}곳을 채워 주세요.`; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 3500); }
    }
    return list.length;
  }
  // 칸으로 화면 이동 (부드럽게, 안 움직이면 바로) — 퀵 메뉴용
  function scrollToEl(el) {
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 12);
    const y0 = window.scrollY;
    try { window.scrollTo({ top, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, top); }
    setTimeout(() => { if (Math.abs(window.scrollY - y0) < 2 && Math.abs(top - y0) > 2) window.scrollTo(0, top); }, 120);
  }
  window.Kit = { markNeed, scrollToEl, lockEditable, DONE_TIMES, doneTimeOptions, fmtDoneTime, TYPES, typeById, esc, nl, pad, today, STATUSES, GAS_ROUNDS, setPath, getPath, fillGasTimes,
    blankDraft, rememberPeople, ensureSheet, normalize, copyOf, recNo, linkedOn, fmtWorkTime };
})();
