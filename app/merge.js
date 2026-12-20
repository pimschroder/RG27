// ── Samenvoegen van de gedeelde data ─────────────────────────────
// Elk "record" (een vinkje, een notitie, een lijst) krijgt in _mt het tijdstip van
// de laatste wijziging. Bij samenvoegen wint per record de nieuwste wijziging.
// Ook uitvinken en verwijderen krijgen een tijdstip, zodat ze niet terugkomen.
(function(root){
  const SEP = '\u001f';
  // Niet per record bijgehouden: apparaat-gebonden of met een eigen samenvoegregel
  const SPECIAL = new Set(['_lastUpdate','loggedIn','loginTs','_mt','_resetTs','_courtResets','_overdrachten','_accessRequests']);
  const DEVICE  = ['loggedIn','loginTs'];

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  function stable(v){
    if(Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if(isObj(v)) return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }

  // Record = waarde zonder geneste objecten (scalar, lijst, of object met alleen scalars)
  function records(data){
    const out = {};
    const walk = (v, path) => {
      if(isObj(v)){
        const keys = Object.keys(v);
        if(keys.length === 0) return;
        if(keys.some(k => isObj(v[k]))){ keys.forEach(k => walk(v[k], path + SEP + k)); return; }
      }
      if(v !== undefined) out[path] = v;
    };
    for(const k of Object.keys(data || {})) if(!SPECIAL.has(k)) walk(data[k], k);
    return out;
  }

  const topKey = p => p.split(SEP)[0];

  // Geeft elk gewijzigd of verwijderd record van next het tijdstip now.
  // Retourneert de set gewijzigde hoofdsleutels (voor gerichte live-updates).
  function stamp(prev, next, now){
    const a = records(prev), b = records(next);
    const mt = Object.assign({}, next._mt || {});
    const changed = new Set();
    for(const p in b){ if(!(p in a) || stable(a[p]) !== stable(b[p])){ mt[p] = now; changed.add(topKey(p)); } }
    for(const p in a){ if(!(p in b)){ mt[p] = now; changed.add(topKey(p)); } }
    for(const k of SPECIAL){
      if(k === '_mt' || k === '_lastUpdate' || DEVICE.includes(k)) continue;
      if(stable((prev || {})[k]) !== stable(next[k])) changed.add(k);
    }
    next._mt = mt;
    return changed;
  }

  function setPath(obj, parts, v){
    let cur = obj;
    for(let i = 0; i < parts.length - 1; i++){
      if(!isObj(cur[parts[i]])) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    const last = parts[parts.length - 1];
    // Object-record op een bestaande map: velden aanvullen, kinderen behouden
    if(isObj(v) && isObj(cur[last])) Object.assign(cur[last], v);
    else cur[last] = v;
  }

  function mergeById(a, b, pick){
    const byId = {};
    for(const e of [...(a || []), ...(b || [])]){
      if(!e || e.id === undefined || e.id === null) continue;
      const k = String(e.id);
      byId[k] = byId[k] ? pick(byId[k], e) : e;
    }
    return Object.values(byId);
  }

  // local en remote worden niet aangepast. Bij gelijk tijdstip wint remote.
  function merge(local, remote){
    local = local || {}; remote = remote || {};
    const lr = local._resetTs || 0, rr = remote._resetTs || 0;
    let out;
    if(remote._resetTs !== undefined && rr > lr){
      out = clone(remote);                       // nieuwere volledige reset: alles van remote
    } else if(remote._resetTs !== undefined && lr > rr){
      out = clone(local);                        // remote is van vóór onze reset
    } else {
      const A = records(local), B = records(remote);
      const lm = local._mt || {}, rm = remote._mt || {};
      const paths = new Set([...Object.keys(A), ...Object.keys(B), ...Object.keys(lm), ...Object.keys(rm)]);
      const mt = {}, chosen = [];
      for(const p of paths){
        const l = lm[p] || 0, r = rm[p] || 0;
        const useRemote = r > l || (r === l && p in B);
        const src = useRemote ? B : A;
        if(l || r) mt[p] = Math.max(l, r);
        if(p in src) chosen.push([p, src[p], Math.max(l, r)]);
      }
      chosen.sort((x, y) => x[2] - y[2]);
      out = {};
      for(const [p, v] of chosen) setPath(out, p.split(SEP), clone(v));
      out._mt = mt;
      if(local._resetTs !== undefined || remote._resetTs !== undefined) out._resetTs = Math.max(lr, rr);

      const cr = Object.assign({}, local._courtResets || {});
      for(const [k, v] of Object.entries(remote._courtResets || {})) cr[k] = Math.max(cr[k] || 0, v || 0);
      if(Object.keys(cr).length) out._courtResets = cr;

      if(local._overdrachten || remote._overdrachten){
        out._overdrachten = clone(mergeById(local._overdrachten, remote._overdrachten,
          (x, y) => ((y.editedTs || y.ts || 0) > (x.editedTs || x.ts || 0) ? y : x)))
          .sort((a, b) => (a.ts || 0) - (b.ts || 0));
      }
      if(local._accessRequests || remote._accessRequests){
        // Een afgehandeld verzoek (goedgekeurd of afgewezen) wint van een open verzoek
        out._accessRequests = clone(mergeById(local._accessRequests, remote._accessRequests,
          (x, y) => (x.status === 'pending' && y.status !== 'pending' ? y : x)))
          .sort((a, b) => (a.ts || 0) - (b.ts || 0));
      }
    }
    for(const k of DEVICE){ if(k in local) out[k] = local[k]; else delete out[k]; }
    out._lastUpdate = Math.max(local._lastUpdate || 0, remote._lastUpdate || 0);
    return out;
  }

  // Alleen de gegeven hoofdsleutels, met hun tijdstempels: voor een kleine live-update
  function partial(data, keys){
    const out = { _lastUpdate: data._lastUpdate };
    const mt = {};
    for(const k of keys){
      if(DEVICE.includes(k)) continue;
      if(data[k] !== undefined) out[k] = data[k];
    }
    for(const [p, t] of Object.entries(data._mt || {})) if(keys.has(topKey(p))) mt[p] = t;
    out._mt = mt;
    return out;
  }

  function stripDevice(d){
    const c = Object.assign({}, d);
    for(const k of DEVICE) delete c[k];
    return c;
  }

  const api = { merge, stamp, records, partial, stripDevice, clone, SEP };
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RGMerge = api;
})(typeof window !== 'undefined' ? window : globalThis);
