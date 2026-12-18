const assert = require('assert');
const R = require('../rules.js');
const { H, MIN } = R;
const t0 = new Date('2026-12-14T06:00:00').getTime(); // lundi
const seq = (start, parts) => { let t = start; return parts.map(([type, d]) => { const a = { type, start: t, end: t + d }; t += d; return a; }); };
let ok = 0; const test = (n, f) => { f(); ok++; console.log('ok -', n); };

test('4h de conduite -> 30 min avant pause', () => {
  const log = seq(t0, [['conduite', 4 * H]]);
  const e = R.etat(log, t0 + 4 * H);
  assert.equal(e.restantAvantPause, 30 * MIN);
});
test('pause 45 min remet à zéro', () => {
  const log = seq(t0, [['conduite', 4 * H], ['pause', 45 * MIN], ['conduite', 1 * H]]);
  assert.equal(R.etat(log, t0 + 6 * H).conduiteContinue, 1 * H);
});
test('pause fractionnée 15 + 30 remet à zéro', () => {
  const log = seq(t0, [['conduite', 2 * H], ['pause', 15 * MIN], ['conduite', 2 * H], ['pause', 30 * MIN], ['conduite', 1 * H]]);
  const end = log[4].end;
  assert.equal(R.etat(log, end).conduiteContinue, 1 * H);
});
test('30 puis 15 ne remet pas à zéro (ordre obligatoire)', () => {
  const log = seq(t0, [['conduite', 1 * H], ['pause', 30 * MIN], ['conduite', 1 * H], ['pause', 15 * MIN], ['conduite', 1 * H]]);
  // 30 compte comme 1re partie, 15 ne suffit pas comme 2e
  assert.equal(R.etat(log, log[4].end).conduiteContinue, 3 * H);
});
test('autre travail ne compte pas comme pause', () => {
  const log = seq(t0, [['conduite', 3 * H], ['travail', 1 * H], ['conduite', 1 * H]]);
  assert.equal(R.etat(log, log[2].end).conduiteContinue, 4 * H);
});
test('conduite journalière et début de journée après repos 11h', () => {
  const log = seq(t0, [['conduite', 4 * H], ['pause', 45 * MIN], ['conduite', 4 * H], ['repos', 11 * H], ['conduite', 2 * H]]);
  const e = R.etat(log, log[4].end);
  assert.equal(e.debutJournee, log[4].start);
  assert.equal(e.conduiteJour, 2 * H);
  assert.equal(e.limiteJour, 10 * H);
  assert.equal(e.reposAvant, log[4].start + 13 * H);
});
test('2 journées à 10h épuisent les prolongations', () => {
  const day = s => seq(s, [['conduite', 4.5 * H], ['pause', 45 * MIN], ['conduite', 4.5 * H], ['pause', 45 * MIN], ['conduite', 1 * H], ['repos', 11 * H]]);
  const d1 = day(t0); const d2 = day(d1[5].end);
  const d3 = seq(d2[5].end, [['conduite', 1 * H]]);
  const e = R.etat([...d1, ...d2, ...d3], d3[0].end);
  assert.equal(e.prolongationsUtilisees, 2);
  assert.equal(e.limiteJour, 9 * H);
  assert.equal(e.semaine, 21 * H);
});
test('activité en cours et alertes', () => {
  const log = [{ type: 'conduite', start: t0, end: null }];
  const e = R.etat(log, t0 + 4 * H + 20 * MIN);
  assert.deepEqual(R.alertes(e).map(a => a.cle), ['pause-15']);
  const e2 = R.etat(log, t0 + 4.5 * H);
  assert.deepEqual(R.alertes(e2).map(a => a.cle), ['pause-0']);
});
test('pause en cours validée après 45 min', () => {
  const log = [{ type: 'conduite', start: t0, end: t0 + 4 * H }, { type: 'pause', start: t0 + 4 * H, end: null }];
  assert.equal(R.alertes(R.etat(log, t0 + 4 * H + 40 * MIN)).length, 0);
  assert.equal(R.alertes(R.etat(log, t0 + 4 * H + 45 * MIN))[0].titre, 'Pause validée');
});
console.log(ok + ' tests OK');
