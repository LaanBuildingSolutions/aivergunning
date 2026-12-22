// Adrescheck v0.5: haalt feiten over een adres op en legt een plan langs de landelijke regels.
// Alleen openbare bronnen (PDOK), geen sleutel nodig. Regel nummer 1: liever 'nog uitzoeken' dan onterecht groen.
(() => {
const MV = window.MV = window.MV || {};
MV.checkVersie = '0.6';
const RD = 'http://www.opengis.net/def/crs/EPSG/0/28992', RDq = encodeURIComponent(RD);
const API = 'https://api.pdok.nl/', BAG = API + 'kadaster/bag/ogc/v2/collections/', BRK = API + 'kadaster/brk-kadastrale-kaart/ogc/v1/collections/perceel/items';
const RCE = API + 'rce/beschermde-gebieden-cultuurhistorie/ogc/v1/collections/', RP = 'https://service.pdok.nl/kadaster/ruimtelijke-plannen/wms/v1_0?';
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const haal = async (u, tekst) => { // bij een foutmelding 2 herkansingen, bij geen antwoord 1, elk hooguit 12 seconden
  for (let poging = 0; ; poging++) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const r = await MV.fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('status ' + r.status); return tekst ? await r.text() : await r.json(); }
    catch (e) { if (poging >= (e.name === 'AbortError' ? 1 : 2)) throw e; await wacht(400 + 900 * poging); } finally { clearTimeout(t); }
  }
};
MV.fetch = (...a) => fetch(...a);

// ---------- meetkunde (Rijksdriehoek, meters) ----------
const inRing = (p, r) => { let ins = false; for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const [xi, yi] = r[i], [xk, yk] = r[k]; if ((yi > p[1]) !== (yk > p[1]) && p[0] < (xk - xi) * (p[1] - yi) / (yk - yi) + xi) ins = !ins; } return ins; };
const vlakken = (g) => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
const bevat = (g, p) => vlakken(g).some((v) => inRing(p, v[0]) && !v.slice(1).some((h) => inRing(p, h)));
const opp = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s / 2); };
const buiten = (g) => vlakken(g).map((v) => v[0]).sort((a, b) => opp(b) - opp(a))[0] || [];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], min = (a, b) => [a[0] - b[0], a[1] - b[1]], plus = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t];
const eenheid = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const r1 = (v) => Math.round(v * 10) / 10;
const midden = (r) => { const q = r.slice(0, -1); return [q.reduce((s, v) => s + v[0], 0) / q.length, q.reduce((s, v) => s + v[1], 0) / q.length]; };
const knip = (ring, n, c) => { // houdt het deel met dot(p, n) >= c
  const uit = [], q = ring.slice(0, -1);
  for (let i = 0; i < q.length; i++) { const P = q[i], Q = q[(i + 1) % q.length], dp = dot(P, n) - c, dq = dot(Q, n) - c; if (dp >= 0) uit.push(P); if ((dp >= 0) !== (dq >= 0)) uit.push(plus(P, min(Q, P), dp / (dp - dq))); }
  if (uit.length) uit.push(uit[0]); return uit;
};
const kader = (rs) => { const p = rs.flat(); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
const inKader = (ring, [a, b, c, d]) => [[[1, 0], a], [[-1, 0], -c], [[0, 1], b], [[0, -1], -d]].reduce((r, [n, w]) => r.length ? knip(r, n, w) : r, ring);
MV.staffel = (g) => g == null ? null : g <= 100 ? 0.5 * g : g <= 300 ? 50 + 0.2 * (g - 100) : Math.min(150, 90 + 0.1 * (g - 300));

// ---------- adres zoeken ----------
const plat = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
MV.zoekAdres = async (postcode, nummer) => {
  const pc = postcode.replace(/\s/g, '').toUpperCase(), nr = /^\s*(\d+)\s*[- ]?\s*(.*?)\s*$/.exec(nummer) || [];
  const vind = (start) => haal(`${API}bzk/locatieserver/search/v3_1/free?q=${encodeURIComponent(pc + ' ' + nr[1])}&fq=type:adres&fq=postcode:${pc}&fq=huisnummer:${nr[1]}&fl=*&rows=100&start=${start}`), eerste = await vind(0), lijst = eerste.response?.docs || [];
  for (let s = 100; s < Math.min(eerste.response?.numFound || 0, 600); s += 100) lijst.push(...((await vind(s)).response?.docs || [])); // grote flats
  return kies(lijst.filter((d) => d.postcode === pc && String(d.huisnummer) === nr[1]), nr[2]);
};
// Soms staat hetzelfde adres er twee keer in: de woning en een standplaats. De woning gaat voor.
MV.adresSoort = (d) => ({ '01': 'gebouw', '02': 'ligplaats', '03': 'standplaats' }[String(d.adresseerbaarobject_id || '').slice(4, 6)] || 'onbekend');
const kies = (alle, bij) => { // nooit stil een adres met een andere toevoeging pakken
  const docs = alle.filter((d) => MV.adresSoort(d) === 'gebouw' || !alle.some((e) => e !== d && e.weergavenaam === d.weergavenaam && MV.adresSoort(e) === 'gebouw'));
  const kaal = docs.filter((d) => !d.huisletter && !d.huisnummertoevoeging);
  if (!bij) return kaal.length === 1 && docs.every((d) => d.huisnummer === kaal[0].huisnummer) ? kaal : docs;
  const precies = docs.filter((d) => plat((d.huisletter || '') + (d.huisnummertoevoeging || '')) === plat(bij));
  return precies.length ? precies : docs;
};
MV.zoekVrij = async (tekst) => { // 'Straat 12-A Plaats' of '1234 AB 12'
  const pc = /([1-9]\d{3})\s?([a-z]{2})\b/i.exec(tekst);
  if (pc) { const rest = tekst.replace(pc[0], ' '), n = /(\d+)\s*[- ]?\s*([a-z0-9]{0,4})\b(?!.*\d)/i.exec(rest); if (n) return MV.zoekAdres(pc[1] + pc[2], n[1] + ' ' + (n[2] || '')); }
  const r = await haal(`${API}bzk/locatieserver/search/v3_1/free?q=${encodeURIComponent(tekst)}&fq=type:adres&fl=*&rows=40`), docs = kies(r.response?.docs || [], '');
  if (!docs.length) return [];
  const t = plat(tekst), nr = (/\s(\d+)/.exec(tekst) || [])[1];
  const goed = docs.filter((d) => String(d.huisnummer) === nr && t.includes(plat(d.straatnaam)) && (t.includes(plat(d.woonplaatsnaam)) || !docs.some((e) => t.includes(plat(e.woonplaatsnaam)))));
  const precies = goed.filter((d) => t.includes(plat(d.straatnaam + d.huisnummer + (d.huisletter || '') + (d.huisnummertoevoeging || '') + d.woonplaatsnaam)));
  return precies.length === 1 ? precies : goed;
};

// ---------- de check ----------
MV.check = async (doc, vraag = {}, onStap = () => {}) => {
  const punt = (/POINT\(([\d.]+) ([\d.]+)\)/.exec(doc.centroide_rd) || []).slice(1).map(Number);
  if (punt.length < 2) throw new Error('geen plek bij dit adres');
  const [X, Y] = punt, bronnen = [], opm = [];
  const bron = async (wat, naam, doe) => { const b = { wat, naam, ok: false, tijd: new Date().toISOString() }; bronnen.push(b); try { const r = await doe(b); if (b.ok !== null) b.ok = true; return r; } catch (e) { b.fout = String(e.message || e).slice(0, 80); return null; } };
  const vak = (b) => `bbox=${b.map((n) => n.toFixed(2)).join(',')}&bbox-crs=${RDq}&crs=${RDq}`;
  const rond = (d) => [X - d, Y - d, X + d, Y + d];
  bronnen.push({ wat: 'Adres', naam: 'BAG, Kadaster', ok: true, tijd: new Date().toISOString() });
  onStap('Perceel en gebouw zoeken');

  // perceel, gebouwen, adressen
  const percelen = await bron('Perceel', 'Kadastrale kaart (BRK), Kadaster', async () => (await haal(`${BRK}?f=json&limit=400&${vak(rond(60))}`)).features);
  const perceel = percelen?.find((f) => bevat(f.geometry, punt)) || null, pr = perceel ? buiten(perceel.geometry) : null;
  const zicht = pr ? kader([pr]).map((v, i) => v + (i < 2 ? -9 : 9)) : rond(28);
  { const b = zicht[2] - zicht[0], h = zicht[3] - zicht[1], wil = 1.3, bij = b / h < wil ? [(h * wil - b) / 2, 0] : [0, (b / wil - h) / 2]; zicht[0] -= bij[0]; zicht[2] += bij[0]; zicht[1] -= bij[1]; zicht[3] += bij[1]; } // liggende kaart
  const [panden, vbos] = await Promise.all([
    bron('Gebouwen', 'BAG, Kadaster', async () => (await haal(`${BAG}pand/items?f=json&limit=500&${vak(zicht)}`)).features.filter((f) => !/gesloopt|niet gerealiseerd|verleend|ten onrechte/i.test(f.properties.status || ''))),
    bron('Gebruik en oppervlakte', 'BAG, Kadaster', async () => (await haal(`${BAG}verblijfsobject/items?f=json&limit=300&${vak(rond(25))}`)).features)]);
  const vbo = vbos?.find((f) => f.properties.identificatie === doc.adresseerbaarobject_id) || null;
  const opPerceel = (f) => pr && bevat(perceel.geometry, midden(buiten(f.geometry)));
  let pand = panden?.find((f) => bevat(f.geometry, punt)) || null, C = punt;
  if (!pand && panden) {
    pand = panden.filter((f) => (f.properties.aantal_verblijfsobjecten || 0) > 0 && opPerceel(f)).sort((a, b) => b.properties.aantal_verblijfsobjecten - a.properties.aantal_verblijfsobjecten)[0] || null;
    if (pand) { C = midden(buiten(pand.geometry)); opm.push('adrespunt'); }
  }
  const ring = pand ? buiten(pand.geometry) : null;
  const bijgeb = pr && panden ? panden.filter((f) => f !== pand && !(f.properties.aantal_verblijfsobjecten > 0) && opPerceel(f)) : [];

  // plankaart: per punt vragen wat daar geldt. Als tekst: dat is per punt een paar kB. Met de vormen erbij was het op het platteland tot 200 MB per adres.
  onStap('Omgevingsplan lezen');
  const LAGEN = 'enkelbestemming,dubbelbestemming,bouwvlak', HIER = LAGEN + ',maatvoering,gebiedsaanduiding,bouwaanduiding,functieaanduiding';
  const info = ([x, y], layers, vorm) => RP + new URLSearchParams({ service: 'WMS', version: '1.3.0', request: 'GetFeatureInfo', layers, query_layers: layers, styles: '', crs: 'EPSG:28992', bbox: `${x - 0.5},${y - 0.5},${x + 0.5},${y + 0.5}`, width: '3', height: '3', i: '1', j: '1', info_format: vorm, feature_count: '100' });
  const vraagHier = async (p, layers) => { const t = await haal(info(p, layers, 'text/plain'), true), uit = []; let laagnaam = '';
    if (!/GetFeatureInfo|no results|^\s*$/i.test(t)) throw new Error('onleesbaar antwoord'); for (const r of t.split(/\r?\n/)) { let m; if ((m = /^\s*Layer '(.*)'/.exec(r))) laagnaam = m[1]; else if ((m = /^\s*Feature (\S+):/.exec(r))) uit.push({ id: laagnaam + '.' + m[1], geometry: null, properties: {} }); else if (uit.length && (m = /^\s+(\w+) = '(.*)'\s*$/.exec(r))) { uit.at(-1).properties[m[1]] = m[2]; if (m[1] === 'fuuid') uit.at(-1).id = m[2]; } } return uit; };
  const geldig = (f) => f.properties.historisch !== '1' && !/ontwerp|voorontwerp|concept/i.test(f.properties.planstatus || '') && !/vernietigd|niet in werking|ingetrokken/i.test(f.properties.dossierstatus || '');
  const pts = []; for (let dx = -18; dx <= 18; dx += 6) for (let dy = -18; dy <= 18; dy += 6) pts.push([X + dx, Y + dy]);
  for (let k = 0; k < 8; k++) pts.push([X + 28 * Math.cos(k * Math.PI / 4), Y + 28 * Math.sin(k * Math.PI / 4)]);
  const gemeten = new Map(), sl = (p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2); let mis = 0, raak = 0, planUit = false; // valt de eerste ronde helemaal uit, dan niet minutenlang blijven proberen
  const meet = async (punten, layers = LAGEN, bak = gemeten) => { const rij = punten.filter((p) => !bak.has(sl(p))); await Promise.all(Array.from({ length: 12 }, async () => { while (rij.length && !planUit) { const p = rij.shift(); try { bak.set(sl(p), (await vraagHier(p, layers)).filter(geldig)); raak++; } catch (e) { mis++; if (!raak && mis >= 12) planUit = true; } } })); };
  const laag = (f) => f.id.split('.')[0], P = (f) => f.properties, op = (p, l) => (gemeten.get(sl(p)) || []).filter((f) => laag(f).startsWith(l)), jong = (a, b) => (P(b).datum || '').localeCompare(P(a).datum || '');
  const vlakVorm = new Map(); let vlakBekend = false, hoofd = null, planId = null; // van bouwvlakken is de vorm wel nodig, elk vlak een keer
  await bron('Omgevingsplan (kaart)', 'Ruimtelijke plannen, Kadaster', async () => {
    const raster = new Map(); await Promise.all([meet([C], HIER), meet(pts, 'bouwvlak', raster)]);
    hoofd = op(C, 'enkelbestemming').sort(jong)[0] || null; planId = hoofd ? P(hoofd).plangebied : null;
    const open = new Set(), eigen = (fs) => fs.filter((f) => P(f).plangebied === planId).map((f) => f.id); for (const fs of raster.values()) eigen(fs).forEach((id) => open.add(id)); vlakBekend = !!hoofd && open.size > 0;
    while (vlakBekend && open.size) { const [plek, n] = pts.map((p) => [p, eigen(raster.get(sl(p)) || []).filter((id) => open.has(id)).length]).sort((a, b) => b[1] - a[1])[0]; if (!n) break; eigen(raster.get(sl(plek))).forEach((id) => open.delete(id)); try { for (const f of (await haal(info(plek, 'bouwvlak', 'application/json'))).features || []) if (P(f).plangebied === planId) vlakVorm.set(f.id, f); } catch (e) { mis++; } }
    if (mis) throw new Error(mis + ' metingen mislukt');
  });
  const plannen = (await bron('Plannen op dit adres', 'Ruimtelijke plannen, Kadaster', () => { if (planUit) throw new Error('niet bereikbaar'); return vraagHier(punt, 'bestemmingsplangebied'); }) || []).filter(geldig);
  // waar geen bestemmingsplan op de kaart staat, geldt vaak een beheersverordening of een ouder plan
  const overig = (await bron('Andere plannen', 'Ruimtelijke plannen, Kadaster', () => { if (planUit) throw new Error('niet bereikbaar'); return vraagHier(punt, 'besluitgebied_x,besluitvlak_x,plangebied_pcp'); }) || []).filter(geldig);
  const bestemmingOp = (p) => { const e = op(p, 'enkelbestemming'); return e.find((f) => P(f).plangebied === planId) || e.sort(jong)[0] || null; };
  const inBouwvlak = (p) => [...vlakVorm.values()].some((f) => bevat(f.geometry, p));
  if (!hoofd) opm.push('geenplankaart');
  const soort = (re, l) => overig.filter((f) => laag(f).startsWith(l) && re.test(P(f).typeplan || '')), bijzaak = /paraplu|facet|parkeer|parkeren|archeolog|woonvorm|splits|kamer|standplaats|bodem|geur|datacenter|darkstore|herziening bouwverordening/i;
  const beheer = soort(/beheersverordening/i, 'besluitgebied').sort(jong).sort((a, b) => bijzaak.test(P(a).naam) - bijzaak.test(P(b).naam)), ouder = soort(/bestemmingsplan/i, 'plangebied').sort((a, b) => bijzaak.test(P(a).naam) - bijzaak.test(P(b).naam));
  const anders = hoofd ? null : beheer.find((f) => !bijzaak.test(P(f).naam)) || ouder.find((f) => !bijzaak.test(P(f).naam)) || null, vlakAnders = anders && soort(/beheersverordening/i, 'besluitvlak').map((f) => P(f).naam).filter((n) => n && !/^besluitvlak|^waarde|zone/i.test(n))[0];
  const voorber = [...new Set(soort(/voorbereidingsbesluit/i, 'besluitgebied').map((f) => P(f).naam))].filter((n) => !/datacent/i.test(n)); // het landelijke besluit over datacenters ligt overal en raakt onze plannen niet

  // waar ligt de straat? Eerst de weg met de naam uit het adres, anders de dichtstbijzijnde verkeersbestemming
  const [wegen, wegvlak] = await Promise.all([
    bron('Straatkant', 'Nationaal Wegenbestand, Rijkswaterstaat', async () => (await haal(`${API}rws/nationaal-wegenbestand-wegen/ogc/v1/collections/wegvakken/items?f=json&limit=200&${vak(rond(80))}`)).features),
    bron('Openbare weg', 'Basisregistratie Grootschalige Topografie (BGT)', async () => (await haal(`${API}lv/bgt/ogc/v1/collections/wegdeel/items?f=json&limit=1000&${vak(rond(45))}`)).features.filter((f) => !P(f).eind_registratie && !P(f).relatieve_hoogteligging))]);
  let voor = null, best = 1e9;
  for (const f of wegen || []) if (plat(P(f).stt_naam) === plat(doc.straatnaam)) for (const lijn of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) for (let i = 1; i < lijn.length; i++) {
    const a = lijn[i - 1], ab = min(lijn[i], a), t = Math.max(0, Math.min(1, dot(min(C, a), ab) / (dot(ab, ab) || 1))), q = plus(a, ab, t), d = Math.hypot(...min(q, C)); if (d < best) { best = d; voor = eenheid(min(q, C)); }
  }
  const opNaam = !!voor;
  if (!voor && hoofd) await meet(pts);
  if (!voor) for (const p of pts) if (op(p, 'enkelbestemming').some((f) => /^verkeer/i.test(P(f).naam))) { const d = Math.hypot(p[0] - X, p[1] - Y); if (d < best) { best = d; voor = eenheid(min(p, C)); } }
  const straatZeker = opNaam; if (!voor) { voor = [0, -1]; opm.push('straat'); }
  if (ring) { // draai mee met de gevels
    let sx = 0, sy = 0; for (let i = 1; i < ring.length; i++) { const e = min(ring[i], ring[i - 1]), L = Math.hypot(...e), h = Math.atan2(e[1], e[0]) * 4; sx += L * Math.cos(h); sy += L * Math.sin(h); }
    const h = Math.atan2(sy, sx) / 4, as = [[Math.cos(h), Math.sin(h)], [-Math.sin(h), Math.cos(h)]].flatMap((a) => [a, [-a[0], -a[1]]]);
    const ruw = voor; voor = as.reduce((b, a) => dot(a, ruw) > dot(b, ruw) ? a : b);
  }
  const A = [-voor[0], -voor[1]], L = [-A[1], A[0]]; // naar achteren, langs de gevel
  const pj = ring ? ring.map((v) => dot(min(v, C), A)) : [0], pl = ring ? ring.map((v) => dot(min(v, C), L)) : [0];
  const front = Math.min(...pj), achter = Math.max(...pj), li = Math.min(...pl), re = Math.max(...pl), as = (li + re) / 2;
  const O = plus(C, L, as); // hartlijn van het gebouw
  let gevel = achter; if (ring) { let l = null; for (let t = front - 1; t <= achter + 1; t += 0.1) if (bevat(pand.geometry, plus(O, A, t))) l = t; if (l != null) gevel = l; }
  const binnen = (p) => pr && bevat(perceel.geometry, p);
  const tot = (start, richting, max = 80) => { let t = 0; while (t < max && binnen(plus(start, richting, t))) t += 0.05; return t >= max ? null : r1(t); };
  const net = plus(O, A, gevel + 0.3);
  const maten = pr && ring ? { achter: binnen(net) ? r1(tot(net, A) + 0.3) : 0, gevelbreedte: r1(re - li), gebouwdiepte: r1(achter - front),
    links: binnen(net) ? r1(Math.max(0, tot(net, [-L[0], -L[1]]) - (as - li))) : null, rechts: binnen(net) ? r1(Math.max(0, tot(net, L) - (re - as))) : null } : null;

  // strook achter het gebouw, per halve meter
  const zones = []; let vlakDoor = 0;
  const strook = []; if (hoofd) for (let t = 0.25; t <= 30; t += 0.5) { const p = plus(O, A, gevel + t); if (pr && !binnen(p)) break; strook.push([t, p]); }
  await meet(strook.map((s) => s[1]));
  for (const [t, p] of strook) {
    const e = bestemmingOp(p), d = [...new Set(op(p, 'dubbelbestemming').map((f) => P(f).naam))].join(' + '), b = e ? P(e).naam : 'onbekend', z = zones.at(-1);
    if (inBouwvlak(p)) vlakDoor = r1(t + 0.25);
    if (z && z.bestemming === b && z.dubbel === d) z.tot = r1(t + 0.25); else zones.push({ bestemming: b, dubbel: d, van: r1(t - 0.25), tot: r1(t + 0.25) });
  }
  // openbaar gebied naast of achter het perceel (hoekwoning, achterpad)
  const openbaar = { zij: null, achter: null, links: null, rechts: null };
  if (pr && ring && (hoofd || wegvlak)) {
    const isOpen = (p) => { if (wegvlak?.some((f) => bevat(f.geometry, p))) return true; const e = bestemmingOp(p); return e ? /^(verkeer|groen|openbaar)/i.test(P(e).naam) : null; };
    const kant = (richting, starts) => { let uit = false; for (const s of starts) { const t = tot(s, richting); if (t == null) continue; for (const m of [0.7, 2]) { const o = isOpen(plus(s, richting, t + m)); if (o) return true; if (o === null) uit = null; } } return uit; };
    const starts = [2, 4, 6].map((m) => plus(O, A, gevel + m)).filter(binnen);
    const opWeg = (p) => wegvlak?.some((f) => bevat(f.geometry, p));
    if (hoofd) await meet([[[-L[0], -L[1]], starts], [L, starts], [A, starts.slice(0, 1)]].flatMap(([r, ss]) => ss.flatMap((s) => { const t = tot(s, r); return t == null ? [] : [0.7, 2].map((m) => plus(s, r, t + m)); })).filter((p) => !opWeg(p)));
    if (starts.length) { const l = kant([-L[0], -L[1]], starts), r = kant(L, starts); openbaar.links = l; openbaar.rechts = r; openbaar.zij = l || r ? true : l === null || r === null ? null : false; openbaar.achter = kant(A, [starts[0]]); }
  }

  { const b = bronnen.find((q) => q.wat === 'Omgevingsplan (kaart)'); if (mis && b.ok) { b.ok = false; b.fout = mis + ' metingen mislukt'; } }

  // oppervlaktes
  const c0 = dot(C, A) + front + 1;
  let gebied = null, bijOpp = 0, gebiedRing = null;
  if (pr && ring) { // tellen op een raster: klopt ook als een gebouw over meer percelen loopt
    gebiedRing = knip(pr, A, c0); // bij een hoekwoning telt de strook langs de openbare weg niet mee; recht achter de woning altijd wel
    const kl = dot(C, L) + li, kr = dot(C, L) + re; if (openbaar.links) gebiedRing = knip(gebiedRing, L, kl); if (openbaar.rechts) gebiedRing = knip(gebiedRing, [-L[0], -L[1]], -kr);
    const [x0, y0, x1, y1] = kader([pr]), stap = Math.max(0.2, Math.sqrt((x1 - x0) * (y1 - y0) / 90000)); let vrij = 0, vol = 0;
    for (let x = x0 + stap / 2; x < x1; x += stap) for (let y = y0 + stap / 2; y < y1; y += stap) { const q = [x, y]; if (dot(q, A) < c0 || (openbaar.links && dot(q, L) < kl) || (openbaar.rechts && dot(q, L) > kr) || !bevat(perceel.geometry, q) || bevat(pand.geometry, q)) continue; vrij++; if (bijgeb.some((f) => bevat(f.geometry, q))) vol++; }
    gebied = Math.round(vrij * stap * stap); bijOpp = r1(vol * stap * stap);
  }
  const maxBij = gebied == null ? null : r1(MV.staffel(gebied));
  let nIn = 0, n = 0; if (ring && hoofd) for (let t = front; t <= achter; t += 0.5) for (let s = li; s <= re; s += 0.5) { const p = plus(plus(C, A, t), L, s); if (bevat(pand.geometry, p)) { n++; if (inBouwvlak(p)) nIn++; } }

  // rijksmonument en beschermd gezicht
  onStap('Monumenten zoeken');
  const isErf = (re) => (f) => re.test(P(f).namespace || '');
  const mon = await bron('Rijksmonument', 'Rijksdienst voor het Cultureel Erfgoed', async () => {
    const k = ring ? kader([ring]).map((v, i) => v + (i < 2 ? -1 : 1)) : rond(12), f = (await haal(`${RCE}rce_inspire_points/items?f=json&limit=200&${vak(k)}`)).features || [];
    return f.filter(isErf(/rijksmonument/)).filter((m) => m.geometry?.type === 'Point' && (Math.hypot(m.geometry.coordinates[0] - X, m.geometry.coordinates[1] - Y) < 1.5 || (pand && bevat(pand.geometry, m.geometry.coordinates)))).map((m) => String(P(m).localid || '').replace(/\..*/, ''));
  });
  const gez = await bron('Beschermd gezicht', 'Rijksdienst voor het Cultureel Erfgoed', async () => ((await haal(`${RCE}rce_inspire_polygons/items?f=json&limit=100&${vak(rond(1))}`)).features || []).filter((f) => bevat(f.geometry, punt)));
  const gezicht = gez && gez.find(isErf(/gezicht/)), complex = gez && gez.filter(isErf(/rijksmonument/));

  const uniek = (a) => [...new Set(a)], hier = op(C, '');
  const namen = (re) => uniek(hier.filter((f) => re.test(laag(f))).map((f) => P(f).naam));
  const planVan = (id) => plannen.find((f) => P(f).identificatie === id), eersteHtml = (s) => (s || '').split(',').map((u) => u.trim()).find((u) => /^https:/.test(u) && /r_.*\.html|Index|b_/i.test(u)) || (s || '').split(',')[0] || '';
  const F = {
    versie: MV.checkVersie, tijd: new Date().toISOString(), adres: doc.weergavenaam, gemeente: doc.gemeentenaam, rd: [r1(X), r1(Y)], nummeraanduiding: doc.nummeraanduiding_id, soort: MV.adresSoort(doc), straat: doc.straatnaam,
    gebouw: pand ? { id: P(pand).identificatie, bouwjaar: P(pand).bouwjaar ?? null, adressen: P(pand).aantal_verblijfsobjecten ?? null, opp: r1(opp(ring)) } : null,
    gebruik: vbo ? P(vbo).gebruiksdoel || null : null, woonopp: vbo ? P(vbo).oppervlakte ?? null : null,
    perceel: perceel ? { nr: [P(perceel).kadastrale_gemeente_waarde, P(perceel).sectie, P(perceel).perceelnummer].join(' '), opp: P(perceel).kadastrale_grootte_waarde ?? null } : null,
    bijgebouwen: panden && pr ? { aantal: bijgeb.length, opp: bijOpp } : null, gebied, maxBij, over: maxBij == null ? null : r1(Math.max(0, maxBij - bijOpp)), maten, openbaar,
    plan: hoofd ? { id: planId, naam: planVan(planId) ? P(planVan(planId)).naam : planId, datum: P(hoofd).datum, status: P(hoofd).dossierstatus, soort: 'bestemmingsplan', kaart: true, regels: planVan(planId) ? eersteHtml(P(planVan(planId)).verwijzingnaartekst) : '' } : anders ? { id: P(anders).identificatie, naam: P(anders).naam, datum: P(anders).datum, status: P(anders).dossierstatus || P(anders).planstatus, soort: /beheer/i.test(P(anders).typeplan) ? 'beheersverordening' : 'ouder bestemmingsplan', kaart: false, regels: eersteHtml(P(anders).verwijzingnaartekst || P(anders).verwijzingnaarexternplan) } : null,
    voorbereiding: voorber,
    andere: [...plannen, ...beheer].filter((f) => P(f).identificatie !== (planId || (anders && P(anders).identificatie))).map((f) => ({ id: P(f).identificatie, naam: P(f).naam, datum: P(f).datum, regels: eersteHtml(P(f).verwijzingnaartekst) })),
    bestemming: hoofd ? { naam: P(hoofd).naam, tekst: eersteHtml(P(hoofd).verwijzingnaartekst) } : vlakAnders ? { naam: vlakAnders, tekst: '' } : null, dubbel: namen(/^dubbel/), maatvoering: uniek(hier.filter((f) => laag(f) === 'maatvoering').map((f) => String(P(f).maatvoering || P(f).naam || '').replace(/"/g, ''))).filter(Boolean),
    aanduidingen: uniek([...namen(/^gebiedsaanduiding/), ...namen(/^(bouw|functie)aanduiding/)]), zones, bouwvlak: vlakBekend ? { binnen: n ? Math.round(100 * nIn / n) : null, achter: vlakDoor } : null,
    monument: mon == null ? null : mon.length || complex?.length ? (mon[0] || 'complex') : false, gezicht: gez == null ? null : gezicht ? P(gezicht).text || 'ja' : false, werelderfgoed: gez == null ? null : gez.some(isErf(/werelderfgoed/)),
    straatZeker, opm, bronnen
  };
  // kaart: meters vanaf de linkerbovenhoek
  const kaartOm = (r) => r.map(([x, y]) => [r1(x - zicht[0]), r1(zicht[3] - y)]), inBeeld = (fs) => (fs || []).flatMap((f) => vlakken(f.geometry).map((v) => inKader(v[0], zicht))).filter((r) => r.length > 3).map(kaartOm);
  F.kaart = pr || ring ? { b: r1(zicht[2] - zicht[0]), h: r1(zicht[3] - zicht[1]), percelen: inBeeld(percelen?.filter((f) => f !== perceel)), eigen: pr ? kaartOm(pr) : null, panden: inBeeld(panden?.filter((f) => f !== pand && !bijgeb.includes(f))), bij: inBeeld(bijgeb), pand: ring ? kaartOm(ring) : null,
    gebied: gebiedRing?.length ? kaartOm(gebiedRing) : null, bouwvlak: inBeeld([...vlakVorm.values()]), noord: true, as: { o: kaartOm([plus(O, A, gevel)])[0], a: [r1(A[0] * 1000) / 1000, r1(-A[1] * 1000) / 1000], l: [r1(L[0] * 1000) / 1000, r1(-L[1] * 1000) / 1000], half: r1((re - li) / 2) } } : null;
  return { feiten: F, uitkomst: MV.beoordeel(F, vraag), vraag };
};

// ---------- regels ----------
// stand: 'ok' klopt op dit adres, 'let' nog uitzoeken, 'nee' valt buiten de vrijstelling, 'eis' hier moet het ontwerp aan voldoen, 'zelf' kan alleen een mens nagaan
const nl = (v) => String(v).replace('.', ',');
MV.soort = (plan) => ({ 'Uitbouw': 'uitbouw', 'Dakkapel': 'dakkapel', 'Opbouw': 'opbouw', 'Kozijnen of gevel': 'gevel', 'Schuur of tuinhuis': 'schuur' }[plan] || 'anders');
MV.beoordeel = (F, V) => {
  const R = [], regel = (stand, titel, artikel, tekst) => R.push({ stand, titel, artikel, tekst }), soort = MV.soort(V.plan), plek = V.plek || 'weet', BS = 'Bruidsschat omgevingsplan, ';
  const mis = F.bronnen.filter((b) => !b.ok), geenPlan = mis.some((b) => /plan/i.test(b.wat)) ? 'De plankaart gaf nu geen antwoord. Probeer het later nog een keer, of laat ons het opzoeken.' : 'Het plan voor dit adres staat niet in het landelijke register. We vragen het na bij de gemeente.';
  regel(mis.length ? 'let' : 'ok', 'Alle bronnen bereikt', '', mis.length ? 'Niet gelukt: ' + mis.map((b) => b.wat.toLowerCase()).join(', ') + '.' : F.bronnen.length + ' bronnen gaven antwoord.');
  const plaats = /plaats/.test(F.soort); if (plaats) regel('nee', 'Het is een woning', '', F.soort === 'ligplaats' ? 'Dit adres is een ligplaats. Voor een woonboot gelden andere regels dan voor een huis: het omgevingsplan, de regels voor ligplaatsen en vaak ook die van de waterbeheerder. Dat zoeken we voor je uit.' : 'Dit adres is een standplaats. De vrijstellingen voor een huis gelden hier niet. We zoeken uit wat wel geldt.');
  if (!plaats && (F.opm.includes('adrespunt') || !F.gebouw)) regel('let', 'Gebouw gevonden', '', F.gebouw ? 'Het adrespunt ligt niet in het gebouw. Kijk na of het juiste gebouw is gekozen.' : 'Er staat geen gebouw op de plek van dit adres.');
  if (plaats) { /* staat hierboven */ }
  else if (!F.gebruik) regel('let', 'Het is een woning', '', 'Het gebruik van dit adres is niet gevonden.');
  else if (!/woon/.test(F.gebruik)) regel('nee', 'Het is een woning', '', 'In het register staat: ' + F.gebruik + '. De regels voor bouwen bij een woning gelden hier niet zomaar.');
  else if (F.gebruik !== 'woonfunctie') regel('let', 'Het is een woning', '', 'In het register staat: ' + F.gebruik.replace(/,/g, ' en ') + '. Nakijken voor welk deel de regels bij een woning gelden.');
  else regel('ok', 'Het is een woning', '', 'Geregistreerd met een woonfunctie.');
  if (/uitbouw|schuur/.test(soort) && plek !== 'voor' && F.bouwvlak && F.bouwvlak.binnen < 90) regel('let', 'Niet eerder uitgebouwd', BS + 'art. 22.36 onder a', `Ca. ${100 - F.bouwvlak.binnen}% van de woning ligt buiten het bouwvlak. Dat kan een eerdere aanbouw zijn, en die telt mee.`);
  if (F.gebouw && F.gebouw.adressen !== 1) regel('let', 'Eén adres in het gebouw', '', F.gebouw.adressen ? `Er zijn ${F.gebouw.adressen} adressen in dit gebouw. Grond en gevel zijn dan vaak gedeeld, met regels van de vereniging van eigenaars.` : 'Het aantal adressen in dit gebouw is niet bekend.');

  const erfgoed = (art) => {
    if (F.monument) regel('nee', 'Geen monument', art, 'Dit is een rijksmonument' + (/^\d+$/.test(F.monument) ? ' (nummer ' + F.monument + ')' : '') + '. Daarvoor gelden de vrijstellingen niet.');
    else regel(F.monument === null ? 'let' : 'ok', 'Geen rijksmonument', art, F.monument === null ? 'Het register was niet bereikbaar.' : 'Niet gevonden in het register van de Rijksdienst.');
    if (F.gezicht) regel('nee', 'Geen beschermd gezicht', art, 'Het adres ligt in het beschermd gezicht ' + F.gezicht + '. Daar gelden de vrijstellingen maar beperkt.');
    else { const pl = [...F.aanduidingen, ...F.dubbel].filter((n) => /beschermd|stadsgezicht|dorpsgezicht|cultuurhistor/i.test(n)); regel(F.gezicht === null || pl.length ? 'let' : 'ok', 'Geen beschermd gezicht', art, pl.length ? 'Het plan noemt: ' + pl.join(', ') + '.' : F.gezicht === null ? 'Het register was niet bereikbaar.' : 'Niet gevonden in het register van de Rijksdienst.'); }
    regel('zelf', 'Geen gemeentelijk of provinciaal monument', art, 'Daar bestaat geen landelijk register van. Nakijken op de lijst van de gemeente.');
  };
  const bijbehorend = (d, m2) => {
    if (plek === 'voor') regel('nee', 'Achter de woning', BS + 'art. 22.27 onder a', 'Aan de voorkant geldt de vrijstelling voor een aanbouw niet.');
    else if (plek !== 'achter') regel('let', 'Achter de woning', BS + 'art. 22.27 onder a', plek === 'zij' ? 'Aan de zijkant hangt het af van waar de openbare weg ligt.' : 'De plek op het perceel is nog niet bekend.');
    else regel(F.straatZeker ? 'ok' : 'let', 'Achter de woning', BS + 'art. 22.27 onder a', F.straatZeker ? 'Het plan ligt in het achtererfgebied: meer dan 1 meter achter de voorkant.' : 'We konden de straatkant niet zeker bepalen.');
    const o = F.openbaar || {};
    const M = F.maten || {}, speling = M.achter != null && d ? r1(M.achter - d) : null, achterVrij = o.achter === false || (o.achter && soort === 'uitbouw' && speling > 1);
    const naast = [o.links && M.links, o.rechts && M.rechts].filter((x) => x !== false && x != null), zijVrij = o.zij === false || (o.zij && soort === 'uitbouw' && o.links != null && o.rechts != null && naast.length > 0 && naast.every((x) => x > 1));
    if (plek !== 'voor') regel(zijVrij && achterVrij ? 'ok' : 'let', 'Meer dan 1 meter van openbaar gebied', BS + 'art. 22.27 onder a', !zijVrij && o.zij ? 'Naast het perceel ligt openbaar gebied, zoals bij een hoekwoning. ' + (soort === 'uitbouw' && naast.length ? `Er zit ca. ${nl(Math.min(...naast))} meter tussen de woning en de grens. Precies nameten.` : 'Houd rekening met de afstand.') : zijVrij && achterVrij && (o.zij || o.achter) ? `Er ligt openbaar gebied ${o.zij && o.achter ? 'naast en achter' : o.zij ? 'naast' : 'achter'} het perceel. Recht achter de woning blijft er ca. ${nl(Math.min(...naast, ...(o.achter ? [speling] : [])))} meter tussen.` : o.achter ? 'Achter het perceel ligt openbaar gebied. Houd rekening met de afstand.' : o.zij === false && o.achter === false ? 'Naast en achter het perceel ligt geen weg of openbaar groen.' : 'Niet af te lezen uit de kaarten.');
    if (!F.plan?.kaart) regel('let', 'Bestemming achter de woning', 'Omgevingsplan', F.plan ? `Hier geldt ${F.plan.soort === 'beheersverordening' ? 'de beheersverordening' : 'een ouder plan'}: ${F.plan.naam}. Daar hoort geen kaart bij die we automatisch kunnen lezen. We lezen de regels met de hand na.` : geenPlan);
    else {
      const strook = F.zones.filter((z) => z.van < Math.max(d, 0.5)), vreemd = strook.filter((z) => !/^wonen|^woongebied|^erf/i.test(z.bestemming));
      if (!strook.length) regel('let', 'Bestemming achter de woning', 'Omgevingsplan', 'Direct achter de gevel ligt volgens de kaart geen eigen grond.');
      else regel(vreemd.length ? 'let' : 'ok', 'Bestemming achter de woning', 'Omgevingsplan', vreemd.length ? `Hier geldt de bestemming ${vreemd[0].bestemming}. Nalezen of het plan daar bouwen of een erf uitsluit.` : `Bestemming ${strook[0].bestemming}.`);
      const dub = [...new Set(strook.flatMap((z) => z.dubbel ? z.dubbel.split(' + ') : []))], zwaar = dub.filter((n) => !/archeolog|parkeren|flitsbezorg|terras|detailhandel|appartement/i.test(n));
      if (zwaar.length) regel('let', 'Extra regels op de grond', 'Omgevingsplan', 'Er ligt een dubbelbestemming: ' + zwaar.join(', ') + '.' + (/water/i.test(zwaar.join()) ? ' Mogelijk is ook het waterschap aan zet.' : ''));
      else if (dub.some((n) => /archeolog/i.test(n))) regel(m2 != null && m2 < 50 ? 'ok' : 'let', 'Archeologie', BS + 'art. 22.28', 'Er ligt een dubbelbestemming voor archeologie. Onder 50 m² geldt de vrijstelling nog.');
    }
    const gevaar = [...F.aanduidingen, ...F.dubbel].filter((n) => /veiligheid|leiding|hoogspanning|risico/i.test(n) && !/uitgesloten|verbod|verwijderen/i.test(n));
    regel(gevaar.length ? 'let' : 'ok', 'Geen veiligheidszone', BS + 'art. 22.39', gevaar.length ? 'Het plan noemt: ' + gevaar.join(', ') + '.' : 'Geen veiligheidszone of leidingstrook op de plankaart.');
  };
  const ruimte = (m2, naam) => {
    const e = F.over;
    if (e == null) return regel('let', 'Genoeg ruimte over', BS + 'art. 22.36 onder a', 'De ruimte is niet te berekenen zonder perceel en gebouw.');
    const som = `Bebouwingsgebied ca. ${F.gebied} m², dus maximaal ${nl(F.maxBij)} m². Losse bijgebouwen: ${nl(F.bijgebouwen.opp)} m². Over: hooguit ${nl(e)} m².`;
    if (m2 == null) return regel('let', 'Genoeg ruimte over', BS + 'art. 22.36 onder a', som + ' De grootte van je plan is nog niet bekend.');
    regel(m2 > e ? 'nee' : V.eerder === 'nee' && m2 <= e * 0.9 ? 'ok' : 'let', 'Genoeg ruimte over', BS + 'art. 22.36 onder a', som + ` ${naam}: ca. ${nl(m2)} m².` + (m2 <= e && V.eerder !== 'nee' ? ' Eerdere aanbouwen gaan hier nog af.' : m2 <= e && m2 > e * 0.9 ? ' Dat scheelt zo weinig dat we het precies moeten nameten.' : ''));
  };
  const gewijzigd = () => regel('zelf', 'Gemeente heeft de regels niet aangepast', 'Omgevingsplan', 'Sinds 2024 mag een gemeente deze regels zelf wijzigen. Nakijken in het Omgevingsloket, bij Regels op de kaart.' + (F.voorbereiding?.length ? ' Er geldt ook een voorbereidingsbesluit: ' + F.voorbereiding.join('; ') + '.' : ''));
  const bouwtechnisch = () => regel('eis', 'Technische bouweisen', 'Besluit bouwwerken leefomgeving (Bbl)', 'Ook zonder vergunning gelden de eisen voor constructie, brand en isolatie.');

  if (plaats) { regel('zelf', 'Plan en ligplaatsregels', 'Omgevingsplan', (F.plan ? `Hier geldt ${F.plan.naam}${F.bestemming ? ', bestemming ' + F.bestemming.naam : ''}. ` : '') + 'Nalezen wat het plan en de gemeente voor deze plek toestaan.'); erfgoed('Omgevingsplan'); gewijzigd(); }
  else if (soort === 'uitbouw') {
    const d = Number(V.diepte) || null, b = Number(V.breedte) || F.maten?.gevelbreedte || null, m2 = d && b ? r1(d * b) : null;
    bijbehorend(d || 4, m2);
    if (plek !== 'voor') {
      if (!d) regel('let', 'Hooguit 4 meter diep', BS + 'art. 22.36 onder a', 'De diepte is nog niet bekend.');
      else if (d > 4) regel('nee', 'Hooguit 4 meter diep', BS + 'art. 22.36 onder a', `${nl(d)} meter is dieper dan 4 meter vanaf de oorspronkelijke gevel. Voor het deel daarachter gelden strengere eisen aan hoogte en gebruik.`);
      else regel(V.eerder === 'nee' ? 'ok' : 'let', 'Hooguit 4 meter diep', BS + 'art. 22.36 onder a', `${nl(d)} meter` + (V.eerder === 'nee' ? ' vanaf de gevel, en volgens je opgave is er niet eerder uitgebouwd.' : '. Er telt vanaf de oorspronkelijke gevel, dus eerst nakijken wat er al is aangebouwd.'));
      if (d && F.maten?.achter != null && d > F.maten.achter) regel(F.gebied > 100 && F.maten.achter < 1 ? 'let' : 'nee', 'Ruimte op het perceel', '', F.gebied > 100 && F.maten.achter < 1 ? 'Recht achter de gevel ligt geen eigen grond, terwijl er wel veel erf is. Kijk na aan welke kant het plan komt.' : `Achter de gevel is ca. ${nl(F.maten.achter)} meter tot de erfgrens.`);
      ruimte(m2, 'Je uitbouw');
      regel('eis', 'Eén bouwlaag, zonder dakterras', BS + 'art. 22.27 onder a', 'Slapen of wonen mag alleen op de begane grond van de uitbouw. Een dakterras of balkon valt buiten de vrijstelling.');
      regel('eis', 'Hoogte', BS + 'art. 22.36 onder a', 'Hooguit 0,3 meter boven de vloer van de eerste verdieping, en nooit hoger dan 5 meter.');
    }
    erfgoed(BS + 'art. 22.38'); gewijzigd(); bouwtechnisch();
  } else if (soort === 'schuur') {
    const m2 = Number(V.opp) || null; bijbehorend(4, m2);
    if (plek !== 'voor') { ruimte(m2, 'Je schuur'); regel('eis', 'Hoogte', BS + 'art. 22.36 onder a', 'Verder dan 4 meter van de woning: hooguit 3 meter hoog. Hoger kan alleen met een schuin dak, tot 5 meter.'); regel('eis', 'Gebruik', BS + 'art. 22.36 onder a', 'Verder dan 4 meter van de woning alleen als berging, hobbyruimte of iets dergelijks. Niet om in te wonen.'); }
    erfgoed(BS + 'art. 22.38'); gewijzigd(); bouwtechnisch();
  } else if (soort === 'dakkapel') {
    if (plek === 'voor') regel('nee', 'Op het achterdak', 'Bbl art. 2.29 onder b', 'Aan de voorkant geldt de landelijke vrijstelling niet.');
    else regel(plek === 'achter' && F.straatZeker ? 'ok' : 'let', 'Op het achterdak', 'Bbl art. 2.29 onder b', plek === 'achter' ? F.straatZeker ? 'Het achterdak telt mee voor de vrijstelling.' : 'We konden de straatkant niet zeker bepalen.' : plek === 'zij' ? 'Een zijdak telt alleen mee als het niet naar openbaar gebied is gekeerd.' : 'Het dakvlak is nog niet bekend.');
    regel('eis', 'Maten', 'Bbl art. 2.29 onder b', 'Plat dak en hooguit 1,75 meter hoog. Onderkant 0,5 tot 1 meter boven de dakvoet, bovenkant meer dan 0,5 meter onder de nok, zijkanten meer dan 0,5 meter van de dakrand.');
    erfgoed('Bbl art. 2.30'); bouwtechnisch();
  } else if (soort === 'gevel') {
    if (plek === 'voor') regel('nee', 'In de achtergevel', 'Bbl art. 2.29 onder e', 'Aan de voorkant geldt de landelijke vrijstelling niet.');
    else regel(plek === 'achter' && F.straatZeker ? 'ok' : 'let', 'In de achtergevel', 'Bbl art. 2.29 onder e', plek === 'achter' ? 'Kozijnen en panelen in de achtergevel tellen mee voor de vrijstelling.' : 'Aan de zijkant telt het alleen mee als de gevel niet naar openbaar gebied is gekeerd.');
    erfgoed('Bbl art. 2.30'); regel('zelf', 'Geen ingreep in de draagconstructie', 'Bbl art. 2.27', 'Een groter gat in een dragende muur kan een technische vergunning vragen.'); bouwtechnisch();
  } else if (soort === 'opbouw') {
    regel('nee', 'Vrijstelling voor een extra laag', BS + 'art. 22.26 en 22.27', 'Voor een extra bouwlaag bestaat geen vrijstelling. Er is een vergunning nodig.');
    const h = F.maatvoering.filter((m) => /hoogte/i.test(m)); regel('zelf', 'Hoogte volgens het plan', 'Omgevingsplan', h.length ? 'Op de plankaart staat: ' + h.join(', ') + '. Vergelijken met de tekening.' : 'De kaart noemt geen hoogte. Nalezen in de regels.');
    if (F.bouwvlak) regel(F.bouwvlak.binnen >= 95 ? 'ok' : 'let', 'Binnen het bouwvlak', 'Omgevingsplan', F.bouwvlak.binnen >= 95 ? 'De woning ligt binnen het bouwvlak.' : `Ca. ${100 - F.bouwvlak.binnen}% van de woning ligt buiten het bouwvlak.`);
    erfgoed('Omgevingsplan'); regel('zelf', 'Constructie', 'Bbl', 'Een constructeur rekent na of de woning de extra laag kan dragen.');
  } else { regel('let', 'Persoonlijk bekijken', '', 'Voor dit plan is er geen standaardcheck.'); erfgoed('Omgevingsplan'); gewijzigd(); }

  const nee = R.filter((r) => r.stand === 'nee'), let_ = R.filter((r) => r.stand === 'let'), zelf = R.filter((r) => r.stand === 'zelf');
  const kleur = nee.length || let_.length ? 'oranje' : 'groen';
  const kop = nee.length ? 'Reken op een vergunning' : let_.length ? 'Nog niet zeker' : 'Waarschijnlijk geen vergunning nodig';
  const tekst = nee.length ? nee[0].tekst : let_.length ? (let_.length === 1 ? 'Eén punt moeten we uitzoeken: ' : let_.length + ' punten moeten we uitzoeken, zoals: ') + let_[0].titel.toLowerCase() + '. ' + let_[0].tekst : 'Naar onze lezing valt je plan binnen de landelijke vrijstelling, als het ontwerp aan de maten voldoet. ' + (zelf.length === 1 ? 'Eén punt kijkt' : zelf.length + ' punten kijkt') + ' een vakman nog na.';
  return { kleur, kop, tekst, regels: R };
};

// ---------- pakket: alles van een check in één regel tekst, met controlegetal ----------
const crc = (s) => { let c = -1; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); } return ((c ^ -1) >>> 0).toString(36); };
MV.pak = (o) => { const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))); return `MVPAK1:${crc(b)}:${b}:KAPVM`; };
MV.leesPak = (tekst) => { // geeft null (geen pakket), 'stuk' of de inhoud
  const m = /MVPAK1:([a-z0-9]+):([A-Za-z0-9+/=]*):KAPVM/.exec(String(tekst).replace(/<[^>]*>|&nbsp;|[\s\u00a0\u200b]+/g, '')); if (!m) return /MVPAK1:/.test(tekst) ? 'stuk' : null;
  if (crc(m[2]) !== m[1]) return 'stuk'; try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)))); } catch { return 'stuk'; }
};
MV.nummer = (d = new Date()) => { const l = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(4)); return 'A' + [d.getFullYear() % 100, d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('') + '-' + [...r].map((x) => l[x % l.length]).join(''); };
})();
