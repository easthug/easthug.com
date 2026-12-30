/* 메인 탭: 작품별 이미지, 첫 화면 배치, 실제 화면 보기 */
const MainView = (core => {
  const { el, $, toast } = core;
  const root = $('#main');
  const SCREEN = { pc: { w: 1440, h: 900, F: 940 }, phone: { w: 390, h: 844, F: 600 } };
  let mode = 'images', device = 'pc', draft = null, baseAt = null, sel = null, filter = '', busy = false;

  const added = () => [...Store.works.values()].filter(w => !w.deleted);
  const saved = () => (Store.layout && Store.layout.items) || {};
  const items = () => draft || saved();
  const dirty = () => draft !== null;
  const extras = () => [...Store.extras.entries()].filter(([, x]) => !x.deleted);
  const composed = () => Bake.compose(core.ctx(), items());

  function show() {
    const tab = (id, text) => el('button', { type: 'button', 'aria-pressed': String(mode === id), text, onclick: () => { core.closePanel(); if (core.hasPanel()) return; mode = id; show(); } });
    const bar = el('div', { class: 'bar' }, tab('images', '작품 이미지'), tab('layout', '첫 화면 배치'), tab('screen', '실제 화면 보기'));
    const body = el('div', { class: 'body' });
    root.replaceChildren(bar, body);
    core.dropGroup('main');
    if (mode === 'images') images(body); else if (mode === 'layout') board(bar, body); else screen(body);
  }

  /* ---------- 작품별 격자 ---------- */
  function images(body) {
    const s = Bake.mainSlots(), groups = new Map();
    const push = (work, slot) => { if (!groups.has(work)) groups.set(work, []); groups.get(work).push(slot); };
    const isExtra = x => !!x.extra, info = x => ({ work: x.work, label: x.label, slot: x.name });
    s.posters.concat(s.photos).forEach(x => push(x.work, x));
    added().filter(w => w.onMain).forEach(w => ['poster', 'photo-1', 'photo-2'].forEach((k, n) => push(w.title, { work: w.title, name: `work/${w.title}/${k}`, kind: n ? 'photo' : 'poster', label: n ? '작품 사진 ' + n : '포스터', file: '' })));
    Bake.mores(core.ctx()).forEach(r => groups.has(r.work) && push(r.work, { work: r.work, name: r.slot, kind: 'photo', label: '추가 사진', file: '' }));
    groups.forEach((l, k) => groups.set(k, l.filter(x => !Store.hidden('shot/' + x.name))));
    extras().forEach(([id, e]) => push(e.work, { work: e.work, name: 'extra/' + id, extra: id, kind: 'poster', label: '추가한 이미지', src: Store.url(e.asset) }));
    const out = [...groups.keys()].filter(w => Store.hidden('mainwork/' + w));
    const grid = el('div', { class: 'grid' });
    const search = el('input', { type: 'search', placeholder: '작품 이름 찾기', 'aria-label': '작품 이름 찾기', value: filter, oninput: e => { filter = e.target.value; grid.querySelectorAll('.card').forEach(c => c.hidden = !c.dataset.name.includes(filter.trim().toLowerCase())); } });
    const can = core.editor();
    body.append(el('div', { class: 'tools' }, el('div', {}, el('button', { type: 'button', class: 'add', text: '+ 작품 추가', disabled: !can, onclick: () => core.addWork() }), el('button', { type: 'button', class: 'add', text: '+ 이미지 추가', disabled: !can, onclick: () => addExtra() }))), el('p', { class: 'hint', text: '이미지의 ×를 누르면 메인에서만 빠지고, 톱니바퀴로 바꾼 이미지는 WORKS에도 함께 바뀝니다.' }), search, grid);
    const hide = async (key, on, meta, done) => { try { await Store.saveHide(key, on, meta); core.refresh(); redraw(); toast(done); } catch (e) { console.error(e); toast('저장하지 못했습니다. 다시 눌러 주세요.'); } };
    const redraw = () => { const y = body.scrollTop; show(); const b = root.querySelector('.body'); if (b) b.scrollTop = y; };
    groups.forEach((list, work) => {
      const thumbs = el('div', { class: 'thumbs' });
      list.sort((a, b) => (a.kind === 'poster' ? 0 : 1) - (b.kind === 'poster' ? 0 : 1) || a.name.localeCompare(b.name, 'ko', { numeric: true }));
      if (out.includes(work)) return;
      const away = list.filter(x => Store.hidden('main/' + x.name)), base = Bake.site.W.some(w => Bake.clean(w[0]) === work); list = list.filter(x => !away.includes(x));
      list.forEach(x => {
        const img = el('img', { alt: `${work} ${x.label}`, loading: 'lazy' });
        const box = el('div', { class: 'tile ' + x.kind }, img);
        thumbs.append(box);
        const empty = !(base && x.kind === 'poster') && !x.src && !x.file && !Store.records.get(x.name)?.asset;
        if (can && !empty) box.append(el('button', { type: 'button', class: 'del', text: '×', title: '메인에서 빼기', 'aria-label': `${work} ${x.label} 메인에서 빼기`, onclick: () => { core.closePanel(); if (core.hasPanel()) return; if (isExtra(x)) takeOut(x, redraw); else hide('main/' + x.name, true, info(x), '메인에서 뺐습니다. 아래 "뺀 이미지"를 누르면 되돌릴 수 있습니다.'); } }));
        if (isExtra(x)) { img.src = x.src; return; }
        core.register('main', img, box, { name: x.name, work, kind: x.kind, label: x.label, file: x.file ? core.root + x.file : '', store: x.file });
      });
      const card = el('div', { class: 'card' }, el('h3', { text: work }), thumbs, el('div', { class: 'acts' }, can && el('button', { type: 'button', class: 'mini', text: '+ 이미지', onclick: () => addExtra(work) }), Bake.site.W.some(w => Bake.clean(w[0]) === work) ? el('button', { type: 'button', class: 'mini', text: '정보 고치기', onclick: () => core.workInfo(work) }) : added().some(w => w.title === work) && el('button', { type: 'button', class: 'mini', text: '정보 고치기', onclick: () => core.editWork(work) }), can && el('button', { type: 'button', class: 'mini', text: '작품 빼기', onclick: () => { core.closePanel(); if (!core.hasPanel()) hide('mainwork/' + work, true, { work, label: '작품 전체' }, '메인에서 뺐습니다. 맨 아래에서 다시 넣을 수 있습니다.'); } })),
        away.length && el('details', { class: 'away' }, el('summary', { text: `뺀 이미지 ${away.length}` }), el('div', { class: 'thumbs' }, ...away.map(x => el('button', { type: 'button', class: 'back', title: '다시 넣기', onclick: () => hide('main/' + x.name, false, info(x), '다시 넣었습니다.') }, el('img', { src: Store.records.get(x.name)?.asset ? Store.url(Store.records.get(x.name).asset) : x.file ? core.root + x.file : Bake.BLANK, alt: x.label, loading: 'lazy' }), el('span', { text: '다시 넣기' }))))));
      card.dataset.name = work.toLowerCase(); card.hidden = !card.dataset.name.includes(filter.trim().toLowerCase());
      grid.append(card);
    });
    if (out.length) body.append(el('div', { class: 'outs' }, el('h3', { text: `메인에서 뺀 작품 ${out.length}` }), ...out.map(w => el('div', { class: 'rel' }, el('span', { text: w }), can && el('button', { type: 'button', class: 'mini', text: '다시 넣기', onclick: () => hide('mainwork/' + w, false, { work: w, label: '작품 전체' }, '다시 넣었습니다.') })))));
    core.apply();
  }

  /* ---------- 첫 화면 배치 ---------- */
  const place = (p, S) => {
    const d = p.pos.d, k = S.F / d, x = device === 'pc' ? p.pos.x : p.pos.px, y = device === 'pc' ? p.pos.y : p.pos.py;
    const w = (device === 'pc' ? 268 : p.pos.pw) * k;
    return { cx: S.w / 2 + x * k, cy: S.h / 2 - y * k, w, h: w / p.ratio, k };
  };
  const light = d => { const t = Math.max(0, Math.min(1, (d - 1450) / 1550)); return 1 - .6 * t * (2 - t); };
  const round = n => Math.round(n);
  function change(p, pos) {
    if (!draft) { draft = JSON.parse(JSON.stringify(saved())); baseAt = (Store.layout && Store.layout.at) || null; }
    Object.assign(p.pos, pos);
    const same = Object.keys(p.base).every(k => round(p.pos[k]) === round(p.base[k]));
    if (same) delete draft[p.name]; else draft[p.name] = Object.fromEntries(Object.keys(p.base).map(k => [k, round(p.pos[k])]));
  }
  // 앞뒤로 옮겨도 첫 화면에서 보이는 위치는 그대로 두고 크기만 바뀐다
  function depth(p, d) {
    const nd = Math.max(900, Math.min(3200, d)), r = nd / p.pos.d;
    change(p, { d: nd, x: p.pos.x * r, y: p.pos.y * r, px: p.pos.px * r, py: p.pos.py * r, pw: p.pos.pw * r });
  }
  function board(bar, body) {
    const S = SCREEN[device], c = composed();
    const tools = el('div', { class: 'tools' });
    const stage = el('div', { class: 'stage' }), world = el('div', { class: 'world' });
    stage.append(world);
    bar.append(el('button', { type: 'button', class: 'add', text: '+ 이미지 추가', onclick: () => addExtra() }), el('span', { class: 'sp' }),
      ...[['pc', '컴퓨터'], ['phone', '폰']].map(([id, t]) => el('button', { type: 'button', 'aria-pressed': String(device === id), text: t, onclick: () => { device = id; show(); } })));
    body.classList.add('fixed');
    body.append(tools, stage);
    // 첫 화면 밖의 포스터까지 보이도록 전체 범위를 잡는다
    const all = c.posters.map(p => place(p, S));
    const minX = Math.min(0, ...all.map(a => a.cx - a.w / 2)), maxX = Math.max(S.w, ...all.map(a => a.cx + a.w / 2));
    const minY = Math.min(-40, ...all.map(a => a.cy - a.h / 2)), maxY = Math.max(S.h, ...all.map(a => a.cy + a.h / 2));
    let z = 1;
    const fit = () => {
      z = Math.min((stage.clientWidth - 16) / (maxX - minX), (stage.clientHeight - 16) / (maxY - minY)) || .2;
      world.style.cssText = `width:${(maxX - minX) * z}px;height:${(maxY - minY) * z}px`;
      frame.style.cssText = `left:${-minX * z}px;top:${-minY * z}px;width:${S.w * z}px;height:${S.h * z}px`;
      logo.style.cssText = `left:${(S.w / 2 - 128 - minX) * z}px;top:${(S.h / 2 - 32 - minY) * z}px;width:${256 * z}px;height:${64 * z}px`;
      c.posters.forEach(draw);
    };
    const frame = el('div', { class: 'first' }, el('span', { text: '처음 보이는 화면' })), logo = el('div', { class: 'logo' });
    world.append(frame, logo);
    const nodes = new Map();
    function draw(p) {
      const a = place(p, S), n = nodes.get(p.name);
      n.style.cssText = `left:${(a.cx - a.w / 2 - minX) * z}px;top:${(a.cy - a.h / 2 - minY) * z}px;width:${a.w * z}px;height:${a.h * z}px;z-index:${5000 - round(p.pos.d)}`;
      n.firstChild.style.filter = `brightness(${light(p.pos.d)})`;
      n.classList.toggle('sel', sel === p.name);
      n.classList.toggle('moved', !!items()[p.name]);
    }
    function controls() {
      const p = c.posters.find(x => x.name === sel);
      const state = el('span', { class: 'state', text: dirty() ? '저장하지 않은 변경이 있습니다' : '' });
      const act = core.editor() && !busy;
      const last = Store.layout && Store.layout.prev;
      const right = [state,
        el('button', { type: 'button', text: '취소', disabled: !dirty(), onclick: () => { draft = null; show(); } }),
        el('button', { type: 'button', class: 'primary', text: busy ? '저장 중…' : '배치 저장', disabled: !dirty() || !act, onclick: () => commit(draft, '배치를 저장했습니다.') }),
        el('button', { type: 'button', text: '저장 전 배치로', disabled: !last || dirty() || !act, onclick: () => commit(last.items, '바로 전 배치로 되돌렸습니다.') }),
        el('button', { type: 'button', text: '원래 배치로', disabled: !Object.keys(saved()).length || dirty() || !act, onclick: () => commit({}, '원래 배치로 되돌렸습니다.') })];
      const left = p ? [
        el('strong', { text: p.work }),
        el('label', {}, document.createTextNode(device === 'pc' ? '뒤' : '작게'), el('input', { type: 'range', 'aria-label': device === 'pc' ? '앞뒤 위치' : '크기', min: device === 'pc' ? 0 : 80, max: device === 'pc' ? 2300 : 500, value: device === 'pc' ? 3200 - p.pos.d : p.pos.pw, disabled: !core.editor(), oninput: e => { if (device === 'pc') depth(p, 3200 - +e.target.value); else change(p, { pw: +e.target.value }); draw(p); mark(); } }), document.createTextNode(device === 'pc' ? '앞' : '크게')),
        el('button', { type: 'button', class: 'take', text: '메인에서 빼기', disabled: !core.editor(), onclick: e => { const b = e.currentTarget; if (b.textContent === '메인에서 빼기') { b.textContent = '한 번 더 누르면 빠집니다'; setTimeout(() => b.textContent = '메인에서 빼기', 4000); } else takeOut(p); } }),
        el('button', { type: 'button', text: '이 포스터만 원래 자리', disabled: !items()[p.name] || !core.editor(), onclick: () => { change(p, Object.assign({}, p.base)); show(); } })
      ].filter(Boolean) : [el('span', { class: 'hint', text: core.editor() ? '포스터를 끌어 옮기세요. 누르면 앞뒤(크기)를 조절할 수 있습니다.' : '보기 전용입니다.' })];
      tools.replaceChildren(el('div', {}, ...left), el('div', {}, ...right));
    }
    // 슬라이더를 끄는 동안에는 도구 줄을 다시 만들지 않는다
    function mark() {
      const s = tools.querySelector('.state'); if (s) s.textContent = dirty() ? '저장하지 않은 변경이 있습니다' : '';
      tools.querySelectorAll('button').forEach(b => { if (['취소', '배치 저장', '이 포스터만 원래 자리'].includes(b.textContent)) b.disabled = !core.editor() || (b.textContent !== '이 포스터만 원래 자리' && !dirty()); });
    }
    c.posters.forEach(p => {
      const inner = p.src ? el('img', { src: p.src.startsWith('a/') ? core.root + p.src : p.src, alt: p.work, draggable: 'false', loading: 'lazy' }) : el('i', { style: `background:${p.color}` });
      const n = el('div', { class: 'poster', tabindex: '0', title: p.work, 'aria-label': p.work }, inner);
      nodes.set(p.name, n); world.append(n);
      let start = null;
      const select = () => { sel = p.name; c.posters.forEach(draw); controls(); };
      const move = (dx, dy) => { const k = S.F / p.pos.d; change(p, device === 'pc' ? { x: p.pos.x + dx / k, y: p.pos.y - dy / k } : { px: p.pos.px + dx / k, py: p.pos.py - dy / k }); draw(p); mark(); };
      n.addEventListener('pointerdown', e => { e.preventDefault(); n.focus({ preventScroll: true }); select(); if (!core.editor()) return; start = { x: e.clientX, y: e.clientY }; try { n.setPointerCapture(e.pointerId); } catch (x) {} });
      n.addEventListener('pointermove', e => { if (!start) return; const dx = (e.clientX - start.x) / z, dy = (e.clientY - start.y) / z; if (!dx && !dy) return; start = { x: e.clientX, y: e.clientY }; move(dx, dy); });
      n.addEventListener('pointerup', () => start = null); n.addEventListener('pointercancel', () => start = null);
      n.addEventListener('keydown', e => { const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (k && core.editor()) { e.preventDefault(); if (sel !== p.name) select(); move(...k); } });
    });
    controls(); fit();
    if (window.ResizeObserver) { let w = stage.clientWidth, h = stage.clientHeight; new ResizeObserver(() => { if (stage.clientWidth !== w || stage.clientHeight !== h) { w = stage.clientWidth; h = stage.clientHeight; fit(); } }).observe(stage); }
  }
  async function takeOut(p, then) {
    try {
      if (p.extra) await Store.saveExtra(p.extra, Object.assign({}, Store.extras.get(p.extra), { deleted: true }));
      else { const name = p.stand || p.name; await Store.saveHide('main/' + name, true, { work: p.work, slot: name, label: /photo-(\d+)$/.test(name) ? '작품 사진 ' + name.split('-').pop() : '포스터' }); }
      if (draft) { delete draft[p.name]; if (!Object.keys(draft).length && !Object.keys(saved()).length) draft = null; }
      sel = null; core.refresh(); toast('메인에서 뺐습니다.'); (then || show)();
    } catch (e) { console.error(e); toast('빼지 못했습니다. 다시 눌러 주세요.'); }
  }
  /* 새 그림을 골라 첫 화면에 더 놓는다. 여러 장을 한 번에 고를 수 있다. */
  function addExtra(preset) {
    const inBoard = mode === 'layout'; preset = typeof preset === 'string' ? preset : '';
    if (!core.editor()) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; }
    const form = $('#form'), picked = [];
    let busy = false;
    const close = () => { form.hidden = true; form.replaceChildren(); };
    const names = [...new Set(Bake.site.W.map(w => Bake.clean(w[0])).concat(added().map(w => w.title)))].sort((a, b) => a.localeCompare(b, 'ko'));
    const work = el('input', { list: 'worknames', autocomplete: 'off', placeholder: '이름을 고르거나 새로 적기', value: preset });
    const kind = ['poster', 'photo'].map((k, i) => el('input', { type: 'radio', name: 'kind', value: k, checked: !i }));
    const shots = el('div', { class: 'shots' }), msg = el('p', { class: 'msg', hidden: true, role: 'status' });
    const say = (t, err) => { msg.textContent = t; msg.hidden = !t; msg.className = 'msg' + (err ? ' err' : ''); };
    const file = el('input', { type: 'file', accept: 'image/*,.heic,.heif', multiple: true, hidden: true });
    const take = async files => {
      const k = kind[0].checked ? 'poster' : 'photo';
      for (const f of files) {
        say('이미지를 줄이는 중…');
        try { const p = await Img.process(f, k); picked.push(p); shots.append(el('img', { src: p.url, alt: '' })); say(p.warn); }
        catch (e) { say(e.message, true); }
      }
    };
    file.addEventListener('change', () => take([...file.files]));
    const drop = el('button', { type: 'button', class: 'drop', onclick: () => file.click() }, el('b', { text: '그림 고르기' }), el('small', { text: '눌러서 고르거나 끌어다 놓으세요. 여러 장도 됩니다.' }));
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); drop.classList.remove('over'); take([...e.dataTransfer.files]); });
    const submit = el('button', { type: 'button', class: 'primary', text: '메인에 추가', onclick: async () => {
      if (busy) return;
      const name = Bake.clean(work.value);
      if (!name) return say('어느 작품의 그림인지 적어 주세요.', true);
      if (!picked.length) return say('그림을 한 장 이상 골라 주세요.', true);
      busy = true; submit.disabled = true; say('저장 중…');
      try {
        let last = '';
        while (picked.length) {
          const p = picked[0], id = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          // 화면 안쪽, 가운데 로고를 피한 자리
          const a = (Store.extras.size + 1) * 2.39996, x = Math.round(Math.cos(a) * 750), y = Math.round(Math.sin(a) * 430);
          await Store.saveExtra(id, { work: name, asset: await Store.upload(p.blob), w: p.w, h: p.h, ratio: Math.round(p.w / p.h * 1000) / 1000, x, y, deleted: false });
          picked.shift(); last = id;
        }
        if (Store.hidden('mainwork/' + name)) await Store.saveHide('mainwork/' + name, false, {});
        close(); core.refresh(); if (inBoard) sel = 'extra/' + last; const b = root.querySelector('.body'), y = b ? b.scrollTop : 0; show(); if (!inBoard) root.querySelector('.body').scrollTop = y; toast(inBoard ? '추가했습니다. 끌어서 자리를 잡고 배치를 저장하세요.' : '추가했습니다. 자리는 "첫 화면 배치"에서 옮길 수 있습니다.');
      } catch (e) {
        console.error(e); busy = false; submit.disabled = false;
        say(e && e.code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다. 대표에게 알려 주세요.' : '저장하지 못했습니다. 다시 눌러 주세요.', true);
      }
    } });
    $('#drawer').hidden = true; core.closePanel(); if (core.hasPanel()) return;
    form.replaceChildren(
      el('div', { class: 'ph' }, el('h2', { text: '메인에 이미지 추가' }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: close })),
      el('label', { class: 'field' }, el('span', { text: '어느 작품인가요' }), work), el('datalist', { id: 'worknames' }, ...names.map(n => el('option', { value: n }))),
      el('fieldset', {}, el('legend', { text: '종류' }), el('label', { class: 'check' }, kind[0], document.createTextNode('포스터')), el('label', { class: 'check' }, kind[1], document.createTextNode('공연 사진'))),
      drop, file, shots, msg,
      el('div', { class: 'actions' }, el('button', { type: 'button', text: '취소', onclick: close }), submit));
    form.hidden = false;
  }
  async function commit(next, done) {
    if (busy || !core.editor()) return;
    const base = draft ? baseAt : (Store.layout && Store.layout.at) || null;
    busy = true;
    try {
      const ok = await Store.saveLayout(JSON.parse(JSON.stringify(next)), base);
      if (ok) { draft = null; toast(done); }
      else { baseAt = (Store.layout && Store.layout.at) || null; toast('그 사이 다른 사람이 배치를 저장했습니다. 내 변경으로 덮어쓰려면 한 번 더 저장해 주세요.'); }
    } catch (e) { console.error(e); toast('저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
    busy = false; show();
  }

  /* ---------- 실제 화면 보기 ---------- */
  function screen(body) {
    body.classList.add('fixed');
    const note = el('p', { class: 'hint', text: dirty() ? '저장하지 않은 배치를 미리 보여줍니다.' : '저장된 이미지와 배치로 보여줍니다. 화면을 끌면 주변을 둘러볼 수 있습니다.' });
    const f = el('iframe', { class: 'live', title: '홈페이지 메인 화면 미리보기' });
    try { sessionStorage.setItem('easthug-back', '1'); } catch (e) {}   // 로고 화면을 건너뛰고 포스터부터 보여준다
    f.addEventListener('load', () => { try { f.contentDocument.addEventListener('click', e => { if (e.target.closest && e.target.closest('a[href]')) { e.preventDefault(); toast('관리 화면에서는 이동하지 않습니다.'); } }, true); } catch (e) {} });
    f.srcdoc = core.based(Bake.page('main', { ...core.ctx(), items: items() }));
    body.append(note, f);
  }

  // 다른 사람이 저장했을 때: 편집 중이 아닌 화면만 새로 그린다
  function refresh(kind) {
    if (root.hidden) return;
    if (mode === 'layout' && !dirty() && !busy) show();
    else if (mode === 'images') show();
    else if (mode === 'layout' && kind === 'extras' && !busy) show();
  }
  return { show, refresh, dirty, addExtra };
});
