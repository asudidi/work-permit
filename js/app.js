/* 안산도시개발 공무팀 — 화면 (가입/로그인, 공사, 허가서 대장·작성·인쇄, 안전교육(edu.js), 기록, 가입 관리) */
(function () {
  'use strict';
  const K = window.Kit;
  const { TYPES, typeById, esc, nl, today, STATUSES, setPath, getPath, fillGasTimes, blankDraft, rememberPeople,
    ensureSheet, normalize, copyOf, recNo, linkedOn, fmtWorkTime } = K;
  const ROLES = ['일반', '관리자'];
  const app = document.getElementById('app');
  let TOKEN = null, ME = null, LIST = [], USERS = [], PROJECTS = [];
  const SITE = () => (window.CONFIG || {}).SITE_NAME || '안산도시개발 공무팀';

  /* ---------- 공통 ---------- */
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 3500);
  }
  function saveToken(t) { try { t ? localStorage.setItem('wp_token', t) : localStorage.removeItem('wp_token'); } catch (e) { /* 무시 */ } }
  function loadToken() { try { return localStorage.getItem('wp_token'); } catch (e) { return null; } }
  function fail(e) {
    const msg = (e && e.message) ? e.message : String(e);
    if (msg.indexOf('로그인이 만료') >= 0) { saveToken(null); TOKEN = null; ME = null; toast(msg); renderAuth('login'); return; }
    toast(msg);
  }
  const busy = (btn, on) => { if (btn) btn.disabled = on; };
  const badge = s => `<span class="badge b-${esc(s)}">${esc(s)}</span>`;
  const typeBadges = ids => String(ids || '').split(',').filter(Boolean).map(id => { const t = typeById(id); return t ? `<span class="badge" style="--c:${t.color}">${esc(t.short)}</span>` : ''; }).join('');
  const go = h => { if (location.hash === h) route(); else location.hash = h; };
  const isAdmin = () => ME && ME.role === '관리자';

  /* ---------- 가입 / 로그인 ---------- */
  function renderAuth(mode) {
    const name = esc(SITE());
    if (mode === 'login') {
      app.innerHTML = `
        <header class="top"><h1>${name}</h1></header>
        <div class="card auth">
          <h2 style="font-size:18px">로그인</h2>
          <p class="muted" style="margin:0">승인된 사용자만 이용할 수 있습니다.</p>
          <label class="fld">아이디<input id="lid" autocomplete="username"></label>
          <label class="fld">비밀번호<input id="lpw" type="password" autocomplete="current-password"></label>
          <button class="btn full" id="lbtn">로그인</button>
          <p class="muted" style="text-align:center;margin-top:14px">계정이 없으신가요? <button class="link" id="toReg">가입 신청</button></p>
        </div>`;
      const lid = document.getElementById('lid'), lpw = document.getElementById('lpw');
      const doLogin = () => {
        const b = document.getElementById('lbtn'); busy(b, true);
        api('login', lid.value, lpw.value)
          .then(r => { TOKEN = r.token; ME = r.user; saveToken(TOKEN); go('#/projects'); })
          .catch(fail).finally(() => busy(b, false));
      };
      document.getElementById('lbtn').onclick = doLogin;
      lpw.onkeydown = e => { if (e.key === 'Enter') doLogin(); };
      document.getElementById('toReg').onclick = () => renderAuth('register');
    } else {
      app.innerHTML = `
        <header class="top"><h1>${name}</h1></header>
        <div class="card auth">
          <h2 style="font-size:18px">가입 신청</h2>
          <p class="muted" style="margin:0">관리자 승인 후 로그인할 수 있습니다.</p>
          <label class="fld">소속 (부서 또는 업체명)<input id="rdept"></label>
          <label class="fld">이름<input id="rname"></label>
          <label class="fld">아이디 (영문·숫자 4~20자)<input id="rid" autocomplete="username"></label>
          <label class="fld">비밀번호 (8자 이상)<input id="rpw" type="password" autocomplete="new-password"></label>
          <label class="fld">비밀번호 확인<input id="rpw2" type="password" autocomplete="new-password"></label>
          <button class="btn full" id="rbtn">가입 신청</button>
          <p class="muted" style="text-align:center;margin-top:14px"><button class="link" id="toLogin">로그인으로 돌아가기</button></p>
        </div>`;
      const $ = id => document.getElementById(id);
      $('rbtn').onclick = () => {
        if ($('rpw').value !== $('rpw2').value) return toast('비밀번호 확인이 일치하지 않습니다.');
        const b = $('rbtn'); busy(b, true);
        api('register', { dept: $('rdept').value, name: $('rname').value, userId: $('rid').value, password: $('rpw').value })
          .then(msg => { toast(msg); renderAuth('login'); })
          .catch(fail).finally(() => busy(b, false));
      };
      document.getElementById('toLogin').onclick = () => renderAuth('login');
    }
  }

  /* ---------- 공통 레이아웃 ---------- */
  function shell(active) {
    const tabs = [['projects', '공사 목록'], ['list', '허가서 대장'], ['new', '새 허가서'], ['edu', '안전교육'], ['equip', '장비 서류'], ...(isAdmin() ? [['logs', '기록(로그)'], ['users', '가입 관리']] : [])];
    app.innerHTML = `
      <header class="top">
        <h1>${esc(SITE())}</h1>
        <span class="me">${esc(ME.dept)} ${esc(ME.name)} · ${esc(ME.role)}</span>
        <button class="btn sm ghost" id="outBtn" style="background:transparent;color:#fff;border-color:#fff">로그아웃</button>
      </header>
      <nav class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${active === k ? 'on' : ''}">${t}</button>`).join('')}</nav>
      <main id="view"></main>`;
    app.querySelectorAll('nav button').forEach(b => { b.onclick = () => go('#/' + b.dataset.tab); });
    if (window.EduKit) window.EduKit.stopTimer();
    document.getElementById('outBtn').onclick = () => {
      api('logout', TOKEN).catch(() => {}); saveToken(null); TOKEN = null; ME = null; location.hash = ''; renderAuth('login');
    };
    return document.getElementById('view');
  }

  /* ---------- 허가서 대장 ---------- */
  function viewList() {
    const v = shell('list');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    Promise.all([api('listPermits', TOKEN), loadProjects()]).then(([rows]) => { LIST = rows; drawList(v); }).catch(e => { fail(e); v.innerHTML = ''; });
  }
  function drawList(v) {
    v.innerHTML = `
      <div class="page-head"><h1>허가서 대장</h1><div class="actions"><a class="btn" href="#/new">＋ 새 허가서</a></div></div>
      <div class="filters">
        <select id="fStatus"><option value="">전체 상태</option>${STATUSES.map(s => `<option>${s}</option>`).join('')}</select>
        <select id="fType"><option value="">전체 허가서 종류</option>${TYPES.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select>
        <select id="fPrj"><option value="">전체 공사</option><option value="-">(공사 미지정)</option>${PROJECTS.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
        <input id="fText" placeholder="번호·공사명·장소·장치·작성자 검색">
      </div>
      <div class="card" style="padding:0;overflow-x:auto"><table>
        <thead><tr><th>발행번호</th><th>상태</th><th>종류</th><th>공사명 / 장소</th><th class="hide-m">작업일</th><th class="hide-m">작성자</th></tr></thead>
        <tbody id="tb"></tbody></table></div>`;
    const fStatus = document.getElementById('fStatus'), fType = document.getElementById('fType'), fText = document.getElementById('fText'), fPrj = document.getElementById('fPrj');
    const pids = PROJECTS.map(p => p.id);
    const draw = () => {
      const s = fStatus.value, t = fType.value, q = fText.value.trim().toLowerCase();
      const pj = fPrj.value;
      const rows = LIST.filter(p => (!s || p.status === s) && (!t || String(p.types).split(',').includes(t)) &&
        (!pj || (pj === '-' ? pids.indexOf(p.projectId) < 0 : p.projectId === pj)) &&
        (!q || [p.permitNo, p.title, p.area, p.equipName, p.authorName, p.authorDept].join(' ').toLowerCase().indexOf(q) >= 0));
      document.getElementById('tb').innerHTML = rows.length ? rows.map(p => `
        <tr class="click" data-id="${esc(p.id)}">
          <td>${esc(p.permitNo) || '<span class="muted">(수기)</span>'}</td><td>${badge(p.status)}</td><td>${typeBadges(p.types)}</td>
          <td>${esc(p.title || p.equipName)}<div class="muted small">${esc(p.area)}</div></td>
          <td class="hide-m">${esc(p.workDate)}</td><td class="hide-m">${esc(p.authorDept)} ${esc(p.authorName)}</td></tr>`).join('')
        : '<tr><td colspan="6" class="empty">해당하는 허가서가 없습니다.</td></tr>';
      document.querySelectorAll('#tb tr.click').forEach(r => { r.onclick = () => go('#/view/' + r.dataset.id); });
    };
    [fStatus, fType, fPrj].forEach(el => { el.onchange = draw; });
    fText.oninput = draw;
    draw();
  }

  /* ---------- 작성 / 수정 ---------- */
  function viewForm(id) {
    const v = shell('new');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    Promise.all([api('getPermit', TOKEN, id), loadProjects()]).then(([r]) => renderForm(v, normalize(r), 'edit')).catch(e => { fail(e); v.innerHTML = ''; });
  }
  function loadProjects() { return api('listProjects', TOKEN).then(res => { PROJECTS = res.projects; return res; }); }

  function renderForm(view, d, mode) {
    const field = (label, path, opts = {}) => {
      const val = getPath(d, path) || '';
      const ctl = opts.half   // 30분 단위 시간 (0:00~24:00, 빈칸 가능)
        ? `<select data-bind="${path}">${K.doneTimeOptions(val)}</select>`
        : opts.options
        ? `<select data-bind="${path}">${opts.options.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}${val && !opts.options.includes(val) ? `<option selected>${esc(val)}</option>` : ''}</select>`
        : opts.textarea
        ? `<textarea data-bind="${path}" rows="${opts.rows || 3}" placeholder="${esc(opts.ph || '')}">${esc(val)}</textarea>`
        : `<input type="${opts.type || 'text'}" ${opts.step ? `step="${opts.step}"` : ''} data-bind="${path}" value="${esc(val)}" placeholder="${esc(opts.ph || '')}" ${opts.list ? `list="${opts.list}"` : ''} ${opts.ro ? 'readonly' : ''}>`;
      return `<label class="fld ${opts.cls || ''}"><span>${label}${opts.req ? ' <em>*</em>' : ''}</span>${ctl}</label>`;
    };
    const dateField = (label, path) => `
      <div class="fld"><span>${label} <button type="button" class="link" data-today="${path}">오늘</button> <button type="button" class="link" data-clear="${path}">비우기</button></span>
        <input type="date" data-bind="${path}" value="${esc(getPath(d, path) || '')}"></div>`;
    const person = (role, label) => `
      <div class="person"><strong>${label}</strong>
        <div class="grid3">${['dept', 'title', 'name'].map((f, i) => field(['부서', '직책', '성명'][i], `${role}.${f}`)).join('')}</div></div>`;

    view.innerHTML = `
      <div class="page-head">
        <div><h1>${mode === 'edit' ? '허가서 수정' : '새 안전작업허가서'}</h1>
          <div class="muted small">함께 고른 허가서는 모두 같은 발행번호로 발행됩니다. (인)은 저장 후 허가서 화면의 [손서명](QR·직접)으로 받거나, 출력 후 종이에 서명합니다.</div></div>
        <div class="actions">
          <a class="btn ghost" href="${mode === 'edit' ? '#/view/' + esc(d.id) : '#/list'}">취소</a>
          <button class="btn" data-save>저장</button>
        </div>
      </div>
      ${mode === 'edit' && d.locked ? `<div class="lock-note">🔒 <b>잠긴 허가서</b> (${esc(d.locked)}) — 회색 칸은 고칠 수 없습니다.
        이후 단계 이름·완료시간은 고칠 수 있고, 가스 측정시간·측정인·감시인은 <b>빈칸일 때만</b> 채울 수 있습니다.
        다른 내용을 바꿔야 하면 상태를 「취소」로 바꾼 뒤 [복사해서 새로 작성]으로 다시 발행하세요.</div>` : ''}
      <div class="ed-wrap"><div class="ed-left">
      <section class="card">
        <h2><span class="step">1</span>허가서 종류</h2>
        <p class="hint">함께 발행할 허가서를 모두 고르세요. 각 허가서의 「보충/관련 작업 허가서」 칸에 서로 자동 체크됩니다.</p>
        <div class="chips">${TYPES.map(t => `
          <label class="chip" style="--c:${t.color}"><input type="checkbox" data-type="${t.id}" ${d.types.includes(t.id) ? 'checked' : ''}><span>${esc(t.name)}</span></label>`).join('')}
        </div>
      </section>

      <section class="card">
        <h2><span class="step">2</span>작업 정보</h2>
        <div class="grid2">
          <label class="fld"><span>공사 <small class="muted">고르면 공사명이 비어 있을 때 자동으로 채워짐</small></span>
            <select data-project><option value="">(공사 미지정)</option>${PROJECTS.map(p => `<option value="${esc(p.id)}" ${p.id === d.projectId ? 'selected' : ''}>${esc(p.name)}${p.status === '준공' ? ' (준공)' : ''}</option>`).join('')}</select></label>
          ${field('공사명 (대장 표시용)', 'title', { ph: '예) 제어동 항온항습기 교체 공사' })}</div>
        <div class="grid4">
          <div class="fld"><span>발행번호</span>
            <select data-nomode>
              <option value="auto" ${d.noMode === 'auto' ? 'selected' : ''}>자동 부여</option>
              <option value="manual" ${d.noMode === 'manual' ? 'selected' : ''}>직접 입력</option>
              <option value="blank" ${d.noMode === 'blank' ? 'selected' : ''}>빈칸 (종이에 수기)</option>
            </select></div>
          <label class="fld"><span>&nbsp;</span><input data-bind="no" value="${esc(d.no || '')}" ${d.noMode === 'manual' ? '' : 'readonly'}
            placeholder="${d.noMode === 'auto' ? '저장 시 자동 부여' : d.noMode === 'blank' ? '인쇄물에 빈칸' : '예) 2026-015'}"></label>
          ${dateField('발행일자', 'issueDate')}
          <div></div>
          ${dateField('작업일자', 'workDate')}
          ${field('시작 시간', 'timeFrom', { half: true })}
          ${field('종료 시간', 'timeTo', { half: true })}
        </div>
        <p class="hint">비워 둔 날짜·시간·번호는 인쇄물에 빈칸으로 나와 손으로 적을 수 있습니다.</p>
        <div class="grid3">
          ${field('작업지역', 'area', { ph: '예) 제어동 공조기실', req: true })}
          ${field('장치번호', 'equipNo', { ph: '예) 354-M-HV-103A/B' })}
          ${field('장치명', 'equipName', { ph: '예) 항온항습기' })}
        </div>
        ${field('작업개요', 'summary', { textarea: true, rows: 2, ph: '예) 기존 항온항습기 철거 및 신규 항온항습기 설치', req: true })}
      </section>

      <section class="card">
        <h2><span class="step">3</span>신청인 · 발급자 · 승인자 <small class="muted">이름 입력 (서명은 저장 후 [손서명] 또는 종이)</small></h2>
        <div class="grid3">${person('applicant', '신청인')}${person('issuer', '발급자')}${person('approver', '승인자')}</div>
      </section>

      <section class="card">
        <h2><span class="step">4</span>작업 인원 · 확인자 <small class="muted">비워두면 출력 후 현장에서 수기 작성</small></h2>
        <div class="grid4">
          ${field('작업업체', 'contractor', { ph: '공사업체' })}
          ${field('작업자 (작업 책임자)', 'worker', { ph: '업체 담당자' })}
          ${field('감독자', 'supervisor', { ph: '공무팀 담당자' })}
          ${field('입회자', 'witness', { ph: '안전관리자 또는 운영팀 직원' })}
        </div>
        <div class="grid4">
          ${field('운영근무자 (작업 완료 확인)', 'names.done_ops')}
          ${field('완료시간 (작업 완료 확인)', 'doneTime', { half: true })}
          ${field('공사담당자 (허가 연장확인)', 'names.ext')}
          ${field('관련부서 협조자 — 부서', 'names.coop_dept')}
          ${field('관련부서 협조자 — 직책', 'names.coop_title')}
          ${field('관련부서 협조자 — 성명', 'names.coop')}
        </div>
      </section>

      <div id="sheetCards"></div>
      <div class="form-foot"><button class="btn big" data-save>저장</button></div>
      </div>
      <div class="ed-right"><div class="fpv-tabs" id="pfTabs"></div><div class="sheets" id="pfPv"></div></div></div>`;

    const cards = view.querySelector('#sheetCards');
    const chk = (bind, on, label) => `<label class="check"><input type="checkbox" data-bind="${bind}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`;

    function drawSheets() {
      if (!d.types.length) { cards.innerHTML = '<section class="card empty">위 1번에서 허가서 종류를 고르면 종류별 입력 항목이 여기에 나타납니다.</section>'; return; }
      cards.innerHTML = TYPES.filter(t => d.types.includes(t.id)).map((t, i) => {
        const sh = d.sheets[t.id], base = `sheets.${t.id}`;
        const extras = (t.extraFields || []).filter(f => ['gasMeter', 'watcher', 'measurer'].indexOf(f.key) < 0)
          .map(f => field(f.label, `${base}.extra.${f.key}`, { textarea: f.type === 'textarea', rows: 3, ph: f.placeholder })).join('');
        const linked = t.linked.items.map(it => `
          <label class="check"><input type="checkbox" data-linked="${t.id}:${it.id}" ${linkedOn(d, sh, it.id) ? 'checked' : ''}><span>${esc(it.label)}</span></label>`).join('');
        const cols = t.checks.map((col, ci) => `
          <div>${col.title ? `<div class="check-title">${esc(col.title)}</div>` : ''}
            ${col.items.map((it, ii) => chk(`${base}.checks.${ci}-${ii}`, sh.checks[ci + '-' + ii], it)).join('')}</div>`).join('');
        const attach = t.sideBox === 'attachments' ? `
          <h3>첨부서류 <small class="muted">체크 → 인쇄 시 ■</small></h3>
          <div>${t.attachments.map((a, ai) => chk(`${base}.attach.${ai}`, sh.attach[ai], a)).join('')}</div>` : '';
        const gas = t.gas ? `
          <h3>산소·유해가스 측정 <small class="muted">측정값은 항상 빈칸으로 출력됩니다 (현장 수기)</small></h3>
          <div class="grid3">
            ${field('측정 기기명', `${base}.extra.gasMeter`, { options: (t.extraFields.find(f => f.key === 'gasMeter') || {}).options })}
            ${field(t.watcherLabel, `${base}.extra.watcher`)}
            ${field('측정인', `${base}.extra.measurer`)}
          </div>
          <div class="gas-row">
            ${[0, 1, 2, 3].map(n => field(`${n + 1}차 측정시간`, `${base}.gasTimes.${n}`, { half: true })).join('')}
            <button type="button" class="btn ghost sm" data-gasfill="${t.id}">⏱ 2시간 간격 자동 채우기</button>
          </div>
          <p class="hint">측정시간을 비워 두면 인쇄물에 빈칸으로 나옵니다. 1차 시간을 고르고 [자동 채우기]를 누르면 2시간 간격으로 채워지며, 점심시간에 걸리면 재작업 시각으로 맞춥니다.</p>` : '';
        const typeNames = t.id === 'power' ? `
          <h3>정전작업 확인자 이름 <small class="muted">작업 부서 담당자는 감독자 이름이 자동으로 들어갑니다</small></h3>
          <div class="grid2">${field('운전 부서 담당자', 'names.cutoff_ops')}${field('전원 복구 요청자', 'names.power_restore')}</div>` : t.id === 'excavation' ? `
          <h3>관련설비별 확인자 이름</h3>
          <div class="grid2">${t.checks[0].items.map((it, ii) => field(esc(it.split(':')[0].trim()) + ' 확인자', `names.c${ii}`)).join('')}</div>` : '';
        return `
          <section class="card sheet-card" data-tid="${t.id}" style="--c:${t.color}">
            <h2><span class="step">${5 + i}</span>${esc(t.name)}</h2>
            ${extras ? `<div class="grid2">${extras}</div>` : ''}
            <h3>${esc(t.linked.label)} <small class="muted">체크 → 인쇄 시 ■</small></h3>
            <div>${linked}</div>
            <h3>${esc(t.checksLabel || '안전조치 요구사항')} <small class="muted">체크 → 인쇄 시 ☒ (○ 확인란은 현장에서 ∨ 표시)</small>
              <button type="button" class="link" data-allchk="${t.id}">전체 선택/해제</button></h3>
            <div class="checks">${cols}</div>
            <h3>기타 특별 요구사항</h3>
            <textarea data-bind="${base}.special" rows="4">${esc(sh.special)}</textarea>
            ${attach}${gas}${typeNames}
          </section>`;
      }).join('');
    }
    drawSheets();
    // 잠긴 허가서: 고칠 수 없는 칸은 막기 (서버도 같은 규칙으로 한 번 더 막음)
    if (mode === 'edit' && d.locked) {
      const orig = JSON.parse(JSON.stringify(d));
      view.querySelectorAll('[data-bind]').forEach(el => {
        const m = K.lockEditable(el.dataset.bind);
        if (!m || (m === 'fill' && getPath(orig, el.dataset.bind))) {
          el.disabled = true;
          const box = el.closest('.fld, .check'); if (box) box.classList.add('locked');
        }
      });
      view.querySelectorAll('[data-type], [data-linked], [data-nomode], [data-today], [data-clear], [data-allchk], [data-gasfill]').forEach(el => {
        el.disabled = true; const box = el.closest('.fld, .check, .chip'); if (box) box.classList.add('locked');
      });
    }

    // 인쇄 미리보기 (입력하면 바로 바뀜, 허가서 종류별 탭) — 2026-12-05
    let pvType = null, pvT = null;
    const pvCtx = { esc, nl, linkedOn, recNo, unapproved: false, signOf: (tid, key) => (d.signs || {})[window.SignKit.fsId(tid, key)] || null };
    function preview() {
      clearTimeout(pvT);
      pvT = setTimeout(() => {
        const types = TYPES.filter(t => d.types.includes(t.id));
        const tabs = view.querySelector('#pfTabs'), box = view.querySelector('#pfPv');
        if (!tabs) return;
        if (!types.length) { tabs.innerHTML = '<span class="muted small">인쇄 미리보기 — 허가서 종류를 고르면 나타납니다</span>'; box.innerHTML = ''; return; }
        if (!types.some(t => t.id === pvType)) pvType = types[0].id;
        tabs.innerHTML = '<span class="muted small">인쇄 미리보기</span>' + types.map(t => `<button type="button" data-pvt="${t.id}" class="${t.id === pvType ? 'on' : ''}">${esc(t.short)}</button>`).join('');
        tabs.querySelectorAll('[data-pvt]').forEach(b => { b.onclick = () => setType(b.dataset.pvt, true); });
        const t = types.find(x => x.id === pvType);
        try { box.innerHTML = `<div class="sheet-wrap">${window.PermitFormLayout.render(d, t, pvCtx) || ''}</div>`; } catch (err) { box.innerHTML = ''; }
        window.PrintKit.fitPdfText(box); window.PrintKit.fitSheets(box);
      }, 200);
    }
    // 작성 중인 허가서로 미리보기 자동 전환 (입력·스크롤), 퀵 메뉴를 누르면 그 허가서 입력칸으로 이동 (2026-12-06)
    // 작업정보·신청인 등 공통 칸에서는 보던 허가서를 그대로 둠
    let hold = 0;
    function setType(tid, jump) {
      if (tid !== pvType) { pvType = tid; preview(); }
      if (jump) { const card = view.querySelector(`[data-tid="${tid}"]`); if (card) { hold = Date.now() + 1200; K.scrollToEl(card); } }
    }
    view.addEventListener('focusin', e => { const c = e.target.closest('[data-tid]'); if (c) { hold = Date.now() + 800; setType(c.dataset.tid); } });
    const onScroll = () => {
      if (!document.body.contains(view) || !view.querySelector('#pfPv')) return window.removeEventListener('scroll', onScroll);
      if (Date.now() < hold) return;
      const mid = window.innerHeight * 0.4;
      const c = [...view.querySelectorAll('[data-tid]')].find(x => { const r = x.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
      if (c) setType(c.dataset.tid);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    preview();
    view.addEventListener('input', e => {
      const p = e.target.dataset.bind;
      if (p && e.target.type !== 'checkbox') setPath(d, p, e.target.value);
      preview();
    });
    view.addEventListener('change', () => preview());
    view.addEventListener('click', e => { if (e.target.closest('[data-today],[data-clear],[data-gasfill],[data-allchk]')) setTimeout(preview, 0); });
    view.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.bind && el.type === 'checkbox') setPath(d, el.dataset.bind, el.checked);
      if (el.dataset.bind && el.tagName === 'SELECT') setPath(d, el.dataset.bind, el.value);
      if (el.dataset.linked) { const [tid, lid] = el.dataset.linked.split(':'); d.sheets[tid].linked[lid] = el.checked; }
      if ('project' in el.dataset) {
        d.projectId = el.value;
        const pj = PROJECTS.find(p => p.id === el.value), ti = view.querySelector('[data-bind="title"]');
        if (pj && ti && !ti.value.trim()) { ti.value = pj.name; d.title = pj.name; }
      }
      if ('nomode' in el.dataset) {
        d.noMode = el.value;
        const inp = view.querySelector('[data-bind="no"]');
        if (d.noMode === 'blank') d.no = '';
        inp.value = d.no || ''; inp.readOnly = d.noMode !== 'manual';
        inp.placeholder = d.noMode === 'auto' ? '저장 시 자동 부여' : d.noMode === 'blank' ? '인쇄물에 빈칸' : '예) 2026-015';
        if (d.noMode === 'manual') inp.focus();
      }
      if (el.dataset.type) {
        const tid = el.dataset.type;
        if (el.checked) { if (!d.types.includes(tid)) d.types.push(tid); ensureSheet(d, tid); }
        else d.types = d.types.filter(x => x !== tid);
        d.types.sort((a, b) => TYPES.findIndex(t => t.id === a) - TYPES.findIndex(t => t.id === b));
        drawSheets();
      }
    });
    view.addEventListener('click', e => {
      const dt = e.target.closest('[data-today],[data-clear]');
      if (dt) {
        const path = dt.dataset.today || dt.dataset.clear;
        const val = dt.dataset.today ? today() : '';
        setPath(d, path, val); view.querySelector(`input[data-bind="${path}"]`).value = val;
        return;
      }
      const gf = e.target.closest('[data-gasfill]');
      if (gf) {
        const sh = d.sheets[gf.dataset.gasfill];
        try {
          if (sh.gasTimes.slice(1).some(Boolean) && !confirm('2~4차 측정시간을 새로 채울까요?')) return;
          sh.gasTimes = fillGasTimes(sh.gasTimes);
          sh.gasTimes.forEach((val, n) => {
            const inp = view.querySelector(`[data-bind="sheets.${gf.dataset.gasfill}.gasTimes.${n}"]`);
            if (inp) {
              if (inp.tagName === 'SELECT' && val && ![...inp.options].some(o => o.value === val)) inp.add(new Option(val, val));
              inp.value = val;
            }
          });
        } catch (err) { alert(err.message); }
        return;
      }
      const all = e.target.closest('[data-allchk]');
      if (all) {
        const boxes = [...view.querySelectorAll(`[data-bind^="sheets.${all.dataset.allchk}.checks."]`)];
        const on = !boxes.every(b => b.checked);
        boxes.forEach(b => { b.checked = on; setPath(d, b.dataset.bind, on); });
        return;
      }
      const sv = e.target.closest('[data-save]');
      if (sv) save(sv);
    });

    function save() {
      const q = sel => view.querySelector(sel), need = [];
      if (!d.types.length) need.push([q('.chips'), '허가서 종류를 하나 이상 고르세요.']);
      if (d.noMode === 'manual' && !(d.no || '').trim()) need.push([q('[data-bind="no"]'), '발행번호를 입력하세요. (비워서 인쇄하려면 「빈칸」)']);
      if (!d.area && !d.equipName) need.push([q('[data-bind="area"]'), '작업지역(또는 장치명)을 입력하세요.']);
      if (!d.summary && !d.title) need.push([q('[data-bind="summary"]'), '작업개요(또는 공사명)를 입력하세요.']);
      if (K.markNeed(view, need)) return;
      Object.keys(d.sheets).forEach(k => { if (!d.types.includes(k)) delete d.sheets[k]; });
      const btns = view.querySelectorAll('[data-save]'); btns.forEach(b => busy(b, true));
      const body = Object.assign({}, d); delete body.signs;   // 서명은 따로 저장되어 있음
      api('savePermit', TOKEN, body)
        .then(r => { rememberPeople(d); toast('저장했습니다.'); go('#/view/' + r.id); })
        .catch(fail).finally(() => btns.forEach(b => busy(b, false)));
    }
  }

  /* ---------- 미리보기 · 인쇄 ---------- */
  function viewPermit(id) {
    const v = shell('list');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    api('getPermit', TOKEN, id).then(r => drawPermit(v, normalize(r))).catch(e => { fail(e); v.innerHTML = ''; });
  }
  function drawPermit(v, r) {
    const canEdit = isAdmin() || r.authorId === ME.userId;
    const types = TYPES.filter(t => r.types.includes(t.id));
    // 손서명: 서명한 칸은 인쇄물에 이름 + 서명 그림 (sign.js)
    const ctx = { esc, nl, linkedOn, recNo, unapproved: false, signOf: (tid, key) => (r.signs || {})[window.SignKit.fsId(tid, key)] || null };
    const sheetsHtml = () => types.map(t => `<div class="sheet-wrap" data-sheet="${t.id}">${
      window.PermitFormLayout.render(r, t, ctx) || `<article class="sheet"><p>「${esc(t.name)}」 양식 위치표가 없습니다.</p></article>`}</div>`).join('');
    v.innerHTML = `
      <div class="no-print">
        <div class="page-head">
          <div><h1>${esc(recNo(r)) || '(번호 수기)'} ${badge(r.status)}</h1>
            <div class="muted small">${r.projectId ? `<a href="#/project/${esc(r.projectId)}">공사 보기</a> · ` : ''}${esc(r.title || r.summary)} · 작성 ${esc(r.authorDept)} ${esc(r.authorName)} · 작업 ${esc(fmtWorkTime(r))}</div></div>
          <div class="actions">
            <a class="btn ghost" href="#/list">목록</a>
            <button class="btn" id="pBtn">🖨 인쇄</button>
            ${canEdit ? `<a class="btn ghost" href="#/edit/${esc(r.id)}">${r.locked ? '현장 기록 입력' : '수정'}</a>` : ''}
            <button class="btn ghost" id="cpBtn">복사해서 새로 작성</button>
            ${canEdit && !r.locked ? '<button class="btn bad" id="delBtn">삭제</button>' : ''}
          </div>
        </div>
        <div class="card">
          <div class="pick"><b>인쇄할 장</b>
            ${types.map(t => `<label class="check" style="margin:0"><input type="checkbox" data-pick="${t.id}" checked><span>${esc(t.name)}</span></label>`).join('')}
          </div>
          ${canEdit && r.status !== '취소' ? `<div class="pick" style="margin-top:10px"><b>상태</b>
            <select id="stSel" style="width:auto">${STATUSES.filter(s => !r.locked || s !== '발행' || r.status === '발행').map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
            <button class="btn ghost sm" id="stBtn">상태 변경</button>
            ${r.status === '발행' ? '<span class="muted small">상태를 바꾸면 허가서가 잠기고 「발행」으로 되돌릴 수 없습니다.</span>' : ''}</div>` : ''}
          ${r.locked ? `<div class="lock-note" style="margin:10px 0 0">🔒 <b>잠긴 허가서</b> (${esc(r.locked)}) — 발행 내용은 고칠 수 없고 삭제할 수 없습니다.
            ${r.status === '취소' ? '취소된 허가서입니다.' : '바꿔야 하면 「취소」 후 [복사해서 새로 작성]으로 다시 발행하세요.'}</div>` : ''}
          <p class="hint" style="margin-bottom:0">인쇄 창에서 용지 A4, 배율 100%(또는 '실제 크기'), 여백 '없음', '배경 그래픽' 사용을 확인하세요.</p>
        </div>
        <div id="signPanel"></div>
        <section class="card"><div class="sg-head"><h2 style="margin:0">📜 변경 기록 <span class="muted small">이 허가서의 발행·수정·서명·상태 변경 (고칠 수 없음)</span></h2>
          <button class="btn ghost sm" id="histBtn">기록 보기</button></div><div id="histBox"></div></section>
      </div>
      <div class="sheets" id="sheetsBox">${sheetsHtml()}</div>`;
    window.PrintKit.fitPdfText(v);
    // 휴대폰 등 좁은 화면: 양식을 화면 폭에 맞춰 축소 (두 손가락으로 확대 가능)
    const box = () => v.querySelector('#sheetsBox');
    const fit = () => window.PrintKit.fitSheets(box());
    const onResize = () => { if (!box()) return window.removeEventListener('resize', onResize); fit(); };
    window.addEventListener('resize', onResize);
    fit();
    // 새 서명이 들어오면 인쇄 양식을 다시 그림 (인쇄할 장 선택은 유지)
    window.SignKit.panel(v.querySelector('#signPanel'), r, TOKEN, () => {
      v.querySelector('#sheetsBox').innerHTML = sheetsHtml();
      window.PrintKit.fitPdfText(v);
      fit();
      refresh();
    }, { canEdit, isAdmin: isAdmin() });
    document.getElementById('histBtn').onclick = e => {
      const box = document.getElementById('histBox'), b = e.currentTarget;
      if (box.innerHTML) { box.innerHTML = ''; b.textContent = '기록 보기'; return; }
      box.innerHTML = '<div class="empty">불러오는 중…</div>';
      api('listLogs', TOKEN, { permitId: r.id })
        .then(res => { box.innerHTML = logTable(res.rows, true); b.textContent = '기록 닫기'; })
        .catch(err => { box.innerHTML = ''; fail(err); });
    };
    const refresh = () => {
      let first = true;
      v.querySelectorAll('.sheet-wrap').forEach(w => {
        const on = v.querySelector(`[data-pick="${w.dataset.sheet}"]`).checked;
        w.classList.toggle('skip', !on); w.classList.toggle('first', on && first); if (on) first = false;
      });
    };
    v.querySelectorAll('[data-pick]').forEach(c => { c.onchange = refresh; });
    refresh();
    document.getElementById('pBtn').onclick = () => window.print();
    document.getElementById('cpBtn').onclick = () => { window.__copyDraft = copyOf(r); go('#/new'); };
    const del = document.getElementById('delBtn');
    if (del) del.onclick = () => {
      if (!confirm('이 허가서를 삭제할까요? 되돌릴 수 없습니다.')) return;
      busy(del, true);
      api('deletePermit', TOKEN, r.id).then(() => { toast('삭제했습니다.'); go('#/list'); }).catch(fail).finally(() => busy(del, false));
    };
    const st = document.getElementById('stBtn');
    if (st) st.onclick = () => {
      busy(st, true);
      api('setPermitStatus', TOKEN, r.id, document.getElementById('stSel').value)
        .then(() => { toast('상태를 변경했습니다.'); viewPermit(r.id); }).catch(fail).finally(() => busy(st, false));
    };
  }

  /* ---------- 공사 (2026-12-05) — 허가서·안전교육을 공사 단위로 묶어 보기 ---------- */
  const PST_COLOR = { '진행중': 'var(--ok)', '준공': 'var(--done)' };
  function projectForm(p, done) {
    p = p || { status: '진행중' };
    const m = window.SignKit.modal(p.id ? '공사 정보 수정' : '새 공사 등록', `
      <label class="fld"><span>공사명 <em>*</em></span><input id="pjName" value="${esc(p.name || '')}" placeholder="예) 2026 주진입로 소방배관 교체 공사"></label>
      <div class="grid2"><label class="fld"><span>시작일</span><input type="date" id="pjFrom" value="${esc(p.dateFrom || '')}"></label>
        <label class="fld"><span>종료일</span><input type="date" id="pjTo" value="${esc(p.dateTo || '')}"></label></div>
      <label class="fld"><span>업체 <small class="muted">여러 곳은 · 또는 , 로 구분</small></span><input id="pjVen" value="${esc(p.vendors || '')}" placeholder="예) ㈜샘 · 유진엔지니어링"></label>
      <div class="grid2"><label class="fld"><span>담당자</span><input id="pjOwn" value="${esc(p.owner || ME.name)}"></label>
        <label class="fld"><span>상태</span><select id="pjSt">${['진행중', '준공'].map(s => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
      <label class="fld"><span>메모</span><input id="pjNote" value="${esc(p.note || '')}"></label>
      <div class="sg-btns">${p.id && isAdmin() ? '<button class="btn bad" id="pjDel">삭제</button>' : ''}<button class="btn ghost" id="pjCancel">취소</button><button class="btn" id="pjSave">저장</button></div>`);
    const $ = id => m.root.querySelector('#' + id);
    $('pjCancel').onclick = m.close;
    $('pjSave').onclick = () => {
      if (K.markNeed(m.root, $('pjName').value.trim() ? [] : [[$('pjName'), '공사명을 입력하세요.']])) return;
      const b = $('pjSave'); busy(b, true);
      api('saveProject', TOKEN, { id: p.id, name: $('pjName').value, dateFrom: $('pjFrom').value, dateTo: $('pjTo').value, vendors: $('pjVen').value, owner: $('pjOwn').value, status: $('pjSt').value, note: $('pjNote').value })
        .then(r => { m.close(); toast('저장했습니다.'); done(r); }).catch(fail).finally(() => busy(b, false));
    };
    const del = $('pjDel');
    if (del) del.onclick = () => {
      if (!confirm('이 공사를 삭제할까요? (묶인 허가서·교육이 있으면 삭제되지 않습니다)')) return;
      api('deleteProject', TOKEN, p.id).then(() => { m.close(); toast('삭제했습니다.'); go('#/projects'); }).catch(fail);
    };
    setTimeout(() => $('pjName').focus(), 50);
  }
  function viewProjects() {
    const v = shell('projects');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    loadProjects().then(res => {
      const draw = () => {
        const st = v.querySelector('#pjF').value, q = v.querySelector('#pjQ').value.trim().toLowerCase();
        const rows = PROJECTS.filter(p => (!st || p.status === st) && (!q || [p.name, p.vendors, p.owner].join(' ').toLowerCase().indexOf(q) >= 0));
        v.querySelector('#pjList').innerHTML = rows.length ? rows.map(p => `
          <a class="card pj-card" href="#/project/${esc(p.id)}" style="--c:${PST_COLOR[p.status] || 'var(--done)'}">
            <div class="pj-top"><span class="badge" style="background:var(--c)">${esc(p.status)}</span> <b>${esc(p.name)}</b></div>
            <div class="muted small">${esc([p.dateFrom && (p.dateFrom + ' ~ ' + (p.dateTo || '')), p.vendors && '업체 ' + p.vendors, p.owner && '담당 ' + p.owner].filter(Boolean).join(' · '))}</div>
            <div class="pj-cnt"><span>작업허가서 <b>${p.permits}</b></span><span>안전교육 <b>${p.edus}</b></span><span>장비 <b>${p.equips || 0}</b></span></div></a>`).join('')
          : '<div class="card empty">등록된 공사가 없습니다. [＋ 새 공사 등록]으로 시작하세요.</div>';
      };
      v.innerHTML = `
        <div class="page-head"><div><h1>공사 목록</h1><div class="muted small">작업허가서와 안전교육은 공사 아래에 묶입니다. 하자 관리는 나중에 별도 메뉴로 붙입니다.</div></div>
          <div class="actions"><button class="btn" id="pjNew">＋ 새 공사 등록</button></div></div>
        <div class="filters"><input id="pjQ" placeholder="공사명 · 업체 · 담당자 검색"><select id="pjF"><option value="진행중">진행중</option><option value="준공">준공</option><option value="">전체</option></select></div>
        <div id="pjList" class="pj-list"></div>
        ${res.unassigned ? `<div class="card muted small">공사 미지정 허가서 <b>${res.unassigned}건</b> — 공사를 열고 [공사 미지정 허가서 넣기]로 묶을 수 있습니다. <a href="#/list">허가서 대장</a></div>` : ''}`;
      v.querySelector('#pjQ').oninput = draw; v.querySelector('#pjF').onchange = draw;
      v.querySelector('#pjNew').onclick = () => projectForm(null, r => go('#/project/' + r.id));
      draw();
    }).catch(e => { fail(e); v.innerHTML = ''; });
  }
  function viewProject(id) {
    const v = shell('projects');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let tab = 'permit';
    Promise.all([loadProjects(), api('listPermits', TOKEN), api('listEdus', TOKEN, id), api('listEquips', TOKEN, id)]).then(([, permits, edus, equips]) => {
      const p = PROJECTS.find(x => x.id === id);
      if (!p) { v.innerHTML = '<div class="card empty">공사를 찾을 수 없습니다. <a href="#/projects">공사 목록</a></div>'; return; }
      const mine = permits.filter(x => x.projectId === id);
      const pids = PROJECTS.map(x => x.id);
      const loose = permits.filter(x => pids.indexOf(x.projectId) < 0);
      const draw = () => {
        v.innerHTML = `
          <p style="margin:0 0 8px"><a href="#/projects">← 공사 목록</a></p>
          <div class="card pj-head" style="border-top:4px solid ${PST_COLOR[p.status] || 'var(--done)'}">
            <div><h1 style="margin:0 0 4px;font-size:20px">${esc(p.name)} <span class="badge" style="background:${PST_COLOR[p.status]}">${esc(p.status)}</span></h1>
              <div class="muted small">${esc([p.dateFrom && (p.dateFrom + ' ~ ' + (p.dateTo || '')), p.vendors && '업체 ' + p.vendors, p.owner && '담당 ' + p.owner, p.note].filter(Boolean).join(' · '))}</div></div>
            <div class="actions"><button class="btn ghost sm" id="pjEdit">공사 정보 수정</button></div></div>
          <div class="pj-tabs"><button data-t="permit" class="${tab === 'permit' ? 'on' : ''}">작업허가서 ${mine.length}</button><button data-t="edu" class="${tab === 'edu' ? 'on' : ''}">안전교육 ${edus.length}</button><button data-t="equip" class="${tab === 'equip' ? 'on' : ''}">장비 서류 ${equips.length}</button></div>
          <div id="pjBody"></div>`;
        const body = v.querySelector('#pjBody');
        if (tab === 'permit') {
          body.innerHTML = `
            <div class="actions" style="margin-bottom:10px"><a class="btn" href="#/new/${esc(id)}">＋ 이 공사로 새 허가서</a></div>
            <div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>발행번호</th><th>상태</th><th>종류</th><th>공사명 / 장소</th><th class="hide-m">작업일</th></tr></thead><tbody>
              ${mine.length ? mine.map(x => `<tr class="click" data-id="${esc(x.id)}"><td>${esc(x.permitNo) || '<span class="muted">(수기)</span>'}</td><td>${badge(x.status)}</td><td>${typeBadges(x.types)}</td>
                <td>${esc(x.title || x.equipName)}<div class="muted small">${esc(x.area)}</div></td><td class="hide-m">${esc(x.workDate)}</td></tr>`).join('')
                : '<tr><td colspan="5" class="empty">이 공사에 묶인 허가서가 없습니다.</td></tr>'}</tbody></table></div>
            ${loose.length ? `<details class="card"><summary><b>공사 미지정 허가서 넣기</b> <span class="muted small">(${loose.length}건)</span></summary>
              <div style="max-height:320px;overflow:auto;margin-top:8px">${loose.map(x => `<label class="check"><input type="checkbox" data-loose="${esc(x.id)}">
                <span>${esc(x.permitNo || '(수기)')} · ${esc(x.title || x.equipName)} <span class="muted small">${esc(x.area)} · ${esc(x.workDate)}</span></span></label>`).join('')}</div>
              <button class="btn sm" id="pjAssign" style="margin-top:8px">고른 허가서를 이 공사에 넣기</button></details>` : ''}`;
          body.querySelectorAll('tr.click').forEach(tr => { tr.onclick = () => go('#/view/' + tr.dataset.id); });
          const as = body.querySelector('#pjAssign');
          if (as) as.onclick = () => {
            const ids = [...body.querySelectorAll('[data-loose]:checked')].map(c => c.dataset.loose);
            if (!ids.length) return toast('허가서를 고르세요.');
            busy(as, true);
            api('assignPermits', TOKEN, id, ids).then(r => { toast(`${r.moved}건을 넣었습니다.`); viewProject(id); }).catch(fail).finally(() => busy(as, false));
          };
        } else if (tab === 'equip') {
          body.innerHTML = `<div class="actions" style="margin-bottom:10px"><a class="btn" href="#/equip-new/${esc(id)}">＋ 이 공사로 장비 작업계획서</a></div>
            <p class="hint">착공 전 서류(계획서 결재·등록증·면허증·보험)를 받고, 착공일 안전교육에서 운전원이 확인서에 서명하면 「투입 가능」이 됩니다.</p>
            ${window.EquipKit.statusTable(equips, PROJECTS)}`;
          window.EquipKit.bindTable(body, go);
        } else {
          body.innerHTML = `
            <div class="actions" style="margin-bottom:10px"><a class="btn" href="#/edu-new/${esc(id)}">＋ 이 공사로 새 안전교육</a></div>
            <div class="card" style="padding:0;overflow-x:auto"><table><thead><tr><th>교육일</th><th>교육 작업</th><th class="hide-m">장소</th><th class="hide-m">작성자</th></tr></thead><tbody>
              ${edus.length ? edus.map(x => `<tr class="click" data-id="${esc(x.id)}"><td>${esc(x.eduDate)}</td>
                <td>${(x.types || []).map(t => esc(window.EduLayout.typeShort(t))).join(', ') || '<span class="muted small">일반</span>'}</td>
                <td class="hide-m">${esc(x.place)}</td><td class="hide-m">${esc(x.authorName)}</td></tr>`).join('')
                : '<tr><td colspan="4" class="empty">이 공사의 안전교육 기록이 없습니다.</td></tr>'}</tbody></table></div>`;
          body.querySelectorAll('tr.click').forEach(tr => { tr.onclick = () => go('#/edu/' + tr.dataset.id); });
        }
        v.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { tab = b.dataset.t; draw(); }; });
        v.querySelector('#pjEdit').onclick = () => projectForm(p, () => viewProject(id));
      };
      draw();
    }).catch(e => { fail(e); v.innerHTML = ''; });
  }

  /* ---------- 기록(로그) — 보기 전용 ---------- */
  const LOG_ACTIONS = ['허가서 발행', '허가서 수정', '상태 변경', '허가서 삭제', '서명', '서명 삭제', '수정 거부', 'QR 열기', 'QR 닫기',
    '공사 등록', '공사 수정', '공사 삭제', '교육 작성', '교육 수정', '교육 삭제', '교육 서명',
    '장비 서류 작성', '장비 서류 수정', '장비 서류 결재', '장비 서류 삭제', '배치도 등록', '로그인', '로그인 실패', '가입 신청', '가입 처리'];
  const ACT_CLS = { '수정 거부': 'bad', '허가서 삭제': 'bad', '서명 삭제': 'bad', '교육 삭제': 'bad', '공사 삭제': 'bad', '장비 서류 삭제': 'bad', '로그인 실패': 'warn', '허가서 수정': 'warn', '교육 수정': 'warn', '상태 변경': 'warn' };
  function logTable(rows, onePermit) {
    if (!rows.length) return '<div class="empty">기록이 없습니다.</div>';
    return `<div style="overflow-x:auto"><table class="logt"><thead><tr><th>#</th><th>시각</th><th>사용자</th><th>종류</th>${onePermit ? '' : '<th>허가서</th>'}<th>내용</th></tr></thead><tbody>
      ${rows.map(x => `<tr>
        <td class="muted">${esc(x.seq)}</td><td class="nw">${esc(x.at)}</td>
        <td>${esc(x.userName)}${x.userId && x.userId !== x.userName ? `<div class="muted small">${esc(x.userId)}</div>` : ''}</td>
        <td><span class="act ${ACT_CLS[x.action] || ''}">${esc(x.action)}</span></td>
        ${onePermit ? '' : `<td class="nw">${x.permitId ? `<a href="#/${/^교육/.test(x.permitNo) ? 'edu' : /^장비/.test(x.permitNo) ? 'equip' : x.permitNo === '공사' ? 'project' : 'view'}/${esc(x.permitId)}">${esc(x.permitNo || '(번호 없음)')}</a>` : ''}</td>`}
        <td class="logd">${esc(x.detail).split(' | ').join('<br>')}</td></tr>`).join('')}
    </tbody></table></div>`;
  }
  function viewLogs() {
    const v = shell('logs');
    const d30 = new Date(Date.now() - 30 * 864e5);
    const ymd = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    v.innerHTML = `
      <div class="page-head"><div><h1>기록(로그)</h1>
        <div class="muted small">허가서·안전교육·공사의 작성·수정·서명·삭제와 로그인 기록입니다. 이 화면과 서버에는 기록을 고치거나 지우는 기능이 없고, 줄마다 앞 줄과 이어진 도장(암호 확인값)이 찍혀 있어 시트를 직접 고치면 아래 검증에서 드러납니다.</div></div>
        <div class="actions"><button class="btn ghost" id="lgCsv">⬇ CSV 내려받기</button></div></div>
      <div class="card filters" style="display:flex;flex-wrap:wrap;gap:8px;align-items:end">
        <label class="fld" style="margin:0">시작일<input type="date" id="lgFrom" value="${ymd(d30)}"></label>
        <label class="fld" style="margin:0">종료일<input type="date" id="lgTo" value="${ymd(new Date())}"></label>
        <label class="fld" style="margin:0">종류<select id="lgAct"><option value="">전체</option>${LOG_ACTIONS.map(a => `<option>${a}</option>`).join('')}</select></label>
        <label class="fld" style="margin:0;flex:1;min-width:160px">검색<input id="lgQ" placeholder="사용자·발행번호·내용"></label>
        <button class="btn" id="lgGo">조회</button>
      </div>
      <div id="lgVer"></div>
      <div class="card" id="lgBox"><div class="empty">불러오는 중…</div></div>`;
    let rows = [];
    const $ = id => document.getElementById(id);
    const load = () => {
      const b = $('lgGo'); busy(b, true);
      api('listLogs', TOKEN, { from: $('lgFrom').value, to: $('lgTo').value, action: $('lgAct').value, q: $('lgQ').value })
        .then(res => {
          rows = res.rows;
          const vf = res.verify;
          $('lgVer').innerHTML = vf.ok
            ? `<div class="ver ok">✅ 기록 전체 ${vf.count}건 검증 완료 — 고치거나 지운 흔적이 없습니다.</div>`
            : `<div class="ver bad">⚠ 기록 검증 실패 — ${vf.tailMissing ? '마지막 기록 뒤의 줄이 지워진 것으로 보입니다.' : `${vf.badSeq}번 기록부터 고치거나 지운 흔적이 있습니다.`}
                 시트를 직접 편집한 사람이 있는지 확인하세요. (그 앞의 기록은 정상)</div>`;
          $('lgBox').innerHTML = `<div class="muted small" style="margin-bottom:6px">조건에 맞는 기록 ${res.total}건${res.total > rows.length ? ` (최근 ${rows.length}건만 표시 — 기간을 줄이세요)` : ''}</div>` + logTable(rows, false);
        })
        .catch(e => { fail(e); $('lgBox').innerHTML = ''; }).finally(() => busy(b, false));
    };
    $('lgGo').onclick = load;
    $('lgQ').onkeydown = e => { if (e.key === 'Enter') load(); };
    $('lgCsv').onclick = () => {
      if (!rows.length) return toast('내려받을 기록이 없습니다.');
      const q = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
      const head = ['번호', '시각', '아이디', '이름', '종류', '발행번호', '내용', '도장'];
      const body = rows.slice().reverse().map(x => [x.seq, x.at, x.userId, x.userName, x.action, x.permitNo, x.detail, x.hash].map(q).join(','));
      const blob = new Blob(['\ufeff' + [head.map(q).join(',')].concat(body).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `작업허가서_기록_${$('lgFrom').value || '처음'}_${$('lgTo').value || ymd(new Date())}.csv`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    load();
  }

  /* ---------- 가입 관리 (관리자) ---------- */
  function viewUsers() {
    const v = shell('users');
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    api('listUsers', TOKEN).then(rows => { USERS = rows; drawUsers(v); }).catch(e => { fail(e); v.innerHTML = ''; });
  }
  function drawUsers(v) {
    const pending = USERS.filter(u => u.status === '대기');
    const others = USERS.filter(u => u.status !== '대기');
    const roleSel = u => `<select data-role="${esc(u.userId)}" style="width:auto;padding:5px">${ROLES.map(r => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select>`;
    v.innerHTML = `
      <div class="page-head"><h1>가입 관리</h1></div>
      <div class="card" style="padding:0;overflow-x:auto">
        <div style="padding:12px 12px 0"><b>가입 신청 대기 (${pending.length})</b></div>
        <table><thead><tr><th>소속</th><th>이름</th><th class="hide-m">아이디</th><th class="hide-m">신청일시</th><th>권한</th><th>처리</th></tr></thead><tbody>
        ${pending.length ? pending.map(u => `<tr>
          <td>${esc(u.dept)}</td><td>${esc(u.name)}</td><td class="hide-m">${esc(u.userId)}</td><td class="hide-m">${esc(u.createdAt)}</td>
          <td>${roleSel(u)}</td>
          <td style="white-space:nowrap"><button class="btn sm ok" data-act="승인" data-id="${esc(u.userId)}">승인</button>
            <button class="btn sm bad" data-act="반려" data-id="${esc(u.userId)}">반려</button></td></tr>`).join('')
          : '<tr><td colspan="6" class="empty">대기 중인 신청이 없습니다.</td></tr>'}
        </tbody></table></div>
      <div class="card" style="padding:0;overflow-x:auto">
        <div style="padding:12px 12px 0"><b>등록 사용자</b></div>
        <table><thead><tr><th>소속</th><th>이름</th><th>상태</th><th>권한</th><th>처리</th></tr></thead><tbody>
        ${others.map(u => `<tr>
          <td>${esc(u.dept)}</td><td>${esc(u.name)}</td><td>${badge(u.status)}</td>
          <td>${u.userId === ME.userId ? esc(u.role) + ' (본인)' : roleSel(u)}</td>
          <td style="white-space:nowrap">${u.userId === ME.userId ? '' :
            u.status === '승인' ? `<button class="btn sm ghost" data-act="저장" data-id="${esc(u.userId)}">권한 저장</button>
                                    <button class="btn sm bad" data-act="반려" data-id="${esc(u.userId)}">사용 중지</button>`
                                : `<button class="btn sm ok" data-act="승인" data-id="${esc(u.userId)}">재승인</button>`}</td></tr>`).join('')}
        </tbody></table></div>
      <p class="muted">· 일반: 허가서 작성·조회·인쇄 · 관리자: 허가서 전체 수정/삭제 + 가입 관리 + 기록(로그) 보기 · 잠긴 허가서의 서명 지우기(사유 필수)</p>`;
    v.querySelectorAll('button[data-act]').forEach(b => {
      b.onclick = () => {
        const uid = b.dataset.id, act = b.dataset.act;
        const sel = v.querySelector(`select[data-role="${CSS.escape(uid)}"]`);
        busy(b, true);
        api('decideUser', TOKEN, uid, act === '저장' ? '승인' : act, sel ? sel.value : '')
          .then(() => { toast('처리되었습니다.'); viewUsers(); }).catch(fail).finally(() => busy(b, false));
      };
    });
  }

  /* ---------- 라우터 ---------- */
  function route() {
    const h = (location.hash || '#/projects').replace(/^#\/?/, '');
    const [page, arg, code] = h.split('/');
    // QR로 들어온 서명 화면은 로그인 없이 (열린 QR의 열쇠가 맞을 때만 서명 가능)
    if (page === 'sign' && arg && code) return window.SignKit.visitorPage(app, decodeURIComponent(arg), decodeURIComponent(code));
    if (page === 'esign' && arg && code) return window.EduKit.visitor(app, decodeURIComponent(arg), decodeURIComponent(code));
    if (page === 'asign' && arg && code) return window.EduKit.apprVisitor(app, decodeURIComponent(arg), decodeURIComponent(code));
    if (page === 'qsign' && arg && code) return window.EquipKit.apprVisitor(app, decodeURIComponent(arg), decodeURIComponent(code));
    if (!TOKEN || !ME) return renderAuth('login');
    const ectx = { token: TOKEN, me: ME, fail, go, isAdmin, logTable };
    if (page === 'new') {
      const v = shell('new');
      const draft = window.__copyDraft || blankDraft(); window.__copyDraft = null;
      if (arg) draft.projectId = decodeURIComponent(arg);
      v.innerHTML = '<div class="card empty">불러오는 중…</div>';
      return loadProjects().then(() => {
        const pj = PROJECTS.find(p => p.id === draft.projectId);
        if (pj && !draft.title) draft.title = pj.name;
        renderForm(v, draft, 'new');
      }).catch(e => { fail(e); renderForm(v, draft, 'new'); });
    }
    if (page === 'projects') return viewProjects();
    if (page === 'project' && arg) return viewProject(decodeURIComponent(arg));
    if (page === 'edu') return arg ? window.EduKit.view(shell('edu'), ectx, decodeURIComponent(arg)) : window.EduKit.list(shell('edu'), ectx, '');
    if (page === 'edu-new') return window.EduKit.form(shell('edu'), ectx, null, decodeURIComponent(arg || ''));
    if (page === 'edu-edit' && arg) return window.EduKit.form(shell('edu'), ectx, decodeURIComponent(arg));
    if (page === 'equip') return arg ? window.EquipKit.view(shell('equip'), ectx, decodeURIComponent(arg)) : window.EquipKit.list(shell('equip'), ectx);
    if (page === 'equip-new') return window.EquipKit.form(shell('equip'), ectx, null, decodeURIComponent(arg || ''));
    if (page === 'equip-edit' && arg) return window.EquipKit.form(shell('equip'), ectx, decodeURIComponent(arg));
    if (page === 'equip-copy' && arg) return window.EquipKit.form(shell('equip'), ectx, null, '', decodeURIComponent(arg));
    if (page === 'edit' && arg) return viewForm(arg);
    if (page === 'view' && arg) return viewPermit(arg);
    if (page === 'users' && isAdmin()) return viewUsers();
    if (page === 'logs' && isAdmin()) return viewLogs();
    if (page === 'list') return viewList();
    return viewProjects();
  }
  window.addEventListener('hashchange', route);

  /* ---------- 시작 ---------- */
  (function init() {
    if (/^#\/(sign|esign|asign|qsign)\//.test(location.hash)) return route();
    const t = loadToken();
    if (!t) return renderAuth('login');
    app.innerHTML = '<div class="card auth empty">접속 중…</div>';
    api('getMe', t).then(u => { TOKEN = t; ME = u; route(); })
      .catch(e => { saveToken(null); renderAuth('login'); if (e && e.message && e.message.indexOf('서버') >= 0) toast(e.message); });
  })();
})();
