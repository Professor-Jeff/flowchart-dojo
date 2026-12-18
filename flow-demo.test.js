/* Tests for flow-demo.js. Run with:  node flow-demo.test.js  */
'use strict';
var assert = require('assert');
var FLOW = require('./flow-core.js');
var BANK = require('./flow-bank.js');
var DEMO = require('./flow-demo.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}

test('there is a demo for Even or odd, and only for prompts in the bank', function () {
  assert.ok(DEMO.has('evenodd'));
  assert.ok(!DEMO.has('constructor') && !DEMO.has('nope'));
  assert.strictEqual(DEMO.frames('nope'), null);
  DEMO.list.forEach(function (id) { assert.ok(BANK.has(id), id); });
  assert.ok(BANK.isSeed(DEMO.seed));
});

DEMO.list.forEach(function (id) {
  var F = DEMO.frames(id), last = F[F.length - 1].chart;

  test(id + ': begins as a new chart does and ends with nothing to fix', function () {
    assert.deepStrictEqual(F[0].chart, { nodes: [{ kind: 'start', text: '', x: 14, y: 2 }, { kind: 'end', text: '', x: 14, y: 14 }], edges: [] });
    assert.ok(FLOW.check(F[0].chart).length > 0);
    assert.deepStrictEqual(FLOW.check(last), []);
  });

  test(id + ': the finished chart passes the prompt’s tests, for the demo seed and 200 others', function () {
    for (var i = -1; i < 200; i++) {
      var seed = i < 0 ? DEMO.seed : 's' + i, p = BANK.get(id, seed);
      p.tests.forEach(function (t, k) { assert.ok(FLOW.runTest(last, t).pass, 'seed ' + seed + ' test ' + (k + 1)); });
    }
  });

  test(id + ': each picture changes one thing, and shapes keep their numbers', function () {
    for (var i = 1; i < F.length; i++) {
      var a = F[i - 1].chart, b = F[i].chart;
      var added = b.nodes.length - a.nodes.length, wired = b.edges.length - a.edges.length, edited = 0;
      a.nodes.forEach(function (n, k) { assert.strictEqual(b.nodes[k].kind, n.kind); if (JSON.stringify(n) !== JSON.stringify(b.nodes[k])) edited++; });
      assert.deepStrictEqual(b.edges.slice(0, a.edges.length), a.edges);
      assert.ok(added >= 0 && wired >= 0 && added + wired + edited <= 1, 'picture ' + i + ' changes ' + (added + wired + edited) + ' things');
    }
  });

  test(id + ': every picture has a caption, and what it points at exists', function () {
    F.forEach(function (f, i) {
      assert.ok(typeof f.say === 'string' && f.say.length > 8 && f.say.length < 220, 'picture ' + i + ': ' + f.say);
      assert.ok(!/undefined|NaN|\[object/.test(f.say), f.say);
      if (f.focus !== null) assert.ok(f.chart.nodes[f.focus], 'picture ' + i);
      if (f.edge) assert.ok(f.chart.edges.some(function (e) { return e.from === f.edge.from && e.port === f.edge.port; }), 'picture ' + i);
      if (f.press && f.press.indexOf('pal:') === 0) assert.strictEqual(f.chart.nodes[f.focus].kind, f.press.slice(4));
    });
    assert.strictEqual(F[F.length - 1].focus, null); assert.strictEqual(F[F.length - 1].press, null);
  });

  test(id + ': only the last picture is a chart that can run', function () {
    F.forEach(function (f, i) { assert.strictEqual(FLOW.check(f.chart).length === 0, i >= F.length - 2 && FLOW.check(f.chart).length === 0, 'picture ' + i); });
    assert.deepStrictEqual(F[F.length - 1].chart, F[F.length - 2].chart);
  });
});

test('evenodd: uses every kind of shape and shows both ways out of the Decision', function () {
  var F = DEMO.frames('evenodd'), kinds = {};
  F[F.length - 1].chart.nodes.forEach(function (n) { kinds[n.kind] = 1; });
  assert.deepStrictEqual(Object.keys(kinds).sort(), ['decision', 'end', 'input', 'output', 'process', 'start']);
  var odd = FLOW.runTest(F[F.length - 1].chart, { in: ['7'], out: ['odd'] }), even = FLOW.runTest(F[F.length - 1].chart, { in: ['4'], out: ['even'] });
  assert.ok(odd.pass && even.pass);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
