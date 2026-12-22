// Tekent de pagina's uit hun sjabloon en houdt ze bij als iemand iets kiest.
(() => {
const GAT = /^\s*\{\{\s*([\w.]+)\s*\}\}\s*$/, GATEN = /\{\{\s*([\w.]+)\s*\}\}/g;
const MV = window.MV = { delen: {}, paginas: {}, nu: null };
window.DCLogic = class { constructor(p) { this.props = p || {}; this.state = {}; } setState(o) { Object.assign(this.state, o); MV.teken(); } };

const pak = (s, pad) => pad === 'true' ? true : pad === 'false' ? false : pad.split('.').reduce((o, k) => o == null ? o : o[k], s);
const waarde = (s, t) => { const m = GAT.exec(t); return m ? pak(s, m[1]) : t.replace(GATEN, (_, p) => pak(s, p) ?? ''); };
const alsCss = (o) => Object.entries(o).map(([k, v]) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ':' + v).join(';');
const slug = (naam) => ({ Main: 'index', Wie: 'wie-zijn-we' }[naam] || naam.toLowerCase());
MV.url = (naam) => MV.modus === 'hash' ? '#' + (naam === 'Main' ? 'home' : slug(naam)) : slug(naam) + '.html';
const link = (h) => { const m = /^([\w-]+)\.dc\.html$/.exec(h); return m ? MV.url(m[1]) : h; };

const boom = {};
const sjabloon = (naam) => boom[naam] ||= new DOMParser().parseFromString('<body>' + MV.delen[naam].html + '</body>', 'text/html').body;

function maak(n, s, inst) {
  if (n.nodeType === 3) return [document.createTextNode(n.data.includes('{{') ? n.data.replace(GATEN, (_, p) => pak(s, p) ?? '') : n.data)];
  if (n.nodeType !== 1) return [];
  const soort = n.localName, kinderen = (sc) => [...n.childNodes].flatMap((k) => maak(k, sc, inst));
  if (soort === 'sc-for') return (waarde(s, n.getAttribute('list')) || []).flatMap((x) => kinderen({ ...s, [n.getAttribute('as')]: x }));
  if (soort === 'sc-if') return waarde(s, n.getAttribute('value')) ? kinderen(s) : [];
  if (soort === 'dc-import') {
    const props = {}; for (const a of n.attributes) if (!a.name.startsWith('hint') && a.name !== 'name') props[a.name] = waarde(s, a.value);
    const naam = n.getAttribute('name'), sleutel = naam + (inst.teller[naam] = (inst.teller[naam] || 0) + 1);
    const kind = inst.kinderen[sleutel] ||= begin(naam, props); kind.props = props;
    const w = document.createElement('div'); w.style.display = 'contents'; w.append(...tekenDeel(naam, kind)); return [w];
  }
  const el = document.createElementNS(n.namespaceURI, soort);
  for (const a of n.attributes) {
    if (a.name.startsWith('hint-')) continue;
    let v = a.value.includes('{{') ? waarde(s, a.value) : a.value;
    if (a.name.startsWith('on')) { (el._h ||= {})[a.name] = v; continue; }
    if (a.name === 'style' && v && typeof v === 'object') v = alsCss(v);
    if (a.name === 'href') v = link(v);
    if (typeof v === 'boolean' && !a.name.startsWith('aria-')) { if (!v) { if (a.name === 'checked') el._uit = true; continue; } v = ''; }
    if (v == null) continue;
    el.setAttributeNS(a.namespaceURI, a.name, v);
  }
  el.append(...kinderen(s));
  return [el];
}
const begin = (naam, props) => { const i = new (MV.delen[naam].maak())(props); i.kinderen = {}; i.teller = {}; return i; };
const tekenDeel = (naam, i) => { i.teller = {}; const s = i.renderVals ? i.renderVals() : {}; return [...sjabloon(naam).childNodes].flatMap((n) => maak(n, s, i)); };

const HOE = { onclick: 'click', onsubmit: 'submit' };
function luister(el) {
  for (const k in el._h || {}) {
    const t = HOE[k] || (/checkbox|radio/.test(el.type) || el.localName === 'select' ? 'change' : 'input');
    if ((el._l ||= {})[k]) continue;
    el._l[k] = true; el.addEventListener(t, (e) => el._h?.[k]?.(e));
  }
}
const velden = (el, b) => {
  if (b.hasAttribute('value') && /input|textarea|select/.test(el.localName) && el.value !== b.getAttribute('value')) el.value = b.getAttribute('value');
  if (el.type === 'checkbox') { if (b.hasAttribute('checked')) el.checked = true; else if (b._uit) el.checked = false; }
};
const klaar = (el) => { luister(el); velden(el, el); for (const k of el.children) klaar(k); };
function gelijk(a, b) {
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const x of [...a.attributes]) if (!b.hasAttribute(x.name) && x.name !== 'open' && x.name !== 'aria-current') a.removeAttribute(x.name);
  for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttributeNS(x.namespaceURI, x.name, x.value);
  a._h = b._h; luister(a); lijst(a, [...b.childNodes]); velden(a, b);
}
function lijst(a, nieuw) {
  const oud = [...a.childNodes];
  nieuw.forEach((b, i) => {
    const o = oud[i];
    if (!o) { a.append(b); b.nodeType === 1 && klaar(b); }
    else if (o.nodeType === b.nodeType && o.nodeName === b.nodeName && o.type === b.type) gelijk(o, b);
    else { o.replaceWith(b); b.nodeType === 1 && klaar(b); }
  });
  for (let i = nieuw.length; i < oud.length; i++) oud[i].remove();
}
MV.teken = () => { if (MV.nu) lijst(MV.plek, tekenDeel(MV.nu.naam, MV.nu.inst)); };
MV.toon = (naam, schoon) => {
  MV.nu = { naam, inst: begin(naam, {}) };
  if (schoon) MV.plek.replaceChildren();
  MV.teken();
  const hier = MV.url(naam);
  for (const a of MV.plek.querySelectorAll('nav a')) a.getAttribute('href') === hier ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  MV.nu.inst.componentDidMount?.();
  Object.values(MV.nu.inst.kinderen).forEach((k) => k.componentDidMount?.());
};
MV.ga = (naam) => { if (MV.modus === 'hash') location.hash = MV.url(naam); else location.href = MV.url(naam); };

// Onthouden wat iemand al koos, alleen in deze browser en alleen voor dit bezoek.
MV.bewaar = (k, v) => { MV['_' + k] = v; try { sessionStorage.setItem('mv-' + k, JSON.stringify(v)); } catch {} };
MV.haal = (k) => { try { return JSON.parse(sessionStorage.getItem('mv-' + k)) ?? MV['_' + k]; } catch { return MV['_' + k]; } };
document.addEventListener('click', (e) => { const a = e.target.closest?.('a[data-plan]'); if (a) MV.bewaar('plan', a.dataset.plan); });

MV.start = (naam) => {
  MV.plek = document.getElementById('pagina');
  if (MV.modus !== 'hash') return MV.toon(naam);
  const wissel = () => {
    const h = location.hash.slice(1) || 'home';
    const n = Object.keys(MV.paginas).find((p) => (p === 'Main' ? 'home' : slug(p)) === h);
    if (!n) return MV.nu || MV.toon('Main');
    const eerste = !MV.nu; MV.toon(n, !eerste || n !== 'Main'); document.title = MV.paginas[n].titel; if (!eerste) scrollTo({ top: 0, behavior: 'instant' });
  };
  addEventListener('hashchange', wissel); wissel();
};
})();
