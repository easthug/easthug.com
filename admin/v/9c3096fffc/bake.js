/* 바탕 화면(base/*.html)에 저장된 사진·문구·작품·배치를 얹어 완성된 페이지를 만든다.
   관리자 화면의 미리보기와 실제 공개가 같은 함수를 쓰므로, 보이는 그대로 공개된다. */
const Bake = (() => {
  const PAGES = ['main', 'menu', 'nav', 'about', 'works', 'research', 'ksana', 'contact'];
  const FILE = p => p === 'main' ? 'index.html' : p + '.html';
  const clean = t => String(t).trim().replace(/\s+/g, ' ').replace(/\//g, '-');
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const base = {}, titles = new Map();
  async function load(root) {
    await Promise.all(PAGES.map(async p => { const r = await fetch(root + 'base/' + p + '.html', { cache: 'no-cache' }); if (!r.ok) throw new Error(p); base[p] = await r.text(); }));
    readWorks(); readMain(); titles.clear(); runs(parse(base.works).querySelector('x-dc'), 'works').filter(r => r.el.matches('.wk-t h2')).forEach(r => titles.set(clean(r.text), r));
  }
  const parse = html => new DOMParser().parseFromString(html, 'text/html');
  const print = d => '<!doctype html>\n' + d.documentElement.outerHTML + '\n';
  const hash = s => { let a = 0x811c9dc5, b = 0x1000193; for (const c of s) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 0x01000193) >>> 0; b = Math.imul(b ^ n, 0x5bd1e995) >>> 0; } return a.toString(36) + b.toString(36); };

  /* ---------- 바탕 화면 읽기 ---------- */
  const site = { rows: [], more: [], cats: [], W: [], M: [], D: [], MP: [], MH: [], PL: [], span: {} };
  const file = src => (src || '').replace(/^a\//, '');
  function readWorks() {
    const d = parse(base.works);
    site.rows = [...d.querySelectorAll('.wk-r')].map(li => ({ cats: [...li.dataset.k], name: clean(li.querySelector('h2').textContent), poster: file(li.querySelector('.wk-p img')?.getAttribute('src')), photos: [...li.querySelectorAll('.wk-i img')].map(i => file(i.getAttribute('src'))) }));
    site.more = [...d.querySelectorAll('.wk-m li')].map(li => { const s = li.querySelectorAll(':scope > span'), en = s[1]?.querySelector('em'); return { name: moreName(li), kindEn: en ? en.textContent : '', kindKo: s[1] ? s[1].firstChild.textContent.trim() : '', year: s[2] ? s[2].textContent.trim() : '' }; });
    site.cats = [...d.querySelectorAll('.wk-f button[data-f]')].filter(b => b.dataset.f !== 'all').map(b => ({ id: b.dataset.f, label: b.getAttribute('aria-label') || b.textContent, en: b.textContent }));
  }
  const moreName = li => { const s = li.querySelector(':scope > span').cloneNode(true); s.querySelectorAll('small').forEach(n => n.remove()); return clean(s.textContent); };
  function readArray(src, name) {
    const m = new RegExp('(?:const |, )' + name + ' = \\[').exec(src); if (!m) throw new Error(name + ' 배열 없음');
    const start = m.index + m[0].length - 1; let depth = 0, q = null;
    for (let j = start; j < src.length; j++) { const c = src[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; } if (c === '[') depth++; else if (c === ']' && !--depth) return { value: Function('return ' + src.slice(start, j + 1))(), start, end: j + 1 }; }
    throw new Error(name + ' 배열이 닫히지 않음');
  }
  const ARR = ['W', 'M', 'D', 'MP', 'MH', 'PL'];
  function readMain() { ARR.forEach(k => { site[k] = readArray(base.main, k).value; }); }

  /* 메인의 각 포스터·사진이 WORKS의 어느 자리와 같은지 파일 이름으로 잇는다 */
  function mainSlots() {
    const rowOf = new Map(site.rows.map(r => [r.name, r])), used = {};
    const name = (wi, src, kind) => {
      const work = clean(site.W[wi][0]), row = rowOf.get(work);
      if (kind === 'poster') { const n = used[work + 'p'] = (used[work + 'p'] || 0) + 1; return { work, kind, name: `work/${work}/poster${n > 1 ? '-' + n : ''}`, label: n > 1 ? '포스터 ' + n : '포스터' }; }
      let n = row ? row.photos.indexOf(src) + 1 : 0; if (!n) { used[work] = (used[work] || (row ? row.photos.length : 0)) + 1; n = used[work]; }
      return { work, kind, name: `work/${work}/photo-${n}`, label: '작품 사진 ' + n };
    };
    return { posters: site.M.map((m, i) => ({ ...name(m[0], m[1], 'poster'), i, file: m[1] ? 'a/' + m[1] : '', ratio: m[2], color: m[3] })), photos: site.D.map((m, i) => ({ ...name(m[0], m[1], 'photo'), i, file: 'a/' + m[1], ratio: m[2] })) };
  }
  const fileOf = (title, key) => { const s = mainSlots(), hit = s.posters.concat(s.photos).find(x => x.name === `work/${title}/${key}`); if (hit) return hit.file; const r = site.rows.find(x => x.name === title); const f = r && (key === 'poster' ? r.poster : r.photos[+key.split('-')[1] - 1]); return f ? 'a/' + f : ''; };
  const alive = x => [...x.works.entries()].filter(([, w]) => !w.deleted).sort((a, b) => String(b[1].created).localeCompare(String(a[1].created)));

  /* 분야: 한 작품이 여러 분야에 들어갈 수 있다. 고친 것은 작품 정보(w/<작품>)의 cats에 남는다 */
  const catsOf = (x, row) => { const m = x.texts.get('w/' + row.name); return m && m.value && m.value.cats || row.cats; };
  const catText = c => site.cats.filter(k => c.includes(k.id)).map(k => k.label).join(', ') || '분야 없음';
  const catBoxes = (el, title, on) => el('fieldset', { class: 'cats' }, el('legend', { text: title }), ...site.cats.map(c => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'cat', value: c.id, checked: on.includes(c.id) }), el('span', { text: c.label }), el('small', { text: c.en }))));
  const catPick = f => [...f.querySelectorAll('[name=cat]:checked')].map(c => c.value);
  const off = (x, key) => !!x.hides?.get(key)?.on;
  /* 더 올린 사진: 자리 이름이 work/<작품>/more-<시각> 이고, 올린 차례대로 놓인다. 뺀 사진은 shot/<자리> 표시로 남는다 */
  const mores = (x, title) => [...x.records.values()].filter(r => r.asset && /\/more-[a-z0-9]+$/.test(r.slot) && (!title || r.work === title)).sort((a, b) => a.slot < b.slot ? -1 : 1);
  function shots(x, title) {
    const row = site.rows.find(r => r.name === title), n = row ? row.photos.length : 2, out = [];
    for (let k = 1; k <= n; k++) { const name = `work/${title}/photo-${k}`, r = x.records.get(name), f = row ? 'a/' + row.photos[k - 1] : fileOf(title, 'photo-' + k); if (f || (r && r.asset)) out.push({ name, label: '작품 사진 ' + k, file: f, asset: r && r.asset }); }
    mores(x, title).forEach(r => out.push({ name: r.slot, label: '추가 사진', file: '', asset: r.asset })); return out.map(s => ({ ...s, off: off(x, 'shot/' + s.name) }));
  }
  function compose(x, items) {
    const S = mainSlots(), W = site.W.map(w => w.slice()), MP = site.MP.map(p => p.slice()), MH = site.MH.map(p => p.slice()), PL = site.PL.map(p => p.slice()), rec = n => x.records.get(n), own = r => r && r.asset;
    // WORKS에서 고친 제목과, 메인에서 고친 작품 정보
    W.forEach((w, i) => { const t = titles.get(clean(site.W[i][0])), e = t && x.texts.get(t.key), m = x.texts.get('w/' + clean(site.W[i][0])); if (e && e.value && e.original === t.text) { w[0] = e.value.replace(/\s*\n\s*/g, ' '); w[1] = e.value; } if (m && m.value) [2, 3, 4, 5].forEach(k => { if (m.value[k] != null) w[k] = m.value[k]; }); });
    const src = s => own(rec(s.name)) ? x.url(rec(s.name).asset) : s.file, ratio = s => own(rec(s.name)) && rec(s.name).ratio || s.ratio;
    const M = site.M.map((m, i) => [m[0], src(S.posters[i]), ratio(S.posters[i]), ...m.slice(3)]), D = site.D.map((m, i) => [m[0], src(S.photos[i]), ratio(S.photos[i])]);
    const names = S.photos.map(s => s.name), posters = S.posters.map(s => ({ name: s.name, work: s.work, i: s.i, color: s.color }));
    alive(x).map(([, w]) => w).filter(w => w.onMain).forEach((w, k) => {
      const p0 = rec(`work/${w.title}/poster`); let wi = site.W.findIndex(r => clean(r[0]) === w.title);
      if (wi < 0) { wi = W.length; W.push([w.title, w.title, `${w.year}, ${w.kindKo || ''}`, w.venue || '', w.producer || '', w.role || '']); }
      const has = n => S.posters.concat(S.photos).some(s => s.name === n);
      if (own(p0) && !has(`work/${w.title}/poster`)) { const a = k * 2.39996 + .6, X = Math.round(Math.cos(a) * 900), Y = Math.round(Math.sin(a) * 520); posters.push({ name: `work/${w.title}/poster`, work: w.title, i: M.length, color: '' }); M.push([wi, x.url(p0.asset), p0.ratio || .707, '', X, Y, 1600, X, Y]); MP.push([Math.round(Math.cos(a) * 700), Math.round(Math.sin(a) * 1200), 230]); }
      [1, 2].forEach(n => { const p = rec(`work/${w.title}/photo-${n}`); if (!own(p) || has(`work/${w.title}/photo-${n}`)) return; const j = D.length; names[j] = `work/${w.title}/photo-${n}`; D.push([wi, x.url(p.asset), p.ratio || 1.5]); if (!PL[j]) PL[j] = [((j * 733) % 3600) - 1800, ((j * 419) % 2000) - 1000, 3500 + ((j * 271) % 3000), 480]; if (!MH[j]) MH[j] = [((j * 531) % 1200) - 600, ((j * 397) % 1500) - 750, 380]; });
    });
    [...x.extras.entries()].filter(([, e]) => !e.deleted).forEach(([id, e]) => { let wi = site.W.findIndex(r => clean(r[0]) === e.work); if (wi < 0) wi = W.findIndex(r => clean(r[0]) === e.work); if (wi < 0) { wi = W.length; W.push([e.work, e.work, '', '', '', '']); } posters.push({ name: 'extra/' + id, work: e.work, i: M.length, color: '', extra: id }); M.push([wi, x.url(e.asset), e.ratio || 1, '', e.x, e.y, 1600, e.x, e.y]); MP.push([Math.round(e.x * .4), Math.round(e.y * 1.6), 230]); });
    mores(x).forEach(r => { if (off(x, 'shot/' + r.slot)) return; let wi = site.W.findIndex(w => clean(w[0]) === r.work); if (wi < 0) wi = W.findIndex(w => clean(w[0]) === r.work); if (wi < 0 || !M.some(m => m[0] === wi)) return; const j = D.length; names[j] = r.slot; D.push([wi, x.url(r.asset), r.ratio || 1.5]); PL[j] = PL[j] || [((j * 733) % 3600) - 1800, ((j * 419) % 2000) - 1000, 3500 + ((j * 271) % 3000), 480]; MH[j] = MH[j] || [((j * 531) % 1200) - 600, ((j * 397) % 1500) - 750, 380]; });
    posters.forEach(p => { const m = M[p.i], q = MP[p.i] || [0, 0, 230]; p.ratio = m[2]; p.src = m[1]; p.base = { x: m[4], y: m[5], d: m[6], px: q[0], py: q[1], pw: q[2] }; p.pos = { ...p.base, ...(items[p.name] || {}) }; m[4] = p.pos.x; m[5] = p.pos.y; m[6] = p.pos.d; MP[p.i] = [p.pos.px, p.pos.py, p.pos.pw]; });
    // 메인에서 뺀 그림을 걷어낸다. 포스터만 빠진 작품은 남은 사진이 그 자리를 대신한다(누를 자리가 있어야 작품이 열린다)
    const title = wi => clean(site.W[wi]?.[0] ?? W[wi][0]), gone = (wi, name) => off(x, 'main/' + name) || off(x, 'shot/' + name) || off(x, 'mainwork/' + title(wi));
    const kd = D.map((d, j) => j).filter(j => !gone(D[j][0], names[j])), live = [], seen = new Set();
    posters.forEach(p => { if (!gone(M[p.i][0], p.name)) { live.push(p); seen.add(M[p.i][0]); } });
    posters.forEach(p => { const m = M[p.i], j = seen.has(m[0]) ? -1 : kd.find(k => D[k][0] === m[0]) ?? -1; if (j < 0) return; seen.add(m[0]); m[1] = p.src = D[j][1]; m[2] = p.ratio = D[j][2]; m[3] = ''; p.stand = names[j]; live.push(p); });
    live.sort((a, b) => a.i - b.i); const km = live.map(p => p.i); live.forEach((p, n) => { p.i = n; });
    // 보이는 제목만 바꾼 작품(자리를 찾는 이름은 그대로 둔다)
    const says = new Map(alive(x).filter(([, w]) => w.name).map(([, w]) => [w.title, w.name])); W.forEach((w, i) => { const n = says.get(title(i)); if (n) { w[0] = n; w[1] = n; } });
    const pick = (a, k) => k.map(i => a[i]);
    return { W, M: pick(M, km), D: pick(D, kd), MP: pick(MP, km), MH: pick(MH, kd), PL: pick(PL, kd), posters: live };
  }

  /* ---------- 문구: 글자와 줄바꿈, 기울임이 이어진 한 덩어리가 한 자리 ---------- */
  const SKIP = 'script,style,svg,helmet,title,[data-mail],[data-h],[data-b],[data-say],.nv1,.adm';
  const plainI = n => n.nodeType === 1 && /^(I|EM)$/.test(n.tagName) && !n.attributes.length && [...n.childNodes].every(c => c.nodeType === 3);
  const inline = n => n.nodeType === 3 || (n.nodeType === 1 && n.tagName === 'BR') || plainI(n);
  const ser = g => g.map(n => n.nodeType === 3 ? n.data.replace(/\s+/g, ' ') : n.tagName === 'BR' ? '\n' : '*' + n.textContent + '*').join('').replace(/ *\n */g, '\n').trim();
  function area(el, page) { if (el.closest('footer.s4,footer.en .ef,.tix')) return 'common'; if (page === 'main' && el.closest('[data-piece]')) return 'menu'; return page; }
  function runs(root, page) {
    const out = [], seen = {};
    (function walk(el) {
      if (el.matches(SKIP)) return; let g = [];
      const flush = () => { const t = ser(g); if (g.length && /[\p{L}\p{N}]/u.test(t) && !t.includes('{{')) { const a = area(el, page), k = a + '/' + hash(t), n = seen[k] = (seen[k] || 0) + 1; out.push({ el, nodes: g, text: t, key: 't/' + k + (n > 1 && a !== 'common' ? '-' + n : '') }); } g = []; };
      [...el.childNodes].forEach(n => { if (n.nodeType === 8) return; if (inline(n)) g.push(n); else { flush(); if (n.nodeType === 1) walk(n); } }); flush();
    })(root);
    return out;
  }
  function fill(run, value) {
    const d = run.el.ownerDocument, f = d.createDocumentFragment(), a = /^\s/.test(run.nodes[0].data || '') ? ' ' : '', last = run.nodes[run.nodes.length - 1], z = /\s$/.test(last.data || '') ? ' ' : ''; if (a) f.append(a);
    String(value).split('\n').forEach((line, i) => { if (i) f.append(d.createElement('br')); line.split(/(\*[^*]+\*)/).forEach(p => { if (!p) return; if (/^\*[^*]+\*$/.test(p)) { const e = d.createElement('i'); e.textContent = p.slice(1, -1); f.append(e); } else f.append(p); }); });
    if (z) f.append(z); run.nodes[0].before(f); run.nodes.forEach(n => n.remove());
  }

  /* ---------- 사진 자리 ---------- */
  const bgFile = v => (/url\(\s*["']?(?:\.\/)?(a\/[^"')]+)/.exec(v || '') || [])[1] || '';
  function images(root, page) {
    const count = {}, out = [];
    root.querySelectorAll('img[src],[style*="url("]').forEach(n => {
      if (n.closest('.ld-s,.ld-m')) return; const im = n.tagName === 'IMG', f = im ? n.getAttribute('src').replace(/^\.\//, '') : bgFile(n.getAttribute('style')); if (!/^a\/.+\.(jpe?g|webp|png)$/i.test(f) || (page === 'ksana' && /png$/i.test(f))) return;
      const row = n.closest('.wk-r'); let s;
      if (row) { const work = clean(row.querySelector('h2').textContent), poster = !!n.closest('.wk-p'), k = work + (poster ? 'p' : 'i'), c = count[k] = (count[k] || 0) + 1; s = { name: `work/${work}/${poster ? 'poster' : 'photo-' + c}`, work, kind: poster ? 'poster' : 'photo', label: poster ? '포스터' : '작품 사진 ' + c }; }
      else { const a = page === 'main' ? 'menu' : page, c = count[a] = (count[a] || 0) + 1; s = { name: a + '/' + String(c).padStart(2, '0'), work: '', kind: 'photo', label: n.dataset.t || n.getAttribute('alt') || n.closest('figure[aria-label],[role=img][aria-label]')?.getAttribute('aria-label') || '사진 ' + c, positional: true }; }
      out.push({ ...s, node: n, bg: !im, file: f });
    });
    return out;
  }
  /* 사진에 붙은 제목: 사진 위 이름표, 넘겨 보는 작품의 제목, WORKS 작품 제목. 사진 창에서 같이 고친다 */
  function linkTitles(T, I) {
    const of = (n, label) => { const r = n && T.find(r => r.el === n); return r && { key: r.key, original: r.text, label }; };
    I.forEach(s => {
      const n = s.node, row = n.closest('.wk-r'), sl = n.closest('.sl'); let l = [];
      if (row) l = [of(row.querySelector('.wk-t h2'), '작품 제목'), of(row.querySelector('.wk-t > p[lang=en]'), '작품 제목 (영문)')];
      else if (sl) l = [of(sl.querySelector('h3'), '사진 제목')];
      else if (!n.dataset.t) { let h = n.parentElement, t = []; for (let k = 0; k < 4 && h && !t.length; k++, h = h.parentElement) t = [...h.children].filter(c => c.matches('.tg')); l = [of(n.matches('.ab-cv') ? t.find(c => c.matches('.r')) : t[0], '사진 제목')]; }
      s.links = l.filter(Boolean);
    });
  }
  const workLinks = work => { const r = titles.get(work); return r ? [{ key: r.key, original: r.text, label: '작품 제목' }] : []; };
  const moved = r => !!r && (!!r.asset || !!r.moved || r.fx !== 50 || r.fy !== 50);
  const use = (x, s) => { const r = x.records.get(s.name); return r && s.positional && r.original && r.original !== s.file ? null : r; };
  function putImage(x, s) {
    const r = use(x, s), n = s.node, fig = n.closest('.lk-s > figure'), r0 = fig ? parseFloat(fig.style.aspectRatio) || 1.6 : 0;
    // 옆으로 넘기는 그림 띠는 높이만 같다. 새로 올린 그림은 제 비율대로 폭이 정해진다
    if (fig && r && r.asset && r.ratio) fig.style.aspectRatio = String(r.ratio);
    const pos0 = s.bg ? n.style.backgroundPosition : n.style.objectPosition;
    if (moved(r)) {
      if (s.bg) { if (r.asset) n.style.backgroundImage = `url("${x.url(r.asset)}")`; n.style.backgroundPosition = `${r.fx}% ${r.fy}%`; }
      else { if (r.asset) { n.setAttribute('src', x.url(r.asset)); n.removeAttribute('width'); n.removeAttribute('height'); } n.style.objectPosition = `${r.fx}% ${r.fy}%`; }
    }
    if (n.dataset.t) { const c = x.texts.get('c/' + s.name); if (c && c.value) n.dataset.t = c.value; }
    if (x.mark) { n.dataset.img = s.name; n.dataset.imgInfo = JSON.stringify({ work: s.work, kind: s.kind, label: s.label, file: s.file, bg: s.bg, positional: !!s.positional, pos0, cap: n.dataset.t || '', r0, links: s.links || [] }); }
  }

  /* ---------- WORKS 목록 ---------- */
  function worksPage(d, x) {
    const ul = d.querySelector('.wk-l'), mu = d.querySelector('.wk-m ul'), template = [...ul.children].find(li => li.querySelector('.wk-p img') && li.querySelectorAll('.wk-i').length === 2).cloneNode(true);
    const name = new Map(); [...ul.children].forEach((li, i) => name.set(li, clean(li.querySelector('h2').textContent))); [...mu.children].forEach(li => { name.set(li, moreName(li)); if (x.mark) li.dataset.more = moreName(li); });
    return () => {
      const list = alive(x), up = new Set(list.map(([, w]) => w.title)), node = (tag, text, at = {}) => { const n = d.createElement(tag); n.textContent = text || ''; Object.entries(at).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
      [...mu.children].forEach(li => { if (up.has(name.get(li)) || off(x, 'works/' + name.get(li))) li.remove(); }); [...ul.children].forEach(li => { if (off(x, 'works/' + name.get(li))) return li.remove(); const r = site.rows.find(r => r.name === name.get(li)); if (r) li.dataset.k = catsOf(x, r).join(''); });
      const strip = (li, title) => {
        const g = li.querySelector('.wk-x'), old = [...g.querySelectorAll('.wk-i')];
        mores(x, title).forEach((r, n) => { if (off(x, 'shot/' + r.slot)) return; const b = template.querySelector('.wk-i').cloneNode(true), i = b.querySelector('img'); b.querySelectorAll('[data-img]').forEach(q => { delete q.dataset.img; }); ['style', 'width', 'height'].forEach(k => i.removeAttribute(k)); i.setAttribute('loading', 'lazy'); i.setAttribute('decoding', 'async'); i.setAttribute('alt', `${title} 작품 사진 ${old.length + n + 1}`); putImage(x, { name: r.slot, node: i, work: title, kind: 'photo', label: '추가 사진', file: '' }); g.append(b); });
        old.forEach((b, n) => { if (off(x, `shot/work/${title}/photo-${n + 1}`)) b.remove(); });
      };
      const added = list.map(([id, w]) => {
        const li = template.cloneNode(true); li.dataset.k = (w.cats || []).join(''); if (x.mark) li.dataset.work = id;
        li.querySelectorAll('[data-txt],[data-img]').forEach(n => { delete n.dataset.txt; delete n.dataset.img; });
        ['.wk-p img', '.wk-i:not(.wk-2) img', '.wk-2 img'].forEach((q, n) => { const i = li.querySelector(q), key = ['poster', 'photo-1', 'photo-2'][n], f = fileOf(w.title, key), r = x.records.get(`work/${w.title}/${key}`); if (!i) return; i.removeAttribute('style'); i.setAttribute('alt', `${w.name || w.title} ${n ? '작품 사진 ' + n : '포스터'}`); i.setAttribute('src', f || BLANK); putImage(x, { name: `work/${w.title}/${key}`, node: i, work: w.title, kind: n ? 'photo' : 'poster', label: n ? '작품 사진 ' + n : '포스터', file: f }); if (!f && !(r && r.asset) && !x.mark) (n ? i.closest('.wk-i') : i).remove(); });
        const y = node('p', '', { class: 'wk-y' }); y.append(node('span', w.year), node('span', w.kindKo), node('span', w.kindEn, { lang: 'en' })); li.querySelector('.wk-t').replaceChildren(node('h2', w.name || w.title), ...(w.en ? [node('p', w.en, { lang: 'en' })] : []), y); name.set(li, w.title); return li; });
      [...ul.children].forEach(li => strip(li, name.get(li))); added.forEach(li => strip(li, name.get(li)));
      ul.prepend(...added);
      [[ul, x.order?.top], [mu, x.order?.more]].forEach(([box, names]) => { if (!names || !names.length) return; const now = [...box.children], by = new Map(now.map(li => [name.get(li), li])), want = names.map(n => by.get(n)).filter(Boolean); now.forEach((li, i) => { if (want.includes(li)) return; if (added.includes(li)) want.unshift(li); else want.splice(i ? want.indexOf(now[i - 1]) + 1 : 0, 0, li); }); want.forEach(li => box.append(li)); });
      if (x.mark) [...ul.children].forEach(li => { li.dataset.title = name.get(li); });
    };
  }

  /* x = { records, works, extras, texts, layout, order, url(asset), mark, items } */
  function page(p, x) {
    const d = parse(base[p]), root = d.querySelector('x-dc') || d.body, finish = p === 'works' ? worksPage(d, x) : null;
    const T = runs(root, p), I = images(root, p);
    linkTitles(T, I);
    T.forEach(r => { const t = x.texts.get(r.key); if (x.mark) { r.el.dataset.txt = ((r.el.dataset.txt || '') + ' ' + r.key).trim(); } if (t && t.value != null && t.original === r.text) fill(r, t.value); });
    I.forEach(s => {
      putImage(x, s); const r = use(x, s), l = s.links[0]; if (s.work || !l || !r || !r.asset) return;
      const t = x.texts.get(l.key), v = (t && t.original === l.original && t.value != null ? t.value : l.original).replace(/\s*\n\s*/g, ' '), q = s.node.closest('[role=img][aria-label]'); if (s.node.hasAttribute('alt')) s.node.setAttribute('alt', v); else if (q) q.setAttribute('aria-label', v);
    });
    if (finish) finish();
    let out = print(d);
    if (p === 'main') { const c = compose(x, x.items || x.layout?.items || {}); ARR.map(k => [k, readArray(out, k)]).sort((a, b) => b[1].start - a[1].start).forEach(([k, r]) => { out = out.slice(0, r.start) + JSON.stringify(c[k]).replace(/</g, '\\u003c') + out.slice(r.end); }); if (!out.includes("const B = 'a/'")) throw new Error('메인의 그림 경로 자리를 찾지 못했습니다'); out = out.replace("const B = 'a/'", "const B = ''"); }
    return out;
  }
  /* 열려 있는 화면의 글을 바로 바꾼다 */
  function patch(el, key, value) {
    const i = (el.dataset.txt || '').split(' ').indexOf(key); if (i < 0) return; const G = []; let g = [];
    [...el.childNodes].forEach(n => { if (n.nodeType === 8) return; if (inline(n)) g.push(n); else { G.push(g); g = []; } }); G.push(g);
    const hit = G.filter(x => x.length && /[\p{L}\p{N}]/u.test(ser(x)))[i]; if (hit) fill({ el, nodes: hit }, value);
  }
  /* 편집 창에서 쓸, 각 문구 자리의 원래 글 */
  const originals = p => new Map(runs(parse(base[p]).querySelector('x-dc'), p).map(r => [r.key, r.text]));
  return { PAGES, FILE, off, mores, shots, catsOf, catText, catBoxes, catPick, workLinks, patch, hash, moved, BLANK, load, page, compose, mainSlots, originals, fileOf, alive, site, clean, base };
})();
