// Tekent de situatiekaart uit de feiten van de adrescheck. Eén bron voor de website, het kantoor en het rapport.
// Geeft vormen in meters terug: { b, h, vormen: [{ soort, ring }], maten: [{ a, z, tekst }] }
(() => {
const MV = window.MV = window.MV || {};
const p = (o, a, t, l, s) => [o[0] + a[0] * t + l[0] * s, o[1] + a[1] * t + l[1] * s];
MV.kaart = (F, V = {}) => {
  const K = F.kaart; if (!K) return null; const vormen = [], maten = [], zet = (soort, rs) => (rs || []).forEach((ring) => vormen.push({ soort, ring }));
  zet('buurperceel', K.percelen); zet('eigen', K.eigen && [K.eigen]); zet('gebied', K.gebied && [K.gebied]); zet('buurpand', K.panden); zet('bij', K.bij); zet('pand', K.pand && [K.pand]); zet('bouwvlak', K.bouwvlak); zet('grens', K.eigen && [K.eigen]);
  const soort = MV.soort(V.plan), M = F.maten, S = K.as, d = Number(V.diepte) || 0, half = (Number(V.breedte) || (S ? S.half * 2 : 0)) / 2, m = (n) => n.toFixed(1).replace('.', ',') + ' m';
  if (S && M && soort === 'uitbouw' && V.plek === 'achter' && d) {
    vormen.push({ soort: 'plan', ring: [p(S.o, S.a, 0, S.l, -half), p(S.o, S.a, d, S.l, -half), p(S.o, S.a, d, S.l, half), p(S.o, S.a, 0, S.l, half), p(S.o, S.a, 0, S.l, -half)] });
    maten.push({ a: p(S.o, S.a, 0, S.l, half * 0.55), z: p(S.o, S.a, d, S.l, half * 0.55), tekst: m(d) });
  }
  if (S && M?.achter > 1) maten.push({ a: p(S.o, S.a, soort === 'uitbouw' && V.plek === 'achter' ? d : 0, S.l, -half * 0.35), z: p(S.o, S.a, M.achter, S.l, -half * 0.35), tekst: m(M.achter - (soort === 'uitbouw' && V.plek === 'achter' ? d : 0)) });
  return { b: K.b, h: K.h, vormen, maten: maten.filter((t) => Math.hypot(t.z[0] - t.a[0], t.z[1] - t.a[1]) > 0.8) };
};
MV.maatTekst = (l) => l.flatMap((m) => m.split(/[,;]\s*(?=maxim|minim)/)).map((m) => { const g = /^(maximum|minimum)?\s*(.*?)\s*(?:\((m|%)\))?\s*=\s*(.*)$/.exec(m.trim()); return g ? `${g[2]} ${g[1] === 'minimum' ? 'minstens' : 'hooguit'} ${g[4]}${g[3] === '%' ? '%' : g[3] ? ' m' : ''}` : m; }).join(', ');
MV.pad = (ring) => 'M' + ring.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z';
})();
