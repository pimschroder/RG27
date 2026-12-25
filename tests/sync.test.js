// Synchronisatietest: draait de echte sync-code uit app.js en merge.js op
// nagebootste telefoons, met een nep-database (met versienummer) en een nep-live-kanaal.
// Gebruik: node tests/sync.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const appSrc = fs.readFileSync(path.join(root, 'app', 'app.js'), 'utf8');
const mergeSrc = fs.readFileSync(path.join(root, 'app', 'merge.js'), 'utf8');
const syncBlock = appSrc.slice(0, appSrc.indexOf('// ── AUDIO STAGEBOX DATA'));
const storeBlock = appSrc.slice(appSrc.indexOf('const SK = '), appSrc.indexOf('function save(d, changedKey){'));

const clone = o => JSON.parse(JSON.stringify(o));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if(!ok) failed++; };

function world(){ return { db: { data: {}, version: 0 }, phones: [], writes: 0 }; }

function phone(w, name){
  const p = { name, online: true, h: {}, L: {}, D: {}, ls: {}, visible: true };
  const el = () => ({ style:{}, classList:{ add(){}, remove(){}, toggle(){} }, appendChild(){}, querySelectorAll:()=>[], querySelector:()=>null, remove(){} });
  const net = async () => { await sleep(3 + Math.random() * 6); if(!p.online) throw new Error('offline'); };
  const query = (table) => {
    const st = { op: 'select', filters: {} };
    const q = {
      select(){ return q; }, single(){ st.single = true; return q; }, abortSignal(){ return q; },
      eq(k, v){ st.filters[k] = v; return q; },
      update(v){ st.op = 'update'; st.val = clone(v); return q; },
      then(a, b){
        return (async () => {
          try{ await net(); }catch(e){ return { data: null, error: e }; }
          if(st.op === 'update'){
            if(st.filters.version !== w.db.version) return { data: [], error: null };
            w.db = { data: st.val.data, version: st.val.version }; w.writes++;
            return { data: [{ version: w.db.version }], error: null };
          }
          return { data: clone(w.db), error: null };
        })().then(a, b);
      }
    };
    return q;
  };
  const channel = () => {
    const ch = {
      on(t, f, cb){ p.h[f.event] = cb; return ch; },
      subscribe(cb){ setTimeout(() => cb('SUBSCRIBED'), 1); return ch; },
      send(m){
        if(p.online) for(const x of w.phones) if(x !== p && x.online){
          const payload = clone(m.payload);
          setTimeout(() => x.h[m.event]?.({ payload }), 2 + Math.random() * 4);
        }
        return Promise.resolve();
      }
    };
    return ch;
  };
  const win = { addEventListener(n, f){ p.L[n] = f; }, getCurrentUser: () => name };
  const ctx = {
    window: win, console: { ...console, warn(){} }, setTimeout, clearTimeout, setInterval, clearInterval, AbortController,
    document: { addEventListener(n, f){ p.D[n] = f; }, get visibilityState(){ return p.visible ? 'visible' : 'hidden'; }, getElementById: () => null, createElement: el, querySelector: () => null, querySelectorAll: () => [], body: el() },
    navigator: { get onLine(){ return p.online; } },
    localStorage: { getItem: k => p.ls[k] ?? null, setItem: (k, v) => { p.ls[k] = String(v); }, removeItem: k => { delete p.ls[k]; } },
    sessionStorage: { getItem: () => null, setItem(){}, removeItem(){} },
    supabase: { createClient: () => ({
      auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }), onAuthStateChange(){} },
      realtime: { setAuth(){} }, from: query, channel, rpc: async () => ({ data: [], error: null })
    }) },
    seedDefaultUsers(){}, updateLastUpdateLabel(){}
  };
  vm.createContext(ctx);
  vm.runInContext(mergeSrc, ctx);
  ctx.RGMerge = ctx.window.RGMerge;
  vm.runInContext(syncBlock + '\n' + storeBlock + `
    function save(d){ d._lastUpdate = Date.now(); _localSaveRaw(d); if(window.pushToSupabase) window.pushToSupabase(); }
    this.load = load; this.save = save; this._localSaveRaw = _localSaveRaw;`, ctx);
  p.ctx = ctx;
  p.data = () => ctx.load();
  p.start = async () => { w.phones.push(p); await win.initSupabase('u', 'k'); await sleep(60); };
  p.edit = f => { const d = ctx.load(); f(d); ctx.save(d); };
  p.goOffline = () => { p.online = false; };
  p.goOnline = async () => { p.online = true; await p.L.online?.(); };
  p.hide = () => { p.visible = false; p.D.visibilitychange?.(); };
  p.show = async () => { p.visible = true; await p.D.visibilitychange?.(); };
  return p;
}

const row = (c, u) => c ? { checked: true, status: 'OK', ts: Date.now(), user: u } : { checked: false, status: '', ts: null, user: null };
const setCam = (sk, cam, r, c, u) => d => { d[sk] = d[sk] || {}; d[sk][cam] = d[sk][cam] || {}; d[sk][cam][r] = row(c, u); };
const camOn = (d, sk, cam, r) => !!d?.[sk]?.[cam]?.[r]?.checked;
const settle = () => sleep(900);

async function scenario(name, fn){
  const w = world();
  try{ await fn(w); }catch(e){ check(name + ' (fout: ' + e.message + ')', false); }
}

(async () => {
  await scenario('vinken', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(setCam('pc', 'cam1', 'FIBERS', true, 'A')); await settle();
    check('1 vinkje komt aan bij collega', camOn(B.data(), 'pc', 'cam1', 'FIBERS'));
    check('1 vinkje staat in database', camOn(w.db.data, 'pc', 'cam1', 'FIBERS'));
    A.edit(setCam('pc', 'cam1', 'FIBERS', false)); await settle();
    check('2 uitvinken komt aan bij collega', !camOn(B.data(), 'pc', 'cam1', 'FIBERS'));
    B.edit(setCam('sl', 'cam1', 'FIBERS', true, 'B')); await settle();
    check('2 uitvinken blijft uit als collega daarna opslaat', !camOn(w.db.data, 'pc', 'cam1', 'FIBERS') && camOn(w.db.data, 'sl', 'cam1', 'FIBERS'));
  });

  await scenario('gemist bericht', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    B.goOffline(); A.edit(setCam('pc', 'cam1', 'FIBERS', true, 'A')); await settle();
    B.online = true;                       // terug zonder online-melding: bericht gemist
    B.edit(setCam('sl', 'cam2', 'SMPTE', true, 'B')); await settle();
    check('3 collega miste een update en slaat op: werk blijft staan', camOn(w.db.data, 'pc', 'cam1', 'FIBERS') && camOn(w.db.data, 'sl', 'cam2', 'SMPTE'));
    check('3 collega krijgt de gemiste update alsnog binnen', camOn(B.data(), 'pc', 'cam1', 'FIBERS'));
  });

  await scenario('gemist uitvinken', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(setCam('pc', 'cam3', 'CAMERA', true, 'A')); await settle();
    B.goOffline(); A.edit(setCam('pc', 'cam3', 'CAMERA', false)); await settle();
    B.online = true; B.edit(setCam('sm', 'cam1', 'FIBERS', true, 'B')); await settle();
    check('4 uitvinken gemist door collega: komt niet terug', !camOn(w.db.data, 'pc', 'cam3', 'CAMERA') && !camOn(B.data(), 'pc', 'cam3', 'CAMERA'));
  });

  await scenario('offline', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    B.goOffline();
    A.edit(setCam('pc', 'cam1', 'FIBERS', true, 'A'));
    B.edit(setCam('sl', 'cam2', 'SMPTE', true, 'B'));
    B.edit(d => { d.comm_sl = { '305': { MIC: true, MIC_ts: Date.now(), MIC_user: 'B' } }; });
    await settle(); await B.goOnline(); await settle();
    check('5 offline gewerkt en terug: alles van beiden bewaard', camOn(w.db.data, 'pc', 'cam1', 'FIBERS') && camOn(w.db.data, 'sl', 'cam2', 'SMPTE') && w.db.data.comm_sl?.['305']?.MIC === true);
    check('5 beide telefoons zien alles', camOn(A.data(), 'sl', 'cam2', 'SMPTE') && camOn(B.data(), 'pc', 'cam1', 'FIBERS'));
  });

  await scenario('tegelijk', async w => {
    const ps = ['A', 'B', 'C', 'D'].map(n => phone(w, n)); for(const p of ps) await p.start();
    for(let round = 0; round < 5; round++){
      ps.forEach((p, i) => p.edit(setCam('pc', 'cam' + (i + 1), 'R' + round, true, p.name)));
      await sleep(15);
    }
    await sleep(2500);
    let all = true, seen = true;
    ps.forEach((p, i) => { for(let r = 0; r < 5; r++){ all = all && camOn(w.db.data, 'pc', 'cam' + (i + 1), 'R' + r); } });
    ps.forEach(q => ps.forEach((p, i) => { seen = seen && camOn(q.data(), 'pc', 'cam' + (i + 1), 'R4'); }));
    check('6 vier mensen tegelijk, 20 vinkjes: alles in database', all);
    check('6 iedereen ziet alle vinkjes', seen);
  });

  await scenario('overdrachten', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    B.goOffline();
    A.edit(d => { d._overdrachten = d._overdrachten || []; d._overdrachten.push({ id: 1, verslag: 'A', ts: Date.now(), todo: [] }); });
    B.edit(d => { d._overdrachten = d._overdrachten || []; d._overdrachten.push({ id: 2, verslag: 'B', ts: Date.now(), todo: [] }); });
    await settle(); await B.goOnline(); await settle();
    const ids = (w.db.data._overdrachten || []).map(e => e.id).sort();
    check('7 twee overdrachten tegelijk: beide bewaard', ids.join() === '1,2');
  });

  await scenario('reset', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(setCam('c14', 'cam1', 'FIBERS', true, 'A')); await settle();
    B.goOffline();
    A.edit(d => { delete d.c14; d._courtResets = { ...(d._courtResets || {}), c14: Date.now() }; }); await settle();
    B.online = true; B.edit(setCam('pc', 'cam9', 'FIBERS', true, 'B')); await settle();
    check('8 court gereset: oude vinkjes komen niet terug via collega', !camOn(w.db.data, 'c14', 'cam1', 'FIBERS') && !camOn(B.data(), 'c14', 'cam1', 'FIBERS'));
  });

  await scenario('cam checklist', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(d => { d.camck_pc = { 'PC.01': { CAM: { v: true, user: 'A', ts: Date.now() } } }; }); await settle();
    B.goOffline(); A.edit(d => { d.camck_pc['PC.01'].CAM = false; }); await settle();
    B.online = true; B.edit(d => { d.camck_pc['PC.01'].CCU = { v: true, user: 'B', ts: Date.now() }; }); await settle();
    const c = w.db.data.camck_pc?.['PC.01'] || {};
    check('9 CAM checklist: uitzetten blijft uit, ander vakje blijft aan', c.CAM === false && c.CCU?.v === true);
  });

  await scenario('notitie', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(d => { d.gal_MCR = { 0: { checked: true, ts: Date.now(), user: 'A' } }; }); await settle();
    B.edit(d => { d.gal_MCR[0].note = 'kabel los'; }); await settle();
    check('10 notitie komt aan en vinkje blijft', A.data().gal_MCR?.[0]?.note === 'kabel los' && w.db.data.gal_MCR?.[0]?.checked === true);
  });

  await scenario('apparaatstatus', async w => {
    const A = phone(w, 'A'); await A.start();
    A.edit(d => { d.loggedIn = true; d.loginTs = 1; d.gal_FFT = { 0: { checked: true, ts: Date.now() } }; }); await settle();
    check('11 loginstatus gaat niet naar de database', !('loggedIn' in w.db.data) && !('loginTs' in w.db.data));
  });

  await scenario('prep', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    A.edit(d => { d.prep_items = { a1: { text: 'Kabels', checked: false, created: 1 }, a2: { text: 'Tape', checked: false, created: 2 } }; }); await settle();
    B.goOffline();
    A.edit(d => { delete d.prep_items.a2; });
    B.edit(d => { d.prep_items.a1.checked = true; d.prep_items.a1.ts = Date.now(); d.prep_notes = { n1: { text: 'Badges', created: 3 } }; });
    await settle(); await B.goOnline(); await settle();
    const it = w.db.data.prep_items || {};
    check('12 Prep: verwijderd item blijft weg, vinkje en note van collega blijven', !it.a2 && it.a1?.checked === true && w.db.data.prep_notes?.n1?.text === 'Badges' && !B.data().prep_items?.a2);
  });

  await scenario('terug in beeld', async w => {
    const A = phone(w, 'A'), B = phone(w, 'B'); await A.start(); await B.start();
    B.hide(); B.goOffline();                       // telefoon op slot, live-verbinding weg
    A.edit(setCam('pc', 'cam2', 'SMPTE', true, 'A')); await settle();
    B.online = true;                               // netwerk terug, maar live-bericht is gemist
    await B.show(); await sleep(120);              // app weer in beeld, zelf niets gedaan
    check('13 app terug in beeld: gemiste update staat er meteen', camOn(B.data(), 'pc', 'cam2', 'SMPTE'));
  });

  console.log(failed ? `\n${failed} test(s) mislukt` : '\nAlle tests geslaagd');
  process.exit(failed ? 1 : 0);
})();
