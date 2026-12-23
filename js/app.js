// Orvok Cortex sur iPhone : le cerveau, Vega et l'équipe, en direct depuis n'importe où.
import { Canal, b64 } from '../canal.js';
import { ic } from './icones.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], vueEl = $('#vue');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const quand = (t) => { if (!t) return ''; const s = (Date.now() - t) / 1000, a = Math.abs(s), x = a < 60 ? 'un instant' : a < 3600 ? `${Math.round(a / 60)} min` : a < 86400 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 86400)} j`; return s < 0 ? 'dans ' + x : a < 60 ? 'à l’instant' : 'il y a ' + x; };
const nb = (n) => Number(n || 0).toLocaleString('fr-FR'), nouvelId = () => b64(crypto.getRandomValues(new Uint8Array(12)));
const pluriel = (n, un, des) => `${nb(n)} ${n > 1 ? des : un}`;
// Markdown minimal, tout est échappé avant mise en forme.
function md(t) {
  const blocs = []; t = String(t || '').replace(/\r/g, '').replace(/```[\w-]*\n([\s\S]*?)(```|$)/g, (_, c) => { blocs.push(`<pre><code>${esc(c)}</code></pre>`); return `\u0001${blocs.length - 1}\u0001`; });
  const l = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, a, b) => `<button class="wiki" data-a="parTitre" data-t="${a}">${b || a}</button>`).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  return t.split(/\n{2,}/).map((p) => {
    const m = p.trim().match(/^\u0001(\d+)\u0001$/); if (m) return blocs[m[1]];
    const out = []; let liste = null, para = [], tab = [];
    const vider = () => { if (para.length) out.push(`<p>${para.map(l).join('<br>')}</p>`); para = []; if (liste) out.push(`<${liste.k}>${liste.x.map((i) => `<li>${l(i)}</li>`).join('')}</${liste.k}>`); liste = null; if (tab.length) out.push(`<table>${tab.map((r, i) => `<tr>${r.map((c) => `<${i ? 'td' : 'th'}>${l(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`); tab = []; };
    for (const x of p.split('\n')) { let r;
      if ((r = x.match(/^(#{1,6})\s+(.*)/))) { vider(); const k = r[1].length > 2 ? 'h3' : 'h2'; out.push(`<${k}>${l(r[2])}</${k}>`); }
      else if ((r = x.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/))) { const k = r[1] ? 'ol' : 'ul'; if (liste?.k !== k) { vider(); liste = { k, x: [] }; } liste.x.push(r[2].replace(/^\[ \]\s/, '☐ ').replace(/^\[x\]\s/i, '☑ ')); }
      else if (/^\s*\|.*\|\s*$/.test(x)) { if (!tab.length) vider(); if (!/^[\s|:-]+$/.test(x)) tab.push(x.trim().slice(1, -1).split('|').map((c) => c.trim())); }
      else if (/^\s*(---+|\*\*\*+)\s*$/.test(x)) vider(); else if (x.trim()) { if (liste || tab.length) vider(); para.push(x.replace(/^>\s?/, '')); } }
    vider(); return out.join('');
  }).join('').replace(/\u0001(\d+)\u0001/g, (_, i) => blocs[i]);
}

// ---------- mémoire du téléphone
const CLE = 'BOatoson9xXYz7BcgGQFzaaRCKUzH27NJr0cfez_i7s9nWfkgrgQu1begN5cDOD1BVAr8R1YVpjfbc5xTZ5SX20';
const ouvre = (nom, store, o) => new Promise((ok, ko) => { const r = indexedDB.open(nom, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, o); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const lire = async (nom, store, cle, o) => { const d = await ouvre(nom, store, o); return new Promise((ok) => { const s = d.transaction(store).objectStore(store), r = cle === undefined ? s.getAll() : s.get(cle); r.onsuccess = () => { d.close(); ok(r.result); }; r.onerror = () => { d.close(); ok(null); }; }); };
const garder = async (nom, store, v, cle, o) => { const d = await ouvre(nom, store, o); return new Promise((ok) => { const t = d.transaction(store, 'readwrite'), s = t.objectStore(store); v === undefined ? s.delete(cle) : cle === undefined ? s.put(v) : s.put(v, cle); t.oncomplete = t.onerror = () => { d.close(); ok(); }; }); };
const alertesRecues = async () => (await lire('orvok', 'alertes', undefined, { keyPath: 'id' }) || []).sort((a, b) => b.quand - a.quand);
const lienDuMac = async () => { // la première alerte de liaison a pu être reçue par l'ancienne version, qui la rangeait telle quelle
  const a = (await alertesRecues()).find((x) => x.lien);
  if (a) { const l = a.lien, cle = await crypto.subtle.importKey('raw', Uint8Array.from(atob(l.cle.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)), 'AES-GCM', false, ['encrypt', 'decrypt']); await garder('orvok-lien', 'lien', { cle, sujet: l.sujet, quand: a.quand }, 'mac'); const { lien, ...reste } = a; await garder('orvok', 'alertes', reste, undefined, { keyPath: 'id' }); }
  return lire('orvok-lien', 'lien', 'mac');
};

// ---------- dialogue avec le Mac
const D = {}; let lien = null, canal = null, vue = 'attente', etatLigne = 'cherche', dernierSigne = 0; const attentes = new Map();
const COURRIER = new Set(['parler', 'missionCreer', 'tacheCreer', 'tacheFinir', 'pensee', 'noteCreer', 'agentLancer', 'workflowLancer']);
class Injoignable extends Error {}
function ligne(e) { if (e === etatLigne && $('#etat').textContent) return; etatLigne = e; const x = $('#etat'); x.className = e; x.textContent = { la: 'Mac en direct', cherche: 'Connexion', loin: 'Mac injoignable' }[e]; if (vue === 'accueil') dessiner(); }
function signe() { dernierSigne = Date.now(); ligne('la'); }
function demander(n, o = {}, { delai = 14000, i = nouvelId() } = {}) {
  return new Promise((ok, ko) => {
    const envoi = () => canal?.envoyer({ i, n, o }).catch(ko), t = [setTimeout(envoi, 3500), setTimeout(envoi, 8000), setTimeout(() => { attentes.delete(i); if (Date.now() - dernierSigne > 12000) ligne('loin'); ko(new Injoignable('Ton Mac ne répond pas. Il est peut-être éteint ou en veille.')); }, delai)];
    attentes.set(i, (m) => { attentes.delete(i); t.forEach(clearTimeout); m.erreur ? ko(new Error(m.erreur)) : ok(m.r); }); envoi();
  });
}
async function ordonner(n, o, fait) { // un ordre de Val : en direct, sinon déposé pour le réveil du Mac
  const i = nouvelId();
  try { if (etatLigne === 'loin') throw new Injoignable(); const r = await demander(n, o, { i }); if (fait) annoncer(fait); return r; }
  catch (e) {
    if (!(e instanceof Injoignable) || !COURRIER.has(n)) throw e;
    if (!canal?.pret) throw new Error('Pas de réseau. Rien n’est parti.'); if (!(await canal.deposer({ i, n, o }))) throw new Error('Ton Mac ne répond pas et rien n’a pu être gardé pour lui. Réessaie quand il sera allumé.');
    annoncer('Gardé pour ton Mac', 'Il s’en occupera s’il se réveille dans les 12 heures.'); return { attente: true };
  }
}
function recu(m) { signe(); if (m.i) return attentes.get(m.i)?.(m); for (const e of m.ev || []) try { evenement(e); } catch (x) { console.error(x); } }
const charge = { etat: 'etat', agents: 'agents', workflows: 'workflows', missions: 'missions', alertes: 'alertes', cockpit: 'cockpit', conversations: 'conversations' };
const minuteurs = {};
async function maj(k) { const r = await demander(charge[k]); D[k] = r; garder('orvok-cache', 'x', r, k); pastille(); if ({ accueil: ['etat', 'cockpit', 'missions'], equipe: ['agents', 'workflows', 'missions'], alertes: ['alertes', 'etat'] }[vue]?.includes(k)) dessiner(); if (k === 'agents') cerveau?.agents(r.liste); if (k === 'etat') cerveau?.agent(r.actifs.length > 0); return r; }
const bientot = (...l) => l.forEach((k) => { clearTimeout(minuteurs[k]); minuteurs[k] = setTimeout(() => (k === 'graphe' ? majGraphe() : maj(k)).catch(() => {}), k === 'graphe' ? 1500 : 250); });
async function majGraphe() { const g = await demander('graphe', { empreinte: D.graphe?.empreinte }, { delai: 30000 }); if (g.memes) return; D.graphe = g; garder('orvok-cache', 'x', g, 'graphe'); cerveau?.charger(g); if (vue === 'cerveau') dessiner(); }
async function synchro() { try { await maj('etat'); await Promise.allSettled(['agents', 'missions', 'workflows', 'alertes', 'cockpit', 'conversations'].map(maj)); await majGraphe(); if (conv) await ouvrirConv(conv, true); } catch { /* l'état de la ligne le dit déjà */ } }
function evenement(e) {
  const t = e.type;
  if (t === 'mot' && e.conv === conv) { flux += e.d; peindreFlux(); }
  else if (t === 'outil' && e.conv === conv) { gestes.push(e.resume || e.nom || ''); peindreFlux(); }
  else if (t === 'reponse') { if (e.conv === conv) { messages.push(e.message); repond = false; flux = ''; gestes = []; if (vue === 'vega') dessiner(true); } bientot('conversations', 'etat'); }
  else if (t === 'pensee') { cerveau?.pensee(e.ids || []); }
  else if (t === 'validation') bientot('etat');
  else if (t === 'etape') { const m = D.etat?.enCours?.find((x) => x.id === e.mission); if (m) { m.etapes = [...m.etapes, { x: e.x }].slice(-3); if (vue === 'accueil') dessiner(); } else bientot('etat'); }
  else if (t === 'agent' || t === 'agents') bientot('etat', 'agents'); else if (t === 'missions') bientot('missions', 'etat'); else if (t === 'taches') bientot('cockpit');
  else if (t === 'execution' || t === 'workflows') bientot('workflows', 'etat'); else if (t === 'alerte') { bientot('alertes', 'etat'); annoncer(e.alerte.titre, e.alerte.corps, () => aller(cible(e.alerte.vue))); }
  else if (t === 'lues') bientot('alertes', 'etat'); else if (t === 'etat') bientot('etat'); else if (t === 'graphe') bientot('graphe');
}
async function brancher() { canal?.fermer(); canal = new Canal({ cle: lien.cle, sujet: lien.sujet, moi: 'tel', recu, etat: (p) => { if (p) { synchro(); } else ligne('cherche'); } }); }
setInterval(() => { if (!document.hidden && canal?.pret) demander('ici', {}, { delai: 9000 }).then(() => { if (repond && conv) return ouvrirConv(conv, true); if (++tours % 4 === 0) return maj('etat'); }).catch(() => {}); }, 15000); // un relais peut perdre un message : on se recale
let cacheA = 0, tours = 0;
document.addEventListener('visibilitychange', () => { if (!canal) { if (!document.hidden) demarrer(); return; } if (document.hidden) { cacheA = Date.now(); canal.envoyer({ i: nouvelId(), n: 'pars' }).catch(() => {}); if (cerveau) cerveau.pause = true; } else { navigator.clearAppBadge?.(); reglerCerveau(); if (Date.now() - cacheA > 4000 || !canal.pret) { ligne('cherche'); canal.reveiller(); } else synchro(); } });
addEventListener('online', () => canal?.reveiller()); addEventListener('offline', () => ligne('loin'));

// ---------- cerveau 3D
let cerveau = null, couleur = () => '#8e8e96', choisi = null, filtre = null, trouves = null, rechN = 0;
async function monterCerveau() {
  if (cerveau) return; const m = await import('./cerveau.js'); couleur = m.couleurDe || couleur;
  cerveau = new m.Cerveau($('#toile'), $('#noms'), { survol: () => {}, clic: (n) => { if (vue !== 'cerveau') return; if (document.activeElement?.blur) document.activeElement.blur(); if (!n) { choisi = null; cerveau.choisir(null); cerveau.cadrer(); return; } if (n.type === 'domaine') return filtrer(n.domaine); ouvrirNote(n.id); } });
  cerveau.naissance = true; if (D.graphe) cerveau.charger(D.graphe); if (D.agents) cerveau.agents(D.agents.liste); cerveau.cadrer(); reglerCerveau(); if (vue !== 'attente') dessiner();
}
function reglerCerveau() { if (!cerveau) return; const c = vue === 'cerveau', a = vue === 'accueil'; cerveau.pause = !c && !a; cerveau.grisCible = c || a ? 0 : 1; cerveau.decaler(0, a ? -.17 : 0); if (!c) { cerveau.choisir(null); cerveau.cadrer(); } }
function filtrer(d) { filtre = filtre === d ? null : d; if (cerveau) { cerveau.filtre = filtre; cerveau.choisir(null); filtre ? cerveau.region(filtre) : cerveau.cadrer(); cerveau.voiler(); } dessiner(); }
async function chercher(q) { const n = ++rechN; if (q.trim().length < 2) { trouves = null; return peindreTrouves(); } let r; try { if (etatLigne === 'loin') throw 0; r = await demander('chercher', { texte: q, limite: 20 }); } catch { const m = q.toLowerCase(); r = (D.graphe?.noeuds || []).filter((x) => x.titre.toLowerCase().includes(m)).slice(0, 20); } if (n !== rechN) return; trouves = r.filter((x) => x.type !== 'domaine'); cerveau?.pensee(trouves.map((x) => x.id)); peindreTrouves(); }
function peindreTrouves() { const e = $('#trouves'); if (!e) return; e.hidden = !trouves; e.innerHTML = !trouves ? '' : trouves.length ? trouves.map((n) => `<button class="l" data-a="note" data-id="${esc(n.id)}"><span class="pt" style="--c:${couleur(n.domaine)}"></span><div><b class="el">${esc(n.titre)}</b>${n.extrait ? `<small class="el">${esc(String(n.extrait).replace(/\s+/g, ' ').slice(0, 90))}</small>` : ''}</div></button>`).join('') : '<p class="rien">Aucune note ne contient ces mots.</p>'; }
async function ouvrirNote(id) {
  choisi = id; if (vue === 'cerveau') cerveau?.choisir(id); const n = D.graphe?.noeuds.find((x) => x.id === id); feuille(`<h1>${esc(n?.titre || 'Note')}</h1><p class="rien">Lecture sur ton Mac…</p>`);
  try { const x = await demander('noteLire', { id }); if (choisi !== id) return; const lies = [...x.liens, ...x.proches].slice(0, 14);
    feuille(`<h1>${esc(x.titre)}</h1><p class="mono" style="margin-top:8px">${esc(x.domaine)} · ${pluriel(x.mots, 'mot', 'mots')} · ${quand(x.maj)}</p><div class="duo"><button class="b fort" data-a="surNote" data-id="${esc(id)}" data-t="${esc(x.titre)}">Demander à ${esc(nomAgent())}</button><button class="b" data-a="fermer">Fermer</button></div>${lies.length ? `<div class="puces">${lies.map((l) => `<button data-a="note" data-id="${esc(l.id)}"><span class="pt" style="--c:${couleur(l.domaine)}"></span>${esc(l.titre.slice(0, 32))}</button>`).join('')}</div>` : ''}<div class="texte">${md(x.texte.slice(0, 60000)) || '<p class="rien">Cette note est vide.</p>'}</div>`, true);
  } catch (e) { if (choisi === id) feuille(`<h1>${esc(n?.titre || 'Note')}</h1><p class="rien">${esc(e.message)}</p><button class="b large" data-a="fermer">Fermer</button>`, true); }
}

// ---------- Vega
let conv = null, messages = [], flux = '', gestes = [], repond = false, surNote = null, rafFlux = 0;
const nomAgent = () => D.etat?.agent || 'Vega';
async function ouvrirConv(c, silencieux) { conv = c; const r = await demander('messages', { conv: c }); if (conv !== c) return; messages = r.messages; if (repond && !r.actif) { flux = ''; gestes = []; } repond = r.actif; if (vue === 'vega') dessiner(!silencieux); }
function peindreFlux() { if (vue !== 'vega' || rafFlux) return; rafFlux = requestAnimationFrame(() => { rafFlux = 0; const e = $('#flux'); if (!e) return; const colle = vueEl.scrollHeight - vueEl.scrollTop - vueEl.clientHeight < 160; e.innerHTML = corpsFlux(); if (colle) vueEl.scrollTop = 1e9; }); }
const corpsFlux = () => `${gestes.length ? `<div class="outils">${gestes.slice(-4).map((g) => esc(String(g).slice(0, 90))).join('<br>')}</div>` : ''}<div class="texte">${flux ? md(flux) : '<p class="gris">Réfléchit…</p>'}</div>`;
async function parler(texte) {
  const n = surNote; surNote = null; messages.push({ role: 'moi', texte }); repond = true; flux = ''; gestes = []; dessiner(true);
  try { const r = await ordonner('parler', { conv, texte, noeud: n?.id }); if (r.attente) { repond = false; messages.push({ role: 'vega', texte: 'Ton Mac dort. Je te réponds par une alerte dès qu’il se réveille.' }); } else conv = r.conv; dessiner(true); }
  catch (e) { repond = false; messages.pop(); annoncer('Pas envoyé', e.message); dessiner(); $('#dit').value = texte; }
}

// ---------- pages
const ONGLETS = [['accueil', 'home', 'Accueil'], ['cerveau', 'cerveau', 'Cerveau'], ['vega', 'bulle', 'Vega'], ['equipe', 'equipe', 'Équipe'], ['alertes', 'pouls', 'Alertes']];
const cible = (v) => ({ vega: 'vega', missions: 'equipe:missions', equipe: 'equipe:agents', workflows: 'equipe:workflows', alertes: 'alertes', validations: 'accueil', cerveau: 'cerveau' }[v] || 'accueil');
let volet = 'agents'; const brouillons = {};
const ETATS = { cours: ['En cours', '#f2d250'], file: ['En attente', '#f2d250'], nuit: ['Cette nuit', '#7cc7ff'], fini: ['Terminée', '#5fd08a'], faite: ['Terminée', '#5fd08a'], ok: ['Terminée', '#5fd08a'], echec: ['Échec', '#ff7a7a'], arretee: ['Arrêtée', '#9a9aa3'] };
const etatDe = (e) => ETATS[e] || [e, '#9a9aa3'];
const bloc = (t, c, plus = '') => `<section class="bloc"><header><h2>${t}</h2>${plus}</header>${c}</section>`;
const demandeH = (v) => { const q = /demander|question/i.test(v.outil); return `<article class="demande" data-v="${esc(v.id)}"><p>${esc(v.resume)}</p>${v.detail && v.detail !== v.resume ? `<pre>${esc(v.detail)}</pre>` : ''}${q ? `<textarea rows="2" data-b="${esc(v.id)}" placeholder="Ta réponse">${esc(brouillons[v.id] || '')}</textarea>` : ''}<div class="duo"><button class="b" data-a="valider" data-id="${esc(v.id)}" data-e="non">${q ? 'Ignorer' : 'Refuser'}</button><button class="b fort" data-a="valider" data-id="${esc(v.id)}" data-e="ok">${q ? 'Répondre' : 'Valider'}</button></div></article>`; };
const PAGES = {
  accueil() {
    const e = D.etat, h = new Date().getHours(); if (!e) return `<h1>Orvok Cortex</h1><p>${etatLigne === 'loin' ? 'Ton Mac ne répond pas. Allume-le et connecte-le à Internet : tout s’affichera ici.' : 'Connexion à ton Mac…'}</p>`;
    const t = (D.cockpit?.toutes || []).slice(0, 6), faites = (D.missions || []).filter((m) => m.rapport).slice(0, 3);
    return `<h1 style="padding-top:26vh">${h < 5 || h > 17 ? 'Bonsoir' : 'Bonjour'} ${esc(e.prenom)}</h1><p>${etatLigne === 'loin' ? 'Ton Mac ne répond pas. Tu vois le dernier état connu, et ce que tu demandes l’attendra.' : e.validations.length ? (e.validations.length > 1 ? `${e.validations.length} demandes attendent ton accord.` : 'Une demande attend ton accord.') : e.enCours.length ? `Ton équipe travaille sur ${pluriel(e.enCours.length, 'mission', 'missions')}.` : `Rien n’attend ta réponse. ${pluriel(e.total, 'souvenir', 'souvenirs')} dans ton cerveau.`}</p>`
      + (e.validations.length ? bloc('À toi de décider', e.validations.map(demandeH).join('')) : '')
      + (e.enCours.length || e.actifs.length ? bloc('En ce moment', (e.enCours.map((m) => `<article class="travail"><header><span class="pt vit" style="--c:#f2d250"></span><b>${esc(m.titre)}</b>${m.debut ? `<button class="b" data-a="arreter" data-id="${esc(m.id)}">Arrêter</button>` : ''}</header>${m.etapes.length ? `<ul>${m.etapes.map((x) => `<li>${esc(x.x)}</li>`).join('')}</ul>` : ''}</article>`).join('') || `<p class="rien">${esc(e.agent)} travaille.</p>`) + (e.actifs.length ? `<button class="lien" data-a="toutArreter">Tout arrêter</button>` : '')) : '')
      + bloc('Lancer', `<div class="gestes"><button data-a="mission">${ic('eclair', 19)}Mission</button><button data-a="pensee">${ic('crayon', 19)}Pensée</button><button data-a="tache">${ic('coche', 19)}Tâche</button><button data-a="brief">${ic('soleil', 19)}Point du jour</button></div>`)
      + (t.length ? bloc('Tâches', t.map((x) => `<div class="l"><button class="r" data-a="tacheFinir" data-id="${esc(x.id)}" aria-label="Terminer : ${esc(x.titre)}">${ic('cible', 20)}</button><div><b>${esc(x.titre)}</b>${x.echeance ? `<small>${esc(new Date(x.echeance + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</small>` : ''}</div></div>`).join('')) : '')
      + (faites.length ? bloc('Derniers rapports', faites.map(missionL).join('')) : '');
  },
  cerveau() { const c = {}; (D.graphe?.noeuds || []).forEach((n) => { if (!['domaine', 'groupe'].includes(n.type)) c[n.domaine] = (c[n.domaine] || 0) + 1; }); return `<label class="cherche">${ic('loupe', 18)}<input id="q" type="search" placeholder="Chercher dans ton cerveau" autocomplete="off" aria-label="Chercher"></label><div class="puces">${Object.keys(c).sort((a, b) => c[b] - c[a]).map((k) => `<button data-a="domaine" data-d="${esc(k)}" aria-pressed="${filtre === k}"><span class="pt" style="--c:${couleur(k)}"></span>${esc(k)}</button>`).join('')}</div><div id="trouves" class="trouve" hidden></div>${D.graphe ? `<div class="pied"><span class="mono">${pluriel(D.graphe.noeuds.length, 'souvenir', 'souvenirs')}</span><span class="mono">${pluriel(D.graphe.liens.length, 'lien', 'liens')}</span></div>` : '<p class="rien">Ton cerveau arrive depuis ton Mac…</p>'}`; },
  vega() { const v = !messages.length && !repond; return (v ? `<h1>Demande à ${esc(nomAgent())}</h1><p>Elle lit tout ton cerveau, agit sur ton Mac et te demande ton accord avant ce qui compte.</p>${(D.conversations || []).length ? bloc('Conversations', D.conversations.slice(0, 12).map((c) => `<button class="l" data-a="conv" data-id="${esc(c.id)}"><div><b class="el">${esc(c.titre)}</b><small>${quand(c.maj)}</small></div></button>`).join('')) : ''}` : `<button class="lien" data-a="convNeuve">Nouvelle conversation</button>${messages.map((m) => m.role === 'moi' ? `<div class="m moi">${esc(m.texte)}</div>` : `<div class="m ${m.role === 'erreur' ? 'erreur' : ''}"><div class="texte">${md(m.texte)}</div></div>`).join('')}${repond ? `<div class="m" id="flux">${corpsFlux()}</div><button class="lien" data-a="arreterConv">Arrêter</button>` : ''}`); },
  equipe() {
    const L = { agents: () => (D.agents?.liste || []).map((a) => `<div class="l"><button style="flex:1;min-width:0;display:flex;align-items:center;gap:12px" data-a="agent" data-id="${esc(a.id)}"><span class="pt ${a.etat && a.etat !== 'veille' ? 'vit' : ''}" style="--c:${a.actif ? couleur(a.domaine) : '#44444c'}"></span><div style="min-width:0"><b>${esc(a.nom)}</b><small class="el">${esc(a.pas || a.role)}</small></div></button><button class="r" data-a="agentLancer" data-id="${esc(a.id)}" aria-label="Lancer ${esc(a.nom)}">${ic('lecture', 20)}</button></div>`).join(''),
      workflows: () => (D.workflows || []).map((w) => `<div class="l"><div><b>${esc(w.nom)}</b><small>${w.derniere ? `${{ cours: 'En cours', fin: 'Réussi', fini: 'Réussi', ok: 'Réussi', faite: 'Réussi', arretee: 'Arrêté', echec: 'Échec' }[w.derniere.etat] || esc(w.derniere.etat)} · ${quand(w.derniere.debut)}` : pluriel(w.etapes, 'étape', 'étapes')}</small></div><button class="r" data-a="workflowLancer" data-id="${esc(w.id)}" aria-label="Lancer ${esc(w.nom)}">${ic('lecture', 20)}</button><button class="bas" role="switch" aria-checked="${!!w.actif}" data-a="workflowActiver" data-id="${esc(w.id)}" aria-label="${esc(w.nom)} actif"></button></div>`).join(''),
      missions: () => `<button class="b fort large" style="margin-bottom:12px" data-a="mission">Nouvelle mission</button>` + (D.missions || []).map(missionL).join('') };
    const c = D[volet] ? L[volet]() : ''; return `<h1>Ton équipe</h1><div class="choix">${[['agents', 'Agents'], ['workflows', 'Workflows'], ['missions', 'Missions']].map(([k, n]) => `<button data-a="volet" data-v="${k}" aria-pressed="${volet === k}">${n}</button>`).join('')}</div><div style="margin-top:14px">${c || '<p class="rien">Rien à afficher pour l’instant.</p>'}</div>`;
  },
  alertes() { const l = etatLigne === 'loin' || !D.alertes ? recues.map((a) => ({ ...a, cree: a.quand })) : D.alertes; return `<h1>Alertes</h1><div style="margin-top:14px">${l.slice(0, 50).map((a) => `<button class="l" data-a="alerte" data-id="${esc(a.id)}"><div><b>${esc(a.titre)}</b>${a.corps ? `<small style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(a.corps)}</small>` : ''}<time>${quand(a.cree)}</time></div>${a.niveau === 'urgent' ? '<span class="pt" style="--c:#f2d250"></span>' : ''}</button>`).join('') || '<p class="rien">Tout est calme.</p>'}</div><button class="lien" data-a="code">Code de ce téléphone</button>`; },
};
const missionL = (m) => `<button class="l" data-a="missionVoir" data-id="${esc(m.id)}"><span class="pt ${m.etat === 'cours' ? 'vit' : ''}" style="--c:${etatDe(m.etat)[1]}"></span><div><b class="el">${esc(m.titre)}</b><small>${esc(etatDe(m.etat)[0])}${m.fin ? ' · ' + quand(m.fin) : ''}</small></div></button>`;
let recues = [];
function dessiner(bas) { // sans perdre ce que Val est en train d'écrire
  if (vue === 'attente' || !PAGES[vue]) return; if (vueEl.contains(document.activeElement) && /TEXTAREA|INPUT/.test(document.activeElement.tagName)) { clearTimeout(minuteurs.dessin); minuteurs.dessin = setTimeout(dessiner, 1500); return; }
  const y = vueEl.scrollTop; vueEl.innerHTML = PAGES[vue](); if (vue === 'cerveau') peindreTrouves(); vueEl.scrollTop = bas === true ? 1e9 : y;
}
function pastille() { const n = D.etat?.validations.length || 0, a = (D.alertes || []).filter((x) => !x.lue).length; $$('#onglets button').forEach((b) => { $('i', b)?.remove(); const x = b.dataset.v === 'accueil' ? n : b.dataset.v === 'alertes' ? a : 0; if (x) b.insertAdjacentHTML('beforeend', `<i>${x > 99 ? '99' : x}</i>`); }); }
function aller(v) {
  const [p, s] = String(v).split(':'); if (s) volet = s; document.activeElement?.blur?.(); fermer(); vue = PAGES[p] ? p : 'accueil'; document.body.dataset.vue = vue; $$('#onglets button').forEach((b) => (b.dataset.v === vue ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  vueEl.classList.remove('neuf'); trouves = null; dessiner(vue === 'vega' && messages.length > 0); if (vue !== 'vega' || !messages.length) vueEl.scrollTop = 0; void vueEl.offsetWidth; vueEl.classList.add('neuf'); setTimeout(() => vueEl.classList.remove('neuf'), 800); reglerCerveau();
  if (vue === 'alertes') { alertesRecues().then((l) => { recues = l; dessiner(); }); if (etatLigne === 'la' && (D.alertes || []).some((a) => !a.lue)) demander('alertesLues').catch(() => {}); navigator.clearAppBadge?.(); }
}
let origine = null;
function feuille(h, garde) { const f = $('#feuille'); if (!document.body.classList.contains('feuille')) origine = document.activeElement; f.innerHTML = h; if (!garde) f.scrollTop = 0; document.body.classList.add('feuille'); f.focus({ preventScroll: true }); }
function fermer() { if (!document.body.classList.contains('feuille')) return; document.body.classList.remove('feuille'); choisi = null; origine?.focus?.({ preventScroll: true }); }
function annoncer(t, c = '', f) { const e = document.createElement('button'); e.innerHTML = `<b>${esc(t)}</b>${c ? `<span>${esc(c)}</span>` : ''}`; const fin = () => { e.classList.add('part'); setTimeout(() => e.remove(), 300); }; e.onclick = () => { fin(); f?.(); }; $('#annonces').prepend(e); $$('#annonces button').slice(3).forEach((x) => x.remove()); setTimeout(fin, 5500); }
const saisir = (titre, champs, bouton, envoi) => { feuille(`<h1>${titre}</h1><form>${champs}<button class="b fort large" style="margin-top:20px">${bouton}</button></form>`); const f = $('#feuille form'); setTimeout(() => $('textarea,input', f)?.focus(), 350); f.onsubmit = async (e) => { e.preventDefault(); const b = $('.b.fort', f), v = Object.fromEntries(new FormData(f)); if (!Object.values(v)[0]?.trim()) return $('textarea,input', f).focus(); b.disabled = true; try { await envoi(v, f); fermer(); } catch (x) { b.disabled = false; annoncer('Pas envoyé', x.message); } }; };

// ---------- gestes
const gestesA = {
  fermer, onglet: (e) => aller(e.dataset.v), volet: (e) => { volet = e.dataset.v; dessiner(); }, domaine: (e) => filtrer(e.dataset.d), note: (e) => { trouves = null; peindreTrouves(); return ouvrirNote(e.dataset.id); },
  parTitre: async (e) => { const n = D.graphe?.noeuds.find((x) => x.titre.toLowerCase() === e.dataset.t.toLowerCase()); return n ? ouvrirNote(n.id) : annoncer('Cette note n’existe pas encore'); },
  surNote: (e) => { conv = null; messages = []; repond = false; surNote = { id: e.dataset.id, t: e.dataset.t }; aller('vega'); $('#dit').placeholder = 'À propos de « ' + e.dataset.t.slice(0, 26) + ' »'; $('#dit').focus(); },
  valider: async (e) => { const v = e.dataset.id, a = e.closest('.demande'), r = $('textarea', a)?.value.trim(); if ($('textarea', a) && e.dataset.e === 'ok' && !r) return $('textarea', a).focus(); $$('button', a).forEach((b) => (b.disabled = true)); document.activeElement?.blur?.(); try { await demander('valider', { id: v, etat: e.dataset.e, reponse: r || '' }); delete brouillons[v]; D.etat.validations = D.etat.validations.filter((x) => x.id !== v); annoncer(e.dataset.e === 'ok' ? 'C’est parti' : 'Refusé'); pastille(); dessiner(); } catch (x) { $$('button', a).forEach((b) => (b.disabled = false)); bientot('etat'); throw x; } },
  arreter: async (e) => { await demander('arreter', { ref: e.dataset.id }); annoncer('Mission arrêtée'); bientot('etat', 'missions'); }, arreterConv: async () => { if (conv) await demander('arreter', { ref: conv }); }, toutArreter: async () => { const n = await demander('toutArreter'); annoncer(n ? 'Tout est arrêté' : 'Rien ne tournait'); bientot('etat', 'missions'); },
  brief: async () => { await demander('relancerBrief'); annoncer('Point du jour en préparation', 'Il arrive dans tes alertes.'); },
  mission: () => { let q = 'maintenant'; saisir('Nouvelle mission', `<label class="champ"><span>Ce que tu veux obtenir</span><textarea name="consigne" rows="5" placeholder="Compare trois plateformes de revente et écris-moi une note"></textarea></label><div class="choix"><button type="button" data-q="maintenant" aria-pressed="true">Maintenant</button><button type="button" data-q="nuit" aria-pressed="false">Cette nuit</button></div>`, 'Envoyer', async (v) => { await ordonner('missionCreer', { consigne: v.consigne, quand: q }, q === 'nuit' ? 'Prévue pour cette nuit' : 'Mission lancée'); bientot('missions', 'etat'); }); $$('[data-q]').forEach((b) => (b.onclick = () => { q = b.dataset.q; $$('[data-q]').forEach((x) => x.setAttribute('aria-pressed', x === b)); })); },
  pensee: () => saisir('Une pensée', '<label class="champ"><span>Elle rejoint ta note du jour</span><textarea name="texte" rows="4"></textarea></label>', 'Garder', (v) => ordonner('pensee', v, 'Pensée gardée')),
  tache: () => saisir('Une tâche', '<label class="champ"><span>À faire</span><input name="titre" autocomplete="off"></label><label class="champ"><span>Pour quand, si besoin</span><input name="echeance" type="date"></label>', 'Ajouter', async (v) => { await ordonner('tacheCreer', v, 'Tâche ajoutée'); bientot('cockpit'); }),
  tacheFinir: async (e) => { await ordonner('tacheFinir', { id: e.dataset.id }, 'Tâche terminée'); if (D.cockpit) D.cockpit.toutes = D.cockpit.toutes.filter((t) => t.id !== e.dataset.id); dessiner(); },
  agentLancer: async (e) => { await ordonner('agentLancer', { id: e.dataset.id }, 'Agent lancé'); bientot('agents', 'etat'); },
  agent: (e) => { const a = D.agents.liste.find((x) => x.id === e.dataset.id); feuille(`<h1>${esc(a.nom)}</h1><p class="gris" style="margin-top:8px">${esc(a.role)}</p><p class="mono" style="margin-top:10px">${a.lieu === 'nuage' ? 'Dans le nuage, même Mac éteint' : 'Sur ton Mac'}${a.prochain ? ' · prochain passage ' + quand(a.prochain) : ''}</p><div class="duo"><button class="b" data-a="agentActiver" data-id="${esc(a.id)}" data-e="${a.actif ? '' : 1}">${a.actif ? 'Mettre en pause' : 'Réveiller'}</button><button class="b fort" data-a="agentLancer" data-id="${esc(a.id)}">Lancer</button></div><div class="texte">${a.dernierRapport ? md(a.dernierRapport) : '<p class="rien">Pas encore de rapport.</p>'}</div>`); },
  agentActiver: async (e) => { const actif = !!e.dataset.e; await demander('agentActiver', { id: e.dataset.id, actif }); annoncer(actif ? 'Agent réveillé' : 'Agent en pause'); fermer(); bientot('agents'); },
  workflowLancer: async (e) => { await ordonner('workflowLancer', { id: e.dataset.id }, 'Workflow lancé'); bientot('workflows'); }, workflowActiver: async (e) => { const actif = e.getAttribute('aria-checked') !== 'true'; e.setAttribute('aria-checked', actif); try { await demander('workflowActiver', { id: e.dataset.id, actif }); } catch (x) { e.setAttribute('aria-checked', !actif); throw x; } bientot('workflows'); },
  missionVoir: (e) => { const m = D.missions.find((x) => x.id === e.dataset.id); if (!m) return; feuille(`<h1>${esc(m.titre)}</h1><p class="mono" style="margin-top:8px">${esc(etatDe(m.etat)[0])}${m.fin ? ' · ' + quand(m.fin) : ''}</p>${m.etat === 'cours' ? `<div class="duo"><button class="b" data-a="arreter" data-id="${esc(m.id)}">Arrêter</button></div>` : ['nuit', 'echec', 'arretee'].includes(m.etat) ? `<div class="duo"><button class="b fort" data-a="missionLancer" data-id="${esc(m.id)}">${m.etat === 'nuit' ? 'Lancer maintenant' : 'Relancer'}</button></div>` : ''}<div class="texte">${m.rapport ? md(m.rapport) : `<p>${esc(m.erreur || m.consigne)}</p>`}</div>`); },
  missionLancer: async (e) => { await demander('missionLancer', { id: e.dataset.id }); annoncer('Mission lancée'); fermer(); bientot('missions', 'etat'); },
  alerte: (e) => { const a = [...(D.alertes || []), ...recues].find((x) => x.id === e.dataset.id); if (!a) return; const c = cible(a.vue); feuille(`<h1>${esc(a.titre)}</h1><p class="mono" style="margin-top:8px">${quand(a.cree || a.quand)}</p><div class="texte">${md(a.corps)}</div>${c !== 'alertes' ? `<button class="b large" style="margin-top:20px" data-a="aller" data-v="${c}">Ouvrir</button>` : ''}`); },
  aller: (e) => aller(e.dataset.v), conv: async (e) => { messages = []; repond = true; await ouvrirConv(e.dataset.id).catch((x) => { conv = null; repond = false; throw x; }); }, convNeuve: () => { conv = null; messages = []; repond = false; surNote = null; aller('vega'); $('#dit').placeholder = 'Écris à ' + nomAgent(); }, code: () => code(), alertesSeules: async () => { recues = await alertesRecues(); feuille(`<h1>Alertes</h1>${recues.map((a) => `<div class="l"><div><b>${esc(a.titre)}</b><small>${esc(a.corps)}</small><time>${quand(a.quand)}</time></div></div>`).join('') || '<p class="rien">Aucune pour l’instant.</p>'}`); },
};
document.addEventListener('click', async (ev) => { const e = ev.target.closest('[data-a]'); if (!e || e.disabled) return; const occupe = !['onglet', 'volet', 'domaine', 'fermer', 'valider', 'workflowActiver'].includes(e.dataset.a); try { const p = gestesA[e.dataset.a]?.(e); if (p?.then) { if (occupe) e.disabled = true; await p; } } catch (x) { annoncer('Ça n’a pas marché', x.message); } finally { if (occupe) e.disabled = false; } });
document.addEventListener('input', (e) => { if (e.target.id === 'q') { clearTimeout(minuteurs.q); minuteurs.q = setTimeout(() => chercher(e.target.value), 280); } if (e.target.dataset.b) brouillons[e.target.dataset.b] = e.target.value; if (e.target.id === 'dit') { e.target.style.height = 'auto'; e.target.style.height = Math.min(130, e.target.scrollHeight) + 'px'; } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); }); $('#voile').onclick = fermer;
{ const f = $('#feuille'); let y = null; f.addEventListener('touchstart', (e) => { y = f.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true }); f.addEventListener('touchend', (e) => { if (y != null && e.changedTouches[0].clientY - y > 90) fermer(); y = null; }, { passive: true }); }

// ---------- première ouverture : alertes, puis liaison
const installe = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent), porte = (h) => { vue = 'attente'; document.body.dataset.vue = vue; fermer(); vueEl.innerHTML = `<div class="porte"><img src="logo.png" alt="">${h}</div>`; };
async function code() {
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!s) return seuil(); const c = 'orvok:' + b64(new TextEncoder().encode(JSON.stringify({ e: s.endpoint, p: b64(s.getKey('p256dh')), a: b64(s.getKey('auth')) })));
  porte('<h1>Dernière étape, sur ton Mac</h1><p>Copie ce code et colle-le dans Orvok Cortex, page iPhone. Garde-le pour toi.</p><textarea readonly></textarea><button class="b fort large" id="copie">Copier le code</button><button class="b large" id="suite">C’est fait</button>'); $('textarea', vueEl).value = c;
  $('#copie').onclick = async () => { try { await navigator.clipboard.writeText(c); $('#copie').textContent = 'Copié'; } catch { $('textarea', vueEl).select(); } }; $('#suite').onclick = () => { localStorage.setItem('fait', '1'); demarrer(); };
}
function seuil(err) {
  if (ios && !installe) return porte('<h1>Ajoute Orvok Cortex à ton écran d’accueil</h1><ol><li>Touche le bouton Partager de Safari.</li><li>Choisis « Sur l’écran d’accueil », puis Ajouter.</li><li>Ouvre Orvok Cortex depuis ta nouvelle icône.</li></ol>');
  porte(`<h1>Garde la main, où que tu sois</h1><p>${esc(err || 'Tes alertes, ton cerveau et tes agents arrivent ici, chiffrés depuis ton Mac.')}</p><button class="b fort large" id="oui">Activer les alertes</button>`);
  $('#oui').onclick = async () => { try { if (!('PushManager' in window)) throw new Error('Ce navigateur ne gère pas les alertes.'); if (await Notification.requestPermission() !== 'granted') throw new Error('Les alertes sont refusées. Rouvre-les dans Réglages, Notifications, Orvok Cortex.'); await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(CLE.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0)) }); code(); } catch (e) { seuil(e.message); } };
}
let parti = false;
async function demarrer() {
  lien = await lienDuMac();
  if (lien) { if (parti) return; parti = true; for (const k of [...Object.keys(charge), 'graphe']) D[k] ??= await lire('orvok-cache', 'x', k) || undefined; ligne('cherche'); const v = decodeURIComponent(location.hash.slice(1)); history.replaceState(null, '', './'); pastille(); aller(cible(v)); brancher(); monterCerveau().catch((e) => { console.error(e); }); navigator.clearAppBadge?.(); return; }
  const s = await (await navigator.serviceWorker.ready).pushManager?.getSubscription(); if (!s) return seuil(); if (!localStorage.getItem('fait')) return code();
  porte('<h1>En attente de ton Mac</h1><p>Sur ton Mac, ouvre Orvok Cortex, page iPhone, et touche « Open the remote ». Cette page s’ouvrira toute seule.</p><button class="b large" data-a="alertesSeules">Voir mes alertes</button><button class="b large" data-a="code">Revoir le code</button>');
}
$('#onglets').innerHTML = ONGLETS.map(([v, i, n]) => `<button data-a="onglet" data-v="${v}">${ic(i, 22)}<span>${n}</span></button>`).join('');
$('#barre').innerHTML = `<form><textarea id="dit" rows="1" placeholder="Écris à Vega" aria-label="Message"></textarea><button class="env" aria-label="Envoyer">${ic('envoi', 20)}</button></form>`;
$('#barre form').onsubmit = (e) => { e.preventDefault(); const d = $('#dit'), t = d.value.trim(); if (!t || repond) return; d.value = ''; d.style.height = 'auto'; d.placeholder = 'Écris à ' + nomAgent(); parler(t); };
(async () => {
  try { if ('serviceWorker' in navigator) { await navigator.serviceWorker.register('sw.js'); navigator.serviceWorker.onmessage = (e) => { const m = e.data; if (m?.type === 'lien') { parti = false; canal?.fermer(); canal = null; demarrer(); } else if (m?.type === 'aller' && parti) aller(cible(m.vue)); else if (vue === 'alertes') alertesRecues().then((l) => { recues = l; dessiner(); }); }; } await demarrer(); }
  catch (e) { console.error(e); seuil(e.message); }
})();
