// Verstuurt aanvragen. Geeft 'ok' terug als het zeker is aangekomen, 'stil' als er geen antwoord kwam, anders 'mail'.
// Elke aanvraag krijgt een nummer. Het onderwerp begint altijd hetzelfde, zodat het kantoor de mail herkent.
(() => {
const I = window.MV_INSTELLINGEN;
const opTijd = (p, ms) => Promise.race([p, new Promise((_, nee) => setTimeout(() => nee(new Error('te laat')), ms))]);
MV.onderwerp = (formulier, v) => `Nieuwe aanvraag ${v.nummer}: ${{ adresrapport: 'Adresrapport ', routekaart: 'Routekaart ' }[formulier] || ''}${v.plan || 'plan'}${v.adres ? ', ' + v.adres : ''}`.replace(/[\r\n]+/g, ' ').slice(0, 180);
MV.mailtekst = (v, pakket) => Object.entries(v).filter(([k, x]) => x && k !== 'website').map(([k, x]) => k[0].toUpperCase() + k.slice(1) + ': ' + String(x).replace(/\s*[\r\n]+\s*/g, ' / ')).join('\n') + (pakket ? '\n\nGegevens voor het kantoor (niet aanpassen):\n' + pakket : '');
MV.stuur = async (formulier, velden, check = null) => {
  const pakket = MV.pak({ ...(check ? { feiten: check.feiten, vraag: check.vraag, soort: check.soort } : {}), velden: { formulier, ...velden } });
  const gegevens = { ...velden, verzonden: new Date().toISOString() }, subject = MV.onderwerp(formulier, velden);
  MV.bewaar('laatste', { formulier, ...velden });
  try {
    if (window.claude?.use) { // besloten testversie: bewaren én echt mailen naar het kantoor
      const db = await opTijd(claude.use('db'), 15000);
      if (db) await opTijd(db.doc('aanvragen/' + velden.nummer).set({ formulier, ...gegevens }), 15000).catch((e) => console.warn('Bewaren mislukt:', e.message));
      const mcp = await opTijd(claude.use('mcp'), 60000); if (!mcp) return 'mail';
      await mcp.callTool('Microsoft 365', 'outlook_send_mail', { to: [I.kantoor], subject, bodyType: 'text', body: MV.mailtekst(gegevens, pakket) });
      return 'ok';
    }
    const vorm = (extra) => new URLSearchParams({ ...extra, ...gegevens, pakket });
    if (I.formulierUrl) {
      const r = await opTijd(fetch(I.formulierUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _subject: subject, _template: 'basic', _captcha: 'false', formulier, ...gegevens, pakket }) }), 45000);
      const uit = await r.json().catch(() => ({})); // deze dienst zegt ook 'ok' als er nog iets moet gebeuren, dus het antwoord telt
      if (r.ok && String(uit.success) === 'true') return 'ok'; console.warn('Formulierdienst:', uit.message || r.status); return 'mail';
    }
    if (/^https?:$/.test(location.protocol)) {
      const r = await opTijd(fetch('/', { method: 'POST', body: vorm({ 'form-name': formulier, subject }) }), 15000);
      // Alleen Netlify vangt dit op; op een andere host zeggen we niet dat het gelukt is.
      return r.ok && /netlify/i.test(r.headers.get('server') || '') ? 'ok' : 'mail';
    }
  } catch (e) { console.warn('Versturen mislukt:', e?.message || e); if (e?.message === 'te laat') return 'stil'; }
  return 'mail';
};
MV.mailkop = (uit, nr) => uit === 'stil' ? `We weten niet zeker of dit is aangekomen. Je mag het gerust nog een keer versturen. Je nummer blijft ${nr}, dus dubbel komt niet voor.` : 'Versturen lukte niet.';
MV.mailto = (velden) => 'mailto:' + I.email + '?subject=' + encodeURIComponent(MV.onderwerp('', velden)) + '&body=' + encodeURIComponent(MV.mailtekst(velden));
})();
