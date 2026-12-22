// Tekent een bedrijfsidee als doorsnede van een pand. Rood is nieuw, net als op onze tekeningen.
// Geeft vormen terug die zowel het scherm (SVG) als het rapport (PDF) kan tekenen: { b, h, vormen, nummers, teksten, uitleg }
(() => {
const MV = window.MV, B = MV.bedrijf;
const INKT = '#1f212e', LIJN = '#7d869a', ROOD = '#d3342b', LICHT = '#fdeceb', GLAS = '#9ec5ff', WIT = '#ffffff';
const G = 372, V1 = 248, DAK = 130, L = 205, R = 545, W = 9; // peil, eerste vloer, dak, muren
const PLEK = { bronnen: [40, 34], voorbereiding: [40, 80], water: [88, 34], gebruik: [226, 96], monument: [280, 96], gebouw: [350, 96], gezicht: [118, 170], keuken: [474, 74], groter: [604, 236], gevel: [146, 214], asbest: [240, 172], geluid: [304, 214], label: [392, 172], logies: [392, 172], woningvorming: [392, 172], brand: [238, 284], exploitatie: [292, 284], alcohol: [346, 284], opvang: [346, 284], milieu: [346, 284], verbouwing: [406, 284], terras: [112, 262], parkeren: [34, 306] };

MV.droom = (V0, S, F) => {
  const V = B.schoon(V0), z = B.zaak(V.zaak), Q = [], T = [], m = (o) => V.met.includes(o), won = z.id === 'woningen', donker = V.tijd === 'nacht', avond = V.tijd !== 'dag';
  const vorm = (p, vul, rand, dik = 2, dicht = true, stip) => Q.push({ p, vul: vul || 'none', rand: rand || 'none', dik: rand ? dik : 0, dicht, stip: stip || '' });
  const vak = (x, y, b, h, vul, rand = LIJN, dik = 2, stip) => vorm([[x, y], [x + b, y], [x + b, y + h], [x, y + h]], vul, rand, dik, true, stip);
  const lijn = (p, kleur = LIJN, dik = 2, stip) => vorm(p, null, kleur, dik, false, stip);
  const boog = (cx, cy, r, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const rond = (cx, cy, r, vul, rand = LIJN, dik = 2) => vorm(boog(cx, cy, r, 0, 360, 20).slice(0, -1), vul, rand, dik);
  const tafel = (x, b = 40, y = G - 26, v = G) => { lijn([[x, y], [x + b, y]], LIJN, 2.5); lijn([[x + 7, y], [x + 7, v]]); lijn([[x + b - 7, y], [x + b - 7, v]]); };
  const bed = (x, y, b = 62) => { lijn([[x, y - 26], [x, y]]); vak(x, y - 14, b, 9); vak(x + 4, y - 20, 14, 6); lijn([[x + b, y - 14], [x + b, y]]); };
  const mens = (x, y, h, kleur) => { rond(x, y - h + 4.5, 4.5, kleur, null); vorm([[x - 5.5, y - h + 12], [x - 3, y - h + 10], [x + 3, y - h + 10], [x + 5.5, y - h + 12], [x + 4.5, y], [x - 4.5, y]], kleur, null); };

  // lucht en straat
  if (avond) vak(0, 0, 760, G, donker ? '#2b2f42' : '#dfe9f7', null);
  const buiten = donker ? '#aab2c2' : LIJN;
  if (donker) { rond(704, 48, 17, '#fbf44e', null); rond(711, 42, 15, '#2b2f42', null); } else if (avond) vorm(boog(704, G, 34, 180, 360), '#fbf44e', null); else rond(704, 48, 17, '#fbf44e', null);
  lijn([[182, G], [182, 176], [186, 168], [194, 166]].map(([x, y]) => [x - 170, y]), buiten); vorm([[20, 166], [38, 166], [34, 174], [24, 174]], avond ? '#fbf44e' : null, buiten);
  if (S.some((s) => s.id === 'parkeren')) { vorm([[8, 356], [12, 344], [22, 342], [30, 330], [50, 330], [60, 342], [68, 345], [70, 356]], WIT, buiten); rond(22, 360, 7, WIT, buiten, 3); rond(56, 360, 7, WIT, buiten, 3); }
  // grond
  vak(0, G, 760, 58, WIT, null); for (let x = -10; x < 760; x += 13) lijn([[x, G + 13], [x + 13, G + 1]], '#bfc6d4', 1.2); lijn([[0, G], [760, G]], INKT, 3);

  // aanbouw en gebouw
  if (m('groter')) { vak(R, 268, 112, G - 268, LICHT, null); vak(R, 264, 116, W, ROOD, null); vak(R + 107, 264, W, G - 264, ROOD, null); vak(R + 109, 296, 5, 42, WIT, null); }
  const binnen = avond ? '#fffde0' : WIT; vak(L, DAK, R - L, G - DAK, binnen, null);
  // inrichting boven
  const muur = (x, y0, y1) => { lijn([[x, y0], [x, y1]], INKT, 3); };
  if (won) { const n = V.mensen, kol = [214, 322, 430]; [G, V1].forEach((y, v) => kol.forEach((x, i) => { if (v * 3 + i < Math.max(1, n)) { bed(x + 12, y, 48); vak(x + 72, y - 52, 22, 52); } })); [322, 430].forEach((x, i) => { if (n > i + 1) muur(x - 1, V1, G); if (n > i + 4) muur(x - 1, DAK, V1); }); }
  else if (z.id === 'hotel') { bed(226, V1); bed(322, V1); bed(424, V1); muur(306, DAK, V1); muur(408, DAK, V1); }
  else if (z.id === 'kantoor') { [250, 340, 430].forEach((x) => { tafel(x, 46, V1 - 26, V1); vak(x + 13, V1 - 46, 20, 14); lijn([[x + 23, V1 - 32], [x + 23, V1 - 26]]); }); }
  else { bed(400, V1); lijn([[478, V1], [478, 206], [470, 194], [486, 194], [478, 206]]); }
  // inrichting beneden
  const ach = 440, pop = [];
  if (z.id === 'cafe') { vak(452, G - 40, 76, 40); lijn([[448, G - 40], [532, G - 40]], LIJN, 4); [292, 304].forEach((y) => lijn([[456, y], [528, y]])); [462, 476, 490, 504, 518].forEach((x) => { vak(x, 281, 5, 11); vak(x, 293, 5, 11); }); [436, 420].forEach((x) => { lijn([[x - 6, G - 24], [x + 6, G - 24]]); lijn([[x, G - 24], [x, G]]); }); }
  if (z.id === 'restaurant') { tafel(236); tafel(300); tafel(364); vak(456, G - 36, 72, 36); lijn([[492, G - 36], [492, G]]); }
  if (z.id === 'afhaal') { vak(404, G - 38, 20, 38); lijn([[384, G - 38], [428, G - 38]], LIJN, 4); vak(402, G - 56, 16, 17); lijn([[406, G - 56], [406, G - 61], [414, G - 61], [414, G - 56]]); vak(456, G - 36, 72, 36); rond(110, G - 13, 13, null, buiten); rond(156, G - 13, 13, null, buiten); lijn([[110, G - 13], [124, G - 36], [148, G - 36], [156, G - 13], [134, G - 13], [124, G - 36]], buiten); vak(98, G - 52, 24, 20, WIT, buiten); }
  if (z.id === 'winkel') [250, 330, 456].forEach((x) => { vak(x, G - 66, 58, 66); [22, 44].forEach((d) => lijn([[x, G - d], [x + 58, G - d]])); [8, 24, 40].forEach((d) => { vak(x + d, G - 32, 9, 10); vak(x + d, G - 56, 9, 12); }); });
  if (z.id === 'praktijk') { lijn([[300, G - 24], [352, G - 24], [372, G - 40]], LIJN, 5); lijn([[312, G - 22], [312, G]]); lijn([[348, G - 22], [348, G]]); tafel(456, 60); vak(474, G - 48, 22, 16); lijn([[404, G], [404, G - 30], [394, G - 44], [404, G - 34], [414, G - 46], [404, G - 30]]); }
  if (z.id === 'kantoor') [246, 330, 452].forEach((x) => { tafel(x, 52); vak(x + 15, G - 48, 22, 16); lijn([[x + 26, G - 32], [x + 26, G - 26]]); });
  if (z.id === 'sport') { [G - 48, G - 26].forEach((y) => { lijn([[452, y], [528, y]], LIJN, 3); [460, 484, 508].forEach((x) => { vak(x, y - 10, 5, 10); vak(x + 12, y - 10, 5, 10); lijn([[x + 5, y - 5], [x + 12, y - 5]], LIJN, 3); }); }); lijn([[452, G - 48], [452, G]]); lijn([[528, G - 48], [528, G]]); }
  if (z.id === 'zaal') { vak(ach, G - 16, 96, 16); lijn([[ach + 8, 264], [ach + 24, 262], [ach + 18, 300], [ach + 8, G - 16]]); lijn([[528, 262], [512, 264], [520, 300], [528, G - 16]]); lijn([[486, G - 16], [486, G - 50]]); lijn([[480, G - 54], [492, G - 48]], LIJN, 4); }
  if (z.id === 'hotel') { vak(440, G - 38, 70, 38); lijn([[436, G - 38], [514, G - 38]], LIJN, 4); [452, 468, 484, 500].forEach((x) => { rond(x, 288, 3, null); lijn([[x, 291], [x, 300]]); }); }
  if (z.id === 'opvang') { tafel(452, 50, G - 16); vak(508, G - 14, 14, 14); vak(511, G - 28, 14, 14); rond(438, G - 8, 8, null); }
  if (z.id === 'werkplaats') { vak(452, G - 66, 76, 66); [22, 44].forEach((d) => lijn([[452, G - d], [528, G - d]])); vak(458, G - 20, 24, 18); vak(488, G - 18, 30, 16); vak(462, G - 42, 34, 18); vak(330, G - 34, 58, 34); vak(340, G - 52, 24, 18); rond(376, G - 34, 9, null); }

  // mensen
  const stap = z.max > 100 ? 10 : 5, aantal = won ? 0 : Math.ceil(V.mensen / stap), h = z.id === 'opvang' ? 25 : 35;
  for (let i = aantal - 1; i >= 0; i--) { const rij = Math.floor(i / 10), x = 236 + (i % 10) * 19 + (rij % 2) * 9; pop.push([x, G - 1 - rij * 9, i * stap >= z.grens]); }
  pop.forEach(([x, y, over]) => mens(x, y, h, over ? ROOD : INKT));

  // het pand zelf: doorgesneden, dus zwart
  vak(L, DAK - 4, R - L, W + 2, INKT, null); vak(L, V1, R - L, W, INKT, null);
  for (const x of [L, R - W]) { vak(x, DAK - 14, W, G - DAK + 14, INKT, null); vak(x + 2, DAK + 38, 5, 48, WIT, null); vak(x + 3.5, DAK + 38, 2, 48, GLAS, null); }
  const pui = m('gevel') ? ROOD : INKT; vak(L, V1 + 20, W, G - V1 - 20, WIT, null); vak(L + 3, V1 + 20, 3, G - V1 - 20, m('gevel') ? ROOD : GLAS, null); if (m('groter')) vak(R - W, 296, W, G - 296, LICHT, null);
  if (m('gevel')) { lijn([[L, 262], [L - 34, 262]], ROOD, 3); vak(L - 34, 266, 30, 22, ROOD, null); vorm([[L, 296], [L - 46, 314], [L - 46, 319], [L, 303]], ROOD, null); }
  if (F?.monument) vorm([[262, 112], [280, 112], [280, 120], [271, 126], [262, 120]], '#1565c0', WIT, 1.5);

  // wat erbij komt, in rood
  if (m('binnen')) { lijn([[430, V1 + W], [430, 318]], ROOD, 7); lijn([[430, 318], [402, 326]], ROOD, 2); lijn([[430, 364], [430, G]], ROOD, 7); }
  if (m('keuken')) { vorm([[494, 316], [534, 316], [524, 302], [504, 302]], LICHT, ROOD, 2.5); vak(508, 78, 12, 224, LICHT, ROOD, 2.5); vorm([[502, 78], [526, 78], [514, 66]], ROOD, null); lijn([[506, 330], [502, 324]], ROOD); lijn([[516, 330], [512, 324]], ROOD); lijn([[526, 330], [522, 324]], ROOD); }
  if (m('alcohol')) { const x = z.id === 'cafe' ? 468 : 448, y = G - (['cafe', 'afhaal', 'restaurant', 'hotel'].includes(z.id) ? 41 : 30); if (y > G - 35) tafel(442, 34, G - 29); vorm([[x, y], [x, y - 14], [x + 2.5, y - 19], [x + 2.5, y - 26], [x + 6.5, y - 26], [x + 6.5, y - 19], [x + 9, y - 14], [x + 9, y]], ROOD, null); lijn([[x + 13, y - 15], [x + 16, y - 7], [x + 20, y - 7], [x + 23, y - 15]], ROOD); lijn([[x + 18, y - 7], [x + 18, y]], ROOD); lijn([[x + 14, y], [x + 22, y]], ROOD); }
  if (m('muziek')) { vak(330, V1 + W + 2, 20, 12, ROOD, null); for (const r of [26, 44, 62]) lijn(boog(340, V1 + 2, r, 215, 325), ROOD, 3); }
  if (m('terras')) { for (const x of [96, 148]) { lijn([[x, 304], [x, G]], ROOD, 3); vorm([[x - 26, 308], [x, 290], [x + 26, 308]], ROOD, null); lijn([[x - 16, G - 24], [x + 16, G - 24]], ROOD, 3); lijn([[x - 20, G - 28], [x - 20, G - 12], [x - 10, G - 12], [x - 10, G]], ROOD); lijn([[x + 20, G - 28], [x + 20, G - 12], [x + 10, G - 12], [x + 10, G]], ROOD); } }

  // teksten en nummers
  const straat = F ? F.adres.split(',')[0] : 'Straat', jaar = F?.gebouw?.bouwjaar; T.push({ x: 8, y: 418, s: straat, uit: 'start' }, { x: 752, y: 418, s: jaar ? 'Gebouwd in ' + jaar : 'Achterkant', uit: 'end' });
  const N = S.filter((s) => s.stand !== 'ok' && PLEK[s.id]).map((s) => ({ x: PLEK[s.id][0], y: PLEK[s.id][1], n: s.nr, vul: s.stand === 'nodig' ? ROOD : INKT }));
  return { b: 760, h: 430, vormen: Q, nummers: N, teksten: T, uitleg: won || !aantal ? '' : '1 poppetje is ' + stap + ' mensen' + (V.mensen > z.grens ? ', rood is boven de grens voor een melding' : '') };
};
MV.droomPad = (v) => 'M' + v.p.map((q) => q.map((n) => +n.toFixed(1)).join(' ')).join('L') + (v.dicht ? 'Z' : '');
MV.droomSvg = (D) => `<svg viewBox="0 0 ${D.b} ${D.h}" xmlns="http://www.w3.org/2000/svg" font-family="Geist,Arial">` + D.vormen.map((v) => `<path d="${MV.droomPad(v)}" fill="${v.vul}" stroke="${v.rand}" stroke-width="${v.dik}" stroke-linejoin="round"${v.stip ? ` stroke-dasharray="${v.stip}"` : ''}/>`).join('') + D.teksten.map((t) => `<text x="${t.x}" y="${t.y}" font-size="20" fill="#5a6176" text-anchor="${t.uit}">${t.s}</text>`).join('') + D.nummers.map((n) => `<circle cx="${n.x}" cy="${n.y}" r="18" fill="${n.vul}" stroke="#fff" stroke-width="2.5"/><text x="${n.x}" y="${n.y + 7.5}" font-size="21" font-weight="600" fill="#fff" text-anchor="middle">${n.n}</text>`).join('') + '</svg>';
})();
