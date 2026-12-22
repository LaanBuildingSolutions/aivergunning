// Bedrijfscheck v0.1: van een bedrijfsidee en een adres naar punten om op te letten en de diensten die daarbij horen.
// Zegt nooit dat iets mag: de regels van het plan leest een mens na en de gemeente beslist.
(() => {
const MV = window.MV = window.MV || {}, B = MV.bedrijf = {};
B.versie = '0.1';

// ---------- soorten zaken ----------
// grens: boven dit aantal mensen is een gebruiksmelding nodig (Bbl, tabel 6.6). functie: gebruik in de BAG dat al aansluit.
// hoort / kan: groepen bestemmingen die aansluiten, of die van alles kunnen betekenen. De rest vraagt op het eerste gezicht een uitzondering.
const Z = (id, naam, een, grens, functie, nieuw, hoort, kan, opties, n, max) => ({ id, naam, een, grens, functie, nieuw, hoort, kan, opties, n, max });
const VERB = ['binnen', 'gevel', 'groter'];
B.ZAKEN = [
  Z('cafe', 'Café of bar', 'een café', 50, ['bijeenkomst'], 'bijeenkomstfunctie', ['horeca'], ['centrum', 'gemengd', 'cultuur', 'recreatie'], ['keuken', 'alcohol', 'muziek', 'terras', ...VERB], 60, 300),
  Z('restaurant', 'Restaurant of lunchroom', 'een restaurant', 50, ['bijeenkomst'], 'bijeenkomstfunctie', ['horeca'], ['centrum', 'gemengd', 'cultuur', 'recreatie'], ['keuken', 'alcohol', 'muziek', 'terras', ...VERB], 40, 300),
  Z('afhaal', 'Afhalen of bezorgen', 'een afhaalzaak', 50, ['winkel', 'industrie', 'bijeenkomst'], 'winkel- of industriefunctie', ['horeca'], ['centrum', 'gemengd', 'winkel', 'bedrijf'], ['keuken', ...VERB], 10, 100),
  Z('winkel', 'Winkel', 'een winkel', 50, ['winkel'], 'winkelfunctie', ['winkel'], ['centrum', 'gemengd'], VERB, 20, 300),
  Z('praktijk', 'Praktijk of salon', 'een praktijk of salon', 50, ['gezondheidszorg', 'winkel', 'kantoor'], 'gezondheidszorg- of winkelfunctie', ['dienst'], ['centrum', 'gemengd', 'maatschappelijk', 'kantoor', 'wonen'], VERB, 10, 100),
  Z('kantoor', 'Kantoor of studio', 'een kantoor', 150, ['kantoor'], 'kantoorfunctie', ['kantoor'], ['centrum', 'gemengd', 'dienst', 'bedrijf', 'wonen'], VERB, 20, 300),
  Z('sport', 'Sport, sauna of dans', 'een sportzaak of sauna', 50, ['sport'], 'sportfunctie', ['sport'], ['centrum', 'gemengd', 'recreatie', 'cultuur', 'maatschappelijk', 'bedrijf'], ['alcohol', 'muziek', ...VERB], 40, 300),
  Z('zaal', 'Zaal, club of theater', 'een zaal of club', 50, ['bijeenkomst'], 'bijeenkomstfunctie', ['cultuur'], ['centrum', 'gemengd', 'horeca', 'recreatie', 'maatschappelijk'], ['keuken', 'alcohol', 'muziek', 'terras', ...VERB], 150, 300),
  Z('hotel', 'Hotel of B&B', 'een hotel of B&B', 10, ['logies'], 'logiesfunctie', [], ['horeca', 'centrum', 'gemengd', 'recreatie', 'wonen', 'agrarisch'], ['keuken', 'alcohol', 'terras', ...VERB], 12, 100),
  Z('opvang', 'Kinderopvang', 'kinderopvang', 10, ['bijeenkomst'], 'bijeenkomstfunctie voor kinderopvang', ['maatschappelijk'], ['centrum', 'gemengd', 'dienst'], VERB, 25, 100),
  Z('werkplaats', 'Werkplaats of opslag', 'een werkplaats of opslag', 150, ['industrie'], 'industriefunctie', ['bedrijf'], ['gemengd'], VERB, 10, 300),
  Z('woningen', 'Woningen in een pand', 'wonen', null, ['woon'], 'woonfunctie', ['wonen'], ['centrum', 'gemengd'], VERB, 4, 40)
];
B.zaak = (id) => B.ZAKEN.find((z) => z.id === id) || B.ZAKEN[1];
B.OPTIES = { keuken: 'Bakken of frituren', alcohol: 'Alcohol schenken', muziek: 'Harde muziek', terras: 'Terras', binnen: 'Binnen verbouwen', gevel: 'Nieuwe pui of reclame', groter: 'Pand groter maken' };
B.TIJDEN = { dag: 'Overdag', avond: 'Tot 23 uur', nacht: 'Na 23 uur' };
const OPEN = { dag: 'overdag open', avond: 'open tot 23 uur', nacht: 'open na 23 uur' };
const ZIN = { keuken: 'bakken of frituren', alcohol: 'alcohol', muziek: 'harde muziek', terras: 'een terras', binnen: 'een verbouwing binnen', gevel: 'een nieuwe pui of reclame', groter: 'een groter pand' };
const lijst = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' en ' + a.at(-1);
const heeft = (V, o) => B.zaak(V.zaak).opties.includes(o) && !!V.met?.includes(o);
B.schoon = (V = {}) => { const z = B.zaak(V.zaak), n = Math.round(Number(V.mensen)); return { zaak: z.id, mensen: Number.isFinite(n) ? Math.max(0, Math.min(z.max, n)) : z.n, tijd: B.TIJDEN[V.tijd] && z.id !== 'woningen' ? V.tijd : 'dag', met: z.opties.filter((o) => Array.isArray(V.met) && V.met.includes(o)) }; };
B.samenvatting = (V) => { const z = B.zaak(V.zaak), m = z.opties.filter((o) => heeft(V, o)).map((o) => ZIN[o]); return z.naam + ', ' + (z.id === 'woningen' ? V.mensen + (V.mensen === 1 ? ' woning' : ' woningen') : V.mensen + ' mensen tegelijk, ' + OPEN[V.tijd]) + (m.length ? ', met ' + lijst(m) : ''); };

// ---------- bestemming ----------
const GROEP = [['nuts', /nuts|gasontvang|motorbrandstof|energie|begraaf|railverkeer/i], ['horeca', /horeca/i], ['centrum', /centrum|binnenstad/i], ['gemengd', /gemengd|menging|stedelijke|voorzieningen|functiemeng/i], ['winkel', /detailhandel|winkel|supermarkt/i], ['dienst', /dienstverlening|dienstverlenend/i], ['kantoor', /kanto(or|ren)/i], ['cultuur', /cultuur en ontspanning|^cultuur|ontspanning|leisure/i], ['sport', /^sport/i], ['recreatie', /recreati/i], ['maatschappelijk', /maatschappelijk|zorg|onderwijs/i], ['bedrijf', /bedrijf|bedrijven|industrie|^werk/i], ['wonen', /^won|^woon/i], ['agrarisch', /agrarisch|glastuinbouw/i], ['water', /^water/i], ['open', /^(groen|natuur|bos|verkeer|tuin|erf)/i]];
B.groep = (naam) => (GROEP.find(([, r]) => r.test(naam || '')) || [null])[0];
const AAND = { cafe: /horeca|caf[eé]/i, restaurant: /horeca|restaurant/i, afhaal: /horeca|cafetaria|snackbar/i, winkel: /detailhandel|winkel|supermarkt/i, praktijk: /dienstverlening|praktijk|gezondheid/i, kantoor: /kantoor/i, sport: /^sport|sportschool|fitness|sauna|wellness/i, zaal: /zalencentrum|zaal|theater|discotheek|cultuur en ontspanning|congres/i, hotel: /hotel|logies|bed ?(&|en) ?breakfast|pension/i, opvang: /kinder(opvang|dagverblijf)/i, werkplaats: /^bedrijf|^bedrijven|categorie [1-6]/i, woningen: /^wonen|^woningen/i };
const ZONE = /zone\b|^luchtvaart|^vrijwaring|bouwaanduiding|reconstructie|^milieu|parapluherziening/i; // zones gelden voor een heel gebied en zeggen niets over de zaak zelf
// oordeel: 'aansluit' | 'kan' | 'anders' | 'onbekend'
B.gebruik = (F, z) => {
  if (!F) return { oordeel: 'geen' };
  const naam = F.bestemming?.naam || '', kaal = (a) => a.replace(/^[^-]*zone - /i, ''), weg = /uitgesloten|niet toegestaan|uitsluit|verbod/i, alle = (F.aanduidingen || []).filter((a) => typeof a === 'string'), uit = alle.find((a) => AAND[z.id].test(kaal(a)) && weg.test(a)), an = alle.filter((a) => !ZONE.test(a) && !weg.test(a) && AAND[z.id].test(a)), g = B.groep(naam);
  if (!F.plan) return { oordeel: 'onbekend', tekst: F.bronnen.some((b) => !b.ok && /plan/i.test(b.wat)) ? 'De plankaart gaf nu geen antwoord. Probeer het later nog een keer, of laat ons het opzoeken.' : 'Het plan voor dit adres staat niet in het landelijke register. We vragen het na bij de gemeente.' };
  if (!F.plan.kaart) return { oordeel: 'onbekend', tekst: `Hier geldt ${F.plan.naam}. Daar hoort geen kaart bij die we automatisch kunnen lezen. We lezen de regels met de hand na.` };
  if (!naam) return { oordeel: 'onbekend', tekst: 'We vonden geen bestemming op deze plek. We kijken met de hand na wat er geldt.' };
  const hier = `Op de kaart staat de bestemming ${naam}.`;
  if (uit) return { oordeel: 'anders', groep: g, tekst: `${hier} Daarbij staat: ${uit}. Voor ${z.een} is dan een uitzondering van de gemeente nodig.` };
  if (an.length) return { oordeel: 'aansluit', groep: g, tekst: `${hier} Met de aanduiding: ${an.slice(0, 2).join(', ')}. Dat sluit aan op je plan. De regels kunnen nog grenzen stellen aan de soort zaak, de oppervlakte of de openingstijden.` };
  if (z.hoort.includes(g)) return { oordeel: 'aansluit', groep: g, tekst: z.id === 'woningen' ? `${hier} Dat sluit aan op je plan. Het aantal woningen ligt vaak vast in de regels.` : `${hier} Dat sluit aan op je plan. De regels kunnen nog grenzen stellen aan de soort zaak, de oppervlakte of de openingstijden.` };
  if (g === 'wonen' && z.kan.includes('wonen')) return { oordeel: 'kan', groep: g, tekst: `${hier} ${{ hotel: 'Een B&B in een woning kan soms', kantoor: 'Een kantoor aan huis kan soms' }[z.id] || 'Een praktijk aan huis kan soms'}, binnen de grenzen die in de regels staan.` };
  if (g === 'agrarisch' && z.id === 'hotel') return { oordeel: 'kan', groep: g, tekst: `${hier} Slapen op de boerderij kan soms naast het bedrijf, binnen de grenzen die in de regels staan.` };
  if (g === 'bedrijf' && z.id === 'afhaal') return { oordeel: 'kan', groep: g, tekst: `${hier} Een keuken die alleen bezorgt, telt daar soms als bedrijf. Afhalen telt vaak als horeca.` };
  if (!g || g === 'nuts' || z.kan.includes(g)) return { oordeel: 'kan', groep: g, tekst: `${hier} Daar kan van alles onder vallen. De regels van het plan zeggen of ${z.een} erbij hoort.` };
  // staat het pand al zo geregistreerd, dan kan het gebruik in de regels staan of onder overgangsrecht vallen
  if (['winkel', 'kantoor', 'sport', 'hotel', 'werkplaats'].includes(z.id) && g !== 'agrarisch' && (F.gebruik || '').split(',').some((q) => q.startsWith(z.functie[0]))) return { oordeel: 'kan', groep: g, tekst: `${hier} Daar hoort ${z.een} op het eerste gezicht niet bij, maar het pand staat wel zo geregistreerd. We zoeken uit of dat gebruik mag blijven.` };
  return { oordeel: 'anders', groep: g, tekst: `${hier} Daar hoort ${z.een} op het eerste gezicht niet bij. Dan is een uitzondering van de gemeente nodig, tenzij de regels toch ruimte geven.` };
};

// ---------- diensten ----------
// wie: wij | specialist | jij. fase: 1 uitzoeken, 2 tekenen en onderbouwen, 3 aanvragen en melden
B.FASEN = { 1: 'Eerst zeker weten', 2: 'Dan tekenen en onderbouwen', 3: 'Dan aanvragen en melden' };
B.WIE = { wij: 'Doen wij', specialist: 'Met een specialist', jij: 'Regel jij' };
B.DIENSTEN = {
  locatie: ['Geschikte panden zoeken', 'Een lijst met adressen waar je idee kans maakt.', 'wij', 1],
  plantoets: ['Omgevingsplan nalezen', 'De regels voor dit adres, naast je plan gelegd.', 'wij', 1],
  bbl: ['Pand toetsen aan de bouwregels', 'Voldoet het gebouw aan de eisen voor jouw soort zaak?', 'wij', 1],
  milieu: ['Milieuregels nalopen', 'Welke regels gelden voor je machines, stoffen en afvalwater?', 'wij', 1],
  overleg: ['Vooroverleg met de gemeente', 'We leggen je plan voor, zodat je weet waar je staat.', 'wij', 1],
  tekening: ['Tekeningen van nu en straks', 'Plattegronden, gevels en doorsneden voor de aanvraag.', 'wij', 2],
  bopa: ['Onderbouwing voor de uitzondering', 'Waarom je zaak op deze plek hoort. De gemeente noemt dit een BOPA.', 'wij', 2],
  buurt: ['Buurt informeren', 'We bereiden het gesprek voor en leggen vast wat eruit komt.', 'wij', 2],
  parkeren: ['Parkeerberekening', 'Hoeveel plekken de gemeente vraagt en waar die zijn.', 'wij', 2],
  monument: ['Plan voor het monument', 'Laten zien wat er verandert en wat er bewaard blijft.', 'wij', 2],
  gevel: ['Geveltekening', 'De pui, reclame of zonwering op maat getekend, met foto’s van de straat.', 'wij', 2],
  afvoer: ['Afvoer en vetafscheider op tekening', 'De route naar het dak en de plek van de vetafscheider. Een installateur legt ze aan.', 'wij', 2],
  constructie: ['Constructieberekening', 'Als er een dragende muur opengaat of een vloer meer moet dragen.', 'specialist', 2],
  asbest: ['Asbestonderzoek', 'Een gecertificeerd bedrijf bekijkt het deel dat je sloopt.', 'specialist', 2],
  geluid: ['Geluidsonderzoek', 'Hoeveel geluid er mag zijn en welke isolatie of begrenzer nodig is.', 'specialist', 2],
  label: ['Energielabel', 'Een adviseur bepaalt het label en wat er beter moet.', 'specialist', 2],
  vergunning: ['Omgevingsvergunning', 'Wij dienen in en beantwoorden de vragen van de gemeente.', 'wij', 3],
  melding: ['Melding brandveilig gebruik', 'Met plattegronden, bezetting, vluchtroutes en blusmiddelen.', 'wij', 3],
  sloop: ['Sloopmelding', 'Verplicht bij asbest of meer dan 10 m³ sloopafval.', 'wij', 3],
  woningvorming: ['Vergunning voor woningvorming of splitsing', 'Als de gemeente die vraagt, met splitsingstekening.', 'wij', 3],
  exploitatie: ['Exploitatievergunning', 'Op jouw naam bij de gemeente. Wij leveren de plattegrond.', 'jij', 3],
  alcohol: ['Alcoholvergunning', 'Op jouw naam bij de gemeente. Wij leveren de plattegrond.', 'jij', 3],
  terras: ['Terrasvergunning', 'Op jouw naam bij de gemeente. Wij tekenen het terras in.', 'jij', 3],
  logies: ['Registratie en nachtregister', 'De gemeente vertelt wat je voor gasten moet bijhouden.', 'jij', 3],
  opvang: ['Toestemming voor kinderopvang', 'Via de gemeente, met een controle door de GGD.', 'jij', 3]
};

// ---------- beoordelen ----------
// stand: 'nodig' | 'reken' (reken erop) | 'zoek' (uitzoeken) | 'ok' (hier niets gevonden)
B.STAND = { nodig: 'Nodig', reken: 'Reken erop', zoek: 'Uitzoeken', ok: 'In orde' };
B.beoordeel = (F, V0) => {
  const V = B.schoon(V0), z = B.zaak(V.zaak), S = [], G = B.gebruik(F, z), m = (o) => V.met.includes(o), bouwt = m('binnen') || m('gevel') || m('groter'), won = z.id === 'woningen';
  const spoor = (id, stand, titel, tekst, bron, ...diensten) => S.push({ id, stand, titel, tekst, bron, diensten });
  if (F && F.bronnen.some((b) => !b.ok)) spoor('bronnen', 'zoek', 'Niet alle registers gaven antwoord', 'Niet gelukt: ' + F.bronnen.filter((b) => !b.ok).map((b) => b.wat.toLowerCase()).join(', ') + '. Dat zoeken we zelf op.', '');
  // 1 mag het hier
  spoor('gebruik', G.oordeel === 'anders' ? 'reken' : 'zoek', { geen: 'Mag je zaak op die plek?', aansluit: 'De bestemming sluit aan', kan: 'Mag je zaak hier?', anders: 'Waarschijnlijk heb je een uitzondering nodig', onbekend: 'Mag je zaak hier?' }[G.oordeel],
    F ? G.tekst : 'Per adres staat in het omgevingsplan welke bedrijven er mogen. Dit is het eerste wat je wilt weten, nog voor je tekent.', 'Omgevingsplan', ...(F ? ['plantoets'] : ['locatie', 'plantoets']), ...(G.oordeel === 'anders' ? ['overleg', 'bopa', 'buurt', 'vergunning'] : ['kan', 'onbekend'].includes(G.oordeel) ? ['overleg'] : []));
  if (F && /plaats/.test(F.soort || '')) spoor('water', 'zoek', F.soort === 'ligplaats' ? 'Je zaak komt op het water' : 'Het is een standplaats', F.soort === 'ligplaats' ? 'Dan tellen ook de regels voor ligplaatsen en die van de waterbeheerder mee.' : 'Voor een standplaats gelden eigen regels van de gemeente.', 'Omgevingsplan en verordening', 'overleg');
  if (F?.voorbereiding?.length) spoor('voorbereiding', 'zoek', 'De gemeente werkt aan nieuwe regels', 'Hier geldt: ' + F.voorbereiding.join('; ') + '. Daarmee kan de gemeente plannen tijdelijk tegenhouden.', 'Voorbereidingsbesluit', 'overleg');
  // 2 is het gebouw geschikt
  const nu = (F?.gebruik || '').split(',').filter(Boolean), gelijk = nu.some((g) => z.functie.some((f) => g.startsWith(f)));
  if (gelijk && !won) spoor('gebouw', 'ok', 'Het pand heeft al de juiste functie', `In het register staat: ${nu.join(' en ')}. Dat scheelt een toets op een nieuwe functie.`, 'BAG en Bbl, art. 5.7');
  else spoor('gebouw', F && nu.length ? 'reken' : 'zoek', won ? 'Het pand moet als woning voldoen' : 'Het pand krijgt een andere functie', (F && nu.length ? `In het register staat: ${nu.join(' en ')}. ` : '') + (won ? 'Voor woningen gelden eigen eisen, zoals rookmelders, brandscheidingen en geluid van buiten.' : `Voor je zaak gelden de bouwregels van een ${z.nieuw}. Voldoet het pand daar niet aan, dan is een verbouwing nodig.`), 'Bbl, art. 5.7', 'bbl', ...(won ? ['tekening'] : []));
  // 3 brandveilig gebruik
  if (won) spoor('brand', 'zoek', 'Brandveilig gebruik', 'Verhuur je per kamer, of aan mensen die zorg nodig hebben? Dan is een melding altijd verplicht.', 'Bbl, art. 6.6 en 6.7', 'melding');
  else if (V.mensen > z.grens) spoor('brand', 'nodig', 'Melding brandveilig gebruik', `Boven ${z.grens} mensen tegelijk is een melding verplicht. Jij rekent op ${V.mensen}. De uitgangen bepalen hoeveel mensen er echt in mogen.`, 'Bbl, art. 6.6 tot en met 6.8', 'melding');
  else if (F?.gebouw?.adressen > 1 && V.mensen > z.grens / 2) spoor('brand', 'zoek', 'Brandveilig gebruik', `De grens voor een melding ligt op ${z.grens} mensen. Er zitten meer adressen in dit gebouw, en die mensen tellen soms mee.`, 'Bbl, art. 6.6 en 6.7', 'melding');
  else spoor('brand', 'ok', 'Geen melding brandveilig gebruik', `Je blijft op of onder de grens van ${z.grens} mensen. Het pand moet wel brandveilig zijn.`, 'Bbl, art. 6.6');
  // 4 pand en verbouwing
  if (F?.monument) spoor('monument', bouwt ? 'nodig' : 'zoek', 'Het is een rijksmonument', bouwt ? 'Voor wat je verandert is een aparte vergunning nodig, vaak ook binnen.' : 'Zolang je niets verandert, speelt dit niet. Bij een verbouwing is een aparte vergunning nodig, vaak ook binnen.', 'Register van de Rijksdienst', ...(bouwt ? ['monument', 'tekening', 'vergunning'] : []));
  if (F?.gezicht && (m('gevel') || m('groter'))) spoor('gezicht', 'reken', 'Beschermd stads- of dorpsgezicht', `Het adres ligt in ${F.gezicht}. De gemeente kijkt extra streng naar wat je vanaf de straat ziet.`, 'Register van de Rijksdienst', 'gevel', 'vergunning');
  if (m('binnen')) spoor('verbouwing', 'zoek', 'Binnen verbouwen', 'Raak je de constructie of een brandscheiding, dan is meestal een vergunning nodig. Anders vaak niet.' + (F && !F.monument ? ' Of het pand een gemeentelijk monument is, kijken wij na.' : ''), 'Bbl, art. 2.25 en 2.26', 'tekening', 'constructie', 'vergunning');
  if (m('groter')) { const wd = (F?.dubbel || []).filter((d) => /waarde|water|leiding/i.test(d)); spoor('groter', 'nodig', 'Het pand wordt groter', 'Daar horen tekeningen en bijna altijd een vergunning bij. De plankaart zegt waar en hoe hoog je mag bouwen.' + (wd.length ? ' Hier geldt ook: ' + wd.join(', ') + '.' : ''), 'Omgevingsplan', 'tekening', 'constructie', 'vergunning'); }
  if (m('gevel')) spoor('gevel', 'reken', 'De buitenkant verandert', 'Een nieuwe pui, reclame of zonwering aan de straat vraagt vaak een vergunning. De gemeente let op het uiterlijk.', 'Omgevingsplan en welstandsnota', 'gevel', 'vergunning');
  if (bouwt) { const jaar = F?.gebouw?.bouwjaar; if (!F || !jaar) spoor('asbest', 'zoek', 'Kan er asbest in zitten?', 'In panden van voor 1994 is de kans groot. Dan is onderzoek nodig voordat je iets sloopt.', 'Bbl, art. 7.9 en 7.10', 'asbest', 'sloop'); else if (jaar < 1994) spoor('asbest', 'reken', 'Er kan asbest in zitten', `Het gebouw is van ${jaar}. Bij panden van voor 1994 is onderzoek nodig voordat je iets sloopt.`, 'Bbl, art. 7.9 en 7.10', 'asbest', 'sloop'); }
  // 5 omgeving
  if (m('keuken')) spoor('keuken', 'nodig', 'Damp en vet uit de keuken', 'De damp gaat via een vetfilter naar buiten: 2 meter boven het hoogste dak in de buurt, of via een installatie die de geur weghaalt. Meestal hoort er ook een vetafscheider bij.' + (G.groep === 'bedrijf' ? ' Op een bedrijventerrein gelden de geurregels niet altijd.' : ''), 'Bruidsschat omgevingsplan, geur en par. 22.3.15', 'afvoer');
  if (m('muziek')) spoor('geluid', 'reken', 'Geluid naar de buren', `Komt je muziek boven 70 dB(A) in een pand met of tegen woningen, dan is een geluidsonderzoek verplicht. Elders ligt die grens op 80 dB(A).${F?.gebouw?.adressen > 1 ? ` In dit gebouw zitten ${F.gebouw.adressen} adressen.` : ''}`, 'Bruidsschat omgevingsplan, art. 22.60', 'geluid');
  else if (V.tijd === 'nacht' && !won) spoor('geluid', 'zoek', 'Open na 23 uur', 'Late bezoekers en installaties mogen de buren niet te veel storen. Vaak staan er ook sluitingstijden in de regels.', 'Omgevingsplan en APV', 'geluid');
  if (z.id === 'werkplaats') spoor('milieu', 'zoek', 'Welk soort bedrijf ben je?', 'Het plan noemt vaak welke soorten bedrijven er mogen. Voor machines, stoffen en afvalwater gelden ook landelijke milieuregels.', 'Omgevingsplan en Bal', 'milieu');
  if (z.id === 'kantoor' && !F?.monument && !(F?.woonopp < 100 && F?.gebouw?.adressen === 1)) spoor('label', 'zoek', 'Energielabel voor kantoren', 'Een kantoor vanaf 100 m² heeft minstens energielabel C nodig. Er zijn uitzonderingen.', 'Bbl, art. 3.87', 'label');
  // 6 toestemming voor het uitbaten
  if (['cafe', 'restaurant', 'zaal', 'hotel'].includes(z.id)) spoor('exploitatie', 'reken', 'Exploitatievergunning', 'De meeste gemeenten vragen die voor horeca. De gemeente kan daarbij de achtergrond van je bedrijf onderzoeken (Bibob).', 'Verordening van de gemeente (APV)', 'exploitatie');
  if (z.id === 'afhaal') spoor('exploitatie', 'zoek', 'Exploitatievergunning', 'Bij alleen afhalen of bezorgen is die meestal niet nodig. Gaan klanten zitten, dan wel.', 'Verordening van de gemeente (APV)', 'exploitatie');
  if (m('alcohol')) spoor('alcohol', 'nodig', 'Alcoholvergunning', 'Je bent minstens 21 jaar en staat in het Register Sociale Hygiëne. De wet stelt ook eisen aan de ruimte.', 'Alcoholwet', 'alcohol');
  if (m('terras')) spoor('terras', 'reken', 'Terras', 'In veel gemeenten is hiervoor een vergunning of melding nodig. Op gemeentegrond betaal je vaak ook voor de plek.', 'Verordening van de gemeente (APV)', 'terras');
  if (z.id === 'hotel') spoor('logies', 'nodig', 'Gasten die blijven slapen', 'Je houdt een nachtregister bij. Voor een B&B vragen veel gemeenten ook een registratie of vergunning.', 'Verordening van de gemeente (APV)', 'logies');
  if (z.id === 'opvang') spoor('opvang', 'nodig', 'Toestemming voor kinderopvang', 'De GGD controleert de plek en de gemeente beslist. Pas daarna sta je in het landelijk register en mag je open.', 'Wet kinderopvang', 'opvang');
  if (won) spoor('woningvorming', 'reken', 'Eigen regels voor nieuwe woningen', 'Veel gemeenten vragen een aparte vergunning om woningen te maken of te splitsen, vaak met een minimale grootte.', 'Huisvestingsverordening van de gemeente', 'woningvorming');
  // 7 parkeren
  if (G.oordeel !== 'aansluit' || V.mensen > 50 || m('groter') || won) spoor('parkeren', 'zoek', 'Parkeren', 'Een ander gebruik of meer bezoekers kan extra parkeerplaatsen vragen. Elke gemeente rekent met eigen normen.', 'Parkeernormen van de gemeente', 'parkeren');

  let nr = 0; S.forEach((s) => { s.nr = s.stand === 'ok' ? null : ++nr; }); // alleen wat aandacht vraagt krijgt een nummer in de tekening
  const D = B.stelDiensten(S);
  const te = S.filter((s) => s.stand !== 'ok').length, kop = { geen: 'Zo ziet je route eruit', aansluit: 'De plek sluit aan op je plan', kan: 'Dit kan hier misschien', anders: 'Hier heb je waarschijnlijk een uitzondering nodig', onbekend: 'De regels voor deze plek zoeken we op' }[G.oordeel];
  const tekst = { geen: 'Met een adres erbij wordt hij preciezer.', aansluit: 'Er zijn nog regels die grenzen kunnen stellen. Die lezen we na.', kan: 'De regels van het omgevingsplan geven de doorslag.', anders: 'Dat hoeft niet het einde te zijn. De gemeente kan meewerken als je plan goed onderbouwd is.', onbekend: 'Dat gaat met de hand. De rest van je route zie je al.' }[G.oordeel];
  return { V, gebruik: G, sporen: S, diensten: D, aantal: te, kop, tekst, kleur: G.oordeel === 'aansluit' ? 'groen' : 'oranje' };
};
// Van punten naar diensten, elk één keer, met het punt erbij waar hij vandaan komt.
B.stelDiensten = (S) => {
  const uit = new Map(), zwaar = { nodig: 3, reken: 2, zoek: 1 };
  for (const s of S) if (zwaar[s.stand]) for (const id of s.diensten || []) { const d = B.DIENSTEN[id], o = uit.get(id) || { id, naam: d[0], wat: d[1], wie: d[2], fase: d[3], kracht: 0, bij: [] }; o.kracht = Math.max(o.kracht, zwaar[s.stand]); o.bij.push(s.nr); uit.set(id, o); }
  const volg = Object.keys(B.DIENSTEN); return [...uit.values()].sort((a, b) => a.fase - b.fase || volg.indexOf(a.id) - volg.indexOf(b.id));
};
})();
