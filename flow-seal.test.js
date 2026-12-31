/* Tests for flow-seal.js. Run with:  node flow-seal.test.js

   The FROZEN links below were written once and must keep checking as 'ok' for
   ever. They are the guard against a change that silently breaks the seal on
   links students have already handed in. If one of them fails, do not replace
   it: the change that broke it needs a new seal version (see flow-seal.js),
   and a new frozen link of that version is then ADDED here.                 */
'use strict';
var assert = require('assert');
require('./dojo-core.js');
var DOJO = global.DOJO;
var SEAL = require('./flow-seal.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}
var A = '1C3ZOd7RwkvN0Tnc2cM6Tc3FOdy12cc1TyM1PUTBSsFUwkPN3TncPdFNKLUvNU5Lzd_EEcfJTUpTkXEESAA';

/* seal version 2, frozen 31 December 2026 */
var FROZEN = [
  ['practice', '#v=1&b=evenodd&s=k67ykf&t0=myb3pjov&name=Ada%20Lovelace&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.0yqe0fj1poxhnl'],
  ['assignment', '#v=1&q=QUJD&lock=1&t0=myb3pjov&name=Ada%20Lovelace&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.0qz9f1t1mq0dki'],
  ['no decisions', '#v=1&q=QUJD&nd=1&lock=1&t0=myb3pjov&name=A&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.05a8ya80qh8uu3'],
  ['C++ arithmetic', '#v=1&q=QUJD&cx=1&lock=1&t0=myb3pjov&name=A&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.1nyn76p0e4tvks'],
  ['shared computers', '#v=1&q=QUJD&fr=1&lock=1&t0=myb3pjov&name=A&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.1drd9850kl1eez'],
  ['bulk record', '#v=1&b=evenodd&s=k67ykf&t0=myb3pjov&name=A&p=1&at=myb3pkxy&ed=14&bk=6&sr=f&a=' + A + '&z=2.1hs5tak0cr72g5'],
  ['awkward name', '#v=1&b=evenodd&s=k67ykf&t0=myb3pjov&name=Zo%C3%AB%20O%E2%80%99Neil%20%26%20co%20%3D%20100%25&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.13ch10n0oxys07'],
  ['free drawing', '#v=1&t0=myb3pjov&name=A&p=1&at=myb3pkxy&ed=14&a=' + A + '&z=2.1e6jtp41x2x1no']
];
FROZEN.forEach(function (f) {
  test('frozen link still checks: ' + f[0], function () { assert.strictEqual(SEAL.check(DOJO.readHash(f[1])), 'ok'); });
});

var GOOD = FROZEN[0][1];
function withChange(fn) { var q = DOJO.readHash(GOOD); fn(q); return SEAL.check(q); }

test('a changed name, time, chart or prompt does not match', function () {
  assert.strictEqual(withChange(function (q) { q.name = 'Someone Else'; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.at = 'myb3pkxz'; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.t0 = 'myb3pjow'; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.a = q.a.slice(0, -1); }), 'bad');
  assert.strictEqual(withChange(function (q) { q.s = 'aaaaaa'; }), 'bad');
});
test('a field added or removed by hand does not match', function () {
  assert.strictEqual(withChange(function (q) { q.lock = '1'; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.fr = '1'; }), 'bad');
  assert.strictEqual(withChange(function (q) { delete q.ed; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.bk = '9'; q.sr = 'f'; }), 'bad');
  assert.strictEqual(withChange(function (q) { q.somethingNew = '1'; }), 'bad');
});
test('a value cannot pass itself off as another field', function () {
  var q1 = { v: '1', name: 'A', p: '1', a: 'x' }, q2 = { v: '1', name: 'A&p=1', a: 'x' };
  assert.notStrictEqual(SEAL.seal(q1), SEAL.seal(q2));
});
test('a field the link does not have changes nothing (adding a field later is safe)', function () {
  var q = DOJO.readHash(GOOD), z = SEAL.seal(q);
  q.futureField = undefined; q.another = ''; q.third = null;
  assert.strictEqual(SEAL.seal(q), z);
  assert.strictEqual(z, q.z);
});
test('the order the fields are written in does not matter', function () {
  var q = DOJO.readHash(GOOD), r = {};
  Object.keys(q).reverse().forEach(function (k) { r[k] = q[k]; });
  assert.strictEqual(SEAL.check(r), 'ok');
});
test('a field this page has never heard of is still covered', function () {
  var q = DOJO.readHash(GOOD); delete q.z; q.newer = '7'; q.z = SEAL.seal(q);
  assert.strictEqual(SEAL.check(q), 'ok');
  q.newer = '8';
  assert.strictEqual(SEAL.check(q), 'bad');
});
test('a seal of a version this page does not know is "unknown", never "bad"', function () {
  // a real link from before seal versions existed (30 December 2026)
  var old = '#v=1&b=evenodd&s=k67ykf&t0=myb3pjov&name=Instructor%20solution&p=1&at=myb3pkxy&ed=1&bk=6&sr=x&a=' + A + '&z=1g3l1eg0ezxe3m';
  assert.strictEqual(SEAL.check(DOJO.readHash(old)), 'unknown');
  assert.strictEqual(withChange(function (q) { q.z = '9.' + q.z.slice(2); }), 'unknown');
  assert.strictEqual(withChange(function (q) { q.z = 'zz.abc'; }), 'unknown');
});
test('a submission with no seal says so', function () {
  assert.strictEqual(withChange(function (q) { delete q.z; }), 'none');
  assert.strictEqual(withChange(function (q) { q.z = ''; }), 'none');
});
test('a new seal carries the current version and checks', function () {
  var q = { v: '1', q: 'QUJD', lock: '1', name: 'Grace Hopper', p: '1', t0: 'a', at: 'b', ed: '3', a: A };
  q.z = SEAL.seal(q);
  assert.ok(q.z.indexOf(SEAL.CURRENT + '.') === 0);
  assert.strictEqual(SEAL.check(q), 'ok');
  assert.strictEqual(SEAL.check(DOJO.readHash(DOJO.buildHash(q, ['v', 'q', 'lock', 'name', 'p', 't0', 'at', 'ed', 'a'], SEAL.seal))), 'ok');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
