// ---------- véletlen ----------
let SEED = 12345; let WAR_AGE = 2; let OPT = "";
function rnd() { SEED |= 0; SEED = SEED + 0x6D2B79F5 | 0; let t = Math.imul(SEED ^ SEED >>> 15, 1 | SEED); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const d6 = () => 1 + Math.floor(rnd() * 6);
const pick = a => a[Math.floor(rnd() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- térkép ----------
const EDGES = [['apacs','pecos',1],['apacs','tisztas',1],['pecos','tisztas',1],['tisztas','kiowa',1],['pecos','kiowa',1],['apacs','komancs',1],
['tisztas','vadasz',1],['komancs','helldorf',1],['helldorf','vadasz',1],['vadasz','kanyon',1],['helldorf','bolt',1],['komancs','fort',1],
['fort','bolt',1],['fort','echo',1],['bolt','echo',1],['bolt','ranch',1],['echo','ranch',1],['kiowa','kanyon',1],['kanyon','ranch',1],
['nugget','apacs',2],['nugget','pecos',2]];
const NODES = ['apacs','pecos','tisztas','kiowa','komancs','helldorf','vadasz','kanyon','fort','bolt','echo','ranch','nugget'];
const ADJ = {}; NODES.forEach(n => ADJ[n] = []);
EDGES.forEach(([a, b, c]) => { ADJ[a].push({ to: b, c }); ADJ[b].push({ to: a, c }); });
const ZONE = { apacs:'I', pecos:'I', tisztas:'I', kiowa:'I', nugget:'I', komancs:'K', helldorf:'K', vadasz:'K', kanyon:'K', fort:'T', bolt:'T', echo:'T', ranch:'T' };
const COMM = ['apacs','kiowa','komancs','helldorf','fort']; const HERB_NODES = ['tisztas','pecos','vadasz','kanyon','nugget'];
const INDIAN = ['apacs','kiowa','komancs'];
const SETTLER = ['helldorf','fort'];
const INHABITED = ['apacs','kiowa','komancs','helldorf','fort','bolt','echo','ranch'];
const STATIONS = ['bolt','helldorf','kiowa'];
function dist(from) { const d = {}; NODES.forEach(n => d[n] = 99); d[from] = 0; const q = [from];
  while (q.length) { q.sort((x, y) => d[x] - d[y]); const u = q.shift(); ADJ[u].forEach(e => { if (d[u] + e.c < d[e.to]) { d[e.to] = d[u] + e.c; q.push(e.to); } }); } return d; }
const DIST = {}; NODES.forEach(n => DIST[n] = dist(n));
function distNoKiowa(from) { const d = {}; NODES.forEach(n => d[n] = 99); d[from] = 0; const q = [from];
  while (q.length) { q.sort((x, y) => d[x] - d[y]); const u = q.shift(); ADJ[u].forEach(e => { if (e.to !== 'kiowa' && d[u] + e.c < d[e.to]) { d[e.to] = d[u] + e.c; q.push(e.to); } }); } return d; }
const DISTNK = {}; NODES.forEach(n => DISTNK[n] = distNoKiowa(n));
function nextStepNK(from, to) { let best = null, bd = 99; ADJ[from].forEach(e => { if (e.to === 'kiowa') return; const v = e.c + DISTNK[e.to][to]; if (v < bd) { bd = v; best = e; } }); return bd < 99 ? best : null; }
function nextStep(from, to) { if (from === to) return null; let best = null, bd = 99;
  ADJ[from].forEach(e => { const v = e.c + DIST[e.to][to]; if (v < bd) { bd = v; best = e; } }); return best; }

// ---------- karakterek ----------
const CH = {
  W: { nev:'Winnetou', start:'apacs', ind:true, hidden:true, tracker:true, nyom:true, peace:true },
  OS:{ nev:'Old Shatterhand', start:'echo', ind:false, hidden:true, tracker:true, nyom:true, peace:false },
  S: { nev:'Santer', start:'helldorf', ind:false, hidden:true, peace:false },
  M: { nev:'Merril', start:'fort', ind:false, hidden:false, peace:true },
  T: { nev:'Tangua', start:'kiowa', ind:true, hidden:true, peace:false },
  K: { nev:'Klekih-petra', start:'helldorf', ind:false, hidden:true, peace:true },
  N: { nev:'Nscho-tschi', start:'tisztas', ind:true, hidden:true, peace:true },
  SH:{ nev:'Sam Hawkens', start:'vadasz', ind:false, hidden:true, nyom:true, peace:false },
};
// békepipa (teszt, Dave 2026-12-20): Winnetou mindig, Klekih-petra/Nscho-tschi/Merril A-oldalon
const pipeHolder = p => p.ch === 'W' || (['K','N','M'].includes(p.ch) && p.side === 'A') || p.pipe;

// ---------- állapot-segédek ----------
let G = null;
const NAME = { apacs:'Apacs pueblo', pecos:'Pecos-gázló', tisztas:'Tanácskozás tisztása', kiowa:'Kiowa falu', komancs:'Komancs tábor', helldorf:'Helldorf', vadasz:'Vadászterület', kanyon:'Kanyon', fort:'Fort Union', bolt:'Kereskedőállomás', echo:'Echo-Cannon', ranch:'Ranch', nugget:'Nugget-tsil' };
const CNAME = { apacs:'Apacsok', kiowa:'Kiowák', komancs:'Komancsok', helldorf:'Helldorf', fort:'Fort Union' };
function nm(p) { return CH[p.ch].nev + (p.human ? (typeof window !== 'undefined' && window.playerTag ? window.playerTag(p) : ' (te)') : ''); }
function seen(p) { return (typeof window !== 'undefined' && window.isMeHook ? window.isMeHook(p) : p.human) || !CH[p.ch].hidden || (G.showHidden); }
function log(s, cls) { G.log.push({ r: G.round, s, cls: cls || '' }); if (typeof onLog === 'function') onLog(); }
function sum() { return COMM.reduce((a, c) => a + G.trust[c], 0); }
function positives() { return COMM.filter(c => G.trust[c] > 0).length; }
function inGame(ch) { return G.players.find(p => p.ch === ch); }
function trust(c, d, actor) {
  // Tárgyalás-token = béke-pajzs (Dave, 2026-12-21): a következő bizalomcsökkenésből 1-et felfog, aztán lekerül
  if (d < 0 && G.talk && G.talk.includes(c)) { G.talk.splice(G.talk.indexOf(c), 1); d += 1; log(`A tárgyalás-token felfogja a bizalomvesztést (${CNAME[c]}), lekerül`); if (d === 0) return 0; }
  const old = G.trust[c]; let v = old + d;
  if (d < 0 && G.taught[c]) v = Math.max(v, Math.min(old, 0));
  v = Math.max(-5, Math.min(5, v)); G.trust[c] = v;
  const real = v - old;
  if (G.plan && actor && old < 3 && v >= 3 && !(G.commTok || (G.commTok = {}))[c]) { G.commTok[c] = actor.id; permTok(actor, INDIAN.includes(c) ? 'mv' : 'la', `${CNAME[c]}: bizalom +3`); }
  if (real > 0 && actor && INDIAN.includes(c)) { const w = inGame('W'); if (w && w.bb === actor.id && actor.ch !== 'W') { w.gyp += 1; w.st.bbGyp++; } }
  if (real > 0 && actor && SETTLER.includes(c) && actor.ch === 'W') { const os = inGame('OS'); if (os && actor.bb === os.id) { os.gyp += 1; os.st.bbGyp++; } }
  return real;
}
function addWarCause(node, owner) { G.war.push({ node, owner: owner ? owner.id : null, age: 0 }); log(`Háborús ok: ${NAME[node]}${owner ? ' (' + nm(owner) + ')' : ''}`, 'bad'); }
function gyp(p, n, why) { p.gyp += n; if (why) p.st.src[why] = (p.st.src[why] || 0) + n; }
function wound(p, src) {
  if (p.ch === 'SH' && hasSpec(p, 'Kotel')) { complete(p, 'Kotel'); return; }
  if (p.armor > 0) { p.armor--; return; }
  p.wounds++; p.st.wounds++; log(`${nm(p)} megsebesül (${src}), sebek: ${p.wounds}`, 'bad');
  if (p.wounds >= 3) { p.wounds = 0; p.pos = 'apacs'; p.st.knocked++; if (G.plan && p.pool) woundTok(p); // Dave, 2026-12-31: sebtoken csak kidőléskor (3. seb)
    if (APACHE_SIDE.includes(p.ch)) { if (!G.plan) p.lost = 1; log(`${nm(p)} kidől (${src}); az apacsok ápolják a puebloban – következő körében csak 1 akció`, 'bad'); }
    else { p.captive = 1; log(`${nm(p)} kidől (${src}), és az apacsok FOGLYAKÉNT ébred a puebloban`, 'bad'); } } // Dave, 2026-12-21: kidőlés = az Apacs puebloban ébred. Az apacsok közé tartozók (Winnetou, Nscho-tschi, Klekih-petra) ápolást kapnak, mindenki más (Merril is) fogoly.
}
function drawCard() { if (!G.deck.length) { G.deck = shuffle(G.discard); G.discard = []; } return G.deck.pop(); }
function addHand(p, c) { if (!c) return; p.hand.push(c); while (!p.human && p.hand.length > 5) G.discard.push(p.hand.splice(worstCardIdx(p), 1)[0]); }
function worstCardIdx(p) { let bi = 0, bv = 1e9; p.hand.forEach((c, i) => { const v = cardValue(p, c); if (v < bv) { bv = v; bi = i; } }); return bi; }

// ---------- kártyák ----------
// küldetés: {k:'m', n, loc:[...], cost:{ar,pr,el}, ok(p), gyp, eff(p)}; eszköz: {k:'e', n, cost, eff}
const M = (n, loc, cost, g, eff, ok) => ({ k: 'm', n, loc, cost, gyp: g, eff: eff || (() => {}), ok: ok || (() => true) });
const E = (n, cost, eff, tag) => ({ k: 'e', n, cost, eff, tag });
function baseDeck() {
  const d = [];
  const add = (c, x = 1) => { for (let i = 0; i < x; i++) d.push(Object.assign({}, c)); };
  add(M('Prémszállítás', ['fort'], { pr: 2 }, 2, p => trust('fort', 1, p)));
  add(M('Prém a kereskedőnek', ['bolt'], { pr: 2 }, 2, p => trust('helldorf', 1, p))); // egyedi lapok (Dave, 2026-12-21)
  add(M('Élelem a kiowáknak', ['kiowa'], { pr: 2 }, 2, p => trust('kiowa', 2, p)));
  add(M('Téli hús a komancsoknak', ['komancs'], { pr: 2 }, 2, p => trust('komancs', 2, p)));
  add(M('Hírvivő Helldorfba', ['helldorf'], { card: 1 }, 2, p => trust('helldorf', 1, p)));
  add(M('Üzenet a ranchra', ['ranch'], { card: 1 }, 2, p => trust('helldorf', 1, p)));
  add(M('Lókötők nyomában', ['ranch'], {}, 3, p => trust('helldorf', 1, p), p => p.wl >= 2));
  add(M('Komancs cserekaraván', ['komancs'], { pr: 2 }, 2, p => p.ar++));
  add(M('Lócsere a kiowáknál', ['kiowa'], { pr: 2 }, 2, p => p.ar++));
  add(M('Gyógyfüvek a sámánnak', ['apacs'], { pr: 2 }, 2, p => trust('apacs', 1, p)));
  add(M('Kígyómarás a gázlónál', ['pecos'], { pr: 2 }, 2, p => trust('apacs', 1, p)));
  add(M('Kanyonfelderítés', ['kanyon'], {}, 2));
  add(M('Kincskeresés', ['kanyon'], { ar: 1 }, 1, p => p.ar += 2));
  add(M('Elhagyott táró', ['nugget'], {}, 3, () => {}, p => p.f.teler)); // a bányászat csúcsa: Telér a Nugget-tsilnél (Dave, 2026-12-25)
  add(M('Telepeskíséret', ['ranch'], { ar: 1 }, 3, p => trust('helldorf', 1, p)));
  add(M('Szekérkaraván Helldorfba', ['echo'], { ar: 1 }, 3, p => trust('helldorf', 1, p)));
  add(M('Bölény a komancsoknak', ['komancs'], {}, 3, p => trust('komancs', 1, p), p => p.f.kill2));
  add(M('Vasúti munka', ['echo'], { ar: 2 }, 2, p => { layRail(p); }));
  add(M('A földmérők kísérete', ['tisztas'], { ar: 2 }, 2, p => { layRail(p); }));
  add(M('A gázló őrzése', ['pecos'], { pr: 1 }, 2, p => trust('apacs', 1, p)));
  add(M('Tanács a tisztáson', ['tisztas'], {}, 3, null, () => INDIAN.filter(c => G.trust[c] >= 0).length >= 2));
  add(M('Fegyverszállítmány', ['fort'], { ar: 1 }, 2, p => trust('fort', 1, p)));
  add(M('Postakocsi-kíséret', STATIONS, { ar: 1 }, 2));
  add(M('Aranymosás', ['nugget'], {}, 1, p => { p.ar += 2; trust('apacs', -1, p); }));
  add(M('Békeüzenet', ['komancs'], {}, 2, p => { trust('komancs', 2, p); if (p.ch === 'W') gyp(p, 1, 'normál'); }));
  add(M('Vadászverseny', ['vadasz'], {}, 3, p => { if (p.ch === 'OS') gyp(p, 1, 'normál'); }, p => p.f.kill2));
  add(M('Hamis térkép', ['helldorf'], {}, 2, p => { p.ar += 2; trust('helldorf', -1, p); }));
  add(M('Erődítés', ['fort'], { ar: 1 }, 3, p => trust('fort', 1, p)));
  add(M('Kiowa vámszedő', ['kiowa'], { ar: 1 }, 3, p => { trust('kiowa', 1, p); trust('apacs', -1, p); }));
  add(M('Kenuval a Pecoson', ['kanyon'], { ar: 2 }, 3));
  add(M('Eltűnt telepesgyerek', ['helldorf'], {}, 3, p => trust('helldorf', 2, p), p => p.f.visitKanyon));
  add(M('Tolmács a vásáron', ['komancs'], { pr: 1, ar: 1 }, 2, p => { trust('komancs', 1, p); trust('helldorf', 1, p); }));
  add(M('Bölénybőr a fortnak', ['fort'], {}, 3, p => trust('fort', 1, p), p => p.f.kill2));
  add(M('Felderítés három zónában', NODES, {}, 3, null, p => p.f.zones.size >= 3));
  add(M('Hírvivő a fortba', ['fort'], {}, 2, p => { trust('apacs', 1, p); trust('fort', 1, p); }, p => p.f.visitApacs));
  add(M('Istenítélet-próba', ['pecos'], {}, 3, null, p => p.wl >= 2));
  // eszközök
  add(E('Revolver', { ar: 1 }, p => p.wl = Math.max(p.wl, 2), 'w2'));
  add(E('Lovassági karabély', { ar: 1 }, p => p.wl = Math.max(p.wl, 2), 'w2'));
  add(E('Ismétlőpuska', { pr: 2 }, p => p.wl = Math.max(p.wl, 2), 'w2'));
  add(E('Kétcsövű vadászpuska', { pr: 2 }, p => p.wl = Math.max(p.wl, 2), 'w2'));
  add(E('Ezüstpuska', { pr: 3 }, p => { p.wl = 3; p.legend++; }, 'w3'));
  add(E('Henry-karabély', { ar: 3 }, p => { p.wl = 3; p.legend++; p.henry = true; }, 'w3'));
  add(E('Medveölő', { ar: 3 }, p => { p.wl = 3; p.legend++; }, 'w3'));
  add(E('Iltschi', { ar: 2 }, p => p.horse = true, 'horse'));
  add(E('Musztáng', { ar: 2 }, p => p.horse = true, 'horse'));
  add(E('Tarka ló', { ar: 2 }, p => p.horse = true, 'horse'));
  add(E('Békepipa', { pr: 2 }, p => p.pipe = true, 'pipe'));
  add(E('Kalumet', { pr: 2 }, p => p.pipe = true, 'pipe'));
  add(E('Élelemcsomag', { ar: 1 }, p => { p.tollFree = true; }, 'food'));
  add(E('Kiowa totem', { ar: 1 }, p => { p.tollFree = true; }, 'food'));
  add(E('Kötszer', {}, p => { p.wounds = Math.max(0, p.wounds - 1); }, 'heal'));
  add(E('Gyógyír', {}, p => { p.wounds = Math.max(0, p.wounds - 1); }, 'heal'));
  add(E('Vadászruha', { pr: 2 }, p => p.armor++, 'armor'));
  add(E('Mary (öszvér)', { ar: 2 }, p => p.horse = true, 'horse'));
  add(E('Liddy', { ar: 3 }, p => { p.wl = Math.max(p.wl, 2); p.liddy = true; }, 'w2'));
  add(E('Lasszó', {}, p => p.lasso = true, 'lasso'));
  add(E('Kincstérkép – nyugati fél', {}, p => p.mapHalf++, 'map'));
  add(E('Kincstérkép – keleti fél', {}, p => p.mapHalf++, 'map'));
  add(E('Csákány', { ar: 1 }, p => p.ml = Math.max(p.ml || 1, 2), 'm2'));
  add(E('Ásó és szita', { ar: 1 }, p => p.ml = Math.max(p.ml || 1, 2), 'm2')); // bányászszint (Dave, 2026-12-21)
  add(E('Dinamit', { ar: 2 }, p => { p.ml = 3; p.dyn = true; layRail(p); }, 'm3')); // felvételkor +1 sín (Dave, 2026-12-28)
  add(E('Tomahawk', { pr: 1 }, p => p.wl = Math.max(p.wl, 2), 'w2')); // az indián „revolver” (Dave, 2026-12-25)
  d.forEach(withReward); return shuffle(d);
}
// Nyersanyag-jutalom, ahol a történet indokolja (Dave, 2026-12-28, F9 tesztjegyzet)
const REWARD = { 'Lókötők nyomában': { ar: 1 }, 'Telepeskíséret': { el: 1 }, 'Bölény a komancsoknak': { pr: 1 }, 'Vadászverseny': { pr: 2 }, 'Közös vadászat': { pr: 2 },
  'Eltűnt telepesgyerek': { ar: 1 }, 'Kanyonfelderítés': { ar: 1 }, 'Szekérkaraván Helldorfba': { ar: 1 }, 'Prémszállítás': { ar: 1 }, 'Prém a kereskedőnek': { ar: 1 } };
const RES_NEV = { ar: 'arany', pr: 'prém', el: 'élelem' };
const rewardTxt = r => Object.keys(r).map(k => `+${r[k]} ${RES_NEV[k]}`).join(', ');
function withReward(c) { const r = REWARD[c.n]; if (!r || c.k !== 'm' || c.rew) return c; c.rew = r; const e0 = c.eff; c.eff = p => { e0(p); Object.keys(r).forEach(k => p[k] = (p[k] || 0) + r[k]); log(`${nm(p)} jutalma: ${rewardTxt(r)}`, 'good'); }; return c; }
function costFor(p, c) { const k = Object.assign({}, c.cost);
  if (c.n === 'Ezüstpuska' && p.ch === 'W') k.pr = 1; if (c.n === 'Henry-karabély' && p.ch === 'OS') k.ar = 1;
  if (c.n === 'Medveölő' && p.ch === 'OS') k.ar = 1; if ((c.n === 'Liddy') && p.ch === 'SH') k.ar = 1; if (c.n === 'Mary (öszvér)' && p.ch === 'SH') k.ar = 1;
  if (c.tag && c.tag[0] === 'm' && p.pos === 'helldorf' && k.ar) k.ar--; // Helldorf, a bányászváros: bányászeszköz 1 arannyal olcsóbb (Dave, 2026-12-22)
  return k; }
function canPay(p, k) { return (p.ar >= (k.ar || 0)) && (p.pr >= (k.pr || 0)) && (p.el >= (k.el || 0)) && (!k.card || p.hand.length > k.card); }
function pay(p, k) { p.ar -= k.ar || 0; p.pr -= k.pr || 0; p.el -= k.el || 0; }
function equipUseful(p, c) {
  if (c.tag === 'w2') return p.wl < 2; if (c.tag === 'w3') return p.wl < 3 && !p.st.legendW; if (c.tag === 'horse') return !p.horse; if (c.tag === 'pipe') return !pipeHolder(p) && (p.side === 'A' && CH[p.ch].peace || p.ch === 'T' && p.side === 'B');
  if (c.tag === 'food') return !p.tollFree; if (c.tag === 'heal') return p.wounds > 0; if (c.tag === 'armor') return p.armor === 0; if (c.tag === 'lasso') return !p.horse; if (c.tag === 'map') return true; if (c.tag === 'm2') return (p.ml || 1) < 2; if (c.tag === 'm3') return (p.ml || 1) < 3; return true; }
function cardValue(p, c) {
  if (c.k === 'm') { const dd = Math.min(...c.loc.map(l => DIST[p.pos][l])); return c.gyp * 2 - dd * 0.6 - (canPay(p, c.cost) ? 0 : 1.5) - (c.ok(p) ? 0 : 2); }
  let v = equipUseful(p, c) ? 3 : 0.2; if (c.tag && c.tag[0] === 'm') v = equipUseful(p, c) ? (CH[p.ch].ind ? 0.4 : 2.5) : 0.2; if (c.tag === 'w3') v += 2 + (p.ch === 'OS' || p.ch === 'S' && c.n === 'Henry-karabély' ? 3 : 0); if (c.tag === 'map' && p.ch === 'SH' && hasSpec(p, 'Kincs')) v += 4;
  if (c.n === 'Henry-karabély' && p.ch === 'S' && (hasSpec(p, 'SA3') || hasSpec(p, 'SB6'))) v += 5; return v; }
// eszköz kijátszása: Kereskedőállomás joker, fegyver a fortban is, ló a ranchon is
// Felszerelés kijátszása ott, ahol használod (Dave, 2026-12-22): a Kereskedőállomáson minden; fegyver és ágyú bárhol; bányászeszköz bányánál (Nugget-tsil, Kanyon) és Helldorfban; ló a Ranchon és az indián falvakban; egyéb eszköz lakott helyen (a pipa a Tisztáson is).
function equipPlace(c, node) { const t = c.tag || ''; if (node === 'bolt') return true; if (c.n === 'Ezüstpuska') return COMM.includes(node);
  if (t[0] === 'w' || t === 'cannon') return true; if (t[0] === 'm') return ['nugget', 'kanyon', 'helldorf'].includes(node);
  if (t === 'horse') return node === 'ranch' || INDIAN.includes(node); if (t === 'pipe' && node === 'tisztas') return true;
  return INHABITED.includes(node); }

// ---------- speciális küldetések ----------
// {id, nev, side:'A'|'B'|'X', g, loc:[] vagy null (bárhol), ok(p), eff(p)}
// „Gonosz-nyom” a mezőn: Santer-jelölő, Santer maga, VAGY banditák – így a Santerhez kötött küldetések Santer nélkül is teljesíthetők (Dave, 2026-12-21)
const evilAt = (n, d = 0) => G.tokens.some(t => DIST[n][t.node] <= d) || (inGame('S') && DIST[n][inGame('S').pos] <= d && d === 0) || G.bandits.some(b => DIST[n][b.node] <= d);
const banditAt = n => G.bandits.some(b => b.node === n);
function addBandit(n) { G.bandits.push({ node: n }); log(`Banditák: ${NAME[n]}`, 'bad'); } // ahány bandita-lap, annyi jelölő (Dave, 2026-12-27)
function removeBandit(n) { const i = G.bandits.findIndex(b => b.node === n); if (i >= 0) G.bandits.splice(i, 1); }
function clearEvil(p, n, d = 0) { const i = G.tokens.findIndex(t => DIST[n][t.node] <= d); if (i >= 0) { G.tokens.splice(i, 1); return; }
  { const b = G.bandits.find(b => DIST[n][b.node] <= d); if (b) { log(`${nm(p)} elkergeti a banditákat`, 'good'); G.bandits.splice(G.bandits.indexOf(b), 1); return; } }
  const s = inGame('S'); if (s && s.pos === n) wound(s, nm(p)); }
const SP = (id, nev, side, g, loc, ok, eff) => ({ id, nev, side, g, loc, ok: ok || (() => true), eff: eff || (() => {}) });
const SPECS = {
  W: [SP('W-A3', 'A helldorfi foglyok', 'A', 5, null, p => G.fogoly === p.pos, p => { G.fogoly = null; trust('helldorf', 2, p); }),
      SP('W-A4', 'Békepipa a fortban', 'A', 6, ['fort'], p => G.state !== 'beke' && peaceReady(), p => makePeace(p)),
      SP('W-A5', 'A hamis nyom leleplezése', 'A', 5, null, p => G.war.some(w => w.node === p.pos), p => removeWar(p)),
      SP('W-A6', 'Két nép kibékítése', 'A', 5, ['tisztas'], () => INDIAN.some(c => G.trust[c] >= 2) && SETTLER.some(c => G.trust[c] >= 2)),
      SP('W-B1', 'A Vasparipa megállítása', 'B', 5, null, p => G.rail > 0 && p.pos === railLine()[railLine().length - 1], () => removeRail()),
      SP('W-B2', 'Apám puskájával', 'B', 5, null, p => evilAt(p.pos), p => clearEvil(p, p.pos)),
      SP('W-B5', 'Az arany a tóba', 'B', 6, ['kanyon'], p => p.ar >= 3, p => p.ar -= 3),
      SP('W-B6', 'A csatabárd kiásása', 'B', 5, ['tisztas'], () => G.state === 'haboru' && G.trust.apacs >= 1 && G.trust.komancs >= 1),
      SP('WTar', 'Békeszavak (8 tárgyalás)', 'X', 5, null, p => (p.targyalas || 0) >= 8, p => {})],
  OS:[SP('OS1', 'A grizzly késsel', 'X', 6, ['vadasz'], () => true, null),
      SP('OS2', 'Hatatitla', 'X', 4, ['apacs'], () => G.trust.apacs >= 3, p => p.horse = true),
      SP('OS4', 'Istenítélet a Pecosban', 'X', 5, ['pecos'], () => true, null),
      SP('OS11', 'A hű nyomvonal', 'X', 5, null, p => (p.st.tokRead || 0) >= 3), // 3 jó nyomolvasás Santer jelölőinél (az úticél-tipp megszűnt, 2026-12-28)
      SP('OS12', 'Aranyszállítmány', 'X', 5, ['fort'], p => p.ar >= 3, p => { p.ar -= 3; trust('fort', 1, p); }),
      SP('Henry', 'Mr. Henry öreg puskája', 'X', 4, ['bolt'], p => p.f.kill2 && p.wl < 3, p => { p.wl = 3; p.legend++; }),
      SP('Trofea', 'A trófeafal', 'X', 8, null, p => p.trophies >= 3),
      SP('Hus', 'Hús az éhezőknek', 'X', 5, ['kiowa'], p => p.f.kill2 && p.pr >= 3, p => { p.pr -= 3; trust('kiowa', 3, p); })],
  S: [SP('SA1', 'A Nugget-tsil aranya', 'A', 6, ['nugget'], p => p.ar >= 4, p => trust('apacs', -1, p)),
      SP('SA3', 'A híres Henry-karabély', 'A', 5, null, p => p.henry),
      SP('SA4', 'Menedék a kiowáknál', 'A', 4, ['kiowa'], p => p.ar + p.pr >= 2, p => { payAny(p, 2); trust('kiowa', 1, p); p.f.refuge = true; }),
      SP('SA5', 'Aranyszállítmány kirablása', 'A', 5, null, p => p.st.robGold >= 2 || (p.pos === 'echo' && G.rail >= 2)),
      SP('SzerzA', 'Szerződés ellenére', 'A', 6, null, () => false), // a játék végén: a Vasparipa határvidéken 2, indián földön 4, az Apacs pueblóban 6 GYP
      SP('SB1', 'Az egyenes vonal', 'B', 5, null, p => p.st.rail >= 2),
      SP('SB2', 'Burton, a házaló', 'B', 4, null, p => p.st.sold >= 3),
      SP('SB4', 'Fegyvercsempészés', 'B', 5, INDIAN, p => p.hand.some(c => c.tag && c.tag[0] === 'w'), p => { const i = p.hand.findIndex(c => c.tag && c.tag[0] === 'w'); G.discard.push(p.hand.splice(i, 1)[0]); trust('fort', -1, p); trust(p.pos, 1, p); }),
      SP('SB6', 'A Henry megvásárlása', 'B', 5, null, p => p.henry)],
  M: [SP('MA1', 'Békekonferencia', 'A', 5, ['fort'], () => INDIAN.filter(c => G.trust[c] >= 2).length >= 2, p => { trust('apacs', 1, p); trust('komancs', 1, p); }),
      SP('MA3', 'A hamis vád tisztázása', 'A', 5, ['fort'], p => p.f.removedWar),
      SP('MA4', 'Banditajárőr', 'A', 5, null, p => p.st.tokRemoved >= 3, p => trust('helldorf', 1, p)),
      SP('MAh', 'Harc a banditákkal', 'A', 5, null, p => banditAt(p.pos), p => fightBandit(p)),
      SP('MB1', 'Csata az indiánok ellen', 'B', 6, INDIAN, p => G.state === 'haboru' && G.trust[p.pos] < 0, p => battleVs(p, p.pos)),
      SP('MB2', 'A fort ostroma', 'B', 5, ['fort'], () => G.fortAttack),
      SP('MB3', 'A telepek felmentése', 'B', 5, ['helldorf', 'echo'], p => G.state === 'haboru' && (banditAt(p.pos) || G.war.some(w => w.node === p.pos)), p => { if (banditAt(p.pos)) removeBandit(p.pos); else removeWar(p); }),
      SP('MB4', 'Ágyúeladás', 'B', 4, null, p => G.cannonSold || (p.pos === 'bolt' && G.state === 'haboru'), p => { G.cannonSold = true; })],
  T: [SP('TA1', 'Apacs lovak tűzvízért', 'A', 5, ['bolt'], p => p.f.stoleHorses, p => { trust('kiowa', 1, p); trust('apacs', -2, p); addWarCause('apacs', p); }),
      SP('TA3', 'Rajtaütés a tárgyaláson', 'A', 5, null, p => G.talk.includes(p.pos) || (!inGame('W') && COMM.includes(p.pos) && G.trust[p.pos] >= 0)),
      SP('TA5', 'Haditanács', 'A', 5, ['tisztas'], p => p.f.visitKomancs && G.trust.komancs >= 0, p => { trust('apacs', -1, p); addWarCause('tisztas', p); }),
      SP('TKes', 'Késpárbaj a kalumet szavára', 'A', 5, ['kiowa'], p => G.players.some(q => q !== p && q.pos === 'kiowa'), null),
      SP('TUsz', 'Haditollak (8 uszítás)', 'X', 5, null, p => (p.uszitas || 0) >= 8, p => {}),
      SP('TB1', 'Pida szava', 'B', 5, ['kiowa'], () => G.trust.kiowa >= 1),
      SP('TB2', 'Pida Santer nyomában', 'B', 5, null, p => evilAt(p.pos), p => clearEvil(p, p.pos)),
      SP('TB6', 'A kiowák a banditák ellen', 'B', 5, null, p => banditAt(p.pos), p => fightBandit(p)),
      SP('TB4', 'A kalumet szava', 'B', 3, null, p => G.players.some(q => q !== p && q.pos === p.pos && pipeHolder(q)) || (p.pos === 'tisztas' && pipeHolder(p)), p => { const q = G.players.find(q => q !== p && q.pos === p.pos && pipeHolder(q)); if (q) gyp(q, 3, 'más küldetése'); })],
  K: [SP('KA1', 'Tolmács a földmérők táborában', 'A', 5, ['tisztas', 'echo'], p => G.war.some(w => w.node === p.pos), p => removeWar(p)),
      SP('KA2', 'Winnetou tanítója', 'A', 5, ['apacs'], () => G.trust.apacs >= 2),
      SP('KA3', 'Közbelépés a medve utáni vitában', 'A', 4, ['vadasz'], () => G.huntedVadasz, () => { G.huntedVadasz = false; }),
      SP('KA5', 'Német telepesek között', 'A', 5, ['helldorf'], p => G.trust.helldorf >= 2 && p.pr >= 1, p => { p.pr--; trust('helldorf', 1, p); trust('apacs', 1, p); }),
      SP('Golyo', 'A golyó útjába', 'B', 6, null, p => G.players.some(q => q !== p && q.pos === p.pos && !q.captive && q.wounds >= 2), p => { const q = G.players.filter(q => q !== p && q.pos === p.pos && !q.captive && q.wounds >= 2).sort((a, b) => b.wounds - a.wounds)[0]; q.wounds -= 2; p.wounds = 0; p.pos = 'apacs'; p.skip = 1; log(`${nm(p)} magára veszi ${nm(q)} két sebét; az apacsok puebloban ébred, és kimarad a következő fordulóból`, 'bad'); }),
      SP('KB3', 'Szeressétek ellenségeiteket', 'B', 5, ['kiowa', 'komancs'], p => G.trust[p.pos] < 0 && p.pr >= 2, p => { p.pr -= 2; trust(p.pos, 2, p); }),
      SP('KB4', 'Vezeklés', 'B', 5, COMM, p => G.trust[p.pos] < 0 && p.ar + p.pr >= 3, p => { payAny(p, 3); trust(p.pos, 2, p); }),
      SP('KB6', 'Fekete Sas holtteste', 'B', 4, ['apacs'], () => G.state === 'haboru' && G.war.length > 0, p => { G.war.shift(); })],
  N: [SP('NA1', 'A sebesült ápolása', 'A', 5, null, p => p.st.healed >= 2),
      SP('NA4', 'Út kelet felé', 'A', 6, ['fort', 'helldorf', 'bolt'], p => p.f.nuggetGold && p.ar >= 2, p => { p.ar -= 2; trust(p.pos === 'bolt' ? 'helldorf' : p.pos, 1, p); }),
      SP('NA3', 'Nyelvlecke', 'A', 4, ['fort', 'ranch', 'helldorf'], () => true, p => addHand(p, drawCard())),
      SP('NA5', 'Vadászruha', 'A', 4, ['apacs'], p => p.pr >= 2, p => { p.pr -= 2; const q = G.players.filter(q => q !== p).sort((a, b) => b.wounds - a.wounds)[0]; q.armor++; }),
      SP('NB3', 'Hír a vének tanácsából', 'B', 4, ['tisztas'], () => G.state === 'haboru', p => addHand(p, drawCard())),
      SP('NB1', '„Bosszulj meg!”', 'B', 4, null, p => evilAt(p.pos), p => clearEvil(p, p.pos)),
      SP('NB7', 'Hírvivő a törzsek között', 'B', 5, ['komancs', 'kiowa'], p => p.f.visitApacs, p => { G.mil[p.pos]++; }),
      SP('NB2', 'Tábori kórház', 'B', 4, null, p => p.st.healed >= 4)],
  SH:[SP('Mary', 'Mary befogása', 'X', 4, ['ranch'], () => true, p => p.horse = true),
      SP('Liddy', 'Liddy szava', 'X', 4, ['bolt'], p => p.liddy && p.f.kill2 && p.pr >= 1, p => p.pr--),
      SP('Foldm', 'A földmérők kalauza', 'X', 4, null, p => p.st.rail >= 1),
      SP('Beka', 'A béka-jel', 'X', 5, ['pecos', 'tisztas'], () => G.trust.kiowa >= 0 || inGame('T') && inGame('T').pos === G.cur.pos, p => { addWarCause(p.pos, p); G.hajtincsAt = p.pos; trust('kiowa', 1, p); trust('apacs', -2, p); }),
      SP('Szemek', 'Szemek a bokorban', 'X', 4, null, p => evilAt(p.pos, 1), p => clearEvil(p, p.pos, 1)),
      SP('Zold', 'Zöldfülű kiképzése', 'X', 4, null, p => p.st.sharedRounds >= 3),
      SP('Kincs', 'Kincstérkép', 'X', 5, ['kanyon'], p => p.mapHalf >= 2, p => { p.mapHalf -= 2; p.ar += 2; }),
      SP('Kotel', '„Ha minden kötél szakad”', 'X', 3, null, () => false)],
};
function hasSpec(p, id) { return p.specs.some(s => s.id === id && !s.done && (s.side === 'X' || s.side === p.side)); }
function complete(p, id) {
  const s = p.specs.find(s => s.id === id); s.done = true; gyp(p, s.g, 'speciális'); p.st.specDone.push(s.id); s.def.eff(p); permTok(p, 'jo', `speciális küldetés: ${s.def.nev}`); // Dave, 2026-12-31: speciális küldetésért 1 joker log(`${nm(p)} teljesíti: ${s.def.nev} (+${s.g})`);
  const sam = inGame('SH'); if (sam && sam !== p && sam.pos === p.pos) { gyp(sam, 1, 'mentor'); sam.st.mentor++; }
}
function payAny(p, n) { for (let i = 0; i < n; i++) { if (p.pr > 0) p.pr--; else if (p.ar > 0) p.ar--; } }
const canRemoveWar = p => true; // mindenki levehet háborús okot (Dave, 2026-12-21)
const aiRemovesWar = p => (CH[p.ch].peace && p.side === 'A') || ['OS', 'SH'].includes(p.ch); // a gép: Santer és Tangua nem veszi le
function removeWar(p) { const i = G.war.findIndex(w => w.node === p.pos); if (i < 0) return; const w = G.war.splice(i, 1)[0];
  if (G.hajtincsAt === w.node) { G.hajtincsAt = null; p.hajtincs = true; log(`${nm(p)} megkapja a Hajtincset`, 'good'); }
  if (COMM.includes(p.pos)) trust(p.pos, 1, p); p.f.removedWar = true; p.st.warRemoved++; log(`${nm(p)} leveszi a háborús okot (${NAME[w.node]})`);
  warReward(p); }
// A háborús ok levételének jutalma karakterenként (Dave, 2026-12-21)
function warReward(p) {
  if (CH[p.ch].peace) { gyp(p, 1, 'háborús ok levétele'); log(`${nm(p)}: +1 GYP a háborús ok levételéért`); return; }
  if (p.ch === 'OS' || p.ch === 'SH') { addHand(p, drawCard()); log(`${nm(p)}: +1 lap (felderíti, ki rakta oda)`); return; }
  if (p.ch === 'S') { p.ar++; log(`${nm(p)}: +1 arany (eladja az információt)`); return; }
  if (p.ch === 'T') { p.tolls++; log(`${nm(p)}: a háborús okot haditollnak teszi el (${p.tolls}/3)`); tollWar(p); } }
// Tangua haditollai (Dave, 2026-12-21): legfeljebb 3; ha megvan a 3 ÉS a feszültség (bizalomösszeg) negatív, lerakhat egy háborús okot oda, ahol áll
function tollReady(p) { return p.ch === 'T' && p.tolls >= 3 && sum() < 0; }
function tollWar(p) { p.tolls = Math.min(3, p.tolls); if (!p.human && tollReady(p)) placeTollWar(p); }
function placeTollWar(p) { p.tolls = 0; log(`${nm(p)} 3 haditollal háborús okot rak le`, 'bad'); addWarCause(p.pos, p); }
// Béke és háború küszöbe (Dave, 2026-12-28: nehezen jöjjön el, de ha eljött, maradjon a játék végéig)
const PEACE_SUM = 12, PEACE_POS = 4, WAR_SUM = -5, WAR_RED = 2;
// passzolós módban több az akció, ezért nehezebb a béke, és többet ér a végső állapot (Dave, 2026-12-28)
const STEP_PEACE_SUM = 20, STEP_PEACE_POS = 5;
const END_BONUS_STEP = { W: { beke: 10 }, N: { beke: 7 }, K: { beke: 6 }, M: { beke: 9, haboru: 9 }, OS: { beke: 3, tuz: 3 }, SH: { tuz: 5, haboru: 5 }, S: { tuz: 9, haboru: 13 }, T: { haboru: 6 } };
const peaceSum = () => G.step ? STEP_PEACE_SUM : PEACE_SUM, peacePos = () => G.step ? STEP_PEACE_POS : PEACE_POS;
const EB = () => (G && G.step) ? END_BONUS_STEP : END_BONUS;
const peaceReady = () => sum() >= peaceSum() && positives() >= peacePos();
const redCount = () => G.war.filter(w => w.age >= 1).length;
const STEP_WAR_SUM = -5, STEP_WAR_RED = 1;
const warSum = () => G.step ? STEP_WAR_SUM : WAR_SUM, warRed = () => G.step ? STEP_WAR_RED : WAR_RED;
const warTrigger = () => G.state !== 'haboru' && G.war.length > 0 && (sum() <= warSum() || redCount() >= (G.state === 'beke' ? PEACE_BREAK_RED : warRed()));
const PEACE_BREAK_RED = 2; // törékeny béke (Dave, 2026-12-30): békében is pirosra fordulnak az okok, 2 piros megtöri a békét
function makePeace(p) { if (G.state === 'beke') return; G.state = 'beke'; G.peaceRound = G.peaceRound || G.round; G.everPeace = true; log(`BÉKE – ${nm(p)} békét köt`, 'big'); if (G.war.length) log(`A békekötéssel mind a ${G.war.length} háborús ok lekerül a tábláról`); G.players.forEach(q => q.fire = true); log('A békekötéskor mindenki tábortüze újra fellobban', 'good');
  if (p.ch === 'W' || p.ch === 'K') { gyp(p, 1, 'béketeremtés'); log(`${nm(p)}: +1 GYP, mert ő kötötte meg a békét`, 'good'); } // béketeremtő bónusz (Dave, 2026-12-27)
  G.notice = { t: 'BÉKE!', s: `Mindenki Tábortüze újra ég (+1 akció). ${nm(p)} békét kötött${G.war.length ? `, és mind a ${G.war.length} háborús ok lekerül a tábláról` : ''}. A karakterek oldalt váltanak, és a békepakli bekerül.` }; G.war = []; switchSides(); // Dave, 2026-12-21: békekötéskor minden háborús ok lekerül
  if (!G.peaceDeckIn) { G.peaceDeckIn = true; G.deck.push(...peaceDeck()); shuffle(G.deck); } }
function startWar() { if (G.state === 'haboru') return;
  { const old = G.war.slice().sort((a, b) => b.age - a.age)[0], owners = G.war.map(w => G.players.find(q => q.id === w.owner)).filter(Boolean); // felugró ablak: miért tört ki (Dave, 2026-12-25)
    const reds = G.war.filter(w => w.age >= 1).map(w => NAME[w.node]); const why = sum() <= warSum() ? `A feszültség (a bizalmak összege) ${sum()}, vagyis ${warSum()} vagy annál rosszabb.` : reds.length >= warRed() ? `Egyszerre ${reds.length} piros háborús ok volt a táblán (${reds.join(', ')}), és senki nem vette le őket.` : '';
    G.players.forEach(q => q.fire = true); log('A háború kitörésekor mindenki tábortüze újra fellobban', 'good');
    G.notice = { t: G.state === 'beke' ? 'A béke megtört – HÁBORÚ!' : 'HÁBORÚ tört ki!', s: `${G.state === 'beke' ? 'A békét nem védték meg. ' : ''}${why} Mindenki Tábortüze újra ég (+1 akció). A háborús okok lekerülnek${owners.length ? `; aki lerakta őket, +2 GYP-t kap: ${[...new Set(owners.map(nm))].join(', ')}` : ''}. A karakterek oldalt váltanak, és a háborús pakli bekerül.` }; }
  G.state = 'haboru'; G.warRound = G.warRound || G.round; G.everWar = true;
  G.war.forEach(w => { const o = G.players.find(q => q.id === w.owner); if (o) { gyp(o, 2, 'háborús ok'); o.st.warCauseGyp += 2; } });
  G.war = []; G.sacked = []; log('HÁBORÚ tört ki!', 'big'); switchSides(); if (!G.warDeckIn) { G.warDeckIn = true; G.deck.push(...warDeck()); shuffle(G.deck); } }
function switchSides() {
  G.players.forEach(p => {
    let want = p.side;
    if (['W', 'M', 'K', 'N'].includes(p.ch)) want = G.state === 'haboru' ? 'B' : 'A';
    if (['S', 'T'].includes(p.ch)) want = G.state === 'beke' ? 'B' : 'A';
    if (p.ch === 'OS' || p.ch === 'SH') want = 'X';
    if (want !== p.side && want !== 'X') { p.side = want; p.st.switches++; if (p.st.switches === 1) permTok(p, 'la', 'átfordulás');
      if (!p.drewSide[want]) { p.drewSide[want] = true; const pool = shuffle(SPECS[p.ch].filter(s => s.side === want && !['TUsz', 'WTar'].includes(s.id))).slice(0, 3); keepTwo(p, pool); } }
  });
}
function keepTwo(p, pool) { // a karakter-függő vagy itt halott lapokat dobja el először
  if (p.human && pool.length > 2) { (p.pendingPicks = p.pendingPicks || []).push(pool); return; } // az ember maga választ (ui.js)
  const dead = s => (s.id === 'W-A3') || (s.id === 'Trofea') || (s.id === 'MB4' && false);
  pool.sort((a, b) => (dead(a) ? 1 : 0) - (dead(b) ? 1 : 0)); pool.slice(0, 2).forEach(s => p.specs.push({ id: s.id, side: s.side, g: s.g, def: s, done: false }));
}
function peaceDeck() { return [M('Kereskedelmi szerződés', ['fort', 'komancs'], {}, 2), M('Közös piac', ['bolt', 'helldorf'], {}, 2), M('Közös vadászat', ['vadasz'], {}, 3),
  M('Ünnepi lakoma', ['apacs'], { pr: 2 }, 2, p => COMM.forEach(c => trust(c, 1, p))), M('Iskola', ['helldorf'], {}, 2), M('Békés vásár', ['komancs'], {}, 2, p => p.ar++), M('Lóvásár a kiowáknál', ['kiowa'], {}, 2, p => p.ar++),
  E('Vasúti koncesszió', {}, p => { layRail(p); layRail(p); gyp(p, 2, 'normál'); }, 'rail'),
  // békeszegő csábítások (Dave, 2026-12-30: a békepakliban is legyen háborús okot lerakó lap)
  M('Aranyláz a szent hegyen', ['nugget'], {}, 3, p => { p.ar += 2; addWarCause('nugget', p); }),
  M('Telepesek a vadászmezőn', ['vadasz'], {}, 3, p => { trust('helldorf', 1, p); addWarCause('vadasz', p); })].map(withReward); }
function warDeck() { return [E('Ágyú', { ar: 2 }, p => p.cannon = true, 'cannon'), E('Gatling', { ar: 2 }, p => p.cannon = true, 'cannon'), M('Rajtaütés', ['helldorf', 'echo', 'ranch'], {}, 3, p => trust('helldorf', -1, p), p => CH[p.ch].ind),
  M('Felmentő sereg', ['fort', 'helldorf'], {}, 3, null, p => !CH[p.ch].ind), M('Haditánc', ['apacs', 'kiowa', 'komancs'], {}, 2, null, p => CH[p.ch].ind), M('Lőporraktár', ['fort'], {}, 2),
  E('Hadifesték', {}, p => p.cannon = true, 'cannon'), M('Haditanács', ['kiowa'], {}, 2)]; }

// ---------- harc ----------
// Győzelmi cél a játékosszám szerint (Dave, 2026-12-22): 2–3 fő 30 GYP, 4+ fő 25 GYP
const GOAL = () => G.players.length <= 3 ? 30 : 25;
const MAX_ROUNDS = () => 30; // biztonsági határ; a játék órája a Vasparipa (Dave, 2026-12-28)
// Sínépítés ára: 2 arany, dinamittal 1, háborúban +1 (Dave, 2026-12-25)
const railCost = p => (p.dyn ? 1 : 2) + (G.state === 'haboru' ? 1 : 0); // háborúban is lehet építeni, de 1 arannyal drágább (Dave, 2026-12-25)
// Vasparipa (Dave, 2026-12-25): Echo-Cannonból indul, bármerre építhető, zónánként 2 sín: telepes → határvidék → indián (6 sín).
// Indián földön minden sín Apacsok −1; ha eléri az Apacs pueblót, háborús ok. A vonalon 1 akcióért bárhová el lehet utazni.
const RAIL_ZONES = ['T', 'T', 'K', 'K', 'I', 'I'];
const ZONE_NEV = { T: 'telepes terület', K: 'határvidék', I: 'indián föld' };
const railLine = () => G.railLine || (G.railLine = ['echo']);
function railFeasible(L) { const k = L.length - 1; if (k >= 6) return true; return ADJ[L[k]].some(e => e.c === 1 && !L.includes(e.to) && ZONE[e.to] === RAIL_ZONES[k] && railFeasible(L.concat(e.to))); }
function railOptions() { const L = railLine(), k = L.length - 1; if (k >= 6) return []; return ADJ[L[k]].filter(e => e.c === 1 && !L.includes(e.to) && ZONE[e.to] === RAIL_ZONES[k] && railFeasible(L.concat(e.to))).map(e => e.to); }
// ---------- Vasparipa = a játék órája (Dave, 2026-12-28) ----------
// Minden forduló végén +1 sín (ha nincs banda a vonalon). 15 sínnél kész: vége a játéknak. Két elágazásnál a játékosok szavaznak:
// a szerződés szerint (Apacsok +1, Helldorf +1) vagy az apacs föld felé (Apacsok −2; indián földön minden állomás Apacsok −1; az Apacs puebló: háborús ok).
const RAIL_LEN = 15;
const RAIL_LEGS = { // útvonal: Echo-Cannon → Helldorf (szavazás) → Vadászmező vagy Komancs tábor (szavazás) → vég
  // egyetlen szavazás Helldorfban (Dave, 2026-12-28); [állomás, sín, naplószám]
  start: { legs: [['helldorf', 5, 61]], vote: { szerz: 'd', apacs: 'e' } },
  d: { legs: [['vadasz', 4, 63], ['kanyon', 6, 65]] },
  e: { legs: [['komancs', 4, 64], ['apacs', 6, 66]] } };
const RAIL_VOTE_TXT = { start: { szerz: 'dél felé: Vadászterület, végállomás a Kanyon (a szerződés szerint)', apacs: 'nyugatra: Komancs tábor, végállomás az Apacs puebló' }
};
function note(t, s) { G.notice = G.notice ? { t: G.notice.t, s: `${G.notice.s}<br><br><b>${t}</b><br>${s}` } : { t, s }; }
function rr() { if (!G.rr) G.rr = { leg: 'start', i: 0, s: 0, n: 0, votes: [] }; return G.rr; }
const railDone = () => rr().n >= RAIL_LEN;
function railNext() { const R = rr(), L = RAIL_LEGS[R.leg]; return L && L.legs[R.i] ? { from: railLine()[railLine().length - 1], to: L.legs[R.i][0], len: L.legs[R.i][1], s: R.s } : null; }
function railStep(why) { const R = rr(); if (railDone() || G.voteNeeded) return false; const L = RAIL_LEGS[R.leg], seg = L.legs[R.i]; if (!seg) return false;
  R.n++; R.s++; G.rail = R.n; log(`Vasparipa: ${R.n}/${RAIL_LEN} sín${why ? ' (' + why + ')' : ''}`, 'ev');
  if (R.s >= seg[1]) { const to = seg[0]; railLine().push(to); R.s = 0; R.i++; log(`A Vasparipa eléri: ${NAME[to]}`, 'ev');
    if (ZONE[to] === 'I') { trust('apacs', -1); log('A sín indián földre ér: Apacsok −1', 'bad'); }
    if (to === 'apacs') { addWarCause('apacs'); log('A Vasparipa az Apacs puebló alá ér: háborús ok', 'bad'); }
    note(`A Vasparipa eléri: ${NAME[to]}`, `Olvassátok fel a napló ${seg[2]}. bejegyzését.${R.i >= L.legs.length && L.vote ? ' Utána szavaztok, merre épüljön tovább.' : ''}`);
    if (R.i >= L.legs.length && L.vote) G.voteNeeded = { at: to, leg: R.leg }; }
  if (railDone()) { log('A Vasparipa elkészült – ez az utolsó forduló vége.', 'big'); note('A Vasparipa elkészült!', 'A sín végigért: a játék ennek a fordulónak a végén véget ér.'); } return true; }
function railBack() { const R = rr(); if (R.s > 0) { R.s--; R.n--; G.rail = R.n; log(`A Vasparipa egy sínje elbontva (${R.n}/${RAIL_LEN})`, 'good'); } }
const railHead = () => { const L = railLine(), x = railNext(); return [L[L.length - 1]].concat(x ? [x.to] : []); };
const railStopped = () => G.bandits.some(b => railHead().includes(b.node));
function railRoundEnd() { if (railDone()) return; if (railStopped()) { log('Banditák a vonalon: ebben a fordulóban nem épül sín', 'bad'); return; } railStep(); }
function aiRailVote(p) { const b = EB()[p.ch] || {}; return (b.haboru || 0) > (b.beke || 0) ? 'apacs' : 'szerz'; }
function railVote(humanVotes) { const V = G.voteNeeded; if (!V) return null; const vs = G.players.map(p => (humanVotes && humanVotes[p.id]) || aiRailVote(p));
  const a = vs.filter(v => v === 'apacs').length, s = vs.length - a; let pick = a > s ? 'apacs' : s > a ? 'szerz' : null, tie = '';
  if (!pick) { const low = G.players.slice().sort((x, y) => x.gyp - y.gyp)[0]; pick = vs[low.id]; tie = ` (döntetlen: ${nm(low)} dönt, a legkevesebb GYP-vel)`; }
  const R = rr(); R.votes.push({ at: V.at, pick, a, s }); R.leg = RAIL_LEGS[V.leg].vote[pick]; R.i = 0; R.s = 0; G.voteNeeded = null;
  log(`Szavazás a Vasparipáról (${NAME[V.at]}): szerződés szerint ${s}, apacs föld felé ${a}${tie} → ${pick === 'szerz' ? 'a szerződés szerint halad' : 'az apacs föld felé fordul'}`, 'big');
  if (pick === 'szerz') { trust('apacs', 1); trust('helldorf', 1); } else { trust('apacs', -2); if (!R.broke) { R.broke = true; log('A szövetségszegés (napló 62): a vasút megszegi az apacsokkal kötött szerződést', 'bad'); note('A szövetségszegés', 'A vasút megszegi az apacsokkal kötött szerződést. Olvassátok fel a napló 62. bejegyzését. Apacsok −2.'); } }
  return pick; }
function layRail(p) { return railStep(p ? nm(p) : 'esemény'); } // lapok és események gyorsítják
function layRailOld(p, to, force) { const L = railLine(), o = railOptions(); if (!o.length) return false;
  if (!force && !to && p && p.human && typeof window !== 'undefined') { p.railAsk = (p.railAsk || 0) + 1; return true; } /* az ember maga választ irányt (Dave, 2026-12-25) */ if (!o.includes(to)) to = o.slice().sort((a, b) => DIST[a].apacs - DIST[b].apacs)[0];
  L.push(to); G.rail = L.length - 1; if (p) p.st.rail++; log(`Vasparipa: új sín → ${NAME[to]} (${G.rail}/6)`);
  if (ZONE[to] === 'I') { trust('apacs', -1, p); log('A sín indián földre ér: Apacsok −1', 'bad'); }
  if (to === 'apacs') addWarCause('apacs', p); return true; }
function removeRail() { railBack(); }
function removeRailOld() { const L = railLine(); if (L.length > 1) { const n = L.pop(); G.rail = L.length - 1; log(`A Vasparipa utolsó sínje elbontva (${NAME[n]})`, 'good'); } }
const railBlocked = () => G.bandits.some(b => railLine().includes(b.node));
const canRide = p => G.rail > 0 && railLine().includes(p.pos) && !railBlocked();
const canBuildRail = p => false; // nincs sínépítő akció (Dave, 2026-12-28): a Vasparipát események és lapok viszik előre
function railEndPts() { const L = railLine(); if (L.includes('apacs')) return 6; if (L.some(n => ZONE[n] === 'I')) return 4; return (rr().votes || []).some(v => v.pick === 'apacs') ? 2 : 0; }
const APACHE_SIDE = ['W', 'N', 'K'];
// Fogság: a kör elején 2 nyersanyagért szabad, vagy dob: 5–6 megszökik, különben kimarad a köre (Dave, 2026-12-21)
const ESCAPE = 5;
function payRansom(p, ar) { const pr = 2 - ar; p.ar -= ar; p.pr -= pr; p.captive = 0; log(`${nm(p)} kiváltja magát a fogságból (${ar ? ar + ' arany' : ''}${ar && pr ? ' + ' : ''}${pr ? pr + ' prém' : ''})`, 'good'); }
function tryEscape(p, d = d6()) { p.captive = 0; if (d >= ESCAPE) { log(`${nm(p)} szökést kísérel: dobás ${d} → megszökik!`, 'good'); return true; } log(`${nm(p)} szökést kísérel: dobás ${d} → nem sikerül, kimarad ez a köre (a következőben szabad)`, 'bad'); return false; }
// Egységes próba (Dave, 2026-12-21): kocka + szint ≥ célszám. A csata most egyetlen dobás: kocka + (harcosok − 2) + ágyú 2 ≥ 3 + védők. Később színezhető.
// Legendás fegyverrel két kockával dobsz, a jobb számít: párbaj, vadászat, legendás állat, harc (Dave, 2026-12-25)
const hasLegendW = p => !!(p && p.st && p.st.legendW);
function pdie(p) { if (hasLegendW(p)) { const x = d6(), y = d6(); return { d: Math.max(x, y), t: ` (legendás fegyver, 2 kockából: ${x}, ${y})` }; } return { d: d6(), t: '' }; }
function check(bonus, target, d = d6()) { return { d, tot: d + bonus, target, win: d + bonus >= target, m: d + bonus - target }; }
function roll(men, cannon) { let h = cannon ? 2 : 0; for (let i = 0; i < men; i++) if (d6() >= 5) h++; return h; }
function winPct(bonus, target, p) { let w = 0, n = 0; if (hasLegendW(p)) { for (let x = 1; x <= 6; x++) for (let y = 1; y <= 6; y++) { n++; if (Math.max(x, y) + bonus >= target) w++; } } else { for (let x = 1; x <= 6; x++) { n++; if (x + bonus >= target) w++; } } return Math.round(100 * w / n); }
function battle(a, b, ac, bc, pl) { const r = check(a - 2 + (ac ? 1 : 0), 3 + b, pdie(pl).d); return { win: r.win, a: r.win ? 1 : 0, b: r.win ? 0 : 1, m: r.m, d: r.d, tot: r.tot, target: r.target }; }
// Banditák elkergetése: általános akció (a token addig marad, amíg valaki el nem kergeti)
function chaseBandit(p, pre) { if (!pre) log(`${nm(p)} megtámadja a banditákat`); const sb = G.santerBanda === p.pos, onRail = !railDone() && railHead().includes(p.pos); if (fightBandit(p, pre)) { gyp(p, 1, 'banditák'); if (onRail && !railStopped()) { gyp(p, 1, 'vasút'); log(`${nm(p)} szabaddá teszi a Vasparipa útját: +1 GYP a vasúttársaságtól`, 'good'); } if (sb && !banditAt(p.pos)) { G.santerBanda = null; gyp(p, 2, 'bosszú'); log(`${nm(p)} megbosszulja Intschu-tschunát: +2 GYP`, 'good'); } } }
// Bosszú (Dave, 2026-12-28): a Les az aranyúton után aki Santert párbajban legyőzi, +2 GYP (játékosonként egyszer)
function revenge(w, l) { if (G.bosszu && l.ch === 'S' && w.ch !== 'S' && !(G.bosszuBy || []).includes(w.id)) { (G.bosszuBy = G.bosszuBy || []).push(w.id); gyp(w, 2, 'bosszú'); log(`${nm(w)} megbosszulja Intschu-tschunát: +2 GYP`, 'good'); } }
// Rajtaütés (Tangua TA3): csata 4 harcos ↔ a közösség katonai értéke; nagy különbségű győzelem = VÉRENGZÉS (Dave, 2026-12-21)
function raid(p, pre) { const node = p.pos, B0 = Math.max(0, (G.mil[node] || 3) - 1); const r = pre || battle(4, B0, false, false, p); // rajtaütés: a védelem 1-gyel kisebb (Dave, 2026-12-25)
  if (!pre) log(`Rajtaütés – ${CNAME[node]}: dobás ${r.tot}, kell ${r.target}`, 'bad');
  if (!r.win) { wound(p, 'rajtaütés'); log('A rajtaütés kudarcot vallott, a tárgyalás-token marad.'); return false; }
  if (G.talk.includes(node)) G.talk.splice(G.talk.indexOf(node), 1);
  if (r.m >= 3) { const old = G.trust[node]; G.trust[node] = old > 0 ? 0 : Math.max(-5, old - 2); G.massacre = { node, r: G.round }; log(`VÉRENGZÉS – ${CNAME[node]}! A bizalom ${old} → ${G.trust[node]}. A préri megrendül.`, 'big'); gyp(p, -1, 'vérengzés'); log(`${nm(p)} −1 GYP a vérengzésért`, 'bad'); }
  addWarCause(node, p); return true; }
function fightBandit(p, pre) { const r = pre || battle(2 + p.wl, 3, p.cannon, false, p); if (r.win) { removeBandit(p.pos); trust('helldorf', 1, p); log(`${nm(p)} legyőzi a banditákat: +1 GYP, Helldorf +1`, 'good'); } else { wound(p, 'banditák'); } return r.win; }
// Támadás egy közösség ellen háborúban (Dave, 2026-12-21): erősebb közösség több GYP-t ér
// Fix GYP, a közösség mezőjére nyomtatva; bárki bármelyik közösséget megtámadhatja (Dave, 2026-12-21)
const ATTACK_PTS = { helldorf: 1, apacs: 2, komancs: 2, kiowa: 2, fort: 3 };
const ATTACK_GYP = c => ATTACK_PTS[c];
const attackTarget = c => 3 + G.mil[c];
// Saját közösségét senki nem támadhatja (Dave, 2026-12-25)
const OWN_COMM = { W: 'apacs', K: 'apacs', N: 'apacs', OS: 'apacs', M: 'fort', T: 'kiowa' };
function canAttack(p) { return G.state === 'haboru' && COMM.includes(p.pos) && !(G.sacked || []).includes(p.pos) && OWN_COMM[p.ch] !== p.pos; }
function attackComm(p, pre) { const c = p.pos; const r = pre || battle(2 + p.wl, G.mil[c], p.cannon, false, p);
  log(`${nm(p)} megtámadja: ${CNAME[c]} (dobás ${r.tot}, kell ${r.target})`, 'bad'); trust(c, -1, p);
  if (r.win) { gyp(p, ATTACK_GYP(c), 'támadás'); (G.sacked = G.sacked || []).push(c); log(`${nm(p)} győz: +${ATTACK_GYP(c)} GYP (ebben a háborúban ${CNAME[c]} már nem támadható)`, 'good'); } else wound(p, 'támadás'); return r.win; }
function battleVs(p, c) { const r = battle(2 + p.wl, G.mil[c], p.cannon, false, p); trust(c, -1, p); if (!r.win) wound(p, 'csata'); return r.win; }
// Párbaj bármikor, egy mezőn (Dave, 2026-12-21): kocka + fegyver; a győztes elvesz 1 nyersanyagot (arany, ha van, különben prém), a vesztes sebet kap; döntetlennél semmi. Sebesültet nem lehet kihívni.
// A nagyobb fegyverű két kockával dob, a jobbat tartja meg; háborúban a győztes +1 GYP (Dave, 2026-12-25)
function duelDie(me, other) { return pdie(me); }
function challenge(a, b) { const xa = duelDie(a, b), xb = duelDie(b, a), da = xa.d, db = xb.d, ra = da + a.wl, rb = db + b.wl;
  log(`Párbaj: ${nm(a)} (kocka ${da}${xa.t} + fegyver ${a.wl} = ${ra}) – ${nm(b)} (kocka ${db}${xb.t} + fegyver ${b.wl} = ${rb})`, 'bad');
  if (ra === rb) { log('Döntetlen: senki nem sérül, senki nem veszít.'); return 0; }
  const w = ra > rb ? a : b, l = w === a ? b : a; let loot = 'semmit'; revenge(w, l);
  if (l.ar > 0) { l.ar--; w.ar++; loot = '1 aranyat'; } else if (l.pr > 0) { l.pr--; w.pr++; loot = '1 prémet'; }
  log(`${nm(w)} nyeri a párbajt, és elvesz ${nm(l)} nyersanyagából ${loot}`, 'good'); if (G.state === 'haboru') { gyp(w, 1, 'párbaj'); log(`Háborúban a párbajgyőzelem +1 GYP: ${nm(w)}`, 'good'); } wound(l, 'párbaj'); return w === a ? 1 : -1; }
function duelTargets(p) { return G.players.filter(q => q !== p && q.pos === p.pos && !q.captive && !q.wounds); }
function duel(a, b) { const xa = pdie(a), xb = pdie(b), ra = xa.d + a.wl, rb = xb.d + b.wl; // kockás késpárbaj, a naplóban is látszik (Dave, 2026-12-25)
  log(`Késpárbaj: ${nm(a)} (kocka ${xa.d}${xa.t} + fegyver ${a.wl} = ${ra}) – ${nm(b)} (kocka ${xb.d}${xb.t} + fegyver ${b.wl} = ${rb}); döntetlennél a kihívó nyer`, 'bad'); if (ra >= rb) { revenge(a, b); wound(b, 'párbaj'); return true; } revenge(b, a); wound(a, 'párbaj'); return false; }

// ---------- akciók ----------
function hereSpecs(p) { return p.specs.filter(s => !s.done && (s.side === 'X' || s.side === p.side) && (!s.def.loc || s.def.loc.includes(p.pos)) && s.def.ok(p)); }
function tryComplete(p) {
  const list = hereSpecs(p).filter(s => !['Kotel'].includes(s.id));
  for (const s of list) {
    if (s.id === 'TA3') { if (raid(p)) complete(p, 'TA3'); return true; }
    if (s.id === 'OS1') { if (d6() >= 4) complete(p, 'OS1'); else wound(p, 'grizzly'); return true; }
    if (s.id === 'OS4') { if (pdie(p).d + p.wl >= 5) { complete(p, 'OS4'); trust('apacs', 1, p); } else wound(p, 'istenítélet'); return true; }
    if (s.id === 'TKes') { const q = G.players.find(q => q !== p && q.pos === 'kiowa'); if (duel(p, q)) { complete(p, 'TKes'); trust('kiowa', 1, p); } return true; }
    if (s.id === 'MAh' || s.id === 'TB6') { if (fightBandit(p)) complete(p, s.id); return true; }
    if (s.id === 'MB1') { if (battleVs(p, p.pos)) complete(p, 'MB1'); return true; }
    if (s.id === 'MB2') { const r = battle(5 + (p.cannon ? 1 : 0), 4, p.cannon, false); G.fortAttack = false; if (r.win) complete(p, 'MB2'); return true; }
    if (s.id === 'MB3') { const r = battle(2 + p.wl, 3, p.cannon, false, p); if (r.win) complete(p, 'MB3'); else wound(p, 'felmentés'); return true; }
    complete(p, s.id); return true;
  }
  return false;
}
function tryMission(p) {
  for (let i = 0; i < p.hand.length; i++) { const c = p.hand[i];
    if (c.k === 'm' && c.loc.includes(p.pos) && c.ok(p) && canPay(p, c.cost)) { pay(p, c.cost); p.hand.splice(i, 1);
      if (c.cost.card) G.discard.push(p.hand.splice(worstCardIdx(p), 1)[0]); gyp(p, c.gyp, 'normál'); c.eff(p); p.st.missions++; log(`${nm(p)} teljesíti: ${c.n} (+${c.gyp})`, 'good'); { const sam = inGame('SH'); if (sam && sam !== p && sam.pos === p.pos) { gyp(sam, 1, 'mentor'); sam.st.mentor++; } } G.discard.push(c); return true; }
    if (c.k === 'e' && equipPlace(c, p.pos) && equipUseful(p, c) && canPay(p, costFor(p, c))) { pay(p, costFor(p, c)); p.hand.splice(i, 1); c.eff(p); p.st.equip++; if (c.tag === 'w3') p.st.legendW++; log(`${nm(p)} felszerelést vesz fel: ${c.n}`); return true; }
  }
  return false;
}
function sellEquip(p) { if (p.ch === 'S' && p.side === 'B' && hasSpec(p, 'SB2') && ['bolt', 'helldorf'].includes(p.pos)) { const i = p.hand.findIndex(c => c.k === 'e'); if (i >= 0) { G.discard.push(p.hand.splice(i, 1)[0]); p.ar++; p.st.sold++; return true; } } return false; }
function canDraw(p) { return INHABITED.includes(p.pos); }
function doDraw(p) { // 6 nyílt hely: 1 lap bármelyikről (a Tábortűz már nem kell hozzá, Dave, 2026-12-25), VAGY 2 vakon
  let reach = 6;
  let bi = -1, bv = -1; for (let i = 0; i < Math.min(reach, G.row.length); i++) { const v = cardValue(p, G.row[i]); if (v > bv) { bv = v; bi = i; } }
  if (bv >= 4) { const tk = G.row.splice(bi, 1)[0]; addHand(p, tk); G.row.push(drawCard()); p.st.rowTake++; log(`${nm(p)} elvesz a nyílt sorból: ${tk.n}`); }
  else { addHand(p, drawCard()); addHand(p, drawCard()); p.st.blind++; log(`${nm(p)} 2 lapot húz vakon`); }
}
function arrive(p, node, moved) {
  p.pos = node; p.f.zones.add(ZONE[node]); if (node === 'kanyon') p.f.visitKanyon = true; if (node === 'apacs') p.f.visitApacs = true; if (node === 'komancs') p.f.visitKomancs = true;
  if (moved) {
    if (p.ch === 'S' && ['apacs', 'kiowa'].includes(node) && !(node === 'kiowa' && p.f.refuge)) trust(node, -1, p);
    if (p.ch === 'T' && node === 'fort') trust('fort', -1, p);
    if (p.ch === 'M') { const i = G.tokens.findIndex(t => t.node === node); if (i >= 0) { G.tokens.splice(i, 1); p.st.tokRemoved++; } }
    else if (p.ch !== 'S') { const i = G.tokens.findIndex(t => t.node === node); if (i >= 0 && !G.patrols.includes(node)) { const t = G.tokens.splice(i, 1)[0];
      if (inGame('S')) { if (p.human && typeof window !== 'undefined') (p.pendingToks = p.pendingToks || []).push(t); else guessToken(p, t, aiGuessToken(CH[p.ch].nyom ? 2 : 1)); } else triggerToken(p, t); } } // mindenki tippel; nyomolvasó 2 típust mond (Dave, 2026-12-27)
    // a titkos úticél és a célállomás-tipp kikerült a játékból (Dave, 2026-12-28)
    if (p.dest === node) { p.dest = null; p.destOpen = false; } // célba ért: új cél jön
    if (G.kal) kalArrive(p, node); // kaland (Dave, 2026-12-28)
    if (CH[p.ch].hidden) { p.tracks.push(node); if (p.tracks.length > 3) p.tracks.shift(); }
    // vérszövetség
    if (p.ch === 'W' && !p.bb) { const q = G.players.find(q => q !== p && q.pos === node && !(p.bbAsked || []).includes(q.id)); if (q && (q.ch === 'OS' || G.round >= 3)) { if (p.human || q.human) { p.pendingBB = q.id; (p.bbAsked = p.bbAsked || []).push(q.id); } else { p.bb = q.id; log(`Vérszövetség: Winnetou és ${nm(q)}`, 'good'); } } }
    if (p.hajtincs && node === 'apacs') { p.hajtincs = false; trust('apacs', 2, p); gyp(p, 3, 'hajtincs'); log(`${nm(p)} átadja a Hajtincset az apacsoknak: +3 GYP, Apacsok +2`, 'good'); const w = inGame('W'); if (p.ch === 'OS' && w) w.bb = p.id; }
  }
  locFunc(p, node);
}
// Nyomolvasás (Dave, 2026-12-25): a nyomkereső (Winnetou, Old Shatterhand) megtippelheti, mit rejt a jelölő; ha eltalálja, nem hat rá, és Santer nem kap pontot. A jelölő így is visszakerül Santerhez.
const TOK_FULL = ['rabLap', 'rabLap', 'rabNy', 'rabNy', 'csapda', 'csapda', 'meg', 'emb'];
function aiGuessToken(k = 1) { const u = [...new Set(TOK_FULL)], out = []; while (out.length < k) { const x = TOK_FULL[Math.floor(rnd() * TOK_FULL.length)]; if (!out.includes(x)) out.push(x); } return out; } // a gép csak a nyilvános összetételt ismeri (Santer készlete rejtett)
// Célállomás-tippelés (Dave, 2026-12-19 / 2026-12-27): mindenki (Merril kivételével) titkos úticélt tűz ki, és oda kötelező eljutnia.
// Aki olyan mezőre lép, ahol más nyoma van, minden ilyen nyomra tippelhet: jó tipp 1 lap (nyomolvasó 2), rossz tipp semmi (nyomolvasó 1 lap).
// Jó tippnél a cél lelepleződik, a gazdája ingyen újat választhat.
function destGuesses(p, node) {
  G.players.filter(q => q !== p && CH[q.ch].hidden && q.dest && !q.destOpen && q.tracks.includes(node)).forEach(q => {
    if (p.human && typeof window !== 'undefined') (p.pendingDest = p.pendingDest || []).push(q.id); else resolveDest(p, q, aiGuessDest(q)); }); }
// kicsit okosabb gép: néha „megérzi” a cél zónáját, kb. 17% találat (Dave, 2026-12-27)
function aiGuessDest(q) { const hint = rnd() < 0.3, S = {}; NODES.forEach(n => { S[n] = (Math.min(...q.tracks.map(t => DIST[t][n])) <= 1 ? 2 : 0) + (INHABITED.includes(n) ? 0.8 : 0) + (['nugget', 'kanyon', 'vadasz', 'pecos'].includes(n) ? 0.6 : 0) + (hint && ZONE[n] === ZONE[q.dest] ? 2 : 0) + rnd() * 1.6; }); const sc = n => S[n]; // a gép: a nyom melletti lakott helyeket tippeli
  return NODES.filter(n => !q.tracks.includes(n)).sort((a, b) => sc(b) - sc(a))[0]; }
function resolveDest(p, q, g) { if (!g) return; const ok = g === q.dest, tr = CH[p.ch].nyom, n = tr ? (ok ? 2 : 1) : (ok ? 1 : 0);
  p.st.destGuess = (p.st.destGuess || 0) + 1;
  if (ok) { q.destOpen = true; p.st.goodTrack++; log(`${nm(p)} kiolvassa ${nm(q)} nyomából az úticélt: ${NAME[q.dest]}`, 'good'); }
  else if (seen(p) || q.human) log(`${nm(p)} tippje ${nm(q)} úticéljára (${NAME[g]}) téves`);
  let d = 0; for (let i = 0; i < n && (p.human || p.hand.length < 5); i++) { addHand(p, drawCard()); d++; } if (d && seen(p)) log(`${nm(p)} nyomolvasásért ${d} lapot húz`); }
function setDestAI(p, t) { if (!CH[p.ch].hidden) return t;
  if (p.destOpen) { p.dest = null; p.destOpen = false; }
  const can = n => n !== 'kiowa' || p.ch === 'T' || p.f.refuge || p.tollFree || p.pr >= 1;
  if (p.dest && !can(p.dest)) p.dest = null;
  if (p.dest && p.dest !== p.pos) return t && t.node === p.dest ? t : { node: p.dest, why: 'úticél' };
  if (t && t.node !== p.pos) p.dest = t.node; return t; }
function guessToken(p, t, g) { const s = inGame('S');
  const gs = [].concat(g);
  if (gs.includes(t.type)) { log(`${nm(p)} kiolvassa a nyomokból: ${TOKNAME[t.type]} – kikerüli, nem hat rá, Santer nem kap pontot`, 'good'); if (s) s.tokPool.push(t.type); p.st.tokRead = (p.st.tokRead || 0) + 1; return true; }
  log(`${nm(p)} tippje (${gs.map(x => TOKNAME[x] || '–').join(' / ')}) téves`, 'bad'); triggerToken(p, t); return false; }
function triggerToken(p, t) {
  const s = inGame('S'); if (!s) return; p.st.hitByToken++; s.st.tokHits++; log(`${nm(p)} belelép Santer jelölőjébe: ${TOKNAME[t.type]} (Santer +1 GYP)`, 'bad');
  if (!OPT.includes('sNoHitGyp')) gyp(s, 1, 'jelölő-találat');
  if (COMM.includes(t.node)) trust(t.node, -1, s); // Dave, 2026-12-21: közösségnél élesedő csapda rontja a bizalmat
  if (p.ch === 'SH' && hasSpec(p, 'Kotel')) { complete(p, 'Kotel'); return; }
  if (t.type === 'rabLap') { if (p.hand.length) { const c = p.hand.splice(Math.floor(rnd() * p.hand.length), 1)[0]; addHand(s, c); } }
  else if (t.type === 'rabNy') { if (p.ar > 0) { p.ar--; s.ar++; s.st.robGold++; } else if (p.pr > 0) { p.pr--; s.pr++; } else if (p.el > 0) { p.el--; s.el++; } }
  else if (t.type === 'csapda') wound(p, 'csapda');
  else if (t.type === 'meg') { if (p.hand.length) G.discard.push(p.hand.splice(worstCardIdx(p), 1)[0]); }
  else if (t.type === 'emb') { if (p.pos !== 'kiowa') { p.pos = 'kiowa'; p.f.zones.add(ZONE.kiowa); } log(`Elhurcolják a Kiowa faluba: ${nm(p)}`, 'bad'); } // Dave, 2026-12-21: helyváltás, nincs akcióvesztés
  s.tokPool.push(t.type);
}
// Vadászat (Dave, 2026-12-21): kocka + fegyverszint, választható vad
const PREY = { nyul: { n: 'Nyúl', t: 3, el: 0, pr: 1 }, szarvas: { n: 'Szarvas', t: 6, el: 0, pr: 2 }, bolany: { n: 'Bölény', t: 6, el: 0, pr: 3, risk: true } }; // élelem nincs (Dave, 2026-12-21): a vadászat prémet ad
function hunt(p, node, k) { const P = PREY[k], D = pdie(p), r = D.d, ok = r + p.wl >= P.t;
  if (ok) { p.el += P.el; p.pr += P.pr + (p.ch === 'SH' ? 1 : 0); if (k !== 'nyul') { p.f.kill2 = true; if (node === 'vadasz') G.huntedVadasz = true; } }
  if (seen(p)) log(`${nm(p)} vadászik (${P.n}): kocka ${r}${D.t} + fegyver ${p.wl} = ${r + p.wl}, kell ${P.t} → ${ok ? `siker, +${P.pr + (p.ch === 'SH' ? 1 : 0)} prém` : 'elszökött'}`, ok ? 'good' : '');
  if (!ok && P.risk && r === 1) wound(p, 'bölény');
  if (p.lasso && !p.horse) p.horse = true; return ok; }
function bear(p) { const L = G.legend; if (!L) return false; const D = pdie(p), r = D.d, ok = r + p.wl >= 6;
  log(`${nm(p)} szembeszáll: ${L.n} – kocka ${r}${D.t} + fegyver ${p.wl} = ${r + p.wl}, kell 6 → ${ok ? 'elejti!' : 'elmenekül előle'}`, ok ? 'good' : 'bad');
  if (ok) { G.legend = null; p.trophies++; p.st.trophies++;
    if (L.n === 'Öreg Efraim') { p.pr += 3; gyp(p, 3, 'Öreg Efraim'); trust('helldorf', 1, p); log(`${nm(p)}: +3 GYP, +3 prém, Helldorf +1 az Öreg Efraimért`, 'good'); }
    else if (L.n === 'Fekete párduc') { trust('helldorf', 1, p); log('A párduc nem fenyegeti tovább a telepeseket: Helldorf +1', 'good'); }
    else if (L.n === 'Sziklasas') { trust('apacs', 1, p); log('Sastoll: Apacsok +1', 'good'); }
    else if (L.n === 'Vén bölénybika') { p.pr += 3; gyp(p, 2, 'Vén bölénybika'); log(`${nm(p)}: +3 prém és +2 GYP a vén bölénybikáért`, 'good'); }
    else if (L.n === 'Fehér bölény') { INDIAN.forEach(c => trust(c, -1, p)); log('A fehér bölény szent állat: minden indián közösség bizalma −1', 'bad'); }
    log(hasSpec(p, 'Trofea') ? `${nm(p)} trófeát szerez (${p.trophies}/3 a Trófeafal küldetéshez)` : `${nm(p)} trófeát szerez`, 'good'); }
  else if (r === 1) { if (L.n === 'Vén bölénybika' && p.horse) { p.horse = false; log(`A vén bölénybika felökleli ${nm(p)} lovát – a ló elpusztult`, 'bad'); } else wound(p, L.n); } // Dave, 2026-12-30: a bölénybika a lovat ökleli fel
  return ok; }
const MINE = { por: { n: 'Aranypor', t: 3, ar: 1 }, rog: { n: 'Aranyrög', t: 5, ar: 2 }, er: { n: 'Telér', t: 7, ar: 3, risk: true } }; // Dave, 2026-12-21: kockás bányászat
function mine(p, node, k) { const P = MINE[k], r = d6(), ml = p.ml || 1, ok = r + ml >= P.t, bonus = node === 'nugget' ? 1 : 0;
  if (node === 'nugget') trust('apacs', -1, p);
  if (ok) { p.ar += P.ar + bonus; if (node === 'nugget' && p.ch === 'N') p.f.nuggetGold = true; if (node === 'nugget' && k === 'er') p.f.teler = true; }
  if (seen(p)) log(`${nm(p)} bányászik (${P.n}, ${NAME[node]}): kocka ${r} + eszköz ${ml} = ${r + ml}, kell ${P.t} → ${ok ? `siker, +${P.ar + bonus} arany` : 'nincs arany'}`, ok ? 'good' : '');
  if (!ok && P.risk && r === 1) wound(p, 'beomlott a táró');
  return ok; }
function locFunc(p, node, work) { if (p.ch === 'N' && G.herbMap[node] > 0 && p.herbs < 6) { G.herbMap[node]--; p.herbs++; log(`${nm(p)} gyógynövényt gyűjt (${p.herbs}/6)`, 'good'); }
  if (node === 'kiowa' && p.ch !== 'T') { /* vám az érkezéskor már levonva */ }
  if (COMM.includes(node) && !p.gifted[node]) {
    const wantsGift = (CH[p.ch].peace && p.side === 'A') || G.trust[node] < 0 && p.ch !== 'T' && p.ch !== 'S';
    if (wantsGift && !p.human) { const cur = INDIAN.includes(node) ? 'pr' : 'ar'; if (p.el >= 2) { p.el--; trust(node, 1, p); p.gifted[node] = 1; return; } if (p[cur] >= 2) { p[cur]--; trust(node, 1, p); p.gifted[node] = 1; return; } }
  }
  // legendás állat bármelyik mezőn elejthető (javítás: a Kanyon és a Tisztás állatai eddig elérhetetlenek voltak)
    if (work && G.legend && G.legend.node === node) { // minden legendás állat: kocka + fegyver ≥ 6, 1-es sebez (Öreg Efraim szabálya, a többi az eseménylapok átnézéséig ideiglenes)
      const efr = G.legend.n === 'Öreg Efraim';
      if (p.human) { p.pendingBear = node; if (efr) return; }
      else if (p.wl >= 2 && p.wounds < 2 && !(G.legend.n === 'Fehér bölény' && !['S', 'T'].includes(p.ch) && !hasSpec(p, 'Trofea'))) { bear(p); return; }
      else if (efr) return; }
  if (node === 'apacs' && p.wounds > 0) { p.wounds--; return; }
  if (['vadasz', 'pecos'].includes(node)) { if (!work) return;
    if (p.human) { p.pendingHunt = node; return; } // az ember maga választ vadat (ui.js)
    const needBig = !p.f.kill2 && p.specs.some(s => !s.done && ['Henry', 'Hus', 'Liddy'].includes(s.id));
    hunt(p, node, p.wl >= 3 ? 'bolany' : (p.wl >= 2 || needBig) ? 'szarvas' : 'nyul'); return;
  }
  if (['nugget', 'kanyon'].includes(node)) { if (!work) return; if (p.human) { p.pendingMine = node; return; }
    const ml = p.ml || 1; mine(p, node, ml >= 3 || (node === 'nugget' && ml >= 2 && !p.f.teler && p.hand.some(c => c.n === 'Elhagyott táró')) ? 'er' : ml >= 2 ? 'rog' : 'por'); return; }
  if (node === 'ranch') { if (!work) return; p.ar += 1; if (seen(p)) log(`${nm(p)} a Ranchon dolgozik: +1 arany`, 'good'); return; } // Ranch-munka 1 akció, +1 arany (Dave, 2026-12-27)
  if (p.human) return;
  if (node === 'komancs') { if (p.pr >= 2 && p.ar < 3) { p.pr--; p.ar += 2; } return; }
  if (node === 'bolt') { // vásárlás a nyitott sorból + gyógyszer/prém eladás
    while (p.herbs >= 2 + (G.players.some(q => q !== p && q.wounds > 0) ? 1 : 0)) { p.herbs -= 2; G.herbSupply += 2; gyp(p, 2, 'gyógyszer'); p.st.medSold++; }
    for (let i = 0; i < G.row.length; i++) { const c = G.row[i]; if (c.k === 'e' && equipUseful(p, c) && canPay(p, costFor(p, c))) { pay(p, costFor(p, c)); G.row.splice(i, 1); G.row.push(drawCard()); c.eff(p); p.st.equip++; if (c.tag === 'w3') p.st.legendW++; break; } }
    if (p.pr >= 2 && p.ar < 2) { p.pr--; p.ar++; }
    if (needs(p).pr > p.pr && p.ar >= 3) { p.ar -= 2; p.pr++; } return;
  }
  if (node === 'echo') { if (canBuildRail(p)) { p.ar -= railCost(p); layRail(p); gyp(p, 2, 'vasút'); } return; }
  if (node === 'fort') { if (p.wl < 2 && p.ar >= 2) { p.ar -= 2; p.wl = 2; return; }
    const m = inGame('M'); if (m && !G.cannonSold && p !== m && p.ar >= 3 && G.state === 'haboru') { p.ar -= 3; m.ar += 3; p.cannon = true; G.cannonSold = true; } return; }
}

// ---------- AI: célválasztás ----------
function needs(p) { // milyen nyersanyag kell a kézben/speciálisban lévő célokhoz
  const n = { ar: 0, pr: 0, el: 0 };
  p.hand.forEach(c => { if (c.k === 'm') { ['ar', 'pr', 'el'].forEach(r => n[r] = Math.max(n[r], (c.cost[r] || 0))); } });
  p.specs.filter(s => !s.done && (s.side === 'X' || s.side === p.side)).forEach(s => {
    if (['SA1'].includes(s.id)) n.ar = Math.max(n.ar, 4); if (['W-B5', 'OS12'].includes(s.id)) n.ar = Math.max(n.ar, 3); if (s.id === 'Hus') n.pr = Math.max(n.pr, 3);
    if (['SA3', 'SB6'].includes(s.id)) n.ar = Math.max(n.ar, 4); if (s.id === 'NA4') n.ar = Math.max(n.ar, 2); if (s.id === 'NA5') n.pr = Math.max(n.pr, 2); if (s.id === 'KB3') n.pr = Math.max(n.pr, 2);
  }); return n;
}
function targets(p) {
  const T = []; const add = (node, v, why) => { if (node && v > 0) T.push({ node, v, why }); };
  p.specs.filter(s => !s.done && (s.side === 'X' || s.side === p.side)).forEach(s => {
    const id = s.id, g = s.g * 1.6;
    if (s.def.loc) s.def.loc.forEach(l => { let ok = true;
      if (id === 'W-A4') ok = sum() >= 6; if (id === 'SA1') ok = true; if (id === 'Henry') ok = p.f.kill2 && p.wl < 3; if (id === 'Hus') ok = p.f.kill2 && p.pr >= 3; if (id === 'OS12') ok = p.ar >= 3; if (id === 'W-B5') ok = p.ar >= 3;
      if (id === 'TA1') ok = p.f.stoleHorses; if (id === 'TA5') ok = p.f.visitKomancs; if (id === 'NA4') ok = p.f.nuggetGold && p.ar >= 2; if (id === 'MA3') ok = p.f.removedWar; if (id === 'Liddy') ok = p.liddy && p.f.kill2;
      if (id === 'NB7') ok = p.f.visitApacs; if (id === 'Kincs') ok = p.mapHalf >= 2; if (id === 'KA5') ok = G.trust.helldorf >= 2 && p.pr >= 1;
      const OVR = ['W-A4','SA1','Henry','Hus','OS12','W-B5','TA1','TA5','NA4','MA3','Liddy','NB7','Kincs','KA5']; let cond = ok; if (!OVR.includes(id)) { const sv = p.pos; p.pos = l; cond = s.def.ok(p); p.pos = sv; } if (cond) add(l, g, id); });
    if (id === 'TA1' && !p.f.stoleHorses) add('apacs', g, 'TA1-lop'); if (id === 'TA5' && !p.f.visitKomancs) add('komancs', g, 'TA5'); if (id === 'NA4' && !p.f.nuggetGold) add('nugget', g, 'NA4');
    { const hn = (G.legend && G.legend.n === 'Öreg Efraim' && G.legend.node === 'vadasz' && p.wl < 2) ? 'pecos' : 'vadasz';
      if (id === 'Henry' && !p.f.kill2 && p.wl < 3) add(hn, g, 'Henry'); if (id === 'Hus' && !p.f.kill2) add(hn, g, 'Hus'); if (id === 'Liddy' && !p.f.kill2) add(hn, g * 0.7, 'Liddy'); }
    if (['W-A5', 'KA1', 'MB3'].includes(id) || (id === 'MA3' && !p.f.removedWar)) G.war.forEach(w => add(w.node, g, id));
    if (['MAh', 'TB6'].includes(id)) G.bandits.forEach(b => add(b.node, g, id));
    if (id === 'TA3') G.talk.forEach(n => add(n, g, id));
    if (id === 'W-A3' && G.fogoly) add(G.fogoly, g, id);
    if (['W-B2', 'TB2', 'NB1', 'Szemek'].includes(id)) G.tokens.forEach(t => add(t.node, g * 0.8, id));
    if (id === 'TKes') { const q = G.players.find(q => q !== p && DIST[q.pos].kiowa <= 1); if (q) add('kiowa', g, id); }
    if (id === 'NA1' || id === 'NB2') G.players.filter(q => q !== p && q.wounds > 0).forEach(q => add(q.pos, g * 0.8, 'gyógyít'));
    if (id === 'Zold' || id === 'TB4') G.players.filter(q => q !== p).forEach(q => add(q.pos, g * 0.4, id));
    if (id === 'Foldm' && p.ar >= 2) add('echo', g, id);
    if (id === 'Trofea' && G.legend && p.wl >= 2) add(G.legend.node, g, id);
  });
  p.hand.forEach(c => { if (c.k === 'm' && c.ok(p)) c.loc.forEach(l => add(l, c.gyp * (canPay(p, c.cost) ? 1 : 0.4), c.n));
    if (c.k === 'e' && equipUseful(p, c) && canPay(p, costFor(p, c))) add('bolt', 2.5, c.n); });
  // nyersanyag
  const n = needs(p);
  if (p.ar < n.ar) { add('nugget', 2.2, 'arany'); add('kanyon', 1.8, 'arany'); add('ranch', 1.2, 'arany'); }
  if (p.pr < n.pr) { if (p.wl >= 2) { add('vadasz', 1.8, 'prém'); add('pecos', 1.8, 'prém'); } else if (p.ar >= 3) add('bolt', 1.6, 'prém'); else if (p.ar >= 2) add('fort', 1.6, 'fegyver'); else add('kanyon', 1.2, 'arany'); }
  if (p.el < n.el) { add('ranch', 1.8, 'élelem'); add('vadasz', 1.6, 'élelem'); }
  if (p.wl < 2 && p.ar >= 2) add('fort', 1.5, 'fegyver');
  const skipBison = G.legend && G.legend.n === 'Fehér bölény' && !['S', 'T'].includes(p.ch) && !hasSpec(p, 'Trofea'); // békepárti/indián a gépnél nem lövi le a szent bölényt (indiánok −1)
  if (G.legend && p.wl >= 2 && p.wounds < 2 && !skipBison) add(G.legend.node, 4.5, 'legenda');
  // karakterképességek célpontjai
  if (p.ch === 'W' || (p.ch === 'K' && p.side === 'A')) COMM.forEach(c => { if (p.ch === 'K' ? !G.taught[c] : G.trust[c] < 3) add(c, p.ch === 'K' ? 2.2 : 1.4, 'közösség'); });
  // a vonalat megállító banda: az élen állónak érdeke elkergetni (Dave, 2026-12-28)
  if (p.ch !== 'S' && p.wl >= 1 && !railDone()) { const lead = G.players.every(q => q.gyp <= p.gyp); G.bandits.filter(b => railHead().includes(b.node)).forEach(b => add(b.node, lead ? 5 : 2.5, 'vasút-banda')); }
  if (p.ch === 'T' && p.side === 'A') INDIAN.forEach(c => { if (G.trust[c] > -4) add(c, 1.5, 'uszítás'); });
  if (p.ch === 'N') { if (p.herbs < 6) Object.keys(G.herbMap).forEach(n => { if (G.herbMap[n] > 0) add(n, p.herbs < 2 ? 1.6 : 1.1, 'gyógynövény'); }); if (p.herbs >= 2) add('bolt', 1.2 + p.herbs * 0.4, 'gyógyszer'); if (p.med > 0) add('bolt', 2, 'gyógyszer'); G.players.filter(q => q !== p && q.wounds > 0).forEach(q => add(q.pos, 1.5, 'gyógyít')); }
  if (p.ch === 'SH') G.players.filter(q => q !== p).forEach(q => add(q.pos, 0.8, 'mentor'));
  if (p.ch === 'M' && inGame('S')) G.tokens.forEach(t => add(t.node, 1.5, 'járőr'));
  if (CH[p.ch].peace && p.side === 'A') G.war.forEach(w => add(w.node, w.age >= 1 ? 2.5 : 1.2, 'béke-őr'));
  if (G.kal) { const k = kalOf(p); if (k) { const s = kalStep(k); if (s && (p.wounds < 2 || s.tip === 'catch')) add(s.node, 7, 'kaland'); } else G.kal.filter(k => k.holder === null && !k.done).forEach(k => add(k.node, 3, 'kaland')); }
  if (p.hand.length < 3) INHABITED.forEach(l => add(l, 0.6, 'húzás'));
  return T;
}
function chooseTarget(p) { let best = null, bv = -1;
  targets(p).forEach(t => { if (t.node === 'kiowa' && p.ch !== 'T' && !p.f.refuge && !p.tollFree && p.pr < 1 && p.pos !== 'kiowa') return; // vám nélkül ne induljon a Kiowa faluba (elakadás javítása, 2026-12-25)
    if (t.node === p.pos && !['arany','prém','élelem','gyógynövény','legenda'].includes(t.why)) return; const d = DIST[p.pos][t.node]; const v = t.v / (1 + d * (p.horse ? 0.6 : 1)); if (v > bv) { bv = v; best = t; } }); return best; }
function moveToward(p, to, budget) { // visszaadja az elhasznált akciót
  const noToll = to !== 'kiowa' && p.ch !== 'T' && !p.f.refuge && !p.tollFree && p.pr < 1;
  let e = nextStep(p.pos, to); if (!e) return 0;
  if (noToll) { e = nextStepNK(p.pos, to); if (!e) return -2; } // vám nélkül kerülőúton (gépi elakadás javítása, 2026-12-25)
  let cost = e.c; if (p.horse) cost = Math.max(1, cost - 1);
  if (cost > budget) return -1;
  if (e.to === 'kiowa' && p.ch !== 'T' && !p.f.refuge && !p.tollFree) { if (p.pr < 1) return -2; p.pr--; const t = inGame('T'); if (t) t.pr++; }
  let dest = e.to;
  if (p.horse && e.c === 1) { const e2 = nextStep(e.to, to); if (e2 && e2.c === 1 && !(e2.to === 'kiowa' && p.ch !== 'T')) { arrive(p, e.to, true); if (p.lost) return cost; dest = e2.to; } }
  arrive(p, dest, true); log(seen(p) ? `${nm(p)} → ${NAME[dest]}` : `${nm(p)} rejtetten mozog`); return cost;
}
function ability(p) { // karakterképesség, ha most jó; true = akciót költött
  const here = p.pos;
  if (p.ch === 'W' && COMM.includes(here) && !p.usedAb && G.trust[here] < 4 && (G.state !== 'haboru' || OPT.includes('wWar'))) { p.usedAb = 1; const before = G.trust[here]; trust(here, 1, p); addHand(p, drawCard()); p.targyalas = (p.targyalas || 0) + 1; if (!G.talk.includes(here) && G.talk.length < 3) G.talk.push(here); p.st.ability++; log(`${nm(p)} tárgyal: ${CNAME[here]} +1, +1 lap`); if (before < 0 && G.trust[here] >= 0) { gyp(p, 1, 'képesség'); log('A bizalom 0-ra emelkedett: +1 GYP'); } return true; }
  if (p.ch === 'T' && p.side === 'A' && INDIAN.includes(here) && !p.usedAb && G.trust[here] > -4) { p.usedAb = 1; const before = G.trust[here]; const r = trust(here, -1, p); addHand(p, drawCard()); p.uszitas = (p.uszitas || 0) + 1; if (OPT.includes('tNeg') ? (r < 0 && G.trust[here] < 0) : (before >= 0 && G.trust[here] < 0)) gyp(p, 1, 'képesség'); if (OPT.includes('tNoCard')) G.discard.push(p.hand.pop()); p.st.ability++; log(`${nm(p)} uszít: ${CNAME[here]} −1`, 'bad');
    p.tolls++; tollWar(p); return true; }
  if (p.ch === 'T' && p.side === 'A' && here === 'apacs' && hasSpec(p, 'TA1') && !p.f.stoleHorses) { p.f.stoleHorses = true; log(`${nm(p)} lovakat lop az apacsoktól`); return true; }
  if (p.ch === 'K' && COMM.includes(here) && !G.taught[here] && p.teach < 5) { G.taught[here] = 1; p.teach++; trust(here, 1, p); p.st.ability++;
    log(`${nm(p)} tanít: ${CNAME[here]} +1`); if (p.teach >= 2) addHand(p, drawCard()); if (p.teach === 3) gyp(p, 2, 'tábla'); if (p.teach === 5) gyp(p, 3, 'tábla'); return true; }
  if (p.ch === 'N' && p.herbs > 0) { const q = G.players.find(q => q !== p && q.pos === here && q.wounds > 0); if (q) { p.herbs--; G.herbSupply++; q.wounds--; p.healCount++; const extra = p.healCount >= 3 && q.wounds > 0 ? 1 : 0; q.wounds -= extra;
      p.st.healed++; gyp(p, 1, 'képesség'); p.st.ability++; log(`${nm(p)} meggyógyítja: ${nm(q)}`, 'good'); return true; } }
  if (p.ch === 'M' && p.patrolsLeft > 0 || p.ch === 'M') { if (!inGame('S')) return false;
    const tgt = G.tokens.find(t => DIST[here][t.node] <= 1 && !G.patrols.includes(t.node)); if (tgt) { if (G.patrols.length >= 2) G.patrols.shift(); G.patrols.push(tgt.node); G.tokens.splice(G.tokens.indexOf(tgt), 1); p.st.tokRemoved++; p.st.ability++; log(`${nm(p)} járőrt küld: ${NAME[tgt.node]} (jelölő levéve)`); return true; } }
  if (p.ch === 'S' && p.tokPool.length && p.placedThisTurn < 1 && !(OPT.includes('s2') && G.round % 2 === 0)) { // les
    const cands = [here, ...ADJ[here].filter(e => e.c === 1).map(e => e.to)].filter(n => !G.patrols.includes(n) && !G.tokens.some(t => t.node === n));
    const score = n => G.players.filter(q => q !== p && DIST[q.pos][n] <= 1).length + (INHABITED.includes(n) ? 0.5 : 0) + (STATIONS.includes(n) ? 0.3 : 0);
    cands.sort((a, b) => score(b) - score(a)); if (cands.length && score(cands[0]) >= 1) { const type = p.tokPool.splice(Math.floor(rnd() * p.tokPool.length), 1)[0]; G.tokens.push({ node: cands[0], type }); p.placedThisTurn++; log(`${nm(p)} jelölőt rak le: ${NAME[cands[0]]}`); if (OPT.includes('s2tok') && p.tokPool.length && cands[1]) G.tokens.push({ node: cands[1], type: p.tokPool.splice(0, 1)[0] }); p.st.ability++; return true; } }
  return false;
}
function peaceMove(p) { // pipa-elszívás
  if (!pipeHolder(p) || G.state === 'beke' || !peaceReady()) return false;
  if (p.ch === 'T' && p.side === 'A') return false; if (p.ch === 'S') return false;
  if (p.ch === 'W' && hasSpec(p, 'W-A4') && DIST[p.pos].fort <= 2) return false; // inkább a fortban, pontért
  log(`${nm(p)} elszívja a békepipát`, 'good'); makePeace(p); p.st.peaceMade++; return true;
}
// ---------- Passzolós fordulók (Dave, 2026-12-28, kipróbálható mód) ----------
// Fordulónként: 2 mozgás (+1 lóval; 1 mozgással 1–2 mezőt mész) és 4 helyszíni akció. Lépésenként 1–2 akció, körbe; bármikor passzolhatsz.
// Ha mindenki passzolt: vége a fordulónak. Aki először passzolt, az kezdi a következőt.
const STEP_MV = 2, STEP_LA = 3;
// Tervezős mód (Dave, 2026-12-31): akciótokenek a karaktertáblán. Lépésenként 2 token, sorrendben; a következő lépés 2 tokenjét előre le kell rakni.
// A karakter oldala adja a tokeneket [mozgás, helyszíni] (tesztértékek); ló +1 mozgás, tábortűz +1 helyszíni. A forduló akkor ér véget, ha mindenki elhasználta a tokenjeit.
// Dave, 2026-12-31: kezdés 2 mozgás + 2 helyszíni, a karaktertáblán legfeljebb 8 tokenhely; plusz token a játékban szerezhető (ló, tábortűz, később bizalom/küldetés/átfordulás).
const PLAN_TOK = { W: { A: [2, 2], B: [1, 3] }, OS: { X: [2, 2] }, SH: { X: [2, 2] }, S: { A: [2, 2], B: [1, 3] }, T: { A: [2, 2], B: [1, 3] }, M: { A: [2, 2], B: [2, 2] }, K: { A: [2, 2], B: [2, 2] }, N: { A: [2, 2], B: [2, 2] } };
const PLAN_MAX = 8;
const TOKN = { mv: 'mozgás', la: 'helyszíni', jo: 'joker', seb: 'sebesült' }, TOKI = { mv: '🥾', la: '✋', jo: '🃏', seb: '🩸' };
const ptot = P => P ? P.mv + P.la + (P.jo || 0) : 0; // 🃏 joker: használatkor döntöd el, mozgás vagy helyszíni akció (Dave, 2026-12-31)
// Állandó plusz tokenek (a következő fordulótól): közösségi bizalom +3 (aki eléri; indián közösség 🥾, telepes ✋), minden 3. normál küldetés ✋, az első átfordulás ✋.
function permTok(p, k, why) { if (!G.plan) return; const e = p.ext || (p.ext = { mv: 0, la: 0, jo: 0 }); e[k] = (e[k] || 0) + 1; p.st.permTok = (p.st.permTok || 0) + 1; log(`${nm(p)} új állandó akciótokent kap: ${TOKI[k]} ${TOKN[k]} (${why}) – az akcióraktárba, a forduló végén beépíthető a toronyba`, 'good'); }
// Tábortűz a tervezős játékban (Dave, 2026-12-31): nem akciótoken – fordulónként 1×, az éppen soron lévő ✋ helyszíni tokened akcióját kétszer hajthatod végre.
// Akciótorony és akcióraktár (Dave, 2026-12-31): minden token a játékosé (raktár, korlátlan); a forduló végén, az eseménylap UTÁN mindenki legfeljebb 8 tokenből tornyot épít – ez a következő forduló készlete. A többi a raktárban vár.
function planOwn(p) { const c = PLAN_TOK[p.ch] || {}, t = c[p.side] || c.X || [2, 2], e = p.ext || { mv: 0, la: 0, jo: 0 }; return { mv: t[0] + e.mv + (p.horse ? 1 : 0), la: t[1] + e.la, jo: e.jo || 0 }; }
function towerAI(o) { const jo = Math.min(o.jo || 0, PLAN_MAX); let mv = Math.min(o.mv, Math.max(0, 4 - Math.floor(jo / 2))), la = Math.min(o.la, PLAN_MAX - jo - mv); mv = Math.min(o.mv, PLAN_MAX - jo - la); return { mv, la, jo }; }
function planPool(p) { const o = planOwn(p); if (ptot(o) <= PLAN_MAX) return o; const w = p.towerPick; if (w && w.mv <= o.mv && w.la <= o.la && (w.jo || 0) <= o.jo && ptot(w) <= PLAN_MAX) return { mv: w.mv, la: w.la, jo: w.jo || 0 }; return towerAI(o); }
function planLeft(p) { return ptot(p.pool) + (p.q || []).reduce((s, x) => s + x.filter(k => k !== 'seb').length, 0); }
function planHas(p) { return (p.pool ? ptot(p.pool) : 0) + (p.q || []).reduce((s, x) => s + x.length, 0) + (p.usedTok || 0) + (p.wt || 0); }
function planGain(p, k, why) { if (p.wt) { log(`${nm(p)} sebesült: nem kaphat új akciótokent (${why})`, 'bad'); return false; } if (planHas(p) >= PLAN_MAX) return false; p.pool[k]++; log(`${nm(p)} +1 ${TOKI[k]} ${TOKN[k]} token (${why})`, 'good'); return true; }
// Sebtoken (Dave, 2026-12-31): kidőléskor (3. seb) a következő kirakott lépés helyére kerül (azt a lépést kihagyod), a forduló végéig foglalja a helyet, és amíg nálad van, nem kaphatsz új akciótokent.
function woundTok(p) { p.wt = (p.wt || 0) + 1;
  if (p.q && p.q.length && p.q[0][0] !== 'seb') { const lost = p.q[0].slice(); p.q[0].splice(0, p.q[0].length, 'seb'); log(`${nm(p)} 🩸 sebtokent kap: a kirakott lépése (${lost.map(k => TOKN[k]).join(' + ')}) kimarad`, 'bad'); }
  else { const lost = []; for (let i = 0; i < 2 && ptot(p.pool) > 0; i++) { const k = p.pool.la ? 'la' : p.pool.mv ? 'mv' : 'jo'; p.pool[k]--; lost.push(TOKN[k]); } log(`${nm(p)} 🩸 sebtokent kap: egy lépése kimarad${lost.length ? ` (${lost.join(' + ')})` : ''}`, 'bad'); if (p.human && p.q) p.q.push(['seb']); } }
function woundTokEnd() { G.players.forEach(p => { if (!p.wt) return; log(`${nm(p)} felépül, eldobja a sebtokenjét`); p.wt = 0; }); } // Nscho-tschi a sima sebeket gyógyítja (+1 GYP), a sebtokent nem (Dave, 2026-12-31)
function planAI(p) { while ((p.q || (p.q = [])).length < 2 && ptot(p.pool) > 0) { const pr = [];
    for (let i = 0; i < 2 && ptot(p.pool) > 0; i++) { const away = p.goal && p.goal.node !== p.pos; let k = i === 0 ? (away && p.pool.mv ? 'mv' : p.pool.la ? 'la' : 'mv') : (pr[0] === 'mv' ? (p.pool.la ? 'la' : 'mv') : (p.pool.mv && away ? 'mv' : p.pool.la ? 'la' : 'mv')); p.pool[k]--; pr.push(k); }
    p.q.push(pr); } }
function stepRoundStart() { if (G.plan) woundTokEnd(); G.players.forEach(p => { p.usedTok = 0; if (G.plan) p.fire = true; if (G.plan) { p.pool = planPool(p); p.q = []; p.hist = []; p.cap = ptot(p.pool); p.grid = null; p.gi = 0; p.towerPick = null; p.mv = 0; p.la = 0; } else { p.mv = STEP_MV + (p.horse ? 1 : 0); p.la = STEP_LA - (p.lost || 0); } p.lost = 0; p.passed = false; p.started = 0; p.usedR = {}; }); G.firstPass = null; }
function stepPass(p) { if (p.passed) return; p.passed = true; if (G.firstPass == null) G.firstPass = p.id; log(`${nm(p)} passzol (pihen a forduló végéig)`); }
function turnStart(p) {
  if (p.skip) { p.skip = 0; return false; }
  if (p.captive) { if (p.ar + p.pr >= 4) payRansom(p, Math.min(2, p.ar)); else if (!tryEscape(p)) return false; }
  p.lost = 0; p.usedAb = 0; p.duelled = 0; p.placedThisTurn = 0; p.drewThisTurn = 0;
  if (tollReady(p) && COMM.includes(p.pos)) placeTollWar(p);
  if (p.ch === 'OS') { const q = G.players.find(q => q !== p && q.pos === p.pos); if (q) { log(`${nm(p)} Vasököl: ${nm(q)}`); if (q.ch === 'SH' && hasSpec(q, 'Kotel')) complete(q, 'Kotel'); else if (q.hand.length && p.hand.length < 5) { addHand(p, q.hand.splice(Math.floor(rnd() * q.hand.length), 1)[0]); } else wound(q, 'Vasököl'); } }
  return true; }
function aiStep(p) { if (!p.started) { p.started = 1; if (!turnStart(p)) { stepPass(p); return; } }
  if (G.plan) { // a gép tokenenként dönt (egyszerűsítés: a cél felé mozog, a célnál helyszíni akciót használ)
    for (let i = 0; i < 2 && ptot(p.pool) > 0; i++) { if (!p.goal) { p.goal = chooseTarget(p); p.goalAge = 0; }
      const here = !p.goal || p.goal.node === p.pos, want = here ? 'la' : 'mv'; const k = p.pool[want] ? want : p.pool[want === 'la' ? 'mv' : 'la'] && !p.pool.jo ? (want === 'la' ? 'mv' : 'la') : p.pool.jo ? 'jo' : (want === 'la' ? 'mv' : 'la'); p.pool[k]--;
      p.joker = k === 'jo'; p.mv = k === 'mv' || k === 'jo' ? 1 : 0; p.la = k === 'la' || k === 'jo' ? 1 : 0; p.usedTok++; p.curTok = k; takeTurn(p, true); p.curTok = null; p.joker = false; } p.mv = 0; p.la = 0; // tábortűz: +1 helyszíni token
    if (planLeft(p) <= 0) stepPass(p); return; }
  if (p.mv + p.la <= 0) { stepPass(p); return; }
  const n0 = p.mv + p.la; takeTurn(p, true); if (p.mv + p.la >= n0) stepPass(p); else if (p.mv + p.la <= 0) stepPass(p); }
function takeTurn(p, step) {
  const P = step && G.step; let acts;
  if (P) { acts = p.joker ? 1 : Math.min(2, p.mv + p.la); }
  else {
  if (p.skip) { p.skip = 0; return; }
  if (p.captive) { if (p.ar + p.pr >= 4) payRansom(p, Math.min(2, p.ar)); else if (!tryEscape(p)) return; }
  acts = 2 - (p.lost || 0); p.lost = 0; p.usedAb = 0; p.duelled = 0; p.placedThisTurn = 0; p.drewThisTurn = 0; }
  const LA = () => !P || p.la > 0, MV = () => !P || p.mv > 0; // passzolós módban két külön keret
  const spL = () => { acts--; p.st.acts = (p.st.acts || 0) + 1; if (P) p.la--; }, spM = n => { acts -= P ? 1 : n; p.st.acts = (p.st.acts || 0) + (P ? 1 : n); p.st.moves = (p.st.moves || 0) + (P ? 1 : n); if (P) p.mv--; };
  if (!P) {
  if (tollReady(p) && COMM.includes(p.pos)) placeTollWar(p);
  // Vasököl (ingyenes, fordulónként 1×)
  if (p.ch === 'OS') { const q = G.players.find(q => q !== p && q.pos === p.pos); if (q) { log(`${nm(p)} Vasököl: ${nm(q)}`); if (q.ch === 'SH' && hasSpec(q, 'Kotel')) complete(q, 'Kotel'); else if (q.hand.length && p.hand.length < 5) { addHand(p, q.hand.splice(Math.floor(rnd() * q.hand.length), 1)[0]); log(`${nm(p)} elvesz 1 lapot ${nm(q)} kezéből`); } else wound(q, 'Vasököl'); p.st.ability++; } }
  }
  let guard = 0;
  while (acts > 0 && guard++ < 6 && (!P || p.mv + p.la > 0)) {
    { const f = kalFree(p); if (f) kalTake(p, f); }
    { const x = kalHere(p); if (LA() && x && (p.wounds < 2 || x.s.tip === 'catch')) { kalTry(p, kalAiW(p, x.s)); spL(); continue; } }
    if (LA() && tryComplete(p)) { spL(); continue; }
    if (LA() && tryMission(p)) { spL(); continue; }
    if (LA() && sellEquip(p)) { spL(); continue; }
    if (LA() && peaceMove(p)) { spL(); continue; }
    if (LA() && aiRemovesWar(p) && G.war.some(w => w.node === p.pos)) { removeWar(p); spL(); continue; }
    if (LA() && banditAt(p.pos) && p.ch !== 'S' && (p.wl >= 2 || (p.wl >= 1 && railHead().includes(p.pos))) && p.wounds < 2) { chaseBandit(p); spL(); continue; }
    { const q = duelTargets(p).filter(q => q.ar + q.pr >= 1 && p.wl >= q.wl && p.wounds < 2 && (!CH[p.ch].peace || G.state === 'haboru')).sort((x, y) => (y.ar + y.pr) - (x.ar + x.pr))[0];
      if (LA() && q && !p.duelled) { p.duelled = 1; challenge(p, q); spL(); continue; } }
    if (LA() && canAttack(p) && !CH[p.ch].peace && p.wounds < 2 && (CH[p.ch].ind ? SETTLER.includes(p.pos) : INDIAN.includes(p.pos)) && 3.5 + p.wl + (p.cannon ? 1 : 0) >= attackTarget(p.pos)) { attackComm(p); spL(); continue; }
    if (LA() && ability(p)) { spL(); continue; }
    if (LA() && p.hand.length <= 3 && canDraw(p) && !p.drewThisTurn) { p.drewThisTurn = 1; doDraw(p); spL(); continue; }
    let t = null; const tl = targets(p);
    const stayGoal = p.goal && p.goal.node === p.pos && ['nugget', 'kanyon', 'vadasz', 'pecos', 'ranch'].includes(p.pos) && ['arany', 'prém', 'Hus', 'Henry', 'Liddy'].includes(p.goal.why); // a célba érve ott dolgozik, nem fordul vissza (ingázás javítása, 2026-12-25)
    if (p.goal && (p.goal.node !== p.pos || stayGoal) && p.goalAge < 4 && tl.some(x => x.node === p.goal.node && x.why === p.goal.why)) { t = p.goal; } else { t = chooseTarget(p); p.goal = t; p.goalAge = 0; }

    if (MV() && t && t.node !== p.pos && canRide(p)) { const b = railLine().filter(n => n !== p.pos).sort((x, y) => DIST[x][t.node] - DIST[y][t.node])[0]; if (b && DIST[b][t.node] + 1 < DIST[p.pos][t.node] && (b !== 'kiowa' || p.ch === 'T' || p.f.refuge || p.tollFree || p.pr >= 1)) { if (b === 'kiowa' && p.ch !== 'T' && !p.f.refuge && !p.tollFree) { p.pr--; const tg = inGame('T'); if (tg) tg.pr++; } arrive(p, b, true); log(seen(p) ? `${nm(p)} a Vasparipával → ${NAME[b]}` : `${nm(p)} rejtetten mozog`); spL(); continue; } }
    if (MV() && t && t.node !== p.pos) { const h0 = p.horse; if (P) p.horse = true; const used = moveToward(p, t.node, P ? 1 : acts); p.horse = h0; if (used > 0) { spM(used); continue; } if (used === -2 && LA() && canDraw(p)) { doDraw(p); spL(); continue; } }
    if (LA() && t && t.node === p.pos && ['nugget', 'kanyon', 'vadasz', 'pecos', 'ranch', 'tisztas'].includes(p.pos)) { locFunc(p, p.pos, true); spL(); continue; } // helyben maradás: funkció újra
    if (LA() && canDraw(p) && p.hand.length < 5) { doDraw(p); spL(); continue; }
    // vándorlás a legközelebbi lakott helyre
    const near = INHABITED.filter(n => n !== p.pos && (n !== 'kiowa' || p.ch === 'T' || p.f.refuge || p.tollFree || p.pr >= 1)).sort((a, b) => DIST[p.pos][a] - DIST[p.pos][b])[0]; if (P && !MV()) break; const h1 = p.horse; if (P) p.horse = true; const u = moveToward(p, near, P ? 1 : acts); p.horse = h1; if (u > 0) spM(u); else if (P) break; else acts--;
  }
  // Tábortűz (Dave, 2026-12-25): +1 akció, játékonként 1×, háború kitörésekor és békekötéskor mindenkié újra ég. A gép akkor használja, ha itt azonnal teljesíthet valamit.
  if (P) { if (p.fire && p.la <= 0 && (p.curTok === 'la' || p.curTok === 'jo') && (hereSpecs(p).some(s => s.id !== 'Kotel') || p.hand.some(c => c.k === 'm' && c.loc.includes(p.pos) && c.ok(p) && canPay(p, c.cost)))) { p.fire = false; p.la++; log(`${nm(p)} tábortüzet rak: +1 helyszíni akció`, 'good'); } }
  else if (p.fire && !p.captive && (hereSpecs(p).some(s => s.id !== 'Kotel') || p.hand.some(c => c.k === 'm' && c.loc.includes(p.pos) && c.ok(p) && canPay(p, c.cost)))) { p.fire = false; log(`${nm(p)} tábortüzet rak: +1 akció`, 'good'); if (!tryComplete(p)) tryMission(p); }
  p.goalAge = (p.goalAge || 0) + 1;
  // elakadt kéz: ha tele van, és semmi nem teljesíthető belátható időn belül, a legrosszabbat eldobja
  if (p.hand.length >= 5) { const i = worstCardIdx(p); if (cardValue(p, p.hand[i]) < 1) G.discard.push(p.hand.splice(i, 1)[0]); }
  if (G.players.some(q => q !== p && q.pos === p.pos)) p.st.sharedRounds++;
}

// ---------- történetpakli ----------
const STORY = [ // könyvhű eseménypakli (lore-kutatás 2026-12-27, Dave válogatása): kutatas/lore-esemenyek.md
  g => setLegend('Öreg Efraim', 'vadasz'),
  g => setLegend('Fekete párduc', 'kanyon'),
  g => setLegend('Sziklasas', 'pecos'),
  g => setLegend('Fehér bölény', 'tisztas'),
  g => setLegend('Vén bölénybika', 'vadasz'),
  g => { addWarCause('apacs'); trust('apacs', -1); trust('kiowa', 1); },
  g => { addWarCause('nugget'); trust('apacs', -1); },
  g => { addWarCause('ranch'); trust('helldorf', -1); },
  g => { addWarCause('helldorf'); trust('komancs', -1); },
  g => { addWarCause('echo'); trust('helldorf', -1); },
  g => { addWarCause('pecos'); G.hajtincsAt = 'pecos'; },
  g => { const L = railLine(); addBandit(L.length > 1 ? L[L.length - 1] : 'echo'); removeRail(); },
  g => { addBandit('pecos'); G.players.filter(p => p.pos === 'pecos').forEach(p => { if (p.ar > 0) p.ar--; else if (p.pr > 0) p.pr--; }); },
  g => addBandit('ranch'),
  g => { addBandit('helldorf'); trust('helldorf', -1); },
  g => { G.fogoly = 'kanyon'; trust('helldorf', -1); },
  g => { if (G.state === 'haboru') G.fortAttack = true; else trust('fort', -1); },
  g => { trust('helldorf', 1); if (G.state !== 'haboru') trust('apacs', 1); },
  g => { if (G.tanguaTerd) { trust('kiowa', G.state === 'haboru' ? 2 : 3); G.players.filter(p => p.pos === 'kiowa').forEach(p => gyp(p, 1, 'Pida')); log('Pida emlékszik az apja térdére, és mégis a békét választja: Kiowák +3 (háborúban +2), aki a Kiowa faluban áll, +1 GYP', 'good'); } else trust('kiowa', G.state === 'haboru' ? 1 : 2); }, // lánc: Tangua térde → Pida szava (Dave, 2026-12-28)
  g => { if (G.fogoly) { G.fogoly = null; trust('helldorf', 1); log('A foglyokat kicserélik, hazatérnek'); } trust('kiowa', 1); },
  g => { if (G.state === 'haboru') return; if (G.war.length) { const i = G.war.findIndex(w => w.age >= 1); const w = G.war.splice(i >= 0 ? i : 0, 1)[0]; log(`Örök béke: a háborús ok lekerül (${NAME[w.node]})`, 'good'); } trust('komancs', 1); },
  g => { if (G.state === 'haboru') return; trust('fort', 1); trust('apacs', 1); },
  g => { layRail(null); trust('helldorf', 1); trust('apacs', -1); },
  g => { G.players.filter(p => p.pos === 'vadasz').forEach(p => wound(p, 'préritűz')); G.bandits = G.bandits.filter(b => b.node !== 'vadasz'); if (G.legend && G.legend.node === 'vadasz') { const to = ADJ.vadasz[0].to; G.legend.node = to; log(`A préritűz elől a legendás állat ide menekül: ${NAME[to]}`); } },
  // láncok és kalandok (Dave, 2026-12-28)
  g => { addWarCause('nugget'); trust('apacs', -1); G.players.filter(p => p.pos === 'nugget').forEach(p => wound(p, 'les')); const s = inGame('S'); if (s) { gyp(s, 2, 'aranyút'); G.bosszu = true; log('Intschu-tschunát lelövik az aranyúton – Santer lövése volt. Santer +2 GYP. Bosszú: aki Santert párbajban legyőzi, +2 GYP (játékosonként egyszer)', 'bad'); } else { addBandit('nugget'); G.santerBanda = 'nugget'; log('Intschu-tschunát lelövik az aranyúton. A merénylők a Nugget-tsilnél rejtőznek: aki elkergeti őket, +2 GYP', 'bad'); } },
  g => { addWarCause('kiowa'); trust('kiowa', -1); G.tanguaTerd = true; },
  g => kalNew('ezusto'),
  g => kalNew('castle')];
const TOKNAME = { rabLap: 'Rablás (lap)', rabNy: 'Rablás (nyersanyag)', csapda: 'Csapda (seb)', meg: 'Megvesztegetés (lapdobás)', emb: 'Emberrablás (elhurcolják a Kiowa faluba)' };
// Játék végi bónusz a végső állapot szerint (Dave, 2026-12-21; a nem megadott karaktereké Claude javaslata)
const END_BONUS = { W: { beke: 3 }, N: { beke: 5 }, K: { beke: 4 }, M: { beke: 3, haboru: 3 }, OS: { beke: 3, tuz: 2 }, SH: { tuz: 3, haboru: 3 }, S: { tuz: 3, haboru: 6 }, T: { haboru: 5 } }; // Dave, 2026-12-28: a végső állapot érjen sokat
const STATE_NEV = { beke: 'béke', haboru: 'háború', tuz: 'tűzszünet' };
function endBonus() { G.players.forEach(p => { if (p.ch === 'S' && hasSpec(p, 'SzerzA')) { const n = railEndPts(); if (n) { const s = p.specs.find(s => s.id === 'SzerzA'); s.done = true; gyp(p, n, 'speciális'); p.st.specDone.push('SzerzA'); log(`${nm(p)} – Szerződés ellenére: a Vasparipa ${railLine().includes('apacs') ? 'az Apacs puebloig' : ZONE[railLine()[railLine().length - 1]] === 'I' ? 'indián földig' : 'a határvidékig'} jutott, +${n} GYP`, 'good'); } } });
  G.players.forEach(p => { const b = (EB()[p.ch] || {})[G.state]; if (b) { gyp(p, b, 'végső állapot'); log(`${nm(p)}: +${b} GYP, mert ${STATE_NEV[G.state]} van a játék végén`, 'good'); } }); }
// Eseménypakli összeállítása kategóriánként, játékosszám szerint (Dave, 2026-12-27: A megoldás) – az arányok nem változnak
const STORY_CAT = ['L', 'L', 'L', 'L', 'L', 'H', 'H', 'H', 'H', 'H', 'H', 'B', 'B', 'B', 'B', 'F', 'O', 'K', 'K', 'K', 'K', 'K', 'E', 'E', 'H', 'H', 'A', 'A'];
const STORY_MIX = { small: { L: 5, H: 6, B: 4, F: 1, O: 1, K: 5, E: 2, A: 2 }, big: { L: 4, H: 5, B: 3, F: 1, O: 1, K: 4, E: 2, A: 2 } }; // A = kaland (a kalandok kikapcsolásával 0) // 2–3 fő: 24 lap; 4–6 fő: 20 lap
function buildStory(n, kal) { const mix = STORY_MIX[n <= 3 ? 'small' : 'big'], out = [];
  Object.keys(mix).forEach(c => out.push(...shuffle(STORY_CAT.map((x, i) => x === c && (kal === true || i < 24) ? i : -1).filter(i => i >= 0)).slice(0, mix[c])));
  const D = shuffle(out), half = Math.ceil(D.length / 2), isH = i => STORY_CAT[i] === 'H'; // garantált konfliktus (Dave, 2026-12-30): az első felében legalább 2 háborús ok
  for (let k = 0; k < 2; k++) { if (D.slice(0, half).filter(isH).length >= 2) break; const j = D.findIndex((x, i) => i >= half && isH(x)); if (j < 0) break; const cand = D.map((x, i) => i).filter(i => i < half && !isH(D[i])); const i = cand[Math.floor(rnd() * cand.length)]; [D[i], D[j]] = [D[j], D[i]]; }
  return D; }
const STORY_NEV = ['Öreg Efraim', 'A Dogfish fekete párduca', 'A sasfészek sasa', 'Fehér bölény', 'A vén bölénybika', 'Apacs lovak tűzvízért', 'Fekete Sas, a hírvivő', 'Felégetett farm – hamis nyomok', 'A főnök fia', 'Ogellallák az Echo-Cannonnál', 'Csapda a félszigeten', 'Railtroublerek', 'A cölöptologatók', 'A kukluxosok', 'Trampok – a vörös Cornel', 'Elhurcolt telepesek', 'Támadás a fort ellen', 'Ave Maria Helldorfban', 'Pida szava', 'Fogolyért fogoly', 'Örök béke a tónál', 'Békekonferencia a fortban', 'Földmérők az apacs földön', 'Préritűz', 'Les az aranyúton', 'Tangua térde', 'Az Engel-ház lángjai', 'Lord Castlepool lepkéi'];
const STORY_NO = [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 18, 19, 22, 20, 25, 26, 29, 30, 31, 32, 33, 39, 41, 14, 15, 45, 52]; // naplószám a naplócsomag szerint (1–44 eseménylap, 45–56 kalandok)
// ---------- Kalandok és láncok (Dave, 2026-12-28): a kalandot az veszi magához, aki elsőként a kezdőmezőre ér, és lépésenként végigviszi ----------
const KAL = {
  ezusto: { nev: 'Az Ezüst-tó kincse', start: 'ranch', nap0: 45, napT: 46, forras: 'Az Ezüst-tó kincse (könyv és film)', steps: [
    { node: 'helldorf', nev: 'A vörös Cornel bandája', tip: 'fight', t: 6, nap: 47, g: 2, desc: 'Helldorfban harc a bandával: kocka + fegyver ≥ 6. Siker: +2 GYP, Helldorf +1. Kudarc: seb, később újra próbálhatod.', ok: p => trust('helldorf', 1, p) },
    { node: 'komancs', nev: 'A lemészárolt tábor', tip: 'gentle', t: 5, max: 7, napA: 48, nap: 49, napF: 50, g: 2, desc: 'A Komancs faluban a harcosok téged hisznek a gyilkosnak. Védd meg magad úgy, hogy senkit ne ölj meg: kocka (fegyverrel vagy anélkül) 5–7. Siker: +2 GYP, a háborús ok lekerül, Komancsok +1. Kevesebb: seb, újra próbálhatod. Több: túl erősen vágtál vissza – −1 GYP, Komancsok −1, a kaland elveszett.',
      act: p => addWarCause('komancs'), ok: p => { const i = G.war.findIndex(w => w.node === 'komancs'); if (i >= 0) G.war.splice(i, 1); trust('komancs', 1, p); }, fail: p => { gyp(p, -1, 'kaland'); trust('komancs', -1, p); } },
    { node: 'kanyon', nev: 'Az Ezüst-tó', tip: 'none', nap: 51, g: 3, desc: 'Érj a Kanyonba (az Ezüst-tóhoz): +3 GYP, +2 arany.', ok: p => { p.ar += 2; } }] },
  castle: { nev: 'Lord Castlepool lepkéi', start: 'echo', nap0: 52, napT: 53, forras: 'filmek: Az Ezüst-tó kincse, Winnetou 2.', steps: [
    { node: 'tisztas', nev: 'Kíséret a tisztásig', tip: 'none', nap: 54, g: 1, desc: 'Kísérd el a lordot a Tanácskozás tisztására: +1 GYP.' },
    { node: 'tisztas', nev: 'A ritka lepke', tip: 'catch', t: 4, nap: 55, g: 0, desc: 'Kapd el a lepkét: kocka ≥ 4 (a fegyver nem számít). Ha nem sikerül, újra próbálhatod.' },
    { node: 'tisztas', nev: 'A medve', tip: 'fight', t: 6, nap: 56, g: 3, desc: 'Medve támad rátok: kocka + fegyver ≥ 6. Siker: +3 GYP, a lord 3 aranyat ad. Kudarc: seb, újra próbálhatod.', ok: p => { p.ar += 3; } }] } };
function kalNew(id) { if (!G.kal) G.kal = []; if (G.kal.some(k => k.id === id)) return; G.kal.push({ id, node: KAL[id].start, holder: null, step: 0, done: false }); log(`Kaland: ${KAL[id].nev} – ${NAME[KAL[id].start]}. Aki elsőként odaér, magához veszi (napló ${KAL[id].nap0}).`, 'ev'); }
function kalOf(p) { return (G.kal || []).find(k => k.holder === p.id && !k.done); }
function kalStep(k) { return KAL[k.id].steps[k.step]; }
function kalFree(p) { return kalOf(p) ? null : (G.kal || []).find(k => k.holder === null && !k.done && k.node === p.pos); }
function kalTake(p, k) { k.holder = p.id; k.step = 0; log(`${nm(p)} magához veszi a kalandot: ${KAL[k.id].nev} (napló ${KAL[k.id].napT})`, 'good'); kalActivate(p, k); }
function kalActivate(p, k) { const s = kalStep(k); if (!s) { k.done = true; log(`${nm(p)} végigvitte a kalandot: ${KAL[k.id].nev}`, 'good'); return; }
  k.node = s.node; if (s.napA) log(`${KAL[k.id].nev}: ${s.nev} (napló ${s.napA})`, 'ev'); if (s.act) s.act(p); if (s.tip === 'none' && p.pos === s.node) kalSucceed(p, k); }
function kalSucceed(p, k) { const s = kalStep(k); if (s.g) gyp(p, s.g, 'kaland'); if (s.ok) s.ok(p); p.st.kal = (p.st.kal || 0) + 1;
  log(`${nm(p)} – ${KAL[k.id].nev}: ${s.nev} sikerült${s.g ? ` (+${s.g} GYP)` : ''} – napló ${s.nap}`, 'good'); k.step++; kalActivate(p, k); }
function kalArrive(p, node) { const f = kalFree(p); if (f) { kalTake(p, f); return; } const k = kalOf(p); if (k) { const s = kalStep(k); if (s && s.tip === 'none' && s.node === node) kalSucceed(p, k); } }
function kalHere(p) { const k = kalOf(p); if (!k) return null; const s = kalStep(k); return s && s.tip !== 'none' && s.node === p.pos ? { k, s } : null; }
function kalTry(p, useW) { const x = kalHere(p); if (!x) return null; const { k, s } = x;
  if (s.tip === 'catch') { const d = d6(); log(`${s.nev}: kocka ${d} (${s.t}+ kell)`); if (d >= s.t) { kalSucceed(p, k); return 'ok'; } log(`${s.nev}: most nem sikerült, újra próbálhatod`); return 'low'; }
  const D = pdie(p), b = s.tip === 'gentle' && !useW ? 0 : p.wl, tot = D.d + b;
  if (s.tip === 'fight') { log(`${s.nev}: kocka ${D.d}${D.t} + fegyver ${b} = ${tot} (≥ ${s.t} kell)`); if (tot >= s.t) { kalSucceed(p, k); return 'ok'; } wound(p, s.nev); return 'low'; }
  log(`${s.nev}: kocka ${D.d}${D.t}${b ? ' + fegyver ' + b : ' (fegyver nélkül)'} = ${tot} (${s.t}–${s.max} kell)`);
  if (tot < s.t) { wound(p, s.nev); return 'low'; } if (tot <= s.max) { kalSucceed(p, k); return 'ok'; }
  k.done = true; k.lost = true; if (s.fail) s.fail(p); log(`${nm(p)} – ${KAL[k.id].nev}: túl erősen vágott vissza (napló ${s.napF}). −1 GYP, a kaland elveszett.`, 'bad'); return 'over'; }
function kalAiW(p, s) { if (s.tip !== 'gentle') return true; const sc = b => { let ok = 0, ov = 0; for (let d = 1; d <= 6; d++) { const t = d + b; if (t >= s.t && t <= s.max) ok++; else if (t > s.max) ov++; } return ok - 1.5 * ov; }; return sc(p.wl) > sc(0); }
function setLegend(n, node) { G.legend = { n, node }; } // marad, amíg el nem ejtik vagy új legendás esemény át nem rakja

// ---------- játék ----------
function newPlayer(ch, id) {
  const c = CH[ch];
  const p = { id, ch, pos: c.start, ar: c.ind ? 0 : 2, pr: c.ind ? 2 : 1, el: 0, hand: [], gyp: 0, wounds: 0, wl: 1, ml: 1, horse: false, armor: 0, cannon: false, pipe: false,
    side: (ch === 'OS' || ch === 'SH') ? 'X' : 'A', specs: [], drewSide: {}, tracks: [], f: { zones: new Set([ZONE[c.start]]) }, gifted: {}, fire: true, lost: 0, skip: 0,
    herbs: 0, med: 0, healCount: 0, teach: 0, tolls: 0, trophies: 0, legend: 0, mapHalf: 0, tokPool: ch === 'S' ? ['rabLap', 'rabLap', 'rabNy', 'rabNy', 'csapda', 'csapda', 'meg', 'meg', 'emb', 'emb'].slice(0, 8) : [],
    st: { src: {}, specDone: [], missions: 0, equip: 0, ability: 0, wounds: 0, knocked: 0, goodTrack: 0, healed: 0, rail: 0, sold: 0, tokRemoved: 0, tokHits: 0, hitByToken: 0, robGold: 0,
      warRemoved: 0, warCauseGyp: 0, trophies: 0, legendW: 0, mentor: 0, sharedRounds: 0, switches: 0, peaceMade: 0, bbGyp: 0, rowTake: 0, blind: 0, medSold: 0 } };
  if (ch === 'S') p.tokPool = ['rabLap', 'rabLap', 'rabNy', 'rabNy', 'csapda', 'csapda', 'meg', 'emb'];
  return p;
}
function playGame(chars, seed, verbose) {
  SEED = seed;
  G = { herbMap: { tisztas: 2, pecos: 2, vadasz: 2, kanyon: 1, nugget: 1 }, herbSupply: 0, players: [], trust: { apacs: 1, kiowa: -2, komancs: 0, helldorf: 0, fort: 1 }, mil: { apacs: 4, kiowa: 5, komancs: 4, helldorf: 2, fort: 6 }, state: 'tuz', war: [], rail: 0, tokens: [], patrols: [],
    taught: {}, deck: baseDeck(), discard: [], row: [], story: buildStory(chars.length), round: 0, legend: null, bandits: [], fogoly: null, log: [], verbose, cannonSold: false,
    talk: [], negotiatedNow: false, huntedVadasz: false, fortAttack: false, hajtincsAt: null, storyLog: [], kal: [], simple: true, step: typeof STEP_MODE !== 'undefined' && !!STEP_MODE, plan: typeof PLAN_MODE !== 'undefined' && !!PLAN_MODE };
  chars.forEach((c, i) => G.players.push(newPlayer(c, i)));
  if (!inGame('N')) G.herbMap = {}; // gyógynövény csak Nscho-tschivel kerül a térképre (Dave, 2026-12-27)
  for (let i = 0; i < 6; i++) G.row.push(drawCard());
  G.players.forEach(p => { for (let i = 0; i < 3; i++) addHand(p, drawCard()); const pool = shuffle(SPECS[p.ch].filter(s => (s.side === p.side || s.side === 'X') && !['TUsz', 'WTar'].includes(s.id))).slice(0, 3); keepTwo(p, pool);
    if (p.side !== 'X') { const pb = shuffle(SPECS[p.ch].filter(s => s.side === 'B' && !['TUsz', 'WTar'].includes(s.id))).slice(0, 3); keepTwo(p, pb); p.drewSide.B = true; } /* Dave, 2026-12-21: mindkét oldal küldetéseit a játék elején választod */ { const uid = { T: 'TUsz', W: 'WTar' }[p.ch]; if (uid) { const u = SPECS[p.ch].find(s => s.id === uid); p.specs.push({ id: u.id, side: u.side, g: u.g, def: u, done: false }); } } p.drewSide[p.side] = true; });
  while (G.round < MAX_ROUNDS()) {
    G.round++; G.players.forEach(p => { p.gifted = {}; });
    if (G.step) { stepRoundStart(); const n = G.players.length, s0 = G.start || 0; let g = 0; while (G.players.some(p => !p.passed) && g++ < 60) for (let k = 0; k < n; k++) { const p = G.players[(s0 + k) % n]; if (!p.passed) { G.cur = p; aiStep(p); } } G.start = G.firstPass == null ? 0 : G.firstPass; }
    else G.players.forEach(p => { G.cur = p; takeTurn(p); });
    // forduló vége
    if (warTrigger()) startWar(); // 2 piros háborús ok egyszerre, vagy feszültség ≤ −5 (Dave, 2026-12-28)
    G.war.forEach(w => w.age++); // sárga → piros (Dave, 2026-12-30: békében is – törékeny béke)
    const sid = G.story.shift(); if (sid !== undefined) { STORY[sid](G); G.storyLog.push(STORY_NEV[sid]); log('esemény: ' + STORY_NEV[sid]); }
    G.discard.push(G.row.shift()); G.row.push(drawCard());
    // a gyógynövény nem nő vissza: csak ott van, amíg Nscho-tschi fel nem veszi (Dave, 2026-12-27)
    railRoundEnd(); if (G.voteNeeded) railVote(null);
    if (railDone()) break; // a Vasparipa elkészült: vége (Dave, 2026-12-28)
  }
  G.players.forEach(p => { if (p.legend) gyp(p, 2 * p.legend, 'legendás fegyver'); }); endBonus();
  const ranked = [...G.players].sort((a, b) => b.gyp - a.gyp);
  return { G, ranked };
}

