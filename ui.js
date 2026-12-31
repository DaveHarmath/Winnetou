// Winnetou tesztjáték – felület. A szabálymotor az engine.js (a szimulátorból).
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ALL = Object.keys(CH);
const COLOR = { W: '#1f7a6b', OS: '#2b5fa8', S: '#5a5a5a', M: '#6b4fa0', T: '#b3261e', K: '#8a6a44', N: '#d0782a', SH: '#7d8420' };
const INI = { W: 'W', OS: 'OS', S: 'S', M: 'M', T: 'T', K: 'K', N: 'N', SH: 'SH' };
const POS = { apacs: [150, 140], nugget: [60, 330], pecos: [210, 390], tisztas: [330, 250], kiowa: [330, 510], komancs: [480, 90], vadasz: [500, 310],
  helldorf: [650, 200], kanyon: [560, 530], fort: [790, 80], bolt: [800, 300], echo: [935, 190], ranch: [840, 515] };
const RES = { ar: 'arany', pr: 'prém', el: 'élelem', card: 'lap eldobása' };
const STATE = { tuz: 'Tűzszünet', beke: 'Béke', haboru: 'Háború' };
const SIDE = { A: 'A oldal', B: 'B oldal', X: 'egyoldalas' };
let speed = 450, H = null, waiting = null, over = false, GID = 0;

const sleep = ms => new Promise(r => setTimeout(r, ms));
const costTxt = k => Object.keys(k || {}).filter(r => k[r]).map(r => `${k[r]} ${RES[r]}`).join(', ') || 'ingyenes';
const human = () => G && G.players.find(p => isMe(p));
const activeSpecs = p => p.specs.filter(s => !s.done && (s.side === 'X' || s.side === p.side));

// ---------- beállítás ----------
function fillSetup() {
  $('me').innerHTML = ALL.map(c => `<option value="${c}">${CH[c].nev}</option>`).join('');
  $('seed').value = Math.floor(Math.random() * 900000) + 100000;
  slots();
}
function slots() {
  const n = +$('n').value; let h = '';
  for (let i = 1; i < n; i++) h += `<div class="slot"><span>${i}. játékos</span><select id="ai${i}"><option value="">Véletlen</option>${ALL.map(c => `<option value="${c}">${CH[c].nev}</option>`).join('')}</select><label style="white-space:nowrap;font-weight:400"><input type="checkbox" id="hu${i}"> ember</label></div>`;
  $('slots').innerHTML = h;
}
$('n').addEventListener('change', slots);

async function startGame(lob) {
  let n = +$('n').value, me = $('me').value; const want = [], hum = [];
  if (lob && lob.code) { n = lob.n; me = lob.hostCh; lob.guests.forEach(g => { want.push(g.ch); hum.push(true); }); while (want.length < n - 1) { want.push(''); hum.push(false); } }
  else for (let i = 1; i < n; i++) { want.push($('ai' + i).value); hum.push($('hu' + i).checked); }
  const chosen = [me, ...want.filter(Boolean)];
  if (new Set(chosen).size !== chosen.length) { ask('Ütközés', 'Minden karakter csak egyszer szerepelhet. Válassz különbözőket, vagy állítsd „Véletlen”-re.', [{ l: 'Rendben', v: 1 }]); return; }
  SEED = parseInt($('seed').value) || 12345; WAR_AGE = 2; OPT = ''; speed = +$('sp').value;
  const free = shuffle(ALL.filter(c => !chosen.includes(c)));
  const ais = want.map(w => w || free.shift());
  const order = shuffle([me, ...ais]);
  G = { herbMap: { tisztas: 2, pecos: 2, vadasz: 2, kanyon: 1, nugget: 1 }, herbSupply: 0, players: [], trust: { apacs: 1, kiowa: -2, komancs: 0, helldorf: 0, fort: 1 },
    mil: { apacs: 4, kiowa: 5, komancs: 4, helldorf: 2, fort: 6 }, state: 'tuz', war: [], rail: 0, tokens: [], patrols: [], taught: {}, deck: baseDeck(), discard: [], row: [],
    story: buildStory(order.length, $('kal').checked), round: 0, legend: null, bandits: [], fogoly: null, log: [], verbose: true, cannonSold: false, talk: [],
    negotiatedNow: false, huntedVadasz: false, fortAttack: false, hajtincsAt: null, storyLog: [], kal: [], showHidden: $('sh').checked, simple: true, step: true, plan: true, lastEvent: null };
  const humans = [me, ...ais.filter((c, i) => hum[i])];
  order.forEach((c, i) => { const p = newPlayer(c, i); if (humans.includes(c)) p.human = true; G.players.push(p); });
  if (!inGame('N')) G.herbMap = {}; // gyógynövény csak Nscho-tschivel (Dave, 2026-12-27)
  for (let i = 0; i < 6; i++) G.row.push(drawCard());
  G.players.forEach(p => { for (let i = 0; i < 3; i++) addHand(p, drawCard());
    const pool = shuffle(SPECS[p.ch].filter(s => (s.side === p.side || s.side === 'X') && !['TUsz', 'WTar'].includes(s.id))).slice(0, 3); keepTwo(p, pool);
    { const uid = { T: 'TUsz', W: 'WTar' }[p.ch]; if (uid) { const u = SPECS[p.ch].find(s => s.id === uid); p.specs.push({ id: u.id, side: u.side, g: u.g, def: u, done: false }); } } p.drewSide[p.side] = true; });
  G.startedAt = Date.now(); G.saveId = G.startedAt + '-' + SEED; G.turnIdx = 0; G.roundOn = false;
  mpLeave();
  if (humans.length > 1) { // többjátékos parti
    const code = (lob && lob.code) || genCode();
    try { if (!inClaude() && !(lob && lob.code)) { P2P.leave(); await P2P.host(code); } await mpConnect(code); } catch (e) { MP = null; ask('Többjátékos parti', 'A közös tároló most nem érhető el, ezért a parti nem indítható. Próbáld újra kicsit később, vagy játssz a gép ellen.', [{ l: 'Rendben', v: 1 }]); return; }
    const mine = G.players.find(p => p.ch === me); await claimSeat(mine.id); MP.owners[mine.id] = { pid: mine.id, cid: CID, name: myName() };
    if (lob && lob.code) { const db = await getMpDb(); for (const g of lob.guests) { const q = G.players.find(p => p.ch === g.ch); MP.owners[q.id] = { pid: q.id, cid: g.cid, name: g.name }; await db.doc(`partik/${code}/helyek/${q.id}`).set(MP.owners[q.id]); } }
    G.mpCode = code; G.saveId = 'parti-' + code; G.driver = CID;
  }
  over = false; GID++; $("setup").hidden = true; $('game').hidden = false;
  log(`Új játék (mag ${SEED}). Sorrend: ${G.players.map(nm).join(', ')}.`, 'big');
  if (MP) { await pushState(); showInvite(); }
  loop();
}
$('start').addEventListener('click', () => startGame());
// Folytatás (Dave, 2026-12-28: frissítés vagy bezárás után ne vesszen el a játék): minden kör végén a teljes állás a böngészőbe mentődik
function saveSolo() { try { localStorage.setItem('winnetou-allas', ser()); } catch (e) {} }
function resumeInfo() { try { const s = localStorage.getItem('winnetou-allas'); if (!s) return null; const g = JSON.parse(s); if (g.over || !g.players) return null; const me = g.players.find(p => p.human); return { s, t: `Folytatás: ${g.round}. forduló${me ? ', ' + CH[me.ch].nev : ''}` }; } catch (e) { return null; } }
$('resume').addEventListener('click', () => { const R = resumeInfo(); if (!R) return; mpLeave(); adopt(R.s); over = false; GID++; $('setup').hidden = true; $('game').hidden = false; log(`Folytatás a ${G.round}. fordulóból (a mentett kör elejétől)`, 'big'); loop(); });
// ---------- virtuális asztal: kamera (nagyítás / mozgatás), dokkok, fiók (Dave, 2026-12-27) ----------
const CAM = { s: 0.5, x: 0, y: 0, init: false };
function camFit(what) { const view = $('tablevp'), W = $('world'); if (!view || !view.clientWidth) return; let vw = view.clientWidth; const vh = view.clientHeight - (parseFloat(getComputedStyle($('game')).getPropertyValue('--handh')) || 0);
  let el = what === 'map' ? document.querySelector('.w-map') : what === 'me' ? document.querySelector('.w-me') : W;
  let ox = what ? el.offsetLeft : 0, oy = what ? el.offsetTop : 0, ew = el.offsetWidth, eh = el.offsetHeight;
  if (what === 'map') { const tr = document.querySelector('.w-track'); eh = oy + eh - tr.offsetTop; oy = tr.offsetTop; }
  const vw0 = vw; vw = what && vw0 > 900 && !$('actdock').classList.contains('closed') ? vw0 - 410 : vw0;
  const s = Math.max(0.15, Math.min(2.5, what === 'map' ? Math.min(vw / ew, (vh - 56) / eh) * 0.97 : Math.max(Math.min(vw / ew, (vh - 56) / eh) * 0.98, Math.min(0.3, vw / ew))));
  CAM.s = s; CAM.x = (vw - ew * s) / 2 - ox * s; CAM.y = what === 'map' ? Math.max(56, 56 + (vh - 56 - eh * s) / 2) - oy * s : 56 - oy * s; camApply(); }
function camApply() { const view = $('tablevp'), W = $('world'); if (!view) return; const vw = view.clientWidth, vh = view.clientHeight, ww = W.offsetWidth * CAM.s, wh = W.offsetHeight * CAM.s;
  CAM.x = Math.min(vw * 0.6, Math.max(vw * 0.4 - ww, CAM.x)); CAM.y = Math.min(vh * 0.6, Math.max(vh * 0.4 - wh, CAM.y));
  W.style.transform = `translate(${CAM.x}px,${CAM.y}px) scale(${CAM.s})`; }
function layoutTable() { const g = $('game'); if (!g || g.hidden) { document.body.classList.remove('ontable'); CAM.init = false; if ($('drawer')) $('drawer').hidden = true; return; } document.body.classList.add('ontable');
  const hd = document.querySelector('header'); document.documentElement.style.setProperty('--hdr', (hd ? hd.getBoundingClientRect().height : 0) + 'px');
  const hh = window.innerWidth < 700 ? 150 : 190; g.style.setProperty('--handh', hh + 'px');
  if (!CAM.init && $('tablevp').clientWidth) { CAM.init = true; camFit('map'); } }
// Érintőképernyő (Dave, 2026-12-28): a kártyára bökés csak megmutatja (kiemeli); kijátszani a kiemelt lapon lévő gombbal lehet.
let lastTouch = false; document.addEventListener('pointerdown', e => { lastTouch = e.pointerType === 'touch' || e.pointerType === 'pen'; }, true);
document.addEventListener('click', e => { if (!lastTouch) return; const b = e.target.closest('button'); const c = e.target.closest('#hand > *, #row > *'); if (!b || !c || c.classList.contains('up')) return;
  e.stopPropagation(); e.preventDefault(); const box = c.parentElement; [...box.children].forEach(x => x.classList.remove('up')); c.classList.add('up'); }, true);
document.addEventListener('click', e => { const rc = e.target.closest('#row > *'); if (rc && !e.target.closest('button')) { const was = rc.classList.contains('up'); [...$('row').children].forEach(x => x.classList.remove('up')); if (!was) rc.classList.add('up'); } else if (!e.target.closest('#row')) [...$('row').children].forEach(x => x.classList.remove('up')); });
document.addEventListener('click', e => { const hc = e.target.closest('#hand > *'); if (hc && !e.target.closest('button')) { const was = hc.classList.contains('up'); [...$('hand').children].forEach(x => x.classList.remove('up')); if (!was) hc.classList.add('up'); } else if (!e.target.closest('#hand')) [...$('hand').children].forEach(x => x.classList.remove('up')); });
document.addEventListener('click', e => { const d = e.target.closest('[data-dock]'); if (d) { $(d.dataset.dock).classList.toggle('closed'); layoutTable(); fitCards($(d.dataset.dock)); } });
$('drawopen').addEventListener('click', () => { $('drawer').hidden = false; }); $('drawclose').addEventListener('click', () => { $('drawer').hidden = true; });
new MutationObserver(() => layoutTable()).observe($('game'), { attributes: true, attributeFilter: ['hidden'] });
{ const Z = CAM, view = $('tablevp'), pts = new Map(); let drag = null, moved = false, pinch = null;
  const apply = camApply;
  const zoomAt = (f, cx, cy) => { const ns = Math.max(0.15, Math.min(2.5, Z.s * f)), k = ns / Z.s; Z.x = cx - (cx - Z.x) * k; Z.y = cy - (cy - Z.y) * k; Z.s = ns; apply(); };
  const rel = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  view.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = rel(e); const mouse = e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY);
    if (e.ctrlKey || mouse) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), x, y); else { Z.x -= e.deltaX; Z.y -= e.deltaY; apply(); } }, { passive: false });
  view.addEventListener('pointerdown', e => { pts.set(e.pointerId, rel(e)); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: Z.s }; drag = null; }
    else if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, zx: Z.x, zy: Z.y }; });
  view.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, rel(e));
    if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch.d > 0) { const f = pinch.s * d / pinch.d / Z.s; zoomAt(f, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } moved = true; return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) { moved = true; view.classList.add('drag'); try { view.setPointerCapture(e.pointerId); } catch (x) {} } if (moved) { Z.x = drag.zx + dx; Z.y = drag.zy + dy; apply(); } } });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) { drag = null; view.classList.remove('drag'); } };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => view.addEventListener(t, up));
  view.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  $('tbar').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; const w = view.clientWidth / 2, h = view.clientHeight / 2;
    if (b.dataset.z === 'in') zoomAt(1.3, w, h); else if (b.dataset.z === 'out') zoomAt(1 / 1.3, w, h); else camFit(b.dataset.z === 'fit' ? null : b.dataset.z); });
  window.addEventListener('resize', () => { layoutTable(); apply(); }); }
// ---------- Parti barátokkal: váróterem, a meghívott maga választ karaktert (Dave, 2026-12-27) ----------
let LOBBY = null;
const inviteUrl = code => (inClaude() ? ARTIFACT_URL : location.href.split('#')[0].split('?')[0]) + (inClaude() ? '' : '?parti=' + code);
function lobbyBox(html) { const b = $('lobbycard'); b.hidden = false; b.innerHTML = html; b.scrollIntoView({ block: 'start' }); }
async function lobbyHost() {
  const n = +$('n').value, ch = $('me').value; if (n < 2) return; const code = genCode();
  try { if (!inClaude()) { P2P.leave(); await P2P.host(code); } } catch (e) { return ask('Parti', 'A partit most nem sikerült létrehozni (nincs kapcsolat a közvetítővel). Próbáld újra kicsit később.', [{ l: 'Rendben', v: 1 }]); }
  const db = await getMpDb(); if (!db) return ask('Parti', 'A közös tároló nem érhető el.', [{ l: 'Rendben', v: 1 }]);
  LOBBY = { code, host: true, n, unsub: [] }; await db.doc(`partik/${code}/lobby`).set({ n, hostCh: ch, hostName: myName(), hostCid: CID, started: false });
  LOBBY.unsub.push(db.collection(`partik/${code}/lobbyhely`).onSnapshot(q => { LOBBY.guests = q.docs.map(d => d.data()).filter(x => x.ch && !x.gone).sort((a, b) => a.t - b.t).filter((x, i, A) => A.findIndex(y => y.ch === x.ch) === i && x.ch !== $('me').value); drawHostLobby(); }));
  drawHostLobby(); }
function drawHostLobby() { if (!LOBBY || !LOBBY.host) return; const g = LOBBY.guests || [], url = inviteUrl(LOBBY.code);
  lobbyBox(`<h2>Parti: ${LOBBY.code}</h2><p>Küldd el ezt a linket a barátaidnak. Aki megnyitja, beírja a nevét és kiválasztja a karakterét.${inClaude() ? ' (Nekik is a partikóddal kell csatlakozniuk.)' : ''}</p>
    <div class="row"><input readonly value="${esc(url)}" style="flex:1;min-width:14em" id="lobbyurl"><button id="lobbycopy">Link másolása</button></div>
    <p class="note">Te: <b>${esc(myName())}</b> – ${CH[$('me').value].nev}. A partit a te böngésződ tartja: maradjon nyitva a játék végéig.</p>
    <h3>Csatlakoztak (${g.length + 1}/${LOBBY.n})</h3><ul>${g.map(x => `<li><b>${esc(x.name)}</b> – ${CH[x.ch].nev}</li>`).join('') || '<li class="note">Még senki – várunk a barátaidra…</li>'}</ul>
    <p class="note">${LOBBY.n - 1 - g.length > 0 ? `A maradék ${LOBBY.n - 1 - g.length} helyen a gép játszik.` : 'Minden hely betelt.'}</p>
    <div class="row"><button class="main" id="lobbystart" ${g.length ? '' : 'disabled'}>Indítás</button><button id="lobbycancel">Mégse</button></div>`);
  $('lobbycopy').onclick = () => { const t = `Winnetou tesztjáték – gyere, játsszunk!\n${url}${inClaude() ? `\nPartikód: ${LOBBY.code}` : ''}`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { $('lobbycopy').textContent = 'Kimásolva ✓'; }).catch(() => { $('lobbyurl').select(); }); };
  $('lobbycancel').onclick = () => { LOBBY.unsub.forEach(u => u()); LOBBY = null; $('lobbycard').hidden = true; if (!inClaude()) P2P.leave(); };
  $('lobbystart').onclick = async () => { const L = LOBBY; L.unsub.forEach(u => u()); const db = await getMpDb(); await db.doc(`partik/${L.code}/lobby`).set({ n: L.n, hostCh: $('me').value, hostName: myName(), hostCid: CID, started: true });
    LOBBY = null; $('lobbycard').hidden = true; await startGame({ code: L.code, n: L.n, hostCh: $('me').value, guests: (L.guests || []).slice(0, L.n - 1) }); }; }
async function lobbyGuest(code, connected) {
  lobbyBox(`<h2>Meghívás: ${esc(code)}</h2><p>Kapcsolódás a partihoz…</p>`);
  if (!inClaude() && !connected) { P2P.leave(); try { await P2P.join(code); } catch (e) { P2P.leave(); return lobbyBox(`<h2>Meghívás: ${esc(code)}</h2><p>Nem sikerült kapcsolódni. Lehet, hogy a parti gazdája bezárta a játékot, vagy még nem nyitotta meg. Kérd meg, hogy tartsa nyitva, és <a href="${esc(location.href)}">próbáld újra</a>.</p>`); } }
  const db = await getMpDb(); LOBBY = { code, host: false, unsub: [] };
  LOBBY.unsub.push(db.doc(`partik/${code}/lobby`).onSnapshot(s => { if (!s.exists) return; LOBBY.info = s.data(); drawGuestLobby(); }));
  LOBBY.unsub.push(db.collection(`partik/${code}/lobbyhely`).onSnapshot(q => { LOBBY.guests = q.docs.map(d => d.data()).filter(x => x.ch && !x.gone); drawGuestLobby(); }));
  LOBBY.unsub.push(db.doc(`partik/${code}`).onSnapshot(s => { if (!s.exists || !LOBBY || LOBBY.entered) return; const mine = (LOBBY.guests || []).find(g => g.cid === CID); if (!mine) return; LOBBY.entered = true; const L = LOBBY; L.unsub.forEach(u => u()); LOBBY = null; $('lobbycard').hidden = true; joinGame(code, true); })); }
function drawGuestLobby() { if (!LOBBY || LOBBY.host || LOBBY.entered) return; const I = LOBBY.info; if (!I) return; const g = LOBBY.guests || [], mine = g.find(x => x.cid === CID);
  const taken = [I.hostCh, ...g.filter(x => x.cid !== CID).map(x => x.ch)], full = g.filter(x => x.cid !== CID).length >= I.n - 1;
  if (I.started && !mine) return lobbyBox(`<h2>Parti: ${esc(LOBBY.code)}</h2><p>Ez a parti már elindult nélküled. Kérj új meghívót.</p>`);
  lobbyBox(`<h2>${esc(I.hostName)} meghívott a partijába (${esc(LOBBY.code)})</h2>
    <p>Játékosok: ${I.n}. Már bent van: <b>${esc(I.hostName)}</b> (${CH[I.hostCh].nev})${g.filter(x => x.cid !== CID).map(x => `, <b>${esc(x.name)}</b> (${CH[x.ch].nev})`).join('')}. A maradék helyeken a gép játszik.</p>
    ${mine ? `<p>✓ Bent vagy: <b>${esc(mine.name)}</b> – ${CH[mine.ch].nev}. Várunk, hogy ${esc(I.hostName)} elindítsa a játékot…</p><div class="row"><button id="lobbychg">Másik karaktert választok</button></div>`
      : full ? '<p>Sajnos minden hely betelt.</p>' : `<label for="lobbyname">Neved</label><input id="lobbyname" maxlength="30" value="${esc(($('myname') && $('myname').value) || '')}">
    <label for="lobbych" style="margin-top:10px">Kivel játszol?</label><select id="lobbych">${ALL.filter(c => !taken.includes(c)).map(c => `<option value="${c}">${CH[c].nev}</option>`).join('')}</select>
    <div class="row" style="margin-top:12px"><button class="main" id="lobbyjoin">Beállok</button></div>`}`);
  const j = $('lobbyjoin'); if (j) j.onclick = async () => { const name = $('lobbyname').value.trim() || 'Játékos'; $('myname').value = name; myName(); const db = await getMpDb(); await db.doc(`partik/${LOBBY.code}/lobbyhely/${CID}`).set({ cid: CID, name, ch: $('lobbych').value, t: Date.now() }); };
  const c = $('lobbychg'); if (c) c.onclick = async () => { const db = await getMpDb(); const L = LOBBY; LOBBY.guests = g.filter(x => x.cid !== CID); await db.doc(`partik/${L.code}/lobbyhely/${CID}`).set({ cid: CID, name: mine.name, ch: '', t: mine.t, gone: true }); drawGuestLobby(); }; }
$('lobbynew').addEventListener('click', lobbyHost);
{ const pc = new URLSearchParams(location.search).get('parti'); if (pc) setTimeout(() => lobbyGuest(pc.trim().toUpperCase()), 100); }
$('restart').addEventListener('click', () => { over = true; mpLeave(); if (waiting) { const w = waiting; waiting = null; w({ type: 'quit' }); } saveNow(); $('game').hidden = true; $('setup').hidden = false; setTimeout(listSaved, 1500); $('seed').value = Math.floor(Math.random() * 900000) + 100000; closeModal(); });

// ---------- többjátékos parti (Dave, 2026-12-21) ----------
const ARTIFACT_URL = 'https://claude.ai/artifact/PnnidZGsKVNnka6iYAuzwc';
const CID = (() => { const mk = () => Math.random().toString(36).slice(2, 10); try { let c = localStorage.getItem('winnetou-cid'); if (!c) { c = mk(); localStorage.setItem('winnetou-cid', c); } return c; } catch (e) { return mk(); } })();
let MP = null;
function myName() { const v = ($('myname') && $('myname').value.trim()) || ''; try { if (v) localStorage.setItem('winnetou-nev', v); } catch (e) {} return v || 'Játékos'; }
try { const v = localStorage.getItem('winnetou-nev'); if (v && $('myname')) $('myname').value = v; } catch (e) {}
function isMe(p) { return !!p.human && (!MP || !!(MP.owners[p.id] && MP.owners[p.id].cid === CID)); }
window.isMeHook = isMe;
window.playerTag = p => !MP ? ' (te)' : ` (${(MP.owners[p.id] && MP.owners[p.id].name) || 'meghívott'})`;
function genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = 'W'; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
const cardKey = c => `${c.k}|${c.n}|${(c.loc || []).join(',')}|${c.tag || ''}`;
let REG = null, SPM = null;
function registry() { if (REG) return; const s = SEED; REG = {}; [...baseDeck(), ...peaceDeck(), ...warDeck()].forEach(c => { REG[cardKey(c)] = c; }); SPM = {}; Object.values(SPECS).forEach(a => a.forEach(d => { SPM[d.id] = d; })); SEED = s; }
function ser() { registry(); G._seed = SEED; G._wa = WAR_AGE;
  return JSON.stringify(G, (k, v) => { if (k === 'cur') return undefined; if (v instanceof Set) return { _set: [...v] };
    if (v && typeof v === 'object' && typeof v.n === 'string' && (v.k === 'm' || v.k === 'e')) return { _c: cardKey(v) };
    if (v && typeof v === 'object' && typeof v.nev === 'string' && typeof v.ok === 'function') return { _sp: v.id }; return v; }); }
function deser(s) { registry(); const g = JSON.parse(s, (k, v) => { if (v && typeof v === 'object') { if (v._set) return new Set(v._set); if (v._c) return REG[v._c]; if (v._sp) return SPM[v._sp]; } return v; });
  if (!g.bandits) g.bandits = g.bandit ? [g.bandit] : []; g.kal = g.kal || []; g.story = (g.story || []).filter(i => i < STORY.length); g.cur = g.players[g.turnIdx || 0]; return g; }
function adopt(st) { G = deser(st); SEED = G._seed; WAR_AGE = G._wa || 3; }
async function mpConnect(code) { const db = await getMpDb(); if (!db) throw new Error('nodb');
  MP = { code, ver: 0, owners: {}, notes: [], unsub: [], wake: null, finalShown: false, masSeen: '' };
  MP.unsub.push(db.doc('partik/' + code).onSnapshot(s => { if (!MP || !s.exists) return; const d = s.data(); if (d.ver <= MP.ver) return; MP.ver = d.ver; if (d.writer === CID) return;
    adopt(d.st); if (!$('game').hidden) { render(); remoteMassacre(); if (G.over) showFinal(); } wakeUp(); }, () => mpNote('A kapcsolat a partival megszakadt. Töltsd újra az oldalt, és csatlakozz újra a kóddal.')));
  MP.unsub.push(db.collection('partik/' + code + '/helyek').onSnapshot(q => { if (!MP) return; MP.owners = {}; q.docs.forEach(d => { const x = d.data(); MP.owners[x.pid] = x; }); if (G && !$('game').hidden) render(); wakeUp(); }, () => {}));
  MP.unsub.push(db.collection('partik/' + code + '/jegyzetek').onSnapshot(q => { if (!MP) return; MP.notes = q.docs.map(d => d.data()).sort((a, b) => a.t - b.t); if (G && !$('game').hidden) drawLog(); scheduleSave(); }, () => {}));
}
function mpLeave() { if (MP) { MP.unsub.forEach(u => { try { u(); } catch (e) {} }); const w = MP.wake; MP = null; if (w) w(); } $('mpbar').hidden = true; }
function wakeUp() { if (MP && MP.wake) { const w = MP.wake; MP.wake = null; w(); } }
const waitRemote = () => new Promise(r => { MP.wake = r; });
function mpNote(t) { const b = $('mpmsg'); if (b) b.textContent = t; }
async function pushState() { if (!MP) return; const db = await getMpDb(); if (!db) return; MP.ver++;
  try { await db.doc('partik/' + MP.code).set({ st: ser(), ver: MP.ver, writer: CID, round: G.round, turn: G.turnIdx, over: !!G.over, updated: Date.now() }); mpNote(''); }
  catch (e) { mpNote('A parti mentése nem sikerült' + (e && e.code === 'invalid_argument' ? ' (lehet, hogy nincs írási jogod: a tulajdonos ossza meg veled szerkesztőként)' : '') + '.'); } }
async function claimSeat(pid) { const db = await getMpDb(); const ref = db.doc(`partik/${MP.code}/helyek/${pid}`);
  try { const l = await ref.acquire({ holder: CID, ttlMs: 5000 }); if (!l.acquired) return false; const s = await ref.get(); if (s.exists && s.data().cid && s.data().cid !== CID) return false;
    await ref.set({ pid, cid: CID, name: myName() }); return true; } catch (e) { return false; } }
function showInvite() { if (!MP) return; $('mpbar').hidden = false; $('mpclaude').hidden = !inClaude(); $('mpcode').textContent = MP.code; }
$('mpcopy').addEventListener('click', () => { if (!MP) return; const t = `Winnetou tesztjáték – csatlakozz a partimhoz!\n1. Nyisd meg: ${inClaude() ? ARTIFACT_URL : location.href.split('#')[0].split('?')[0]}\n2. A kezdőképernyőn írd be a neved, és a „Csatlakozás partihoz” résznél ezt a kódot: ${MP.code}`;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => mpNote('A meghívó a vágólapra került – küldd el a barátodnak.')).catch(() => ask('Meghívó', `<textarea readonly style="width:100%;min-height:120px">${esc(t)}</textarea>`, [{ l: 'Bezárás', v: 1 }])); });
async function joinGame(preCode, connected) { const code = (typeof preCode === 'string' ? preCode : $('joincode').value).trim().toUpperCase(); if (!code) return;
  const fail = t => ask('Csatlakozás', t, [{ l: 'Rendben', v: 1 }]);
  if (!inClaude() && !connected) { P2P.leave(); try { await P2P.join(code); } catch (e) { P2P.leave(); return fail(`Nem sikerült kapcsolódni a „${esc(code)}” partihoz. Ellenőrizd a kódot, és hogy a parti gazdájánál nyitva van-e a játék.`); } }
  const db = await getMpDb(); if (!db) return fail('A közös tároló nem érhető el. Be vagy jelentkezve a claude.ai-ra?');
  let s; try { s = await db.doc('partik/' + code).get(); } catch (e) { return fail('Nem sikerült elérni a partit. Próbáld újra.'); }
  if (!s.exists) { let l = null; try { l = await db.doc(`partik/${code}/lobby`).get(); } catch (e) {} if (l && l.exists && !connected) { lobbyGuest(code, true); return; } return fail(`Nincs „${esc(code)}” kódú parti. Ellenőrizd a kódot.`); }
  mpLeave(); await mpConnect(code); const d = s.data(); MP.ver = d.ver; adopt(d.st);
  try { const hs = await db.collection('partik/' + code + '/helyek').get(); hs.docs.forEach(x => { const y = x.data(); MP.owners[y.pid] = y; }); } catch (e) {}
  if (!G.players.some(isMe)) { const free = G.players.filter(p => p.human && !MP.owners[p.id]);
    if (!free.length) await fail('Minden emberi hely foglalt ebben a partiban. Nézőként követheted a játékot.');
    else { const pid = free.length === 1 ? free[0].id : await ask('Melyik karakterrel játszol?', '<p>Válaszd ki a helyedet.</p>', free.map(p => ({ l: CH[p.ch].nev, v: p.id })));
      if (await claimSeat(pid)) { MP.owners[pid] = { pid, cid: CID, name: myName() }; db.collection('partik/' + code + '/jegyzetek').add({ r: G.round, s: `${myName()} csatlakozott (${CH[G.players[pid].ch].nev})`, t: Date.now() }).catch(() => {}); }
      else await fail('Ezt a helyet közben valaki elfoglalta.'); } }
  over = false; GID++; $('setup').hidden = true; $('game').hidden = false; showInvite(); render(); loop(); }
$('join').addEventListener('click', () => joinGame());
function remoteMassacre() { if (!G.massacre) return; const k = G.massacre.r + G.massacre.node; if (MP.masSeen === k) return; MP.masSeen = k; massacrePopup(); }
function massacrePopup() { return ask('VÉRENGZÉS', `<p>Tangua rajtaütése vérengzésbe torkollott: <b>${CNAME[G.massacre.node]}</b>. A közösség bizalma összeomlott, háborús ok került a helyszínre. Tangua −1 GYP.</p>`, [{ l: 'Tovább', v: 1 }]); }
function waitText() { const p = G.cur; if (!p) return '<h3>Várakozás…</h3>';
  if (MP && p.human && !isMe(p)) { const o = MP.owners[p.id];
    return o ? `<h3>${esc(nm(p))} köre</h3><p class="note">Várj, amíg ${esc(o.name)} lép. A lépései megjelennek a naplóban és a térképen.</p>`
      : `<h3>Várakozás a meghívott játékosra (${esc(CH[p.ch].nev)})</h3><p class="note">Küldd el neki a meghívót a fenti „Meghívó másolása” gombbal. Amint csatlakozik, folytatódik a játék.</p>`; }
  if (MP && !p.human && G.driver !== CID) return `<h3>${esc(nm(p))} lép…</h3><p class="note">A gépi játékosokat most a másik játékos böngészője lépteti.</p><button id="takeover">Gépi körök továbbvitele (ha elakadt)</button>`;
  return `<h3>${esc(nm(p))} lép…</h3><p class="note">A gépi játékosok lépései a naplóban jelennek meg. A rejtett mozgású karaktereket csak a lábnyomuk mutatja.</p>`; }
function logMove(p, n) { log(MP && CH[p.ch].hidden && !G.showHidden ? `${nm(p)} rejtetten mozog` : `${nm(p)} → ${NAME[n]}`, 'me'); }
function allLog() { const L = G.log.slice(); if (MP && MP.notes.length) { MP.notes.forEach(n => L.push({ r: n.r, s: n.s, cls: 'big' })); L.sort((a, b) => (a.r || 0) - (b.r || 0)); } return L; }

// ---------- főciklus ----------
async function loop() {
  const id = GID; const dead = () => over || id !== GID;
  if (!MP) { const me = human(); if (me && (me.pendingPick || me.pendingPicks)) { render(); await pickSpecs(me); } } // a játék legelején választasz speciális küldetést
  if (G.turnIdx === undefined) { G.turnIdx = 0; G.roundOn = false; }
  while (!dead()) {
    if (G.over) { showFinal(); return; }
    if (G.step) { // passzolós fordulók (Dave, 2026-12-28)
      if (!G.roundOn) { G.round++; G.players.forEach(p => { p.gifted = {}; }); log(`${G.round}. forduló`, 'ev'); if (G.plan && G.round > 1) await towerBuild(); stepRoundStart(); G.turnIdx = G.start || 0; G.roundOn = true; }
      const ps = G.players[G.turnIdx];
      if (!ps.passed) { if (MP && !(ps.human ? isMe(ps) : G.driver === CID)) { G.cur = ps; render(); await waitRemote(); continue; }
        G.cur = ps; render();
        if (ps.human) { await humanStep(ps); if (dead()) return; if (MP) G.driver = CID; }
        else { if (speed) await sleep(speed); await pauseGate(); if (dead()) return; aiStep(ps); await pendingAsks(); await showNotice(); }
        if (dead()) return; render(); }
      if (G.players.every(q => q.passed)) { G.start = G.firstPass == null ? 0 : G.firstPass; if (await finishRound()) return; }
      else G.turnIdx = (G.turnIdx + 1) % G.players.length;
      await pushState(); continue; }
    const p0 = G.players[G.turnIdx];
    if (MP && !(p0.human ? isMe(p0) : G.driver === CID)) { G.cur = p0; render(); await waitRemote(); continue; }
    if (G.turnIdx === 0 && !G.roundOn) { G.round++; G.players.forEach(p => { p.gifted = {}; }); log(`${G.round}. forduló`, 'ev'); G.roundOn = true; }
    const p = G.players[G.turnIdx]; G.cur = p; render();
    if (p.human) { await humanTurn(p); if (dead()) return; if (MP) G.driver = CID; }
    else { if (speed) await sleep(speed); await pauseGate(); if (dead()) return; takeTurn(p); await pendingAsks(); await showNotice(); }
    if (dead()) return; render();
    G.turnIdx++;
    if (G.turnIdx >= G.players.length) { if (await finishRound()) return; }
    await pushState();
  }
}
async function finishRound() { G.turnIdx = 0; G.roundOn = false; endRound(); render(); await showNotice();
  if (G.voteNeeded) { await railVoteUI(); render(); await showNotice(); }
  if (railDone() || G.round >= MAX_ROUNDS()) { applyFinal(); await pushState(); showFinal(); return true; } // a Vasparipa a játék órája (Dave, 2026-12-28)
  if (!MP && !G.over) saveSolo();
  if (G.massacre && G.massacre.r === G.round && !G.massacre.shown) { G.massacre.shown = 1; if (MP) MP.masSeen = G.massacre.r + G.massacre.node; await pushState(); await massacrePopup(); }
  return false; }
const LA_TYPES = ['stay', 'take', 'blind', 'play', 'spec', 'ab', 'peace', 'unwar', 'duel', 'attack', 'kal', 'bandit'];
const pairTxt = pr => pr.map(k => `${TOKI[k]} ${TOKN[k]}`).join(' → ');
// Karaktertábla – tokentábla (Dave, 2026-12-31): 4 oszlop (lépés), oszloponként 2 sor (1. és 2. akció). Csak annyi hely nyitott, ahány tokened van a fordulóban; a többi 🔒.
const tokChip = (k, at) => `<span class="tok tok-${k}"${at || ''}>${TOKI[k]}<small>${k === 'seb' ? 'seb' : TOKN[k]}</small></span>`;
function boardHTML(p, draft) {
  const grid = []; if (!draft && H && H.plan && G.cur === p) grid.push({ t: H.plan, s: 'cur' });
  (p.q || []).forEach(t => grid.push({ t, s: t[0] === 'seb' ? 'seb' : 'set' })); (draft || []).forEach((t, j) => grid.push({ t, s: 'draft', j }));
  while (grid.length < 2) grid.push({ t: [], s: 'empty' });
  const lbl = { done: 'elhasználva', cur: 'most', set: 'kirakva', seb: 'sebesült', draft: 'tervezd!', empty: 'üres' };
  const g = `<div class="tboard">${grid.map((c, ci) => `<div class="tcol tc-${c.s}"><div class="th">${ci + 1}. lépés<br><small>${lbl[c.s]}</small></div>${[0, 1].map(r => { const k = c.s === 'seb' ? (r === 0 ? 'seb' : null) : c.t[r];
    if (c.s === 'draft' && r < c.t.length) return `<div class="tslot ts-drop${k ? ' full' : ''}" data-ds="${c.j},${r}">${k ? tokChip(k, ` data-from="${c.j},${r}"`) : '<i>ide húzd</i>'}</div>`;
    if (c.s === 'draft') return `<div class="tslot ts-lock">–</div>`;
    return `<div class="tslot${c.s === 'cur' && r === H.plan.length - H.tokNext.length - 1 ? ' ts-now' : ''}">${k ? tokChip(k) : ''}</div>`; }).join('')}</div>`).join('')}</div>`;
  const P = draft ? draft.P : p.pool || { mv: 0, la: 0 }, cap = p.cap || 0, cells = [];
  ['mv', 'la', 'jo'].forEach(k => { for (let i = 0; i < (P[k] || 0); i++) cells.push(tokChip(k, draft ? ` data-chip="${k}"${draft.sel === k ? ' style="outline:3px solid #d08a2a"' : ''}` : '')); });
  while (cells.length < cap) cells.push('<span class="tcell used" title="ebben a fordulóban már kivetted">·</span>');
  while (cells.length < PLAN_MAX) cells.push('<span class="tcell lock">🔒</span>');
  const o = planOwn(p);
  const sm = Math.max(0, ptot(o) - cap);
  return `${g}<div class="tsupply"><b>Akciótorony (max. ${PLAN_MAX}):</b><div class="ttower">${cells.join('')}</div><div class="note" style="color:#5a4630">Akcióraktár: ${sm ? `${sm} token vár (a forduló végén beépítheted a toronyba)` : 'üres'}${p.wt ? ` · 🩸 sebtoken: ${p.wt} (a forduló végéig)` : ''}</div></div>`; }
async function towerBuild() { // a forduló végén, az eseménylap után (Dave, 2026-12-31)
  for (const p of G.players) { if (!p.human || (MP && !isMe(p))) continue; const o = planOwn(p); if (ptot(o) <= PLAN_MAX) continue; const opts = [];
    for (let jo = Math.min(o.jo, PLAN_MAX); jo >= 0; jo--) for (let mv = Math.min(o.mv, PLAN_MAX - jo); mv >= 0; mv--) { const la = Math.min(o.la, PLAN_MAX - jo - mv); if (jo + mv + la === PLAN_MAX && opts.length < 12) opts.push({ l: `${jo ? `${jo} × 🃏 joker + ` : ''}${mv} × 🥾 mozgás + ${la} × ✋ helyszíni`, v: mv + ',' + la + ',' + jo }); }
    const v = await ask('Akciótorony építése', `<p>Vége a fordulónak. ${esc(nm(p))}: a tokenjeidből (🥾 ${o.mv} · ✋ ${o.la}${o.jo ? ` · 🃏 ${o.jo}` : ''}) legfeljebb ${PLAN_MAX} kerülhet a toronyba – ez lesz a következő forduló készlete. A többi az akcióraktárban vár.</p>`, opts);
    const [mv, la, jo] = v.split(',').map(Number); p.towerPick = { mv, la, jo }; log(`${nm(p)} tornyot épít: 🥾 ${mv} + ✋ ${la}${jo ? ` + 🃏 ${jo}` : ''}`); } }
async function planPick(p, label, nCols) { // tokenek behúzása a következő oszlop(ok)ba; egérrel és ujjal is (pointer-események), koppintással is
  const P = { mv: p.pool.mv, la: p.pool.la, jo: p.pool.jo || 0 }, draft = []; let left = ptot(P);
  for (let j = 0; j < nCols && left > 0; j++) { const n = Math.min(2, left); draft.push(Array(n).fill(null)); left -= n; }
  let sel = null;
  const full = () => draft.every(c => c.every(Boolean));
  const body = () => `<p>Válassz ki az akciótornyodból ${draft.flat().length} tokent, és húzd a 2×2-es tábla ${draft.length > 1 ? 'két üres oszlopába' : 'kiürült oszlopába'}, abban a sorrendben, ahogy használni akarod (oszlop = lépés, felső sor = a lépés 1. akciója). Telefonon: koppints egy tokenre, aztán egy üres helyre. Egy behúzott tokent visszavehetsz, amíg meg nem nyomod a „Kirakom” gombot; utána már nem változtathatsz.</p>
    ${(draft.P = P, draft.sel = sel, boardHTML(p, draft))}`;
  const pr = ask(`Tervezés: ${label}`, body(), [{ l: 'Kirakom', v: 'ok' }], true);
  const mb = $('mb'), ok = () => { const b = $('mo').querySelector('button'); if (b) b.disabled = !full(); };
  const redraw = () => { mb.innerHTML = body(); ok(); };
  const place = (k, at) => { const [j, r] = at.split(',').map(Number); const old = draft[j][r]; if (old) P[old]++; draft[j][r] = k; P[k]--; sel = null; redraw(); };
  const unplace = at => { const [j, r] = at.split(',').map(Number); const k = draft[j][r]; if (k) { P[k]++; draft[j][r] = null; } redraw(); };
  let drag = null;
  const down = e => { const t = e.target.closest('[data-chip],[data-from]'); if (!t) return; e.preventDefault(); const g = t.cloneNode(true); g.classList.add('tghost'); document.body.appendChild(g);
    drag = { k: t.dataset.chip || null, from: t.dataset.from || null, g, x: e.clientX, y: e.clientY, moved: false }; if (drag.from) { const [j, r] = drag.from.split(',').map(Number); drag.k = draft[j][r]; } mv(e); };
  const mv = e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true; drag.g.style.left = e.clientX - 28 + 'px'; drag.g.style.top = e.clientY - 28 + 'px'; drag.g.style.display = drag.moved ? '' : 'none'; };
  const up = e => { if (!drag) return; const d = drag; drag = null; d.g.remove();
    const el = document.elementFromPoint(e.clientX, e.clientY), tgt = el && el.closest('[data-ds]');
    if (!d.moved) { if (d.from) unplace(d.from); else if (d.k) { sel = sel === d.k ? null : d.k; redraw(); } return; }
    if (tgt && mb.contains(tgt)) { if (d.from) { const [j, r] = d.from.split(',').map(Number); draft[j][r] = null; P[d.k]++; } place(d.k, tgt.dataset.ds); } else if (d.from) unplace(d.from); };
  const tap = e => { const t = e.target.closest('[data-ds]'); if (t && sel && !t.querySelector('[data-from]') && (P[sel] || 0) > 0) place(sel, t.dataset.ds); };
  mb.addEventListener('pointerdown', down); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); mb.addEventListener('click', tap);
  ok(); await pr;
  mb.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); mb.removeEventListener('click', tap);
  draft.forEach(c => p.q.push(c)); p.grid = draft.map(c => c); p.gi = 0; p.pool.mv = P.mv; p.pool.la = P.la; p.pool.jo = P.jo; }
async function planHuman(p) { // tervezős mód: 2 token lépésenként, a következő lépés tokenjei előre kirakva (Dave, 2026-12-31)
  if (!p.q) p.q = []; if (!p.pool) p.pool = planPool(p);
  { const need = 2 - p.q.length; if (need > 0 && ptot(p.pool) > 0) await planPick(p, need > 1 ? 'a következő két lépésed' : 'a kiürült oszlop', need); } // a kiürült oszlopot rögtön újratöltöd (Dave, 2026-12-31)
  const pr = p.q.shift(); if (!pr) { stepPass(p); return; }
  if (pr[0] === 'seb') { (p.hist || (p.hist = [])).push(pr); p.gi = (p.gi || 0) + 1; log(`${nm(p)} sebesülten kimarad ebből a lépésből (🩸)`, 'bad'); if (planLeft(p) <= 0) stepPass(p); return; }
  H = { acts: 2, used: p.usedR || (p.usedR = {}), step: 0, plan: pr };
  for (let i = 0; i < pr.length && !over; i++) { const J = pr[i] === 'jo'; p.mv = pr[i] === 'mv' || J ? 1 : 0; p.la = pr[i] === 'la' || J ? 1 : 0; H.tok = pr[i]; H.tokNext = pr.slice(i + 1); p.usedTok = (p.usedTok || 0) + 1;
    let didLa = false; H.offer = false;
    while (!over) { if (p.mv + p.la <= 0) { if ((pr[i] === 'la' || J) && didLa && p.fire && !H.offer) H.offer = true; else break; } // helyszíni akció után még felajánlja a tábortüzet (Dave, 2026-12-31)
      H.acts = J ? Math.min(1, p.mv + p.la) : p.mv + p.la; render(); const a = await nextAction(); if (a.type === 'quit') return;
      if (H.offer && a.type !== 'fire' && a.type !== 'pass') { H.offer = false; break; }
      if (a.type === 'pass') { p.mv = p.la = 0; p.pool = { mv: 0, la: 0 }; p.q = []; stepPass(p); render(); return; }
      if (a.type === 'end') { log(`${nm(p)} kihagyja: ${TOKN[pr[i]]} akció`); break; }
      if (a.type === 'move' && p.mv < 1) continue; if (LA_TYPES.includes(a.type) && p.la < 1) continue;
      const b = H.acts; await doHuman(p, a); const used = b - H.acts;
      if (used > 0) { H.step++; if (a.type === 'move') p.mv--; else { p.la -= used; didLa = true; } if (J) { p.mv = 0; p.la = Math.max(0, p.la); if (a.type === 'move') p.la = 0; else p.mv = 0; } } else if (used < 0) { p.la -= used; H.offer = false; }
      await tokenGuesses(p); await railAsks(p); await showNotice(); render(); }
    H.offer = false;
    if (p.q[0] && p.q[0][0] === 'seb' && H.tokNext.length) break; }
  (p.hist || (p.hist = [])).push(pr); p.gi = (p.gi || 0) + 1; p.mv = 0; p.la = 0; if (planLeft(p) <= 0) stepPass(p);
  while (p.hand.length > 5 && !over) { const i = await ask('Kézlimit: 5 lap', 'Válaszd ki, melyik lapot dobod el.', p.hand.map((c, i) => ({ l: c.n, v: i }))); G.discard.push(p.hand.splice(i, 1)[0]); }
  H = null; }
async function humanStep(p) { // egy lépés passzolós módban: 1–2 akció
  if (!p.started) { p.started = 1;
    if (p.skip) { p.skip = 0; log(`${nm(p)} kimarad ebből a fordulóból`, 'bad'); stepPass(p); return; }
    if (p.captive) { const opts = [];
      if (p.ar >= 2) opts.push({ l: 'Kiváltom magam: 2 arany', v: 'a2' }); if (p.ar >= 1 && p.pr >= 1) opts.push({ l: 'Kiváltom magam: 1 arany + 1 prém', v: 'a1' }); if (p.pr >= 2) opts.push({ l: 'Kiváltom magam: 2 prém', v: 'a0' });
      opts.push({ l: `Szökés (kocka: ${ESCAPE}–6 kell; ha nem sikerül, kimarad ez a forduló)`, v: 'run' });
      const c = await ask('Fogságban az apacsoknál', `<p>${esc(nm(p))} az apacsok foglya a puebloban.</p>`, opts);
      if (c === 'run') { if (!tryEscape(p)) { stepPass(p); render(); return; } } else payRansom(p, +c[1]); }
    p.usedAb = 0; p.placedThisTurn = 0; p.duelled = 0;
    H = { acts: 2, used: p.usedR };
    await pendingAsks(); await pickSpecs(p);
    if (p.ch === 'OS') await vasokol(p); }
  if (G.plan) { await planHuman(p); return; }
  H = { acts: 2, used: p.usedR || (p.usedR = {}), step: 0 };
  while (!over) { H.acts = Math.min(2 - H.step, p.mv + p.la); if (H.acts <= 0) break;
    render(); const a = await nextAction(); if (a.type === 'quit') return;
    if (a.type === 'pass') { stepPass(p); break; }
    if (a.type === 'end') { if (H.step === 0) stepPass(p); break; }
    if (a.type === 'move' && p.mv < 1) continue; if (LA_TYPES.includes(a.type) && p.la < 1) continue;
    const b = H.acts; await doHuman(p, a); const used = b - H.acts;
    if (used > 0) { H.step++; if (a.type === 'move') p.mv--; else p.la -= used; } else if (used < 0) p.la -= used;
    await tokenGuesses(p); await railAsks(p); await showNotice(); render(); }
  if (p.mv + p.la <= 0) stepPass(p);
  while (p.hand.length > 5 && !over) { const i = await ask('Kézlimit: 5 lap', 'Válaszd ki, melyik lapot dobod el.', p.hand.map((c, i) => ({ l: c.n, v: i }))); G.discard.push(p.hand.splice(i, 1)[0]); }
  H = null; }
function endRound() {
  if (warTrigger()) startWar(); // 2 piros háborús ok egyszerre, vagy feszültség ≤ −5 (Dave, 2026-12-28)
    G.war.forEach(w => w.age++); // sárga → piros (Dave, 2026-12-30: békében is – törékeny béke)
  const sid = G.story.shift();
  if (sid !== undefined) { STORY[sid](G); G.storyLog.push(STORY_NEV[sid]); G.lastEvent = { n: STORY_NEV[sid], d: STORY_DESC[sid], h: STORY_HANG[sid], no: STORY_NO[sid], r: G.round }; log(`Esemény: ${STORY_NEV[sid]} – ${STORY_DESC[sid]}`, 'ev');
    note(`Új esemény: ${STORY_NEV[sid]}`, `${STORY_HANG[sid] ? `<i>${STORY_HANG[sid]}</i><br><br>` : ''}<b>Hatás:</b> ${STORY_DESC[sid]}<br><span class="small">Napló ${STORY_NO[sid]} – olvassátok fel!</span>`); } // felugró eseménylap (Dave, 2026-12-28)
  G.discard.push(G.row.shift()); G.row.push(drawCard());
  // a gyógynövény nem nő vissza (Dave, 2026-12-27)
  railRoundEnd(); // Vasparipa: forduló végén +1 sín (Dave, 2026-12-28)
  if (!railDone() && railStopped()) note('A Vasparipa áll', 'Banditák állnak a vonal végén vagy a következő állomáson, ezért ebben a fordulóban nem épült sín. Aki elkergeti őket: +1 GYP, Helldorf +1, és a vasúttársaságtól még +1 GYP.');
}
async function railVoteUI() { const V = G.voteNeeded, T = RAIL_VOTE_TXT[V.leg], hv = {};
  const fx = `<ul><li><b>A szerződés szerint</b> – ${T.szerz}: Apacsok +1, Helldorf +1.</li><li><b>Az apacs föld felé</b> – ${T.apacs}: Apacsok −2${V.leg === 'start' ? ' (és felolvassátok a szövetségszegés történetét)' : ''}. Ha a sín indián földre ér, Apacsok −1; az Apacs pueblónál háborús ok.</li></ul><p class="small">A többség dönt. Döntetlennél a legkevesebb GYP-vel álló játékos szavazata dönt.</p>`;
  if (!MP) for (const p of G.players.filter(q => q.human)) hv[p.id] = await ask(`Szavazás: merre épüljön a Vasparipa? (${nm(p)})`, `<p>A vasút elérte: <b>${NAME[V.at]}</b>.</p>${fx}`, [{ l: 'A szerződés szerint', v: 'szerz' }, { l: 'Az apacs föld felé', v: 'apacs' }]);
  railVote(hv); const v = G.rr.votes[G.rr.votes.length - 1], vs = G.players.map(p => `${esc(nm(p))}: ${(hv[p.id] || aiRailVote(p)) === 'apacs' ? 'apacs föld' : 'szerződés'}`).join(', ');
  note('A szavazás eredménye', `${vs}. → A Vasparipa ${v.pick === 'szerz' ? 'a szerződés szerint halad tovább' : 'az apacs föld felé fordul'}.`); }
function applyFinal() { G.over = true;
  G.players.forEach(p => { if (p.legend) gyp(p, 2 * p.legend, 'legendás fegyver'); }); endBonus();
  const r = [...G.players].sort((a, b) => b.gyp - a.gyp); log(`Vége! Győztes: ${nm(r[0])} (${r[0].gyp} GYP), játékidő ${fmtTime(G.playMs || 0)}`, 'big'); }
// Szünet (Dave, 2026-12-31): megállítja a stoppert és a gépi játékosokat, amíg vissza nem jössz
let PAUSED = false, pauseW = [];
const pauseGate = () => PAUSED ? new Promise(r => pauseW.push(r)) : Promise.resolve();
function setPause(on) { PAUSED = on; const o = $('pausebox'); if (o) o.hidden = !on; const b = $('pausebtn'); if (b) b.textContent = on ? '▶' : '⏸';
  if (!on) { const w = pauseW; pauseW = []; w.forEach(f => f()); } }
$('pausebtn').addEventListener('click', () => setPause(!PAUSED)); $('pausego').addEventListener('click', () => setPause(false));
// Stopper (Dave, 2026-12-28): mióta tart a játék; a mentett állással együtt folytatódik
const fmtTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => { const c = $('clock'); if (!c) return; const on = typeof G !== 'undefined' && G && G.players && !$('game').hidden; c.hidden = !on; { const pb = $('pausebtn'); if (pb) pb.hidden = !on; } if (!on) return;
  if (!G.over && !document.hidden && !PAUSED) G.playMs = (G.playMs || 0) + 1000; c.textContent = `⏱ ${fmtTime(G.playMs || 0)}`; }, 1000);
function showFinal() { if (MP) { if (MP.finalShown) return; MP.finalShown = true; }
  over = true; const r = [...G.players].sort((a, b) => b.gyp - a.gyp); render(); saveNow();
  const rows = r.map((p, i) => `<tr><td>${i + 1}.</td><td>${esc(nm(p))}</td><td><b>${p.gyp}</b></td><td>${Object.keys(p.st.src).map(s => `${s} ${p.st.src[s]}`).join(', ')}</td></tr>`).join('');
  ask('A játék véget ért', `<p>${G.round} forduló, játékidő ${fmtTime(G.playMs || 0)}. ${G.everPeace ? 'Volt béke. ' : ''}${G.everWar ? 'Volt háború.' : ''}</p><div class="scroll"><table class="stack"><thead><tr><th>#</th><th>Karakter</th><th>GYP</th><th>Honnan</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    [{ l: 'Napló másolása', v: 'copy' }, { l: 'Bezárás', v: 'x' }]).then(v => { if (v === 'copy') copyLog(); });
}

// ---------- emberi kör ----------
function nextAction() { return new Promise(r => { waiting = r; }); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || !waiting || b.disabled) return;
  const w = waiting; waiting = null; w({ type: b.dataset.a, v: b.dataset.v });
});
async function humanTurn(p) {
  if (p.skip) { p.skip = 0; log(`${nm(p)} kimarad ebből a fordulóból`, 'bad'); return; }
  if (p.captive) { const opts = [];
    if (p.ar >= 2) opts.push({ l: 'Kiváltom magam: 2 arany', v: 'a2' }); if (p.ar >= 1 && p.pr >= 1) opts.push({ l: 'Kiváltom magam: 1 arany + 1 prém', v: 'a1' }); if (p.pr >= 2) opts.push({ l: 'Kiváltom magam: 2 prém', v: 'a0' });
    opts.push({ l: `Szökés (kocka: ${ESCAPE}–6 kell; ha nem sikerül, kimarad ez a köröd)`, v: 'run' });
    const c = await ask('Fogságban az apacsoknál', `<p>${esc(nm(p))} az apacsok foglya a puebloban.</p><p>Kiválthatod magad 2 nyersanyagért (azonnal szabad vagy, és teljes kört játszol), vagy megpróbálhatsz megszökni.</p>`, opts);
    if (c === 'run') { if (!tryEscape(p)) { render(); return; } } else payRansom(p, +c[1]); }
  H = { acts: 2 - (p.lost || 0), used: {} }; p.lost = 0; p.usedAb = 0; p.placedThisTurn = 0;
  if (H.acts < 2) log(`${nm(p)} ebben a körben csak 1 akciót kap`, 'bad');
  await pendingAsks();
  await pickSpecs(p);
  if (p.ch === 'OS') await vasokol(p);
  while (H.acts > 0 && !over) {
    render(); const a = await nextAction(); if (a.type === 'quit') return; if (a.type === 'end') break;
    await doHuman(p, a); await tokenGuesses(p); await railAsks(p); await showNotice(); render();
  }
  while (p.hand.length > 5 && !over) {
    const i = await ask('Kézlimit: 5 lap', 'Válaszd ki, melyik lapot dobod el.', p.hand.map((c, i) => ({ l: c.n, v: i })));
    G.discard.push(p.hand.splice(i, 1)[0]);
  }
  if (G.players.some(q => q !== p && q.pos === p.pos)) p.st.sharedRounds++;
  H = null;
}
async function pickSpecs(p) { // 3 speciális küldetésből 2 marad – az ember választ
  const pools = (p.pendingPicks || []).slice(); if (p.pendingPick) pools.push(p.pendingPick); if (!pools.length) return; p.pendingPicks = null; p.pendingPick = null;
  for (const pool of pools) {
    const sideTxt = pool.every(s => s.side === 'B') ? 'B oldal' : pool.some(s => s.side === 'A') ? 'A oldal' : 'egyoldalas';
    const body = `<p><b>${sideTxt}</b> speciális küldetései. Hármat húztál, kettőt tartasz meg: <b>kattints arra a két kártyára</b>, amelyiket megtartod.${pool.every(s => s.side === 'B') ? ' Ezek akkor lesznek aktívak, amikor a karaktered a B oldalára fordul.' : ''}</p>` +
      `<div class="cards">${pool.map((s, i) => `<div data-pick="${i}" role="button" tabindex="0">${specCard(s, p, '<span class="slotn pickst">Kattints a kijelöléshez</span>')}</div>`).join('')}</div>`;
    let sel = [];
    while (sel.length !== 2) {
      await ask(`Speciális küldetések – ${sideTxt}`, body, [{ l: 'Megtartom a kijelölt kettőt', v: 1 }], true);
      sel = [...$('mb').querySelectorAll('[data-pick].sel')].map(x => +x.dataset.pick);
    }
    pool.filter((s, i) => sel.includes(i)).forEach(s => p.specs.push({ id: s.id, side: s.side, g: s.g, def: s, done: false }));
  }
  log(`${nm(p)} kiválasztotta a speciális küldetéseit`, 'me'); render();
}
$('mb').addEventListener('click', e => { const c = e.target.closest('[data-pick]'); if (!c) return;
  if (!c.classList.contains('sel') && $('mb').querySelectorAll('[data-pick].sel').length >= 2) return;
  c.classList.toggle('sel'); c.querySelector('.pickst').textContent = c.classList.contains('sel') ? '✔ Megtartom' : 'Kattints a kijelöléshez'; });
async function showNotice() { if (!G.notice) return; const n = G.notice; G.notice = null; render(); await ask(n.t, `<p>${n.s}</p>`, [{ l: 'Tovább', v: 1 }]); }
async function railAsks(p) { while (p.railAsk > 0 && railOptions().length) { p.railAsk--; const o = railOptions(); const to = o.length > 1 ? o[await ask('Vasparipa', 'Merre fektetitek a sínt?', o.map((n, i) => ({ l: NAME[n] + (ZONE[n] === 'I' ? ' (indián föld: Apacsok −1' + (n === 'apacs' ? ', háborús ok' : '') + ')' : ''), v: i })))] : o[0]; layRail(p, to, true); } p.railAsk = 0; }
async function destAsks(p) { if (G.simple) { p.pendingDest = null; return; }
  while (p.pendingDest && p.pendingDest.length) { const q = G.players[p.pendingDest.shift()]; if (!q || !q.dest || q.destOpen) continue; render();
    const tr = CH[p.ch].nyom;
    const g = await ask('Nyomra léptél', `<p><b>${esc(nm(q))}</b> nyomára léptél (${NAME[p.pos]}). Tippeld meg, hová tart (titkos úticél).</p><p>Jó tipp: ${tr ? '2 lap' : '1 lap'}, és a célja lelepleződik.${tr ? ' Nyomolvasóként rossz tippre is húzol 1 lapot.' : ' Rossz tipp: semmi.'}</p><p class="note">Nyomai: ${q.tracks.map(n => NAME[n]).join(', ')}</p>`,
      [...NODES.filter(n => !q.tracks.includes(n)).map(n => ({ l: NAME[n], v: n })), { l: 'Nem tippelek', v: '' }]);
    resolveDest(p, q, g); }
  if (CH[p.ch].hidden && (!p.dest || p.destOpen)) await pickDest(p); }
async function pickDest(p) { render();
  const why = p.destOpen ? 'A célodat kiolvasták, ingyen újat választhatsz (vagy ugyanazt).' : 'Új titkos úticélt kell kitűznöd.';
  const v = await ask('Titkos úticél', `<p>${why}</p><p>Oda kötelező eljutnod, csak utána választhatsz újat. Útközben bármit csinálhatsz. Aki a nyomodra lép, megtippelheti.</p>`, NODES.filter(n => n !== p.pos || p.destOpen).map(n => ({ l: NAME[n], v: n })));
  p.dest = v; p.destOpen = false; log(`${nm(p)} titkos úticélt tűz ki`, 'me'); }
async function tokenGuesses(p) { await destAsks(p); while (p.pendingToks && p.pendingToks.length) { const t = p.pendingToks.shift(); render();
    const all = [...new Set(TOK_FULL)], two = CH[p.ch].nyom;
    const g1 = await ask('Tipp: mit rejt a jelölő?', `<p>Santer jelölőjébe léptél: <b>${NAME[t.node]}</b>. Tippeld meg, mit rejt. Ha eltalálod, kikerülöd: nem hat rád, és Santer nem kap pontot.${two ? ' <b>Nyomolvasóként 2 típust mondhatsz.</b> Ez az első.' : ''}</p>`, all.map(x => ({ l: TOKNAME[x], v: x })));
    let g = [g1]; if (two) g.push(await ask('Nyomolvasás – második tipp', `<p>Első tipp: <b>${TOKNAME[g1]}</b>. Mi a második?</p>`, all.filter(x => x !== g1).map(x => ({ l: TOKNAME[x], v: x }))));
    guessToken(p, t, g); } }
async function pendingAsks() { const w = G.players.find(q => q.ch === 'W' && q.pendingBB !== undefined && q.pendingBB !== null); if (!w) return;
  const q = G.players.find(x => x.id === w.pendingBB); const decider = w.human ? w : q; if (MP && !isMe(decider)) return;
  w.pendingBB = null; render();
  const txt = w.human ? `<p>Itt van veled <b>${esc(nm(q))}</b>. Vérszövetséget kötsz vele? Ha ezután egy indián közösség bizalmát növeli, te +1 GYP-t kapsz.</p>`
    : `<p>Winnetou vérszövetséget ajánl neked. Ha elfogadod, minden alkalommal +1 GYP-t kap, amikor egy indián közösség bizalmát növeled.${q.ch === 'OS' ? ' (Old Shatterhandként te is kapsz +1 GYP-t, amikor Winnetou telepes közösség bizalmát növeli.)' : ''}</p>`;
  const ok = await ask('Vérszövetség', txt, [{ l: 'Igen, vérszövetséget kötünk', v: 1 }, { l: 'Nem', v: 0 }], true);
  if (ok) { w.bb = q.id; log(`Vérszövetség: Winnetou és ${nm(q)}`, 'good'); } else log(`${nm(decider)} nem köt vérszövetséget`); render(); }
async function humanBear(p) { const node = p.pendingBear; if (!node || !G.legend) { p.pendingBear = null; return false; } p.pendingBear = null; render();
  const L = G.legend, efr = L.n === 'Öreg Efraim', pct = Math.round(Math.max(0, Math.min(6, 7 - (6 - p.wl))) / 6 * 100);
  const jut = efr ? '3 GYP-t, 1 trófeát, 3 prémet, és Helldorf bizalma +1' : L.n === 'Fehér bölény' ? '1 trófeát (GYP nem jár érte, csak a Trófeafal-küldetéshez számít), de mindhárom indián közösség bizalma −1 (szent állat) – nem ajánlott' : '1 trófeát';
  const v = await ask(L.n, `<p>Itt van: <b>${esc(L.n)}</b>, legendás állat.${efr ? ' Amíg él, itt nem lehet vadászni.' : ''}</p><p>Dobsz egy kockát + fegyverszint (${p.wl}); ha eléri a 6-ot, elejted (esély ${pct}%), és kapsz ${jut}. Ha 1-et dobsz, megsebesülsz. Ha nem sikerül, az állat marad.</p>`,
    [{ l: `Szembeszállok vele (${pct}%)`, v: 1 }, { l: efr ? 'Most nem' : 'Inkább vadászom / mást csinálok', v: 0 }], true);
  if (v) { const r = bear(p); render(); return true; } render(); return false; }
async function humanMine(p) { const node = p.pendingMine; if (!node) return false; p.pendingMine = null; render(); const ml = p.ml || 1;
  const pct = t => Math.round(Math.max(0, Math.min(6, 7 - (t - ml))) / 6 * 100); const nug = node === 'nugget';
  const k = await ask(`Bányászat – ${NAME[node]}`, `<p>Bemondod, mit keresel, dobsz egy kockát, és hozzáadod a bányászszintedet (${ml}; Csákány 2, Dinamit 3). Ha eléri a célszámot, sikerül.${nug ? ' <b>Nugget-tsil:</b> sikernél +1 arany, de minden próbálkozás Apacsok −1 (a sírok kincse).' : ''}</p>` +
    Object.keys(MINE).map(x => { const P = MINE[x]; return `<div class="sp"><b>${P.n}</b> – célszám ${P.t} (esély ${pct(P.t)}%): ${P.ar + (nug ? 1 : 0)} arany${P.risk ? '. Ha 1-et dobsz, beomlik a táró, és megsebesülsz.' : ''}</div>`; }).join(''),
    [...Object.keys(MINE).map(x => ({ l: `${MINE[x].n} (${pct(MINE[x].t)}%)`, v: x })), { l: 'Most nem bányászom', v: '' }], true);
  if (k) mine(p, node, k); return !!k; }
async function humanHunt(p) { if (await humanBear(p)) { p.pendingHunt = null; await pendingAsks(); return true; } await pendingAsks(); const node = p.pendingHunt; if (!node) return false; p.pendingHunt = null; render();
  const pct = t => Math.round(Math.max(0, Math.min(6, 7 - (t - p.wl))) / 6 * 100);
  const k = await ask(`Vadászat – ${NAME[node]}`, `<p>Dobsz egy kockát, és hozzáadod a fegyverszintedet (${p.wl}). Ha eléri a célszámot, sikerül.${p.ch === 'SH' ? ' Sikeres vadászatnál +1 prém (Sam).' : ''}</p>` +
    Object.keys(PREY).map(x => { const P = PREY[x]; return `<div class="sp"><b>${P.n}</b> – célszám ${P.t} (esély ${pct(P.t)}%): ${P.pr} prém${P.risk ? '. Ha 1-et dobsz, megsebesülsz.' : ''}</div>`; }).join(''),
    [...Object.keys(PREY).map(x => ({ l: `${PREY[x].n} (${pct(PREY[x].t)}%)`, v: x })), { l: 'Most nem vadászom', v: '' }]);
  if (k) hunt(p, node, k); return !!k; }
// Lejátszható csata (teszt-pótlás a rajzolós csatához): minden emberke lő, 5–6 talál, 2 sortűz
const FIG = (dead, col) => `<svg width="26" height="40" viewBox="0 0 26 40" aria-hidden="true"><g stroke="${dead ? 'var(--mute)' : col}" stroke-width="3" fill="none" stroke-linecap="round" opacity="${dead ? .35 : 1}"><circle cx="13" cy="7" r="5"/><path d="M13 12v14M13 16l-8 6M13 16l9-4M22 12l3-5M13 26l-6 12M13 26l6 12"/></g>${dead ? '<path d="M3 3l20 34M23 3L3 37" stroke="var(--bad)" stroke-width="3"/>' : ''}</svg>`;
const DIE = '⚀⚁⚂⚃⚄⚅';
async function playBattle(title, an, A0, bn, B0, cannon, note, pl, canCancel) { // egységes próba: kocka + (harcosok − 2) + ágyú 1 ≥ 3 + védők
  const bonus = A0 - 2 + (cannon ? 1 : 0), target = 3 + B0;
  const go = await ask(title, `${note ? `<p class="note">${note}</p>` : ''}<p><b>${an}</b> a(z) <b>${bn}</b> ellen.</p><p>Dobás: kocka + ${A0 - 2}${cannon ? ' + 1 (ágyú)' : ''} – kell legalább <b>${target}</b> (3 + ${B0}).</p><p class="note">Esély: ${winPct(bonus, target, pl)}%</p>`, canCancel ? [{ l: 'Dobok', v: 1 }, { l: 'Mégse (az akció nem vész el)', v: 0 }] : [{ l: 'Dobok', v: 1 }]) || (canCancel ? 0 : 1);
  if (!go) return null;
  const D = pdie(pl), r = check(bonus, target, D.d);
  log(`${title}: kocka ${r.d}${D.t} + ${bonus} = ${r.tot}, kell ${target} → ${r.win ? 'siker' : 'kudarc'}`, r.win ? 'good' : 'bad');
  await ask(title, `<p style="font-size:42px;margin:4px 0">${DIE[r.d - 1]}</p><p>kocka ${r.d} + ${bonus} = <b>${r.tot}</b>, kell ${target}</p><h3>${r.win ? `${an} győz!` : `${bn} kitart.`}</h3>`, [{ l: 'Tovább', v: 1 }]);
  return { win: r.win, a: r.win ? 1 : 0, b: r.win ? 0 : 1, m: r.m, d: r.d, tot: r.tot, target }; }
async function vasokol(p) { if (H && H.used.vasokol) return;
  const qs = G.players.filter(q => q !== p && q.pos === p.pos); if (!qs.length) return;
  const q = qs.length > 1 ? G.players[await ask('Vasököl', 'Kire sújtasz le?', qs.map(q => ({ l: nm(q), v: q.id })))] : qs[0];
  const c = await ask('Vasököl', `${esc(nm(q))} veled egy mezőn áll. Mit teszel?`, [{ l: '1 lapot elveszek tőle', v: 'lap' }, { l: 'Megsebzem', v: 'seb' }, { l: 'Most nem', v: '' }]);
  if (!c) return; if (H) H.used.vasokol = 1; log(`${nm(p)} Vasököl: ${nm(q)}`); p.st.ability++;
  if (q.ch === 'SH' && hasSpec(q, 'Kotel')) { complete(q, 'Kotel'); return; }
  if (c === 'lap' && q.hand.length) { const k = q.hand.splice(Math.floor(rnd() * q.hand.length), 1)[0]; addHand(p, k); log(`${nm(p)} elvett egy lapot: ${k.n}`); } else wound(q, 'Vasököl');
}
function tollOk(p, n) { return n !== 'kiowa' || p.ch === 'T' || p.f.refuge || p.tollFree || p.pr >= 1; }
function payToll(p, n) { if (n === 'kiowa' && p.ch !== 'T' && !p.f.refuge && !p.tollFree) { p.pr--; const t = inGame('T'); if (t) t.pr++; log(`${nm(p)} kiowa vámot fizet (1 prém${t ? ' Tanguának' : ''})`); } }
function reach(p) {
  const R = {}; if (!H) return R;
  if (G.step) { if (p.mv < 1 || H.acts < 1) return R; // passzolós mód: 1 mozgással 1 vagy 2 mező bármerre
    ADJ[p.pos].forEach(e => { if (tollOk(p, e.to)) R[e.to] = { cost: 1, via: null }; });
    if (canRide(p)) railLine().forEach(n => { if (n !== p.pos && !R[n] && tollOk(p, n)) R[n] = { cost: 1, via: null, rail: true }; });
    ADJ[p.pos].forEach(e => { if (e.c !== 1 || e.to === 'kiowa') return; ADJ[e.to].forEach(e2 => { if (e2.c === 1 && e2.to !== p.pos && !R[e2.to] && tollOk(p, e2.to)) R[e2.to] = { cost: 1, via: e.to }; }); });
    return R; }
  ADJ[p.pos].forEach(e => { const c = p.horse ? Math.max(1, e.c - 1) : e.c; if (c <= H.acts && tollOk(p, e.to)) R[e.to] = { cost: c, via: null }; });
  if (canRide(p) && H.acts >= 1) railLine().forEach(n => { if (n !== p.pos && !R[n] && tollOk(p, n)) R[n] = { cost: 1, via: null, rail: true }; }); // Vasparipa-utazás
  if (p.horse) ADJ[p.pos].forEach(e => { if (e.c !== 1 || e.to === 'kiowa') return; ADJ[e.to].forEach(e2 => { if (e2.c === 1 && e2.to !== p.pos && !R[e2.to] && tollOk(p, e2.to)) R[e2.to] = { cost: 1, via: e.to }; }); });
  return R;
}
const STAY = ['nugget', 'kanyon', 'vadasz', 'pecos', 'ranch', 'tisztas', 'apacs'];
function playable(p, c) {
  if (c.k === 'm') return c.loc.includes(p.pos) && c.ok(p) && canPay(p, c.cost);
  return equipPlace(c, p.pos) && canPay(p, costFor(p, c)) && !(c.tag === 'w3' && p.st.legendW >= 1);
}
function whyNot(p, c) {
  const miss = k => Object.keys(k || {}).filter(r => r !== 'card' && k[r] && p[r] < k[r]).map(r => `${k[r] - p[r]} ${RES[r]}`).concat(k && k.card && p.hand.length < 2 ? ['1 másik lap'] : []);
  if (c.k === 'm') { if (!c.loc.includes(p.pos)) return `Nem itt: ${c.loc.length > 6 ? 'bárhol' : c.loc.map(l => NAME[l]).join(' / ')}`;
    if (!c.ok(p)) return 'A feltétele még nem teljesül'; const m = miss(c.cost); return m.length ? `Hiányzik: ${m.join(', ')}` : ''; }
  if (c.tag === 'w3' && p.st.legendW >= 1) return 'Már van kijátszott legendás fegyvered (csak 1 lehet)';
  if (!equipPlace(c, p.pos)) return `Nem itt: ${equipWhere(c)}`; const m = miss(costFor(p, c)); return m.length ? `Hiányzik: ${m.join(', ')}` : ''; }
function specOk(p) { return hereSpecs(p).filter(s => !['Kotel'].includes(s.id)); }

function abilities(p) {
  const here = p.pos, L = [];
  if (p.ch === 'W' && COMM.includes(here) && !p.usedAb && G.trust[here] < 4 && G.state !== 'haboru')
    L.push({ l: `Tárgyalás: ${CNAME[here]} +1, +1 lap${G.trust[here] === -1 ? ', +1 GYP (0-ra emelkedik)' : ''} (${(p.targyalas || 0)}/8)`, f: () => { p.usedAb = 1; const before = G.trust[here]; trust(here, 1, p); addHand(p, drawCard()); p.targyalas = (p.targyalas || 0) + 1; if (!G.talk.includes(here) && G.talk.length < 3) G.talk.push(here); p.st.ability++; log(`${nm(p)} tárgyal: ${CNAME[here]} +1, +1 lap`, 'good');
      if (before < 0 && G.trust[here] >= 0) { gyp(p, 1, 'képesség'); log('A bizalom 0-ra emelkedett: +1 GYP'); } } });
  if (p.ch === 'T' && p.side === 'A' && INDIAN.includes(here) && !p.usedAb && G.trust[here] > -4)
    L.push({ l: `Uszítás: ${CNAME[here]} −1, +1 lap (haditoll ${p.tolls}/3)`, f: () => { p.usedAb = 1; const before = G.trust[here]; trust(here, -1, p); addHand(p, drawCard()); p.uszitas = (p.uszitas || 0) + 1;
      log(`${nm(p)} uszít: ${CNAME[here]} −1`, 'bad'); if (before >= 0 && G.trust[here] < 0) { gyp(p, 1, 'képesség'); log('A bizalom 0 alá esett: +1 GYP'); } p.st.ability++;
      p.tolls++; tollWar(p); } });
  if (p.ch === 'T' && p.side === 'A' && here === 'apacs' && hasSpec(p, 'TA1') && !p.f.stoleHorses)
    L.push({ l: 'Lólopás az apacsoktól (a TA1 küldetéshez)', f: () => { p.f.stoleHorses = true; log(`${nm(p)} lovakat lop az apacsoktól`); } });
  if (p.ch === 'K' && COMM.includes(here) && !G.taught[here] && p.teach < 5)
    L.push({ l: `Tanítás: ${CNAME[here]} +1 (${p.teach + 1}. tanítás)`, f: () => { G.taught[here] = 1; p.teach++; trust(here, 1, p); p.st.ability++; log(`${nm(p)} tanít: ${CNAME[here]} +1`);
      if (p.teach >= 2) addHand(p, drawCard()); if (p.teach === 3) gyp(p, 2, 'tábla'); if (p.teach === 5) gyp(p, 3, 'tábla'); } });
  if (p.ch === 'N' && p.herbs > 0) G.players.filter(q => q !== p && q.pos === here && q.wounds > 0).forEach(q =>
    L.push({ l: `Gyógyítás: ${nm(q)} (1 gyógynövény, +1 GYP)`, f: () => { p.herbs--; G.herbSupply++; q.wounds--; p.healCount++; if (p.healCount >= 3 && q.wounds > 0) q.wounds--; p.st.healed++; gyp(p, 1, 'képesség'); p.st.ability++; log(`${nm(p)} meggyógyítja: ${nm(q)}`, 'good'); } }));
  if (p.ch === 'M') G.tokens.filter(t => DIST[here][t.node] <= 1 && !G.patrols.includes(t.node)).forEach(t =>
    L.push({ l: `Járőr: ${NAME[t.node]} (jelölő levétele)`, f: () => { if (G.patrols.length >= 2) G.patrols.shift(); G.patrols.push(t.node); G.tokens.splice(G.tokens.indexOf(t), 1); p.st.tokRemoved++; p.st.ability++; log(`${nm(p)} járőrt küld: ${NAME[t.node]} (jelölő levéve)`); } }));
  if (p.ch === 'S' && p.tokPool.length && p.placedThisTurn < 1) {
    const cands = [here, ...ADJ[here].filter(e => e.c === 1).map(e => e.to)].filter(n => !G.patrols.includes(n) && !G.tokens.some(t => t.node === n));
    if (cands.length) L.push({ l: 'Les: jelölő lerakása', f: async () => {
      const node = await ask('Les', 'Hova teszed a jelölőt? (a te meződ vagy egy szomszédos)', cands.map(n => ({ l: NAME[n], v: n })));
      const types = [...new Set(p.tokPool)];
      const type = await ask('Les', 'Melyik jelölőt teszed le? (a többiek csak a hátát látják)', types.map(t => ({ l: `${TOKNAME[t]} (${p.tokPool.filter(x => x === t).length} db)`, v: t })));
      p.tokPool.splice(p.tokPool.indexOf(type), 1); G.tokens.push({ node, type }); p.placedThisTurn++; p.st.ability++; log(`${nm(p)} jelölőt rak le: ${NAME[node]}`); } });
  }
  return L;
}
function locOpts(p) {
  const here = p.pos, L = []; const add = (k, l, f) => { if (!H.used[here + k]) L.push({ k, l, f }); };
  if (COMM.includes(here) && !p.gifted[here]) {
    const cur = INDIAN.includes(here) ? 'pr' : 'ar';
    const gift = r => () => { p[r]--; trust(here, 1, p); p.gifted[here] = 1; log(`${nm(p)} ajándékot ad: ${CNAME[here]} +1`); };
    if (p[cur] >= 1) add('gift2', `Ajándék: 1 ${RES[cur]} → ${CNAME[here]} +1`, gift(cur));
  }
  if (here === 'bolt') {
    G.row.forEach((c, i) => { if (c.k === 'e' && canPay(p, costFor(p, c))) add('buy', `Megveszem a sorból: ${c.n} (${costTxt(costFor(p, c))})`, () => { pay(p, costFor(p, c)); G.row.splice(G.row.indexOf(c), 1); G.row.push(drawCard()); c.eff(p); p.st.equip++; if (c.tag === 'w3') p.st.legendW++; log(`${nm(p)} megveszi: ${c.n}`); }); });
    if (p.ch === 'N' && p.herbs >= 2) add('med', 'Gyógyszer eladása: 2 gyógynövény → 2 GYP', () => { p.herbs -= 2; G.herbSupply += 2; gyp(p, 2, 'gyógyszer'); p.st.medSold++; log(`${nm(p)} gyógyszert ad el (+2 GYP)`, 'good'); });
    if (p.pr >= 2) add('x1', 'Csere: 2 prém → 1 arany', () => { p.pr -= 2; p.ar++; });
    if (p.ar >= 2) add('x2', 'Csere: 2 arany → 1 prém', () => { p.ar -= 2; p.pr++; });
  }
  if (here === 'helldorf' && p.ar >= 2) add('x2h', 'Csere: 2 arany → 1 prém', () => { p.ar -= 2; p.pr++; });
  if (here === 'komancs' && p.pr >= 1) add('x3', 'Csere: 1 prém → 2 arany', () => { p.pr--; p.ar += 2; });
  if (canBuildRail(p))
    add('rail', `Vasparipa – sínépítés (${G.rail}/6): ${railCost(p)} arany → 1 sín, +2 GYP${p.dyn ? ' (dinamittal olcsóbb)' : ''}${G.state === 'haboru' ? ' (háborúban +1 arany)' : ''}; most ${ZONE_NEV[RAIL_ZONES[G.rail]]} jön`, async () => { const o = railOptions(); const to = o.length > 1 ? o[await ask('Vasparipa', 'Merre fektetitek a sínt?', o.map((n, i) => ({ l: NAME[n] + (ZONE[n] === 'I' ? ' (indián föld: Apacsok −1' + (n === 'apacs' ? ', háborús ok' : '') + ')' : ''), v: i })))] : o[0]; p.ar -= railCost(p); layRail(p, to); gyp(p, 2, 'vasút'); log(`${nm(p)} sínt fektet a Vasparipának (+2 GYP)`); });
  if (here === 'fort') {
    if (p.wl < 2 && p.ar >= 2) add('gun', 'Fegyver: 2 arany → 2. szintű fegyver', () => { p.ar -= 2; p.wl = 2; log(`${nm(p)} fegyvert vesz`); });
    const m = inGame('M'); if (m && !G.cannonSold && p !== m && p.ar >= 3 && G.state === 'haboru') add('cannon', 'Merril ágyúja: 3 arany Merrilnek', () => { p.ar -= 3; m.ar += 3; p.cannon = true; G.cannonSold = true; log(`${nm(p)} megveszi Merril ágyúját`); });
  }
  if (G.rail > 0 && railLine().includes(here) && railBlocked()) L.push({ k: 'railno', off: true, l: `Vonatozás most nem megy: banditák állnak a vonalon (${G.bandits.filter(b => railLine().includes(b.node)).map(b => NAME[b.node]).join(', ')}). Kergesd el őket!` });
  if (false) L.push({ k: 'railno', l: `Sínépítés most nem megy: ${!railOptions().length ? 'a Vasparipa vonala kész (6/6)' : banditAt(here) ? 'banditák vannak itt' : p.ar < railCost(p) ? `${railCost(p)} arany kell` : 'már építettél ebben a körben'}`, f: null, off: true });
  if (tollReady(p)) add('toll', 'Háborús ok lerakása ide (3 haditoll, a feszültség negatív)', () => placeTollWar(p));
  if (p.ch === 'S' && p.side === 'B' && hasSpec(p, 'SB2') && ['bolt', 'helldorf'].includes(here) && p.hand.some(c => c.k === 'e'))
    add('sell', 'Eszköz eladása: +1 arany (Burton küldetés)', () => { const i = p.hand.findIndex(c => c.k === 'e'); G.discard.push(p.hand.splice(i, 1)[0]); p.ar++; p.st.sold++; });
  return L;
}
async function doSpecial(p, s) {
  const id = s.id, dice = (lbl, v) => log(`Kocka (${lbl}): ${v}`);
  if (id === 'TA3') { const B0 = Math.max(0, (G.mil[p.pos] || 3) - 1); const r = await playBattle(`Rajtaütés – ${CNAME[p.pos]}`, 'Tangua harcosai', 4, `${CNAME[p.pos]} védői (meglepetés: −1)`, B0, false, 'Ha legalább 3-mal túldobod a szükséges értéket: VÉRENGZÉS (a bizalom 0-ra esik, ha negatív volt, további −2; −1 GYP).'); if (raid(p, r)) complete(p, 'TA3'); return; }
  if (id === 'MAh' || id === 'TB6') { const r = await playBattle('Harc a banditákkal', esc(nm(p)) + ' emberei', 2 + p.wl, 'Banditák', 3, p.cannon, undefined, p); if (fightBandit(p, r)) complete(p, id); return; }
  if (id === 'OS1') { const r = d6(); dice('grizzly, 4+ kell', r); if (r >= 4) complete(p, 'OS1'); else wound(p, 'grizzly'); return; }
  if (id === 'OS4') { const r = pdie(p).d; dice(`istenítélet, dobás + ${p.wl} ≥ 5`, r); if (r + p.wl >= 5) { complete(p, 'OS4'); trust('apacs', 1, p); } else wound(p, 'istenítélet'); return; }
  if (id === 'TKes') { const q = G.players.find(q => q !== p && q.pos === 'kiowa'); const won = duel(p, q); const L0 = G.log[G.log.length - 1].s; await ask('Késpárbaj a kalumet szavára', `<p>${esc(L0)}</p><h3>${won ? 'Te nyersz!' : 'Elvesztetted a párbajt, sebet kapsz.'}</h3>`, [{ l: 'Tovább', v: 1 }]); if (won) { complete(p, 'TKes'); trust('kiowa', 1, p); } else log('Elvesztetted a párbajt', 'bad'); return; }
  if (id === 'MAh' || id === 'TB6') { if (fightBandit(p)) complete(p, id); return; }
  if (id === 'MB1') { if (battleVs(p, p.pos)) complete(p, 'MB1'); else log('A csata elveszett', 'bad'); return; }
  if (id === 'MB2') { const r = await playBattle('A fort ostroma', 'Merril és a fort védői', 5 + (p.cannon ? 1 : 0), 'Ostromlók', 4, p.cannon, 'Siker: a küldetés teljesül. Kudarc: az ostrom véget ér, a küldetés megmarad.', p); G.fortAttack = false; if (r.win) complete(p, 'MB2'); else log('Az ostrom visszaverése nem sikerült', 'bad'); return; }
  if (id === 'MB3') { const r = await playBattle('A telepek felmentése', esc(nm(p)) + ' emberei', 2 + p.wl, banditAt(p.pos) ? 'Banditák' : 'Támadók', 3, p.cannon, 'Siker: +5 GYP, a banditák vagy a háborús ok lekerül. Kudarc: sebet kapsz, a küldetés megmarad, később újra próbálhatod.', p); if (r.win) complete(p, 'MB3'); else wound(p, 'felmentés'); return; }
  complete(p, id);
}
async function doHuman(p, a) {
  const v = a.v;
  if (a.type === 'move') { const R = reach(p)[v]; if (!R) return; H.acts -= R.cost;
    if (R.via) { payToll(p, R.via); arrive(p, R.via, true); logMove(p, R.via); }
    payToll(p, v); arrive(p, v, true); logMove(p, v); await tokenGuesses(p); await humanHunt(p); return; }
  if (a.type === 'stay') { H.acts--; log(`${nm(p)} helyben marad: ${NAME[p.pos]} (a mező funkciója újra)`, 'me'); locFunc(p, p.pos, true); const did = (await humanHunt(p)) | (await humanMine(p));
    if (!did && ['nugget', 'kanyon', 'vadasz'].includes(p.pos)) { H.acts++; log(`${nm(p)} meggondolta magát: nem bányászik / vadászik, az akció visszajár`, 'me'); } return; } // kilépés akcióvesztés nélkül (Dave, 2026-12-25)
  if (a.type === 'take') { const i = +v; H.acts--; const c = G.row.splice(i, 1)[0]; addHand(p, c); G.row.push(drawCard()); p.st.rowTake++; log(`${nm(p)} elveszi a nyílt sorból: ${c.n}`, 'me'); return; }
  if (a.type === 'blind') { H.acts--; addHand(p, drawCard()); addHand(p, drawCard()); p.st.blind++; log(`${nm(p)} 2 lapot húz vakon`, 'me'); return; }
  if (a.type === 'play') { const c = p.hand[+v]; if (!c || !playable(p, c)) return; H.acts--;
    if (c.k === 'm') { let drop = null;
      if (c.cost.card) { const opts = p.hand.map((k, j) => ({ l: k.n, v: j })).filter(o => o.v !== +v); opts.push({ l: 'Mégse (az akció nem vész el)', v: -1 });
        const j = await ask(c.n, 'Ennek a küldetésnek a költsége 1 lap. Melyiket dobod el?', opts); if (j === -1 || j == null) { H.acts++; return; } drop = p.hand[j]; }
      pay(p, c.cost); p.hand.splice(p.hand.indexOf(c), 1); if (drop) G.discard.push(p.hand.splice(p.hand.indexOf(drop), 1)[0]);
      gyp(p, c.gyp, 'normál'); c.eff(p); p.st.missions++; log(`${nm(p)} teljesíti: ${c.n} (+${c.gyp})`, 'good');
      const sam = inGame('SH'); if (sam && sam !== p && sam.pos === p.pos) { gyp(sam, 1, 'mentor'); sam.st.mentor++; log('Sam Hawkens mentor: +1 GYP'); }
      G.discard.push(c); }
    else { pay(p, costFor(p, c)); p.hand.splice(+v, 1); c.eff(p); p.st.equip++; if (c.tag === 'w3') p.st.legendW++; log(`${nm(p)} felszerelés: ${c.n}`, 'good'); }
    return; }
  if (a.type === 'spec') { const s = specOk(p).find(s => s.id === v); if (!s) return; H.acts--; await doSpecial(p, s); return; }
  if (a.type === 'ab') { const L = abilities(p); const x = L[+v]; if (!x) return; H.acts--; await x.f(); return; }
  if (a.type === 'loc') { const L = locOpts(p); const x = L[+v]; if (!x) return; H.used[p.pos + x.k] = 1; await x.f(); return; }
  if (a.type === 'peace') { H.acts--; log(`${nm(p)} elszívja a békepipát`, 'good'); makePeace(p); p.st.peaceMade++; return; }
  if (a.type === 'unwar') { H.acts--; removeWar(p); return; }
  if (a.type === 'vasokol') { await vasokol(p); return; }
  if (a.type === 'fire') { if (!p.fire) return; if (G.plan && H.tok !== 'la' && H.tok !== 'jo') return; p.fire = false; H.acts++; log(G.plan ? `${nm(p)} tábortüzet rak: ezt a helyszíni akcióját kétszer hajthatja végre` : `${nm(p)} tábortüzet rak: +1 akció`, 'good'); return; }
  if (a.type === 'duel') { const q = G.players.find(q => q.id == a.v); if (!q || q.pos !== p.pos) return; H.acts--; challenge(p, q); return; }
  if (a.type === 'attack') { if (!canAttack(p)) return; H.acts--; const c = p.pos; const r = await playBattle(`Támadás – ${CNAME[c]}`, esc(nm(p)) + ' harcosai', 2 + p.wl, `${CNAME[c]} védői`, G.mil[c], p.cannon, `Győzelem: +${ATTACK_GYP(c)} GYP. A közösség bizalma mindenképp −1. Vereség: seb.`, p, true); if (!r) { H.acts++; return; } attackComm(p, r); return; }
  if (a.type === 'kaltake') { const f = kalFree(p); if (f) kalTake(p, f); return; }
  if (a.type === 'kal') { const x = kalHere(p); if (!x) return; H.acts--; const n0 = G.log.length; kalTry(p, a.v === '1'); await ask(x.s.nev, G.log.slice(n0).map(l => `<p>${esc(l.s)}</p>`).join(''), [{ l: 'Tovább', v: 1 }]); return; }
  if (a.type === 'bandit') { if (!banditAt(p.pos)) return; H.acts--; const r = await playBattle('Banditák elkergetése', esc(nm(p)) + ' emberei', 2 + p.wl, 'Banditák', 3, p.cannon, undefined, p, true); if (!r) { H.acts++; return; } chaseBandit(p, r); return; }
}
function canPeace(p) { return pipeHolder(p) && G.state !== 'beke' && peaceReady() && !(p.ch === 'T' && p.side === 'A') && p.ch !== 'S'; }
function canUnwar(p) { return canRemoveWar(p) && G.war.some(w => w.node === p.pos); }

// ---------- modális ablak ----------
let modalRes = null;
function ask(t, body, opts, noFocus) {
  return new Promise(r => { modalRes = r; $('mt').textContent = t; $('mb').innerHTML = body;
    $('mo').innerHTML = opts.map((o, i) => `<button data-m="${i}">${esc(o.l)}</button>`).join(''); $('modal').classList.add('on'); $('modal')._o = opts; requestAnimationFrame(() => fitCards($('mb')));
    const b = $('mo').querySelector('button'); if (b && !noFocus) b.focus(); else if (document.activeElement) document.activeElement.blur(); });
}
function closeModal() { $('modal').classList.remove('on'); }
{ // a felugró ablak a címénél (vagy a ✥ jelnél) fogva elhúzható; a helyét megjegyzi, de mindig a képernyőn belül tartja
  const card = $('modal').querySelector('.card'); let d = null; const pos = { x: 0, y: 0 };
  const clamp = () => { card.style.transform = 'none'; const r = card.getBoundingClientRect(), W = innerWidth, Hh = innerHeight;
    pos.x = Math.max(-r.left + 4 - 0, Math.min(W - r.right - 4, pos.x)); pos.y = Math.max(-r.top + 4, Math.min(Hh - r.top - 48, pos.y)); card.style.transform = `translate(${pos.x}px,${pos.y}px)`; };
  // fogás: a fejléc-sáv bárhol; egérrel az ablak bármely üres része is (gombok, kártyák, tokenek, görgethető listák kivételével)
  const grab = e => { const t = e.target; if (t.closest('.mbar')) return true; if (e.pointerType !== 'mouse') return false;
    return !t.closest('button,a,input,select,textarea,label,[data-pick],[data-chip],[data-ds],[data-from],.kv,.cards,.tboard,.tsupply'); };
  card.addEventListener('pointerdown', e => { if (!grab(e)) return; e.preventDefault(); d = { x: e.clientX - pos.x, y: e.clientY - pos.y }; card.classList.add('dragging'); try { card.setPointerCapture(e.pointerId); } catch (_) {} });
  card.addEventListener('pointermove', e => { if (!d) return; pos.x = e.clientX - d.x; pos.y = e.clientY - d.y; card.style.transform = `translate(${pos.x}px,${pos.y}px)`; });
  const end = () => { if (d) { d = null; card.classList.remove('dragging'); clamp(); } }; card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  new MutationObserver(() => { if ($('modal').classList.contains('on')) requestAnimationFrame(clamp); }).observe($('modal'), { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { if ($('modal').classList.contains('on')) clamp(); }); }
$('mo').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const o = $('modal')._o[+b.dataset.m]; closeModal(); const r = modalRes; modalRes = null; if (r) r(o.v); });

// ---------- automatikus mentés (Dave, 2026-12-20: minden emberi játék mentődjön) ----------
let dbP = null, saveTimer = null, saving = false, saveAgain = false;
const inClaude = () => !!(window.claude && window.claude.use);
const getMpDb = () => inClaude() ? getDb() : Promise.resolve(typeof P2P !== 'undefined' ? P2P.api : null); // Claude nélkül: böngésző–böngésző parti (p2p.js)
const getDb = () => dbP || (dbP = (window.claude && window.claude.use ? window.claude.use('db') : Promise.resolve(null)).catch(() => null));
function gameRecord() { const me = human(); const r = [...G.players].sort((a, b) => b.gyp - a.gyp);
  return { id: G.saveId, seed: SEED, started: G.startedAt, updated: Date.now(), round: G.round, over: !!over, me: me ? CH[me.ch].nev : '',
    players: G.players.map(p => `${CH[p.ch].nev}${p.human ? ' (te)' : ''}: ${p.gyp}`).join(', '), leader: `${nm(r[0])} ${r[0].gyp}`,
    notes: allLog().filter(e => e.s.startsWith('TESZTJEGYZET')).length, log: logText() }; }
function scheduleSave() { if (!G || !G.saveId) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 1200); }
async function saveNow() { if (!G || !G.saveId) return; if (saving) { saveAgain = true; return; } saving = true; const rec = gameRecord();
  try { localStorage.setItem('winnetou-jatek-' + rec.id, JSON.stringify(rec)); } catch (e) {}
  let ok = false; try { const db = await getDb(); if (db) { await db.doc('jatekok/' + rec.id).set(rec); ok = true; } } catch (e) {}
  const st = $('savestate'); if (st) st.textContent = ok ? `Mentve (${new Date().toLocaleTimeString('hu-HU')})` : 'Mentve ebben a böngészőben (felhőbe most nem sikerült)';
  saving = false; if (saveAgain) { saveAgain = false; scheduleSave(); } }
window.addEventListener('pagehide', () => { if (G && G.saveId) try { localStorage.setItem('winnetou-jatek-' + G.saveId, JSON.stringify(gameRecord())); } catch (e) {} });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
let savedRecs = [];
async function listSaved() { const box = $('savedlist'); const m = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('winnetou-jatek-')) { const r = JSON.parse(localStorage.getItem(k)); m[r.id] = r; } } } catch (e) {}
  try { const db = await getDb(); if (db) { const q = await db.collection('jatekok').orderBy('updated', 'desc').limit(50).get(); q.docs.forEach(d => { const r = d.data(); if (!m[r.id] || m[r.id].updated < r.updated) m[r.id] = r; }); } } catch (e) {}
  savedRecs = Object.values(m).sort((a, b) => b.updated - a.updated);
  box.innerHTML = savedRecs.length ? savedRecs.map((r, i) => `<div class="sp"><b>${esc(new Date(r.started).toLocaleString('hu-HU'))}</b> · te: ${esc(r.me)} · ${r.round}. forduló${r.over ? ' · véget ért' : ''} · jegyzet: ${r.notes}<br><span class="note">${esc(r.players)}</span><div class="row" style="margin-top:6px"><button data-sv="${i}">Napló megnézése / másolása</button></div></div>`).join('') : 'Még nincs mentett játék.'; }
$('savedlist').addEventListener('click', e => { const b = e.target.closest('[data-sv]'); if (!b) return; const r = savedRecs[+b.dataset.sv]; if (!r) return;
  const t = r.log; if (navigator.clipboard) navigator.clipboard.writeText(t).catch(() => {});
  ask('Mentett napló', `<p class="note">A napló a vágólapra került (ha a böngésző engedi). Innen is kijelölheted.</p><textarea readonly style="width:100%;min-height:50vh">${esc(t)}</textarea>`, [{ l: 'Bezárás', v: 1 }]); });
setTimeout(listSaved, 50);

// ---------- napló ----------
window.onLog = () => { if (!$('game').hidden) { drawLog(); checkToasts(); } scheduleSave(); };
function drawLog() {
  $('log').innerHTML = allLog().slice(-250).map(e => `<div class="${e.cls}">${e.r ? `<span class="note">F${e.r}</span> ` : ''}${esc(e.s)}</div>`).join('');
}
function logText() { return allLog().map(e => `F${e.r} ${e.s}`).join('\n'); }
function copyLog() {
  const t = logText(); const box = $('logtxt'); box.value = t;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { log('A napló a vágólapra került.'); }).catch(() => { box.hidden = false; box.select(); });
}
$('copy').addEventListener('click', copyLog);
$('addnote').addEventListener('click', async () => { const v = $('note').value.trim(); if (!v || !G) return; $('note').value = '';
  if (MP) { const db = await getMpDb(); try { await db.collection('partik/' + MP.code + '/jegyzetek').add({ r: G.round, s: `TESZTJEGYZET (${myName()}): ${v}`, t: Date.now() }); } catch (e) { mpNote('A jegyzet mentése nem sikerült.'); } return; }
  log(`TESZTJEGYZET: ${v}`, 'big'); });
$('note').addEventListener('keydown', e => { if (e.key === 'Enter') $('addnote').click(); });

// ---------- rajzolás ----------
function render() {
  if (!G) return; const me = human(); const myTurn = !!H && G.cur === me;
  $('chips').innerHTML = [`${G.round}. forduló`, STATE[G.state], `Bizalom összesen: ${sum() > 0 ? '+' : ''}${sum()}`, `Háborús ok: ${G.war.length}`, `Vasparipa: ${rr().n}/${RAIL_LEN} sín${RAIL_LEN - rr().n <= 2 && !railDone() ? ' – HAMAROSAN VÉGE!' : ''}${railStopped() ? ' (banditák állítják meg)' : ''}`].map(t => `<span class="chip">${t}</span>`).join('');
  $('tchips').innerHTML = $('chips').innerHTML + (false ? '<span class="chip" title="">Egyszerűsített szabályok</span>' : ''); { const sc = $('tchips').children[1]; if (sc) sc.classList.add('st-' + G.state); }
  { const s = sum(), at = v => Math.max(0, Math.min(100, (v + 12) / 36 * 100));
    { const n = rr().n, left = RAIL_LEN - n, st = [5]; const L = RAIL_LEGS[rr().leg]; if (rr().leg !== 'start') st.push(5 + L.legs[0][1]); // sínszámláló (Dave, 2026-12-28)
      $('railbar').className = left <= 2 ? 'end' : ''; $('railbar').innerHTML = `<b><span>🚂 Vasparipa: <big>${n} / ${RAIL_LEN}</big> sín</span><span>${railDone() ? 'kész – vége a játéknak' : left === 1 ? 'még 1 sín: ez az utolsó forduló!' : `még ${left} sín a játék végéig`}${railStopped() ? ' · banditák állítják meg' : ''}</span></b><div class="rb" title="A Vasparipa minden forduló végén 1 sínnel épül; a 15. sínnél vége a játéknak. A keretes mezők állomások.">${Array.from({ length: RAIL_LEN }, (_, i) => `<i class="${i < n ? 'on' : ''}${st.includes(i + 1) || i + 1 === RAIL_LEN ? ' st' : ''}"></i>`).join('')}</div>`; }
    $('tension').innerHTML = `<b><span>Feszültség (a bizalmak összege)</span><span>${s > 0 ? '+' : ''}${s} · ${G.state === 'beke' ? `béke van – megtörik, ha ${PEACE_BREAK_RED} piros háborús ok lesz, vagy ${warSum()}` : G.state === 'haboru' ? 'háború van' : peaceReady() ? 'béke köthető' : s >= peaceSum() ? `béke: még ${peacePos() - positives()} pozitív közösség kell` : s <= warSum() ? 'háborús ok esetén háború!' : `béke: +${peaceSum()} és ${peacePos()} pozitív közösség kell (most ${positives()} pozitív) · háború: ${warSum()} vagy ${warRed()} piros ok`}</span></b><div class="bar" style="background:linear-gradient(90deg,var(--bad) 0 ${at(warSum())}%,var(--line) ${at(warSum())}% ${at(peaceSum())}%,var(--good) ${at(peaceSum())}% 100%)"><span class="mk" style="left:${at(warSum())}%">⚔ ${warSum()} háború</span><span class="mk" style="left:${at(peaceSum())}%">☮ +${peaceSum()} béke</span><i style="left:${at(s)}%"></i></div>`; }
  $('trust').innerHTML = COMM.map(c => `<div class="tr"><b><span>${CNAME[c]}${G.taught[c] ? ' ✦' : ''}</span><span>${G.trust[c] > 0 ? '+' : ''}${G.trust[c]}</span></b><div class="bar"><i style="left:${(G.trust[c] + 5) * 10}%"></i></div></div>`).join('');
  drawMap(me, myTurn);
  // esemény
  const ev = G.lastEvent; $('event').className = ev ? 'card on' : 'card';
  $('event').innerHTML = ev ? `<h3>Esemény (${ev.r}. forduló vége): ${esc(ev.n)}</h3>${ev.h ? `<div class="note"><i>${esc(ev.h)}</i> · Napló ${ev.no}.</div>` : ''}<div>${esc(ev.d)}</div>` : '';
  // akciók
  let h = '';
  if (over) h = '<h3>A játék véget ért</h3><button data-x="1" id="again">Új játék</button>';
  else if (!myTurn) h = waitText();
  else {
    const p = me; h = G.plan && H && H.plan ? `<h3>A te lépésed – most: ${TOKI[H.tok]} ${TOKN[H.tok]} akció</h3>${boardHTML(p)}<p class="note">Kirakott tokenek ebben a lépésben: <b>${pairTxt(H.plan)}</b>${H.tokNext.length ? ` (utána: ${pairTxt(H.tokNext)})` : ''}. A következő lépésedre kirakva: <b>${(p.q || []).map(pairTxt).join(' | ') || '–'}</b>. Maradék a karaktertábládon: 🥾 ${p.pool.mv} · ✋ ${p.pool.la}${p.wt ? ` · 🩸 sebtoken ${p.wt} (kidőltél: a forduló végéig foglal helyet; addig nem kaphatsz új tokent)` : ''} · tokenhely: ${planHas(p)}/${PLAN_MAX}${p.ext && p.ext.mv + p.ext.la ? ` · szerzett állandó tokenek: 🥾 +${p.ext.mv} ✋ +${p.ext.la}` : ''}. A forduló akkor ér véget, ha mindenki elhasználta a tokenjeit.</p>` : G.step ? `<h3>A te lépésed – még ${H.acts} akció</h3><p class="note">Ebben a fordulóban maradt: 🥾 mozgás <b>${p.mv}</b> · ✋ helyszíni akció <b>${p.la}</b>. Lépésenként 1–2 akció, aztán a következő játékos jön. 1 mozgással 1 vagy 2 mezőt mehetsz. Bármikor passzolhatsz.</p>` : `<h3>A te köröd – ${H.acts} akció maradt</h3>${p.dest ? `<p class="note">🎯 Titkos úticél: <b>${NAME[p.dest]}</b>${p.destOpen ? ' (kiolvasták – a kör elején újat választhatsz)' : ' – oda kötelező eljutnod'}</p>` : ''}`;
    const R = reach(p);
    h += `<p class="note">Utazás: kattints egy kiemelt mezőre a térképen${p.horse ? ' (lóval 2 mezőt is mehetsz 1 akcióért)' : ''}. Kiowa faluba belépni 1 prém vám (kivéve Tangua). Vadászat (Vadászterület, Pecos-gázló) és bányászat (Kanyon/Ezüst-tó, Nugget-tsil): 1 akció, kocka + fegyver- vagy bányászszint.</p><div class="acts">`;
    if (STAY.includes(p.pos)) h += `<button data-a="stay">${G.legend && G.legend.node === p.pos ? `${G.legend.n}: szembeszállok` : ['vadasz', 'pecos'].includes(p.pos) ? 'Vadászat' : ['nugget', 'kanyon'].includes(p.pos) ? 'Bányászat' : p.pos === 'ranch' ? 'Ranch-munka: +1 arany' : 'Helyben maradok'} (1 akció)</button>`;
    if (p.fire && G.plan) { if (H && (H.tok === 'la' || (H.tok === 'jo' && p.mv > 0))) h += `<button class="main" data-a="fire">Tábortűz: ezt a helyszíni akciót kétszer hajtod végre (fordulónként 1×)</button>`; }
    else if (p.fire) h += `<button class="main" data-a="fire">Tábortűz: +1 ${G.step ? 'helyszíni ' : ''}akció (játékonként 1×; háború kitörésekor és békekötéskor mindenkié újra ég)</button>`;
    if (canDraw(p)) h += `<button data-a="blind">2 lap vakon (1 akció)</button>`;
    specOk(p).forEach(s => { h += `<button class="main" data-a="spec" data-v="${s.id}">Speciális: ${esc(s.def.nev)} (+${s.g})</button>`; });
    abilities(p).forEach((x, i) => { h += `<button data-a="ab" data-v="${i}">${esc(x.l)} (1 akció)</button>`; });
    if (p.ch === 'W' && COMM.includes(p.pos) && G.state !== 'haboru' && G.trust[p.pos] >= 4) h += `<p class="note">ℹ️ ${CNAME[p.pos]} bizalma már ${G.trust[p.pos] > 0 ? '+' : ''}${G.trust[p.pos]}: tárgyalással tovább nem nő, ezért nincs Tárgyalás gomb.</p>`;
    if (canPeace(p)) h += `<button class="main" data-a="peace">Békepipa elszívása – BÉKE (1 akció)</button>`;
    else if (pipeHolder(p) && G.state !== 'beke' && p.ch !== 'S') h += `<p class="note">☮ Békepipa: még nem szívható el – kell: feszültség +${peaceSum()} és ${peacePos()} pozitív közösség (most ${sum() > 0 ? '+' : ''}${sum()} és ${positives()} pozitív).</p>`;
    if (canUnwar(p)) h += `<button data-a="unwar">Háborús ok levétele (1 akció)</button>`;
    if (p.ch === 'OS' && !H.used.vasokol && G.players.some(q => q !== p && q.pos === p.pos)) h += `<button data-a="vasokol">Vasököl (ingyenes, körönként 1×: 1 lapot elveszel vagy sebzel)</button>`;
    { const f = kalFree(p); if (f) h += `<button class="main" data-a="kaltake">Kaland felvétele (ingyenes: ${esc(KAL[f.id].nev)})</button>`; }
    { const x = kalHere(p); if (x) { if (x.s.tip === 'gentle') h += `<button class="main" data-a="kal" data-v="0">Védekezés puszta kézzel (1 akció; kocka, ${x.s.t}–${x.s.max} kell)</button><button class="main" data-a="kal" data-v="1">Védekezés fegyverrel (1 akció; kocka + ${p.wl}, ${x.s.t}–${x.s.max} kell)</button>`;
      else h += `<button class="main" data-a="kal">${esc(x.s.nev)} (kaland, 1 akció; ${x.s.tip === 'catch' ? `kocka ≥ ${x.s.t}` : `kocka + fegyver ≥ ${x.s.t}`})</button>`; } }
    if (banditAt(p.pos)) h += `<button data-a="bandit">Banditák elkergetése (1 akció, harc; siker: +1 GYP, Helldorf +1; kudarc: seb)</button>`;
    duelTargets(p).forEach(q => { h += `<button data-a="duel" data-v="${q.id}">Párbaj: ${esc(nm(q))} (1 akció; kocka + fegyver, ${p.wl} vs ${q.wl}${hasLegendW(p) || hasLegendW(q) ? `; legendás fegyverrel 2 kocka: ${[hasLegendW(p) ? "te" : "", hasLegendW(q) ? "ő" : ""].filter(Boolean).join(" és ")}` : ""}${G.state === "haboru" ? "; háborúban a győztes +1 GYP" : ""}; a győztes elvesz 1 nyersanyagot – nála most ${q.ar} arany, ${q.pr} prém –, a vesztes sebet kap)</button>`; });
    if (canAttack(p)) h += `<button data-a="attack">Támadás: ${CNAME[p.pos]} (1 akció; kocka + ${p.wl}${p.cannon ? ' + 1 ágyú' : ''} ≥ ${attackTarget(p.pos)}; győzelem: +${ATTACK_GYP(p.pos)} GYP; bizalom −1)</button>`;
    else if (G.state === "haboru" && OWN_COMM[p.ch] === p.pos) h += `<p class="note">${CNAME[p.pos]} a saját közösséged: nem támadhatod meg.</p>`;
    if (G.plan && H.offer) h = `<h3>Tábortűz?</h3>${boardHTML(p)}<p class="note">Elhasználtad a helyszíni tokenedet. Ha akarod, a tábortűzzel még egyszer végrehajthatsz egy helyszíni akciót (fordulónként 1×).</p><div class="acts"><button class="main" data-a="fire">🔥 Tábortűz: még egy helyszíni akció</button><button data-a="end">Tovább tábortűz nélkül</button></div>`;
    else h += G.plan ? `<button data-a="end">Ezt a tokent kihagyom</button><button data-a="pass">Passz – a maradék tokeneimet eldobom</button></div>` : G.step ? `<button data-a="end">Lépés vége</button><button data-a="pass">Passz – pihenek a forduló végéig</button></div>` : `<button data-a="end">Kör vége</button></div>`;
    if (G.step && p.la < 1) h = h.replace(/<button( class="main")? data-a="(stay|blind|spec|ab|peace|unwar|kal|bandit|duel|attack)"/g, m => m.replace('<button', '<button disabled title="Elfogyott a helyszíni akciód ebben a fordulóban"'));
    const L = locOpts(p); if (L.length) h += `<h3 style="margin-top:12px">Helyszín: ${NAME[p.pos]} (akció nélkül)</h3><div class="acts">${L.map((x, i) => `<button data-a="loc" data-v="${i}"${x.off ? ' disabled' : ''}>${esc(x.l)}</button>`).join('')}</div>`;
    if (!Object.keys(R).length && !STAY.includes(p.pos)) h += '<p class="note">Innen most nem tudsz továbbmenni (kevés az akció vagy nincs prém a vámhoz).</p>';
  }
  $('prompt').innerHTML = h; compactPrompt(); const again = $('again'); if (again) again.onclick = () => $('restart').click();
  const tk = $('takeover'); if (tk) tk.onclick = () => { G.driver = CID; wakeUp(); };
  // saját tábla
  if (me) {
    const sp = activeSpecs(me).length ? `<div class="cards">${activeSpecs(me).map(s => specCard(s, me, specOk(me).includes(s) ? '<span class="slotn">Most teljesíthető</span>' : '', specOk(me).includes(s) ? 'ok' : '')).join('')}</div>` : '<div class="note">Nincs aktív speciális küldetésed.</div>';
    const done = me.specs.filter(s => s.done).map(s => s.def.nev).join(', ');
    $('mine').innerHTML = `<h3>${esc(nm(me))} – ${SIDE[me.side]}</h3>
      <div class="big">${me.gyp} GYP</div>
      <div class="res"><span>Arany ${me.ar}</span><span>Prém ${me.pr}</span>${me.tollFree ? '<span>Vámmentes (kiowa)</span>' : ''}<span>Fegyver ${me.wl}. szint</span><span>Bányász ${me.ml || 1}. szint</span><span>Seb ${me.wounds}/3</span><span>Trófea ${me.trophies || 0}/3</span><span>Tábortűz: ${me.fire ? '🔥 ég' : 'kialudt'}</span><span>Kéz ${me.hand.length}/5</span>${me.horse ? '<span>Ló</span>' : ''}${me.armor ? '<span>Vadászruha</span>' : ''}${me.cannon ? '<span>Ágyú</span>' : ''}${me.ch === 'N' ? `<span>Gyógynövény ${me.herbs}</span>` : ''}${me.ch === 'T' ? `<span>Haditoll ${me.tolls}/3${tollReady(me) ? ' – lerakhatsz háborús okot!' : me.tolls >= 3 ? ' – kell: negatív feszültség' : ''} · uszítás ${me.uszitas || 0}</span>` : ''}${me.ch === 'W' ? `<span>Tárgyalás ${me.targyalas || 0}/8 · token ${3 - G.talk.length}/3</span>` : ''}${me.ch === 'K' ? `<span>Tanítás ${me.teach}/5</span>` : ''}${me.ch === 'S' ? `<span>Jelölő ${me.tokPool.length}</span>` : ''}${me.mapHalf ? `<span>Térképfél ${me.mapHalf}</span>` : ''}</div>
      <div class="cards charwide" style="margin:8px 0;grid-template-columns:1fr">${charCard(me)}</div>
      ${kalBox(me)}<h3>Speciális küldetések</h3>${sp}${otherSpecs(me)}${done ? `<p class="note">Teljesítve: ${esc(done)}</p>` : ''}`;
  }
  // nyílt sor és kéz
  const draw = myTurn && canDraw(me);
  $('row').innerHTML = G.row.map((c, i) => card(c, me, `<span class="slotn">${i + 1}. hely</span>`,
    draw ? `<button data-a="take" data-v="${i}">Elveszem (1 akció)</button>` : '')).join('');
  $('hand').innerHTML = me && me.hand.length ? me.hand.map((c, i) => card(c, me, '', myTurn && playable(me, c) ? `<button class="main" data-a="play" data-v="${i}">Kijátszom (1 akció)</button>` : `<span class="why">${esc(whyNot(me, c))}</span>`, myTurn && playable(me, c))).join('') : '<p class="note">Üres a kezed.</p>';
  { const hc = [...$('hand').children], n = hc.length; hc.forEach((el, i) => { el.style.setProperty('--d', (i - (n - 1) / 2).toFixed(2)); el.style.setProperty('--z', i + 1); }); }
  // játékosok
  { const goal = GOAL(), sp = p => p.specs.filter(s => s.done).length, z = v => v ? v : `<span class="z">0</span>`;
    $('score').innerHTML = `<table><thead><tr><th>Játékos</th><th>GYP</th><th>Arany</th><th>Prém</th><th>Fegyver</th><th>Bányász</th><th>Seb</th><th>Kéz</th><th>Spec. kész</th><th>Oldal</th><th>Hol van</th></tr></thead><tbody>${G.players.map(p => `<tr class="${p === G.cur ? 'cur' : ''}${p === me ? ' me' : ''}" style="--c:${COLOR[p.ch]}"><td>${p === G.cur ? '▶ ' : ''}<span class="dot"></span><b>${esc(nm(p))}</b></td><td><span class="gyp">${p.gyp}</span><span class="bar"><i style="width:${Math.min(100, p.gyp / goal * 100)}%"></i></span></td><td>${z(p.ar)}</td><td>${z(p.pr)}</td><td>${p.wl}</td><td>${p.ml || 1}</td><td>${p.wounds ? p.wounds + '/3' : '<span class="z">–</span>'}</td><td>${p.hand.length}</td><td>${z(sp(p))}</td><td>${p.side === 'A' ? 'A' : p.side === 'B' ? 'B' : '–'}</td><td>${seen(p) ? NAME[p.pos] : '<span class="z">rejtve</span>'}</td></tr>`).join('')}</tbody></table>`;
    const top = Math.max(1, ...G.players.map(q => q.gyp)), goalP = p => Math.min(100, p.gyp / top * 100);
    const seat = p => `<div class="seat${p === G.cur ? ' cur' : ''}${p === me ? ' me' : ''}" style="--c:${COLOR[p.ch]}"><div class="sh"><span class="dot"></span><b>${esc(nm(p))}</b>${p === G.cur ? '<span class="turn">soron</span>' : ''}<span class="sg">${p.gyp}<small> GYP</small></span></div>
      <div class="bar"><i style="width:${goalP(p)}%"></i></div>
      <div class="sr">${[['🪙', p.ar, 'arany', 'Arany'], ['🦫', p.pr, 'prém', 'Prém'], ['⚔️', p.wl, 'fegyver', 'Fegyverszint'], ['⛏️', p.ml || 1, 'bányász', 'Bányászszint'], ['🩸', p.wounds + '/3', 'seb', 'Sebek (3-nál kiesel egy körre)', !p.wounds], ['⭐', sp(p), 'speciális', 'Kész speciális küldetés', !sp(p)], ['🏆', p.trophies || 0, 'trófea', 'Trófea', !p.trophies], ['🔥', p.fire ? 'ég' : 'ki', 'tábortűz', p.fire ? 'Tábortűz még ég: +1 akció egyszer' : 'Tábortűz már kialudt', !p.fire]].map(([ic, v, l, t, off]) => `<span class="st${off ? ' off' : ''}" title="${t}"><i>${ic}</i><b>${v}</b><small>${l}</small></span>`).join('')}</div>
      <div class="sr2"><span class="backs" title="Lapok a kézben">${'<i></i>'.repeat(p.hand.length)}</span>${p.hand.length} lap · ${SIDE[p.side]} · ${seen(p) ? NAME[p.pos] : 'rejtve'}</div></div>`;
    const mi = me ? G.players.indexOf(me) : -1, others = mi < 0 ? G.players : [...G.players.slice(mi + 1), ...G.players.slice(0, mi)];
    { const k = others.length, L = k >= 3 ? [others[0]] : [], R = k >= 3 ? [others[k - 1]] : [], T = k >= 3 ? others.slice(1, k - 1) : others;
      $('seatL').innerHTML = L.map(seat).join(''); $('seatT').innerHTML = T.map(seat).join(''); $('seatR').innerHTML = R.map(seat).join(''); }
    $('mybar').innerHTML = me ? seat(me) : '';
    const canBlind = myTurn && me && canDraw(me);
    $('piles').innerHTML = `<div class="pile"><div class="back" title="Húzópakli"><b>Húzópakli</b><span>${G.deck.length}</span></div>${canBlind ? '<button class="main" data-a="blind">2 lap vakon (1 akció)</button>' : `<span class="note" style="text-align:center;max-width:150px">${myTurn ? 'Húzni lakott helyen lehet' : ''}</span>`}</div>
      <div class="pile"><div class="back d" title="Dobópakli"><b>Dobott</b><span>${G.discard.length}</span></div></div>
      <div class="pile"><div class="back e" title="Eseménypakli"><b>Események</b><span>${G.story.length}</span></div></div>`;
    $('handn').textContent = me ? `· ${me.hand.length}/5 lap` : ''; }
  $('players').innerHTML = G.players.map(p => `<div class="card pl${p === G.cur ? ' cur' : ''}" style="--c:${COLOR[p.ch]}"><h3>${esc(nm(p))}</h3>
    <div class="big">${p.gyp} GYP</div><div class="note">${SIDE[p.side]} · ${seen(p) ? NAME[p.pos] : 'rejtve'} · ${p.hand.length} lap · seb ${p.wounds}${p.trophies ? ` · trófea ${p.trophies}` : ""}</div>
    <div class="note">Arany ${p.ar} · prém ${p.pr} · fegyver ${p.wl} · bányász ${p.ml || 1}${p.horse ? ' · ló' : ''}</div>
    <div class="note">Speciális kész: ${p.specs.filter(s => s.done).length}</div></div>`).join('');
  drawLog(); layoutTable(); fitCards(); checkToasts();
}
// ---------- akciógombok: csak a név, a magyarázat a ? mögött (Dave, 2026-12-27) ----------
const ACT_HELP = { kal: 'A kalandod következő lépése ezen a mezőn.', kaltake: 'Magadhoz veszed az itt várakozó kalandot, és lépésenként végigviszed. Egyszerre egy kalandod lehet.', move: 'Utazás a kiemelt mezőre. A mezők alatt látszik, hány akcióba kerül.', stay: 'A mezőn maradsz és dolgozol: vadászat, bányászat, ranch-munka – vagy szembeszállsz az itt lévő legendás állattal.',
  fire: 'A tábortűz egyszer +1 akciót ad. Háború kitörésekor és békekötéskor mindenkié újra ég.', blind: 'Lakott helyen 2 lapot húzol a húzópakliból (a nyílt sorból 1 lapot is elvehetsz helyette).',
  spec: 'Teljesíted ezt a speciális küldetésedet, és megkapod a pontját.', ab: 'A karaktered saját képessége.', peace: 'Elszívod a békepipát: BÉKE lesz. Feltétel: a bizalmak összege legalább +12, és legalább 4 közösség bizalma pozitív.',
  unwar: 'Leveszed a mezőn lévő háborús okot, mielőtt kitörne miatta a háború.', vasokol: 'Old Shatterhand ingyenes képessége körönként egyszer: egy itt álló játékostól elveszel 1 lapot, vagy megsebzed.',
  bandit: 'Harc a banditák ellen (kocka + fegyver). Siker: +1 GYP és Helldorf +1; ha a banda a Vasparipát állította meg, még +1 GYP. Kudarc: sebet kapsz.', duel: 'Párbaj egy itt álló játékossal (kocka + fegyverszint). A győztes elvesz 1 nyersanyagot, a vesztes sebet kap.',
  attack: 'Háborúban megtámadod ezt a közösséget. Győzelem: GYP, de a bizalom csökken.', end: 'Befejezed a körödet; a fel nem használt akciók elvesznek.', loc: 'A helyszín akció nélküli lehetősége.' };
function compactPrompt() { const P = $('prompt'); if (!P) return;
  P.querySelectorAll('button').forEach(b => { if (b.dataset.c || b.id) return; b.dataset.c = 1; const full = b.textContent.replace(/\s+/g, ' ').trim(); const m = full.match(/^(.*?)\s*\(/);
    let name = m && m[1] ? m[1] : full; if (name.length > 30 && name.includes(':')) name = name.slice(0, name.indexOf(':'));
    const help = [name !== full ? full : '', ACT_HELP[b.dataset.a] || ''].filter(Boolean).join('\n\n'); if (!help) return;
    b.innerHTML = `<span class="an">${esc(name)}</span><i class="qm" data-tip="${esc(help)}" aria-label="Magyarázat">?</i>`; });
  P.querySelectorAll('p.note').forEach(p => { if (p.dataset.c) return; p.dataset.c = 1; const full = p.textContent.trim(); if (full.length < 90) return; const first = full.split(/(?<=\.)\s/)[0];
    p.innerHTML = `${esc(first.length < full.length ? first : full.slice(0, 80) + '…')}<i class="qm inl" data-tip="${esc(full)}" aria-label="Részletek">?</i>`; }); }
{ const tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
  const show = q => { tip.textContent = q.dataset.tip; tip.style.display = 'block'; const r = q.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = r.left - w - 10; if (x < 8) x = Math.min(innerWidth - w - 8, r.right + 10); if (x < 8) x = 8; tip.style.left = x + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2)) + 'px'; };
  document.addEventListener('mouseover', e => { const q = e.target.closest && e.target.closest('.qm'); if (q) show(q); else tip.style.display = 'none'; });
  document.addEventListener('click', e => { const q = e.target.closest && e.target.closest('.qm'); if (q) { e.stopPropagation(); e.preventDefault(); show(q); } else tip.style.display = 'none'; }, true);
  document.addEventListener('scroll', () => { tip.style.display = 'none'; }, true); }
function fitCards(root) { (root || document).querySelectorAll('.kv').forEach(k => { if (k.closest('.charwide')) return; const b = k.querySelector('.kvb'); if (!b || !b.clientHeight) return;
  k.style.fontSize = ''; k.classList.remove('tight', 'tighter'); let fs = 14; const a = k.querySelector(".kvadat"), over = () => b.scrollHeight > b.clientHeight + 1 || (a && (a.scrollHeight > a.clientHeight + 1 || a.scrollWidth > a.clientWidth + 1));
  while (over() && fs > 10) { fs -= 0.5; k.style.fontSize = fs + 'px'; }
  if (over()) k.classList.add('tight'); if (over()) { k.classList.remove('tight'); k.classList.add('tighter'); } while (over() && fs > 8) { fs -= 0.5; k.style.fontSize = fs + 'px'; } }); }
// ---------- felugró eredmények: párbaj, dobások, csapdák stb. (Dave tesztjegyzete, 2026-12-27) ----------
const TOAST = { n: 0, first: null };
const TOAST_PAT = [[/^Párbaj:/, '⚔️'], [/nyeri a párbajt|^Döntetlen/, '🏆'], [/bányászik|vadászik/, '🎲'], [/belelép Santer|kiolvassa a nyomokból/, '🪤'], [/kidől|megsebesül/, '🩸'], [/^BÉKE/, '🕊️'], [/HÁBORÚ/, '🔥'], [/legyőzi|elejti/, '🎯'], [/szökést/, '🏃'], [/teljesíti:/, '⭐'], [/^Esemény:/, '📜']];
function checkToasts() { if (!G || $('game').hidden) return; const L = G.log, f = L[0] && L[0].s;
  if (f !== TOAST.first || L.length < TOAST.n) { TOAST.first = f; TOAST.n = L.length; return; }
  let box = $('toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; $('game').appendChild(box); }
  for (let i = Math.max(TOAST.n, L.length - 6); i < L.length; i++) { const s = L[i].s, m = TOAST_PAT.find(([re]) => re.test(s)); if (!m) continue;
    const t = document.createElement('div'); const me = human(); t.className = 'toast' + (me && s.includes(nm(me)) ? ' me' : ''); t.innerHTML = `<i>${m[1]}</i><span>${esc(s.length > 220 ? s.slice(0, 217) + '…' : s)}</span>`; box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove(); setTimeout(() => t.classList.add('out'), 6000); setTimeout(() => t.remove(), 6600); }
  TOAST.n = L.length; }
function card(c, me, top, btn, hl) {
  const loc = c.k === 'm' ? (c.loc.length > 6 ? 'Bárhol' : c.loc.map(l => NAME[l]).join(' / ')) : EQUIP_WHERE;
  const cost = c.k === 'm' ? costTxt(c.cost) : costTxt(me ? costFor(me, c) : c.cost);
  const t = c.tag || '', kat = t === 'w3' ? 'Fegyver · legendás' : t[0] === 'w' ? 'Fegyver' : t === 'horse' ? 'Ló' : t[0] === 'm' ? 'Bányászeszköz' : t === 'cannon' ? 'Hadieszköz' : 'Felszerelés';
  const k = (c.k === 'e' && me ? costFor(me, c) : c.cost) || {};
  const emb = c.k === 'm' ? `<b>${c.gyp}</b><small>GYP</small>` : (k.ar || k.pr) ? `<b>${k.ar || k.pr}</b><small>${k.ar ? 'arany' : 'prém'}</small>` : '<small>ingyen</small>';
  return kvCard({ cls: c.k + (t === 'w3' ? ' leg' : '') + (hl ? ' play' : ''), fej: c.k === 'm' ? 'Küldetés' : 'Eszköz', al: c.k === 'm' ? '' : kat, emb, nev: c.n,
    sorok: [[c.k === 'm' ? 'Helyszín' : 'Kijátszás', c.k === 'm' ? loc : equipWhere(c)], [c.k === 'm' ? 'Költség' : 'Ár', cost]], hat: (CARD_TXT[c.n] || '') + (c.rew ? `${CARD_TXT[c.n] ? '. ' : ''}Jutalom: ${rewardTxt(c.rew)}` : ''), also: (top || '') + (btn || '') });
}
function equipWhere(c) { const t = c.tag || '';
  return c.n === 'Ezüstpuska' ? 'bármelyik közösség, Kereskedőállomás' : (t[0] === 'w' || t === 'cannon') ? 'bárhol' : t === 'horse' ? 'Ranch, indián falvak, Kereskedőállomás'
    : t[0] === 'm' ? 'bánya (Nugget-tsil, Kanyon), Helldorf (1 arannyal olcsóbb), Kereskedőállomás' : t === 'pipe' ? 'Tisztás, bármely lakott hely' : 'bármely lakott hely'; }
// karakterkártya A/B oldallal a saját táblán (Dave, 2026-12-21)
const SIDE_DESC = {
  W: ['Béke és tűzszünet idején. A béketeremtő Winnetou.', 'Háborúban. Népe védelmezője.'],
  M: ['Béke és tűzszünet idején. Pipája van.', 'Háborúban. A fort katonája.'],
  K: ['Béke és tűzszünet idején. Pipája van.', 'Háborúban.'],
  N: ['Béke és tűzszünet idején. Pipája van.', 'Háborúban.'],
  S: ['Háborúban és tűzszünetben. A rabló, bajkeverő Santer.', 'Békében. A házaló, a vasutas üzletember.'],
  T: ['Háborúban és tűzszünetben. Uszítani csak ezen az oldalon tud.', 'Békében.'],
};
function charCard(p) { const d = SIDE_DESC[p.ch];
  const sor = d ? [['A oldal' + (p.side === 'A' ? ' ◀ most' : ''), d[0]], ['B oldal' + (p.side === 'B' ? ' ◀ most' : ''), d[1]]] : [['Oldal', 'Egyoldalas karakter, nem fordul át.']];
  return kvCard({ cls: 'w' + (p.side === 'B' ? ' b' : ''), fej: 'Karakter', al: CH[p.ch].ind ? 'Indiánok' : p.ch === 'K' ? 'Két világ között' : 'Sápadtarcúak', emb: `<b>${p.side === 'X' ? '–' : p.side}</b><small>oldal</small>`, nev: CH[p.ch].nev,
    sorok: [['Kezdés', NAME[CH[p.ch].start]], ['Mozgás', CH[p.ch].hidden ? 'rejtett (lábnyom)' : 'nyílt'], ...sor,
      ['Játék végén', Object.entries(EB()[p.ch] || {}).map(([k, v]) => `+${v} GYP, ha ${STATE_NEV[k]} van`).join('; ') || '–']],
    hat: ABILITY_TXT[p.ch] + ' Az oldalad a béke/háború állapottól függ, nem te választod.' });
}
function otherSpecs(p) { const o = p.specs.filter(s => !s.done && s.side !== 'X' && s.side !== p.side); if (!o.length) return '';
  return `<p class="note" style="margin:10px 0 4px">A másik oldalad küldetései (akkor aktívak, ha átfordulsz):</p><div class="cards">${o.map(s => specCard(s, p, '<span class="slotn">Most pihen</span>', 'kesz')).join('')}</div>`; }
// kvartett-kártya (grafika/kartyak/sablon.html stílusa)
function kvCard(o) {
  return `<div class="kv ${o.cls || ''}"><div class="kvb"><div class="kvkep"><div class="kvcsik"></div><div class="kvfej">${esc(o.fej)}<small>${esc(o.al || '')}</small></div><div class="kvemb">${o.emb || ''}</div></div>
    <div class="kvszal">${esc(o.nev)}</div>${o.old ? `<div class="kvold${o.old === 'B' ? ' b' : ''}">${o.old}</div>` : ''}
    <div class="kvadat">${(o.sorok || []).map(([a, b]) => `<div class="kvsor"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}${o.hat ? `<div class="kvhat">${esc(o.hat)}</div>` : ''}</div>
    ${o.also ? `<div class="kvalso">${o.also}</div>` : ''}</div></div>`;
}
function specCard(s, p, extra, cls) { const d = s.def || s;
  return kvCard({ cls: 's' + (s.side === 'B' ? ' b' : '') + (cls ? ' ' + cls : ''), fej: 'Speciális', al: CH[p.ch].nev, emb: `<b>${s.g}</b><small>GYP</small>`, nev: d.nev,
    old: s.side === 'X' ? '' : s.side, sorok: [['Helyszín', d.loc ? d.loc.map(l => NAME[l]).join(' / ') : 'bárhol']], hat: (SPEC_TXT[s.id] || '').replace('≥ +12 és 4 pozitív', `≥ +${peaceSum()} és ${peacePos()} pozitív`) + (s.id === 'W-A4' && G.state !== 'beke' ? ` (most: ${sum() > 0 ? '+' : ''}${sum()}, ${positives()} pozitív)` : ''), also: extra || '' });
}
const FIGPOS = {};
// Mezőfunkció-ikonok (Dave, 2026-12-30): mit lehet az adott mezőn csinálni
const FUNC = { apacs: [['✚', 'Gyógyulás: helyben maradva 1 seb gyógyul']], kiowa: [['🪙', 'Vám: érkezéskor 1 prém (Tanguának)']], komancs: [['🤝', 'Csere: 1 prém → 2 arany']],
  helldorf: [['🤝', 'Csere: 2 arany → 1 prém']], fort: [['⚔️', 'Fegyver: 2 arany → 2. szintű fegyver (háborúban Merril ágyúja)']],
  bolt: [['⚖️', 'Kereskedés: felszerelés vásárlása a nyílt sorból, csere (2 prém → 1 arany, 2 arany → 1 prém)']], ranch: [['💰', 'Ranch-munka: +1 arany']],
  vadasz: [['🏹', 'Vadászat: nyúl, szarvas, bölény → prém']], pecos: [['🏹', 'Vadászat: nyúl, szarvas, bölény → prém']],
  nugget: [['⛏', 'Bányászat → arany (+1 arany, de Apacsok −1)']], kanyon: [['⛏', 'Bányászat → arany']], echo: [['🚂', 'Innen indul a Vasparipa']] };
const COMM_ICON = n => INDIAN.includes(n) ? ['🪶', 'Indián közösség: tárgyalás, ajándék (prém), bizalom'] : ['🤠', 'Telepes közösség: tárgyalás, ajándék (arany), bizalom'];
const COMM_RING = n => INDIAN.includes(n) ? '#9a4a24' : '#2b5d8a';
const NODE_MK = {}, NODE_GO = {}; let armedN = null;
// Érintőképernyőn (Dave, 2026-12-30): az első koppintás a mezőre kiírja, mit lehet ott csinálni; a második koppintás utazik oda
function nodeInfo(g, n) { const box = $('nodeinfo'); if (!box) return; const com = COMM.includes(n), ic = [...(com ? [COMM_ICON(n)] : []), ...(FUNC[n] || [])];
  box.innerHTML = `<b>${esc(NAME[n])}</b>${com ? ` <span class="small">(bizalom: ${G.trust[n] > 0 ? '+' : ''}${G.trust[n]})</span>` : ''}<ul>${ic.map(z => `<li>${z[0]} ${esc(z[1])}</li>`).join('')}${(NODE_MK[n] || []).map(m => `<li><span class="mkdot" style="background:${m[0]}">${esc(m[1])}</span> ${esc(m[2])}</li>`).join('')}</ul>${NODE_GO[n] ? `<div class="go">Koppints újra a mezőre: utazás ide (${NODE_GO[n]} akció)</div>` : ''}`;
  const r = g.getBoundingClientRect(), w = $('mapwrap').getBoundingClientRect(); box.hidden = false;
  const bw = box.offsetWidth, left = Math.max(4, Math.min(w.width - bw - 4, r.left - w.left + r.width / 2 - bw / 2)); box.style.left = left + 'px';
  const top = r.bottom - w.top + 4; box.style.top = (top + box.offsetHeight > w.height ? Math.max(4, r.top - w.top - box.offsetHeight - 4) : top) + 'px'; }
document.addEventListener('click', e => { const box = $('nodeinfo'); const g = e.target.closest('#map .node');
  if (!g) { if (box && !e.target.closest('#nodeinfo')) { box.hidden = true; armedN = null; } return; }
  if (!lastTouch) return; const n = g.dataset.n;
  if (armedN === n) { armedN = null; if (box) box.hidden = true; if (g.classList.contains('go')) return; e.stopPropagation(); e.preventDefault(); return; }
  e.stopPropagation(); e.preventDefault(); armedN = n; nodeInfo(g, n); }, true);
function drawMap(me, myTurn) {
  const R = myTurn ? reach(me) : {};
  let s = `<rect x="0" y="0" width="400" height="640" fill="var(--zI)"/><rect x="400" y="0" width="330" height="640" fill="var(--zK)"/><rect x="730" y="0" width="270" height="640" fill="var(--zT)"/>
    <text x="16" y="626" font-size="18" fill="var(--mute)">Indián terület</text><text x="416" y="626" font-size="18" fill="var(--mute)">Határvidék</text><text x="746" y="626" font-size="18" fill="var(--mute)">Telepesek</text>
    <path d="M150 30 C190 150 160 260 210 390 C250 480 260 560 300 640" fill="none" stroke="var(--sky)" stroke-width="7" opacity=".35"/>`;
  EDGES.forEach(([a, b, c]) => { const [x1, y1] = POS[a], [x2, y2] = POS[b]; s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--mute)" stroke-width="${c > 1 ? 3 : 4}" ${c > 1 ? 'stroke-dasharray="10 8"' : ''} opacity=".7"/>`; });
  { const RL = railLine(); for (let i = 1; i < RL.length; i++) { const [ax, ay] = POS[RL[i - 1]], [bx, by] = POS[RL[i]], L0 = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L0, uy = (by - ay) / L0; // Vasparipa a térképen: a vonal mezőről mezőre (Dave, 2026-12-25)
      s += `<g><title>Vasparipa: ${rr().n}/${RAIL_LEN} sín (${NAME[RL[i - 1]]} – ${NAME[RL[i]]})</title><line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#c9a46a" stroke-width="12" stroke-dasharray="3 4"/><line x1="${ax - uy * 4}" y1="${ay + ux * 4}" x2="${bx - uy * 4}" y2="${by + ux * 4}" stroke="#f2ead8" stroke-width="2.5"/><line x1="${ax + uy * 4}" y1="${ay - ux * 4}" x2="${bx + uy * 4}" y2="${by - ux * 4}" stroke="#f2ead8" stroke-width="2.5"/></g>`; }
    const x = railNext(); if (x) { const [ax, ay] = POS[x.from], [bx, by] = POS[x.to], f = x.s / x.len, cx = ax + (bx - ax) * f, cy = ay + (by - ay) * f; // épülő szakasz + a még hátralévő (halvány)
      s += `<g><title>Vasparipa épül: ${NAME[x.from]} → ${NAME[x.to]} (${x.s}/${x.len}), összesen ${rr().n}/${RAIL_LEN} sín</title><line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#c9a46a" stroke-width="5" stroke-dasharray="2 9" opacity=".55"/>${x.s ? `<line x1="${ax}" y1="${ay}" x2="${cx}" y2="${cy}" stroke="#c9a46a" stroke-width="12" stroke-dasharray="3 4"/>` : ''}<circle cx="${cx}" cy="${cy}" r="7" fill="#3a2a1a" stroke="#f2ead8" stroke-width="2"/></g>`; } }
  NODES.forEach(n => {
    const [x, y] = POS[n]; const go = R[n]; const com = COMM.includes(n);
    const ic = [...(com ? [COMM_ICON(n)] : []), ...(FUNC[n] || [])];
    NODE_GO[n] = go ? go.cost : 0;
    s += `<g class="node${go ? ' go' : ''}" data-n="${n}" ${go ? `data-a="move" data-v="${n}" role="button" tabindex="0" aria-label="Utazás ide: ${NAME[n]}"` : ''}>
      <title>${esc(NAME[n])}${ic.length ? ' – ' + ic.map(z => z[1]).join('; ') : ''}</title>
      <circle class="base" cx="${x}" cy="${y}" r="${com ? 34 : 28}" fill="var(--panel)" stroke="${com ? COMM_RING(n) : 'var(--mute)'}" stroke-width="${com ? 5 : 2}"/>
      ${ic.length ? `<rect x="${x - ic.length * 15 - 4}" y="${y + (com ? 60 : 54)}" width="${ic.length * 30 + 8}" height="30" rx="15" fill="#f6ecd4" stroke="${com ? COMM_RING(n) : '#8a7a5a'}" stroke-width="2" aria-hidden="true"/>` + ic.map((z, i) => `<text x="${x - (ic.length - 1) * 15 + i * 30}" y="${y + (com ? 82 : 76)}" text-anchor="middle" font-size="20" aria-hidden="true">${z[0]}</text>`).join('') : ''}
      <text x="${x}" y="${y + (com ? 52 : 46)}" text-anchor="middle" font-size="17" font-weight="700" fill="var(--ink)">${NAME[n]}</text>
      ${go ? `<text x="${x}" y="${y + (ic.length ? (com ? 108 : 102) : 70)}" text-anchor="middle" font-size="14" fill="var(--sky)">${go.cost} akció</text>` : ''}</g>`;
    // jelölők a mező felett
    const mk = [];
    G.war.filter(w => w.node === n).forEach(w => mk.push(w.age >= 1 ? ['#b3261e', '!', 'Háborús ok – PIROS: ha a forduló végén egyszerre 2 piros ok van a táblán, kitör a háború'] : ['#e0a800', '!', G.state === 'beke' ? 'Háborús ok – SÁRGA: békében is pirosra fordul; 2 piros egyszerre megtöri a békét. Levétele +1 GYP.' : 'Háborús ok – SÁRGA (friss): a forduló végén pirosra fordul; 2 piros egyszerre = háború']));
    G.tokens.filter(t => t.node === n).forEach(t => mk.push(['#222', (me && me.ch === 'S') || G.showHidden ? TOKNAME[t.type][0] : '?', 'Santer-jelölő']));
    if (G.patrols.includes(n)) mk.push(['#6b4fa0', 'J', 'Járőr']);
    if (G.herbMap[n] > 0) mk.push(['#3f8f4f', '🌿', `Gyógynövény: ${G.herbMap[n]} (Nscho-tschi gyűjti: érkezéskor 1)`, G.herbMap[n]]);
    if (G.legend && G.legend.node === n) mk.push(['#c9971c', '★', G.legend.n]);
    G.bandits.filter(b => b.node === n).forEach(() => mk.push(['#000', 'B', 'Banditák (amíg el nem kergetik)']));
    if (G.talk.includes(n)) mk.push(['#2b7bb9', 'T', 'Tárgyalás-token: a következő bizalomvesztésből 1-et felfog; Tangua rajtaütésének célpontja']);
    if (n === 'vadasz' && G.huntedVadasz) mk.push(['#8a6a44', 'V', 'Vita a zsákmányon (Klekih-petra KA3)']);
    if (G.fogoly === n) mk.push(['#8a5a2b', 'F', 'Foglyok']);
    (G.kal || []).filter(k => !k.done && k.node === n).forEach(k => { const h0 = k.holder === null ? null : G.players[k.holder], s = kalStep(k); mk.push(['#7a3fa0', 'K', h0 ? `Kaland: ${KAL[k.id].nev} – ${s.nev} (${CH[h0.ch].nev} viszi). ${s.desc}` : `Kaland: ${KAL[k.id].nev} – aki elsőként ideér, magához veszi`]); });
    NODE_MK[n] = mk.map(m => [m[0], m[1], m[2]]);
    mk.forEach(([c, t, title, badge], i) => { const mx = x - (mk.length - 1) * 13 + i * 26, my = y - (com ? 50 : 44);
      s += `<g><title>${esc(title)}</title><circle cx="${mx}" cy="${my}" r="12" fill="${c}" stroke="#fff" stroke-width="2"/><text x="${mx}" y="${my + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${esc(t)}</text>${badge ? `<text x="${mx + 10}" y="${my + 14}" text-anchor="middle" font-size="12" font-weight="800" fill="#1f5e2c" stroke="#fff" stroke-width="3" paint-order="stroke">${badge}</text>` : ''}</g>`; });
  });
  // lábnyomok és figurák
  G.players.forEach(p => { if (seen(p)) return; p.tracks.forEach((n, i) => { const [x, y] = POS[n]; const o = (p.id - 2) * 9;
    if (G.simple) { // irányt mutató lábnyom: a cipő orra arra néz, amerre a karakter továbbment (Dave, 2026-12-27)
      const nx = p.tracks[i + 1], pv = p.tracks[i - 1], A = nx ? [POS[n], POS[nx]] : pv ? [POS[pv], POS[n]] : null;
      const deg = A ? Math.atan2(A[1][1] - A[0][1], A[1][0] - A[0][0]) * 180 / Math.PI : -90, c = COLOR[p.ch];
      const shoe = (dx, dy) => `<g transform="translate(${dx},${dy})"><circle cx="-8" cy="0" r="4.5" fill="${c}" stroke="#F3E8CC" stroke-width="2"/><path d="M -3 -5 Q 6 -7 11 -3 Q 14 0 11 3 Q 6 7 -3 5 Z" fill="${c}" stroke="#F3E8CC" stroke-width="2"/></g>`;
      s += `<g opacity=".95"><title>${esc(CH[p.ch].nev)} lábnyoma${nx ? ' – innen ide ment tovább: ' + NAME[nx] : ' – a legfrissebb nyom'}</title>
        <g transform="translate(${x + 34 + o},${y + 12}) rotate(${deg.toFixed(1)}) scale(1.7)">${shoe(-6, -7)}${shoe(6, 7)}</g>
        <circle cx="${x + 33 + o}" cy="${y + 45}" r="11" fill="${c}" stroke="#F3E8CC" stroke-width="${nx ? 2 : 3.5}"/><text x="${x + 33 + o}" y="${y + 49.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${INI[p.ch]}</text></g>`;
      return; }
    const fresh = false, op = 0.9; // a nyomok sorrendje nem látszik: a 3 nyom egyikén áll (Dave, 2026-12-27)
    s += `<g opacity="${op}"><title>${esc(CH[p.ch].nev)} lábnyoma (a 3 nyom egyikén áll)${p.destOpen ? ' – úticélja: ' + NAME[p.dest] : ''}</title>
      <ellipse cx="${x + 26 + o}" cy="${y + 20}" rx="8" ry="12" fill="${COLOR[p.ch]}" stroke="#F3E8CC" stroke-width="2.5"/><ellipse cx="${x + 39 + o}" cy="${y + 7}" rx="8" ry="12" fill="${COLOR[p.ch]}" stroke="#F3E8CC" stroke-width="2.5"/>
      <circle cx="${x + 33 + o}" cy="${y + 45}" r="11" fill="${COLOR[p.ch]}" stroke="#F3E8CC" stroke-width="${fresh ? 3.5 : 2}"/><text x="${x + 33 + o}" y="${y + 49.5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${INI[p.ch]}</text></g>`; }); });
  const at = {}; G.players.forEach(p => { if (!seen(p)) return; (at[p.pos] = at[p.pos] || []).push(p); });
  Object.keys(at).forEach(n => { const [x, y] = POS[n]; at[n].forEach((p, i) => { const k = at[n].length; const fx = x - (k - 1) * 19 + i * 38, fy = y;
    s += `<g data-fig="${p.id}" data-x="${fx}" data-y="${fy}"><title>${esc(nm(p))}</title><circle cx="${fx}" cy="${fy}" r="20" fill="${COLOR[p.ch]}" stroke="${p.human ? '#ffd54a' : '#fff'}" stroke-width="${p.human ? 4.5 : 2.5}"/><text x="${fx}" y="${fy + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">${INI[p.ch]}</text></g>`; }); });
  $('map').innerHTML = s;
  document.querySelectorAll('#map [data-fig]').forEach(g => { const id = g.dataset.fig, nx = +g.dataset.x, ny = +g.dataset.y, o = FIGPOS[id];
    if (o && (o[0] !== nx || o[1] !== ny) && g.animate) g.animate([{ transform: `translate(${o[0] - nx}px,${o[1] - ny}px)` }, { transform: 'translate(0px,0px)' }], { duration: 650, easing: 'ease-in-out' }); FIGPOS[id] = [nx, ny]; });
  $('legend').innerHTML = G.players.map(p => `<span style="--c:${COLOR[p.ch]}"><i></i>${esc(nm(p))}${seen(p) ? '' : ' (lábnyom)'}</span>`).join('') + '<span class="note">A lábnyom a karakter színe; a legsötétebb a legfrissebb.</span>' +
    '<span class="note fkey"><b style="color:#9a4a24">◯</b> indián közösség 🪶 · <b style="color:#2b5d8a">◯</b> telepes közösség 🤠 (tárgyalás, ajándék) · 🏹 vadászat · ⛏ bányászat · 🤝 csere · ⚖️ kereskedés · 💰 munka · ⚔️ fegyver · ✚ gyógyulás · 🪙 vám · 🚂 Vasparipa. Tipp: számítógépen tartsd az egeret egy mezőn, telefonon koppints rá egyszer – kiírja, mit lehet ott csinálni (a második koppintás utazik).</span>';
}
$('map').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.a) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });

function kalBox(p) { const k = kalOf(p); if (!k) return ''; const K = KAL[k.id];
  return `<h3>Kaland: ${esc(K.nev)}</h3><div class="note">${K.steps.map((s, i) => `<div style="${i === k.step ? 'font-weight:700' : i < k.step ? 'opacity:.55;text-decoration:line-through' : ''}">${i + 1}. ${esc(NAME[s.node])} – ${esc(s.nev)}${i === k.step ? ': ' + esc(s.desc) : ''}</div>`).join('')}<div style="margin-top:4px">Forrás: ${esc(K.forras)}</div></div>`; }
fillSetup();
{ const R = resumeInfo(), b = $('resume'); if (R && b && !inClaude()) { b.hidden = false; b.textContent = R.t; } }
}
