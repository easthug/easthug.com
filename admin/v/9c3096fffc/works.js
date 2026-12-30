/* WORKS: 작품 추가와 수정, 위로 올리기, 순서 바꾸기 */
const Works = (core => {
  const { el, $, toast } = core;
  const form = $('#form');
  const fileOf = Bake.fileOf, list = () => Bake.alive(core.ctx());
  const titleOf = li => li.dataset.title || li.dataset.more;
  let draft = null;            // 순서를 바꾸는 중인 상태
  const sort = doc => [['.wk-l', draft && draft.top], ['.wk-m ul', draft && draft.more]].forEach(([q, names]) => { const ul = doc.querySelector(q); if (!ul || !names) return; const by = new Map([...ul.children].map(li => [titleOf(li), li])); names.forEach(n => by.get(n) && ul.append(by.get(n))); });

  /* ---------- 순서 바꾸기 창 ---------- */
  function openOrder(doc) {
    if (!core.editor()) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; }
    core.closePanel(); if (core.hasPanel() || !doc) return;
    $('#drawer').hidden = true;
    const read = sel => [...doc.querySelectorAll(sel + ' > li')].map(titleOf);
    const thumbs = new Map([...doc.querySelectorAll('.wk-l > li')].map(li => { const i = li.querySelector('.wk-p img, .wk-i img'); return [titleOf(li), i ? i.src : '']; }));
    const state = { top: read('.wk-l'), more: read('.wk-m ul') };
    const shown = new Map([...doc.querySelectorAll('.wk-l > li')].map(li => [titleOf(li), li.querySelector('h2')?.textContent.trim()]));
    let tab = 'top', from = null, busy = false, changed = false;
    const preview = () => { changed = true; draft = { top: state.top.slice(), more: state.more.slice() }; sort(doc); };
    function move(i, j) {
      const l = state[tab]; j = Math.max(0, Math.min(l.length - 1, j)); if (i === j) return;
      l.splice(j, 0, l.splice(i, 1)[0]); preview(); draw();
    }
    /* 최근 순: 화면에 적힌 연도가 먼저, 같은 해 안에서는 시작한 날. 날짜를 모르는 작품은 그해 맨 앞 */
    const years = new Map([...doc.querySelectorAll('.wk-l > li, .wk-m ul > li')].map(li => [titleOf(li), ((li.querySelector('.wk-y') || li).textContent.match(/20\d\d/) || [''])[0]]));
    const recent = () => { const D = window.WORK_DATES || {}, key = n => { const y = years.get(n), d = D[n] || ''; return d.slice(0, 4) === y ? d : y + '-99'; }; const was = state[tab], now = was.map((n, i) => [n, key(n), i]).sort((a, b) => a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : a[2] - b[2]).map(v => v[0]); if (now.join('|') === was.join('|')) { toast('이미 최근 순입니다.'); return; } state[tab] = now; preview(); draw(); };
    async function save(reset) {
      if (busy) return; busy = true;
      try {
        await Store.saveOrder(reset ? [] : state.top, reset ? [] : state.more);
        draft = null; onClose = null; close(); core.reload(); toast(reset ? '원래 순서로 되돌렸습니다.' : '순서를 저장했습니다.');
      } catch (e) { busy = false; console.error(e); toast('저장하지 못했습니다. 다시 눌러 주세요.'); }
    }
    function draw() {
      const scroll = form.scrollTop, l = state[tab];
      const btn = (text, label, on, off) => el('button', { type: 'button', text, 'aria-label': label, title: label, disabled: off, onclick: on });
      const items = el('ol', { class: 'order' }, ...l.map((name, i) => {
        const li = el('li', { draggable: 'true' },
          el('em', { text: i + 1 }), tab === 'top' && el('img', { src: thumbs.get(name) || '', alt: '' }), el('span', { text: shown.get(name) || name }),
          btn('⤒', name + ' 맨 위로', () => move(i, 0), !i), btn('↑', name + ' 위로', () => move(i, i - 1), !i), btn('↓', name + ' 아래로', () => move(i, i + 1), i === l.length - 1));
        li.addEventListener('dragstart', e => { from = i; e.dataTransfer.setData('text/plain', name); });
        li.addEventListener('dragover', e => e.preventDefault());
        li.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); if (from != null) move(from, i); from = null; });
        return li;
      }));
      form.replaceChildren(
        el('div', { class: 'ph' }, el('h2', { text: '작품 순서 바꾸기' }), btn('×', '닫기', close)),
        el('div', { class: 'tabs' }, ...[['top', '위 목록'], ['more', 'More works']].map(([id, t]) => el('button', { type: 'button', 'aria-pressed': String(tab === id), text: t, onclick: () => { tab = id; draw(); } }))),
        el('p', { class: 'hint', text: '끌어 옮기거나 화살표를 누르세요. 왼쪽 화면에 바로 보입니다.' }),
        el('button', { type: 'button', class: 'wide', text: '최근 순으로', onclick: recent }),
        items,
        el('div', { class: 'actions sticky' }, btn('원래 순서로', '원래 순서로', () => save(true)), btn('취소', '취소', close), el('button', { type: 'button', class: 'primary', text: '순서 저장', onclick: () => changed ? save(false) : close() })));
      form.scrollTop = scroll;
    }
    form.hidden = false; form.scrollTop = 0; draw();
    onClose = () => { if (draft) { draft = null; core.reload(); } };
  }

  async function remove(id) {
    if (!core.editor()) return;
    const w = Store.works.get(id);
    try { await Store.saveWork(id, Object.assign({}, w, { deleted: true })); toast(w.from === 'more' ? 'More works 목록으로 내렸습니다.' : '삭제했습니다.'); core.worksChanged(); }
    catch (e) { console.error(e); toast('삭제하지 못했습니다. 다시 눌러 주세요.'); }
  }

  /* ---------- 사진 추가와 빼기: 몇 장이든 올릴 수 있다 ---------- */
  function photos(title) {
    if (!core.editor()) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; }
    core.closePanel(); if (core.hasPanel()) return;
    $('#drawer').hidden = true; close();
    let busy = false, note = '', bad = false;
    const src = s => s.asset ? Store.url(s.asset) : core.root + s.file;
    const turn = async (s, on) => { if (busy) return; busy = true; try { await Store.saveHide('shot/' + s.name, on, { work: title, slot: s.name, label: s.label }); note = ''; core.worksChanged(); toast(on ? '사진을 뺐습니다. 아래에서 다시 넣을 수 있습니다.' : '다시 넣었습니다.'); } catch (e) { console.error(e); toast('저장하지 못했습니다. 다시 눌러 주세요.'); } busy = false; draw(); };
    const take = async files => {
      files = [...files]; if (busy || !files.length) return; busy = true; bad = false; const errs = []; let done = 0;
      for (const [i, f] of files.entries()) {
        note = files.length > 1 ? `사진 ${i + 1} / ${files.length} 저장 중…` : '사진 저장 중…'; draw();
        try { const p = await Img.process(f, 'photo'), asset = await Store.upload(p.blob); await Store.write(`work/${title}/more-${(Date.now() + i).toString(36)}${Math.random().toString(36).slice(2, 5).padEnd(3, '0')}`, { page: 'works', work: title, kind: 'photo', label: '추가 사진', original: '' }, { asset, w: p.w, h: p.h, ratio: Math.round(p.w / p.h * 1000) / 1000, fx: 50, fy: 50 }, '사진 추가', null); done++; }
        catch (e) { console.error(e); errs.push(`${f.name}: ${e.code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다.' : e.code === 'unsupported_type' || /[가-힣]/.test(e.message || '') ? e.message : '저장하지 못했습니다. 다시 올려 주세요.'}`); }
      }
      busy = false; bad = !!errs.length; note = errs.join('\n'); if (done) { core.worksChanged(); toast(`사진 ${done}장을 추가했습니다.`); } draw();
    };
    const file = el('input', { type: 'file', accept: 'image/*,.heic,.heif', multiple: true, hidden: true });
    file.addEventListener('change', () => { const l = [...file.files]; file.value = ''; take(l); });
    function draw() {
      if (form.hidden || !form.contains(box)) return; const all = Bake.shots(core.ctx(), title), on = all.filter(s => !s.off), out = all.filter(s => s.off);
      const drop = el('button', { type: 'button', class: 'drop', disabled: busy, onclick: () => file.click() }, el('b', { text: '사진 올리기' }), el('small', { text: '눌러서 고르거나 끌어다 놓으세요. 여러 장도 됩니다.' }));
      drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); }); drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); drop.classList.remove('over'); take(e.dataTransfer.files); });
      box.replaceChildren(...[el('p', { class: 'hint', text: '세 장부터는 옆으로 넘겨 봅니다. 올린 사진은 메인에서 이 작품을 열었을 때도 나옵니다.' }), drop,
        note && el('p', { class: 'msg' + (bad ? ' err' : ''), role: 'status', text: note }),
        el('h3', { text: `지금 사진 ${on.length}` }),
        el('div', { class: 'pics' }, ...on.map(s => el('div', { class: 'pic' }, el('img', { src: src(s), alt: s.label }), el('button', { type: 'button', class: 'del', text: '×', title: '사진 빼기', 'aria-label': s.label + ' 빼기', disabled: busy, onclick: () => turn(s, true) })))),
        out.length && el('h3', { text: `뺀 사진 ${out.length}` }),
        out.length && el('div', { class: 'pics away' }, ...out.map(s => el('button', { type: 'button', class: 'pic', title: '다시 넣기', disabled: busy, onclick: () => turn(s, false) }, el('img', { src: src(s), alt: s.label }), el('span', { text: '다시 넣기' }))))].filter(Boolean));
    }
    const box = el('div'); form.replaceChildren(el('div', { class: 'ph' }, el('h2', { text: title + ' 사진' }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: close })), box, file); form.hidden = false; form.scrollTop = 0; draw();
  }

  let onClose = null;
  function close() { form.hidden = true; form.replaceChildren(); const f = onClose; onClose = null; if (f) f(); }
  function open(id, up) {
    if (!core.editor()) { toast('보기 전용입니다. 편집 권한이 필요합니다.'); return; }
    core.closePanel(); if (core.hasPanel()) return;
    $('#drawer').hidden = true;
    close();
    const known = up && Bake.site.W.find(r => Bake.clean(r[0]) === up.name);
    const w = id ? Store.works.get(id) : up ? { title: up.name, year: up.year, kindKo: up.kindKo, kindEn: up.kindEn, venue: known ? known[3] : '', producer: known ? known[4] : '', role: known ? known[5] : '무대영상디자인', cats: ['p'], onMain: true, from: 'more' } : { year: String(new Date().getFullYear()), kindKo: '뮤지컬', kindEn: 'Musical', role: '무대영상디자인', cats: ['p'], onMain: true };
    const picked = {};
    let busy = false;
    const input = (key, label, attrs = {}) => el('label', { class: 'field' }, el('span', { text: label }), el('input', Object.assign({ name: key, value: w[key] || '', autocomplete: 'off' }, attrs)));
    const cats = Bake.catBoxes(el, '분야 (여러 개 고를 수 있습니다)', w.cats || []);
    const msg = el('p', { class: 'msg err', hidden: true, role: 'alert' });
    const fail = t => { msg.textContent = t; msg.hidden = false; msg.scrollIntoView({ block: 'nearest' }); };
    const drop = (key, label, kind) => {
      const have = up && (Store.records.get(`work/${up.name}/${key}`)?.asset ? Store.url(Store.records.get(`work/${up.name}/${key}`).asset) : fileOf(up.name, key) && core.root + fileOf(up.name, key));
      const info = el('small', { text: have ? '지금 있는 그림을 그대로 씁니다. 바꾸려면 눌러 주세요.' : '눌러서 고르거나 끌어다 놓으세요' }), img = el('img', { alt: '', hidden: !have, src: have || null });
      const file = el('input', { type: 'file', accept: 'image/*,.heic,.heif', hidden: true });
      const take = async f => {
        info.textContent = '이미지를 줄이는 중…';
        try { picked[key] = Object.assign(await Img.process(f, kind), { kind }); img.src = picked[key].url; img.hidden = false; info.textContent = picked[key].warn || `${picked[key].w}×${picked[key].h}`; msg.hidden = true; }
        catch (e) { info.textContent = '다시 골라 주세요'; fail(e.message); }
      };
      file.addEventListener('change', () => file.files[0] && take(file.files[0]));
      const b = el('button', { type: 'button', class: 'drop', onclick: () => file.click() }, el('b', { text: label }), img, info);
      b.addEventListener('dragover', e => { e.preventDefault(); b.classList.add('over'); });
      b.addEventListener('dragleave', () => b.classList.remove('over'));
      b.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); b.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) take(f); });
      return el('div', {}, b, file);
    };
    const submit = el('button', { type: 'submit', class: 'primary', text: id ? '저장' : up ? '위로 올리기' : '작품 추가' });
    const f = el('form', { novalidate: true },
      el('div', { class: 'ph' }, el('h2', { text: id ? '작품 정보 수정' : up ? '위 목록으로 올리기' : '새 작품 추가' }), el('button', { type: 'button', class: 'x', 'aria-label': '닫기', text: '×', onclick: close })),
      input('title', '작품 제목 (꼭 적어 주세요)', { value: w.name || w.title || '' }), input('en', '영문 제목'),
      el('div', { class: 'two' }, input('year', '연도', { inputmode: 'numeric' }), input('kindKo', '구분')), input('kindEn', '구분 (영문)'),
      cats,
      input('venue', '장소'), input('producer', '제작·주최'), input('role', '이스트허그 역할'),
      id ? el('p', { class: 'hint', text: '이미지는 목록의 설정 아이콘으로 바꿉니다.' }) : el('div', { class: 'files' }, drop('poster', '포스터', 'poster'), drop('photo-1', '작품 사진 1', 'photo'), drop('photo-2', '작품 사진 2', 'photo')),
      el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'onMain', checked: !!w.onMain }), document.createTextNode('메인 화면에도 띄우기')),
      msg, el('div', { class: 'actions' }, el('button', { type: 'button', text: '취소', onclick: close }), submit));
    f.addEventListener('submit', async e => {
      e.preventDefault(); if (busy) return;
      const v = k => f.elements[k].value.trim();
      const title = id || up ? w.title : Bake.clean(v('title'));
      const name = id || up ? v('title').replace(/\s+/g, ' ') : ''; if ((id || up) && !name) return fail('작품 제목을 적어 주세요.');
      if (!title) return fail('작품 제목을 적어 주세요.');
      const taken = !id && !up && (Bake.site.rows.some(r => r.name === title) || Bake.site.W.some(r => Bake.clean(r[0]) === title) || list().some(([, x]) => x.title === title));
      if (taken) return fail('같은 제목의 작품이 이미 있습니다. 시즌이나 연도를 붙여 주세요.');
      if (!id && !picked.poster && !picked['photo-1'] && !(up && (fileOf(title, 'poster') || fileOf(title, 'photo-1')))) return fail('포스터나 작품 사진을 한 장 이상 올려 주세요.');
      busy = true; submit.disabled = true; submit.textContent = '저장 중…'; msg.hidden = true;
      const wid = id || 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      try {
        for (const [key, p] of Object.entries(picked)) {
          const name = `work/${title}/${key}`, asset = await Store.upload(p.blob);
          await Store.write(name, { page: 'works', work: title, kind: p.kind, original: '' }, { asset, w: p.w, h: p.h, ratio: Math.round(p.w / p.h * 1000) / 1000, fx: 50, fy: 50 }, '새 작품', await Store.latest(name));
        }
        await Store.saveWork(wid, { title, name: name === title ? '' : name, en: v('en'), year: v('year'), kindKo: v('kindKo'), kindEn: v('kindEn'), venue: v('venue'), producer: v('producer'), role: v('role'), cats: Bake.catPick(f), onMain: f.elements.onMain.checked, deleted: false, from: w.from || '', created: w.created || new Date().toISOString() });
        close(); core.worksChanged(); toast(id ? '저장했습니다.' : up ? '위 목록으로 올렸습니다.' : '작품을 추가했습니다. 목록 맨 위에 있습니다.');
      } catch (err) {
        console.error(err); busy = false; submit.disabled = false; submit.textContent = id ? '저장' : up ? '위로 올리기' : '작품 추가';
        fail(err && err.code === 'quota_exceeded' ? '저장 공간이 가득 찼습니다. 대표에게 알려 주세요.' : '저장하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.');
      }
    });
    form.replaceChildren(f); form.hidden = false;
  }
  return { open, close, openOrder, remove, photos };
});
