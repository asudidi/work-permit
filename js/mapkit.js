/*
 * 작업장소 도면 편집기 (2026-12-05) — 차량계 작업계획서 「작업장소 및 운행경로」 칸
 *  - 바탕: 관리자가 올린 회사 배치도 (서버 Files 시트에 보관, 로그인한 사람만 받음 · GitHub에는 올리지 않음)
 *  - 저장: { crop: 보이는 구역, items: 기호들 } — 좌표는 배치도 전체 기준 0~1 (확대·이동해도 기호 위치가 그대로)
 *  - 보이는 구역의 가로:세로 = 인쇄 칸(1470:620)과 같게 고정 → 화면에 보이는 그대로 인쇄됨
 *  - 기호(양식 범례와 같은 색): 장비 ▣ 빨강 · 작업지휘자 ★ 파랑 · 유도자 ▲ 초록 · 작업원 ● 검정 · 동선 → · 통제구역 · 글자
 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BOX_W = 1470, BOX_H = 620, RATIO = BOX_W / BOX_H;
  const COLOR = { equip: '#e01818', lead: '#1f4fd8', guide: '#1f9a3a', worker: '#111', arrow: '#e01818', zone: '#e01818', text: '#111' };
  const TOOLS = [['select', '↖', '고르기·옮기기'], ['pan', '✋', '화면 이동'], ['equip', '▣', '장비'], ['lead', '★', '작업지휘자'], ['guide', '▲', '유도자'],
    ['worker', '●', '작업원'], ['arrow', '→', '동선'], ['zone', '▭', '통제구역'], ['text', 'T', '글자']];
  // 열원배치도의 '추후 증축 부지' 글자 자리 (배치도 기준 0~1) → '연료전지'로 덮음 (임대 부지, 2026-12-05 사용자 확인)
  const FUEL_CELL = { x: 0.218, y: 0.436, w: 0.134, h: 0.046, text: '연료전지' };

  /* ---------- 배치도 불러오기 (한 번 받으면 이 화면에서 계속 씀) ---------- */
  let BASE, LOADING = null;
  function loadBase(token, fresh) {
    if (BASE !== undefined && !fresh) return Promise.resolve(BASE);
    if (LOADING) return LOADING;
    LOADING = window.api('getBaseMap', token).then(m => {
      BASE = m ? { w: m.w, h: m.h, ver: m.ver, name: m.name, overlays: m.overlays || [], url: 'data:' + m.mime + ';base64,' + m.b64 } : null;
      return BASE;
    }).finally(() => { LOADING = null; });
    return LOADING;
  }
  // 가장 많이 줄였을 때 = 배치도 전체가 칸 안에 들어오는 크기 (2026-12-06: 입구~히트펌프동이 한 화면에)
  const maxW = base => Math.max(1, base.h * RATIO / base.w);
  const fixCrop = (c, base) => { c.h = c.w * base.w / (base.h * RATIO); return c; };
  // 배치도보다 넓게 보이면 가운데 정렬(여백이 양쪽 같게), 아니면 배치도 밖으로 나가지 않게
  function clampCrop(c, base) {
    fixCrop(c, base);
    c.x = c.w >= 1 ? (1 - c.w) / 2 : Math.max(0, Math.min(1 - c.w, c.x));
    c.y = c.h >= 1 ? (1 - c.h) / 2 : Math.max(0, Math.min(1 - c.h, c.y));
    return c;
  }
  function defaultMap(base) { return { crop: clampCrop({ x: 0, y: 0, w: maxW(base) }, base), items: [] }; }

  /* ---------- 그리기 (화면·인쇄 공용) — 부모 칸을 가득 채우는 HTML ---------- */
  function render(map, base, opt = {}) {
    if (!base) return '';
    const W = base.w, H = base.h, c = map.crop;
    const vx = c.x * W, vy = c.y * H, vw = c.w * W, vh = c.h * H;
    const s = vw * 0.02, sw = vw * 0.0028;   // 기호 크기·선 굵기 — 보이는 폭 기준이라 확대해도 화면·인쇄에서 같은 크기
    const P = (x, y) => [x * W, y * H];
    const sym = (k, x, y, sel) => {
      const [X, Y] = P(x, y), col = COLOR[k];
      let g = '';
      if (k === 'equip') g = `<rect x="${X - s / 2}" y="${Y - s / 2}" width="${s}" height="${s}" fill="#fff" stroke="${col}" stroke-width="${sw * 1.4}"/><rect x="${X - s * 0.28}" y="${Y - s * 0.28}" width="${s * 0.56}" height="${s * 0.56}" fill="${col}"/>`;
      else if (k === 'lead') { const pts = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.28 : s * 0.66, a = -Math.PI / 2 + i * Math.PI / 5; pts.push((X + r * Math.cos(a)).toFixed(1) + ',' + (Y + r * Math.sin(a)).toFixed(1)); } g = `<polygon points="${pts.join(' ')}" fill="${col}" stroke="#fff" stroke-width="${sw * 0.6}"/>`; }
      else if (k === 'guide') g = `<polygon points="${X},${Y - s * 0.6} ${X + s * 0.6},${Y + s * 0.45} ${X - s * 0.6},${Y + s * 0.45}" fill="${col}" stroke="#fff" stroke-width="${sw * 0.6}"/>`;
      else if (k === 'worker') g = `<circle cx="${X}" cy="${Y}" r="${s * 0.42}" fill="${col}" stroke="#fff" stroke-width="${sw * 0.6}"/>`;
      if (sel) g += `<circle cx="${X}" cy="${Y}" r="${s * 0.95}" fill="none" stroke="#1f5fae" stroke-width="${sw}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`;
      return g;
    };
    const out = [];
    (base.overlays || []).forEach(o => {
      const [X, Y] = P(o.x, o.y), ow = o.w * W, oh = o.h * H;
      out.push(`<rect x="${X}" y="${Y}" width="${ow}" height="${oh}" fill="#fff" stroke="#444" stroke-width="${Math.max(1, W * 0.0006)}"/>`);
      if (o.text) out.push(`<text x="${X + ow / 2}" y="${Y + oh / 2}" font-size="${oh * 0.62}" text-anchor="middle" dominant-baseline="central" fill="#222" font-weight="700">${esc(o.text)}</text>`);
    });
    (map.items || []).forEach((it, i) => {
      const sel = opt.sel === i;
      if (it.k === 'zone') {
        const [X, Y] = P(it.x, it.y);
        out.push(`<rect x="${X}" y="${Y}" width="${it.w * W}" height="${it.h * H}" fill="rgba(224,24,24,.08)" stroke="${COLOR.zone}" stroke-width="${sw * 1.2}" stroke-dasharray="${sw * 5} ${sw * 3}"/>`);
        if (sel) [[it.x, it.y], [it.x + it.w, it.y], [it.x, it.y + it.h], [it.x + it.w, it.y + it.h]].forEach(([a, b]) => { const [hx, hy] = P(a, b); out.push(`<rect x="${hx - s * 0.25}" y="${hy - s * 0.25}" width="${s * 0.5}" height="${s * 0.5}" fill="#fff" stroke="#1f5fae" stroke-width="${sw}"/>`); });
      } else if (it.k === 'arrow') {
        if ((it.pts || []).length > 1) out.push(`<polyline points="${it.pts.map(q => P(q[0], q[1]).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${sel ? '#1f5fae' : COLOR.arrow}" stroke-width="${sw * 1.8}" stroke-linejoin="round" marker-end="url(#mk-ah)"/>`);
      } else if (it.k === 'text') {
        const [X, Y] = P(it.x, it.y);
        out.push(`<text x="${X}" y="${Y}" font-size="${s * 0.85}" text-anchor="middle" dominant-baseline="central" fill="${COLOR.text}" stroke="#fff" stroke-width="${sw * 2.2}" paint-order="stroke" font-weight="700">${esc(it.t)}</text>`);
        if (sel) out.push(`<rect x="${X - s * 2}" y="${Y - s * 0.7}" width="${s * 4}" height="${s * 1.4}" fill="none" stroke="#1f5fae" stroke-width="${sw}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`);
      } else out.push(sym(it.k, it.x, it.y, sel));
    });
    if (opt.draft && opt.draft.length > 1) out.push(`<polyline points="${opt.draft.map(q => P(q[0], q[1]).map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${COLOR.arrow}" stroke-width="${sw * 1.6}" stroke-dasharray="${sw * 4} ${sw * 3}"/>`);
    if (opt.draft) opt.draft.forEach(q => { const [X, Y] = P(q[0], q[1]); out.push(`<circle cx="${X}" cy="${Y}" r="${s * 0.18}" fill="#1f5fae"/>`); });
    if (opt.rect) { const r = opt.rect, [X, Y] = P(r.x, r.y); out.push(`<rect x="${X}" y="${Y}" width="${r.w * W}" height="${r.h * H}" fill="rgba(224,24,24,.08)" stroke="${COLOR.zone}" stroke-width="${sw}" stroke-dasharray="${sw * 4} ${sw * 3}"/>`); }
    return `<div class="mk-view" style="position:absolute;inset:0;overflow:hidden;background:#fff">
      <img src="${base.url}" alt="" draggable="false" style="position:absolute;left:${(-c.x / c.w * 100).toFixed(4)}%;top:${(-c.y / c.h * 100).toFixed(4)}%;width:${(100 / c.w).toFixed(4)}%;height:${(100 / c.h).toFixed(4)}%;max-width:none;user-select:none;pointer-events:none">
      <svg viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;overflow:hidden;font-family:'Malgun Gothic',sans-serif">
        <defs><marker id="mk-ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${COLOR.arrow}"/></marker></defs>
        ${out.join('')}</svg></div>`;
  }
  // 인쇄 칸(1470×620)에 넣을 HTML
  const printHtml = (map, base) => (map && base ? render(map, base) : '');

  /* ---------- 편집기 ---------- */
  function editor(host, map, base, onChange) {
    clampCrop(map.crop, base);
    let tool = 'select', sel = -1, ortho = true, draft = null, drag = null, rectDraft = null;
    const hist = [];
    host.innerHTML = `
      <div class="mk-tools">${TOOLS.map(([k, ic, lb]) => `<button type="button" class="mk-tool" data-tool="${k}"><b style="color:${COLOR[k] || '#333'}">${ic}</b> ${lb}</button>`).join('')}</div>
      <div class="mk-tools">
        <button type="button" class="mk-tool" data-z="1.25">＋ 확대</button><button type="button" class="mk-tool" data-z="0.8">－ 축소</button>
        <button type="button" class="mk-tool" data-act="fit">전체 보기</button>
        <button type="button" class="mk-tool" data-act="full">⛶ 크게 그리기</button>
        <button type="button" class="mk-tool" data-act="ortho">직각 맞춤 켬</button>
        <button type="button" class="mk-tool" data-act="finish" hidden>동선 끝내기</button>
        <button type="button" class="mk-tool" data-act="del">고른 것 지우기</button>
        <button type="button" class="mk-tool" data-act="undo">되돌리기</button>
        <button type="button" class="mk-tool" data-act="clear">기호 모두 지우기</button></div>
      <div class="mk-help muted small"></div>
      <div class="mk-box"></div>
      <div class="muted small" style="margin-top:4px">보이는 그대로 작업계획서 3쪽 「작업장소 및 운행경로」 칸에 인쇄됩니다. 마우스 휠로 확대·축소, 「화면 이동」으로 끌어서 구역을 맞추세요. 「전체 보기」는 배치도 전체(양옆 여백은 같게)입니다.</div>`;
    const box = host.querySelector('.mk-box'), help = host.querySelector('.mk-help');
    const HELP = { select: '기호·동선·통제구역을 눌러 고르고 끌어서 옮깁니다. 통제구역은 모서리 □를 끌어 크기를 바꿉니다.', pan: '도면을 끌어서 보이는 구역을 옮깁니다.',
      arrow: '꺾이는 점마다 누르고, 마지막 점에서 두 번 누르거나 [동선 끝내기]. 직각 맞춤이 켜져 있으면 가로·세로 직선만.', zone: '끌어서 네모를 그립니다.', text: '글자를 넣을 곳을 누르세요.' };
    const save = () => { hist.push(JSON.stringify(map)); if (hist.length > 60) hist.shift(); };
    const changed = () => { draw(); onChange(map); };
    function draw() {
      box.innerHTML = render(map, base, { sel: tool === 'select' ? sel : -1, draft, rect: rectDraft });
      host.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
      host.querySelector('[data-act="ortho"]').textContent = '직각 맞춤 ' + (ortho ? '켬' : '끔');
      host.querySelector('[data-act="ortho"]').classList.toggle('on', ortho);
      host.querySelector('[data-act="finish"]').hidden = !draft;
      help.textContent = HELP[tool] || '도면을 누르면 기호가 놓입니다.';
      box.style.cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair';
    }
    const pt = e => {
      const r = box.getBoundingClientRect(), c = map.crop;
      return { x: c.x + (e.clientX - r.left) / r.width * c.w, y: c.y + (e.clientY - r.top) / r.height * c.h, ppx: r.width / c.w, ppy: r.height / c.h, r };
    };
    const near = (p, x, y, px = 14) => Math.hypot((x - p.x) * p.ppx, (y - p.y) * p.ppy) < px;
    function hit(p) {
      const it = map.items[sel];
      if (it && it.k === 'zone') {
        const cs = [[it.x, it.y, 'tl'], [it.x + it.w, it.y, 'tr'], [it.x, it.y + it.h, 'bl'], [it.x + it.w, it.y + it.h, 'br']];
        for (const c of cs) if (near(p, c[0], c[1])) return { i: sel, mode: c[2] };
      }
      for (let i = map.items.length - 1; i >= 0; i--) { const q = map.items[i]; if (q.x != null && q.k !== 'zone' && near(p, q.x, q.y, q.k === 'text' ? 30 : 16)) return { i, mode: 'move' }; }
      for (let i = map.items.length - 1; i >= 0; i--) {
        const q = map.items[i];
        if (q.k === 'arrow' && segHit(p, q.pts)) return { i, mode: 'move' };
        if (q.k === 'zone' && p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h) return { i, mode: 'move' };
      }
      return null;
    }
    function segHit(p, pts) {
      for (let k = 1; k < pts.length; k++) {
        const ax = pts[k - 1][0] * p.ppx, ay = pts[k - 1][1] * p.ppy, bx = pts[k][0] * p.ppx, by = pts[k][1] * p.ppy, x = p.x * p.ppx, y = p.y * p.ppy;
        const L = (bx - ax) ** 2 + (by - ay) ** 2, t = L ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L)) : 0;
        if (Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))) < 10) return true;
      }
      return false;
    }
    const snap = (prev, p) => {
      if (!ortho || !prev) return [p.x, p.y];
      return Math.abs(p.x - prev[0]) * p.ppx >= Math.abs(p.y - prev[1]) * p.ppy ? [p.x, prev[1]] : [prev[0], p.y];
    };
    function zoom(f, cx, cy) {
      const c = map.crop, nw = Math.max(0.04, Math.min(maxW(base), c.w / f));
      const ax = cx == null ? c.x + c.w / 2 : cx, ay = cy == null ? c.y + c.h / 2 : cy;
      const rx = (ax - c.x) / c.w, ry = (ay - c.y) / c.h;
      c.w = nw; fixCrop(c, base); c.x = ax - rx * c.w; c.y = ay - ry * c.h;
      clampCrop(c, base);
      changed();
    }
    box.addEventListener('wheel', e => { e.preventDefault(); const p = pt(e); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y); }, { passive: false });
    box.addEventListener('pointerdown', e => {
      const p = pt(e);
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      if (tool === 'pan') { drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, c: Object.assign({}, map.crop), r: p.r }; return; }
      if (tool === 'zone') { save(); drag = { mode: 'new', sx: p.x, sy: p.y }; rectDraft = { x: p.x, y: p.y, w: 0, h: 0 }; return; }
      if (tool === 'select') {
        const h = hit(p);
        sel = h ? h.i : -1;
        if (h) { save(); drag = { mode: h.mode, i: h.i, sx: p.x, sy: p.y, orig: JSON.parse(JSON.stringify(map.items[h.i])), moved: false }; }
        draw();
      }
    });
    box.addEventListener('pointermove', e => {
      const p = pt(e);
      if (tool === 'arrow' && draft) { const tmp = draft.concat([snap(draft[draft.length - 1], p)]); box.innerHTML = render(map, base, { draft: tmp }); return; }
      if (!drag) return;
      if (drag.mode === 'pan') {
        const c = map.crop;
        c.x = drag.c.x - (e.clientX - drag.sx) / drag.r.width * c.w; c.y = drag.c.y - (e.clientY - drag.sy) / drag.r.height * c.h;
        clampCrop(c, base);
        draw(); return;
      }
      const dx = p.x - drag.sx, dy = p.y - drag.sy;
      if (drag.mode === 'new') { rectDraft = { x: Math.min(drag.sx, p.x), y: Math.min(drag.sy, p.y), w: Math.abs(dx), h: Math.abs(dy) }; draw(); return; }
      const o = drag.orig, it = map.items[drag.i];
      drag.moved = true;
      if (drag.mode === 'move') {
        if (o.k === 'arrow') it.pts = o.pts.map(q => [q[0] + dx, q[1] + dy]);
        else { it.x = o.x + dx; it.y = o.y + dy; }
      } else {
        let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
        if (drag.mode[1] === 'l') x1 += dx; else x2 += dx;
        if (drag.mode[0] === 't') y1 += dy; else y2 += dy;
        it.x = Math.min(x1, x2); it.y = Math.min(y1, y2); it.w = Math.max(0.003, Math.abs(x2 - x1)); it.h = Math.max(0.003, Math.abs(y2 - y1));
      }
      draw();
    });
    box.addEventListener('pointerup', e => {
      const p = pt(e);
      if (drag) {
        const d = drag; drag = null;
        if (d.mode === 'pan') return onChange(map);
        if (d.mode === 'new') {
          const r = rectDraft; rectDraft = null;
          const tiny = r.w * p.ppx < 12 || r.h * p.ppy < 12;
          map.items.push(tiny ? { k: 'zone', x: p.x - 40 / p.ppx, y: p.y - 30 / p.ppy, w: 80 / p.ppx, h: 60 / p.ppy } : { k: 'zone', x: r.x, y: r.y, w: r.w, h: r.h });
          sel = map.items.length - 1; tool = 'select'; return changed();
        }
        if (!d.moved) hist.pop();
        return changed();
      }
      if (tool === 'arrow') {
        const prev = draft ? draft[draft.length - 1] : null, q = snap(prev, p);
        if (prev && Math.hypot((q[0] - prev[0]) * p.ppx, (q[1] - prev[1]) * p.ppy) < 6) return;
        draft = (draft || []).concat([q]); draw(); return;
      }
      if (tool === 'text') {
        const t = (prompt('도면에 넣을 글자 (예: 사토장, 정문, 굴착구간)') || '').trim();
        if (!t) return;
        save(); map.items.push({ k: 'text', x: p.x, y: p.y, t: t.slice(0, 40) }); return changed();
      }
      if (COLOR[tool] && ['equip', 'lead', 'guide', 'worker'].indexOf(tool) >= 0) { save(); map.items.push({ k: tool, x: p.x, y: p.y }); changed(); }
    });
    const finish = () => {
      if (draft && draft.length > 1) { save(); map.items.push({ k: 'arrow', pts: draft }); }
      draft = null; changed();
    };
    box.addEventListener('dblclick', e => { if (tool === 'arrow') { e.preventDefault(); finish(); } });
    host.addEventListener('click', e => {
      const t = e.target.closest('[data-tool]');
      if (t) { if (draft) finish(); tool = t.dataset.tool; sel = -1; draw(); return; }
      const z = e.target.closest('[data-z]'); if (z) return zoom(+z.dataset.z);
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'fit') { map.crop = defaultMap(base).crop; changed(); }
      if (act === 'full') { const on = host.classList.toggle('mk-full'); a.textContent = on ? '✕ 크게 그리기 닫기' : '⛶ 크게 그리기'; document.body.style.overflow = on ? 'hidden' : ''; draw(); }
      if (act === 'ortho') { ortho = !ortho; draw(); }
      if (act === 'finish') finish();
      if (act === 'del' && sel >= 0) { save(); map.items.splice(sel, 1); sel = -1; changed(); }
      if (act === 'undo') { if (draft) { draft = draft.length > 1 ? draft.slice(0, -1) : null; draw(); return; } const h = hist.pop(); if (h) { Object.assign(map, JSON.parse(h)); sel = -1; changed(); } }
      if (act === 'clear' && map.items.length && confirm('도면의 기호를 모두 지울까요?')) { save(); map.items = []; sel = -1; changed(); }
    });
    draw();
  }

  /* ---------- 배치도 등록 (관리자) ---------- */
  function readImage(file, maxW) {
    return new Promise((ok, no) => {
      const fr = new FileReader();
      fr.onerror = () => no(new Error('파일을 읽을 수 없습니다.'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => no(new Error('그림 파일(JPG·PNG)을 골라 주세요. PDF는 그림으로 저장한 뒤 올리세요.'));
        img.onload = () => {
          let w = Math.min(maxW, img.width), q = 0.85, out;
          for (let tries = 0; tries < 6; tries++) {
            const h = Math.round(img.height * w / img.width);
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
            out = { w, h, mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', q).split(',')[1] };
            if (out.b64.length < 2900000) return ok(out);
            w = Math.round(w * 0.85); q = Math.max(0.6, q - 0.05);
          }
          ok(out);
        };
        img.src = String(fr.result);
      };
      fr.readAsDataURL(file);
    });
  }
  async function adminCard(host, ctx) {
    host.innerHTML = '<div class="muted small">배치도 불러오는 중…</div>';
    const b = await loadBase(ctx.token).catch(() => null);
    host.innerHTML = `<div class="sg-head"><h2 style="margin:0">회사 배치도 <span class="muted small">도면 편집기의 바탕 그림 · 관리자만 바꿀 수 있음</span></h2></div>
      ${b ? `<div class="mk-thumb">${render(defaultMap(b), b)}</div><div class="muted small">${esc(b.name || '')} · ${b.w}×${b.h} · ${esc(b.ver)}</div>` : '<p class="warn-t">아직 배치도가 없습니다. 열원배치도(JPG)를 올려 주세요.</p>'}
      <div class="pick" style="margin-top:8px"><label class="btn sm">배치도 그림 올리기 (JPG·PNG)<input type="file" accept="image/jpeg,image/png" id="mkUp" hidden></label>
        <label class="check" style="margin:0"><input type="checkbox" id="mkFuel" checked><span>「추후 증축 부지」 자리를 「연료전지」로 덮기 (열원배치도 기준)</span></label></div>
      <p class="hint" style="margin-bottom:0">공개 사이트(GitHub)에는 올라가지 않고 서버(구글 시트)에만 저장되어, 로그인한 사람만 볼 수 있습니다.</p>`;
    host.querySelector('#mkUp').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const r = await readImage(f, 3000);
        r.name = f.name; r.overlays = host.querySelector('#mkFuel').checked ? [FUEL_CELL] : [];
        await window.api('setBaseMap', ctx.token, r);
        await loadBase(ctx.token, true);
        adminCard(host, ctx);
      } catch (err) { ctx.fail(err); }
    };
  }

  window.MapKit = { loadBase, defaultMap, render, printHtml, editor, adminCard, BOX_W, BOX_H };
})();
