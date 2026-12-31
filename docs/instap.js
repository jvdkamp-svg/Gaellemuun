// In- en uitstappen: banen voor heup, voeten en handen in autocoördinaten (x = links van de auto, z = vooruit).
// kant 1 = links (bestuurder), -1 = rechts. k loopt van 0 (naast de auto) naar 1 (zit).
const Instap = (() => {
  // vloeiende lijn door punten [t, x, y, z]
  const baan = (L, k) => { const n = L.length - 1; if (k <= L[0][0]) return L[0].slice(1); if (k >= L[n][0]) return L[n].slice(1); let i = 0; while (L[i + 1][0] < k) i++; const a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(n, i + 2)], h = c[0] - b[0], f = (k - b[0]) / h, f2 = f * f, f3 = f2 * f; return [1, 2, 3].map(e => { const m1 = (c[e] - a[e]) / (c[0] - a[0] || 1) * h, m2 = (d[e] - b[e]) / (d[0] - b[0] || 1) * h; return (2 * f3 - 3 * f2 + 1) * b[e] + (f3 - 2 * f2 + f) * m1 + (3 * f2 - 2 * f3) * c[e] + (f3 - f2) * m2; }); };
  const zacht = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const soort = T => T.smal ? 'fiets' : T.r2 ? 'trekker' : 'auto';
  // waar sta je om het portier te openen, en waar om in te stappen
  const sta = (T, kant) => { const s = soort(T); if (s === 'fiets') return [[kant * .5, -.3], [kant * .5, -.3]]; if (s === 'trekker') return [[kant * 1.42, .62], [kant * 1.2, .5]]; const z1 = T.deur ? T.deur.z1 : T.zit[2] - .3; return [[kant * (T.w / 2 + .5), z1 - .16], [kant * (T.w / 2 + .42), Math.min(T.zit[2] + .02, z1 + .42)]]; };
  // alle punten bij stand k; open = hoever de speler van het openen (0) naar de instapplek (1) is geschoven, schuif = van de passagiersstoel naar het stuur
  function punten(T, kant, k, open = 1, schuif = 0) {
    const s = soort(T), [A, S] = sta(T, kant), bx = lerp(A[0], S[0], open), bz = lerp(A[1], S[1], open), stap = Math.sin(open * Math.PI) * .07, m = kant, uit = { buig: 0, yaw: 0, zit: zacht(k * 1.25) }; let heup, bin, bui;
    if (s === 'fiets') { heup = [[0, bx, .93, bz], [.35, m * .36, .97, -.3], [.7, m * .1, 1.0, -.28], [1, 0, .99, -.27]]; const L = q => [m * -.1 * 1, .33 + .17 * q, -.07]; bin = [[0, bx - m * .1, .1, bz + .02], [.2, m * .36, .5, -.75], [.42, m * .12, 1.02, -.92], [.6, m * -.22, .84, -.62], [.82, m * -.2, .42, -.1], [1, m * -.1, .16, -.07]]; bui = [[0, bx + m * .06, .1, bz + .06], [.72, m * .4, .1, -.12], [.88, m * .24, .4, -.05], [1, m * .1, .5, -.07]]; uit.buig = .16 * zacht(k); uit.zit = .75 * zacht(k); }
    else if (s === 'trekker') { heup = [[0, bx, .93, bz], [.25, m * 1.12, 1.2, .5], [.5, m * .92, 1.62, .36], [.72, m * .46, 1.72, -.12], [1, 0, 1.35, -.72]]; bin = [[0, bx - m * .1, .1, bz], [.16, m * .86, .72, .45], [.42, m * .78, .72, .4], [.6, m * .5, 1.3, .1], [.78, m * -.02, 1.24, .05], [1, m * -.12, .92, -.08]]; bui = [[0, bx + m * .08, .1, bz], [.36, bx, .12, bz], [.58, m * .84, .8, .42], [.8, m * .62, 1.36, .12], [1, m * .12, .92, -.08]]; uit.buig = .12 * Math.sin(k * Math.PI); uit.zit = zacht(k * 1.6 - .6); }
    else {
      const sx = Math.abs(T.zit[0]), hy = T.zit[1] + .03, sz = T.zit[2] - .1, la = T.laag || 0, fy = hy - .43 + .14 * la, vz = .64 + .08 * la, dr = (T.dp || .2) + .3, b = T.open_ ? .12 : Math.acos(clamp((T.hoog - .1 - (hy + .1)) / .84, .42, 1)), x0 = m * sx, xs = m * lerp(sx, -sx, schuif) * 1, w = m * T.w / 2;
      heup = [[0, bx, .93, bz], [.22, w + m * .2, .88, bz + .03], [.52, w - m * .16, lerp(hy, .8, .4), (bz + sz) / 2 + .02], [.8, x0 + m * .05, hy + .04, sz + .01], [1, x0, hy, sz]]; bin = [[0, bx - m * .09, .1, bz + .05], [.17, w + m * .02, dr + .1, sz + .42], [.3, w - m * .2, Math.max(dr, fy + .12), sz + .56], [.46, x0 - m * .12, fy, sz + vz], [1, x0 - m * .12, fy, sz + vz]]; bui = [[0, bx + m * .1, .1, bz], [.46, bx + m * .02, .1, bz + .04], [.66, w + m * .04, dr + .1, sz + .4], [.8, w - m * .2, Math.max(dr, fy + .12), sz + .56], [.94, x0 + m * .12, fy, sz + vz], [1, x0 + m * .12, fy, sz + vz]];
      uit.buig = baan([[0, 0, 0, 0], [.2, b * .75, 0, 0], [.5, b, 0, 0], [.8, b * (.35 + .5 * la), 0, 0], [.92, b * .3 * la, 0, 0], [1, -.45 * la, 0, 0]], k)[0] / 3; uit.yaw = -m * .3 * Math.sin(Math.min(1, k * 1.2) * Math.PI); uit.dx = m * (lerp(sx, -sx, schuif) - sx);
    }
    uit.heup = baan(heup, k); uit.voet = { [-m]: baan(bin, k), [m]: baan(bui, k) }; if (k < .02) { uit.voet[-m][1] += stap; uit.voet[m][1] += Math.sin(open * Math.PI * 2) > 0 ? 0 : stap; } if (uit.dx) for (const p of [uit.heup, uit.voet[1], uit.voet[-1]]) p[0] += uit.dx;
    return uit;
  }
  // punt op het portier na draaien; plek 'uit' = buitengreep, 'in' = binnengreep
  const greep = (T, kant, open, plek) => { const D = T.deur; if (!D) return null; const h = (D.achter ? kant : -kant) * open * D.max, hz = D.achter ? D.z1 : D.z0, x = kant * (plek === 'uit' ? D.gx : D.gx - .13), z = plek === 'uit' ? (D.achter ? D.z0 - .1 : D.z1 + .13) : (D.z0 + D.z1) / 2, dx = x - kant * D.x, dz = z - hz, c = Math.cos(h), s = Math.sin(h); return [kant * D.x + dx * c + dz * s, D.gy + (plek === 'uit' ? .02 : -.05), hz - dx * s + dz * c]; };
  const deurM = (T, kant, open) => { const D = T.deur; return M4.mul(M4.trs(kant * D.x, 0, D.achter ? D.z1 : D.z0, (D.achter ? kant : -kant) * zacht(open) * D.max), M4.trs(-kant * D.x, 0, -(D.achter ? D.z1 : D.z0))); };
  // omrekenen naar het poppetje zelf (oorsprong op de grond onder de heup, heup op .93)
  const figuur = (p, handen = {}) => { const [hx, hy, hz] = p.heup, c = Math.cos(p.yaw), s = Math.sin(p.yaw), L = q => { const x = q[0] - hx, y = q[1] - hy + .93, z = q[2] - hz; return [x * c - z * s, y, x * s + z * c]; }, hand = {}; for (const e of [1, -1]) if (handen[e]) hand[e] = [L(handen[e][0]), handen[e][1]]; return { M: M4.trs(hx, hy - .93, hz, p.yaw), instap: { zit: p.zit, buig: p.buig, voet: { 1: L(p.voet[1]), '-1': L(p.voet[-1]) }, hand } }; };
  const stuur = (T, e) => { const s = soort(T); if (s === 'fiets') return [e * .23, 1.19, .2]; const a = e * 1.25; return [(s === 'auto' ? T.zit[0] : 0) + Math.sin(a) * .17, T.zit[1] - .9 + 1.19 + Math.cos(a) * .14, T.zit[2] - .1 + .43]; };
  return { baan, zacht, soort, sta, punten, greep, deurM, figuur, stuur };
})();
