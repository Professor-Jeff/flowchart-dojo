/* Tests for flow-bank.js. Run with:  node flow-bank.test.js  */
'use strict';
var assert = require('assert');
var FLOW = require('./flow-core.js');
var PACK = require('./flow-pack.js');
var BANK = require('./flow-bank.js');
var SAMPLES = require('./flow-samples.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}
function line(texts) {   // a straight chart: Start, the given shapes in order, End
  var nodes = [{ kind: 'start', text: '' }], edges = [];
  texts.forEach(function (t) { nodes.push({ kind: t[0], text: t[1] }); });
  nodes.push({ kind: 'end', text: '' });
  for (var i = 0; i + 1 < nodes.length; i++) edges.push({ from: i, port: 0, to: i + 1 });
  return { nodes: nodes, edges: edges };
}
/* a correct chart for every prompt in the bank */
var CORRECT = {
  rect: line([['input', 'w, h'], ['output', 'w * h'], ['output', '2 * (w + h)']]),
  avg3: line([['input', 'a, b, c'], ['output', '(a + b + c) / 3']]),
  evenodd: SAMPLES.typical['Even or odd']().chart,
  max3: SAMPLES.typical['Largest of three']().chart,
  grade: SAMPLES.typical['Letter grade']().chart,
  sum: SAMPLES.typical['Sum of 1 to N']().chart,
  count: SAMPLES.typical['Countdown']().chart,
  mean: SAMPLES.typical['Average until -1']().chart
};
/* and a plausible wrong one, which some test must catch for every seed */
var WRONG = {
  rect: line([['input', 'w, h'], ['output', 'w * h'], ['output', 'w + h']]),
  avg3: line([['input', 'a, b, c'], ['output', 'a + b + c / 3']]),
  evenodd: (function () { var c = SAMPLES.typical['Even or odd']().chart; c.nodes[2].text = 'n mod 2 = 1'; return c; })(),
  max3: (function () { var c = SAMPLES.typical['Largest of three']().chart; c.nodes[2].text = 'a >= b'; return c; })(),          // forgets to compare a with c
  grade: (function () { var c = SAMPLES.typical['Letter grade']().chart; c.nodes[2].text = 'score < 0'; return c; })(),                  // forgets the upper limit
  sum: (function () { var c = SAMPLES.typical['Sum of 1 to N']().chart; c.nodes[3].text = 'i < n'; return c; })(),               // off by one
  count: (function () { var c = SAMPLES.typical['Countdown']().chart; c.nodes[2].text = 'n >= 0'; return c; })(),                // counts down to 0
  mean: (function () { var c = SAMPLES.typical['Average until -1']().chart; c.nodes[5].text = 'count < 0'; return c; })()                    // the check for "none" never fires
};
var SEEDS = []; for (var i = 0; i < 300; i++) SEEDS.push(i.toString(36) + 'x' + (i * 7919 % 1000).toString(36));

test('every prompt has a correct chart here, and the list matches', function () {
  assert.deepStrictEqual(BANK.list.map(function (p) { return p.id; }).sort(), Object.keys(CORRECT).sort());
  BANK.list.forEach(function (p) { assert.ok(BANK.has(p.id) && p.title); assert.deepStrictEqual(FLOW.check(CORRECT[p.id]), [], p.id); });
});
test('the same seed always gives the same tests; different seeds give different ones', function () {
  BANK.list.forEach(function (p) {
    assert.deepStrictEqual(BANK.get(p.id, 'k7m2pq'), BANK.get(p.id, 'k7m2pq'));
    var seen = {}; SEEDS.forEach(function (s) { seen[JSON.stringify(BANK.get(p.id, s).tests)] = 1; });
    assert.ok(Object.keys(seen).length >= 15, p.id + ' only has ' + Object.keys(seen).length + ' different test sets');
  });
});
test('a correct chart passes every test, for 300 seeds of every prompt', function () {
  BANK.list.forEach(function (p) {
    SEEDS.forEach(function (s) {
      BANK.get(p.id, s).tests.forEach(function (t, i) {
        var r = FLOW.runTest(CORRECT[p.id], t);
        assert.ok(r.pass, p.id + ' seed ' + s + ' test ' + (i + 1) + ': in ' + JSON.stringify(t.in) + ' expected ' + JSON.stringify(t.out) + ' got ' + JSON.stringify(r.got) + ' ' + r.why);
      });
    });
  });
});
test('a plausible wrong chart is caught, for 300 seeds of every prompt', function () {
  BANK.list.forEach(function (p) {
    assert.deepStrictEqual(FLOW.check(WRONG[p.id]), [], p.id + ' wrong chart should still be runnable');
    SEEDS.forEach(function (s) {
      var caught = BANK.get(p.id, s).tests.some(function (t) { return !FLOW.runTest(WRONG[p.id], t).pass; });
      assert.ok(caught, p.id + ' seed ' + s + ' lets the wrong chart through');
    });
  });
});
test('generated prompts stay inside the link limits', function () {
  BANK.list.forEach(function (p) {
    SEEDS.forEach(function (s) {
      var g = BANK.get(p.id, s);
      assert.ok(g.tests.length >= 3 && g.tests.length <= PACK.LIMITS.tests, p.id);
      g.tests.forEach(function (t) {
        assert.ok(t.in.length <= PACK.LIMITS.testItems && t.out.length <= PACK.LIMITS.testItems && t.out.length >= 1);
        t.in.concat(t.out).forEach(function (v) { assert.strictEqual(typeof v, 'string'); assert.ok(v.length <= PACK.LIMITS.testItem); });
      });
      assert.strictEqual(PACK.textToPrompt(PACK.promptToText(g)).tests.length, g.tests.length);
    });
  });
});
test('unknown prompts and bad seeds give nothing', function () {
  assert.strictEqual(BANK.get('nope', 'abc123'), null);
  assert.strictEqual(BANK.get('sum', ''), null);
  assert.strictEqual(BANK.get('sum', 'ABC 123!'), null);
  assert.strictEqual(BANK.get('constructor', 'abc123'), null);
  for (var i = 0; i < 50; i++) assert.ok(BANK.isSeed(BANK.practiceSeed()));
});
/* These pin the generators. If one fails, a prompt's tests have changed for
   existing links: see the note at the top of flow-bank.js.                  */
test('pinned: seed k7m2pq gives exactly these tests', function () {
  var got = {}; BANK.list.forEach(function (p) { got[p.id] = BANK.get(p.id, 'k7m2pq').tests.map(function (t) { return t.in.join(' ') + ' > ' + t.out.join('|'); }); });
  if (process.argv[2] === 'pin') { console.log(JSON.stringify(got, null, 1)); return; }
  assert.deepStrictEqual(got, require('./flow-bank.pinned.json'));
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
