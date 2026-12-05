/*
 * 안전교육 (2026-12-05)
 *  - 직원 화면: 교육 목록 · 작성/수정 · 교육 보기(참석자 서명 현황, QR·링크, 결재, 인쇄)
 *  - QR·링크 화면(로그인 없음)
 *      #/esign/교육id/열쇠 : 참석자 — ① 기본 정보·동의 → ② 교육 참석 서명 → ③ 서약서 서명 → ④ (운전원만) 운전원 확인서 서명 → 완료
 *      #/asign/교육id/열쇠 : 팀장 결재 서명
 *  - 서류마다 따로 서명. 같은 폰에서 다시 열면 남은 단계부터 이어서 (참석자 번호는 폰에 저장)
 *  - 인쇄 양식은 edulayout.js (회사 원본 양식 그대로, A4 고정)
 */
(function () {
  'use strict';
  const K = window.Kit, EL = window.EduLayout, S = window.SignKit;
  const esc = K.esc;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 무시 */ } } };
  const toastMsg = msg => { const t = document.getElementById('toast'); if (!t) return alert(msg); t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 3500); };
  const fmtAt = at => (at ? String(at).slice(5, 16).replace('-', '/') : '');
  const projName = (projects, id) => { const p = (projects || []).find(x => x.id === id); return p ? p.name : ''; };
  const base = () => location.origin + location.pathname;
  const urlOf = (kind, id, code) => base() + '#/' + (kind === 'A' ? 'asign' : 'esign') + '/' + encodeURIComponent(id) + '/' + encodeURIComponent(code);
  let TIMER = null;
  const stopTimer = () => { clearInterval(TIMER); TIMER = null; };

  // 참석인원 자동: 교육 서명한 사람 + 종이 서명용으로 등록한 사람
  function attendCount(ps) {
    const a = (ps || []).filter(p => p.docs.edu || p.via === '직원');
    const n = g => a.filter(p => p.gender === g).length;
    return { t: a.length || '', m: n('남') || '', f: n('여') || '' };
  }
  function blankEdu(ctx, projectId) {
    return { projectId: projectId || '', eduDate: K.today(), timeFrom: '', timeTo: '', place: '구식당동 휴게실', kinds: [6], types: [], lines2: EL.autoLines([]), lines2Auto: true,
      counts: {}, countNote: '', materials: { plan: true }, matEtc: '', instructor: { name: ctx.me.name, title: '', etc: '' }, evalText: '', special: '', driverWork: '' };
  }

  /* ================= 목록 ================= */
  async function list(v, ctx, projectId) {
    stopTimer();
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let rows, prj;
    try { [rows, prj] = await Promise.all([window.api('listEdus', ctx.token, ''), window.api('listProjects', ctx.token)]); }
    catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    const projects = prj.projects;
    v.innerHTML = `
      <div class="page-head"><div><h1>안전교육</h1><div class="muted small">교육일지 · 참석자 명단 · 안전수칙 준수 서약서 · 건설기계 운전원 확인서를 한 번에 작성하고, 참석자 서명은 폰으로 받습니다.</div></div>
        <div class="actions"><a class="btn" id="edNew" href="#/edu-new/${esc(projectId || '')}">＋ 새 교육</a></div></div>
      <div class="filters"><select id="edPrj"><option value="">전체 공사</option>${projects.map(p => `<option value="${esc(p.id)}" ${p.id === projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="card" style="padding:0;overflow-x:auto"><table>
        <thead><tr><th>교육일</th><th>공사</th><th>교육 작업</th><th class="hide-m">장소</th><th class="hide-m">작성자</th></tr></thead><tbody id="edTb"></tbody></table></div>`;
    const sel = v.querySelector('#edPrj');
    const draw = () => {
      const pid = sel.value;
      v.querySelector('#edNew').setAttribute('href', '#/edu-new/' + encodeURIComponent(pid));
      const r = rows.filter(x => !pid || x.projectId === pid);
      v.querySelector('#edTb').innerHTML = r.length ? r.map(x => `<tr class="click" data-id="${esc(x.id)}">
          <td class="nw">${esc(x.eduDate)}</td><td>${esc(projName(projects, x.projectId)) || '<span class="muted">(공사 미지정)</span>'}</td>
          <td>${(x.types || []).map(t => `<span class="badge" style="--c:${t === 'psm' ? '#c27400' : (K.typeById(t) || {}).color || '#7a8794'}">${esc(EL.typeShort(t))}</span>`).join('') || '<span class="muted small">일반</span>'}</td>
          <td class="hide-m">${esc(x.place)}</td><td class="hide-m">${esc(x.authorName)}</td></tr>`).join('')
        : '<tr><td colspan="5" class="empty">교육 기록이 없습니다.</td></tr>';
      v.querySelectorAll('#edTb tr.click').forEach(tr => { tr.onclick = () => ctx.go('#/edu/' + tr.dataset.id); });
    };
    sel.onchange = draw; draw();
  }

  /* ================= 작성 / 수정 ================= */
  async function form(v, ctx, id, projectId) {
    stopTimer();
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let d, projects;
    try {
      projects = (await window.api('listProjects', ctx.token)).projects;
      if (id) {
        d = await window.api('getEdu', ctx.token, id);
        if (d.locked) { toastMsg('결재가 끝난 교육은 고칠 수 없습니다.'); return ctx.go('#/edu/' + id); }
      } else d = blankEdu(ctx, projectId);
    } catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    d.counts = d.counts || {}; d.materials = d.materials || {}; d.instructor = d.instructor || {};
    const g = (o, k) => (o && o[k]) || '';
    const cnt = (r, c) => `<input data-cnt="${r}.${c}" value="${esc(g((d.counts[r] || {}), c))}" inputmode="numeric" maxlength="5">`;
    v.innerHTML = `
      <div class="page-head"><div><h1>${id ? '교육 수정' : '새 안전교육'}</h1>
        <div class="muted small">회사 「안전보건 교육일지」 양식 그대로 출력됩니다. 칸 크기는 고정이고, 긴 내용은 칸 안에서 글자만 작아집니다.</div></div>
        <div class="actions"><a class="btn ghost" href="${id ? '#/edu/' + esc(id) : '#/edu'}">취소</a><button class="btn" data-save>저장</button></div></div>
      <div class="ed-wrap">
      <div class="ed-left">
      <section class="card">
        <h2><span class="step">1</span>교육 정보</h2>
        <label class="fld"><span>공사</span><select data-k="projectId"><option value="">(공사 미지정)</option>${projects.map(p => `<option value="${esc(p.id)}" ${p.id === d.projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <div class="grid3">
          <label class="fld"><span>교육일 <em>*</em></span><input type="date" data-k="eduDate" value="${esc(d.eduDate)}"></label>
          <label class="fld"><span>시작</span><select data-k="timeFrom">${K.doneTimeOptions(d.timeFrom)}</select></label>
          <label class="fld"><span>끝</span><select data-k="timeTo">${K.doneTimeOptions(d.timeTo)}</select></label>
        </div>
        <label class="fld"><span>교육장소</span><input data-k="place" value="${esc(d.place)}"></label>
        <div class="fld"><span>교육구분 <small class="muted">고른 항목은 인쇄물에 굵게</small></span>
          ${EL.KINDS.map((k, i) => `<label class="check"><input type="checkbox" data-kind="${i + 1}" ${(d.kinds || []).indexOf(i + 1) >= 0 ? 'checked' : ''}><span>${i + 1}. ${esc(k)}</span></label>`).join('')}</div>
      </section>
      <section class="card">
        <h2><span class="step">2</span>교육할 작업 <small class="muted">6번 「기타 ( )」 괄호와 교육내용 2번에 들어감</small></h2>
        <div class="chips">${EL.TYPES.map(([tid, name]) => `<label class="chip" style="--c:${tid === 'psm' ? '#c27400' : (K.typeById(tid) || {}).color}"><input type="checkbox" data-type="${tid}" ${(d.types || []).indexOf(tid) >= 0 ? 'checked' : ''}><span>${esc(name)}</span></label>`).join('')}</div>
        <label class="fld" style="margin-top:12px"><span>교육내용 2번 항목의 ○ 줄 <small class="muted">작업을 고르면 자동으로 채워짐 · 이 교육만 고쳐도 됨 (한 줄에 하나)</small>
          <button type="button" class="link" id="edAuto">자동 문구로 되돌리기</button></span>
          <textarea data-lines rows="5">${esc((d.lines2 || []).join('\n'))}</textarea></label>
        <p class="hint">교육내용 1·3·4번은 회사 양식 문구 그대로 들어갑니다.</p>
      </section>
      <section class="card">
        <h2><span class="step">3</span>교육인원 · 자료 · 실시자</h2>
        <table class="ed-cnt"><thead><tr><th></th><th>계</th><th>남</th><th>여</th></tr></thead><tbody>
          <tr><th>근로자수</th><td>${cnt('workers', 't')}</td><td>${cnt('workers', 'm')}</td><td>${cnt('workers', 'f')}</td></tr>
          <tr><th>대상인원</th><td>${cnt('target', 't')}</td><td>${cnt('target', 'm')}</td><td>${cnt('target', 'f')}</td></tr>
          <tr><th>참석인원</th><td>${cnt('attend', 't')}</td><td>${cnt('attend', 'm')}</td><td>${cnt('attend', 'f')}</td></tr></tbody></table>
        <p class="hint">참석인원을 비워 두면 참석자 명단(서명·종이 등록)에서 계·남·여가 자동으로 들어갑니다.</p>
        <label class="fld"><span>비고</span><input data-k="countNote" value="${esc(d.countNote)}"></label>
        <div class="fld"><span>교육자료 <small class="muted">고른 칸에 ○</small></span>
          <div class="pick">${[['plan', '교안'], ['tp', 'TP'], ['vtr', 'VTR'], ['etc', '기타']].map(([k, s]) => `<label class="check" style="margin:0"><input type="checkbox" data-mat="${k}" ${d.materials[k] ? 'checked' : ''}><span>${s}</span></label>`).join('')}
          <input data-k="matEtc" value="${esc(d.matEtc)}" placeholder="기타 자료 이름 (선택)" style="width:auto;flex:1;min-width:140px"></div></div>
        <div class="grid3">
          <label class="fld"><span>교육실시자 성명</span><input data-ins="name" value="${esc(d.instructor.name)}"></label>
          <label class="fld"><span>직명</span><input data-ins="title" value="${esc(d.instructor.title)}"></label>
          <label class="fld"><span>기타</span><input data-ins="etc" value="${esc(d.instructor.etc)}"></label>
        </div>
        <label class="fld"><span>교육평가 및 의견</span><textarea data-k="evalText" rows="2">${esc(d.evalText)}</textarea></label>
        <label class="fld"><span>특기사항</span><input data-k="special" value="${esc(d.special)}"></label>
        <label class="fld"><span>운전원 확인서 「공종명」 기본값 <small class="muted">예) 토목공사 · 운전원이 폰에서 바꿀 수 있음</small></span><input data-k="driverWork" value="${esc(d.driverWork)}"></label>
      </section>
      <div class="form-foot"><button class="btn big" data-save>저장</button></div>
      </div>
      <div class="ed-right"><div class="muted small" style="margin-bottom:6px">인쇄 미리보기 (A4 고정)</div><div class="sheets" id="edPv"></div></div>
      </div>`;
    const pv = v.querySelector('#edPv'), ta = v.querySelector('[data-lines]');
    let tm = null;
    const preview = () => {
      clearTimeout(tm);
      tm = setTimeout(() => {
        pv.innerHTML = `<div class="sheet-wrap">${EL.journal(d, {})}</div>`;
        window.PrintKit.fitPdfText(pv); window.PrintKit.fitSheets(pv);
      }, 120);
    };
    const syncAuto = () => { if (d.lines2Auto) { d.lines2 = EL.autoLines(d.types); ta.value = d.lines2.join('\n'); } };
    v.addEventListener('input', e => {
      const el = e.target;
      if (el.dataset.k) d[el.dataset.k] = el.value;
      if (el.dataset.ins) d.instructor[el.dataset.ins] = el.value;
      if (el.dataset.cnt) { const [r, c] = el.dataset.cnt.split('.'); d.counts[r] = d.counts[r] || {}; d.counts[r][c] = el.value.replace(/[^0-9]/g, ''); }
      if ('lines' in el.dataset) { d.lines2 = el.value.split('\n').map(s => s.trim()).filter(Boolean); d.lines2Auto = false; }
      preview();
    });
    v.addEventListener('change', e => {
      const el = e.target;
      if (el.dataset.k && el.tagName === 'SELECT') d[el.dataset.k] = el.value;
      if (el.dataset.kind) { const n = +el.dataset.kind; d.kinds = (d.kinds || []).filter(x => x !== n); if (el.checked) d.kinds.push(n); d.kinds.sort(); }
      if (el.dataset.mat) d.materials[el.dataset.mat] = el.checked;
      if (el.dataset.type) {
        d.types = (d.types || []).filter(x => x !== el.dataset.type);
        if (el.checked) d.types.push(el.dataset.type);
        d.types.sort((a, b) => EL.TYPES.findIndex(t => t[0] === a) - EL.TYPES.findIndex(t => t[0] === b));
        syncAuto();
      }
      preview();
    });
    v.querySelector('#edAuto').onclick = () => { d.lines2Auto = true; syncAuto(); preview(); };
    v.querySelectorAll('[data-save]').forEach(b => {
      b.onclick = async () => {
        if (K.markNeed(v, d.eduDate ? [] : [[v.querySelector('[data-k="eduDate"]'), '교육일을 입력하세요.']])) return;
        const btns = v.querySelectorAll('[data-save]'); btns.forEach(x => { x.disabled = true; });
        try {
          const body = Object.assign({}, d); ['people', 'appr', 'links', 'project', 'locked'].forEach(k => delete body[k]);
          const r = await window.api('saveEdu', ctx.token, body);
          toastMsg('저장했습니다.'); ctx.go('#/edu/' + r.id);
        } catch (e) { ctx.fail(e); } finally { btns.forEach(x => { x.disabled = false; }); }
      };
    });
    preview();
  }

  /* ================= 교육 보기 ================= */
  async function view(v, ctx, id) {
    stopTimer();
    v.innerHTML = '<div class="card empty">불러오는 중…</div>';
    let r;
    try { r = await window.api('getEdu', ctx.token, id); } catch (e) { ctx.fail(e); v.innerHTML = ''; return; }
    const canEdit = ctx.isAdmin() || r.authorId === ctx.me.userId;
    const pick = { journal: true, roster: true, pledge: true, driver: true, blank: false };
    let showQr = !!(r.links && r.links.attend);

    function people() { return (r.people || []).slice().sort((a, b) => String((a.docs.edu || {}).at || a.at).localeCompare(String((b.docs.edu || {}).at || b.at))); }
    function sheets() {
      const ps = people();
      const out = [];
      out.push(['journal', EL.journal(r, { appr: pick.blank ? {} : r.appr, attend: attendCount(ps) })]);
      EL.rosterPages(r, ps, { blank: pick.blank }).forEach(h => out.push(['roster', h]));
      const pl = ps.filter(p => p.docs.pledge || p.via === '직원');
      (pl.length ? pl : [null]).forEach(p => out.push(['pledge', EL.pledge(r, p, { blank: pick.blank, date: p ? '' : r.eduDate })]));
      ps.filter(p => p.driver && (p.docs.driver || p.via === '직원')).forEach(p => out.push(['driver', EL.driver(r, p, { blank: pick.blank })]));
      return out;
    }
    function statusCell(p, doc) {
      const s = p.docs[doc];
      if (s) return `<span class="ok-t">✓ ${esc(fmtAt(s.at))}</span>${s.image ? `<img class="ed-sig" src="${esc(s.image)}" alt="">` : ''}`;
      if (doc === 'driver' && !p.driver) return '<span class="muted">해당 없음</span>';
      return p.via === '직원' ? '<span class="muted">종이 서명</span>' : '<span class="warn-t">아직</span>';
    }
    function apprCell(which, label) {
      const a = (r.appr || {})[which];
      if (a) return `<div class="ed-appr"><b>${label}</b> <span class="ok-t">✓ ${esc(a.name)} · ${esc(fmtAt(a.at))} (${a.via === 'QR' ? 'QR' : '직접'})</span><img class="ed-sig" src="${esc(a.image)}" alt=""></div>`;
      const can = !r.locked || which === 'lead';
      return `<div class="ed-appr"><b>${label}</b> <span class="warn-t">서명 대기</span>
        ${can ? `<button class="btn sm" data-appr="${which}">직접 서명</button>` : ''}
        ${which === 'lead' && !r.locked ? `<button class="btn sm ghost" data-apprqr>${r.links && r.links.appr ? 'QR·링크 보기' : 'QR·링크로 받기'}</button>` : ''}</div>`;
    }
    function draw() {
      const ps = people();
      const nEdu = ps.filter(p => p.docs.edu).length, nDrv = ps.filter(p => p.driver).length;
      const L = r.links || {};
      v.innerHTML = `
        <div class="no-print">
          <div class="page-head"><div><h1>안전교육 ${esc(r.eduDate)} ${r.locked ? '<span class="badge" style="--c:#7a8794">결재 완료</span>' : ''}</h1>
            <div class="muted small">${r.project ? `<a href="#/project/${esc(r.project.id)}">${esc(r.project.name)}</a> · ` : ''}${esc(r.place)}${r.timeFrom ? ` · ${esc(r.timeFrom)}~${esc(r.timeTo)}` : ''} · 작성 ${esc(r.authorName)}</div></div>
            <div class="actions">
              <a class="btn ghost" href="#/edu">목록</a>
              <button class="btn" id="edPrint">🖨 인쇄</button>
              ${canEdit && !r.locked ? `<a class="btn ghost" href="#/edu-edit/${esc(r.id)}">수정</a>` : ''}
              ${canEdit && !r.locked ? '<button class="btn bad" id="edDel">삭제</button>' : ''}
            </div></div>
          ${r.locked ? '<div class="lock-note">🔒 <b>결재가 끝난 교육</b> — 내용은 고칠 수 없고 서명을 더 받을 수 없습니다. 참석자 지우기는 관리자만(사유 필수).</div>' : ''}

          <section class="card">
            <div class="sg-head"><h2 style="margin:0">참석자 서명 <span class="muted small">교육 서명 ${nEdu}명 · 등록 ${ps.length}명 · 운전원 ${nDrv}명</span></h2>
              <div class="actions">
                ${!r.locked ? (L.attend ? `<button class="btn ghost sm" id="edQrTog">${showQr ? 'QR 숨기기' : 'QR 보기'}</button><button class="btn bad sm" id="edQrClose">QR·링크 닫기</button>`
                  : '<button class="btn ok" id="edQrOpen">📱 QR·링크 열기 (폰 서명)</button>') : ''}
                <button class="btn ghost sm" id="edReload">새로고침</button>
              </div></div>
            ${L.attend && showQr ? `<div class="sg-qr">${S.qrImg(urlOf('E', r.id, L.attend.code))}
              <div class="sg-qrtxt"><b>참석자가 폰 카메라로 QR을 찍으면</b>
                <ol><li>소속·성명·연락처 입력 (운전원은 장비·차량번호)</li><li>교육 참석 서명</li><li>안전수칙 준수 서약서 서명</li><li>운전원만: 운전원 교육이수 확인서 서명</li></ol>
                <div class="sg-share"><button class="btn sm" data-copy="msg">안내 문구 + 링크 복사</button><button class="btn sm ghost" data-copy="url">링크만 복사</button></div>
                <div class="sg-url">${esc(urlOf('E', r.id, L.attend.code))}</div>
                <div class="muted small">${esc(L.attend.openedBy)} · ${esc(L.attend.openedAt)} 열림 · 교육이 끝나면 [QR·링크 닫기]를 누르세요.</div></div></div>` : ''}
            <div style="overflow-x:auto;margin-top:10px"><table class="ed-tbl">
              <thead><tr><th>소속 · 성명</th><th>운전원</th><th>교육 참석</th><th>서약서</th><th>운전원 확인서</th><th></th></tr></thead><tbody>
              ${ps.length ? ps.map(p => `<tr>
                <td><b>${esc(p.name)}</b>${p.gender ? ` <span class="muted small">(${esc(p.gender)})</span>` : ''}<div class="muted small">${esc(p.org)}${p.phone ? ' · ' + esc(p.phone) : ''}</div></td>
                <td>${p.driver ? `${esc(p.equip.kind)}<div class="muted small">${esc(p.equip.no)}</div>` : '<span class="muted">—</span>'}</td>
                <td>${statusCell(p, 'edu')}</td><td>${statusCell(p, 'pledge')}</td><td>${statusCell(p, 'driver')}</td>
                <td>${canEdit ? `<button class="link" data-delp="${esc(p.pid)}">지우기</button>` : ''}</td></tr>`).join('')
              : '<tr><td colspan="6" class="empty">아직 참석자가 없습니다. QR·링크를 열거나, 종이로 서명받을 사람은 아래에서 이름을 넣으세요.</td></tr>'}
              </tbody></table></div>
            ${!r.locked ? `<details class="ed-add"><summary>종이로 서명받을 참석자 이름 넣기</summary>
              <div class="grid4" style="align-items:end">
                <label class="fld"><span>소속(업체)</span><input id="apOrg" list="apOrgs"></label>
                <label class="fld"><span>성명</span><input id="apName"></label>
                <label class="fld"><span>연락처 (선택)</span><input id="apPhone" inputmode="tel"></label>
                <label class="fld"><span>성별</span><select id="apGen"><option value="">(선택)</option><option>남</option><option>여</option></select></label>
                <label class="check" style="margin-bottom:10px"><input type="checkbox" id="apDrv"><span>건설기계 운전원</span></label>
              </div>
              <div class="grid4" id="apEq" style="display:none">
                <label class="fld"><span>장비명</span><select id="apKind" onchange="this.nextElementSibling.style.display=this.value==='기타'?'':'none'">${EL.EQUIP_KINDS.map(k => `<option>${k}</option>`).join('')}</select>
                  <input id="apKindEtc" placeholder="장비명 직접 입력" style="margin-top:6px;display:none"></label>
                <label class="fld"><span>차량번호</span><input id="apNo"></label>
                <label class="fld"><span>공종명</span><input id="apWork" value="${esc(r.driverWork || '')}"></label>
              </div>
              <datalist id="apOrgs">${String((r.project || {}).vendors || '').split(/[·,]/).map(s => s.trim()).filter(Boolean).map(s => `<option value="${esc(s)}">`).join('')}</datalist>
              <button class="btn sm" id="apAdd">추가</button> <span class="muted small">이름만 인쇄되고 서명칸은 비어 나옵니다.</span></details>` : ''}
          </section>

          <section class="card">
            <h2 style="margin:0 0 6px">결재 <span class="muted small">교육일지 오른쪽 위 결재란</span></h2>
            ${apprCell('staff', '담당')}${apprCell('lead', '팀장')}
            ${!r.locked ? '<p class="hint" style="margin-bottom:0">팀장 서명이 들어가면 교육이 잠기고(고치기·삭제 불가), 참석자 QR도 닫힙니다.</p>' : ''}
          </section>

          <section class="card">
            <div class="pick"><b>인쇄할 서류</b>
              ${[['journal', '교육일지'], ['roster', '참석자 명단'], ['pledge', '서약서'], ['driver', '운전원 확인서']].map(([k, s]) => `<label class="check" style="margin:0"><input type="checkbox" data-pk="${k}" ${pick[k] ? 'checked' : ''}><span>${s}</span></label>`).join('')}
              <label class="check" style="margin:0"><input type="checkbox" data-pk="blank" ${pick.blank ? 'checked' : ''}><span>서명 빼고 (종이 서명용)</span></label></div>
            <p class="hint" style="margin-bottom:0">인쇄 창에서 용지 A4, 배율 100%(또는 '실제 크기'), 여백 '없음', '배경 그래픽' 사용을 확인하세요.</p>
          </section>
          <section class="card"><div class="sg-head"><h2 style="margin:0">📜 변경 기록</h2><button class="btn ghost sm" id="edHist">기록 보기</button></div><div id="edHistBox"></div></section>
        </div>
        <div class="sheets" id="edSheets"></div>`;
      drawSheets();
      bind();
    }
    function drawSheets() {
      const box = v.querySelector('#edSheets');
      box.innerHTML = sheets().map(([k, h]) => `<div class="sheet-wrap" data-k="${k}">${h}</div>`).join('');
      let first = true;
      box.querySelectorAll('.sheet-wrap').forEach(w => {
        const on = !!pick[w.dataset.k];
        w.classList.toggle('skip', !on); w.classList.toggle('first', on && first); if (on) first = false;
      });
      window.PrintKit.fitPdfText(box); window.PrintKit.fitSheets(box);
    }
    async function reload(silent) {
      try { r = await window.api('getEdu', ctx.token, id); if (!document.body.contains(v)) return stopTimer(); const y = window.scrollY; draw(); window.scrollTo(0, y); }
      catch (e) { if (!silent) ctx.fail(e); }
    }
    function bind() {
      const $ = s => v.querySelector(s);
      $('#edPrint').onclick = () => window.print();
      $('#edReload').onclick = () => reload(false);
      v.querySelectorAll('[data-pk]').forEach(c => { c.onchange = () => { pick[c.dataset.pk] = c.checked; drawSheets(); }; });
      const del = $('#edDel');
      if (del) del.onclick = async () => {
        if (!confirm('이 교육 기록을 삭제할까요? 받은 서명도 함께 지워지고 되돌릴 수 없습니다.')) return;
        try { await window.api('deleteEdu', ctx.token, r.id); toastMsg('삭제했습니다.'); ctx.go('#/edu'); } catch (e) { ctx.fail(e); }
      };
      const op = $('#edQrOpen');
      if (op) op.onclick = async () => { try { await window.api('openEduLink', ctx.token, r.id, 'E'); showQr = true; await reload(false); } catch (e) { ctx.fail(e); } };
      const cl = $('#edQrClose');
      if (cl) cl.onclick = async () => { if (!confirm('QR·링크를 닫을까요? 닫으면 더 이상 폰으로 서명할 수 없습니다.')) return; try { await window.api('closeEduLink', ctx.token, r.id, 'E'); await reload(false); } catch (e) { ctx.fail(e); } };
      const tg = $('#edQrTog');
      if (tg) tg.onclick = () => { showQr = !showQr; draw(); };
      v.querySelectorAll('[data-copy]').forEach(b => {
        b.onclick = async () => {
          const url = urlOf('E', r.id, r.links.attend.code);
          const msg = `[안전교육 서명 요청]\n${r.project ? r.project.name + '\n' : ''}${r.eduDate} ${r.place || ''}\n아래 링크를 눌러 교육 참석·서약서(운전원은 확인서까지) 서명해 주세요.\n${url}`;
          if (await S.copyText(b.dataset.copy === 'msg' ? msg : url)) toastMsg('복사했습니다. 메신저에 붙여넣어 보내세요.');
        };
      });
      v.querySelectorAll('[data-delp]').forEach(b => {
        b.onclick = async () => {
          const p = (r.people || []).find(x => x.pid === b.dataset.delp);
          let why = '';
          if (r.locked) { why = prompt(`${p.name} 님의 서명을 지우는 사유를 적어 주세요 (관리자만, 기록에 남음)`) || ''; if (why.trim().length < 2) return; }
          else if (!confirm(`${p.org} ${p.name} 님을 참석자에서 지울까요? 이 사람의 서명도 모두 지워집니다.`)) return;
          try { await window.api('deleteEduPerson', ctx.token, r.id, p.pid, why); await reload(false); } catch (e) { ctx.fail(e); }
        };
      });
      const drv = $('#apDrv');
      if (drv) drv.onchange = () => { $('#apEq').style.display = drv.checked ? '' : 'none'; };
      const add = $('#apAdd');
      if (add) add.onclick = async () => {
        const person = { org: $('#apOrg').value.trim(), name: $('#apName').value.trim(), phone: $('#apPhone').value, gender: $('#apGen').value, driver: drv.checked,
          equip: { kind: $('#apKind').value === '기타' ? $('#apKindEtc').value.trim() : $('#apKind').value, no: $('#apNo').value.trim(), work: $('#apWork').value } };
        const need = [];
        if (!person.org) need.push([$('#apOrg'), '소속(업체)을 입력하세요.']);
        if (!person.name) need.push([$('#apName'), '성명을 입력하세요.']);
        if (person.driver && !person.equip.kind) need.push([$('#apKindEtc'), '장비명을 적으세요.']);
        if (person.driver && !person.equip.no) need.push([$('#apNo'), '차량번호를 입력하세요.']);
        if (K.markNeed(v, need)) return;
        add.disabled = true;
        try { await window.api('addEduPerson', ctx.token, r.id, person); await reload(false); } catch (e) { ctx.fail(e); add.disabled = false; }
      };
      v.querySelectorAll('[data-appr]').forEach(b => {
        b.onclick = () => {
          const which = b.dataset.appr;
          const m = S.modal(which === 'lead' ? '결재 서명 (팀장)' : '결재 서명 (담당)', '<div id="apFlow"></div>');
          S.signFlow(m.root.querySelector('#apFlow'), {
            name: which === 'staff' ? ctx.me.name : '', cancel: m.close,
            what: `<b>안전교육 ${esc(r.eduDate)}</b> 교육일지 결재란 「${which === 'lead' ? '팀장' : '담당'}」에 들어갑니다.${which === 'lead' ? '<br><b>서명하면 교육이 잠깁니다.</b>' : ''}`,
            submit: async (name, png) => { await window.api('saveEduAppr', ctx.token, r.id, which, name, png); m.close(); toastMsg('결재 서명을 저장했습니다.'); await reload(false); }
          });
        };
      });
      const aq = $('[data-apprqr]');
      if (aq) aq.onclick = async () => {
        try {
          let link = r.links && r.links.appr;
          if (!link) link = await window.api('openEduLink', ctx.token, r.id, 'A');
          const url = urlOf('A', r.id, link.code);
          const m = S.modal('팀장 결재 서명 받기', `<div style="text-align:center">${S.qrImg(url)}</div>
            <p class="small">팀장님이 QR을 찍거나 링크를 받아 폰에서 교육일지를 확인하고 서명합니다.</p>
            <div class="sg-share"><button class="btn sm" data-c="msg">안내 문구 + 링크 복사</button><button class="btn sm ghost" data-c="url">링크만 복사</button><button class="btn sm bad" data-c="close">결재 QR 닫기</button></div>
            <div class="sg-url">${esc(url)}</div>`);
          m.root.querySelectorAll('[data-c]').forEach(b => {
            b.onclick = async () => {
              if (b.dataset.c === 'close') { await window.api('closeEduLink', ctx.token, r.id, 'A'); m.close(); return reload(false); }
              const msg = `[안전교육 결재 요청]\n${r.project ? r.project.name + ' · ' : ''}${r.eduDate} 안전보건 교육일지\n아래 링크에서 내용을 확인하고 결재 서명해 주세요.\n${url}`;
              if (await S.copyText(b.dataset.c === 'msg' ? msg : url)) toastMsg('복사했습니다.');
            };
          });
          if (!(r.links && r.links.appr)) reload(true);
        } catch (e) { ctx.fail(e); }
      };
      $('#edHist').onclick = async e => {
        const box = $('#edHistBox'), b = e.currentTarget;
        if (box.innerHTML) { box.innerHTML = ''; b.textContent = '기록 보기'; return; }
        try { const res = await window.api('listLogs', ctx.token, { permitId: r.id }); box.innerHTML = ctx.logTable(res.rows, true); b.textContent = '기록 닫기'; }
        catch (err) { ctx.fail(err); }
      };
    }
    draw();
    // QR이 열려 있으면 15초마다 서명 현황 새로 고침 (화면이 보일 때만)
    TIMER = setInterval(() => {
      if (!document.body.contains(v) || !/^#\/edu\//.test(location.hash)) return stopTimer();
      if (document.visibilityState === 'visible' && r.links && (r.links.attend || r.links.appr) && !document.querySelector('.sg-ov')) reload(true);
    }, 15000);
  }

  /* ================= QR·링크: 참석자 (로그인 없음) ================= */
  function newPid() {
    const a = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }
  const DRIVER_TEXT = [
    ['1. 현장 출입전 공통 준비사항', ['안전모는 항상 건설기계내에 비치하고 현장에서 하차시 반드시 착용한다', '장비검사증, 보험증, 운전사 면허증 사본을 협력사 또는 당사에 제출한 후 작업한다.', '건설기계의 기능 및 안전장치를 점검한 후 작업한다', '모든 작업시는 사전 작업계획 수립 및 작업지휘자가 지정된 상태에서 시행한다']],
    ['2. 작업시작전 점검 해야할 건설기계의 기능 및 안전장치', ['CRANE의 후크해지장치, 과부하 방지장치의 작동, 권과방지장치, OUTRIGGER의 이상유무, 받침목의 상태, 브레이크의 성능, WIRE ROFE의 상태', '굴삭기의 후진경보음, 전조등, 방향지시등, 브레이크의 성능', '지게차는 제동장치 및 조정장치, 전조등 및 후조등, 방향지시기 등 관련장치의 점검을 철저히 한다']],
    ['3. 작업 중 준수사항 — CRANE', ['정격하중을 초과하는 하물 인양금지 및 지브의 경사각내 사용', '지반의 상태 및 침목의 상태를 수시로 점검', '하물을 달아 올린상태나 시동을 건 채로 운전석 이탈금지', '주위의 다른 작업자가 접근하지 않도록 조치']],
    ['3. 작업 중 준수사항 — 지게차 · 덤프', ['운전자 외 탑승금지', '화물의 적재, 하역 등 주 용도 외 사용금지', '허용하중 등 기타의 능력 초과 사용금지 및 운행시 과속금지', '시야를 가리지 않도록 화물을 적재']],
    ['3. 작업 중 준수사항 — PUMP CAR', ['레미콘 트럭의 접근시 주의', '콘크리트 압송관의 연결부 상태 등을 점검하고, 신호자의 지시에 따라 운전', 'OUTRIGGER 고임목의 상태는 수시 점검']],
    ['3. 작업 중 준수사항 — 굴삭기', ['굴삭기로 자재 인양 금지', '회전시 주위를 살펴 작업자 및 기타 물체 유무 확인', '지반이 침하하거나 급경사 지역에서 작업시 유도원 배치', '후진시 경고음을 반드시 울린다']]
  ];
  function visitor(app, id, code) {
    stopTimer();
    app.innerHTML = '<header class="top"><h1>안산도시개발 안전교육 서명</h1></header><main class="sgv" id="esv"><div class="card empty">불러오는 중…</div></main>';
    const v = app.querySelector('#esv');
    const key = 'edu_pid_' + id;
    let pid = ls.get(key);
    if (!pid) { pid = newPid(); ls.set(key, pid); }
    let person = {};
    try { person = JSON.parse(ls.get('edu_me_' + id) || ls.get('edu_me') || '{}') || {}; } catch (e) { person = {}; }
    person.agree = false;
    let info = null, step = 'info';
    const closed = msg => { v.innerHTML = `<div class="card sg-closed"><div class="sg-big">🔒</div><h2>서명 받기가 닫혀 있습니다</h2><p class="muted">${esc(msg)}</p></div>`; };
    const steps = () => (person.driver ? [['info', '정보'], ['edu', '교육'], ['pledge', '서약서'], ['driver', '확인서'], ['done', '완료']] : [['info', '정보'], ['edu', '교육'], ['pledge', '서약서'], ['done', '완료']]);
    const bar = () => { const s = steps(), i = s.findIndex(x => x[0] === step); return `<div class="es-bar">${s.map((x, k) => `<div class="${k <= i ? 'on' : ''}"><i></i><span>${x[1]}</span></div>`).join('')}</div>`; };
    const nextOf = () => (!info.done.edu ? 'edu' : !info.done.pledge ? 'pledge' : person.driver && !info.done.driver ? 'driver' : 'done');
    async function load() {
      try { info = await window.api('eduInfo', id, code, pid); } catch (e) { return closed(S.errMsg(e)); }
      step = info.done.edu && person.name ? nextOf() : 'info';
      draw();
    }
    function head() {
      return `<div class="card sg-sum"><div class="muted small">${esc(info.project || '')}</div>
        <h2 style="margin:4px 0">안전보건 교육 · ${esc(info.eduDate)}</h2>
        <div class="muted small">${esc(info.place)}${info.timeFrom ? ` · ${esc(info.timeFrom)}~${esc(info.timeTo)}` : ''}</div></div>`;
    }
    function draw() {
      window.scrollTo(0, 0);
      if (step === 'info') return drawInfo();
      if (step === 'done') return drawDone();
      drawSign(step);
    }
    function drawInfo() {
      const vendors = String(info.vendors || '').split(/[·,]/).map(s => s.trim()).filter(Boolean);
      const eq = person.equip || {};
      v.innerHTML = `${head()}${bar()}
        <div class="card">
          <h2>① 기본 정보</h2>
          <label class="fld"><span>소속 (업체)</span><input id="esOrg" list="esOrgs" value="${esc(person.org || '')}" autocomplete="organization"></label>
          <datalist id="esOrgs">${vendors.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
          <label class="fld"><span>성명</span><input id="esName" value="${esc(person.name || '')}" maxlength="20" autocomplete="name"></label>
          <label class="fld"><span>연락처</span><input id="esPhone" type="tel" value="${esc(person.phone || '')}" autocomplete="tel" placeholder="010-0000-0000"></label>
          <div class="fld" id="esGenBox"><span>성별</span><div class="es-gender">${['남', '여'].map(g => `<label><input type="radio" name="esGen" value="${g}" ${person.gender === g ? 'checked' : ''}> ${g}</label>`).join('')}</div></div>
          <label class="es-chk"><input type="checkbox" id="esDrv" ${person.driver ? 'checked' : ''}><span><b>건설기계 운전원입니다</b><br><small class="muted">덤프트럭·굴삭기·지게차·크레인 등 장비를 운전하는 분</small></span></label>
          <div id="esEq" style="${person.driver ? '' : 'display:none'}">
            ${(info.equips || []).length ? `<label class="fld"><span>등록된 장비에서 고르기 <small class="muted">착공 전에 받은 장비 서류</small></span><select id="esPick"><option value="">(목록에 없음 — 아래에 직접 입력)</option>
              ${info.equips.map((q, i) => `<option value="${i}" ${q.no === eq.no ? 'selected' : ''}>${esc(q.kind)} · ${esc(q.no)}${q.driver ? ' (운전원 ' + esc(q.driver) + ')' : ''}</option>`).join('')}</select></label>
              <div id="esWarn" class="muted small"></div>` : ''}
            <div class="grid2">
              <label class="fld"><span>장비명</span><select id="esKind">${EL.EQUIP_KINDS.map(k => `<option ${k === eq.kind || (k === '기타' && eq.kind && EL.EQUIP_KINDS.indexOf(eq.kind) < 0) ? 'selected' : ''}>${k}</option>`).join('')}</select>
                <input id="esKindEtc" value="${eq.kind && EL.EQUIP_KINDS.indexOf(eq.kind) < 0 ? esc(eq.kind) : ''}" placeholder="장비명 직접 입력 (예: 펌프카)" style="margin-top:6px;${eq.kind && EL.EQUIP_KINDS.indexOf(eq.kind) < 0 ? '' : 'display:none'}"></label>
              <label class="fld"><span>차량번호</span><input id="esNo" value="${esc(eq.no || '')}" placeholder="예) 12가3456"></label>
            </div>
            <label class="fld"><span>공종명</span><input id="esWork" value="${esc(eq.work || info.driverWork || '')}" placeholder="예) 토목공사"></label>
          </div>
          <label class="es-chk"><input type="checkbox" id="esAgree"><span><b>개인정보 수집·이용에 동의합니다</b><br>
            <small class="muted">수집 항목: 소속·성명·연락처·서명(운전원은 장비·차량번호) · 목적: 안전교육 참석 및 안전수칙 준수 서약 기록 · 보관: 3년 후 파기 · 동의하지 않으면 종이로 서명해 주세요.</small></span></label>
          <button class="btn big full" id="esNext">다음</button>
        </div>`;
      const $ = s => v.querySelector(s);
      $('#esDrv').onchange = e => { $('#esEq').style.display = e.target.checked ? '' : 'none'; };
      const kindSync = () => { $('#esKindEtc').style.display = $('#esKind').value === '기타' ? '' : 'none'; };
      $('#esKind').onchange = kindSync;
      const pk = $('#esPick');
      const warn = () => {
        const q = pk && pk.value !== '' ? info.equips[+pk.value] : null, w = $('#esWarn');
        if (w) w.innerHTML = q && q.driver && q.driver !== $('#esName').value.trim() ? `<b style="color:var(--warn)">⚠ 장비 서류의 운전원(${esc(q.driver)})과 이름이 다릅니다. 담당자에게 알려 주세요.</b>` : '';
      };
      if (pk) pk.onchange = () => {
        const q = pk.value !== '' ? info.equips[+pk.value] : null;
        if (q) {
          const ks = $('#esKind'), inList = EL.EQUIP_KINDS.indexOf(q.kind) >= 0;
          ks.value = inList ? q.kind : '기타'; $('#esKindEtc').value = inList ? '' : q.kind; kindSync();
          $('#esNo').value = q.no; if (q.work) $('#esWork').value = q.work;
          if (q.vendor && !$('#esOrg').value.trim()) $('#esOrg').value = q.vendor;
        }
        warn();
      };
      $('#esName').addEventListener('input', warn); warn();
      $('#esNext').onclick = () => {
        const g = v.querySelector('input[name="esGen"]:checked');
        const p = { org: $('#esOrg').value.trim(), name: $('#esName').value.trim(), phone: $('#esPhone').value.trim(), gender: g ? g.value : '', driver: $('#esDrv').checked, agree: $('#esAgree').checked };
        if (p.driver) p.equip = { kind: $('#esKind').value === '기타' ? $('#esKindEtc').value.trim() : $('#esKind').value, no: $('#esNo').value.trim(), work: $('#esWork').value.trim() };
        const need = [];
        if (!p.org) need.push([$('#esOrg'), '소속(업체)을 입력하세요.']);
        if (!p.name) need.push([$('#esName'), '성명을 입력하세요.']);
        if (!p.gender) need.push([$('#esGenBox'), '성별을 고르세요.']);
        if (p.driver && !p.equip.kind) need.push([$('#esKindEtc'), '장비명을 적으세요.']);
        if (p.driver && !p.equip.no) need.push([$('#esNo'), '차량번호를 입력하세요.']);
        if (!p.agree) need.push([$('#esAgree'), '개인정보 수집·이용에 동의해 주세요.']);
        if (K.markNeed(v, need)) return;
        person = p;
        const keep = Object.assign({}, p); delete keep.agree;
        ls.set('edu_me_' + id, JSON.stringify(keep)); ls.set('edu_me', JSON.stringify({ org: p.org, name: p.name, phone: p.phone }));
        step = nextOf(); draw();
      };
    }
    function docHtml(doc) {
      if (doc === 'edu') {
        const lines = EL.contentLines(info);
        return `<h2>② 안전보건 교육 — 참석 서명</h2>
          <div class="es-doc"><b>교육내용</b><div>${lines.map(s => `<div class="${/^○/.test(s) ? 'sub' : ''}">${esc(s)}</div>`).join('')}</div></div>
          <p class="es-say">위 안전보건 교육에 참석했음을 확인합니다.</p>`;
      }
      if (doc === 'pledge') {
        const P = EL.PLEDGE;
        return `<h2>③ 안전수칙 준수 서약서</h2>
          <div class="es-doc"><p>${esc(P.intro.join(' '))}</p>${P.items.map(s => `<div>${esc(s)}</div>`).join('')}
            <b style="display:block;margin-top:10px">▢ 필수 안전수칙</b>
            <ol class="es-rules">${P.rules.slice().sort((a, b) => +a[0] - +b[0]).map(x => `<li>${esc(x[1].replace('\n', ' '))}</li>`).join('')}</ol></div>
          <p class="es-say">위 내용을 준수할 것을 서약합니다.</p>`;
      }
      const eq = person.equip || {};
      return `<h2>④ 건설기계 운전원 안전교육 이수 확인서</h2>
        <div class="sg-what">${esc(person.org)} · <b>${esc(eq.kind)}</b> · 차량번호 ${esc(eq.no)} · 운전원 ${esc(person.name)}</div>
        <div class="es-doc">${DRIVER_TEXT.map(([h, items]) => `<b>${esc(h)}</b><ul>${items.map(s => `<li>${esc(s)}</li>`).join('')}</ul>`).join('')}</div>
        <p class="es-say">상기 사항을 교육 받았으며 준수할 것을 각서 합니다.</p>`;
    }
    function drawSign(doc) {
      const last = doc === 'driver' || (doc === 'pledge' && !person.driver);
      v.innerHTML = `${head()}${bar()}
        <div class="card">${docHtml(doc)}
          <div class="sg-who"><b>${esc(person.name)}</b> 님, 아래 칸에 손가락으로 서명해 주세요.</div>
          <canvas class="sigpad"></canvas>
          <div class="sg-btns"><button type="button" class="btn ghost" id="esClr">지우기</button><button type="button" class="btn big ok" id="esGo">${last ? '서명하고 제출' : '서명하고 다음 ›'}</button></div>
          ${doc === 'edu' ? '<p class="muted small" style="margin-top:10px"><button class="link" id="esBack">‹ 정보 고치기</button></p>' : ''}
        </div>`;
      const pad = S.makePad(v.querySelector('canvas.sigpad'));
      v.querySelector('#esClr').onclick = () => pad.clear();
      const bk = v.querySelector('#esBack'); if (bk) bk.onclick = () => { step = 'info'; draw(); };
      const go = v.querySelector('#esGo');
      go.onclick = async () => {
        if (pad.isEmpty()) return toastMsg('서명해 주세요.');
        go.disabled = true; go.textContent = '저장 중…';
        try {
          await window.api('eduSubmit', id, code, pid, doc, Object.assign({}, person, { agree: true }), pad.toPNG());
          info.done[doc] = 'now'; step = nextOf(); draw();
        } catch (e) {
          const m = S.errMsg(e);
          if (/닫혀/.test(m)) return closed(m);
          toastMsg(m); go.disabled = false; go.textContent = last ? '서명하고 제출' : '서명하고 다음 ›';
        }
      };
    }
    function drawDone() {
      v.innerHTML = `${head()}${bar()}<div class="card sg-closed"><div class="sg-big">✅</div><h2>서명이 모두 접수되었습니다</h2>
        <ul class="sg-donelist" style="text-align:left;display:inline-block"><li>교육 참석 — 서명 완료</li><li>안전수칙 준수 서약서 — 서명 완료</li>${person.driver ? '<li>운전원 교육이수 확인서 — 서명 완료</li>' : ''}</ul>
        <p class="muted">이 창을 닫아도 됩니다.</p>
        <p class="muted small">같은 폰으로 다른 사람이 서명하려면 <button class="link" id="esOther">다른 사람으로 새로 서명</button></p></div>`;
      v.querySelector('#esOther').onclick = () => {
        if (!confirm('다른 사람이 이 폰으로 서명하나요? (지금 서명은 그대로 남습니다)')) return;
        pid = newPid(); ls.set(key, pid); person = { agree: false }; ls.set('edu_me_' + id, '{}');
        info.done = {}; step = 'info'; draw();
      };
    }
    load();
  }

  /* ================= QR·링크: 팀장 결재 (로그인 없음) ================= */
  function apprVisitor(app, id, code) {
    stopTimer();
    app.innerHTML = '<header class="top"><h1>안전교육 결재</h1></header><main class="sgv" id="asv"><div class="card empty">불러오는 중…</div></main>';
    const v = app.querySelector('#asv');
    const closed = msg => { v.innerHTML = `<div class="card sg-closed"><div class="sg-big">🔒</div><h2>결재 서명 받기가 닫혀 있습니다</h2><p class="muted">${esc(msg)}</p></div>`; };
    window.api('apprInfo', id, code).then(info => {
      if (info.appr.indexOf('lead') >= 0) return closed('이미 팀장 결재 서명이 되어 있습니다.');
      v.innerHTML = `<div class="card sg-sum"><div class="muted small">${esc(info.project || '')}</div>
          <h2 style="margin:4px 0">안전보건 교육일지 · ${esc(info.eduDate)}</h2>
          <dl class="dl"><dt>장소</dt><dd>${esc(info.place)}</dd><dt>시간</dt><dd>${esc(info.timeFrom)}${info.timeTo ? ' ~ ' + esc(info.timeTo) : ''}</dd>
            <dt>참석 서명</dt><dd>${info.signed}명 (등록 ${info.people}명)</dd><dt>담당 결재</dt><dd>${info.appr.indexOf('staff') >= 0 ? '서명 완료' : '아직'}</dd></dl></div>
        <div class="card"><b>교육일지 (인쇄물 그대로)</b><div class="sheets" id="asPv" style="margin-top:8px"></div></div>
        <div class="card"><h2>팀장 결재 서명</h2><p class="hint">서명하면 교육 기록이 잠기고 참석자 서명 받기도 닫힙니다.</p><div id="asFlow"></div></div>`;
      const pv = v.querySelector('#asPv');
      pv.innerHTML = `<div class="sheet-wrap">${EL.journal(info.rec, { attendCount: info.signed || '' })}</div>`;
      window.PrintKit.fitPdfText(pv); window.PrintKit.fitSheets(pv);
      S.signFlow(v.querySelector('#asFlow'), {
        what: '교육일지 결재란 「팀장」에 들어갑니다.',
        submit: async (name, png) => {
          try { await window.api('apprSubmit', id, code, name, png); }
          catch (e) { if (/닫혀|이미/.test(S.errMsg(e))) return closed(S.errMsg(e)); throw e; }
          v.innerHTML = `<div class="card sg-closed"><div class="sg-big">✅</div><h2>결재 서명이 저장되었습니다</h2><p><b>${esc(name)}</b></p><p class="muted">이 창을 닫아도 됩니다.</p></div>`;
        }
      });
    }).catch(e => closed(S.errMsg(e)));
  }

  window.EduKit = { list, form, view, visitor, apprVisitor, stopTimer };
})();
