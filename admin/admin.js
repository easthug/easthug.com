/* 관리 화면: 로그인, 화면 위에서 사진·문구 고치기, 바뀐 것 목록, 팀원, 공개 */
(() => {
  const $ = s => document.querySelector(s);
  const ROOT = new URL('../', location.href).href;
  const TITLES = { works: 'WORKS', main: '메인', menu: '첫 소개', about: 'ABOUT', research: 'R&D', ksana: '64ksana', contact: 'CONTACT', common: '모든 페이지 아래쪽' };
  const frame = $('#screen'), panel = $('#panel'), drawer = $('#drawer'), fileInput = $('#file');
  const slots = new Map(), groups = { main: new Map() };
  let current = 'works', works = null, mainView = null, doc = null, access = { ok: false, editor: false, ready: false }, ed = null, tx = null, toastT = 0, view = null, orig = new Map(), keep = null;

  const el = (tag, props = {}, ...kids) => {
    const n = (props.ns ? document.createElementNS(props.ns, tag) : document.createElement(tag));
    for (const [k, v] of Object.entries(props)) {
      if (k === 'ns' || v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.filter(Boolean));
    return n;
  };
  const toast = t => { const n = $('#toast'); n.textContent = t; n.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => n.hidden = true, 3200); };
  const notice = t => { const n = $('#notice'); n.textContent = t; n.hidden = !t; };
  const when = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const BLANK = Bake.BLANK, abs = f => !f ? '' : /^(https?:|data:)/.test(f) ? f : ROOT + f;
  const urlOf = (slot, asset) => asset ? Store.url(asset) : slot.original || BLANK;
  const ctx = mark => ({ records: Store.records, works: Store.works, extras: Store.extras, texts: Store.texts, layout: Store.layout, order: Store.order, hides: Store.hides, url: Store.url, mark });
  const based = html => html.replace(/<head>/i, () => `<head><base href="${ROOT}">`);
  // 순번으로 이름 붙인 자리는, 저장할 때의 원래 그림과 지금 화면의 그림이 다르면 그 기록을 쓰지 않는다
  const recordOf = slot => { const r = Store.records.get(slot.name); return r && slot.positional && r.original && r.original !== slot.file ? null : r; };
  const shown = slot => { const r = recordOf(slot), pos = slot.pos || [50, 50], own = Bake.moved(r); return { url: urlOf(slot, r && r.asset), asset: (r && r.asset) || null, fx: own ? r.fx : pos[0], fy: own ? r.fy : pos[1], at: r ? r.at : null }; };

  /* ---------- 화면 열기 ---------- */
  function reload() {
    if (current === 'main') { mainView.show(); return; }
    if (doc && doc.defaultView) { const s = doc.querySelector('[data-scroll]'); keep = { page: current, y: doc.defaultView.scrollY, s: s ? s.scrollTop : 0, f: doc.querySelector('.wk-f button[aria-pressed="true"]')?.dataset.f }; }
    openPage(current);
  }
  function openPage(p) {
    const same = keep && keep.page === p; if (!same) keep = null; $('#loading').hidden = !!same; $('#loading').textContent = '화면을 불러오는 중…'; doc = null; groups[p] = new Map(); slots.clear(); orig = Bake.originals(p);
    try { frame.srcdoc = based(Bake.page(p, ctx(true))); } catch (e) { console.error(e); $('#loading').hidden = false; $('#loading').textContent = '화면을 만들지 못했습니다. 새로고침해 주세요.'; }
  }
  const STYLE = `.adm{position:fixed;inset:0;z-index:2147483000;pointer-events:none;font:600 12px/1.4 system-ui,sans-serif}
.adm button{position:absolute;pointer-events:auto;display:grid;place-items:center;padding:0;border:1px solid rgba(255,255,255,.55);border-radius:2px;background:rgba(8,8,10,.82);color:#fff;cursor:pointer;width:28px;height:28px}
.adm button:hover{border-color:#09BBC8;color:#09BBC8}.adm button.on{background:#405FFA;border-color:#405FFA;color:#fff}
.adm>i{position:absolute;border:1px solid #09BBC8;background:rgba(9,187,200,.08)}
[data-txt]{cursor:text!important}
.adm-active{outline:2px solid #09BBC8!important;outline-offset:-2px}
.wk-m li .adm-up{grid-column:1/-1;justify-self:start}
.adm-row button{font:inherit;font-size:12px;color:#fff;background:transparent;border:1px solid rgba(255,255,255,.35);border-radius:2px;padding:5px 10px;cursor:pointer}
.adm-row{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.adm-cat{flex-basis:100%;font-size:12px;line-height:1.5;color:#09BBC8}
@media (hover:none),(pointer:coarse){.adm button{width:38px;height:38px}}`;
  const GEAR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M10.3 2.8h3.4l.5 2.6 1.6.9 2.5-.9 1.7 2.9-2 1.8v1.8l2 1.8-1.7 2.9-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9L4 13.7l2-1.8v-1.8L4 8.3l1.7-2.9 2.5.9 1.6-.9z"/></svg>';
  frame.addEventListener('load', () => {
    let d = null; try { d = frame.contentDocument; } catch (e) {} if (!d || !d.body || !frame.srcdoc || d === doc) return;
    doc = d; d.head.append(Object.assign(d.createElement('style'), { textContent: STYLE }));
    const layer = d.createElement('div'); layer.className = 'adm'; d.documentElement.append(layer);
    const box = d.createElement('i'); box.style.display = 'none'; layer.append(box); view = { d, layer, box, gears: new Map() };
    const own = e => e.target.closest && e.target.closest('.adm,.adm-row,.adm-up');
    const at = e => d.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest('[data-txt]')).find(Boolean);
    d.addEventListener('click', e => {
      if (!e.target.closest || own(e) || e.target.closest('.wk-f button')) return;
      const t = at(e); if (t) { e.preventDefault(); e.stopPropagation(); openText(t.dataset.txt.split(' '), t); return; }
      if (e.target.closest('a[href],[data-nav],[data-bar],[data-mail]')) { e.preventDefault(); e.stopPropagation(); toast('관리 화면에서는 이동하지 않습니다.'); }
    }, true);
    d.addEventListener('pointermove', e => { const t = !own(e) && at(e); box.style.display = t ? '' : 'none'; if (t) { const r = t.getBoundingClientRect(); Object.assign(box.style, { left: r.left - 3 + 'px', top: r.top - 2 + 'px', width: r.width + 6 + 'px', height: r.height + 4 + 'px' }); } }, { passive: true });
    d.addEventListener('dragover', e => e.preventDefault());
    d.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0], n = d.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('[data-img]')).find(Boolean), s = n && slots.get(n.dataset.img); if (f && s && open(s.name, true, s)) take(f); });
    d.addEventListener('scroll', () => { box.style.display = 'none'; gears(); place(); }, true);
    d.defaultView.addEventListener('resize', gears);
    let n = 0; const t = setInterval(() => { if (doc !== d) { clearInterval(t); return; } find(); gears(); if (!$('#loading').hidden && d.querySelector('[data-txt],[data-img]')) $('#loading').hidden = true; if (n === 2 && keep && keep.page === current) back(d); n++; }, 250);
  });
  function back(d) { const k = keep; keep = null; if (k.f && k.f !== 'all') d.querySelector(`.wk-f button[data-f="${k.f}"]`)?.click(); d.defaultView.scrollTo(0, k.y); const s = d.querySelector('[data-scroll]'); if (s) s.scrollTop = k.s; }
  /* 화면에서 사진 자리와, WORKS의 작품 단추를 찾는다 */
  function find() {
    const g = groups[current]; if (!g || !doc) return;
    doc.querySelectorAll('[data-img]').forEach(n => {
      const old = g.get(n.dataset.img); if (old && (old.img === n || old.img.isConnected)) return;
      let i; try { i = JSON.parse(n.dataset.imgInfo); } catch (e) { return; }
      const rec = Store.records.get(n.dataset.img), raw = i.pos0 || (Bake.moved(rec) ? '' : doc.defaultView.getComputedStyle(n)[i.bg ? 'backgroundPosition' : 'objectPosition']), m = /^(-?[\d.]+)% (-?[\d.]+)%$/.exec(raw);
      const slot = { name: n.dataset.img, work: i.work, kind: i.kind, label: i.label, links: i.links, r0: i.r0, img: n, box: n, group: current, original: abs(i.file), file: i.file, bg: i.bg, positional: i.positional, pos0: i.pos0 || '', pos: m ? [+m[1], +m[2]] : [50, 50], capOrig: i.cap, caption: n.dataset.t != null ? n.dataset.t : null };
      if (ed && ed.name === slot.name) ed.slot = slot; g.set(slot.name, slot); slots.set(slot.name, slot);
    });
    if (current !== 'works') return;
    const button = (text, fn, cls) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); fn(b); }); return b; };
    const catLine = c => { const n = doc.createElement('span'); n.className = 'adm-cat'; n.textContent = Bake.catText(c); return n; };
    doc.querySelectorAll('.wk-r[data-work]').forEach(li => { if (li.querySelector('.adm-row')) return; const id = li.dataset.work, w = Store.works.get(id), more = w && w.from === 'more', row = doc.createElement('div'); row.className = 'adm-row'; row.append(catLine(w ? w.cats || [] : []), button('사진 추가와 빼기', () => works.photos(w.title)), button('분야와 정보 고치기', () => works.open(id)), button(more ? '아래로 내리기' : '삭제', b => { if (b.dataset.sure) { works.remove(id); return; } b.dataset.sure = 1; b.textContent = '한 번 더 누르면 ' + (more ? '내립니다' : '삭제합니다'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = more ? '아래로 내리기' : '삭제'; } }, 3500); })); li.querySelector('.wk-t').append(row); });
    const drop = t => button('목록에서 빼기', async () => { try { await Store.saveHide('works/' + t, true, { work: t, label: 'WORKS 목록' }); reload(); refresh(); toast('WORKS에서 뺐습니다. "뺀 작품"에서 다시 넣을 수 있고, 메인에는 그대로 남습니다.'); } catch (e) { console.error(e); toast('저장하지 못했습니다. 다시 눌러 주세요.'); } });
    if (access.editor) doc.querySelectorAll('.wk-r[data-title]:not([data-work])').forEach(li => { if (li.querySelector('.adm-row')) return; const row = doc.createElement('div'); row.className = 'adm-row'; const b = Bake.site.rows.find(r => r.name === li.dataset.title); row.append(...(b ? [catLine(Bake.catsOf(ctx(), b)), button('사진 추가와 빼기', () => works.photos(b.name)), button('분야와 정보 고치기', () => { core.closePanel(); if (!core.hasPanel()) workInfo(b.name); })] : []), drop(li.dataset.title)); li.querySelector('.wk-t').append(row); });
    doc.querySelectorAll('.wk-m li[data-more]').forEach(li => { if (li.querySelector('.adm-up')) return; const up = Bake.site.more.find(m => m.name === li.dataset.more); if (!up) return; const row = doc.createElement('div'); row.className = 'adm-row adm-up'; row.append(button('사진과 함께 위 목록에 올리기', () => works.open(null, up)), drop(li.dataset.more)); li.append(row); });
  }
  function gears() {
    if (!view || view.d !== doc || !doc.defaultView) return; const W = doc.defaultView.innerWidth, H = doc.defaultView.innerHeight, used = [], live = new Set();
    (groups[current] || new Map()).forEach(s => {
      const r = s.img.isConnected && s.img.getBoundingClientRect(), g = r && s.img.closest('.wk-x'), k = g && g.getBoundingClientRect(); if (!r || (k && (r.right < k.left + 30 || r.left > k.right - 30)) || r.width < 34 || r.height < 34 || r.bottom < 40 || r.top > H - 10 || r.right < 30 || r.left > W - 10 || (s.img.checkVisibility && !s.img.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return;
      let b = view.gears.get(s.name); if (!b) { b = doc.createElement('button'); b.type = 'button'; b.innerHTML = GEAR; b.title = `${s.work} ${s.label} 바꾸기`.trim(); b.setAttribute('aria-label', b.title); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(s.name, false, slots.get(s.name)); }); view.gears.set(s.name, b); view.layer.append(b); }
      const z = b.offsetWidth || 28, y = Math.max(r.top, 0) + 6; let x = Math.min(W, r.right) - z - 6; while (used.some(u => Math.abs(u[0] - x) < z && Math.abs(u[1] - y) < z)) x -= z + 4; if (x < 2) return; used.push([x, y]); live.add(s.name);
      b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.display = ''; b.className = Bake.moved(recordOf(s)) ? 'on' : '';
    });
    view.gears.forEach((b, k) => { if (!live.has(k)) b.style.display = 'none'; });
  }
  /* 메인 탭의 작은 그림(이 창 안에 그린다) */
  function register(group, img, box, info) {
    const slot = { name: info.name, work: info.work, kind: info.kind, label: info.label, img, box, group, original: info.file ? new URL(info.file, location.href).href : '', file: info.store, bg: info.bg, positional: info.positional, pos: info.pos };
    (groups[group] || (groups[group] = new Map())).set(slot.name, slot);
    if (current === group) slots.set(slot.name, slot);
    if (box.querySelector('.adm-gear')) return;
    const d = box.ownerDocument;
    const b = d.createElement('button');
    b.type = 'button'; b.className = 'adm-gear';
    b.title = `${info.work} ${info.label} 바꾸기`; b.setAttribute('aria-label', b.title);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M10.3 2.8h3.4l.5 2.6 1.6.9 2.5-.9 1.7 2.9-2 1.8v1.8l2 1.8-1.7 2.9-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9L4 13.7l2-1.8v-1.8L4 8.3l1.7-2.9 2.5.9 1.6-.9z"/></svg>';
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); open(slot.name, false, slot); });
    box.append(b);
    const over = v => e => { e.preventDefault(); box.classList.toggle('adm-over', v); };
    box.addEventListener('dragover', over(true));
    box.addEventListener('dragleave', over(false));
    box.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); box.classList.remove('adm-over'); const f = e.dataTransfer.files[0]; if (f && open(slot.name, false, slot)) take(f); });
  }
  function apply() {
    Object.values(groups).flatMap(g => [...g.values()]).forEach(s => {
      if (!s.img.isConnected) return; const mine = ed && ed.name === s.name; let v = shown(s), own = Bake.moved(recordOf(s));
      if (mine) { v = { url: ed.next ? ed.next.url : urlOf(s, ed.base.asset), fx: ed.fx, fy: ed.fy }; own = own || ed.next || ed.fx !== ed.base.fx || ed.fy !== ed.base.fy; }
      const pos = own ? `${v.fx}% ${v.fy}%` : s.pos0 || '', key = v.url + pos; if (s.group === 'main') s.box.classList.toggle('adm-changed', !!Bake.moved(recordOf(s)));
      if (s.set === key) return; const first = s.set == null; s.set = key; if (first && !ed?.next && s.group !== 'main') return;
      if (s.bg) { s.img.style.backgroundImage = `url("${v.url}")`; s.img.style.backgroundPosition = pos; } else { s.img.setAttribute('src', v.url); s.img.style.objectPosition = pos; }
      if (s.r0) { const r = recordOf(s), f = s.img.closest('figure'); if (f) f.style.aspectRatio = String(mine && ed.next ? ed.next.w / ed.next.h : r && r.asset && r.ratio || s.r0); }
    });
    gears();
  }

  /* ---------- 문구 ---------- */
  const textRow = key => { const t = Store.texts.get(key), o = orig.get(key); return { key, original: o, value: t && t.original === o && t.value != null ? t.value : o, at: t ? t.at : null, rec: t }; };
  const changedText = () => tx && tx.rows.some(r => r.now !== r.value);
  function closeText(force) {
    if (!tx) return true; if (!force && tx.busy) return false;
    if (!force && changedText()) { tx.msg = '저장하거나 취소한 뒤 다른 곳을 골라 주세요.'; tx.err = true; drawText(); return false; }
    tx.rows.forEach(r => { if (r.now !== r.value) paint(r.key, r.value); }); if (tx.el && tx.el.isConnected) tx.el.classList.remove('adm-active'); tx = null; panel.hidden = true; return true;
  }
  const paint = (key, value) => doc && doc.querySelectorAll('[data-txt]').forEach(n => { if (n.dataset.txt.split(' ').includes(key)) Bake.patch(n, key, value); });
  function openText(keys, node) {
    if (!access.editor) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; }
    if (ed) { if (dirty() || ed.busy) { say('저장하거나 취소한 뒤 다른 곳을 골라 주세요.', true); return; } close(); }
    if (!closeText()) return; const rows = keys.filter(k => orig.has(k)).map(textRow).map(r => ({ ...r, now: r.value })); if (!rows.length) return;
    tx = { rows, el: node, msg: '', busy: false }; drawer.hidden = true; if (node) node.classList.add('adm-active'); drawText(); const a = panel.querySelector('textarea'); if (a && innerWidth > 700) a.focus({ preventScroll: true });
  }
  function drawText() {
    const me = tx, ok = () => me.rows.some(r => r.now !== r.value), rec = me.rows.map(r => r.rec).find(Boolean), by = el('ul', { class: 'log' });
    const btn = el('button', { type: 'button', class: 'primary', text: me.busy ? '저장 중…' : '저장', disabled: me.busy || !ok(), onclick: saveTexts });
    if (rec) Store.names([rec.by]).then(n => by.append(el('li', { text: `${when(rec.at)} · ${n[rec.by] || '팀원'}` })));
    const field = r => { const a = el('textarea', { rows: String(Math.min(12, Math.max(2, Math.ceil(r.now.length / 34) + r.now.split('\n').length - 1))), 'aria-label': '문구', oninput: e => { r.now = e.target.value; paint(r.key, r.now.trim() ? r.now : r.value); btn.disabled = !ok() || me.rows.some(x => !x.now.trim()); } }); a.value = r.now; return el('div', { class: 'field' }, a, r.now !== r.original && el('button', { type: 'button', class: 'mini', text: '처음 문구로', onclick: () => { r.now = r.original; paint(r.key, r.now); drawText(); } })); };
    const common = me.rows.some(r => r.key.startsWith('t/common/')), it = me.rows.some(r => /\*[^*]+\*/.test(r.original));
    panel.replaceChildren(...[el('div', { class: 'ph' }, el('h2', { text: '문구 고치기' }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: () => closeText(true) })), ...me.rows.map(field),
      common && el('p', { class: 'hint', text: '모든 페이지 아래쪽에 함께 바뀝니다.' }), it && el('p', { class: 'hint', text: '*별표* 사이의 글자는 다른 모양으로 보입니다.' }), me.msg && el('p', { class: 'msg' + (me.err ? ' err' : ''), role: 'status', text: me.msg }), el('div', { class: 'actions' }, el('button', { type: 'button', text: '취소', onclick: () => closeText(true) }), btn), by].filter(Boolean));
    panel.hidden = false; place();
  }
  async function saveTexts() {
    const me = tx; if (!me || me.busy) return; me.busy = true; me.msg = ''; drawText();
    try {
      for (const r of me.rows.filter(r => r.now !== r.value)) {
        const b = await Store.latestText(r.key);
        if (((b && b.at) || null) !== r.at) { r.at = b ? b.at : null; if (b) Store.texts.set(r.key, b); r.value = b && b.original === r.original && b.value != null ? b.value : r.original; me.busy = false; me.msg = `그 사이 다른 사람이 이 문구를 바꿨습니다. 저장된 글: "${r.value}" 내 글로 바꾸려면 다시 저장해 주세요.`; me.err = true; drawText(); return; }
        const v = r.now.replace(/[ \t]+/g, ' ').trim(), rec = await Store.saveText(r.key, { page: r.key.split('/')[1], original: r.original }, v === r.original ? null : v); paint(r.key, v); r.value = r.now = v; r.at = rec.at;
      }
      me.busy = false; closeText(true); refresh(); toast('저장했습니다.');
    } catch (e) { console.error(e); me.busy = false; me.msg = '저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'; me.err = true; if (tx === me) drawText(); }
  }
  /* 메인에 뜨는 작품 정보 */
  function workInfo(work) {
    if (!access.editor) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; } works.close();
    const w = Bake.site.W.find(x => Bake.clean(x[0]) === work), key = 'w/' + work, now = Store.texts.get(key), form = $('#form'), f = el('form', {}), L = w ? [[2, '연도와 종류'], [3, '장소'], [4, '제작'], [5, '역할']] : [], row = Bake.site.rows.find(r => r.name === work), cats = row && Bake.catsOf(ctx(), row);
    const msg = el('p', { class: 'msg err', hidden: true, role: 'alert' });
    f.append(el('div', { class: 'ph' }, el('h2', { text: work }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: () => works.close() })), cats && Bake.catBoxes(el, '분야 (여러 개 고를 수 있습니다)', cats), L.length && el('p', { class: 'hint', text: '아래는 메인에서 이 작품을 열었을 때 나오는 글입니다. 분야를 바꾸면 역할도 함께 확인해 주세요. 제목은 WORKS 화면에서 고칩니다.' }), ...L.map(([k, t]) => el('label', { class: 'field' }, el('span', { text: t }), el('input', { name: 'f' + k, value: (now && now.value && now.value[k]) ?? w[k] ?? '', autocomplete: 'off' }))), msg, el('div', { class: 'actions' }, el('button', { type: 'button', text: '취소', onclick: () => works.close() }), el('button', { type: 'submit', class: 'primary', text: '저장' })));
    f.addEventListener('submit', async e => { e.preventDefault(); const v = {}; L.forEach(([k]) => { const s = f.elements['f' + k].value.trim(); if (s !== (w[k] || '')) v[k] = s; }); if (cats) { const c = Bake.catPick(f); if (!c.length) { msg.textContent = '분야를 하나 이상 골라 주세요.'; msg.hidden = false; return; } if (c.join('') !== row.cats.join('')) v.cats = c; } try { await Store.saveText(key, { page: 'main', original: work, label: '작품 정보' }, Object.keys(v).length ? v : null); works.close(); if (row && doc) doc.querySelectorAll('.wk-r[data-title]:not([data-work])').forEach(li => { if (li.dataset.title !== work) return; const c = Bake.catsOf(ctx(), row); li.dataset.k = c.join(''); const n = li.querySelector('.adm-cat'); if (n) n.textContent = Bake.catText(c); }); refresh(); toast('저장했습니다.'); } catch (x) { console.error(x); msg.textContent = '저장하지 못했습니다. 다시 눌러 주세요.'; msg.hidden = false; } });
    f.addEventListener('change', () => { msg.hidden = true; });
    form.replaceChildren(f); form.hidden = false;
  }

  /* ---------- 사진 편집 창 ---------- */
  const ownWork = t => t && ([...Store.works.entries()].find(([, w]) => !w.deleted && w.title === t) || [])[0];
  const dirty = () => ed && (ed.next || ed.cap !== ed.cap0 || ed.links.some(r => r.now !== r.value) || ed.fx !== ed.base.fx || ed.fy !== ed.base.fy);
  function open(name, keepPlace, picked) {
    const slot = picked || slots.get(name); if (!slot) return false;
    if (!closeText()) return false;
    if (ed && ed.name !== name && (dirty() || ed.busy)) { say('저장하거나 취소한 뒤 다른 이미지를 골라 주세요.', true); return false; }
    if (ed && ed.name === name) return true;
    close();
    const base = shown(slot);
    ed = { name, slot, base, fx: base.fx, fy: base.fy, next: null, links: (slot.links || Bake.workLinks(slot.work)).map(l => { const t = Store.texts.get(l.key), v = t && t.original === l.original && t.value != null ? t.value : l.original; return { ...l, value: v, now: v, at: t ? t.at : null }; }), cap: slot.caption ?? '', cap0: slot.caption ?? '', msg: '', err: false, busy: false, nat: null };
    slot.box.classList.add('adm-active');
    drawer.hidden = true;
    if (!keepPlace) { const r = slot.box.getBoundingClientRect(); if (innerWidth <= 700 || r.top < 0 || r.bottom > slot.box.ownerDocument.defaultView.innerHeight) slot.box.scrollIntoView({ block: innerWidth <= 700 ? 'start' : 'center' }); }
    const im = new Image(); const me = ed;
    im.onload = () => { if (ed === me) { me.nat = { w: im.naturalWidth, h: im.naturalHeight }; if (!me.next) render(); } };
    im.src = base.url;
    render(); apply();
    return true;
  }
  function close() {
    if (!ed) return;
    if (ed.slot.box.isConnected) ed.slot.box.classList.remove('adm-active');
    ed.links.forEach(r => { if (r.now !== r.value) paint(r.key, r.value); }); ed = null; panel.hidden = true; apply();
  }
  function say(msg, err) { if (!ed) return; ed.msg = msg; ed.err = !!err; render(); }
  function choose() { fileInput.value = ''; fileInput.click(); }
  fileInput.addEventListener('change', () => fileInput.files[0] && take(fileInput.files[0]));
  async function take(file) {
    const me = ed; if (!me || me.busy) return;
    if (!access.editor) { say('보기 전용이라 이미지를 바꿀 수 없습니다. 대표에게 편집 권한을 요청해 주세요.', true); return; }
    const slot = me.slot;
    say('이미지를 줄이는 중…');
    try {
      const next = await Img.process(file, slot.kind);
      if (ed !== me) return;
      me.next = next; me.fx = 50; me.fy = 50;
      say(next.warn, false); apply();
    } catch (e) { if (ed === me) say(e.message, true); }
  }
  const aspect = slot => { const b = slot.box; if (slot.group === 'main') return slot.kind === 'poster' ? 3 / 4 : 3 / 2; return b.offsetWidth && b.offsetHeight ? b.offsetWidth / b.offsetHeight : slot.kind === 'poster' ? 3 / 4 : 3 / 2; };
  function frameFor(url, ratio, movable, nat) {
    const img = el('img', { src: url, alt: '', draggable: 'false' });
    const f = el('div', { class: 'frame' + (movable ? ' move' : ''), style: `aspect-ratio:${ratio}` }, img);
    img.style.objectPosition = movable ? `${ed.fx}% ${ed.fy}%` : `${ed.base.fx}% ${ed.base.fy}%`;
    if (!movable) return f;
    f.tabIndex = 0; f.setAttribute('aria-label', '보이는 위치. 끌거나 화살표 키로 맞춥니다.');
    const set = (x, y) => {
      ed.fx = Math.round(Math.min(100, Math.max(0, x)) * 10) / 10; ed.fy = Math.round(Math.min(100, Math.max(0, y)) * 10) / 10;
      img.style.objectPosition = `${ed.fx}% ${ed.fy}%`; apply(); buttons();
    };
    const over = () => { const W = f.clientWidth, H = f.clientHeight, s = Math.max(W / img.naturalWidth, H / img.naturalHeight); return { x: img.naturalWidth * s - W, y: img.naturalHeight * s - H }; };
    let start = null;
    f.addEventListener('pointerdown', e => { if (!img.naturalWidth) return; start = { x: e.clientX, y: e.clientY, fx: ed.fx, fy: ed.fy, o: over() }; try { f.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
    f.addEventListener('pointermove', e => { if (!start) return; set(start.o.x > 1 ? start.fx - (e.clientX - start.x) / start.o.x * 100 : start.fx, start.o.y > 1 ? start.fy - (e.clientY - start.y) / start.o.y * 100 : start.fy); });
    f.addEventListener('pointerup', () => start = null); f.addEventListener('pointercancel', () => start = null);
    f.addEventListener('keydown', e => { const k = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (k) { e.preventDefault(); set(ed.fx + k[0], ed.fy + k[1]); } });
    return f;
  }
  function buttons() { const s = panel.querySelector('[data-save]'); if (s) s.disabled = !dirty() || ed.links.some(r => !r.now.trim()) || ed.busy || !access.editor; }
  function render() {
    if (!ed) return;
    const slot = ed.slot; if (!slot.img.isConnected) { close(); return; }
    const rec = Store.records.get(ed.name), can = access.editor;
    const size = ed.next ? { w: ed.next.w, h: ed.next.h } : ed.nat, was = slot.r0 ? rec && rec.asset && rec.ratio || slot.r0 : aspect(slot), ratio = slot.r0 && ed.next ? size.w / size.h : was;
    const crops = size && Math.abs(size.w / size.h - ratio) > 0.01;
    const top = panel.scrollTop;
    const siblings = !slot.work ? [] : [...slots.values()].filter(s => s.work === slot.work);
    const compare = ed.next
      ? el('div', { class: 'cmp ' + slot.kind },
        el('figure', {}, el('figcaption', { text: '지금' }), frameFor(urlOf(slot, ed.base.asset), was, false)),
        el('figure', {}, el('figcaption', { text: '새 이미지' }), frameFor(ed.next.url, ratio, can, size)))
      : el('div', { class: 'cmp one ' + slot.kind }, el('figure', {}, el('figcaption', { text: '지금' }), frameFor(urlOf(slot, ed.base.asset), ratio, can, size)));
    const drop = el('button', { type: 'button', class: 'drop', onclick: choose },
      el('b', { text: ed.next ? '다른 이미지 고르기' : '새 이미지 올리기' }), el('small', { text: '눌러서 고르거나 여기로 끌어다 놓으세요' }));
    const act = access.editor && !ed.busy;
    const undo = can && rec && el('div', { class: 'undo' },
      rec.prev && el('button', { type: 'button', text: '바로 전 이미지로', disabled: !act, onclick: () => restore('prev') }),
      Store.isChanged(rec) && el('button', { type: 'button', text: slot.original ? '원래 이미지로' : '이미지 비우기', disabled: !act, onclick: () => restore('original') }));
    const log = el('ul', { class: 'log' });
    if (rec && rec.history) Store.names(rec.history.map(h => h.by)).then(n => rec.history.slice(-4).reverse().forEach(h => log.append(el('li', { text: `${when(h.at)} · ${n[h.by] || '팀원'} · ${h.action}` }))));
    panel.replaceChildren(
      el('div', { class: 'ph' }, el('h2', { text: slot.work ? `${slot.work} · ${slot.label}` : (ed.links[0] && ed.links[0].value) || slot.label }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: close })),
      el('div', { class: 'tabs' }, ...siblings.map(s => el('button', { type: 'button', 'aria-pressed': String(s.name === ed.name), text: s.label, onclick: () => open(s.name, true) }))),
      compare,
      ...[slot.group === 'main'].filter(Boolean).map(() => el('p', { class: 'hint', text: '메인에서는 원본 비율 그대로 보입니다. 위 틀은 WORKS에 보이는 모양입니다.' })),
      ...[can && size && el('p', { class: 'hint', text: crops ? '테두리가 켜진 그림을 끌어서 보일 위치를 맞추세요.' : slot.r0 ? '그림 비율에 맞춰 좌우 폭이 정해지고, 잘리지 않습니다.' : '이 자리와 비율이 같아 전체가 보입니다.' }),
        !can && el('p', { class: 'msg', text: access.ready ? '보기 전용입니다. 바꾸려면 편집 권한이 필요합니다.' : '저장 기능을 연결하는 중…' }),
        can && drop,
        ...(can ? ed.links.map(r => el('div', { class: 'field' }, el('label', { class: 'field' }, el('span', { text: r.label }), el('input', { value: r.now.replace(/\n/g, ' / '), oninput: e => { r.now = r.original.includes('\n') ? e.target.value.replace(/ *\/ */g, '\n') : e.target.value; paint(r.key, r.now.trim() ? r.now : r.value); buttons(); } })))) : []),
        can && !ed.links.length && ownWork(slot.work) && el('button', { type: 'button', class: 'mini', text: '작품 제목과 정보 고치기', onclick: () => { const w = ownWork(slot.work); close(); if (!ed) works.open(w); } }),
        can && slot.caption != null && el('label', { class: 'field' }, el('span', { text: '사진 이름표' }), el('input', { value: ed.cap, oninput: e => { ed.cap = e.target.value; buttons(); } })),
        ed.msg && el('p', { class: 'msg' + (ed.err ? ' err' : ''), role: 'status', text: ed.msg }),
        el('div', { class: 'actions' }, el('button', { type: 'button', text: '취소', onclick: close }), can && el('button', { type: 'button', class: 'primary', 'data-save': true, text: ed.busy ? '저장 중…' : '저장', onclick: save })),
        undo, log].filter(Boolean));
    if (size && !crops) panel.querySelectorAll('.frame.move').forEach(f => f.classList.remove('move'));
    panel.hidden = false; panel.scrollTop = top; buttons(); place();
  }
  function place() {
    const slot = ed ? ed.slot : tx && { box: tx.el };
    if (!slot || panel.hidden || innerWidth <= 700) return;
    if (!slot.box || !slot.box.isConnected) { panel.style.left = innerWidth - panel.offsetWidth - 12 + 'px'; panel.style.top = '70px'; return; }
    const host = slot.box.ownerDocument.defaultView.frameElement;
    const f = host ? host.getBoundingClientRect() : { left: 0, top: 0 }, b = slot.box.getBoundingClientRect(), W = panel.offsetWidth, H = panel.offsetHeight, g = 12;
    let left = f.left + b.right + g;
    if (left + W > innerWidth - 8) left = f.left + b.left - g - W;
    if (left < 8) left = innerWidth - W - 8;
    panel.style.left = left + 'px';
    panel.style.top = Math.max(8, Math.min(innerHeight - H - 8, f.top + b.top)) + 'px';
  }
  addEventListener('resize', () => { if (ed) render(); });
  if (window.ResizeObserver) new ResizeObserver(place).observe(panel);
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (ed && !ed.busy) close(); else if (tx) closeText(); else drawer.hidden = true; } });
  addEventListener('dragover', e => { e.preventDefault(); panel.classList.toggle('over', panel.contains(e.target)); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) panel.classList.remove('over'); });
  addEventListener('drop', e => { e.preventDefault(); panel.classList.remove('over'); const f = e.dataTransfer && e.dataTransfer.files[0]; if (f && ed && panel.contains(e.target)) take(f); });

  /* ---------- 저장과 되돌리기 ---------- */
  const metaOf = s => ({ page: s.group, work: s.work, kind: s.kind, label: s.label, original: s.file || '' });
  async function guard(job, done) {
    const me = ed; if (!me || me.busy || !access.editor) return;
    me.busy = true; say('저장 중…');
    try {
      const before = await Store.latest(me.name);
      // 창을 연 뒤 다른 사람이 같은 자리를 바꿨으면 한 번 알려 주고 멈춘다
      if (((before && before.at) || null) !== me.base.at && !(me.slot.positional && before && before.original !== me.slot.file)) {
        me.busy = false; Store.records.set(me.name, before); if (!before) Store.records.delete(me.name);
        me.base = shown(me.slot);
        say('그 사이 다른 사람이 이 이미지를 바꿨습니다. "지금" 그림을 확인하고 다시 눌러 주세요.', true); apply(); return;
      }
      await job(me, me.slot, before);
      me.busy = false;
      if (ed === me) close();
      refresh(); if (core.again || me.name.includes('/more-')) { core.again = false; reload(); } toast(done);
    } catch (e) {
      me.busy = false;
      const code = e && e.code;
      if (ed === me) say(code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다. 대표에게 알려 주세요.' : code === 'unsupported_type' ? e.message : '저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.', true);
      console.error(e);
    }
  }
  const save = () => guard(async (me, slot, before) => {
    let state;
    if (me.next) {
      if (!me.asset || me.assetOf !== me.next) { me.asset = await Store.upload(me.next.blob); me.assetOf = me.next; }
      state = { asset: me.asset, w: me.next.w, h: me.next.h };
    } else {
      state = { asset: me.base.asset, w: (me.nat && me.nat.w) || null, h: (me.nat && me.nat.h) || null };
    }
    state.ratio = state.w && state.h ? Math.round(state.w / state.h * 1000) / 1000 : null;
    state.fx = me.fx; state.fy = me.fy; state.moved = !me.next && (me.fx !== me.base.fx || me.fy !== me.base.fy || !!(before && before.moved));
    const T = me.links.filter(r => r.now !== r.value);
    for (const r of T) {
      const b = await Store.latestText(r.key), v = r.now.replace(/[ \t]+/g, ' ').trim();
      if (((b && b.at) || null) !== r.at) { if (b) Store.texts.set(r.key, b); r.at = b ? b.at : null; r.value = b && b.original === r.original && b.value != null ? b.value : r.original; throw Object.assign(new Error(`그 사이 다른 사람이 제목을 "${r.value}"(으)로 바꿨습니다. 내 글로 바꾸려면 다시 저장해 주세요.`), { code: 'unsupported_type' }); }
      const rec = await Store.saveText(r.key, { page: r.key.split('/')[1], original: r.original }, v === r.original ? null : v); r.at = rec.at; r.value = r.now = v; paint(r.key, v);
    }
    if (T.length && !me.next && me.cap === me.cap0 && me.fx === me.base.fx && me.fy === me.base.fy) return;
    if (me.cap !== me.cap0) { await Store.saveText('c/' + me.name, { page: slot.group, original: slot.capOrig || '', label: '사진 이름표' }, me.cap.trim() || null); core.again = true; if (!me.next && me.fx === me.base.fx && me.fy === me.base.fy) return; }
    await Store.write(me.name, metaOf(slot), state, me.next ? '이미지 교체' : '위치 조정', before);
  }, '저장했습니다.');
  const restore = to => guard(async (me, slot, before) => {
    const s = to === 'prev' ? before.prev : { asset: null, w: null, h: null, ratio: null, fx: 50, fy: 50 };
    await Store.write(me.name, metaOf(slot), { asset: s.asset, w: s.w, h: s.h, ratio: s.ratio, fx: s.fx, fy: s.fy, moved: !!s.moved }, to === 'prev' ? '바로 전으로 되돌림' : '원래 이미지로 되돌림', before);
  }, to === 'prev' ? '바로 전 이미지로 되돌렸습니다.' : '원래 이미지로 되돌렸습니다.');


  /* ---------- 바뀐 것 ---------- */
  const lastRelease = () => Store.releases[0] ? Store.releases[0].at : '';
  function changes() {
    const L = [], live = new Set([...Store.works.values()].filter(w => !w.deleted).map(w => w.title)), gone = new Set([...Store.works.values()].filter(w => w.deleted && !w.from && !live.has(w.title)).map(w => w.title));
    Store.records.forEach(r => { if (gone.has(r.work) || (!Bake.moved(r) && !r.at)) return; L.push({ kind: 'img', on: Bake.moved(r), page: r.page, key: r.slot, at: r.at, by: r.by, title: r.work || TITLES[r.page] || '', sub: (r.label || (r.kind === 'poster' ? '포스터' : '작품 사진 ' + r.slot.split('-').pop())) + (r.asset ? '' : Bake.moved(r) ? ' · 위치 조정' : ' · 원래대로'), src: r.asset ? Store.url(r.asset) : abs(r.original) || BLANK }); });
    Store.texts.forEach(t => L.push({ kind: 'text', on: t.value != null, page: t.page, key: t.key, at: t.at, by: t.by, title: t.key.startsWith('w/') ? t.original : TITLES[t.page] || '', sub: t.key.startsWith('w/') ? (t.value == null ? '분야와 정보를 처음으로 되돌림' : [t.value.cats && Bake.catText(t.value.cats), Object.keys(t.value).some(k => k !== 'cats') && '작품 정보'].filter(Boolean).join(' · ')) : t.value == null ? '처음 문구로 되돌림' : t.value }));
    Store.works.forEach(w => L.push({ kind: 'work', on: !w.deleted, page: 'works', at: w.at, by: w.by, title: w.title, sub: w.deleted ? (w.from ? '아래 목록으로 내림' : '삭제') : '작품 추가' }));
    Store.extras.forEach(x => L.push({ kind: 'extra', on: !x.deleted, page: 'main', at: x.at, by: x.by, title: x.work, sub: x.deleted ? '메인에서 뺌' : '메인에 이미지 추가', src: x.asset && Store.url(x.asset) }));
    Store.hides.forEach(h => L.push({ kind: 'hide', on: h.on, page: /^(works|shot)\//.test(h.key) ? 'works' : 'main', at: h.at, by: h.by, title: h.work || '', sub: `${h.key.startsWith('works/') ? 'WORKS에서' : h.key.startsWith('shot/') ? '사진' : '메인에서'} ${h.on ? '뺌' : '다시 넣음'}${/^(main|shot)\//.test(h.key) ? ' · ' + (h.label || '') : ''}` }));
    if (Store.layout) L.push({ kind: 'layout', on: true, page: 'main', at: Store.layout.at, by: Store.layout.by, title: '메인', sub: '첫 화면 배치' });
    if (Store.order) L.push({ kind: 'order', on: true, page: 'works', at: Store.order.at, by: Store.order.by, title: 'WORKS', sub: '작품 순서' });
    return L.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  const waiting = () => changes().filter(c => c.at > lastRelease());
  const head = t => el('div', { class: 'ph' }, el('h2', { text: t }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: () => drawer.hidden = true }));
  const rowOf = (c, n) => el('button', { type: 'button', class: 'item', onclick: () => go(c) }, c.src ? el('img', { src: c.src, alt: '', loading: 'lazy' }) : el('span', { class: 'ic', text: { text: '글', work: '작', layout: '배', order: '순', hide: '뺌' }[c.kind] || '' }), el('span', {}, el('strong', { text: c.title }), el('small', { class: 'cut', text: c.sub }), el('small', { text: `${n[c.by] || '팀원'} · ${when(c.at)}` })));
  let mode = '';
  function refresh() {
    const w = waiting(), h = outs().length; $('#count').textContent = w.length; $('#outBtn').hidden = current !== 'works' || !h; $('#outBtn em').textContent = h; apply(); if (!drawer.hidden && mode === 'changed') changedList();
  }
  async function changedList() {
    mode = 'changed'; const w = waiting(), old = changes().filter(c => c.on && !(c.at > lastRelease())), n = await Store.names([...w, ...old].map(c => c.by));
    drawer.replaceChildren(head('바뀐 것'), el('h3', { text: `아직 공개되지 않음 ${w.length}` }), ...(w.length ? w.map(c => rowOf(c, n)) : [el('p', { class: 'empty', text: '모두 공개되었습니다.' })]), ...(old.length ? [el('h3', { text: `공개된 것 ${old.length}` }), ...old.map(c => rowOf(c, n))] : []));
    drawer.hidden = false;
  }
  /* WORKS에서 뺀 작품 */
  const outs = () => [...Store.hides.values()].filter(h => h.on && h.key.startsWith('works/'));
  function outList() {
    mode = 'outs'; const L = outs(); drawer.replaceChildren(head('WORKS에서 뺀 작품'), ...(L.length ? L.map(h => el('div', { class: 'rel' }, el('span', { text: h.work }), access.editor && el('button', { type: 'button', class: 'mini', text: '다시 넣기', onclick: async () => { try { await Store.saveHide(h.key, false, {}); reload(); refresh(); outList(); toast('다시 넣었습니다.'); } catch (e) { console.error(e); toast('저장하지 못했습니다. 다시 눌러 주세요.'); } } }))) : [el('p', { class: 'empty', text: '뺀 작품이 없습니다.' })])); drawer.hidden = false;
  }
  function go(c) {
    drawer.hidden = true; if (c.kind === 'text' && c.key.startsWith('w/')) { core.closePanel(); if (!core.hasPanel()) workInfo(c.key.slice(2)); return; } const p = c.page === 'common' ? current === 'main' ? 'about' : current : c.page; if (p !== current && !switchTo(p)) return; if (p === 'main' || !['img', 'text'].includes(c.kind)) return;
    let k = 0; const key = c.key.replace(/^c\//, ''), t = setInterval(() => { const s = slots.get(key), n = c.kind === 'text' && !c.key.startsWith('c/') && doc && [...doc.querySelectorAll('[data-txt]')].find(x => x.dataset.txt.split(' ').includes(key)); if (n) { clearInterval(t); n.scrollIntoView({ block: 'center' }); openText([key], n); } else if (s) { clearInterval(t); s.box.scrollIntoView({ block: 'center' }); open(key, true, s); } else if (++k > 24) { clearInterval(t); toast('지금 화면에는 없는 자리입니다.'); } }, 250);
  }
  /* 이 화면에서 고칠 수 있는 사진과 문구 전체: 화면에서 누르기 어려운 자리를 위한 목록 */
  function placeList() {
    mode = 'list'; const q = el('input', { type: 'search', placeholder: '글이나 작품 이름 찾기', 'aria-label': '찾기' }), box = el('div'), S = [...slots.values()];
    const T = [...orig.keys()].map(textRow), draw = () => { const f = q.value.trim().toLowerCase(), hit = s => !f || s.toLowerCase().includes(f); box.replaceChildren(el('h3', { text: '문구' }), ...T.filter(r => hit(r.value)).map(r => el('button', { type: 'button', class: 'item txt' + (r.value !== r.original ? ' on' : ''), text: r.value, onclick: () => go({ kind: 'text', page: current, key: r.key }) })), S.length && el('h3', { text: '사진' }) || '', ...S.filter(s => hit(s.work + ' ' + s.label)).map(s => el('button', { type: 'button', class: 'item', onclick: () => go({ kind: 'img', page: current, key: s.name }) }, el('img', { src: shown(s).url, alt: '', loading: 'lazy' }), el('span', {}, el('strong', { text: s.work || s.label }), s.work && el('small', { text: s.label }))))); };
    q.addEventListener('input', draw); drawer.replaceChildren(head(TITLES[current] + '에서 고칠 곳'), q, box); draw(); drawer.hidden = false;
  }

  /* ---------- 공개 ---------- */
  async function releasePanel() {
    mode = 'release'; const w = waiting(), n = await Store.names([...w, ...Store.releases].map(c => c.by)), msg = el('p', { class: 'msg', hidden: true, role: 'status' }), note = el('input', { placeholder: '예: 신작 추가', maxlength: '80' });
    const say2 = (t, bad) => { msg.textContent = t; msg.className = 'msg' + (bad ? ' err' : ''); msg.hidden = !t; }; let busy = false;
    const run = async (b, job, done) => { if (busy) return; busy = true; b.disabled = true; say2('보내는 중… 창을 닫지 마세요.'); try { const r = await job(); await Store.pull(); releasePanel().then(() => toast(r && r.demo ? '연습 모드라 실제 홈페이지는 바뀌지 않았습니다.' : done)); refresh(); } catch (e) { console.error(e); busy = false; b.disabled = false; say2('공개하지 못했습니다. 홈페이지는 그대로입니다. (' + (e.message || '연결 오류') + ')', true); } };
    const btn = el('button', { type: 'button', class: 'primary wide', text: '지금 내용으로 공개', onclick: () => run(btn, () => { const b = bakeAll(); return Store.publish(b.pages, b.assets, note.value.trim()).then(v => { freshSoon(); return v; }); }, '공개했습니다. 1~2분 뒤 홈페이지에 보입니다.') });
    drawer.replaceChildren(head('홈페이지에 공개'), el('p', { class: 'hint', text: w.length ? `아래 ${w.length}가지가 easthug.com에 반영됩니다.` : '새로 바뀐 것이 없습니다.' }), el('label', { class: 'field' }, el('span', { text: '메모 (선택)' }), note), btn, msg, ...w.map(c => rowOf(c, n)),
      ...(Store.releases.length ? [el('h3', { text: '공개 기록' }), ...Store.releases.slice(0, 20).map((r, i) => { const b = el('button', { type: 'button', class: 'mini', text: '이때로 되돌리기', onclick: () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 되돌립니다'; return; } run(b, () => Store.rollback(r.id).then(v => { freshSoon(); return v; }), '되돌렸습니다. 1~2분 뒤 홈페이지에 보입니다.'); } }); return el('div', { class: 'rel' }, el('span', {}, el('strong', { text: r.note || '공개' }), el('small', { text: `${n[r.by] || '팀원'} · ${when(r.at)}` })), i ? b : el('small', { text: '지금 홈페이지' })); }), el('p', { class: 'hint', text: '되돌려도 관리 화면에 저장된 내용은 지워지지 않습니다.' })] : []));
    drawer.hidden = false;
  }
  /* 공개할 페이지 여덟 장과, 그 안에서 쓰는 새 사진 이름 */
  function bakeAll() {
    const x = { ...ctx(false), url: a => 'content/img/' + a }, pages = {}; Bake.PAGES.forEach(p => { pages[Bake.FILE(p)] = Bake.page(p, x); });
    const assets = [...new Set(Object.values(pages).flatMap(h => [...h.matchAll(/content\/img\/([a-z0-9]+\.jpg)/g)].map(m => m[1])))]; return { pages, assets };
  }

  /* ---------- 계정 ---------- */
  function teamPanel(info) {
    mode = 'team'; const owner = Store.role === 'owner', msg = el('p', { class: 'msg', hidden: !info, role: 'status', text: info || '' }), fail = e => { msg.textContent = e.message || '하지 못했습니다. 다시 눌러 주세요.'; msg.className = 'msg err'; msg.hidden = false; };
    const pw = el('input', { type: 'password', autocomplete: 'new-password', minlength: '8', placeholder: '8자 이상' }), kids = [head('계정'), msg];
    if (!Store.demo) kids.push(el('h3', { text: '내 비밀번호 바꾸기' }), el('label', { class: 'field' }, el('span', { text: '새 비밀번호' }), pw), el('div', { class: 'actions' }, el('button', { type: 'button', text: '바꾸기', onclick: async () => { if (pw.value.length < 8) return fail(new Error('8자 이상으로 적어 주세요.')); try { await Store.password(pw.value); teamPanel('비밀번호를 바꿨습니다.'); } catch (e) { fail(e); } } })));
    if (owner) {
      kids.push(el('h3', { text: '함께 쓰는 사람' }), ...[...Store.team.entries()].map(([id, m]) => { const b = el('button', { type: 'button', class: 'mini', text: '빼기', onclick: async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '한 번 더 누르면 뺍니다'; return; } try { await Store.teamCall({ action: 'remove', id }); teamPanel(m.name + ' 님을 뺐습니다.'); } catch (e) { fail(e); } } }); return el('div', { class: 'rel' }, el('span', {}, el('strong', { text: m.name }), el('small', { text: `${m.email || ''} ${m.role === 'owner' ? '· 대표' : ''}` })), id !== Store.me && b); }));
      const f = el('form', {}, el('label', { class: 'field' }, el('span', { text: '이름' }), el('input', { name: 'name', required: true })), el('label', { class: 'field' }, el('span', { text: '이메일' }), el('input', { name: 'email', type: 'email', required: true })), el('div', { class: 'actions' }, el('button', { type: 'submit', class: 'primary', text: '팀원 추가' })));
      f.addEventListener('submit', async e => { e.preventDefault(); const a = crypto.getRandomValues(new Uint8Array(12)), pass = [...a].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join(''); try { await Store.teamCall({ action: 'add', name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), password: pass }); teamPanel(`추가했습니다. 첫 비밀번호는 ${pass} 입니다. 본인에게만 전하고, 로그인한 뒤 바꾸게 해 주세요. 이 창을 닫으면 다시 볼 수 없습니다.`); } catch (x) { fail(x); } });
      kids.push(el('h3', { text: '팀원 추가' }), f);
    }
    kids.push(el('div', { class: 'actions' }, el('button', { type: 'button', text: Store.demo ? '연습 내용 지우기' : '로그아웃', onclick: () => { if (Store.demo) Store.clear(); else Store.logout(); } }))); drawer.replaceChildren(...kids); drawer.hidden = false;
  }

  /* ---------- 탭과 시작 ---------- */
  function switchTo(p) {
    if (p === current) return true;
    if (ed && (dirty() || ed.busy)) { say('저장하거나 취소한 뒤 다른 화면으로 가 주세요.', true); return false; } if (!closeText()) return false;
    if (current === 'main' && mainView.dirty()) { toast('배치를 저장하거나 취소한 뒤 옮겨 주세요.'); return false; }
    close(); works.close(); drawer.hidden = true; current = p; keep = null; tabs(); slots.clear();
    if (p === 'main') { doc = null; frame.removeAttribute('srcdoc'); mainView.show(); } else { $('#main').replaceChildren(); groups.main.clear(); openPage(p); } return true;
  }
  function tabs() { document.querySelectorAll('#pages button').forEach(b => b.toggleAttribute('aria-current', b.dataset.page === current)); $('#stage').hidden = current === 'main'; $('#main').hidden = current !== 'main'; $('#addBtn').hidden = $('#orderBtn').hidden = current !== 'works'; $('#listBtn').hidden = current === 'main'; $('#outBtn').hidden = current !== 'works' || !outs().length; }
  const core = { el, $, toast, apply, register, root: ROOT, ctx: () => ctx(true), based, reload, refresh, workInfo, addWork: () => works.open(null), editWork: t => { const h = [...Store.works.entries()].find(([, w]) => !w.deleted && w.title === t); if (h) works.open(h[0]); }, editor: () => access.editor, closePanel: () => { if (!closeText()) return; if (ed && !dirty() && !ed.busy) close(); else if (ed) say('저장하거나 취소해 주세요.', true); }, hasPanel: () => !!ed || !!tx, dropGroup: g => { groups[g]?.clear(); if (current === g) slots.clear(); }, worksChanged: () => { reload(); refresh(); } };
  works = Works(core); mainView = MainView(core);
  document.querySelectorAll('#pages button').forEach(b => b.addEventListener('click', () => switchTo(b.dataset.page)));
  $('#addBtn').addEventListener('click', () => works.open(null)); $('#orderBtn').addEventListener('click', () => works.openOrder(doc));
  const toggle = (id, name, fn) => $(id).addEventListener('click', () => { if (ed && (dirty() || ed.busy)) { say('저장하거나 취소한 뒤 열어 주세요.', true); return; } if (!closeText()) return; close(); works.close(); if (!drawer.hidden && mode === name) drawer.hidden = true; else fn(); });
  toggle('#changedBtn', 'changed', changedList); toggle('#outBtn', 'outs', outList); toggle('#listBtn', 'list', placeList); toggle('#publishBtn', 'release', releasePanel); toggle('#teamBtn', 'team', () => teamPanel());
  addEventListener('beforeunload', e => { if (mainView.dirty() || dirty() || (tx && tx.rows.some(r => r.now !== r.value))) e.preventDefault(); });

  /* 브라우저가 붙들고 있는 이전 홈페이지 화면을 새것으로 바꾼다. 공개한 뒤에는 올라올 때까지 몇 번 더 한다 */
  const fresh = () => { if (!Store.demo) ['', ...Bake.PAGES.map(Bake.FILE)].forEach(f => fetch(ROOT + f, { cache: 'reload' }).catch(() => {})); };
  const freshSoon = () => [45, 90, 150, 240].forEach(t => setTimeout(fresh, t * 1000));
  async function enter() {
    $('#login').hidden = true; document.body.classList.remove('out'); $('#top').hidden = false; tabs(); await Bake.load(ROOT);
    const a = await Store.start(() => {
      if (!access.ready) return; refresh(); if (ed || tx || !$('#form').hidden || (doc && doc.hidden)) { core.later = true; return; } reload(); if (current === 'main') mainView.refresh('works');
    }, () => notice('저장된 내용을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'));
    access = { ok: a.ok, editor: a.ok, ready: true };
    if (!a.ok) { $('#top').hidden = true; $('#stage').hidden = true; notice('이 계정은 홈페이지 관리에 등록되어 있지 않습니다. 대표에게 추가를 요청해 주세요.'); return; }
    if (Store.demo) notice('연습 모드입니다. 바꾼 내용은 이 브라우저에만 남고 홈페이지에는 반영되지 않습니다.');
    $('#publishBtn').hidden = Store.role !== 'owner'; openPage(current); refresh(); fresh();
  }
  const bad = e => { console.error(e); notice('연결하지 못했습니다. 새로고침해 주세요.'); };
  $('#login').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, m = f.querySelector('.msg'), b = f.querySelector('button'); b.disabled = true; m.hidden = true; try { await Store.login(f.elements.email.value.trim(), f.elements.password.value); f.elements.password.value = ''; enter().catch(bad); } catch (x) { m.textContent = x.status === 400 ? '이메일이나 비밀번호가 맞지 않습니다.' : '로그인하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; m.hidden = false; } b.disabled = false; });
  Store.session().then(on => { if (on) return enter(); $('#login').hidden = false; }).catch(bad);
  window.Admin = { bakeAll };
})();
