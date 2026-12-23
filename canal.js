// Canal direct entre le Mac et le téléphone. Partagé par les deux côtés.
// Les relais publics (MQTT) ne transportent que des paquets chiffrés en AES-256-GCM : ils ne peuvent ni lire, ni fabriquer un ordre.
export const RELAIS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder(), MORCEAU = 48000, MAX = 80;
export const b64 = (b) => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const de64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0));
export const importer = (brut) => crypto.subtle.importKey('raw', brut, 'AES-GCM', false, ['encrypt', 'decrypt']);
const passer = async (u, F, max = 12e6) => { const l = new Blob([u]).stream().pipeThrough(new F('gzip')).getReader(), p = []; let n = 0; for (;;) { const { done, value } = await l.read(); if (done) break; if ((n += value.length) > max) throw new Error('Trop gros.'); p.push(value); } const r = new Uint8Array(n); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
// sens : 'mac' ou 'tel'. Un paquet écrit par un côté ne peut pas être rejoué comme venant de l'autre.
export async function sceller(cle, sens, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(sens) }, cle, await passer(enc.encode(JSON.stringify(o)), CompressionStream))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; }
export async function ouvrir(cle, sens, u) { return JSON.parse(dec.decode(await passer(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(sens) }, cle, u.subarray(12))), DecompressionStream))); }

const chaine = (s) => { const u = enc.encode(s); return [u.length >> 8, u.length & 255, ...u]; };
const paquet = (type, tete, corps = new Uint8Array(0)) => { let n = tete.length + corps.length; const l = []; do { let b = n % 128; n = n / 128 | 0; if (n) b |= 128; l.push(b); } while (n); const r = new Uint8Array(1 + l.length + tete.length + corps.length); r[0] = type; r.set(l, 1); r.set(tete, 1 + l.length); r.set(corps, 1 + l.length + tete.length); return r; };

export class Canal {
  constructor({ cle, sujet, moi, recu, etat = () => {}, depot = null }) { Object.assign(this, { cle, sujet, moi, autre: moi === 'mac' ? 'tel' : 'mac', recu, etat, depot, guets: new Map() }); this.lignes = RELAIS.map((url) => ({ url, w: null, pret: false, attente: 1000 })); this.vus = new Map(); this.bouts = new Map(); this.ferme = false; this.lignes.forEach((l) => this.joindre(l)); this.bat = setInterval(() => this.battre(), 20000); this.bat.unref?.(); }
  get pret() { return this.lignes.some((l) => l.pret); }
  joindre(l) {
    if (this.ferme) return; clearTimeout(l.t); let w; try { w = new WebSocket(l.url, 'mqtt'); } catch { return this.retenter(l); } w.binaryType = 'arraybuffer'; l.w = w; l.pret = false; let tampon = new Uint8Array(0);
    const garde = setTimeout(() => l.w === w && !l.pret && this.couper(l, w), 9000); garde.unref?.();
    w.onopen = () => w.send(paquet(0x10, [...chaine('MQTT'), 4, 2, 0, 60, ...chaine('o' + b64(crypto.getRandomValues(new Uint8Array(12))))]));
    w.onmessage = (e) => { if (l.w !== w) return; l.vu = Date.now(); const n = new Uint8Array(e.data), t = new Uint8Array(tampon.length + n.length); t.set(tampon); t.set(n, tampon.length); tampon = t; if (t.length > 4e6) return this.couper(l, w);
      for (;;) { let long = 0, m = 1, i = 1; for (;;) { if (i >= tampon.length) return; const b = tampon[i++]; long += (b & 127) * m; m *= 128; if (!(b & 128)) break; if (i > 5) return this.couper(l, w); } if (tampon.length < i + long) return; const type = tampon[0], corps = tampon.slice(i, i + long); tampon = tampon.slice(i + long);
        if (type === 0x20) { if (corps[1]) return this.couper(l, w); w.send(paquet(0x82, [0, 1, ...chaine(`${this.sujet}/${this.autre}`), 0, ...(this.depot ? [...chaine(`${this.sujet}/courrier/+`), 0] : [])])); } else if (type === 0x90) { l.pret = true; l.attente = 1000; this.etat(this.pret); } else if ((type & 0xf0) === 0x30) { const n = corps[0] << 8 | corps[1], sujet = dec.decode(corps.subarray(2, 2 + n)), c = corps.subarray(2 + n + (type & 6 ? 2 : 0)), k = sujet.split('/courrier/')[1]; if (!k) this.fragment(c); else if (c.length) { this.guets.get(k)?.(); if (this.depot) { this.depot(c.slice()); try { w.send(paquet(0x31, chaine(sujet))); } catch {} } } } } };
    w.onclose = w.onerror = () => { clearTimeout(garde); this.couper(l, w); };
  }
  couper(l, w) { if (l.w !== w) return; l.w = null; l.pret = false; try { w.close(); } catch {} this.etat(this.pret); this.retenter(l); }
  retenter(l) { if (this.ferme) return; clearTimeout(l.t); l.t = setTimeout(() => this.joindre(l), l.attente); l.attente = Math.min(l.attente * 1.7, 30000); }
  battre() { const t = Date.now(); for (const l of this.lignes) if (l.pret) { if (t - l.vu > 65000) this.couper(l, l.w); else try { l.w.send(paquet(0xc0, [])); } catch {} } for (const [k, v] of this.bouts) if (t - v.t > 30000) this.bouts.delete(k); for (const [k, v] of this.vus) if (t - v > 300000) this.vus.delete(k); }
  reveiller() { for (const l of this.lignes) { const w = l.w; l.w = null; l.pret = false; try { w?.close(); } catch {} l.attente = 1000; this.joindre(l); } } // iOS coupe les lignes en arrière-plan
  fermer() { this.ferme = true; clearInterval(this.bat); for (const l of this.lignes) { clearTimeout(l.t); const w = l.w; l.w = null; try { w?.close(); } catch {} } }
  async envoyer(o) {
    const u = await sceller(this.cle, this.moi, { ...o, t: Date.now() }), n = Math.ceil(u.length / MORCEAU); if (n > MAX) throw new Error('Trop gros.'); const ref = crypto.getRandomValues(new Uint8Array(8)), tete = chaine(`${this.sujet}/${this.moi}`); let parti = false;
    for (let i = 0; i < n; i++) { const m = u.subarray(i * MORCEAU, (i + 1) * MORCEAU), c = new Uint8Array(10 + m.length); c.set(ref); c[8] = i; c[9] = n; c.set(m, 10); const p = paquet(0x30, tete, c); for (const l of this.lignes) if (l.pret) try { l.w.send(p); parti = true; } catch {} }
    return parti;
  }
  // Le Mac dort : l'ordre chiffré reste sur le relais, que le Mac relève à son réveil. Vrai seulement si le relais confirme l'avoir gardé.
  async deposer(o) {
    const u = await sceller(this.cle, this.moi, { ...o, c: 1, t: Date.now() }), k = b64(crypto.getRandomValues(new Uint8Array(12))), s = `${this.sujet}/courrier/${k}`; if (u.length > 60000) throw new Error('Ce texte est trop long pour attendre ton Mac.');
    return new Promise((ok) => { const f = (r) => { clearTimeout(t); this.guets.delete(k); ok(r); }, t = setTimeout(() => f(false), 6000); this.guets.set(k, () => f(true));
      for (const l of this.lignes) if (l.pret) try { l.w.send(paquet(0x31, chaine(s), u)); setTimeout(() => { try { l.w?.send(paquet(0x82, [0, 2, ...chaine(s), 0])); } catch {} }, 500); } catch {} });
  }
  async fragment(u) {
    if (u.length < 39) return; const k = b64(u.subarray(0, 8)), i = u[8], n = u[9]; if (!n || n > MAX || i >= n || u.length > MORCEAU + 10 || this.vus.has(k)) return; let b = this.bouts.get(k); if (!b) { if (this.bouts.size > 30) return; this.bouts.set(k, b = { t: Date.now(), n, p: [], c: 0 }); } if (b.n !== n || b.p[i]) return; b.p[i] = u.slice(10); if (++b.c < n) return;
    this.bouts.delete(k); this.vus.set(k, Date.now()); const t = new Uint8Array(b.p.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of b.p) { t.set(x, o); o += x.length; }
    let m; try { m = await ouvrir(this.cle, this.autre, t); } catch { this.vus.delete(k); return; } this.recu(m);
  }
}
