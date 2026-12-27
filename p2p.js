// Claude nélküli többjátékos parti (Dave, 2026-12-27): közvetlen böngésző–böngésző kapcsolat (WebRTC, PeerJS).
// A parti gazdája (aki létrehozza) tárolja az állapotot; a többiek hozzá kapcsolódnak a partikóddal.
// Ugyanazt a kis „db” felületet adja, mint a Claude közös tárolója (doc/collection/get/set/add/onSnapshot/acquire),
// így a ui.js többjátékos kódja változatlanul működik.
const P2P = (() => {
  const PEER_JS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const PREFIX = 'winnetou-nagy-preri-';
  let peer = null, isHost = false, hostConn = null, conns = [], store = {}, ready = null, listeners = [], lost = null;
  const loadLib = () => window.Peer ? Promise.resolve() : new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = PEER_JS; s.onload = () => res(); s.onerror = () => rej(new Error('peerjs')); document.head.appendChild(s); });
  const clone = o => JSON.parse(JSON.stringify(o));
  function notify() { listeners.slice().forEach(l => { try { l(); } catch (e) {} }); }
  function broadcast() { const m = { t: 'store', store }; conns.forEach(c => { try { if (c.open) c.send(m); } catch (e) {} }); }
  function apply(op) { // csak a gazda hajtja végre
    if (op.t === 'set') store[op.path] = op.data;
    else if (op.t === 'add') store[op.path + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)] = op.data;
    broadcast(); notify(); }
  function write(op) { if (isHost) { apply(op); return Promise.resolve(); }
    if (!hostConn || !hostConn.open) return Promise.reject(Object.assign(new Error('offline'), { code: 'offline' }));
    hostConn.send(op); return Promise.resolve(); }
  function children(path) { const pre = path + '/'; return Object.keys(store).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/')).map(k => ({ id: k.slice(pre.length), data: () => clone(store[k]) })); }
  function docSnap(path) { return { exists: path in store, data: () => clone(store[path]) }; }
  function watch(fn, onErr) { const l = () => fn(); listeners.push(l); if (onErr) lost = onErr; setTimeout(l, 0); return () => { listeners = listeners.filter(x => x !== l); }; }
  const api = {
    doc: path => ({
      get: async () => { await ready; return docSnap(path); },
      set: data => write({ t: 'set', path, data: clone(data) }),
      onSnapshot: (fn, onErr) => watch(() => fn(docSnap(path)), onErr),
      acquire: async () => ({ acquired: true }) }),
    collection: path => { const q = {
      get: async () => { await ready; return { docs: children(path) }; },
      add: data => write({ t: 'add', path, data: clone(data) }),
      onSnapshot: (fn, onErr) => watch(() => fn({ docs: children(path) }), onErr),
      orderBy: () => q, limit: () => q }; return q; } };
  function onConn(c) { conns.push(c);
    c.on('open', () => { try { c.send({ t: 'store', store }); } catch (e) {} });
    c.on('data', m => { if (m && (m.t === 'set' || m.t === 'add')) apply(m); });
    c.on('close', () => { conns = conns.filter(x => x !== c); }); }
  async function host(code) { await loadLib(); isHost = true; store = {};
    ready = new Promise((res, rej) => { peer = new Peer(PREFIX + code); peer.on('open', () => res()); peer.on('error', e => rej(e)); peer.on('connection', onConn); });
    await ready; }
  async function join(code, timeoutMs = 12000) { await loadLib(); isHost = false; store = {};
    ready = new Promise((res, rej) => { const to = setTimeout(() => rej(new Error('timeout')), timeoutMs);
      peer = new Peer(); peer.on('error', e => { clearTimeout(to); rej(e); });
      peer.on('open', () => { hostConn = peer.connect(PREFIX + code, { reliable: true });
        hostConn.on('data', m => { if (m && m.t === 'store') { store = m.store; clearTimeout(to); res(); notify(); } });
        hostConn.on('close', () => { if (lost) lost(); });
        hostConn.on('error', () => { if (lost) lost(); }); }); });
    await ready; }
  function leave() { try { if (peer) peer.destroy(); } catch (e) {} peer = null; hostConn = null; conns = []; listeners = []; store = {}; ready = null; isHost = false; }
  return { api, host, join, leave, get active() { return !!peer; } };
})();
