// Les formes que prend la matière du cerveau. Chaque région garde son morceau de la forme, donc sa couleur.
const TAU = Math.PI * 2, OR = 2.399963;
const gauss = (r) => (r() + r() + r() + r() - 2) * .7;
const GRAINES = Array.from({ length: 8 }, (_, i) => { const y = 1 - 2 * (i + .5) / 8, q = Math.sqrt(1 - y * y), a = i * OR + .6; return [Math.cos(a) * q, y, Math.sin(a) * q]; });
const relief = (x, y, z) => Math.sin(x * 4.1 + 1.3 * Math.sin(z * 3.2)) * Math.sin(y * 4.7 + Math.sin(x * 2.9)) + .5 * Math.sin(z * 8.3 + x * 5.1) * Math.sin(y * 9.7);
function surPlanete(g, r) { for (let k = 0; k < 40; k++) { const y = 1 - 2 * r(), q = Math.sqrt(1 - y * y), a = r() * TAU, p = [Math.cos(a) * q, y, Math.sin(a) * q]; let m = 0, md = -9; GRAINES.forEach((s, i) => { const d = s[0] * p[0] + s[1] * p[1] + s[2] * p[2] + .09 * relief(p[0] + i, p[1], p[2]); if (d > md) { md = d; m = i; } }); if (m === g) return p; } return GRAINES[g]; }

// corps : chaque région habite une partie du système nerveux
const c = (s) => ({ bras: [[0, .52, 0], [s * .3, .5, 0], [s * .46, .1, .02], [s * .55, -.26, .1]], jambe: [[0, -.22, 0], [s * .15, -.32, 0], [s * .19, -.82, .03], [s * .2, -1.32, 0]] });
const G = c(-1), D = c(1), MEMBRES = [D.bras, G.bras, D.jambe, G.jambe];
const sur = (l, t) => { const x = Math.min(.9999, t) * (l.length - 1), i = x | 0, f = x - i, a = l[i], b = l[i + 1]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); };
function dansCorps(g, r, coque) {
  const u = r(), an = r() * TAU;
  if (g < 4) { const m = MEMBRES[g], jambe = g > 1; let t = r(); const p = sur(m, t), ep = (jambe ? .125 : .075) * (1 - .62 * t) * (t < .12 ? .7 + t * 2.5 : 1);
    if (coque && u < .42) return [p[0] + Math.cos(an) * ep, p[1] + (jambe ? 0 : Math.sin(an) * ep * .5), p[2] + Math.sin(an) * ep]; // silhouette
    const n = Math.floor(r() * 15), ph = n * 1.7, w = ep * .72 * Math.sin(Math.min(1, t * 3) * 1.57); if (t > .97) { const d = n % 5 - 2, l = r() * .16; return jambe ? [p[0] + d * .022, p[1] - .02, p[2] + l] : [p[0] + d * .022 + Math.sign(p[0]) * l * .12, p[1] - l, p[2] + d * .008]; } // doigts
    return [p[0] + Math.cos(ph + t * 5) * w, p[1] + Math.sin(ph * 2) * w * .25, p[2] + Math.sin(ph + t * 4) * w]; }
  if (g < 6) { const s = g === 4 ? 1 : -1; if (coque && u < .35) { const y = -.3 + r() * .86, l = .2 + .07 * Math.sin((y + .3) * 3.4); return [s * Math.abs(Math.cos(an)) * l, y, Math.sin(an) * .125]; } const n = Math.floor(r() * 11), t = r(), y = .47 - n * .052, a = t * 2.7, l = .2 * (1 - Math.abs(n - 4) * .05); return [s * Math.sin(a) * l, y - t * .06, -.08 + (1 - Math.cos(a)) * .1]; } // côtes
  const t = r(), y = .74 - t * 1.02, v = .5 + .5 * Math.sin(t * 150); // moelle épinière et vertèbres
  if (u < .7) { const e = .018 + (coque ? .02 * v : .012); return [Math.cos(an) * e, y, -.055 - .035 * Math.sin(t * 6) + Math.sin(an) * e]; } const l = r() * .1, s = r() < .5 ? -1 : 1; return [s * l, .74 - Math.round(t * 24) / 24 * 1.02 - l * .35, -.055 - .035 * Math.sin(t * 6)];
}
const bras = (g, t, r) => { const a = g / 8 * TAU + 1.05 * Math.log(1 + t * 7), R = .12 + t * 1.38; return [Math.cos(a) * R, 0, Math.sin(a) * R]; };

// ---------- univers : une galaxie par dossier
const CENTRES = [[-1.06, .2, .1], [.52, .02, .3], [1.22, -.2, 0], [-.2, .02, .15], [-1.1, -.82, -.2], [-.86, .92, -.3], [-.2, -.88, .1], [.28, .8, -.1]], INCL = [[.95, .45], [1.0, .75], [1.0, .5], [.9, -.6], [.8, .2], [.9, -.3], [1.35, .1], [1.2, -.5]];
export const rayonG = (n) => (n ? .1 + .042 * Math.sqrt(n) : 0);
export function surGalaxie(g, t, br, R, r, e) { // un point d'un bras, incliné dans l'espace
  const a = br * Math.PI + g * 1.3 + 1.9 * Math.log(1 + t * 5), x = Math.cos(a) * t * R + gauss(r) * e * R, z = Math.sin(a) * t * R + gauss(r) * e * R, y = gauss(r) * .05 * R, [i, k] = INCL[g], Y = y * Math.cos(i) + z * Math.sin(i), Z = z * Math.cos(i) - y * Math.sin(i), C = CENTRES[g];
  return [C[0] + x * Math.cos(k) - Y * Math.sin(k), C[1] + x * Math.sin(k) + Y * Math.cos(k), C[2] + Z];
}
// ---------- vue « Custom » : dix formes
const pic = (x, g) => .13 + .3 * Math.pow(Math.abs(Math.sin(x * 2.1 + g * 1.7) * Math.sin(x * 3.7 + g * .9)), 1.3) + .05 * Math.sin(x * 17 + g * 5) + .03 * Math.sin(x * 41 + g);
const tour = (i, j) => { const h = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453, f = h - Math.floor(h); return .05 + .5 * f * f * f; };
const CEL = [[-.62, .55, .4], [.3, .78, .24], [.42, .05, .46], [-.98, -.12, .2], [1.12, -.1, .22], [1.0, .55, .3], [-.35, -.5, .44], [.62, -.72, .29]], PETITES = [[-.1, .62, .13], [-1.18, .42, .16], [-.32, .02, .13], [1.12, -.55, .17], [.13, -.68, .13], [-1.0, -.62, .19]];
const COUR = Array.from({ length: 8 }, (_, g) => { const y = .62 + .34 * Math.sin(g * 2.4 + 1), a = g / 8 * TAU; return [Math.cos(a) * .66, y + .1, Math.sin(a) * .5]; });
const TACHES = [[-.72, .1], [.1, .55], [.62, .25], [-.25, -.5], [.95, -.28], [-1.12, -.32], [.2, -.05], [-.4, .5]];
export const ANNEAUX = (k) => .22 + .235 * k;
function sculpter(d, g, r, u, i) {
  const t = r(), a = r() * TAU;
  if (d === 'spirale') { const A = t * TAU * 13 + a * .02, R = .16 + .85 * Math.pow(t, 1.25), l = u < .82 ? gauss(r) * .012 : -r() * .1; return [Math.cos(A) * R, (t - .5) * 2.1 + l, Math.sin(A) * R]; }
  if (d === 'ville') { const I = Math.floor(r() * 44), J = Math.floor(r() * 9) + 0, q = g + J * .01, z = (q - 3.5) * .3 + J * .031, x = (I - 21.5) * .064, h = tour(I, g * 9 + J), y = u < .35 ? h : r() * h; return [x + (r() - .5) * .036, y - .3, z + (r() - .5) * .018]; }
  if (d === 'arbre') { const C = COUR[g]; if (u < .24) { const k = r(), w = .1 * (1 - k * .55); return [Math.cos(a) * w, -1.1 + k * 1.1, Math.sin(a) * w]; } if (u < .42) { const k = Math.pow(r(), .8); return [C[0] * k * k + gauss(r) * .012, -.05 + (C[1] + .05) * k + .1 * Math.sin(k * 3), C[2] * k * k + gauss(r) * .012]; } const R = .3 * Math.cbrt(r()), y = 1 - 2 * r(), q = Math.sqrt(1 - y * y); return [C[0] + Math.cos(a) * q * R, C[1] + y * R * .85, C[2] + Math.sin(a) * q * R]; }
  if (d === 'montagnes') { const x = (t - .5) * 2.9, h = pic(x, g) * (1 + .5 * Math.sin(g)); return [x, (u < .62 ? h + gauss(r) * .006 : h * r()) + g * .05 - .35, (3.5 - g) * .27]; }
  if (d === 'orbites') { if (u < .22) { const k = 1 + Math.floor(r() * 7); return [Math.cos(a) * ANNEAUX(k), 0, Math.sin(a) * ANNEAUX(k)]; } const k = 1 + (g * 3) % 7, w = (g / 8 + .32 * (t - .5)) * TAU + k; return [Math.cos(w) * ANNEAUX(k) + gauss(r) * .02, gauss(r) * .014, Math.sin(w) * ANNEAUX(k) + gauss(r) * .02]; }
  if (d === 'sens') { const C = TACHES[g], k = Math.floor(r() * 5), A = k * 1.9 + g, e = .1 + .03 * (k % 3); return [C[0] + Math.cos(A) * .2 + gauss(r) * e * 1.5, C[1] + Math.sin(A) * .16 + gauss(r) * e * 1.4, gauss(r) * .08]; }
  if (d === 'reseau') { const w = (g + .05 + .9 * t) / 8 * TAU; if (u < .82) { const R = 1.06 + .11 * r(); return [Math.cos(w) * R, Math.sin(w) * R, gauss(r) * .02]; } const h = (g + 2 + Math.floor(r() * 5)) % 8, v = (h + .5) / 8 * TAU, k = r(), q = (1 - k) * (1 - k), s = k * k; return [Math.cos(w) * q + Math.cos(v) * s, Math.sin(w) * q + Math.sin(v) * s, gauss(r) * .01]; }
  if (d === 'cellules') { const p = u < .2, C = p ? PETITES[i % 6] : CEL[g]; if (u % .2 < .085) return [C[0] + Math.cos(a) * C[2], C[1] + Math.sin(a) * C[2], gauss(r) * .012]; const R = C[2] * .86 * Math.sqrt(r()), k = Math.floor(a * 9) / 9; return [C[0] + Math.cos(k + R * 3) * R, C[1] + Math.sin(k + R * 3) * R, gauss(r) * .07]; }
  if (d === 'annees') { const k = Math.floor(Math.sqrt(r()) * 11), R = .2 + k * .1, s = Math.floor(t * (24 + k * 9)) / (24 + k * 9) * TAU; return [Math.cos(s + r() * .05) * R + gauss(r) * .006, gauss(r) * .03, Math.sin(s + r() * .05) * R + gauss(r) * .006]; }
  return null;
}
const SCULPTEES = new Set(['spirale', 'ville', 'arbre', 'montagnes', 'orbites', 'sens', 'reseau', 'cellules', 'annees']);

export function formeCoque(d, B, ancres, r, nb = Array(8).fill(9)) {
  const n = B.reg.length, P = new Float32Array(n * 3), o = Array(8).fill(0), tot = Array(8).fill(0); B.reg.forEach((g) => tot[g]++);
  for (let i = 0; i < n; i++) { const g = B.reg[i], q = o[g]++ / tot[g], u = r(); let p;
    if (d === 'galaxies') { const R = rayonG(nb[g]); if (!R || u > .965) { const a = r() * TAU, y = 2 * r() - 1, q = Math.sqrt(1 - y * y), D = 2.4 + r() * 2.6; p = [Math.cos(a) * q * D, y * D, Math.sin(a) * q * D]; } else { const t = u < .3 ? Math.abs(gauss(r)) * .22 : Math.pow(r(), .75); p = surGalaxie(g, t, i % 2, R * 1.22, r, u < .3 ? .07 : .055 + .07 * t); } }
    else if (SCULPTEES.has(d)) p = sculpter(d, g, r, u, i);
    else if (d === 'corps') p = i % 4 === 0 ? [B.pos[i * 3] * .3, B.pos[i * 3 + 1] * .3 + 1.0, B.pos[i * 3 + 2] * .3] : dansCorps(g, r, true);
    else if (d === 'planete') { if (u < .17) { const R = 1.42 + .34 * Math.pow(r(), .8), k = Math.floor(R * 34) % 3 ? 0 : .02, a = (g + r()) / 8 * TAU; p = [Math.cos(a) * (R + k), Math.cos(a) * .36 * R * .55 + gauss(r) * .008, Math.sin(a) * (R + k)]; } else { const s = surPlanete(g, r), h = relief(...s), R = .93 + (h > .15 ? .045 : 0) + (u > .96 ? r() * .2 : 0); p = s.map((x) => x * R); } }
    else if (d === 'nebuleuse') { const a = ancres[g], b = ancres[(g + 1 + Math.floor(u * 3)) % 8], t = r() < .3 ? r() : 0, e = .3 * (1 - t * .5); p = [0, 1, 2].map((k) => (a[k] + (b[k] - a[k]) * t) * 1.02 + gauss(r) * e + .1 * Math.sin(q * 40 + k * 2 + g)); }
    else if (d === 'galaxie') { if (u < .16) p = [gauss(r) * .24, gauss(r) * .13, gauss(r) * .24]; else { const t = Math.pow(r(), .8), b = bras(g, t), e = .035 + .11 * t; p = [b[0] + gauss(r) * e, gauss(r) * .03, b[2] + gauss(r) * e]; } }
    else if (d === 'temps') { const t = (g + r()) / 8, a = t * TAU * 2.6, s = i % 2 ? 0 : Math.PI, y = (t - .5) * 2.5; if (u < .3) { const k = Math.round(t * 52) / 52, A = k * TAU * 2.6, l = 2 * r() - 1; p = [Math.cos(A) * .48 * l, (k - .5) * 2.5 + gauss(r) * .004, Math.sin(A) * .48 * l]; } else { const e = r() * TAU, w = .035 + (u > .93 ? .16 * r() : 0); p = [Math.cos(a + s) * .48 + Math.cos(e) * w, y + Math.sin(e) * w, Math.sin(a + s) * .48 + gauss(r) * .03]; } }
    else { const a0 = g / 8 * TAU, k = Math.floor(u * 7), t = r(); if (k < 4) { const R = [.62, 1.06, 1.68, 1.75][k], a = a0 + (t - .5) * (k === 2 ? .7 : .77); p = [Math.cos(a) * R, gauss(r) * .012 + (k === 3 && Math.floor(t * 60) % 3 === 0 ? .05 * r() : 0), Math.sin(a) * R]; } else if (k < 6) { const R = Math.sqrt(r()) * .3, a = r() * TAU; p = [Math.cos(a0) * 1.36 + Math.cos(a) * R, gauss(r) * .02 + .18 * Math.pow(1 - R / .3, 2) * r(), Math.sin(a0) * 1.36 + Math.sin(a) * R]; } else { const R = .1 + t * .96; p = [Math.cos(a0) * R, .04 * Math.sin(t * 30), Math.sin(a0) * R]; } }
    P[i * 3] = p[0]; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2]; }
  return P;
}

export function formeNoeuds(d, N, CLES, chaleur, r, nb = [], voisins = [], centre = 0) {
  const P = new Float32Array(N.length * 3), c = {}, pos = (i, p) => { P[i * 3] = p[0]; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2]; };
  if (d === 'temps') { const o = N.map((n, i) => i).filter((i) => N[i].type !== 'domaine').sort((a, b) => N[a].maj - N[b].maj); o.forEach((i, k) => { const t = k / o.length, a = t * TAU * 2.6 + (k % 2 ? 0 : Math.PI), R = .56 + .1 * r(); pos(i, [Math.cos(a) * R, (t - .5) * 2.5, Math.sin(a) * R]); }); }
  if (['spirale', 'annees'].includes(d)) { const o = N.map((n, i) => i).sort((a, b) => N[a].cree - N[b].cree); o.forEach((i, k) => { const t = k / o.length; if (N[i].type === 'domaine') return; if (d === 'spirale') { const A = t * TAU * 13, R = .16 + .85 * Math.pow(t, 1.25); return pos(i, [Math.cos(A) * R, (t - .5) * 2.1, Math.sin(A) * R]); } const q = Math.floor(Math.sqrt(t) * 11), A = k * OR; pos(i, [Math.cos(A) * (.2 + q * .1), .01, Math.sin(A) * (.2 + q * .1)]); }); N.forEach((n, i) => { if (n.type === 'domaine') { const g = CLES.indexOf(n.domaine), a = g / 8 * TAU; pos(i, [Math.cos(a) * 1.32, d === 'spirale' ? (g / 7 - .5) * 1.8 : 0, Math.sin(a) * 1.32]); } }); return P; }
  if (d === 'orbites') { // une note au centre, chaque anneau est un lien plus loin
    const D = Array(N.length).fill(-1); D[centre] = 0; const f = [centre]; for (let k = 0; k < f.length; k++) for (const v of voisins[f[k]] || []) if (D[v] < 0 && N[v].type !== 'domaine') { D[v] = D[f[k]] + 1; f.push(v); }
    const comb = {}; N.forEach((n, i) => { const g = CLES.indexOf(n.domaine), k = D[i] < 0 || D[i] > 6 ? 7 : D[i], m = comb[k + '-' + g] = (comb[k + '-' + g] || 0) + 1; if (n.type === 'domaine') { const w = (g / 8 + .5) * TAU, q = 1 + (g * 3) % 7; return pos(i, [Math.cos(w) * ANNEAUX(q), .05, Math.sin(w) * ANNEAUX(q)]); } if (!k) return pos(i, [0, 0, 0]); const w = (g / 8 + .11 * Math.sin(m * OR)) * TAU + k * .5 + m * .004; pos(i, [Math.cos(w) * ANNEAUX(k) + gauss(r) * .025, gauss(r) * .02, Math.sin(w) * ANNEAUX(k) + gauss(r) * .025]); }); return P; }
  N.forEach((n, i) => { const g = Math.max(0, CLES.indexOf(n.domaine)), dom = n.type === 'domaine', k = c[g] = (c[g] || 0) + 1, a0 = g / 8 * TAU;
    if (d === 'temps') { if (dom) pos(i, [0, (g + .5) / 8 * 2.5 - 1.25, 0]); return; }
    if (d === 'galaxies') { const R = rayonG(nb[g]), C = CENTRES[g]; if (dom) return pos(i, [C[0], C[1] + R * .85 + .08, C[2]]); const t = r() < .3 ? Math.abs(gauss(r)) * .35 : .12 + .88 * Math.sqrt(r()); return pos(i, surGalaxie(g, t, k % 2, R, r, .035 + .1 * r())); }
    if (d === 'ville') { const I = (k * 7) % 44, J = k % 9, z = (g + J * .01 - 3.5) * .3 + J * .031; return pos(i, dom ? [1.5, -.2, (g - 3.4) * .3] : [(I - 21.5) * .064, tour(I, g * 9 + J) - .29, z]); }
    if (d === 'arbre') { const C = COUR[g], R = dom ? 0 : .3 * Math.cbrt(r()), y = 1 - 2 * r(), q = Math.sqrt(1 - y * y), a = r() * TAU; return pos(i, [C[0] + Math.cos(a) * q * R, C[1] + (dom ? .3 : y * R * .85), C[2] + Math.sin(a) * q * R]); }
    if (d === 'montagnes') { const x = dom ? 1.5 : (r() - .5) * 2.9; return pos(i, [x, pic(x, g) * (1 + .5 * Math.sin(g)) + g * .05 - .35, (3.5 - g) * .27]); }
    if (d === 'reseau') { const w = (g + (dom ? .5 : .05 + .9 * r())) / 8 * TAU, R = dom ? 1.26 : 1; return pos(i, [Math.cos(w) * R, Math.sin(w) * R, 0]); }
    if (d === 'cellules') { const C = CEL[g], R = C[2] * .8 * Math.sqrt(r()), a = r() * TAU; return pos(i, dom ? [C[0], C[1] + C[2] * .9, 0] : [C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R, gauss(r) * .06]); }
    if (d === 'sens') { const C = TACHES[g]; return pos(i, dom ? [C[0], C[1] + .3, 0] : [C[0] + gauss(r) * .3, C[1] + gauss(r) * .26, gauss(r) * .08]); }
    if (d === 'corps') return pos(i, dom ? (g < 4 ? sur(MEMBRES[g], .62) : g < 6 ? [g === 4 ? .17 : -.17, .22, .06] : g === 6 ? [0, .62, -.05] : [0, -.1, -.06]) : dansCorps(g, r, false));
    if (d === 'planete') return pos(i, (dom ? GRAINES[g] : surPlanete(g, r)).map((x) => x * (dom ? 1.03 : .99 + .09 * r())));
    if (d === 'galaxie') { const t = dom ? .62 : Math.pow(r(), .75), b = bras(g, t), e = dom ? 0 : .04 + .07 * t; return pos(i, [b[0] + gauss(r) * e, gauss(r) * e * .5, b[2] + gauss(r) * e]); }
    if (dom) return pos(i, [Math.cos(a0) * 1.36, .02, Math.sin(a0) * 1.36]); const R = .04 + Math.sqrt(k) * .021, b = k * OR; pos(i, [Math.cos(a0) * 1.36 + Math.cos(b) * R, .04 + chaleur[i] * .3, Math.sin(a0) * 1.36 + Math.sin(b) * R]); });
  return P;
}

// fibres courbes entre régions, en faisceaux
export function fibres(R, CLES, n, r) {
  const S = 22, p = new Float32Array(n * (S - 1) * 6), reg = new Float32Array(n * (S - 1) * 2), s = new Float32Array(n * (S - 1) * 4); let o = 0;
  for (let f = 0; f < n; f++) { const g = f % 8; let h = Math.floor(r() * 8); if (h === g) h = (h + 3) % 8; const A = R[CLES[g]], B = R[CLES[h]], j = (X) => X.p.map((v) => v + gauss(r) * X.r * .8), a = j(A), b = j(B), m = [(a[0] + b[0]) * .28 + gauss(r) * .05, Math.max(a[1], b[1]) * .55 + .08 + gauss(r) * .07, (a[2] + b[2]) * .42], ph = r(); let av = null;
    for (let i = 0; i < S; i++) { const t = i / (S - 1), q = [0, 1, 2].map((k) => (1 - t) ** 3 * a[k] + 3 * t * (1 - t) ** 2 * (a[k] * .45 + m[k] * .55) + 3 * t * t * (1 - t) * (b[k] * .45 + m[k] * .55) + t ** 3 * b[k]); if (av) { p.set([...av, ...q], o * 6); reg.set([t < .5 ? g : h, t < .5 ? g : h], o * 2); s.set([t - 1 / (S - 1), ph, t, ph], o * 4); o++; } av = q; } }
  return { p, r: reg, s };
}
