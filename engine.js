// Kleine WebGL2-engine: wiskunde, meshbouwer, schaduwen, lucht en deeltjes.
// Assen: x = oost, y = omhoog, z = zuid. Richting h kijkt naar (sin h, cos h).
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  persp(f, as, n, fr) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / as; o[5] = t; o[10] = (fr + n) / (n - fr); o[11] = -1; o[14] = 2 * fr * n / (n - fr); return o; },
  ortho(s, n, f) { const o = new Float32Array(16); o[0] = 1 / s; o[5] = 1 / s; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look(e, t) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  // verplaatsing, draai om y, dan kanteling om x en z, schaal
  trs(x, y, z, h = 0, px = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const a = Math.cos(h), b = Math.sin(h), c = Math.cos(px), d = Math.sin(px), e = Math.cos(rz), f = Math.sin(rz);
    return new Float32Array([(a * e + b * d * f) * sx, c * f * sx, (-b * e + a * d * f) * sx, 0, (-a * f + b * d * e) * sy, c * e * sy, (b * f + a * d * e) * sy, 0, b * c * sz, -d * sz, a * c * sz, 0, x, y, z, 1]);
  }
};
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
function rng(seed) { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Materialen
const MAT = { kaal: 0, steen: 1, pannen: 2, raam: 3, water: 4, asfalt: 5, klinker: 6, gras: 7, licht: 8, plaat: 9, lak: 10, glas: 11, blad: 12, lak2: 13, riet: 14 };

class Bouwer {
  constructor(n = 512) { this.f = new Float32Array(n * 5); this.u = new Uint8Array(this.f.buffer); this.i8 = new Int8Array(this.f.buffer); this.nv = 0; this.w = 0; this.ix = []; this.at(0, 0, 0); }
  at(x, z, h = 0, y = 0) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(h); this.s = Math.sin(h); return this; }
  v(x, y, z, nx, ny, nz, col, m) {
    if ((this.nv + 1) * 5 > this.f.length) { const f = new Float32Array(this.f.length * 2); f.set(this.f); this.f = f; this.u = new Uint8Array(f.buffer); this.i8 = new Int8Array(f.buffer); }
    const o = this.nv * 5, b = o * 4, { c, s } = this;
    this.f[o] = this.ox + x * c + z * s; this.f[o + 1] = this.oy + y; this.f[o + 2] = this.oz - x * s + z * c;
    this.i8[b + 12] = (nx * c + nz * s) * 127; this.i8[b + 13] = ny * 127; this.i8[b + 14] = (-nx * s + nz * c) * 127; this.i8[b + 15] = this.w;
    this.u[b + 16] = col[0]; this.u[b + 17] = col[1]; this.u[b + 18] = col[2]; this.u[b + 19] = m;
    return this.nv++;
  }
  poly(p, col, m = 0) { // vlakke veelhoek, tegen de klok in vanaf buiten gezien
    const a = p[0], b = p[1], c = p[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1;
    const s = this.nv, uv = m === 3 || m === 25 || m === 28, w = this.w; p.forEach((q, i) => { if (uv) this.w = i; this.v(q[0], q[1], q[2], nx / l, ny / l, nz / l, col, m); }); this.w = w;
    for (let i = 2; i < p.length; i++) this.ix.push(s, s + i - 1, s + i);
  }
  box(x, y, z, sx, sy, sz, col, m = 0, top = col, tm = m) { if (this.licht) { const g = Math.max(sx, sy, sz), k = Math.min(sx, sy, sz); if (g * (sx + sy + sz - g - k) < .012) return; } // telefoon: heel kleine blokjes weglaten
    // y = onderkant
    const a = x - sx / 2, b = x + sx / 2, c = z - sz / 2, d = z + sz / 2, e = y, f = y + sy;
    this.poly([[a, e, d], [b, e, d], [b, f, d], [a, f, d]], col, m); this.poly([[b, e, c], [a, e, c], [a, f, c], [b, f, c]], col, m);
    this.poly([[b, e, d], [b, e, c], [b, f, c], [b, f, d]], col, m); this.poly([[a, e, c], [a, e, d], [a, f, d], [a, f, c]], col, m);
    this.poly([[a, f, d], [b, f, d], [b, f, c], [a, f, c]], top, tm); if (y > .05) this.poly([[a, e, c], [b, e, c], [b, e, d], [a, e, d]], col, m);
  }
  // glad oppervlak uit een raster van punten; kl(i, j) geeft [kleur, materiaal] of null
  raster(P, kl, dichtJ = false, mid = null) {
    const n = P.length, m = P[0].length, N = P.map(r => r.map(() => null)), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; const c = mid || [0, 1, 2].map(k => P.reduce((t, r) => t + r.reduce((u, q) => u + q[k], 0) / m, 0) / n);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = sub(P[Math.min(n - 1, i + 1)][j], P[Math.max(0, i - 1)][j]), J1 = dichtJ ? (j + 1) % m : Math.min(m - 1, j + 1), J0 = dichtJ ? (j + m - 1) % m : Math.max(0, j - 1); let b = sub(P[i][J1], P[i][J0]); if (Math.hypot(...b) < 1e-5) { const k = i ? i - 1 : i + 1; b = sub(P[k][J1], P[k][J0]); } let x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; const l = Math.hypot(x, y, z) || 1, d = sub(P[i][j], c), t = x * d[0] + y * d[1] + z * d[2] < 0 ? -1 / l : 1 / l; N[i][j] = [x * t, y * t, z * t]; }
    for (let i = 0; i + 1 < n; i++) for (let j = 0; j < (dichtJ ? m : m - 1); j++) { const k = kl(i, j); if (!k) continue; const J = (j + 1) % m, q = [[i, j], [i, J], [i + 1, J], [i + 1, j]], a = P[i][j], u = sub(P[i][J], a), v = sub(P[i + 1][J], a), nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], g = N[i][j]; if (nx * g[0] + ny * g[1] + nz * g[2] < 0) q.reverse(); const s = this.nv; for (const [e, f] of q) this.v(...P[e][f], ...N[e][f], k[0], k[1]); this.ix.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  }
  // buis door ringen [x, y, z, rx, rz]
  buis(R, col, m = 0, n = 10) { this.raster(R.map(r => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; o.push([r[0] + Math.cos(a) * r[3], r[1], r[2] + Math.sin(a) * r[4]]); } return o; }), typeof col === 'function' ? col : () => [col, m], true); }
  taps(z0, z1, w0, y0, y1, Z0, Z1, w1, zij, zm, dak, dm) { // afgeknotte piramide: cabine
    const a = [-w0, y0, z0], b = [w0, y0, z0], c = [w0, y0, z1], d = [-w0, y0, z1], A = [-w1, y1, Z0], B = [w1, y1, Z0], C = [w1, y1, Z1], D = [-w1, y1, Z1];
    this.poly([d, c, C, D], zij, zm); this.poly([b, a, A, B], zij, zm); this.poly([c, b, B, C], zij, zm); this.poly([a, d, D, A], zij, zm); this.poly([D, C, B, A], dak, dm);
  }
  loft(S, col, m) { // doorsneden [z, w, yo, ym, yb, wb]
    const R = s => [[-s[1], s[2], s[0]], [-s[1], s[3], s[0]], [-s[5], s[4], s[0]], [s[5], s[4], s[0]], [s[1], s[3], s[0]], [s[1], s[2], s[0]]];
    for (let i = 0; i + 1 < S.length; i++) { const a = R(S[i]), b = R(S[i + 1]); for (let k = 0; k < 5; k++) this.poly([a[k], b[k], b[k + 1], a[k + 1]], col, m); }
    this.poly(R(S[0]), col, m); this.poly(R(S[S.length - 1]).reverse(), col, m);
  }
  cyl(x, y, z, r, h, n, col, m = 0, r2 = r, top = true) {
    const st = this.nv; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), ny = (r - r2) / (h || 1), l = Math.hypot(1, ny); this.v(x + c * r, y, z + s * r, c / l, ny / l, s / l, col, m); this.v(x + c * r2, y + h, z + s * r2, c / l, ny / l, s / l, col, m); }
    for (let i = 0; i < n; i++) { const o = st + i * 2; this.ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    if (top && r2 > .01) { const p = []; for (let i = 0; i < n; i++) { const a = -i / n * 6.2832; p.push([x + Math.cos(a) * r2, y + h, z + Math.sin(a) * r2]); } this.poly(p, col, m); }
  }
  wiel(x, y, z, r, w, col = [28, 28, 30], velg = [150, 152, 155]) { // as langs x
    const n = 12, P = (i, X, k = r) => [X, y + Math.cos(i / n * 6.2832) * k, z + Math.sin(i / n * 6.2832) * k];
    for (let i = 0; i < n; i++) this.poly([P(i, x - w / 2), P(i, x + w / 2), P(i + 1, x + w / 2), P(i + 1, x - w / 2)].reverse(), col);
    for (const s of [1, -1]) for (const [k, c, e] of [[r, col, 0], [r * .6, velg, .01]]) { const p = []; for (let i = 0; i < n; i++) p.push(P(s * i, x + s * (w / 2 + e), k)); this.poly(p.reverse(), c); }
  }
  bol(x, y, z, r, col, m = 0, ry = r, jit = 0, R = Math.random) {
    const n = 7, k = 5, g = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, b = j / k * 3.1416, q = 1 + (j && j < k && i < n ? (R() - .5) * jit : 0), nx = Math.sin(b) * Math.cos(a), ny = Math.cos(b), nz = Math.sin(b) * Math.sin(a); if (i === n) { const o = g[j * (n + 1)]; g.push(o); continue; } g.push(this.v(x + nx * r * q, y + ny * ry * q, z + nz * r * q, nx, ny, nz, col, m)); }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = g[j * (n + 1) + i], b = g[j * (n + 1) + i + 1], c = g[(j + 1) * (n + 1) + i], d = g[(j + 1) * (n + 1) + i + 1]; this.ix.push(a, b, c, b, d, c); }
  }
}

const HUID = `layout(location=6) in vec4 bi; layout(location=7) in vec4 bw; uniform int uSk; uniform mat4 uBot[24]; uniform vec4 uDeuk[6]; vec4 deuken(vec3 q){ float t=0.; vec3 u=q; for(int i=0;i<6;i++){ if(uDeuk[i].w<=0.) continue; vec3 e=q-uDeuk[i].xyz; float f=exp(-dot(e,e)/.19)*uDeuk[i].w; vec3 r=normalize(vec3(-uDeuk[i].x,.0001,-uDeuk[i].z*.42)); u+=r*f*(1.+.5*sin(q.x*19.+q.y*27.)*sin(q.z*21.+q.y*13.)); u.y-=f*.12; t+=f; } return vec4(u,t); } mat4 bot(){ return uBot[int(bi.x+.5)]*bw.x+uBot[int(bi.y+.5)]*bw.y+uBot[int(bi.z+.5)]*bw.z+uBot[int(bi.w+.5)]*bw.w; }`;
const VAR = `out vec3 vO,vR; out vec3 vP,vN,vC; out vec4 vS; out vec2 vUV; out float vW; flat out int vM;`;
const HOEKUV = `vec2 hoek(int i){ return vec2(i==1||i==2?1.:0.,i>1?1.:0.); }`;
const WAAI = `vec3 waai(vec3 w,int k,float t){ if(k==25||k==17){ float q=k==17?max(w.y+1.,0.)*.055:clamp(w.y-1.2,0.,6.)*.014; w.x+=sin(t*1.5+w.x*.45+w.z*.3+w.y)*q; w.z+=cos(t*1.2+w.z*.5+w.y)*q*.7; } return w; }`;
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 c;
uniform mat4 uVP,uM,uL; uniform float uT; ${VAR} ${HOEKUV} ${WAAI} ${HUID}
void main(){ int k=int(c.a*255.+.5); vec4 q=vec4(p,1.); vec3 nn=n.xyz; vO=p; vR=nn; if(uSk==1||uSk==3){ mat4 b=bot(); q=b*q; nn=mat3(b)*nn; } if(uSk==3) k=57; float dk=0.; if(uSk==2){ vec4 e=deuken(p); q.xyz=e.xyz; dk=e.w; } vec4 w=uM*q; w.xyz=waai(w.xyz,k,uT); vP=w.xyz; vN=mat3(uM)*nn; vW=uSk==2?dk:n.w; vUV=uSk==3?(floor(c.rb*255.+.5)+floor(c.ga*255.+.5)*256.)/65535.:hoek(int(n.w*127.+.5)); vC=c.rgb; vM=k; vS=uL*vec4(w.xyz+normalize(vN)*.05,1.); gl_Position=uVP*w; }`;
const GVS = `#version 300 es
layout(location=0) in vec3 p; layout(location=2) in vec4 c; layout(location=3) in vec4 i; layout(location=4) in vec4 k; layout(location=5) in vec3 bl;
uniform mat4 uVP,uL; uniform float uT,uStraal; uniform vec3 uMid; ${VAR}
void main(){ float d=distance(i.xy,uMid.xz), s=i.w*(1.-smoothstep(uStraal*.55,uStraal,d)), a=cos(i.z), b=sin(i.z); int m=int(c.a*255.+.5); vec3 q=p; if(m==18) q=mix(vec3(0,.2,0),q,k.a); q*=s; vec3 w=vec3(i.x+q.x*a+q.z*b,q.y,i.y-q.x*b+q.z*a);
 float f=q.y*(.12+.1*sin(uT*1.7+i.x*.5+i.y*.3)); w.x+=f; w.z+=f*.5; vP=w; vO=p; vR=vec3(0,1,0); vN=vec3(0,1,0); vW=0.; vUV=vec2(0,p.y*2.6); vC=m==18?bl:k.rgb*c.rgb; vM=m==18?18:30; vS=uL*vec4(w,1.); gl_Position=uVP*vec4(w,1.); }`;
const RUIS = `
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }`;
const HEMEL = `
uniform vec3 uSun,uSunC,uZen,uHor; uniform float uNight,uT,uBew;${RUIS}
vec3 lucht(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-pow(1.-y,3.2)); float s=max(dot(d,uSun),0.); return c+uSunC*(pow(s,6.)*.035+pow(s,90.)*.12); }
vec3 uitvoer(vec3 c){ c*=.68; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(1./2.2)); }
float wolk(vec3 d,float t){ vec2 p=d.xz/(max(d.y,0.)+.14)*1.1+t*.004; float w=ns(p)*.5+ns(p*2.13+3.)*.26+ns(p*4.4+7.)*.14+ns(p*9.1)*.07+ns(p*19.)*.04; return smoothstep(.5-.55*uBew,.82-.42*uBew,w)*smoothstep(.0,.22-.12*uBew,d.y); }
vec3 omg(vec3 r){ if(r.y<0.) return mix(uHor*.32,vec3(.10,.095,.09)*(uSunC.g*.35+.1),clamp(-r.y*6.,0.,1.)); vec3 c=lucht(r); c=mix(c,uHor*.8+uSunC*.18,wolk(r,uT)*.7); float a=atan(r.z,r.x)*4.; float b=.05+.1*ns(vec2(floor(a*2.)*.7,3.))+.03*ns(vec2(a*7.,1.)); return mix(c,uHor*.22,1.-smoothstep(b-.01,b+.01,r.y)); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2DArray;
in vec3 vO,vR; in vec3 vP,vN,vC; in vec4 vS; in vec2 vUV; in float vW; flat in int vM; out vec4 o;
uniform vec3 uCam,uTint,uTint2; uniform float uFog,uAlpha,uLamp,uSz,uSchade; uniform vec4 uKop; uniform float uNat,uRegen,uLH; uniform sampler2D uLK; uniform vec4 uHuisA,uHuisB; uniform vec4 uLampen[4]; vec3 inHuis(vec3 p){ vec2 d=p.xz-uHuisA.xy; return vec3(d.x*uHuisA.z-d.y*uHuisA.w,p.y,d.x*uHuisA.w+d.y*uHuisA.z); } uniform sampler2DShadow uSh; uniform sampler2DArray uA,uB; uniform sampler2D uMens;${HEMEL}
float schaduw(){ vec3 s=vS.xyz*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.) return 1.; s.z-=.00016; float e=1.15/uSz,r=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) r+=texture(uSh,s+vec3(float(i)*e,float(j)*e,0.)); r/=9.; vec2 q=abs(vS.xy); return mix(r,1.,smoothstep(.85,1.,max(q.x,q.y))); }
void main(){
 bool binnen=false; vec3 hl=vec3(0); if(uHuisB.w>.5){ hl=inHuis(vP); bool doos=abs(hl.x)<uHuisB.x+.4&&abs(hl.z)<uHuisB.y+.4&&hl.y<uHuisB.z+6.; if(doos&&(vM==3||vM==46||vM==47)) discard; binnen=abs(hl.x)<uHuisB.x-.02&&abs(hl.z)<uHuisB.y-.02&&hl.y<uHuisB.z&&hl.y>-.5; }
 vec3 N=normalize(vN),V=uCam-vP; float D=length(V); V/=D; int m=vM; bool plat=m==7||m==17||m==18||m==30||m==15||m==16; if(plat){ if(N.y<0.) N=-N; } else if(m!=25&&!gl_FrontFacing) N=-N;
 float sh=schaduw(),near=1.-smoothstep(25.,90.,D),mist=1.-exp(-pow(D*uFog,1.5)); vec3 mk=mix(uHor,lucht(normalize(vec3(-V.x,.02,-V.z))),.6);
 if(m==4){ vec2 q=vP.xz; float t=uT,fd=1./(1.+D*.014);
  float g1=ns(q*.22+vec2(t*.22,t*.1)),g2=ns(q*.22+vec2(5.3+t*.22,1.7+t*.1)),k1=ns(q*1.1+vec2(-t*.45,t*.35)),k2=ns(q*1.1+vec2(3.1-t*.45,8.2+t*.35)),r1=ns(q*3.3+t*.7),r2=ns(q.yx*3.3-t*.6);
  N=normalize(vec3(((g1-.5)*.07+(k1-.5)*.1+(r1-.5)*.06*near)*fd,1.,((g2-.5)*.07+(k2-.5)*.1+(r2-.5)*.06*near)*fd)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; float F=.03+.9*pow(1.-max(dot(N,V),0.),4.); vec3 L=lucht(normalize(R)); L=mix(L,uHor*.8+uSunC*.18,wolk(normalize(R),t)*.6); vec3 a=mix(vC*vC*(uHor*.55+uSunC*.12*sh),L,F);
  a+=uSunC*pow(max(dot(normalize(R),uSun),0.),260.)*3.*sh; o=vec4(uitvoer(mix(a,mk,mist)),1.-clamp(F*1.15,.08,.98)); return; }
 vec3 T,B; if(abs(N.y)>.93){ float a=vW*3.14159; if(plat) a=0.; T=vec3(cos(a),0,sin(a)); B=vec3(-sin(a),0,cos(a)); } else { T=normalize(vec3(-N.z,0,N.x)); B=cross(T,N); }
 vec2 uv=vec2(dot(vP,T),dot(vP,B)); int L=-1; float s=1.,bump=1.,ro=.85,ao=1.,spec=.04; vec3 a=vC*vC;
 if(m==1){L=0;s=2.4;} else if(m==50){L=17;s=2.4;} else if(m==51){L=18;s=2.4;} else if(m==52){L=19;s=2.4;} else if(m==53){L=20;s=1.5;bump=.3;} else if(m==56){L=7;s=3.6;bump=.2;} else if(m==54){L=21;s=1.2;bump=.6;} else if(m==55){L=6;s=3.;bump=.16;} else if(m==2){L=1;s=2.4;bump=1.2;} else if(m==5){L=4;s=3.6;} else if(m==6){L=2;s=1.845;bump=1.1;} else if(m==7||m==15||m==16||m==30){L=5;s=3.7;bump=m==30?0.:.8;} else if(m==9){L=8;s=1.;} else if(m==14){L=9;s=.45;uv=uv.yx;bump=.7;} else if(m==19){L=3;s=1.2;} else if(m==20){L=6;s=3.;} else if(m==21){L=7;s=1.2;} else if(m==22){L=9;s=.8;} else if(m==23){L=10;s=1.7;bump=1.6;} else if(m==24){L=11;s=1.4;} else if(m==26){L=13;s=1.3;bump=1.8;}
 if(m==57){ vec4 h=texture(uMens,vUV); if(h.a<.45) discard; a=h.rgb*h.rgb*1.12; ro=.72; spec=.028; } bool stofje=m==35||m==40||m==41||((m==10||m==13)&&uLamp<-.5); if(stofje||m==37){ vec3 r=abs(vR); uv=r.x>max(r.y,r.z)?vO.zy:r.y>r.z?vO.xz:vO.xy; L=m==40?15:m==37?16:14; s=m==40?.11:m==37?.16:.13; bump=m==37?1.1:.55; }
 vec2 U=m==25?vUV:uv/s; vec4 A=texture(uA,vec3(U,float(m==25?12:max(L,0)))),M=texture(uB,vec3(U,float(max(L,0))));
 if(L>=0){ if(m==55) A.rgb=mix(vec3(.5),A.rgb,.05); if(m==53){ a*=mix(vec3(1.),vec3(1.25,1.32,1.45),.8); A.rgb=mix(vec3(.5),A.rgb,.62); } if(m==56) A.rgb=mix(vec3(.5),A.rgb,.55); if(m==7||m==15||m==16||m==30){ a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.62)*.8; A.rgb=mix(vec3(dot(A.rgb,vec3(.3,.6,.1))),A.rgb,.6); } if(m==19||m==24) a*=.72; if(m==5) a*=.72; a*=A.rgb*2.; ro=A.a; ao=m==55?mix(1.,M.z,.15):M.z; vec2 n=(M.xy-.5)*2.*bump; if(m!=30) N=normalize(N+T*n.x+B*n.y); float gr=stofje||m==37?.5:ns(vP.xz*.13+vP.y*.2); a*=.86+.28*gr; if(m==1||m==20||m==50||m==51){ float laag=1.-smoothstep(-.05,.75,vP.y+gr*.5-.25); a=mix(a,a*vec3(.62,.68,.52),laag*.75); float st=smoothstep(.5,.86,ns(vec2(uv.x*1.9,uv.y*.16+3.)))*(.35+.65*ns(vec2(uv.x*15.,uv.y*.5))); a*=1.-.34*st; float zout=smoothstep(.68,.9,ns(uv*vec2(.45,.7)+11.))*ns(uv*9.); a=mix(a,vec3(dot(a,vec3(.33)))*1.35+.02,zout*.32); a*=.84+.32*ns(uv*.21+5.); } if(m==2||m==52){ a*=.76+.44*ns(uv*vec2(.7,.25)); a=mix(a,a*vec3(.72,.86,.6),smoothstep(.55,.85,ns(uv*.4+7.))*.6); } }
 // straat: mos in de voegen, losse blaadjes, en bij regen een nat wegdek met plassen
 bool hard=(m==5||m==6||m==19||m==24)&&!binnen; float nat=binnen?0.:uNat,plas=0.;
 if(hard){ a=mix(a,a*vec3(.62,.74,.42),smoothstep(.5,.8,ns(vP.xz*.33+21.))*clamp(1.4-ao*1.5,0.,1.)); a*=.88+.2*ns(vP.xz*.9+4.);
  if(near>0.){ vec2 lp=vP.xz*1.7,li=floor(lp); float lh=h2(li); if(lh>(m==5||m==6?.93:.8)){ vec2 lf=lp-li-.5-(vec2(h2(li+3.),h2(li+7.))-.5)*.6; float g=lh*97.,cg=cos(g),sg=sin(g); lf=vec2(lf.x*cg-lf.y*sg,lf.x*sg+lf.y*cg); lf.y+=lf.x*lf.x*3.; float e=length(lf*vec2(11.,21.)); a=mix(a,mix(vec3(.17,.08,.025),vec3(.27,.18,.05),h2(li+9.))*(.7+.3*smoothstep(.0,.12,abs(lf.y*21.))),smoothstep(1.,.75,e)*near); } } }
 if(nat>.01){ a*=1.-nat*(hard?.4:L>=0&&m!=25?.2:0.); ro=mix(ro,ro*(hard?.45:.78),nat);
  if(hard&&vN.y>.9){ plas=smoothstep(.62,.7,ns(vP.xz*.38+3.)*.68+ns(vP.xz*1.6)*.32+(1.-ao)*.12+.14*nat-.06)*nat; vec2 rp=vec2(0.); if(uRegen>.05&&D<28.) for(int i=0;i<2;i++){ vec2 q=vP.xz*(i==0?2.6:3.7)+float(i)*7.3,id=floor(q); float h=h2(id+floor(uT*1.4+h2(id))),t=fract(uT*1.4+h2(id)); vec2 e=q-id-.5-(vec2(h,fract(h*17.))-.5)*.5; float d=length(e); rp+=e/max(d,.01)*sin((d-t*.45)*55.)*exp(-abs(d-t*.45)*26.)*(1.-t)*.22; }
   N=normalize(mix(N,vec3(rp.x*uRegen,1.,rp.y*uRegen),max(plas,nat*.45))); ro=mix(ro,.06,plas); a*=1.-.4*plas; } }
 vec3 em=vec3(0); float trans=0.;
 if(m==25){ if(A.a<.42) discard; a*=A.rgb*2.; trans=.32; ro=.6; N=normalize(N); }
 else if(m==26){ trans=.25; }
 else if(m==30){ a*=.75+.5*vUV.y; trans=.4; }
 else if(m==16){ float q=smoothstep(.42,.75,ns(vP.xz*.045+9.)); a=mix(a,vec3(.22,.15,.16),q*smoothstep(40.,160.,D)*.18); }
 else if(m==15){ a*=1.+.05*sin(dot(vP.xz,vec2(.0998,.995))*1.15)*(1.-smoothstep(60.,240.,D)); }
 else if(m==3){ // raam: gordijn, vensterbank, donkere kamer en spiegeling
  // echte diepte: de kijkstraal gaat een kamer in met wanden, vloer, meubels en een schilderij
  float k=vC.r; vec3 d3=vec3(dot(-V,T),-V.y,max(dot(-V,-N),.02)); vec3 R3=vec3(3.6,2.75,4.2); float ru=dot(vP,T),rv=vP.y-.12; vec2 id=vec2(floor(ru/R3.x+k*3.),floor(rv/R3.y)); float h1=h2(id+floor(k*9.)),h3=h2(id+4.),h4=h2(id+9.); vec3 p3=vec3(fract(ru/R3.x+k*3.)*R3.x,fract(rv/R3.y)*R3.y,.12);
  vec3 td=vec3(d3.x>0.?(R3.x-p3.x)/d3.x:-p3.x/min(d3.x,-1e-4),d3.y>0.?(R3.y-p3.y)/d3.y:-p3.y/min(d3.y,-1e-4),(R3.z-p3.z)/d3.z); float th=min(td.x,min(td.y,td.z)); vec3 q=p3+d3*th; vec3 wand=mix(mix(vec3(.62,.58,.5),vec3(.5,.56,.55),h1),vec3(.7,.68,.64),step(.5,h3)); vec3 kamer=wand; if(th==td.y) kamer=d3.y<0.?mix(vec3(.24,.15,.09),vec3(.33,.27,.21),h4)*(.8+.4*step(.5,fract(q.x*3.3))):vec3(.72); else if(th==td.z){ vec2 w=q.xy-vec2(1.+1.6*h4,1.65); if(abs(w.x)<.42&&abs(w.y)<.3) kamer=mix(vec3(.12,.1,.08),mix(vec3(.45,.3,.18),vec3(.2,.32,.4),h1),step(max(abs(w.x)-.37,abs(w.y)-.25),0.)); }
  float dz=q.z; for(int i=0;i<2;i++){ float zf=i==0?3.1:1.7+h3; float tt=(zf-p3.z)/d3.z; if(tt<th){ vec3 e=p3+d3*tt; bool raakt=i==0?(e.y<.82&&e.x>.4+h1&&e.x<2.6+h1)||(e.y<2.&&e.x<.75*h4):(e.y<.74&&e.y>.68&&abs(e.x-1.9)<.75)||(e.y<.68&&abs(abs(e.x-1.9)-.62)<.035)||(length((e.xy-vec2(1.9,.92))*vec2(1.,.8))<.17&&h4>.4); if(raakt){ kamer=i==0?mix(vec3(.2,.24,.28),vec3(.36,.2,.14),h4)*(.7+.3*step(.42,e.y)):e.y>.76?vec3(.1,.2,.07):vec3(.3,.19,.1); dz=zf; } } }
  float lamp=1.-smoothstep(.0,2.6,length(q.xy-vec2(R3.x*.5,2.1))); vec3 dag=kamer*(uHor*.34+uSunC*.05)*exp(-dz*.42);
  float g=.1+.13*fract(k*13.),zij=step(vUV.x,g)+step(1.-g,vUV.x); vec3 gord=mix(vec3(.74,.71,.65),mix(vec3(.4,.42,.44),vec3(.5,.33,.27),h1),step(.6,fract(k*5.)))*(.62+.38*sin(vUV.x*(110.+60.*h3)+sin(vUV.y*5.))); float gd=0.; if(fract(k*31.)>.25) gd=clamp(zij,0.,1.); if(fract(k*17.)>.74){ float vit=step(.5+.3*fract(k*3.),vUV.y); dag=mix(dag,vec3(.66,.64,.6)*uHor*.55*(.9+.1*sin(vUV.y*90.)),vit); } if(fract(k*47.)>.8) gd=max(gd,step(vUV.y,.42)*.62);
  float pl=0.; if(fract(k*23.)>.45){ vec2 pp=(vUV-vec2(.3+.4*fract(k*11.),.0))*vec2(1.5,1.2); pl=max(step(length((pp-vec2(0.,.19))*vec2(1.,.8+.3*sin(atan(pp.y-.19,pp.x)*9.))),.105),step(abs(pp.x),.05)*step(pp.y,.1)); }
  a=vec3(0.); vec3 vol=mix(dag,gord*(uHor*.45+uSunC*max(dot(N,uSun),0.)*.22*sh),gd); vol=mix(vol,(vUV.y*1.2<.1?vec3(.5,.42,.36):vec3(.08,.17,.05))*(uHor*.4+uSunC*.08),pl); float aan=uNight*step(.42,k); em=vol*(1.-uNight*.85)+aan*vec3(1.,.66,.36)*(kamer*exp(-dz*.16)*(.7+1.2*lamp)*(1.-gd)*(1.-pl)+gord*gd*.42); ro=.05; spec=.075; }
 else if(m==11){ a=vec3(.012,.016,.018); ro=.05; spec=.1; }
 else if(m==28){ a=mix(a,vec3(.75),step(.5,fract(vUV.x*7.))); }
 else if(m==10){ a*=uTint*uTint; if(uLamp>-.5){ ro=.24; spec=.055; float vuil=smoothstep(.8,.2,vO.y)*ns(vO.zy*6.+vO.x*3.); a=mix(a,vec3(.15,.13,.1),vuil*.38); ro+=vuil*.5; if(uSchade>0.&&vW>.008){ vec3 fn=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(fn,V)<0.) fn=-fn; N=normalize(mix(N,fn,clamp(vW*9.,0.,.85))); float kr=smoothstep(.55,.75,ns(vec2(vO.z*4.+vO.x*3.,vO.y*42.)))*clamp(vW*10.,0.,1.); a=mix(a,vec3(.22,.21,.2),kr*.8); ro=mix(ro,.55,clamp(vW*6.,0.,1.)); } } }
 else if(m==44){ a=vC*vC*.25; ro=.04; spec=.08; }
 else if(m==42){ a*=.55; ro=.07; spec=.08; em=vec3(1.,.95,.85)*uTint2.g*vC*vC*2.6; }
 else if(m==43){ a*=vec3(.34,.012,.01); ro=.12; spec=.06; em=vec3(1.,.05,.025)*uTint2.r*vC*vC; }
 else if(m==45){ a*=vec3(.55,.2,.02); ro=.12; spec=.06; em=vec3(1.,.42,.04)*uTint2.b*1.6; }
 else if(m==13||m==40) a*=uTint2*uTint2;
 else if(m==27){ ro=.46+.12*ns(vO.xy*260.); spec=.035; } // huid
 else if(m==41){ vec2 q=abs(vR.x)>max(abs(vR.y),abs(vR.z))?vO.zy:vO.xy; vec2 f=fract(q*13.); float x=step(.5,f.x),y=step(.5,f.y); a*=mix(vec3(1.7,1.75,1.8),vec3(.55,.5,.5),(x+y)*.5); a=mix(a,vec3(.03,.035,.06),max(step(.94,fract(f.x+.25)),step(.94,fract(f.y+.25)))*.6); }
 else if(m==36){ ro=.42; spec=.045; }
 else if(m==47||m==56){ ro=.42; spec=.045; }
 else if(m==46){ ro=.5; }
 else if(m==37){ ro=.44; spec=.05; trans=.1; }
 else if(m==39){ ro=.09; spec=.05; }
 else if(m==29){ a=vC*vC; ro=.3; spec=.5; } // metaal
 else if(m==8) { o=vec4(uitvoer(mix(vC*vC*(1.+uNight*2.5),mk,mist)),1.); return; }
 float nl=dot(N,uSun); if(m==25) nl=nl*.6+.35; float dl=clamp(nl,0.,1.); vec3 H=normalize(uSun+V); float nh=max(dot(N,H),0.),nv=max(dot(N,V),.02),vh=max(dot(V,H),0.); float a2=ro*ro; a2*=a2; float dn=nh*nh*(a2-1.)+1.; float G=a2/(3.14*dn*dn)*.25/mix(max(dl*nv,.05),1.,.5*ro); float Fr=spec+(1.-spec)*pow(1.-vh,5.);
 vec3 amb=mix(mix(vec3(.2,.19,.165)*(uSunC*.42)+uHor*.12,uHor*.62,clamp(N.y+1.,0.,1.)),uZen*.62+uHor*.34,clamp(N.y,0.,1.))*mix(.75,1.,sh); if(binnen){ float raamd=min(uHuisB.y-abs(hl.z),3.4); amb*=.44+.46*exp(-raamd*.6); amb+=vec3(.1,.098,.092)*uHor.g; float lsterk=mix(.6,1.,uNight); for(int i=0;i<4;i++){ if(uLampen[i].w<=0.) continue; vec3 e=uLampen[i].xyz-vP; float l=length(e); amb+=vec3(1.,.72,.44)*uLampen[i].w*lsterk*(.35+.65*max(dot(N,e/l),0.))/(1.+l*l*.55); } } float ap=m>9&&m<14||m==27||m==0||(m>34&&m<46)?mix(.55,1.,smoothstep(0.,1.1,vP.y)):1.;
 if(stofje){ float rand=pow(1.-nv,3.); a+=a*rand*.8; ro=.95; spec=.02; }
 vec3 c=a*(uSunC*dl*sh+amb*ao*ap)+uSunC*min(G,6.)*Fr*dl*sh; c+=a*uSunC*trans*max(dot(-V,uSun)*.5+.5,0.)*.4*sh;
 if((ro<.4||m==5||m==29)&&!(hard&&nat>.01)){ vec3 R=reflect(-V,N); float F=spec+(1.-spec)*pow(1.-nv,5.); c+=omg(R)*F*(m==5?.16:m==10?.9:1.); if(m==29) c+=omg(R)*a*.6; }
 if(m==27) c+=a*vec3(1.,.3,.16)*uSunC*(smoothstep(-.4,.12,nl)-smoothstep(.0,.55,nl)*.85)*.17*(sh*.75+.25);
 if(uNight>.05&&!binnen){ vec4 k=texture(uLK,vP.xz/(2.*uLH)+.5); if(k.b>.004){ vec3 ld=normalize(vec3((k.rg-.5)*32.,4.5-min(vP.y,3.9))); float wl=(m==25||m==7||m==30?.5+.5*max(dot(N,ld),0.):.06+max(dot(N,ld),0.)); c+=a*vec3(1.,.7,.4)*k.b*wl*smoothstep(8.5,3.,vP.y)*uNight*2.9*mix(1.,ao,.6); } }
 float spg=1.; if(hard&&nat>.01){ float F=.02+.98*pow(1.-nv,5.); vec3 R=reflect(-V,N); R.y=abs(R.y); float k=mix(.42*nat,1.,plas); c=mix(c,omg(R),clamp(F*k,0.,.9)); spg=1.-clamp((F*1.2+.05*plas)*k,0.,.95); }
 c+=em; float al=uAlpha*spg; if(m==44){ al=clamp(.26+.75*pow(1.-nv,4.)+dot(uSunC*min(G,6.)*Fr*dl*sh,vec3(.3)),0.,.96); if(uSchade>.35){ vec2 q=abs(vR.x)>.7?vO.zy:vO.xy; float b=1.; for(int i=0;i<3;i++){ vec2 e=q-vec2(float(i)*.55-.5,1.1+.13*float(i%2)); float w=atan(e.y,e.x)*2.6+ns(e*9.)*1.3,l=length(e); b=min(b,max(abs(fract(w)-.5)*l*1.6,l-.15-.32*uSchade)); b=min(b,max(abs(l-.1-.05*ns(vec2(w*2.,1.)))*1.4,l-.3)); } float k=smoothstep(.006,.001,b); c=mix(c,vec3(.75)*(amb+uSunC*.2),k); al=max(al,k*.85); } }
 if(uNight>.05&&uKop.w>0.){ vec3 Q=vP-vec3(uKop.x,.7,uKop.y); float d=length(Q); vec2 f=vec2(sin(uKop.z),cos(uKop.z)); float k=smoothstep(.8,.97,dot(normalize(Q.xz),f)); c+=a*vec3(1.,.93,.78)*k*uNight*22./(6.+d*d*.06)*step(.5,d); }
 o=vec4(uitvoer(mix(c,mk,mist)),al); }`;

// Texturen: alles wordt bij het laden op de grafische kaart berekend (17 naadloze lagen)
const STOF = `#version 300 es
precision highp float; precision highp int; in vec2 q; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform int uL;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.31); }
float pn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,n),b=mod(i+1.,n); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fb(vec2 u,float n){ return pn(u*n,n)*.5+pn(u*n*2.,n*2.)*.27+pn(u*n*4.,n*4.)*.15+pn(u*n*8.,n*8.)*.08; }
vec3 vor(vec2 u,float n){ vec2 p=u*n,i=floor(p); float d=9.,e=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y),w=mod(g,n); vec2 c=g+.5+(vec2(h1(w),h1(w+17.))-.5)*.9; float a=h1(w+5.)*6.28; vec2 r=p-c; r=vec2(r.x*cos(a)+r.y*sin(a),-r.x*sin(a)+r.y*cos(a))*vec2(1.,1.7); float l=length(r); if(l<d){ e=d; d=l; id=w; } else e=min(e,l); } return vec3(d,h1(id+3.),e-d); }
// geeft kleur (1 = gemiddeld), hoogte in xyz,w ; r = ruwheid
vec4 laag(vec2 u,out float r){ r=.85; float f8=fb(u,8.),f32=fb(u,32.);
 if(uL==0){ float y=u.y*24.,R=floor(y),x=u.x*8.+.5*mod(R,2.); vec2 id=vec2(mod(floor(x),8.),R),f=vec2(fract(x),fract(y)); float dx=min(f.x,1.-f.x)*.2,dy=min(f.y,1.-f.y)*.0667,w=(f32-.5)*.004; float m=smoothstep(.0035,.0075,min(dx,dy)+w); float t=h1(id+2.),t2=h1(id+9.); vec3 c=vec3(1.)*(.72+.52*t); c*=mix(vec3(1.1,.97,.9),vec3(.9,.98,1.08),t2); if(t>.9) c*=.62; c*=.84+.32*f32; vec3 j=vec3(.98,1.03,1.05)*(.8+.3*f32); r=.86; return vec4(mix(j,c,m),m*.9+f32*.22+(t2-.5)*.12); }
 if(uL==1){ float x=u.x*8.,y=u.y*7.; vec2 id=vec2(mod(floor(x),8.),floor(y)); float fx=fract(x),fy=fract(y),t=h1(id+4.); float g=.5-.5*cos(6.2832*pow(fx,.8)); float h=g*.75+(1.-fy)*.55; float rand=smoothstep(.0,.06,fy)*smoothstep(1.,.97,fy); vec3 c=vec3(.8+.42*t)*(.78+.45*f32)*mix(.42,1.,rand)*(.62+.5*g); c=mix(c,vec3(.7,.86,.55),smoothstep(.62,.8,f8)*.22); r=.62; return vec4(c,h*1.6*mix(.6,1.,rand)); }
 if(uL==2){ float y=u.y*16.,R=floor(y),x=u.x*8.+.5*mod(R,2.); vec2 id=vec2(mod(floor(x),8.),R),f=vec2(fract(x),fract(y)); float dx=min(f.x,1.-f.x)*.2,dy=min(f.y,1.-f.y)*.1,d=min(dx,dy)+(f32-.5)*.005,m=smoothstep(.002,.009,d); float t=h1(id+7.),t2=h1(id+21.); vec3 c=vec3(.66+.6*t)*mix(vec3(1.14,.96,.86),vec3(.88,.98,1.14),t2)*(.8+.4*f32); vec3 j=mix(vec3(.5,.47,.4),vec3(.42,.52,.28),smoothstep(.5,.7,f8)); r=.8; return vec4(mix(j,c,m),smoothstep(0.,.02,d)*.9+f32*.2+(t2-.5)*.25); }
 if(uL==3){ float y=u.y*4.,R=floor(y),x=u.x*4.+.5*mod(R,2.); vec2 id=vec2(mod(floor(x),4.),R),f=vec2(fract(x),fract(y)); float d=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.3+(f32-.5)*.004,m=smoothstep(.0015,.006,d); float t=h1(id+3.); vec3 c=vec3(.88+.24*t)*(.84+.32*f32)*(.9+.2*f8); r=.85; return vec4(mix(vec3(.42,.43,.33),c,m),smoothstep(0.,.012,d)*.8+f32*.12+(t-.5)*.18); }
 if(uL==4){ float g=h1(floor(u*512.)),g2=pn(u*170.,170.); vec3 c=vec3(.76+.3*g2+.24*(g-.5)+.28*(f8-.5)); float k=abs(pn(u*3.,3.)*.6+pn(u*12.,12.)*.3+pn(u*48.,48.)*.1-.52),kr=smoothstep(.006,.0015,k)*smoothstep(.45,.62,pn(u*2.+.3,2.)); c*=1.-.5*kr; c=mix(c,c*vec3(.8),smoothstep(.62,.7,pn(u*4.+9.,4.))*.35); r=.78; return vec4(c,g2*.35+g*.12-kr*.4); }
 if(uL==5){ float a=pn(u*vec2(128.),128.),b=pn(u*vec2(256.,64.)+a,64.),k=fb(u,16.); vec3 c=vec3(.42+.42*a+.42*b)*(.7+.55*k); c*=mix(vec3(1.16,1.02,.78),vec3(.84,.98,.92),smoothstep(.3,.7,f8)); r=.9; return vec4(c,b*.5+a*.4+k*.4); }
 if(uL==6){ r=.9; return vec4(vec3(.9+.12*f8+.1*f32),f32*.4+f8*.1); }
 if(uL==7){ float x=u.x*8.; float id=floor(x),f=fract(x),m=smoothstep(.0,.05,min(f,1.-f)); float g=pn(vec2(u.x*96.+h1(vec2(id,1.))*9.,u.y*6.),96.)*.6+pn(vec2(u.x*192.,u.y*16.),192.)*.4; r=.7; return vec4(vec3(.72+.5*g)*(.85+.3*h1(vec2(id,4.)))*mix(.4,1.,m),m*.8+g*.25); }
 if(uL==8){ float f=fract(u.x*5.),h=smoothstep(.08,.18,f)*smoothstep(.62,.52,f); r=.42; return vec4(vec3(.93+.1*f8)*(.86+.18*h),h*1.4); }
 if(uL==9){ float g=pn(vec2(u.x*22.+pn(u*5.,5.)*3.,u.y*5.),22.),g2=pn(vec2(u.x*64.,u.y*16.),64.); float h=1.-abs(g*2.-1.); r=.92; return vec4(vec3(.55+.6*h*.7+.4*g2),h*1.1+g2*.4); }
 if(uL==10){ vec3 v=vor(u,14.),w=vor(u+.37,26.); float m=smoothstep(.5,.3,v.x); vec3 bl=mix(vec3(.62,.95,.45),vec3(1.05,1.25,.55),v.y)*(1.1-.6*v.x); vec3 gr=vec3(.5,.42,.32)*(.7+.6*w.y); r=.8; return vec4(mix(gr,bl,m*step(.22,v.y)),m*.9+(1.-w.x)*.3); }
 if(uL==11){ float g=h1(floor(u*400.)); r=.7; return vec4(vec3(.88+.12*g+.16*f8),f32*.25+g*.05); }
 if(uL==13){ vec3 v=vor(u,16.),w=vor(u+.41,30.); float d=min(v.x,w.x*1.1); vec3 c=vec3(1.5-1.5*d)*(.62+.6*(v.x<w.x*1.1?v.y:w.y)); r=.7; return vec4(max(c,.18),(1.-d)*1.6); }
 if(uL==14){ vec2 w=u*48.,f=fract(w); float o=mod(floor(w.x)+floor(w.y),2.); float a=sin(f.x*3.1416),b=sin(f.y*3.1416); float h=o>.5?a*.5+b:b*.5+a; r=.95; return vec4(vec3(.8+.14*h)*(.92+.16*f8),h*.5+f32*.2); }
 if(uL==15){ float t=fract((u.x+u.y)*56.),h=smoothstep(.0,.3,t)*smoothstep(1.,.6,t); float g=pn(u*vec2(90.,24.),1.*90.); r=.95; return vec4(mix(vec3(1.2,1.16,1.08),vec3(.84,.88,.95),h)*(.78+.3*g),h*.6); }
 if(uL==16){ float g=pn(vec2(u.x*70.+pn(u*4.,4.)*3.,u.y*4.),70.),k=pn(vec2(u.x*200.,u.y*6.),200.); r=.5; return vec4(vec3(.55+.55*g+.35*k),g*.7+k*.4); }
 return vec4(1); }
void main(){ vec2 u=q*.5+.5; float r; if(uL==12){ // bladtros met uitsparing
   vec4 c=vec4(.5,.5,.5,0.); float tw=1.; for(int i=0;i<6;i++){ float a=float(i)*1.05+.3; vec2 d=vec2(cos(a),sin(a)),p=u-.5; float t=clamp(dot(p,d),0.,.4); tw=min(tw,length(p-d*t)); } if(tw<.007) c=vec4(.3,.25,.2,1.);
   for(int i=0;i<110;i++){ float f=float(i); float a=h1(vec2(f,1.))*6.2832,l=sqrt(h1(vec2(f,2.)))*.44; vec2 p=u-.5-vec2(cos(a),sin(a))*l; float b=a+(h1(vec2(f,3.))-.5)*2.2; p=vec2(p.x*cos(b)+p.y*sin(b),-p.x*sin(b)+p.y*cos(b)); float sz=.042+.02*h1(vec2(f,4.)); p/=vec2(sz,sz*.52); float e=dot(p,p); if(e<1.){ float v=.3+.42*h1(vec2(f,5.))*(1.-.35*step(abs(p.y),.08)); c=vec4(vec3(v)*(.8+.2*p.x),1.); } } o0=c; o1=vec4(.5,.5,1.,1.); return; }
 vec4 c=laag(u,r); float e=1./512.,k; vec4 cx=laag(fract(u+vec2(e,0.)),k),cy=laag(fract(u+vec2(0.,e)),k); vec2 n=-vec2(cx.w-c.w,cy.w-c.w)*1.5; o0=vec4(clamp(c.rgb*.5,0.,1.),r); o1=vec4(clamp(n*.5+.5,0.,1.),clamp(.55+c.w*.5,.4,1.),1.); }`;
const VIERKANT = `#version 300 es
out vec2 q; void main(){ q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; gl_Position=vec4(q,1.,1.); }`;
const AO = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D uD; uniform vec2 uA,uPx; uniform vec2 uNF; float h11(vec2 p){ vec3 k=fract(vec3(p.xyx)*.1031); k+=dot(k,k.yzx+33.33); return fract((k.x+k.y)*k.z); }
float zl(vec2 u){ float d=texture(uD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); } vec3 ps(vec2 u){ vec2 tz=vec2(textureSize(uD,0)); u=(clamp(floor(u*tz),vec2(0.),tz-1.)+.5)/tz; float z=zl(u); return vec3((u*2.-1.)*uA*z,z); }
void main(){ vec2 tz=vec2(textureSize(uD,0)),u=(floor((q*.5+.5)*tz+.25)+.5)/tz; vec3 p=ps(u); if(p.z>140.){ o=vec4(1); return; } vec3 dx=ps(u+vec2(uPx.x,0))-p,dx2=p-ps(u-vec2(uPx.x,0)),dy=ps(u+vec2(0,uPx.y))-p,dy2=p-ps(u-vec2(0,uPx.y)); if(abs(dx2.z)<abs(dx.z)) dx=dx2; if(abs(dy2.z)<abs(dy.z)) dy=dy2; vec3 n=normalize(cross(dy,dx)); if(dot(n,p)>0.) n=-n;
 vec2 cel=mod(floor(gl_FragCoord.xy),4.); float ph=(cel.x*4.+cel.y+.5)/16.*.5236*12.+h11(gl_FragCoord.xy)*.4,s=0.; float jt=fract((cel.x+cel.y*4.)*.5625+.03); for(int i=0;i<12;i++){ float f=(float(i)+jt)/12.,a=ph+float(i)*2.4; vec2 v=u+vec2(cos(a),sin(a))*f*clamp(.9/p.z,.004,.075)/uA; vec3 d=ps(v)-p; float l=length(d); s+=max(dot(d,n)/l-.12,0.)*smoothstep(1.6,.2,l); } o=vec4(clamp(1.-s/12.*2.6,0.,1.)); }`;
const EIND = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D uC,uD,uO; uniform vec2 uA,uNF,uPx; uniform mat4 uV; uniform vec3 uHor; uniform float uBlur,uT,uNight,uWy,uBin,uRegen,uLicht;${RUIS}
float zl(vec2 u){ float d=texture(uD,u).r*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); } vec3 ps(vec2 u){ float z=zl(u); return vec3((u*2.-1.)*uA*z,-z); }
void main(){ vec2 u=q*.5+.5; vec4 k=texture(uC,u); vec3 c=k.rgb;
 if(uBlur>.001){ vec2 d=(u-vec2(.5,.52)); float r=smoothstep(.22,.75,length(d))*uBlur; if(r>.002){ for(int i=1;i<6;i++) c+=texture(uC,u-d*r*float(i)*.2).rgb; c/=6.; } }
 float z=zl(u); if(k.a<.985&&z<400.){ // spiegeling in het water
  vec3 p=ps(u); vec3 N=normalize(mat3(uV)*vec3(0,1,0)); vec3 wp=transpose(mat3(uV))*(p-uV[3].xyz); float w=(ns(vec2(wp.x*.9+uT*.5,wp.z*2.2))-.5); vec3 R=reflect(normalize(p),normalize(N+mat3(uV)*vec3(w*.035,0.,w*.02))); float st=.35+z*.012,t=st; float hit=0.; vec2 hu; for(int i=0;i<30;i++){ if(uRegen>.0&&i>21) break; vec3 s=p+R*t; if(s.z>-.3) break; hu=s.xy/(-s.z*uA)*.5+.5; if(hu.x<0.||hu.x>1.||hu.y>1.||hu.y<0.) break; float dz=-s.z-zl(hu); if(dz>0.&&dz<st*2.6+1.){ hit=1.; break; } t+=st; st*=1.14; }
  if(hit>.5){ vec4 h=texture(uC,hu); if(h.a>.985){ float r=smoothstep(0.,.08,1.-hu.y)*smoothstep(0.,.05,hu.x)*smoothstep(0.,.05,1.-hu.x); c=mix(c,h.rgb*.86,(1.-k.a)*r); } } }
 float a=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++) a+=texture(uO,u+(vec2(i,j)-1.5)*uPx*2.).r; a/=16.; a=mix(a,1.,clamp((1.-k.a)*8.,0.,1.)); c*=mix(1.,a,(uBin>.5?.5:.85)*(1.-smoothstep(60.,140.,z)));
 vec3 b=textureLod(uC,u,4.).rgb*.5+textureLod(uC,u+uPx*24.,5.).rgb*.3+textureLod(uC,u-uPx*24.,5.).rgb*.3; c+=max(b-.82,0.)*(.35+uNight*.7);
 vec3 s=c-(texture(uC,u+vec2(uPx.x,0)).rgb+texture(uC,u-vec2(uPx.x,0)).rgb+texture(uC,u+vec2(0,uPx.y)).rgb+texture(uC,u-vec2(0,uPx.y)).rgb)*.25; if(uBlur<.001) c+=s*.22;
 if(uRegen>.02&&uBin<.5){ vec3 d=transpose(mat3(uV))*vec3(q*uA,-1.); float az=atan(d.z,d.x),el=d.y/max(length(d.xz),.05),r=0.; for(int i=0;i<3;i++){ float S=26.+float(i)*19.; vec2 w=vec2(az*S+el*S*.07,el*(2.6+float(i)*1.5)+uT*(4.6-float(i)*.5)); float ko=floor(w.x); w.y+=h2(vec2(ko,float(i)))*9.; vec2 id=vec2(ko,floor(w.y)),f=fract(w); float h=h2(id+float(i)*13.); r+=step(.45,h)*smoothstep(.045,.0,abs(f.x-.2-.6*fract(h*31.)))*smoothstep(.0,.5,f.y)*smoothstep(.72,.5,f.y)*(1.-float(i)*.22); } c+=r*uRegen*uLicht*.2; }
 float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.02); c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.97,.99,1.03),vec3(1.03,1.,.95),l); c*=1.-.28*pow(length(q*vec2(.72,.78)),3.2); o=vec4(c+(h2(gl_FragCoord.xy+uT)-.5)*.012,1.); }`;

function maakEngine(cv, opt = {}) {
  const gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false }); if (!gl) return null;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
  const P = prog(VS, FS), GR = prog(GVS, FS), S = prog(`#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec4 n; layout(location=2) in vec4 c; uniform mat4 uVP,uM; uniform float uT; out vec2 vUV; out vec3 vW3; flat out int vM; ${HOEKUV} ${WAAI} ${HUID} void main(){ int k=int(c.a*255.+.5); vM=k; vUV=hoek(int(n.w*127.+.5)); vec4 q=vec4(p,1.); if(uSk==1||uSk==3) q=bot()*q; if(uSk==3){ k=57; vM=57; } else if(uSk==2) q.xyz=deuken(p).xyz; vec4 w=uM*q; w.xyz=waai(w.xyz,k,uT); vW3=w.xyz; gl_Position=uVP*w; }`, `#version 300 es
precision highp float; precision mediump sampler2DArray; in vec2 vUV; in vec3 vW3; flat in int vM; uniform sampler2DArray uA; uniform vec4 uHuisA,uHuisB; uniform vec4 uLampen[4]; vec3 inHuis(vec3 p){ vec2 d=p.xz-uHuisA.xy; return vec3(d.x*uHuisA.z-d.y*uHuisA.w,p.y,d.x*uHuisA.w+d.y*uHuisA.z); } void main(){ if(uHuisB.w>.5&&(vM==3||vM==46||vM==47)){ vec3 h=inHuis(vW3); if(abs(h.x)<uHuisB.x+.4&&abs(h.z)<uHuisB.y+.4&&h.y<uHuisB.z+6.) discard; } if(vM==25&&texture(uA,vec3(vUV,12.)).a<.4) discard; }`), H = prog(VIERKANT, `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec3 uR,uU,uF; uniform vec2 uA;${HEMEL}
void main(){ vec3 d=normalize(uF+uR*q.x*uA.x+uU*q.y*uA.y); vec3 c=lucht(d); float w=wolk(d,uT); vec3 l=normalize(d+uSun*.05); float w2=wolk(l,uT); c=mix(c,mix(uHor*.95+uSunC*.3,uHor*.62+uSunC*.05,w2*.75),w*.88); c+=uNight*step(.9985,h2(floor(d.xz/(max(d.y,.01)+.3)*160.)))*(1.-w)*.7*step(.02,d.y);
 c+=uSunC*smoothstep(.9994,.9998,dot(d,uSun))*8.*(1.-uNight)*(1.-w*.8); o=vec4(uitvoer(c),1.); }`), D = prog(`#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec4 c; layout(location=2) in vec2 k; uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vK;
void main(){ vK=k; vC=c; gl_Position=uVP*vec4(p.xyz+(uR*k.x+uU*k.y)*p.w,1.); }`, `#version 300 es
precision mediump float; in vec4 vC; in vec2 vK; out vec4 o; void main(){ float r=length(vK); if(r>1.) discard; o=vec4(vC.rgb,vC.a*(1.-r*r)); }`), GEN = prog(VIERKANT, STOF), OCC = prog(VIERKANT, AO), EI = prog(VIERKANT, EIND);
  const E_tex = {}, leeg = gl.createVertexArray(); gl.bindVertexArray(leeg);
  // texturen bakken
  const TS = opt.licht ? 512 : 1024, NL = 22, tA = gl.createTexture(), tB = gl.createTexture(), fT = gl.createFramebuffer(), an = gl.getExtension('EXT_texture_filter_anisotropic'); for (const t of [tA, tB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, TS, TS, NL); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fT); gl.viewport(0, 0, TS, TS); gl.useProgram(GEN.p); for (let i = 0; i < NL; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tA, 0, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, tB, 0, i); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.uniform1i(GEN.u.uL, { 17: 0, 18: 0, 19: 1, 20: 7, 21: 3 }[i] ?? i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  for (const t of [tA, tB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  // gebakken materialen (losse bestanden) over de berekende lagen heen laden; het spel draait intussen al door
  E_tex.laad = async (map, klaar) => { const RO = { 0: .88, 1: .74, 2: .82, 3: .88, 4: .82, 5: .92, 6: .92, 7: .8, 9: .94, 10: .8, 11: .78, 17: .9, 18: .9, 19: .8, 20: .42, 21: .2 }, cv = document.createElement('canvas'); cv.width = cv.height = TS; const c = cv.getContext('2d', { willReadFrequently: true }), haal = u => new Promise((ja, nee) => { const i = new Image(); i.onload = () => ja(i); i.onerror = nee; i.src = u; }); let n = 0; const alle = Object.keys(RO); await Promise.all(alle.map(async k => { try { const [a, b] = await Promise.all([haal(`${map}${k}k.webp`), haal(`${map}${k}r.webp`)]); c.drawImage(a, 0, 0, TS, TS); const A = c.getImageData(0, 0, TS, TS).data, r = RO[k] * 255; for (let i = 3; i < A.length; i += 4) A[i] = clamp(r + (110 - A[i - 1]) * .12, 0, 255); c.drawImage(b, 0, 0, TS, TS); const B = c.getImageData(0, 0, TS, TS).data; for (let i = 0; i < B.length; i += 4) { B[i] = clamp(127.5 + (B[i] - 127.5) * 2.4, 0, 255); B[i + 1] = clamp(127.5 + (B[i + 1] - 127.5) * 2.4, 0, 255); } gl.activeTexture(gl.TEXTURE5); for (const [t, d] of [[tA, A], [tB, B]]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, +k, TS, TS, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); } n++; } catch (e) { console.warn('materiaal', k, 'niet geladen'); } })); gl.activeTexture(gl.TEXTURE5); for (const t of [tA, tB]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } gl.activeTexture(gl.TEXTURE0); klaar?.(n); };
  // tekendoel met anti-aliasing, plus kleur- en dieptetextuur voor de nabewerking
  let doel = null; const maakDoel = (w, h) => { if (doel && doel.w === w && doel.h === h) return; if (doel) { for (const t of [doel.c, doel.d, doel.o]) gl.deleteTexture(t); for (const f of [doel.m, doel.f, doel.fo]) gl.deleteFramebuffer(f); for (const r of [doel.rc, doel.rd]) gl.deleteRenderbuffer(r); }
    const tex = (i, f, t, w, h, lin, mip) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); if (mip) gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, i, w, h); else gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), ow = Math.max(1, w >> 1), oh = Math.max(1, h >> 1), rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return r; }; const d_ = { w, h, ow, oh, c: tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, w, h, true, true), d: tex(gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL, gl.UNSIGNED_INT_24_8, w, h), o: tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ow, oh, true), rc: rb(gl.RGBA8), rd: rb(gl.DEPTH24_STENCIL8), m: gl.createFramebuffer(), f: gl.createFramebuffer(), fo: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, d_.m); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, d_.rc); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, d_.rd); gl.bindFramebuffer(gl.FRAMEBUFFER, d_.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d_.c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, d_.d, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, d_.fo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d_.o, 0); doel = d_; };
  const SZ = opt.licht ? 2048 : 4096, st = gl.createTexture(), sf = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, st);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SZ, SZ, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, st, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const MAXP = 900, pd = new Float32Array(MAXP * 40), pv = gl.createVertexArray(), pb = gl.createBuffer(), pi = gl.createBuffer();
  gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pd.byteLength, gl.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 40, o); });
  { const ix = new Uint16Array(MAXP * 6); for (let i = 0; i < MAXP; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); } gl.bindVertexArray(null);
  const ID = M4.trs(0, 0, 0), E = { gl, ID, tex: E_tex };
  E.licht = !!opt.licht;
  // lichtkaart: per plek hoeveel lantaarnlicht er valt (b) en waar het vandaan komt (rg, in 32 m). Eén texture, dus alle lantaarns kosten samen niets extra.
  E.lk = { t: gl.createTexture(), h: 1 }; E.lichtkaart = (L, H) => { const n = 1024, m = 2 * H / n, I = new Float32Array(n * n), X = new Float32Array(n * n), Z = new Float32Array(n * n), r = Math.ceil(19 / m); for (const [x, z] of L) { const i0 = Math.round((x + H) / m), j0 = Math.round((z + H) / m); for (let j = Math.max(0, j0 - r); j <= Math.min(n - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(n - 1, i0 + r); i++) { const dx = x + H - (i + .5) * m, dz = z + H - (j + .5) * m, d = Math.hypot(dx, dz); if (d > 19) continue; const w = (1 - (d / 19) ** 2) ** 2 / (1 + (d / 5.5) ** 2), o = j * n + i; I[o] += w; X[o] += dx * w; Z[o] += dz * w; } } const u = new Uint8Array(n * n * 4); for (let o = 0; o < n * n; o++) { const w = I[o] || 1; u[o * 4] = 127.5 + X[o] / w / 16 * 127; u[o * 4 + 1] = 127.5 + Z[o] / w / 16 * 127; u[o * 4 + 2] = Math.min(255, I[o] * 230); u[o * 4 + 3] = 255; } gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, E.lk.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, u); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); E.lk.h = H; }; E.lichtkaart([], 1);
  E.mesh = b => {
    if (!b.nv) return null; const kort = b.nv < 65536; const va = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(va);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.f.subarray(0, b.nv * 5), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, kort ? new Uint16Array(b.ix) : new Uint32Array(b.ix), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.bindVertexArray(null); const n = b.ix.length; return { va, n, t: kort ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, weg() { gl.deleteVertexArray(va); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
  };
  // mesh met botgewichten: afwisselend plaats, normaal, kleur, botnummers en gewichten (28 bytes)
  E.huid2 = (f32, ix, lod) => [ix, lod].map(x => { const m = E.huid(f32, x); m.t = gl.UNSIGNED_SHORT; return m; });
  E.mensTex = (url, klein) => { const t = gl.createTexture(), r = { t, klaar: false }, zet = () => { gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t); }; zet(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 112, 106, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0); const im = new Image(); im.onload = () => { let b = im; if (klein) { b = document.createElement('canvas'); b.width = im.width / 2; b.height = im.height / 2; b.getContext('2d').drawImage(im, 0, 0, b.width, b.height); } zet(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); r.klaar = true; }; im.src = url; return r; };
  E.huid = (f32, ix) => { const va = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); for (const [l, n, t, no, o] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [6, 4, gl.UNSIGNED_BYTE, false, 20], [7, 4, gl.UNSIGNED_BYTE, true, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, no, 28, o); } gl.bindVertexArray(null); return { va, n: ix.length }; };
  // gras rond de speler: één pol, duizenden keren
  E.gras = { n: 0, maak(b, max) { const m = E.mesh(b); this.m = m; this.buf = gl.createBuffer(); gl.bindVertexArray(m.va); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, max * 44, gl.DYNAMIC_DRAW); for (const [l, n, o] of [[3, 4, 0], [4, 4, 16], [5, 3, 32]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); }, zet(f, n) { this.n = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.subarray(0, n * 11)); } } };
  const teken = m => { gl.bindVertexArray(m.va); gl.drawElements(gl.TRIANGLES, m.n, m.t || gl.UNSIGNED_INT, 0); };
  // s: { cam, doel, fov, licht, mist, grond, chunks:[{mesh,x,z,r}], dyn:[{mesh,m,t,t2,a}], delen, kop, tijd }
  E.render = s => {
    const w = cv.width, h = cv.height, as = w / h, L = s.licht, view = M4.look(s.cam, s.doel), VP = M4.mul(M4.persp(s.fov, as, .25, 1600), view);
    const R = [view[0], view[4], view[8]], U = [view[1], view[5], view[9]], F = [-view[2], -view[6], -view[10]];
    maakDoel(w, h); gl.colorMask(true, true, true, true);
    const leegT = E.leegMens || (E.leegMens = (() => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.activeTexture(gl.TEXTURE0); return t; })());
    const bot = (u, d) => { if (d.bot) { gl.uniform1i(u.uSk, 3); if (u.uMens) { gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, d.tex.t); gl.uniform1i(u.uMens, 9); gl.activeTexture(gl.TEXTURE0); } gl.uniformMatrix4fv(u['uBot[0]'], false, d.bot); } else if (d.deuk) { gl.uniform1i(u.uSk, 2); gl.uniform4fv(u['uDeuk[0]'], d.deuk); } else gl.uniform1i(u.uSk, 0); if (u.uSchade) gl.uniform1f(u.uSchade, d.sch || 0); }, vast = s.dyn.filter(d => !d.a), blend = s.dyn.filter(d => d.a);
    const g = 95, fx = s.mid[0] + F[0] * 45, fz = s.mid[2] + F[2] * 45, q = 2 * g / SZ, sx = Math.round(fx / q) * q, sz = Math.round(fz / q) * q, sd = L.sun;
    const LV = M4.mul(M4.ortho(g, 1, 420), M4.look([sx + sd[0] * 200, sd[1] * 200, sz + sd[2] * 200], [sx, 0, sz]));
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sf); gl.viewport(0, 0, SZ, SZ); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(S.p); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tA); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tB); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(S.u.uA, 1); gl.uniform1f(S.u.uT, s.tijd); if (s.huis) { gl.uniform4f(S.u.uHuisA, s.huis.x, s.huis.z, Math.cos(s.huis.a), Math.sin(s.huis.a)); gl.uniform4f(S.u.uHuisB, s.huis.w / 2, s.huis.d / 2, s.huis.h, 1); } else gl.uniform4f(S.u.uHuisB, 0, 0, 0, 0); gl.uniformMatrix4fv(S.u.uVP, false, LV); gl.uniformMatrix4fv(S.u.uM, false, ID); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2);
    for (const c of s.chunks) if (Math.hypot(c.x - fx, c.z - fz) < (c.max ? 40 : g * 1.45) + c.r) teken(c.mesh);
    for (const d of s.dyn) if (!d.a && !d.ver) { bot(S.u, d); gl.uniformMatrix4fv(S.u.uM, false, d.m); teken(d.mesh); } gl.uniform1i(S.u.uSk, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, doel.m); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const zet = u => { gl.uniform3fv(u.uSun, sd); gl.uniform3fv(u.uSunC, L.sunC); gl.uniform3fv(u.uZen, L.zen); gl.uniform3fv(u.uHor, L.hor); gl.uniform1f(u.uNight, L.nacht); gl.uniform1f(u.uT, s.tijd); gl.uniform1f(u.uBew, s.bew || 0); };
    const tf = Math.tan(s.fov / 2); gl.useProgram(H.p); zet(H.u); gl.uniform3fv(H.u.uR, R); gl.uniform3fv(H.u.uU, U); gl.uniform3fv(H.u.uF, F); gl.uniform2f(H.u.uA, tf * as, tf); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(leeg); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const huisU = u => { const h = s.huis; if (h) { gl.uniform4f(u.uHuisA, h.x, h.z, Math.cos(h.a), Math.sin(h.a)); gl.uniform4f(u.uHuisB, h.w / 2, h.d / 2, h.h, 1); if (u['uLampen[0]']) gl.uniform4fv(u['uLampen[0]'], h.lampen); } else gl.uniform4f(u.uHuisB, 0, 0, 0, 0); };
    const basis = u => { zet(u); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uL, false, LV); gl.uniform3fv(u.uCam, s.cam); gl.uniform1f(u.uFog, s.mist); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uLamp, 1); gl.uniform4fv(u.uKop, s.kop || [0, 0, 0, 0]); gl.uniform3f(u.uTint, 1, 1, 1); gl.uniform3f(u.uTint2, 1, 1, 1); gl.uniform1i(u.uSh, 0); gl.uniform1i(u.uA, 1); gl.uniform1i(u.uB, 2); gl.uniform1f(u.uSz, SZ); if (u.uMens) gl.uniform1i(u.uMens, 9); gl.uniform1i(u.uLK, 6); gl.uniform1f(u.uLH, E.lk.h); gl.uniform1f(u.uNat, s.nat || 0); gl.uniform1f(u.uRegen, s.regen || 0); huisU(u); };
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, E.lk.t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st); gl.useProgram(P.p); const u = P.u; basis(u); gl.uniformMatrix4fv(u.uM, false, ID);
    // grond in schildersvolgorde; water maakt een gat (stencil), daarin liggen oevers en het lagere wateroppervlak
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(255); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.stencilFunc(gl.ALWAYS, 0, 255); teken(s.lagen.onder); if (s.lagen.gat) { gl.stencilFunc(gl.ALWAYS, 1, 255); gl.colorMask(false, false, false, false); teken(s.lagen.gat); gl.colorMask(true, true, true, true); } gl.stencilFunc(gl.ALWAYS, 0, 255); teken(s.lagen.boven);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); if (s.lagen.put) { gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.stencilFunc(gl.EQUAL, 1, 255); teken(s.lagen.put); } gl.stencilFunc(gl.EQUAL, 0, 255); gl.colorMask(false, false, false, false); teken(s.diep); gl.colorMask(true, true, true, true); gl.disable(gl.STENCIL_TEST);
    if (E.gras.n) { gl.useProgram(GR.p); basis(GR.u); gl.uniform1f(GR.u.uStraal, s.gras); gl.uniform3fv(GR.u.uMid, s.mid); gl.bindVertexArray(E.gras.m.va); gl.drawElementsInstanced(gl.TRIANGLES, E.gras.m.n, E.gras.m.t, 0, E.gras.n); gl.useProgram(P.p); }
    for (const c of s.chunks) { const dx = c.x - s.cam[0], dz = c.z - s.cam[2], d = Math.hypot(dx, dz); if (d > (c.max ? Math.min(c.max, s.zicht * .4) : s.zicht) + c.r) continue; if (d > c.r * 1.6) { const side = Math.abs(dx * R[0] + dz * R[2]), dep = dx * F[0] + dz * F[2]; if (dep < -c.r || side > Math.max(dep, 0) * tf * as * 1.15 + c.r * 1.7) continue; } teken(c.mesh); }
    let bl = false; for (const d of [...vast, ...blend]) { bot(u, d); if (d.a && !bl) { bl = true; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); } gl.uniformMatrix4fv(u.uM, false, d.m); gl.uniform3fv(u.uTint, d.t || [1, 1, 1]); gl.uniform3fv(u.uTint2, d.t2 || [1, 1, 1]); gl.uniform1f(u.uLamp, d.mat ? -1 : 1); if (d.a) gl.uniform1f(u.uAlpha, d.a); teken(d.mesh); }
    const n = Math.min(s.delen.length, MAXP); if (n) {
      for (let i = 0; i < n; i++) { const p = s.delen[i], k = p.t / p.m, al = (p.a || 1) * k, r = p.s * (p.g ? 1 + (1 - k) * p.g : 1); for (let j = 0; j < 4; j++) pd.set([p.x, p.y, p.z, r, p.c[0], p.c[1], p.c[2], al, j === 1 || j === 2 ? 1 : -1, j > 1 ? 1 : -1], i * 40 + j * 10); }
      gl.useProgram(D.p); gl.uniformMatrix4fv(D.u.uVP, false, VP); gl.uniform3fv(D.u.uR, R); gl.uniform3fv(D.u.uU, U); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pd.subarray(0, n * 40)); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
    } gl.depthMask(true); gl.disable(gl.BLEND);
    // nabewerking: contactschaduw, spiegeling, gloed, bewegingsonscherpte, kleur
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, doel.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, doel.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(leeg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, doel.c); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, doel.fo); gl.viewport(0, 0, doel.ow, doel.oh); gl.useProgram(OCC.p); gl.bindTexture(gl.TEXTURE_2D, doel.d); gl.uniform1i(OCC.u.uD, 0); gl.uniform2f(OCC.u.uA, tf * as, tf); gl.uniform2f(OCC.u.uPx, 1 / w, 1 / h); gl.uniform2f(OCC.u.uNF, .25, 1600); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(EI.p); const e = EI.u; gl.bindTexture(gl.TEXTURE_2D, doel.c); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, doel.d); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, doel.o); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(e.uC, 0); gl.uniform1i(e.uD, 3); gl.uniform1i(e.uO, 4); gl.uniform2f(e.uA, tf * as, tf); gl.uniform2f(e.uNF, .25, 1600); gl.uniform2f(e.uPx, 1 / w, 1 / h); gl.uniformMatrix4fv(e.uV, false, view); gl.uniform1f(e.uBin, s.binnen ? 1 : 0); gl.uniform1f(e.uBlur, s.vaag || 0); gl.uniform1f(e.uT, s.tijd % 100); gl.uniform1f(e.uNight, L.nacht); gl.uniform1f(e.uRegen, s.regen || 0); gl.uniform1f(e.uLicht, lerp(1, .3, L.nacht)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  };
  return E;
}
