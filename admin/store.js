/* 저장소. 표 site_docs 한 줄 = 문서 하나(col, id, data). 사진은 저장 공간 site-images.
   slots: 사진 자리, texts: 문구, works: 추가한 작품, extras: 메인에 더 띄운 그림, layout: 메인 배치와 순서, releases: 공개 기록 */
const Store = (() => {
  const cfg = window.EASTHUG || {}, demo = !cfg.url, BUCKET = 'site-images';
  const records = new Map(), works = new Map(), extras = new Map(), texts = new Map(), hides = new Map(), releases = [], team = new Map();
  let layout = null, order = null, sb = null, me = null, role = null, changed = () => {}, failed = () => {}, seen = '';

  /* ---------- 연습 모드: 이 브라우저에만 저장 ---------- */
  const local = { key: 'easthug-admin-demo', read() { try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch (e) { return this.mem || {}; } }, write(d) { this.mem = d; try { localStorage.setItem(this.key, JSON.stringify(d)); } catch (e) { const x = new Error('full'); x.code = 'quota_exceeded'; throw x; } } };
  const ok = r => { if (r.error) throw r.error; return r.data; };
  const all = async () => demo ? Object.entries(local.read()).filter(([k]) => !k.startsWith('img/')).map(([k, data]) => { const i = k.indexOf('/'); return { col: k.slice(0, i), id: k.slice(i + 1), data }; }) : ok(await sb.from('site_docs').select('col,id,data').limit(5000));
  const get = async (col, id) => demo ? local.read()[col + '/' + id] || null : (ok(await sb.from('site_docs').select('data').eq('col', col).eq('id', id).maybeSingle()) || {}).data || null;
  const set = async (col, id, data) => { if (demo) { const d = local.read(); d[col + '/' + id] = data; local.write(d); } else ok(await sb.from('site_docs').upsert({ col, id, data })); };

  async function pull() {
    const rows = await all(), sig = JSON.stringify(rows.map(r => [r.col, r.id, r.data.at]).sort()); if (sig === seen) return; const first = !seen; seen = sig; const mine = !first && rows.every(r => { const m = { slots: records, works, extras, texts }[r.col], k = r.col === 'slots' ? r.data.slot : r.col === 'texts' ? r.data.key : r.id, h = r.col === 'layout' ? (r.id === 'main' ? layout : r.id === 'order' ? order : hides.get(r.data.key)) : m ? m.get(k) : releases.find(x => x.id === r.id); return h && h.at === r.data.at; });
    [records, works, extras, texts, hides].forEach(m => m.clear()); layout = order = null; releases.length = 0;
    rows.forEach(({ col, id, data: v }) => { if (col === 'slots' && v.slot) records.set(v.slot, v); else if (col === 'works' && v.title) works.set(id, v); else if (col === 'extras' && v.asset) extras.set(id, v); else if (col === 'texts' && v.key) texts.set(v.key, v); else if (col === 'layout') { if (id === 'main') layout = v; else if (id === 'order') order = v; else if (v.key) hides.set(v.key, v); } else if (col === 'releases') releases.push({ id, ...v }); });
    releases.sort((a, b) => String(b.at).localeCompare(String(a.at))); if (!mine) changed();
  }
  async function members() { team.clear(); if (demo) { team.set('demo', { name: '연습', role: 'owner', email: '' }); return; } ok(await sb.from('members').select('user_id,name,role,email')).forEach(m => team.set(m.user_id, m)); }
  async function start(onChange, onError) {
    changed = onChange; failed = onError; await members(); role = (team.get(me) || {}).role || null; if (!role) return { ok: false };
    await pull(); setInterval(() => { if (!document.hidden) pull().catch(failed); }, 12000); addEventListener('focus', () => pull().catch(failed)); return { ok: true };
  }
  /* ---------- 로그인 ---------- */
  async function session() { if (demo) { me = 'demo'; return true; } sb = sb || supabase.createClient(cfg.url, cfg.key); const s = (await sb.auth.getSession()).data.session; me = s ? s.user.id : null; return !!me; }
  async function login(email, password) { const d = ok(await sb.auth.signInWithPassword({ email, password })); me = d.user.id; }
  const logout = async () => { if (!demo) await sb.auth.signOut(); location.reload(); };
  const password = async p => { ok(await sb.auth.updateUser({ password: p })); };

  /* ---------- 저장 ---------- */
  const id = s => 's' + Bake.hash(s) + '-' + s.length, now = () => new Date().toISOString();
  const snap = r => ({ asset: r?.asset ?? null, w: r?.w ?? null, h: r?.h ?? null, ratio: r?.ratio ?? null, fx: r?.fx ?? 50, fy: r?.fy ?? 50, moved: !!r?.moved, by: r?.by ?? null, at: r?.at ?? null });
  const latest = slot => get('slots', id(slot));
  async function write(slot, meta, state, action, before) { const at = now(), rec = { slot, ...meta, ...state, by: me, at, prev: snap(before), history: [...(before?.history || []), { by: me, at, action }].slice(-20) }; await set('slots', id(slot), rec); records.set(slot, rec); return rec; }
  async function saveText(key, meta, value) { const b = await get('texts', id(key)), at = now(), rec = { key, ...meta, value, by: me, at, prev: b ? { value: b.value, by: b.by, at: b.at } : null }; await set('texts', id(key), rec); texts.set(key, rec); return rec; }
  const latestText = key => get('texts', id(key));
  async function saveWork(k, data) { const rec = { ...data, by: me, at: now() }; await set('works', k, rec); works.set(k, rec); }
  async function saveExtra(k, data) { const rec = { ...data, by: me, at: now() }; await set('extras', k, rec); extras.set(k, rec); }
  async function saveLayout(items, baseAt) { const b = await get('layout', 'main'); if ((b?.at || null) !== baseAt) { layout = b; return false; } const rec = { items, by: me, at: now(), prev: b ? { items: b.items, by: b.by, at: b.at } : { items: {}, by: null, at: null } }; await set('layout', 'main', rec); layout = rec; return true; }
  async function saveOrder(top, more) { const rec = { top, more, by: me, at: now() }; await set('layout', 'order', rec); order = rec; }
  /* 뺀 것: 지우지 않고 '뺌' 표시만 한다. key = main/<자리 이름>, mainwork/<작품>, works/<작품> */
  async function saveHide(key, on, meta) { const rec = { ...(hides.get(key) || {}), ...meta, key, on, by: me, at: now() }; await set('layout', 'hide-' + id(key), rec); hides.set(key, rec); }
  const hidden = key => !!hides.get(key)?.on;
  async function upload(blob) {
    const name = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
    if (demo) { const u = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }); const d = local.read(); d['img/' + name] = u; local.write(d); return name; }
    ok(await sb.storage.from(BUCKET).upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })); return name;
  }
  const url = a => demo ? local.read()['img/' + a] || Bake.BLANK : `${cfg.url}/storage/v1/object/public/${BUCKET}/${a}`;

  /* ---------- 공개와 팀원: 서버 함수 site ---------- */
  async function call(body) { const r = await sb.functions.invoke('site', { body }); if (r.error) { let m = ''; try { m = (await r.error.context.json()).error; } catch (e) {} throw new Error(m || r.error.message); } return r.data; }
  async function publish(pages, assets, note) { if (demo) { const at = now(); await set('releases', at.replace(/\W/g, ''), { at, by: me, note, demo: true }); await pull(); return { demo: true }; } const d = await call({ action: 'publish', pages, assets, note }); await pull(); return d; }
  const rollback = async id => { if (demo) return { demo: true }; const d = await call({ action: 'rollback', id }); await pull(); return d; };
  const clear = () => { try { localStorage.removeItem(local.key); } catch (e) {} location.reload(); };
  const teamCall = async body => { if (demo) throw new Error('연습 모드에서는 팀원을 바꿀 수 없습니다.'); await call(body); await members(); };
  const names = async ids => Object.fromEntries([...new Set(ids.filter(Boolean))].map(i => [i, (team.get(i) || {}).name || '팀원']));
  const isChanged = r => Bake.moved(r);
  return { demo, records, works, extras, texts, hides, hidden, saveHide, releases, team, get layout() { return layout; }, get order() { return order; }, get me() { return me; }, get role() { return role; }, session, login, logout, password, start, pull, latest, write, latestText, saveText, saveWork, saveExtra, saveLayout, saveOrder, upload, url, publish, rollback, clear, teamCall, names, isChanged };
})();
