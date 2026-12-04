/*
 * Krimidinner Fall 05 „Schneebruch – Die Nacht im Chalet“ auf der gemeinsamen Engine – Ablauf im Browser
 * 4 Personen anlegen → Codes v2 → alle Rollen öffnen (Varianten ohne Klammern) → Reiter „Chalet“ →
 * FIRN, GAMSJOCH, WETTERHAHN, WECHTE, TALSTATION → geführter Ablauf → Lösung → Druck → 5 und 6 Personen → Codes anderer Fälle.
 * Aufruf: python3 -m http.server 8765 &  ·  node krimidinner/schneebruch/tests/schneebruch.test.js
 */
const BASE = process.env.BASE || 'http://localhost:8765';
const URL = BASE + '/krimidinner/schneebruch/index.html';
const { chromium } = require('playwright');
const OPEN = /\[[^\]]* \/ [^\]]*\]|\{R\d\d:/;
(async () => {
  const b = await chromium.launch();
  let ok = true; const errs = [];
  const check = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) ok = false; };
  const page = async () => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); return p; };
  const cardIds = (p) => p.$$eval('.ecard:not(.npc-card) header span:last-child', (s) => s.map((x) => x.textContent.split(' ')[0]));
  const unlock = async (p, w) => { await p.fill('#word', w); await p.click('#unl'); await p.waitForTimeout(150); };
  const beforeR1 = async (P) => { let t = await P.textContent('.doc'); await P.click('[data-tab="p1"]'); t += await P.textContent('.doc'); await P.click('[data-tab="p2"]'); if (await P.$('#s4')) await P.click('#s4'); t += await P.textContent('.doc'); return t; };

  const H = await page();
  await H.goto(URL);
  check(/Schneebruch/.test(await H.textContent('h1')) && /4–6 Personen/.test(await H.textContent('.lead')), 'Startseite: Titel und 4–6 Personen');
  await H.click('a[href="#anlegen"]'); await H.waitForSelector('[data-name]');
  check((await H.$$('[data-name]')).length === 4, 'Anlegen beginnt mit 4 Personen');
  const names = ['Anna', 'Ben', 'Cem', 'Dora'];
  for (let i = 0; i < 4; i++) await H.fill(`[data-name="${i}"]`, names[i]);
  await H.click('[data-v="1|1"]');
  await H.click('[data-deal]'); await H.waitForSelector('.bigcode');
  const host = await H.evaluate(() => JSON.parse(localStorage.getItem('kd_schn_host')));
  check(host.people.every((p) => /^[0-9A-Z]{3}-[0-9A-Z]{3}-[0-9A-Z]{2}$/.test(p.code)), 'Codes im Format XXX-XXX-XX (acht Zeichen bei sechs Rollen)');
  const dec = await H.evaluate((h) => h.people.map((p) => KD.decode(p.code)), host);
  check(JSON.stringify(dec.map((d) => d.role).sort()) === JSON.stringify(['R01', 'R02', 'R03', 'R04']), 'Besetzung für 4: R01–R04, Täterrolle R01 dabei');

  const by = {};
  for (let i = 0; i < 4; i++) {
    const P = await page();
    await P.goto(URL + '#c=' + host.people[i].code.replace(/-/g, '')); await P.waitForSelector('.doc');
    const d = dec[i]; by[d.role] = P;
    const pre = await beforeR1(P);
    check(!OPEN.test(pre), `${d.role} „${await P.textContent('h1')}“: offene Teile ohne Variantenklammern`);
  }
  const A = by.R02;
  const tabs = await A.$$eval('.tabs button', (x) => x.map((y) => y.textContent.trim()));
  check(JSON.stringify(tabs.slice(0, 5)) === JSON.stringify(['Charakter', 'Kleidung', 'Vertraulich', 'Regeln', 'Chalet']) && tabs.filter((t) => /Runde \d/.test(t)).length === 4, 'Reiter: …, Regeln, Chalet, Runde 1–4');
  await A.click('[data-tab="haus"]');
  const plan = await A.textContent('#pane');
  check(Boolean(await A.$('.plan-wrap svg')) && /Jägerstube/.test(plan) && /Gästebad/.test(plan), 'Grundriss sofort sichtbar');

  await A.click('[data-tab="bew"]');
  await unlock(A, 'firn');
  check(JSON.stringify(await cardIds(A)) === JSON.stringify(['B1', 'B2', 'B3', 'B4']), 'FIRN → B1–B4');
  check(await A.$eval('.ecard:has(header:has-text("B1")) .plan-wrap svg', (s) => /Schreibtisch/.test(s.textContent)).catch(() => false), 'B1 zeigt die Skizze der Jägerstube');
  await A.click('[data-tab="p3"]'); check(/Der Morgen/.test(await A.textContent('.doc')), 'FIRN öffnet Runde 1 im Rollenblatt');
  check(/🔒/.test(await A.textContent('[data-tab="p4"]')), 'Runde 2 bleibt zu');
  await A.click('[data-tab="bew"]'); await unlock(A, 'GAMSJOCH');
  let ids = await cardIds(A);
  check(['B5', 'B6', 'B7', 'B8'].every((x) => ids.includes(x)) && !ids.includes('B9'), 'GAMSJOCH → B5–B8');
  await unlock(A, 'WETTERHAHN'); ids = await cardIds(A);
  check(['B9', 'B10', 'B11', 'B12'].every((x) => ids.includes(x)) && !ids.includes('B13'), 'WETTERHAHN → B9–B12');
  await unlock(A, 'WECHTE'); ids = await cardIds(A);
  check(['B13', 'B14'].every((x) => ids.includes(x)) && !ids.includes('B15'), 'WECHTE → B13, B14, Finale zu');
  check(!OPEN.test(await A.textContent('.cardlist')), 'Karten ohne offene Klammern');
  check(!/Thalmann/.test(await A.textContent('.ecard:has(header:has-text("B13"))')), 'B13 nennt keinen Namen, nur die Paraphe');
  for (const [rid, P] of Object.entries(by)) {
    if (P !== A) { await P.click('[data-tab="bew"]'); await unlock(P, 'WECHTE'); }
    let txt = '';
    for (const k of [3, 4, 5, 6]) { await P.click(`[data-tab="p${k}"]`); txt += await P.textContent('.doc'); }
    check(!OPEN.test(txt), `${rid}: Runde 1–4 offen, ohne Klammern`);
  }
  await by.R01.click('[data-tab="p2"]');
  check(/Du hast Anselm Greiner getötet/.test(await by.R01.textContent('.doc')), 'R01: Tat im vertraulichen Teil');

  // Spielleitung
  await H.goto(URL + '#leitung'); await H.waitForSelector('.steps');
  const steps = await H.$$eval('.steps button', (x) => x.map((y) => y.textContent));
  check(steps.length === 8, 'Geführter Ablauf: 8 Schritte');
  await H.click('[data-step="7"]'); H.once('dialog', (dl) => dl.accept()); await H.click('[data-round="5"]');
  check(/TALSTATION/.test(await H.textContent('.round .word')) && /B15/.test(await H.textContent('.round')), 'Finale: TALSTATION öffnet B15');
  await H.click('[data-tab="loesung"]'); H.once('dialog', (dl) => dl.accept()); await H.click('#sol');
  check(/Thalmann/.test(await H.textContent('.hostdoc')) && !OPEN.test(await H.textContent('.hostdoc')), 'Lösung nennt Thalmann, ohne Klammern');
  await H.evaluate(() => { window.print = () => {}; });
  await H.click('[data-tab="druck"]'); await H.click('[data-p="cards"]');
  check((await H.$$eval('#print .ecard:not(.npc-card)', (c) => c.length)) === 15 && (await H.$$('#print .npc-card')).length === 0, 'Druck: 15 Beweiskarten, keine Aussagekarten');

  const t = await H.evaluate(() => [4, 5, 6].map((n) => [1, 2, 3, 4, 5].map((r) => KD.cardsFor(r, n, false).length)));
  check(t.every((x) => JSON.stringify(x) === JSON.stringify(t[0])), 'Kartenzahl je Runde bei 4, 5 und 6 Personen gleich');

  // 5 und 6 Personen: R05 und R06 beide Varianten
  for (const [ri, rid] of [[4, 'R05'], [5, 'R06']]) {
    for (const v of [0, 63]) {
      const code = await H.evaluate(([ri, v]) => KD.encode({ host: false, role: ri, n: 6, variants: v }), [ri, v]);
      const P = await page(); await P.goto(URL + '#c=' + code.replace(/-/g, '')); await P.waitForSelector('.doc');
      const pre = await beforeR1(P);
      await P.click('[data-tab="bew"]'); await unlock(P, 'WECHTE');
      let txt = pre; for (const k of [3, 4, 5, 6]) { await P.click(`[data-tab="p${k}"]`); txt += await P.textContent('.doc'); }
      check(!OPEN.test(txt), `${rid} (${v ? 'männlich' : 'weiblich'}, 6 Personen): alle Teile ohne Klammern`);
      await P.context().close();
    }
  }

  // Codes über Fallgrenzen
  const S = await page(); await S.goto(BASE + '/krimidinner/mirage/index.html#code'); await S.fill('#codeIn', host.people[0].code); await S.click('#open');
  check(/gehört zu „Schneebruch – Die Nacht im Chalet“/.test(await S.textContent('#fb')), 'Schneebruch-Code auf der Mirage-Seite: Hinweis auf „Schneebruch“');

  console.log(errs.join('\n') || '  ✓ keine Fehler'); if (errs.length) ok = false;
  await b.close(); console.log(ok ? '\nSchneebruch in Ordnung.' : '\nFEHLER'); process.exit(ok ? 0 : 1);
})();
