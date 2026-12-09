import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

// PV_ENDPOINT permet de vérifier un autre backend (ex. l'ancien projet Supabase).
const endpoint = process.env.PV_ENDPOINT || 'https://jyo.mars-hitech.com/pv-api/';
const stamp = randomBytes(4).toString('hex');
const password = randomBytes(18).toString('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function api(action, input = {}, account) {
  const response = await fetch(endpoint, { method: 'POST', signal: AbortSignal.timeout(17000), headers: {
    'content-type': 'application/json', ...(account ? { authorization: 'Bearer ' + account.token } : {})
  }, body: JSON.stringify({ action, input }) });
  const result = await response.json();
  if (response.status >= 500) throw Error(action + ': ' + response.status + ' ' + JSON.stringify({ error: result.error }));
  return result;
}
const signup = suffix => api('signup', { pseudo: 'qa-pv-' + stamp + suffix, password });
const [owner, alice, bob] = await Promise.all([signup('o'), signup('a'), signup('b')]);
assert(owner.token && alice.token && bob.token, JSON.stringify([owner, alice, bob].map(row => row.error || 'OK')));
assert.match((await signup('o')).error, /déjà utilisé/);
assert.equal((await api('me', {}, owner)).id, owner.id);
assert.equal((await api('me')).code, 'AUTH');
const group = await api('create', { kind: 'group', title: 'Groupe test', capacity: 1 }, owner);
assert(group.id, group.error);
assert((await api('preview', group)).title === 'Groupe test');
assert((await api('group', group, bob)).error);
const joins = await Promise.all([alice, bob].map(account => api('join', { ...group, accepted: true }, account)));
assert.equal(joins.filter(r => r.ok).length, 1);
assert.equal(joins.filter(r => r.code === 'FULL').length, 1);
const child = joins[0].ok ? alice : bob;
const other = joins[0].ok ? bob : alice;
assert((await api('join', { ...group, accepted: true }, child)).ok);
assert((await api('activity', { events: [{ id: 'event-1', kind: 'practice', reference: 'test' }, { id: 'event-2', kind: 'session' }] }, child)).ok);
const { members } = await api('group', group, owner);
assert.equal(members.length, 1);
assert.equal(members[0].pseudo, child.pseudo);
assert.equal(members[0].practiced, 1);
assert.equal(members[0].sessions, 1);
assert((await api('goal', { ...group, target: child.id, text: 'Jean 3:16' }, owner)).ok);
assert.equal((await api('group', group, child)).goal, 'Jean 3:16');
assert((await api('group', group, other)).error);
assert((await api('leave', group, child)).ok);
assert.equal((await api('group', group, owner)).members.length, 0);
console.log('Pseudo unique, réservation concurrente, objectifs et confidentialité vérifiés.');

for (const [offer, field, hours] of [['classique','classiqueUntil',24], ['premium','premiumUntil',720]]) {
  const gift = await api('create', { kind: 'gift', title: 'Pass test', offer }, owner);
  assert(gift.id, gift.error);
  assert((await api('join', { ...gift, accepted: true }, child)).ok);
  const fixed = (await api('me', {}, child))[field];
  assert(Math.abs(Date.parse(fixed) - Date.now() - hours * 3600000) < 10000);
  assert((await api('join', { ...gift, accepted: true }, child)).ok);
  assert.equal((await api('me', {}, child))[field], fixed);
  assert.equal((await api('join', { ...gift, accepted: true }, other)).code, 'FULL');
  assert((await api('thanks', { ...gift, message: 'Merci !' }, child)).ok);
}
const chapter = '43.3';
assert((await api('reader_save', { chapter, notes: [{ id: 'one', text: 'Test' }] }, child)).ok);
assert.equal((await api('reader_get', { chapter }, child)).notes[0].id, 'one');
assert((await api('reader_get', { chapter }, other)).error);
const quote = await api('create', { kind: 'quote', title: 'Jean 3:16', text: 'Car Dieu a tant aimé le monde', book: 43, chapter: 3 }, owner);
assert((await api('preview', quote)).data.text.includes('Dieu'));
const reset = await api('recover', { pseudo: other.pseudo, recovery: other.recovery, password: password + 'test' });
assert(reset.token && reset.recovery && reset.recovery !== other.recovery);
assert.equal((await api('me', {}, other)).code, 'AUTH');
console.log('Pass 24 h et 30 jours, activation unique, carte de citation, données privées et récupération vérifiés.');

const start = new Date(Date.now() + 13500).toISOString();
const challenge = await api('create', { kind: 'challenge', title: 'Défi test', capacity: 1, start }, owner);
assert(challenge.id, challenge.error);
assert((await api('join', { ...challenge, accepted: true }, child)).ok);
assert.equal((await api('challenge', challenge, child)).phase, 'waiting');
assert((await api('challenge', challenge, reset)).error);
await sleep(Math.max(0, Date.parse(start) - Date.now() + 700));
const first = await api('challenge', challenge, child);
assert.equal(first.phase, 'live');
assert.equal(first.question, 0);
assert(!('answer' in first));
const answer = await api('answer', { ...challenge, question: 0, choice: 0 }, child);
assert(answer.answered && answer.picked === 0, answer.error);
assert.equal((await api('answer', { ...challenge, question: 0, choice: 1 }, child)).picked, 0);
console.log('Salle d’attente, départ commun, réponse unique et accès au défi vérifiés.');
if (process.argv.includes('--full')) {
  await sleep(Math.max(0, Date.parse(start) + 150700 - Date.now()));
  const final = await api('challenge', challenge, child);
  assert.equal(final.phase, 'done');
  assert.equal(final.review.length, 5);
  assert.equal(final.ranking[0].pseudo, child.pseudo);
  console.log('Classement final et correction des cinq questions vérifiés.');
}
console.log('Test terminé · préfixe des comptes de recette qa-pv-' + stamp);
