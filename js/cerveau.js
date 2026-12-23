// Le cerveau 3D : surface en particules éclairée comme une IRM d'activité, souvenirs, liens et influx.
import * as T from '../vendor/three.module.min.js';
import { EffectComposer } from '../vendor/post/EffectComposer.js';
import { RenderPass } from '../vendor/post/RenderPass.js';
import { UnrealBloomPass } from '../vendor/post/UnrealBloomPass.js';
import { OutputPass } from '../vendor/post/OutputPass.js';
import { ShaderPass } from '../vendor/post/ShaderPass.js';
import { formeCoque, formeNoeuds, fibres, rayonG } from './formes.js';

// Chaque domaine occupe la zone du cerveau qui lui ressemble.
export const REGIONS = {
  orvok: { p: [-.27, .2, .58], r: .3, lieu: 'Lobe frontal gauche', role: 'décider et construire' },
  business: { p: [.27, .24, .6], r: .2, lieu: 'Lobe frontal droit', role: 'planifier' },
  cours: { p: [-.42, -.12, .06], r: .28, lieu: 'Lobe temporal gauche', role: 'apprendre et retenir' },
  musique: { p: [.43, -.1, .1], r: .2, lieu: 'Cortex auditif', role: 'écouter et composer' },
  resell: { p: [-.27, .42, -.2], r: .2, lieu: 'Lobe pariétal gauche', role: 'compter' },
  recherche: { p: [.27, .42, -.18], r: .2, lieu: 'Lobe pariétal droit', role: 'explorer' },
  creation: { p: [.26, .1, -.62], r: .3, lieu: 'Cortex visuel', role: 'imaginer et monter' },
  systeme: { p: [0, -.4, -.56], r: .22, lieu: 'Cervelet', role: 'automatiser' },
};
const CLES = Object.keys(REGIONS);
// Une palette donne sa couleur à chaque région, l'échelle de chaleur et l'accent de l'interface.
export const PALETTES = {
  spectre: { nom: 'Spectrum', a: '#7cc7ff', c: ['#4fb39a', '#5bb8f0', '#5b78f5', '#6fe08a', '#f0b45b', '#f07f9a', '#b06bf5', '#6f9ff5'], r: ['#1b2050', '#3d3aa8', '#5b78f5', '#5bb8f0', '#dff3ff'] },
  mono: { nom: 'Mono', a: '#e8ebf2', c: ['#ffffff', '#dfe4ee', '#b9c3d6', '#cfd6e4', '#eef1f7', '#a8b4ca', '#c3cbdb', '#8f9bb1'], r: ['#15181f', '#3c4352', '#7f8a9e', '#c9d0dd', '#ffffff'] },
  aurore: { nom: 'Aurora', a: '#4ff0b0', c: ['#4ff0b0', '#b8f56a', '#3fb8ff', '#8f7bff', '#2fe0c8', '#5ce1ff', '#c76bff', '#7fc7b5'], r: ['#0c1f3a', '#164f73', '#1fa58f', '#6cf0a0', '#eaffc9'] },
  or: { nom: 'Gold', a: '#f2c14e', c: ['#f2c14e', '#ffe9b0', '#d08c3a', '#f5a86b', '#fff3cf', '#e2b36a', '#b8743a', '#bda98a'], r: ['#1f1609', '#5a3b12', '#b0772a', '#f2c14e', '#fff6dc'] },
  glace: { nom: 'Ice', a: '#7cc4ff', c: ['#a9dcff', '#ffffff', '#5b9dff', '#93b5ff', '#7fe3ff', '#c5f1ff', '#7a86ff', '#9fb4cc'], r: ['#0d1836', '#1e3f86', '#3f86e0', '#8fd0ff', '#f2fbff'] },
  braise: { nom: 'Ember', a: '#ff6a3d', c: ['#ff5a1f', '#ffb347', '#e0355f', '#ff7f6e', '#ffd98a', '#ff934f', '#b5305f', '#c98a6b'], r: ['#2a0d1c', '#6e1836', '#c9343f', '#ff7a33', '#ffe3ad'] },
  acide: { nom: 'Acid', a: '#c8ff2e', c: ['#c8ff2e', '#fff04a', '#28f0ff', '#ff3df0', '#5bff6a', '#3dffd0', '#8a4dff', '#b8c76a'], r: ['#1a0f3d', '#5a1fa8', '#e02fd0', '#8dff3d', '#f6ffc2'] },
};
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h * 12) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
export function paletteLibre(hex) { // le thème « Custom » : toute une palette à partir d'une seule couleur
  const [R, G, B] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255), M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m, h = !d ? 0 : (M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4) / 6, sat = Math.max(.35, d ? d / (1 - Math.abs(M + m - 1) || 1) : 0);
  PALETTES.libre = { nom: 'Custom', a: hex, c: [0, .06, -.07, .12, -.13, .18, -.2, .03].map((o, i) => hsl((h + o + 1) % 1, Math.min(1, sat), .58 + (i % 3) * .08)), r: [.12, .28, .48, .66, .92].map((l) => hsl(h, Math.min(1, sat), l)) };
}
let teinte = PALETTES.spectre; const hexa = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const RAMPE = `uniform vec3 uR[5];vec3 rampe(float t){t=clamp(t,0.,.9999)*4.;return t<1.?mix(uR[0],uR[1],t):t<2.?mix(uR[1],uR[2],t-1.):t<3.?mix(uR[2],uR[3],t-2.):mix(uR[3],uR[4],t-3.);}`;
export function rampeCss(t) {
  const s = teinte.r.map(hexa), x = Math.max(0, Math.min(.9999, t)) * 4, i = x | 0, f = x - i;
  return `rgb(${s[i].map((v, k) => Math.round(v + (s[i + 1][k] - v) * f)).join(',')})`;
}
export const couleurDe = (d) => teinte.c[CLES.indexOf(d)] || teinte.c[7];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let graine = 7; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };

// bruit de valeur 3D
const h3 = (x, y, z) => { let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function bruit(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
function surface(dx, dy, dz, cote) { // un hémisphère : ellipsoïde plissé, face interne plate, dessous aplati
  const g = bruit(dx * 2.1 + 9 * cote, dy * 2.1, dz * 2.1) * .9;
  const pli = Math.abs(bruit(dx * 5.4 + g * 2.2 + 20 * cote, dy * 5.4 + g * 1.4, dz * 6.2 - g * 1.7)); // 0 = sillon
  const scissure = Math.abs(dy + .12 - .42 * (dz - .35)) + (dz > .75 || dz < -.45 ? 1 : 0), relief = Math.min(1, Math.pow(Math.min(pli * 3.4, .25 + scissure * 7), 1.4)), R = 1 - .085 * (1 - relief);
  let x = dx * .53 * R * (1 - .13 * dz), y = dy * .6 * R, z = dz * .9 * R;
  if (y < 0) y *= .62 + .16 * Math.max(0, 1 - Math.abs(dz - .1) * 1.7) * Math.min(1, Math.abs(dx) * 2);
  y += .06 - .1 * dz * dz * (dz < 0 ? .7 : .4);
  x = cote * Math.max(.022, cote * x + .06);
  const trait = Math.exp(-Math.pow((Math.min(pli, scissure * 1.6) - .1) * 15, 2)); // le bord des sillons dessine les circonvolutions
  return [x, y, z, .2 * relief + .8 * trait];
}
function pointsCerveau(N) {
  const pos = [], nor = [], rel = [], or = Math.PI * (3 - Math.sqrt(5));
  for (const c of [-1, 1]) for (let i = 0; i < N; i++) {
    const y = 1 - 2 * alea(), r = Math.sqrt(1 - y * y), a = alea() * 6.28319, dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    if (c * dx < -.12 && alea() > .25) continue;
    const s = surface(dx, y, dz, c); if (alea() > .3 + s[3] * .8) continue;
    pos.push(s[0], s[1], s[2]); nor.push(dx, y, dz); rel.push(s[3]);
  }
  for (let i = 0, M = N * .09; i < M; i++) { // cervelet, strié
    const y = 1 - 2 * (i + .5) / M, r = Math.sqrt(1 - y * y), a = i * or, dx = Math.cos(a) * r, dz = Math.sin(a) * r, st = .5 + .5 * Math.sin(y * 46);
    if (st < .2) continue; const R = 1 - .06 * (1 - st);
    pos.push(dx * .37 * R, y * .19 * R - .4, dz * .26 * R - .56); nor.push(dx, y, dz); rel.push(st);
  }
  const tete = rel.length; // la suite : tronc, moelle colorée par dossier, nerfs
  const ZM = (t) => -.2 + .07 * Math.sin(t * 8.5 + .4) - .05 * t; // la moelle ondule, vue de profil
  for (let i = 0, M = N * .2; i < M; i++) {
    const t = Math.pow(alea(), .85), a = alea() * 6.28319, q = Math.round(t * 62) / 62;
    if (alea() < .3 && t > .33) { const l = Math.pow(alea(), 1.5) * .42 * Math.min(1, (t - .3) * 4), z = ZM(q); pos.push((alea() - .5) * .1 * (1 + l * 5), -.28 - q * 1.42 - l * l * .9 - l * .12, z - .05 - l); nor.push(0, 0, -1); rel.push(.5 * Math.max(.1, 1 - l * 2.3)); continue; }
    const r = t < .34 ? .135 - .1 * t : .083 - .012 * Math.sin(t * 7), y = -.28 - (t < .34 ? t : q) * 1.42 + (alea() - .5) * .008; pos.push(Math.cos(a) * r, y, ZM(t) + Math.sin(a) * r); nor.push(Math.cos(a), 0, Math.sin(a)); rel.push(t < .34 ? .4 : .85); }
  return { pos, nor, rel, tete };
}

export class Cerveau {
  constructor(toile, etiquettes, { survol, clic }) {
    Object.assign(this, { toile, etiquettes, survol, clic, t: 0, disposition: 'cerveau', filtre: null, choisi: null, noeuds: [], index: new Map(), onde: 0, activite: 0, actifCible: 0, gris: 0, grisCible: 0, warp: 0, equipe: [], avecEquipe: false, ech: new T.Vector3(1, 1, 1), echBut: new T.Vector3(1, 1, 1), noms1: true, liens1: true, lum: 1, vit: 1 });
    this.reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.r = new T.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' });
    this.r.setClearColor(0x000000, 1); this.r.toneMapping = T.NoToneMapping;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1, .05, 60);
    this.vue = { yaw: -.95, pitch: .22, dist: 3.6, c: new T.Vector3(0, 0, 0), dx: 0, dy: 0 };
    this.but = { yaw: -.95, pitch: .22, dist: 3.6, c: new T.Vector3(0, 0, 0), dx: 0, dy: 0 };
    this.comp = new EffectComposer(this.r); this.comp.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new T.Vector2(2, 2), .5, .55, .22); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.fin = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uW: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uT,uW;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
      void main(){vec2 d=v-.5;float r=dot(d,d),a=.0012*r*4.+uW*.02;vec3 c=vec3(0.);if(uW>.01){float j=h(v);for(int i=0;i<12;i++){float k=1.-uW*.34*(float(i)+j)/12.;c+=vec3(texture2D(tDiffuse,.5+d*k*(1.+a)).r,texture2D(tDiffuse,.5+d*k).g,texture2D(tDiffuse,.5+d*k*(1.-a)).b);}c*=(1.+uW*.5)/12.;}else c=vec3(texture2D(tDiffuse,.5+d*(1.+a)).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,.5+d*(1.-a)).b);
      c*=1.-.45*smoothstep(.2,.7,r);c+=(h(v+.37)-.5)*.022;gl_FragColor=vec4(c,1.);}` }); this.comp.addPass(this.fin);
    this.construireSurface(); this.gestes(); this.taille(); addEventListener('resize', () => this.taille());
    this.horloge = performance.now(); this.boucle = this.boucle.bind(this); requestAnimationFrame(this.boucle);
  }
  taille() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, w * h > 2.2e6 ? 1.4 : 1.8);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
    this.cam.aspect = w / h; this.L = w; this.H = h; this.u?.uPx && (this.u.uPx.value = h * pr / 900);
  }
  construireSurface() {
    const { pos, nor, rel, tete } = pointsCerveau(this.L < 760 || innerWidth < 760 ? 45000 : 115000), g = new T.BufferGeometry(), n = rel.length, reg = new Float32Array(n), rnd = new Float32Array(n), al = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { // chaque particule prend la couleur d'une région proche, mélangée aux frontières
      const w = CLES.map((k) => { const p = REGIONS[k].p, d = (pos[i * 3] - p[0]) ** 2 + (pos[i * 3 + 1] - p[1]) ** 2 + (pos[i * 3 + 2] - p[2]) ** 2; return Math.exp(-d * 15); }); let x = alea() * w.reduce((a, b) => a + b, 0), k = 0; while (k < 7 && (x -= w[k]) > 0) k++; if (i >= tete) { const t = (-pos[i * 3 + 1] - .28) / 1.42; k = t < .28 ? 7 : [3, 2, 6, 6, 0, 1, 1, 7][Math.min(7, Math.floor((t - .28) * 11.2))]; } reg[i] = k; rnd[i] = alea();
      const a = alea() * 6.28, b = Math.acos(2 * alea() - 1), r = 2.5 + alea() * 5; al[i * 3] = Math.sin(b) * Math.cos(a) * r; al[i * 3 + 1] = Math.cos(b) * r; al[i * 3 + 2] = Math.sin(b) * Math.sin(a) * r;
    }
    this.base = { pos: new Float32Array(pos), reg, rnd, rel }; this.coques = { cerveau: this.base.pos };
    g.setAttribute('position', new T.BufferAttribute(this.base.pos.slice(), 3)); g.setAttribute('aVers', new T.BufferAttribute(this.base.pos.slice(), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aRel', new T.Float32BufferAttribute(rel, 1)); g.setAttribute('aLoin', new T.BufferAttribute(al, 3)); g.setAttribute('aReg', new T.BufferAttribute(reg, 1)); g.setAttribute('aRnd', new T.BufferAttribute(rnd, 1));
    this.u = { uT: { value: 0 }, uNe: { value: 0 }, uM: { value: 1 }, uFace: { value: 1 }, uSph: { value: 0 }, uGain: { value: 1 }, uLum: { value: 1 }, uPx: { value: innerHeight / 900 }, uOnde: { value: -1 }, uGris: { value: 0 }, uH: { value: CLES.map(() => 0) }, uF: { value: -1 }, uFond: { value: 1 }, uCourbe: { value: 1 }, uGros: { value: 1 }, uFil: { value: 1 }, uPart: { value: CLES.map(() => 1) }, uCol: { value: CLES.map(() => new T.Vector3()) }, uR: { value: Array.from({ length: 5 }, () => new T.Vector3()) } }; this.teindre('spectre');
    this.coque = new T.Points(g, new T.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aRel,aReg,aRnd;attribute vec3 aLoin,aVers;uniform float uT,uNe,uM,uFace,uSph,uGain,uPx,uOnde,uH[8],uF,uLum,uPart[8];uniform vec3 uCol[8];varying float vA,vB;varying vec3 vC;
      void main(){float k=clamp(uNe*1.7-length(position)*.7,0.,1.);k=1.-pow(1.-k,4.);float q=clamp(uM*1.5-aRnd*.5,0.,1.);q=q*q*(3.-2.*q);float s=sin(q*3.14159);
      vec3 p=mix(position,aVers,q);float a=s*(.9+aRnd*1.3);p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p*=1.+s*(aRnd-.25)*.9;p+=.004*sin(uT*1.3+aRnd*60.+p.yzx*9.);p=mix(aLoin,p,k);
      vec4 m=modelViewMatrix*vec4(p,1.);vec3 v=normalize(-m.xyz),n=normalize(normalMatrix*mix(normal,normalize(p+1e-4),uSph));float f=dot(n,v),bord=pow(1.-abs(f),1.7);
      int i=int(aReg+.5);float h=uH[i]*((uF<0.||abs(uF-aReg)<.5)?1.:.1),seul=(uF<0.||abs(uF-aReg)<.5)?1.:.3;float o=uOnde<0.?0.:exp(-pow((length(p-vec3(0.,-.3,-.2))-uOnde)*9.,2.));
      float et=step(.985,aRnd)*pow(.5+.5*sin(uT*(1.+fract(aRnd*917.)*3.)+aRnd*5000.),8.);float rel=.05+.95*pow(aRel,1.3);
      float face=(.4+.6*bord)*rel*(f<0.?.12:1.);vB=clamp(et+o*.45+h*.12,0.,1.);vC=uCol[i];
      vA=(mix(.24,face,uFace)*(.52+.75*h)+o*.35*rel+et*.55+s*.12)*mix(.25,1.,k)*seul*uGain*uLum*smoothstep(0.,.04,uPart[i]-aRnd*.999);
      gl_PointSize=uPx*(3.3+1.8*aRel*uFace+1.8*h+et*7.)/-m.z;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying float vA,vB;varying vec3 vC;uniform float uGris;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;vec3 c=mix(vC,vec3(1.),vB*.7);gl_FragColor=vec4(c*2.3,vA*smoothstep(.5,.1,d)*(1.-uGris));}`,
    })); this.coque.frustumCulled = false; this.scene.add(this.coque);
    // faisceaux : les fibres qui relient les régions, comme sur une IRM de diffusion
    const F = fibres(REGIONS, CLES, this.L < 760 ? 260 : 620, alea), fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(F.p, 3)); fg.setAttribute('aReg', new T.BufferAttribute(F.r, 1)); fg.setAttribute('aS', new T.BufferAttribute(F.s, 2)); this.uFib = { value: 1 };
    this.fib = new T.LineSegments(fg, new T.ShaderMaterial({ uniforms: { ...this.u, uFib: this.uFib }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aReg;attribute vec2 aS;uniform float uT,uFib,uNe,uF,uLum;uniform vec3 uCol[8];varying float vA;varying vec3 vC;void main(){float t=fract(uT*.16+aS.y*13.);float p=exp(-pow((aS.x-t*1.3+.15)*13.,2.));vC=mix(uCol[int(aReg+.5)],vec3(1.),p*.5);vA=(.012+p*.2)*uFib*uLum*smoothstep(.7,1.1,uNe)*((uF<0.||abs(uF-aReg)<.5)?1.:.12);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float vA;varying vec3 vC;uniform float uGris;void main(){gl_FragColor=vec4(vC*1.6,vA*(1.-uGris));}` })); this.fib.frustumCulled = false; this.scene.add(this.fib);
    // étoiles lointaines
    const E = 2600, ep = new Float32Array(E * 3), er = new Float32Array(E); for (let i = 0; i < E; i++) { const a = alea() * 6.283, b = Math.acos(2 * alea() - 1), r = 9 + alea() * 22; ep[i * 3] = Math.sin(b) * Math.cos(a) * r; ep[i * 3 + 1] = Math.cos(b) * r; ep[i * 3 + 2] = Math.sin(b) * Math.sin(a) * r; er[i] = alea(); }
    const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); eg.setAttribute('aRnd', new T.BufferAttribute(er, 1));
    this.etoiles = new T.Points(eg, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float aRnd;uniform float uT,uPx,uFond;varying float vA;void main(){vA=uFond*(.12+.5*pow(aRnd,5.))*(.7+.3*sin(uT*(.4+aRnd)+aRnd*90.));gl_PointSize=uPx*(1.3+2.1*pow(aRnd,7.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vA;uniform float uGris;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.75,.82,1.),vA*smoothstep(.5,.1,d)*(1.-uGris));}' })); this.etoiles.frustumCulled = false; this.scene.add(this.etoiles);
    // comètes : une pensée qui voyage de souvenir en souvenir
    this.NC = this.L < 760 ? 26 : 64; this.TR = 22; const cg = new T.BufferGeometry(), M = this.NC * this.TR; this.cp = new Float32Array(M * 3); this.cr = new Float32Array(M); cg.setAttribute('position', new T.BufferAttribute(this.cp, 3)); cg.setAttribute('aReg', new T.BufferAttribute(this.cr, 1)); cg.setAttribute('aQ', new T.BufferAttribute(Float32Array.from({ length: M }, (_, i) => 1 - (i % this.TR) / this.TR), 1)); this.cometes = Array.from({ length: this.NC }, () => ({ l: -1, t: 2, v: 1 }));
    this.com = new T.Points(cg, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute float aReg,aQ;uniform float uPx,uNe,uLum;uniform vec3 uCol[8];varying float vA;varying vec3 vC;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vC=mix(uCol[int(aReg+.5)],vec3(1.),aQ*aQ*.65);vA=aQ*aQ*.75*uLum*smoothstep(1.,1.2,uNe);gl_PointSize=uPx*(2.+aQ*8.)/-m.z;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vA;varying vec3 vC;uniform float uGris;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*2.2,vA*smoothstep(.5,0.,d)*(1.-uGris));}' })); this.com.frustumCulled = false; this.scene.add(this.com);
  }
  teindre(k) { teinte = PALETTES[k] || PALETTES.spectre; const lin = (h) => hexa(h).map((x) => Math.pow(x / 255, 2.2)); teinte.c.forEach((h, i) => this.u.uCol.value[i].set(...lin(h))); teinte.r.forEach((h, i) => this.u.uR.value[i].set(...hexa(h).map((x) => x / 255))); document.documentElement.style.setProperty('--chaud', teinte.a); CLES.forEach((k, i) => document.documentElement.style.setProperty('--r-' + k, teinte.c[i])); teinte.r.forEach((c, i) => document.documentElement.style.setProperty('--h' + i, c)); if (!this.reduit) this.warp = Math.max(this.warp, .35); }
  majCometes(dt) {
    if (!this.vl?.length || this.reduit || this.morph < 1) { this.com.visible = false; return; } this.com.visible = true; const P = this.pos;
    this.cometes.forEach((c, k) => { c.t += dt * c.v * this.vit * (1 + this.activite); if (c.t > 1.45) { let l = 0; for (let e = 0; e < 5; e++) { l = Math.random() * this.vl.length | 0; if (this.iF[l * 3] > .3 && this.iF[l * 3 + 2] >= 1) break; } c.l = l; c.t = -Math.random() * .5; c.v = .35 + Math.random() * .5; }
      const l = this.vl[c.l] || this.vl[0], a = this.index.get(l.a) * 3, b = this.index.get(l.b) * 3, r = CLES.indexOf(this.noeuds[a / 3].domaine), d = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), kc = this.u.uCourbe.value, q = 1 - .45 * Math.min(.75, d * .9) * kc, up = .06 * Math.min(.75, d * .9) * kc;
      for (let j = 0; j < this.TR; j++) { const o = k * this.TR + j, t = Math.max(0, Math.min(1, c.t - j * .02)), cache = c.t - j * .02 < 0 || c.t - j * .02 > 1; this.cr[o] = r < 0 ? 7 : r; for (let x = 0; x < 3; x++) { const m = (P[a + x] + P[b + x]) * .5 * q + (x === 1 ? up : 0); this.cp[o * 3 + x] = cache ? 99 : (1 - t) * (1 - t) * P[a + x] + 2 * t * (1 - t) * m + t * t * P[b + x]; } } });
    this.com.geometry.attributes.position.needsUpdate = this.com.geometry.attributes.aReg.needsUpdate = true;
  }
  charger({ noeuds, liens }) {
    const avant = this.index, vieux = this.pos; this.noeuds = noeuds; this.liens = liens; this.index = new Map(noeuds.map((n, i) => [n.id, i]));
    const N = noeuds.length, t = Date.now(); graine = 11;
    this.degre = new Float32Array(N); this.voisins = noeuds.map(() => []);
    for (const l of liens) { const a = this.index.get(l.a), b = this.index.get(l.b); if (a == null || b == null) continue; this.degre[a]++; this.degre[b]++; this.voisins[a].push(b); this.voisins[b].push(a); }
    this.chaleur = new Float32Array(noeuds.map((n) => ['domaine', 'groupe'].includes(n.type) ? .35 : Math.exp(-(t - n.maj) / 86400000 / 16)));
    const act = Object.fromEntries(CLES.map((k) => [k, 0])); noeuds.forEach((n, i) => { if (n.type !== 'domaine') act[n.domaine] += this.chaleur[i]; });
    this.chaleurs = act; const mx = Math.max(1, ...Object.values(act)); this.chaud = CLES.map((k) => Math.pow(act[k] / mx, .55) * .8);
    this.nb = CLES.map((k) => noeuds.filter((n) => n.domaine === k && !['domaine', 'groupe'].includes(n.type)).length); if (this.coques) delete this.coques.galaxies; this.places = {}; this.pos = new Float32Array(N * 3); this.de = new Float32Array(N * 3); this.vers = this.placer(this.disposition); this.pos.set(this.vers); this.de.set(this.vers); this.morph = 1;
    if (vieux) noeuds.forEach((n, i) => { const j = avant.get(n.id); if (j != null) for (let k = 0; k < 3; k++) this.de[i * 3 + k] = vieux[j * 3 + k]; }), this.morph = 0;

    if (this.pts) { this.scene.remove(this.pts, this.fils); this.pts.geometry.dispose(); this.fils.geometry.dispose(); }
    const g = new T.BufferGeometry(); this.eclat = new Float32Array(N); this.voile = new Float32Array(N).fill(1); this.tailles = new Float32Array(noeuds.map((n, i) => n.type === 'domaine' ? .001 : n.type === 'groupe' || n.type === 'projet' ? 10 : 4.4 + Math.min(5, this.degre[i] * .3)));
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('aT', new T.BufferAttribute(this.tailles, 1)); g.setAttribute('aC', new T.BufferAttribute(this.chaleur, 1)); g.setAttribute('aE', new T.BufferAttribute(this.eclat, 1)); g.setAttribute('aV', new T.BufferAttribute(this.voile, 1)); g.setAttribute('aReg', new T.BufferAttribute(Float32Array.from(noeuds, (n) => Math.max(0, CLES.indexOf(n.domaine))), 1));
    this.pts = new T.Points(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute float aT,aC,aE,aV,aReg;uniform float uPx,uNe,uT,uGros;uniform vec3 uCol[8];varying float vC,vE,vV;varying vec3 vK;void main(){vK=uCol[int(aReg+.5)];vec4 m=modelViewMatrix*vec4(position,1.);vC=aC;vE=aE;vV=aV*smoothstep(.45,1.,uNe);gl_PointSize=uPx*aT*uGros*(1.+aE*1.7)*3.1/-m.z*mix(.55,1.,aV);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying float vC,vE,vV;varying vec3 vK;uniform float uGris;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float c=smoothstep(.42,.3,d),an=smoothstep(.12,0.,abs(d-.78))*(.16+vE);vec3 k=mix(vK,vec3(1.),clamp(.12+vC*.3+vE*.6+c*.25,0.,1.));gl_FragColor=vec4(k*2.2,(c*(.62+.38*vC)+an*vE+exp(-d*3.2)*.5)*vV*(1.-uGris));}` }));
    this.pts.frustumCulled = false; this.scene.add(this.pts);

    this.vl = liens.filter((l) => l.genre !== 'tronc' && this.index.has(l.a) && this.index.has(l.b)); const M = this.vl.length, S = 18, lg = new T.InstancedBufferGeometry();
    lg.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: S }, (_, i) => [i / (S - 1), 0, 0]).flat(), 3)); lg.instanceCount = M;
    this.iA = new Float32Array(M * 3); this.iB = new Float32Array(M * 3); this.iF = new Float32Array(M * 3); this.iK = new Float32Array(M); this.vl.forEach((l, i) => { this.iF[i * 3] = { racine: .13, cite: .75, main: 1, sens: .18 + l.poids * .7 }[l.genre] ?? .2; this.iF[i * 3 + 1] = alea(); this.iK[i] = Math.max(0, CLES.indexOf(noeuds[this.index.get(l.a)].domaine)); this.iF[i * 3 + 2] = 1; });
    lg.setAttribute('iA', new T.InstancedBufferAttribute(this.iA, 3)); lg.setAttribute('iB', new T.InstancedBufferAttribute(this.iB, 3)); lg.setAttribute('iF', new T.InstancedBufferAttribute(this.iF, 3)); lg.setAttribute('iK', new T.InstancedBufferAttribute(this.iK, 1));
    this.fils = new T.Line(lg, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 iA,iB,iF;attribute float iK;uniform float uT,uNe,uCourbe;uniform vec3 uCol[8];varying float vP,vG;varying vec3 vF,vK;void main(){vK=uCol[int(iK+.5)];float t=position.x;vec3 m=(iA+iB)*.5;float l=distance(iA,iB);m=mix(m,m*.55+vec3(0.,.06,0.),clamp(l*.9,0.,.75)*uCourbe);vec3 p=mix(mix(iA,m,t),mix(m,iB,t),t);float tete=fract(uT*(.1+.12*iF.y)+iF.y*7.);vP=exp(-pow((t-tete*1.3+.15)*11.,2.));vF=iF;vG=smoothstep(.6,1.,uNe);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying float vP,vG;varying vec3 vF,vK;uniform float uGris,uFil;void main(){float a=vF.x*(.13+vP*.75);float s=max(0.,vF.z-1.);vec3 c=mix(vK,vec3(1.),min(1.,vP*.35+s*.4));gl_FragColor=vec4(c*1.7,(a*min(1.,vF.z)*uFil+s*(.3+vP))*vG*(1.-uGris));}` }));
    this.fils.frustumCulled = false; this.scene.add(this.fils); this.majFils(); this.voiler();
    this.noms(); return this;
  }
  noms() { // un petit nombre d'étiquettes, réutilisées
    this.etiquettes.textContent = ''; this.pool = Array.from({ length: 34 }, () => { const e = document.createElement('div'); e.className = 'nom'; this.etiquettes.append(e); return { e, i: -1 }; });
    this.reperes = this.noeuds.map((n, i) => i).filter((i) => this.noeuds[i].type === 'domaine');
    this.grands = this.noeuds.map((n, i) => i).filter((i) => this.noeuds[i].type !== 'domaine').sort((a, b) => this.degre[b] * (1 + this.chaleur[b]) - this.degre[a] * (1 + this.chaleur[a]));
  }
  placer(d) {
    if (this.places[d]) return this.places[d];
    const N = this.noeuds.length, P = new Float32Array(N * 3), pos = (i, x, y, z) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }, or = 2.399963;
    if (d === 'cerveau') { for (let i = 0; i < 20; i++) alea(); this.noeuds.forEach((n, i) => {
      const R = REGIONS[n.domaine] || REGIONS.systeme; if (n.type === 'domaine') return pos(i, ...R.p);
      const y = 1 - 2 * alea(), r = Math.sqrt(1 - y * y), a = alea() * 6.28319, rr = R.r * (.38 + .62 * Math.cbrt(alea())), s = n.domaine === 'systeme' ? [1.3, .55, .8] : [.72, .85, 1.12];
      let x = R.p[0] + Math.cos(a) * r * rr * s[0]; if (R.p[0] && Math.sign(x) !== Math.sign(R.p[0])) x = -x * .4; let Y = R.p[1] + y * rr * s[1], Z = R.p[2] + Math.sin(a) * r * rr * s[2]; if (n.domaine !== 'systeme') { const q = Math.hypot(x / .47, (Y - .06) / (Y < .06 ? .36 : .52), Z / .82); if (q > .97) { x *= .97 / q; Y = .06 + (Y - .06) * .97 / q; Z *= .97 / q; } } pos(i, x, Y, Z); }); }
    if (!['cerveau', 'nebuleuse'].includes(d) && !d.startsWith('dossier:')) { graine = 23; P.set(formeNoeuds(d, this.noeuds, CLES, this.chaleur, alea, this.nb, this.voisins, this.centreOrbite())); }
    if (d.startsWith('dossier:')) this.constellation(d.slice(8), P);
    if (d === 'nebuleuse') { // forces : répulsion entre tous, ressorts sur les liens
      const b = this.placer('cerveau'); for (let i = 0; i < N * 3; i++) P[i] = b[i] * 1.6; const V = new Float32Array(N * 3), L = this.liens.map((l) => [this.index.get(l.a), this.index.get(l.b), l.genre === 'racine' ? .5 : 1]).filter((l) => l[0] != null && l[1] != null), it = N > 1500 ? 26 : 70;
      for (let e = 0; e < it; e++) { const f = .0011 * (1 - e / it) + .0002;
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const x = P[i * 3] - P[j * 3], y = P[i * 3 + 1] - P[j * 3 + 1], z = P[i * 3 + 2] - P[j * 3 + 2], q = x * x + y * y + z * z + .004; if (q > .8) continue; const k = f / q; V[i * 3] += x * k; V[i * 3 + 1] += y * k; V[i * 3 + 2] += z * k; V[j * 3] -= x * k; V[j * 3 + 1] -= y * k; V[j * 3 + 2] -= z * k; }
        for (const [a, c, w] of L) for (let k = 0; k < 3; k++) { const q = (P[c * 3 + k] - P[a * 3 + k]) * .012 * w; V[a * 3 + k] += q; V[c * 3 + k] -= q; }
        for (let i = 0; i < N * 3; i++) { V[i] = Math.max(-.06, Math.min(.06, V[i] - P[i] * .004)); P[i] += V[i]; V[i] *= .82; } } }
    return this.places[d] = P;
  }
  centreOrbite() { const i = this.centre != null ? this.index.get(this.centre) : null; return i ?? this.noeuds.reduce((m, n, k) => (n.type !== 'domaine' && this.degre[k] > this.degre[m] ? k : m), this.noeuds.findIndex((n) => n.type !== 'domaine')); }
  centrer(id) { this.centre = id; delete this.places.orbites; if (this.disposition === 'orbites') { this.disposition = ''; this.disposer('orbites'); } }
  constellation(k, P) { // les notes d'un seul dossier, étalées comme un ciel
    const I = this.noeuds.map((n, i) => i).filter((i) => this.noeuds[i].domaine === k && this.noeuds[i].type !== 'domaine'), rang = new Map(I.map((i, j) => [i, j])), n = I.length, X = new Float32Array(n * 3), V = new Float32Array(n * 3); graine = 77;
    for (let j = 0; j < n; j++) { const a = j * 2.399963, q = Math.sqrt((j + .5) / n); X[j * 3] = Math.cos(a) * q * 1.35; X[j * 3 + 1] = Math.sin(a) * q * .95; X[j * 3 + 2] = (alea() - .5) * .8; }
    const L = this.liens.map((l) => [rang.get(this.index.get(l.a)), rang.get(this.index.get(l.b))]).filter((l) => l[0] != null && l[1] != null);
    for (let e = 0; e < 60; e++) { const f = .0042 * (1 - e / 60) / Math.sqrt(n / 60 + .3); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const x = X[i * 3] - X[j * 3], y = (X[i * 3 + 1] - X[j * 3 + 1]) * 1.5, q = x * x + y * y + .006; if (q > .5) continue; const m = f / q; V[i * 3] += x * m; V[i * 3 + 1] += y * m; V[j * 3] -= x * m; V[j * 3 + 1] -= y * m; } for (const [a, b] of L) for (let c = 0; c < 2; c++) { const q = (X[b * 3 + c] - X[a * 3 + c]) * .012; V[a * 3 + c] += q; V[b * 3 + c] -= q; } for (let i = 0; i < n * 3; i++) { X[i] += Math.max(-.05, Math.min(.05, V[i])); V[i] *= .6; X[i] = Math.max(-1.75, Math.min(1.75, X[i])); } }
    const b = this.pos; for (let i = 0; i < P.length; i++) P[i] = b[i]; I.forEach((i, j) => P.set(X.slice(j * 3, j * 3 + 3), i * 3)); this.noeuds.forEach((x, i) => { if (x.type === 'domaine') P.set([0, 9, 0], i * 3); }); }
  disposer(d) { if (d === this.disposition || !this.noeuds.length) return; this.disposition = d; this.vers = this.placer(d); this.de.set(this.pos); this.morph = 0; this.dossier = d.startsWith('dossier:') ? d.slice(8) : null; if (!this.dossier) this.former(d); else this.secouer(.12); this.voiler(); this.cadrer(); }
  former(d) { // la matière elle-même change de forme
    const g = this.coque.geometry, A = g.attributes, m = this.u.uM.value, R = this.base.rnd; if (m >= 1) A.position.array.set(A.aVers.array); else for (let i = 0; i < R.length; i++) { let q = Math.max(0, Math.min(1, m * 1.5 - R[i] * .5)); q = q * q * (3 - 2 * q); for (let k = i * 3; k < i * 3 + 3; k++) A.position.array[k] += (A.aVers.array[k] - A.position.array[k]) * q; }
    graine = 41; const ancres = CLES.map((k) => { const i = this.noeuds.findIndex((n) => n.type === 'domaine' && n.domaine === k); return i < 0 ? [0, 0, 0] : [...this.vers.slice(i * 3, i * 3 + 3)]; });
    A.aVers.array.set(this.coques[d] ||= formeCoque(d, this.base, ancres, alea, this.nb)); A.position.needsUpdate = A.aVers.needsUpdate = true; this.u.uM.value = 0; this.secouer(.2);
  }
  secouer(f = .6) { if (!this.reduit) this.warp = Math.max(this.warp, f); }
  cadrer() { const b = this.but; b.c.set(0, 0, 0); b.dist = this.recul({ cerveau: 3.6, corps: 5.7, planete: 5.7, nebuleuse: 5.6, galaxie: 5.3, regions: 6.7, temps: 6.3, galaxies: 5.3, spirale: 5, ville: 4.6, arbre: 4.9, montagnes: 4.9, orbites: 5.6, sens: 4.7, reseau: 5, cellules: 4.8, annees: 4.6 }[this.disposition] || 4.3); b.fixe = null; if (this.disposition === 'cerveau') { b.c.y = -.62; b.dist = this.recul(4.45); b.yaw = this.proche(-1.32); b.fixe = b.yaw; } b.pitch = { regions: .72, galaxie: .62, corps: .06, planete: .3, galaxies: .12, orbites: .55, annees: .7, ville: .42, montagnes: .34, spirale: .16, arbre: .08, sens: .05, reseau: .02, cellules: .02 }[this.disposition] ?? (this.dossier || this.disposition === 'cerveau' ? .06 : .12); if (this.dossier || ['galaxies', 'sens', 'reseau', 'cellules', 'montagnes', 'ville', 'arbre'].includes(this.disposition)) { b.yaw = this.proche({ montagnes: -.3, ville: .5 }[this.disposition] || 0); b.fixe = b.yaw; } if (this.disposition === 'corps') b.yaw = this.proche(.35); }
  recul(d) { return this.L < this.H ? d * Math.min(1.9, 1.05 * this.H / this.L * .62 + .3) : d; }
  decaler(x, y = 0) { this.but.dx = x; this.but.dy = y; }
  region(k) { // la caméra vole vers la zone
    this.filtre = k; this.u.uF.value = k ? CLES.indexOf(k) : -1; this.voiler();
    if (!k) return this.cadrer();
    const p = REGIONS[k].p; this.but.c.set(p[0] * .55, p[1] * .55, p[2] * .55); this.but.dist = this.recul(2.7); this.but.yaw = this.proche(Math.atan2(p[0] || .5, p[2] || -.1)); this.but.pitch = Math.max(-.25, Math.min(.65, p[1] * 1.1));
  }
  proche(y) { while (y - this.vue.yaw > Math.PI) y -= 2 * Math.PI; while (y - this.vue.yaw < -Math.PI) y += 2 * Math.PI; return y; }
  voiler() { if (!this.voile) return; const s = this.choisi, v = s != null ? new Set([s, ...this.voisins[s]]) : null; this.noeuds.forEach((n, i) => (this.voile[i] = v ? (v.has(i) ? 1 : .13) : this.filtre ? (n.domaine === this.filtre ? 1 : .15) : 1)); if (this.dossier) this.noeuds.forEach((n, i) => { if (n.domaine !== this.dossier || n.type === 'domaine') this.voile[i] = 0; }); if (this.date) this.noeuds.forEach((n, i) => { if (n.cree > this.date) this.voile[i] = 0; }); this.pts.geometry.attributes.aV.needsUpdate = true;
    this.vl.forEach((l, i) => { const a = this.index.get(l.a), b = this.index.get(l.b); this.iF[i * 3 + 2] = s != null ? (a === s || b === s ? 1.8 : .12) : this.filtre ? (this.noeuds[a].domaine === this.filtre || this.noeuds[b].domaine === this.filtre ? 1 : .1) : 1; if (this.voile[a] === 0 || this.voile[b] === 0 || (this.disposition !== 'cerveau' && (this.noeuds[a].type === 'domaine' || this.noeuds[b].type === 'domaine'))) this.iF[i * 3 + 2] = 0; }); this.fils.geometry.attributes.iF.needsUpdate = true; }
  choisir(id, voler = true) { const i = id == null ? null : this.index.get(id) ?? null; this.choisi = i; this.voiler(); if (i != null && voler) { const p = this.vers; this.but.c.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.but.dist = this.recul(1.75); this.eclat[i] = 1; if (this.dossier) this.but.c.x += .32; if (this.disposition === 'cerveau') this.but.yaw = this.proche(Math.atan2(p[i * 3], p[i * 3 + 2])); } }
  pensee(ids) { ids.slice(0, 60).forEach((id, k) => setTimeout(() => { const i = this.index.get(id); if (i != null) this.eclat[i] = 1.25; }, k * 70)); if (!this.reduit) this.onde = .001; }
  pousser(fin) { // « Watch it grow » : le cerveau se remplit dans l'ordre où tes notes sont nées
    const c = this.noeuds.filter((n) => n.type !== 'domaine').map((n) => n.cree).sort((a, b) => a - b); if (!c.length) return; this.pousse = { c, t: 0, vus: -1, fin }; }
  croitre(dt) { const p = this.pousse; if (!p) return; p.t += dt / 9; const k = Math.min(1, p.t), n = Math.max(1, Math.round(p.c.length * (k < 1 ? 1 - Math.pow(1 - k, 1.6) : 1))); if (n !== p.vus && (n - p.vus > 2 || k >= 1)) { p.vus = n; this.date = p.c[n - 1]; const v = CLES.map(() => 0); this.noeuds.forEach((x) => { if (x.type !== 'domaine' && x.cree <= this.date) v[CLES.indexOf(x.domaine)]++; }); CLES.forEach((d, i) => { const tot = this.noeuds.reduce((s, x) => s + (x.domaine === d && x.type !== 'domaine'), 0); this.u.uPart.value[i] = tot ? v[i] / tot * 1.05 : 1.05; }); this.voiler(); p.fin(this.date, n, false); } if (k >= 1) { this.date = null; this.pousse = null; CLES.forEach((d, i) => (this.u.uPart.value[i] = 1.05)); this.voiler(); p.fin(null, n, true); } }
  agent(actif) { this.actifCible = actif ? 1 : 0; }
  agents(l) { // étiquettes encadrées, reliées par un trait à la région où l'agent travaille
    if (!this.traits) { this.traits = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.traits.id = 'traits'; this.etiquettes.before(this.traits); this.cadres = document.createElement('div'); this.cadres.id = 'cadres'; this.etiquettes.after(this.cadres); }
    const vieux = this.equipe; this.equipe = l.map((a) => { const o = vieux.find((x) => x.id === a.id); const e = o?.e || document.createElement('button'), p = o?.p || document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.dataset.a = 'agentOuvrir'; e.dataset.id = a.id; e.className = 'cadre ' + (a.etat !== 'veille' ? 'cours' : a.actif ? '' : 'pause'); e.style.setProperty('--c', `var(--r-${a.domaine})`); p.style.stroke = `var(--r-${a.domaine})`; p.setAttribute('class', a.etat !== 'veille' ? 'cours' : ''); e.replaceChildren(Object.assign(document.createElement('b'), { textContent: a.nom }), Object.assign(document.createElement('span'), { textContent: a.etat !== 'veille' ? a.pas || 'au travail' : a.role })); if (!o) { this.cadres.append(e); this.traits.append(p); } return { ...a, e, p, x: o?.x, y: o?.y, cote: o?.cote }; });
    vieux.filter((o) => !this.equipe.some((a) => a.id === o.id)).forEach((o) => { o.e.remove(); o.p.remove(); });
  }
  placerCadres(dt) {
    const la = this.avecEquipe && this.L > 1000 && this.u.uNe.value > 1.1 && this.grisCible < .5 && this.choisi == null; this.cadres?.classList.toggle('la', la); this.traits?.classList.toggle('la', la); if (!la) return;
    const cx = this.L * (.5 + this.vue.dx), ec = Math.min(this.L * .235, 390), l = [];
    for (const a of this.equipe) { const i = this.reperes?.find((k) => this.noeuds[k].domaine === a.domaine), p = i != null && this.ecran(i); if (!p) continue; if (a.cote == null || Math.abs(p[0] - cx) > 46 && (a.bascule = (a.bascule || 0) + dt) > 1.5 && !(a.bascule = 0)) a.cote = p[0] < cx ? -1 : 1; a.ax = p[0]; a.ay = p[1]; l.push(a); }
    for (const c of [-1, 1]) { const g = l.filter((a) => a.cote === c).sort((a, b) => Math.abs(a.ax - cx) - Math.abs(b.ax - cx)); while (g.length > 5) g.shift().cote = -c; } // jamais plus de cinq d'un côté
    for (const c of [-1, 1]) { const g = l.filter((a) => a.cote === c).sort((a, b) => a.ay - b.ay || a.ordre - b.ordre), pas = 58, h0 = c < 0 ? 190 : 240, h1 = this.H - 190; let y = -1e9; g.forEach((a) => { a.vy = y = Math.max(Math.max(h0 - 6, a.ay - 40), y + pas, h0); }); const trop = (g.at(-1)?.vy || 0) - h1; if (trop > 0) for (let k = g.length - 1, lim = h1; k >= 0; k--, lim -= pas) g[k].vy = Math.min(g[k].vy, lim); }
    const e = 1 - Math.exp(-dt * 5); for (const a of l) { const vx = cx + a.cote * ec; a.x = a.x == null ? vx : a.x + (vx - a.x) * e; a.y = a.y == null ? a.vy : a.y + (a.vy - a.y) * e; a.e.style.transform = `translate3d(${a.x}px,${a.y}px,0) translate(${a.cote < 0 ? '-100%' : '0'},-50%)`; const cou = a.x - a.cote * 26; a.p.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}H${cou.toFixed(1)}L${a.ax.toFixed(1)} ${a.ay.toFixed(1)}`); }
  }
  majFils() { this.vl.forEach((l, i) => { const a = this.index.get(l.a) * 3, b = this.index.get(l.b) * 3; for (let k = 0; k < 3; k++) { this.iA[i * 3 + k] = this.pos[a + k]; this.iB[i * 3 + k] = this.pos[b + k]; } }); this.fils.geometry.attributes.iA.needsUpdate = this.fils.geometry.attributes.iB.needsUpdate = true; }
  gestes() {
    const c = this.toile, d = new Map(); let bouge = 0, ecart = 0;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); d.set(e.pointerId, [e.clientX, e.clientY]); bouge = 0; });
    c.addEventListener('pointermove', (e) => { this.souris = [e.clientX, e.clientY]; const p = d.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; bouge += Math.abs(dx) + Math.abs(dy); d.set(e.pointerId, [e.clientX, e.clientY]);
      if (d.size === 2) { const [a, b] = [...d.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) this.zoom(ecart / n); ecart = n; return; } this.but.yaw -= dx * .0052; this.but.pitch = Math.max(-1.4, Math.min(1.4, this.but.pitch + dy * .0045)); this.touche = performance.now(); });
    const fin = (e) => { d.delete(e.pointerId); ecart = 0; if (e.type === 'pointerup' && bouge < 6) this.clic(this.viser(e.clientX, e.clientY, 20), e); }; c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('pointerleave', () => { this.souris = null; });
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0011)); }, { passive: false });
  }
  zoom(f) { this.but.dist = Math.max(.5, Math.min(11, this.but.dist * f)); this.touche = performance.now(); }
  ecran(i, v = this._v ||= new T.Vector3()) { v.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]).multiply(this.ech).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * this.L, (1 - v.y) / 2 * this.H, v.z]; }
  viser(x, y, r = 14) { let m = null, md = r; for (let i = 0; i < this.noeuds.length; i++) { if (this.voile[i] < .5) continue; const e = this.ecran(i); if (!e) continue; const d = Math.hypot(e[0] - x, e[1] - y) - this.tailles[i] * .4; if (d < md) { md = d; m = i; } } return m == null ? null : this.noeuds[m]; }
  boucle(t) {
    requestAnimationFrame(this.boucle);
    if (this.grisCible > .9 && (this.saut = !this.saut)) return; // à l'arrière-plan : deux fois moins d'images
    if (this.pause && this.gris > .985) { this.horloge = t; return; }
    const dt = Math.min(.05, (t - this.horloge) / 1000); this.horloge = t; this.t += dt; const e = 1 - Math.exp(-dt * 3.4), v = this.vue, b = this.but;
    this.activite += (this.actifCible - this.activite) * e; this.gris += (this.grisCible - this.gris) * e;
    if (!this.reduit && t - (this.touche || 0) > 2500 && this.choisi == null) { if (b.fixe != null && !this.cinema) b.yaw += (b.fixe + .22 * this.vit * Math.sin(this.t * .16) - b.yaw) * Math.min(1, dt * .8); else b.yaw += dt * this.vit * (this.cinema ? .2 : .045) * (1 + this.activite); }
    this.croitre(dt); this.ech.lerp(this.echBut, e); for (const o of [this.coque, this.pts, this.fils, this.com]) o?.scale.copy(this.ech); if (this.fils) this.fils.visible = this.liens1;
    if (this.cinema) { b.pitch = .16 + Math.sin(this.t * .13) * .34; b.dist = this.recul(3 + Math.sin(this.t * .19) * 1.1); }
    for (const k of ['yaw', 'pitch', 'dist', 'dx', 'dy']) v[k] += (b[k] - v[k]) * e; v.c.lerp(b.c, e);
    this.cam.position.set(v.c.x + Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist, v.c.y + Math.sin(v.pitch) * v.dist, v.c.z + Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist); this.cam.lookAt(v.c);
    this.cam.setViewOffset(this.L, this.H, -v.dx * this.L, -v.dy * this.H, this.L, this.H); this.cam.updateMatrixWorld();
    const u = this.u; u.uT.value = this.t * (1 + 0); if (this.naissance && u.uNe.value < 1.25) u.uNe.value = this.reduit ? 1.25 : Math.min(1.25, u.uNe.value + dt * .5);
    u.uGris.value = this.gris; u.uLum.value += (this.lum - u.uLum.value) * e; const D = this.disposition, vise = (o, x) => { o.value += (x - o.value) * e * .8; };
    vise(u.uFace, D === 'cerveau' || D === 'planete' ? 1 : 0); vise(u.uSph, D === 'planete' ? 1 : 0); vise(u.uGain, { cerveau: 1, corps: .8, planete: 1, nebuleuse: .42, galaxie: .6, temps: .62, regions: .55, galaxies: 1.15, spirale: .5, ville: .62, arbre: .5, montagnes: .55, orbites: .5, sens: .42, reseau: .5, cellules: .5, annees: .6 }[D] ?? 0); vise(u.uCourbe, ['cerveau', 'corps', 'planete'].includes(D) ? 1 : 0); vise(u.uGros, this.dossier ? 2.1 : { galaxies: 1.9, cerveau: .85 }[D] || 1.1); vise(u.uFil, this.dossier ? 1.3 : { galaxies: .3, cerveau: .3 }[D] ?? .45); vise(this.uFib, D === 'cerveau' ? 1 : 0); this.fib.visible = this.uFib.value > .02;
    if (u.uM.value < 1) u.uM.value = Math.min(1, u.uM.value + dt / (this.reduit ? .01 : 2.3)); this.etoiles.rotation.y = this.t * .006;
    if (this.chaud) CLES.forEach((k, i) => { const w = this.equipe.some((a) => a.domaine === k && a.etat !== 'veille') ? .45 + .4 * Math.sin(this.t * 4) : 0; u.uH.value[i] += (Math.min(1.3, this.chaud[i] + w) - u.uH.value[i]) * e; });
    this.warp *= Math.exp(-dt * 2.6); if (this.warp < .01) this.warp = 0; this.fin.uniforms.uW.value = this.warp; this.fin.uniforms.uT.value = this.t % 100; this.cam.fov = 34 + this.warp * 16; this.cam.updateProjectionMatrix(); this.majCometes(dt); this.placerCadres(dt);
    if (this.onde > 0) { this.onde += dt * .95; if (this.onde > 1.7) this.onde = this.actifCible && !this.reduit ? .001 : 0; } else if (this.actifCible && !this.reduit) this.onde = .001; u.uOnde.value = this.onde || -1;
    if (this.pts) {
      if (this.morph < 1) { this.morph = Math.min(1, this.morph + dt / 2.1); const N = this.noeuds.length; for (let i = 0; i < N; i++) { let k = Math.max(0, Math.min(1, this.morph * 1.45 - (i % 97) / 97 * .45)); k = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; for (let a = i * 3; a < i * 3 + 3; a++) this.pos[a] = this.de[a] + (this.vers[a] - this.de[a]) * k; } this.pts.geometry.attributes.position.needsUpdate = true; this.majFils(); }
      let vif = false; for (let i = 0; i < this.eclat.length; i++) if (this.eclat[i] > 0) { this.eclat[i] = i === this.choisi ? Math.max(.7, this.eclat[i] - dt * .6) : Math.max(0, this.eclat[i] - dt * .42); vif = true; } if (vif) this.pts.geometry.attributes.aE.needsUpdate = true;
      this.placerNoms(t);
    }
    this.comp.render();
  }
  placerNoms(t) {
    if (this.grisCible > .5 || this.u.uNe.value < 1) { if (!this.cache) { this.pool.forEach((p) => (p.e.style.opacity = 0)); this.cache = true; } return; } this.cache = false;
    if (!this.liste || t - this.quandNoms > 160) { this.quandNoms = t; const s = this.souris && this.viser(...this.souris); if (s?.id !== this.surv?.id) { this.surv = s; this.survol(s); }
      const c = [], voir = new Set(), pris = []; const essai = (i, force) => { if (voir.has(i) || c.length >= this.pool.length) return; const p = this.ecran(i); if (!p || p[0] < 0 || p[0] > this.L || p[1] < 40 || p[1] > this.H - 60) return; const w = Math.min(230, this.noeuds[i].titre.length * 7 + 20); if (!force && pris.some((q) => Math.abs(q[1] - p[1]) < 17 && p[0] < q[0] + q[2] && p[0] + w > q[0])) return; voir.add(i); pris.push([p[0], p[1], w]); c.push(i); };
      if (s) essai(this.index.get(s.id), true); if (this.choisi != null) { essai(this.choisi, true); [...this.voisins[this.choisi]].sort((a, b) => this.degre[b] - this.degre[a]).slice(0, 14).forEach((i) => essai(i)); }
      this.eclat.forEach((x, i) => x > .45 && this.voile[i] && essai(i)); if (this.choisi == null) { this.reperes.forEach((i) => this.nb[CLES.indexOf(this.noeuds[i].domaine)] && !this.dossier && (!this.filtre || this.noeuds[i].domaine === this.filtre) && essai(i, true)); const n = !this.noms1 ? 0 : this.dossier ? 26 : this.filtre ? 12 : v_n(this.vue.dist); for (const i of this.grands) { if (c.length >= 8 + n) break; if (this.voile[i] > .5) essai(i); } }
      this.liste = c; this.pool.forEach((p, k) => { const i = c[k] ?? -1; if (p.i !== i) { p.i = i; if (i >= 0) { const n = this.noeuds[i]; p.e.textContent = n.type === 'domaine' ? n.domaine : n.titre.slice(0, 44); p.e.className = 'nom ' + (n.type === 'domaine' ? 'repere' : 'prive'); p.e.dataset.domaine = n.type === 'domaine' ? n.domaine : ''; if (n.type === 'domaine') { p.e.style.setProperty('--c', couleurDe(n.domaine)); p.e.insertAdjacentHTML('beforeend', `<i>${this.nb[CLES.indexOf(n.domaine)]}</i>`); } } } p.e.classList.toggle('choisi', i >= 0 && (i === this.choisi || this.noeuds[i] === s)); }); }
    for (const p of this.pool) { const e = p.i >= 0 && this.ecran(p.i); if (!e) { p.e.style.opacity = 0; continue; } p.e.style.opacity = 1; p.e.style.transform = `translate3d(${e[0] + 9}px,${e[1] - 9}px,0)`; }
  }
}
const v_n = (d) => (d > 6 ? 0 : d > 4 ? 6 : d > 3 ? 9 : d > 2 ? 14 : 24);
