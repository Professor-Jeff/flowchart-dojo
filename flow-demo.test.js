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
  assert.deepStrictEqual(DEMO.list, ['evenodd', 'grade', 'sum']);
  DEMO.list.forEach(function (id) { assert.ok(DEMO.label(id).length > 5, id); });
  assert.strictEqual(DEMO.label('nope'), '');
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
      if (F[i].run || F[i].tests || F[i].end) assert.strictEqual(added + wired + edited, 0, 'picture ' + i);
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
    assert.ok(F[F.length - 1].end);
    assert.strictEqual(F.filter(function (f) { return f.tests; }).length, 1);
  });

  test(id + ': the runs step from Start to End and can be replayed to any step', function () {
    var runs = F.filter(function (f) { return f.run; }), starts = runs.filter(function (f) { return f.run.k === 0; });
    assert.ok(starts.length >= 1);
    runs.forEach(function (f, i) {
      var r = FLOW.start(f.chart, { inputs: f.run.inputs });
      for (var k = 0; k < f.run.k; k++) r.step();
      assert.ok(r.status === 'running' || r.status === 'done');
      var next = runs[i + 1];
      if (!next || next.run.k === 0) assert.strictEqual(r.status, 'done'); else assert.strictEqual(r.status, 'running');
    });
  });
});

DEMO.list.forEach(function (id) {
  test(id + ': the phases come in order: build, then run, then test', function () {
    var F = DEMO.frames(id), order = F.map(function (f) { return DEMO.phases.indexOf(f.phase); });
    assert.deepStrictEqual(DEMO.phases, ['build', 'run', 'test']);
    assert.strictEqual(order[0], 0); assert.strictEqual(order[order.length - 1], 2);
    for (var i = 1; i < order.length; i++) assert.ok(order[i] >= order[i - 1] && order[i] - order[i - 1] <= 1, 'picture ' + i);
    F.forEach(function (f, i) {
      assert.strictEqual(f.phase === 'run', !!f.run, 'picture ' + i);
      if (f.phase !== 'build') assert.deepStrictEqual(FLOW.check(f.chart), [], 'picture ' + i);   // nothing runs until the chart is whole
    });
    assert.deepStrictEqual(FLOW.check(F[order.indexOf(1) - 1].chart), []);
  });
});

test('evenodd: uses every kind of shape and shows both ways out of the Decision', function () {
  var F = DEMO.frames('evenodd'), kinds = {};
  F[F.length - 1].chart.nodes.forEach(function (n) { kinds[n.kind] = 1; });
  assert.deepStrictEqual(Object.keys(kinds).sort(), ['decision', 'end', 'input', 'output', 'process', 'start']);
  var says = F.map(function (f) { return f.say; }).join('\n');
  assert.ok(/takes the yes arrow/.test(says) && /takes the no arrow/.test(says));
  assert.ok(/The demo gives 7\. Variables now shows n = 7\./.test(says), says);
  assert.ok(/r ← n mod 2 gives r = 1\./.test(says));
  assert.ok(/Output: writes odd\./.test(says) && /Output: writes even\./.test(says));
});

test('grade: a chain of five Decisions, with the range check first, and both runs shown', function () {
  var F = DEMO.frames('grade'), last = F[F.length - 1].chart, says = F.map(function (f) { return f.say; }).join('\n');
  assert.deepStrictEqual(last.nodes.filter(function (n) { return n.kind === 'decision'; }).map(function (n) { return n.text; }),
    ['score < 0 or score > 100', 'score >= 90', 'score >= 80', 'score >= 70', 'score >= 60']);
  assert.strictEqual(last.nodes.filter(function (n) { return n.kind === 'output'; }).length, 6);
  assert.ok(/Output: writes B\./.test(says) && /Output: writes Invalid\./.test(says), says);
  ['95', '90', '89', '60', '59', '0', '100'].forEach(function (v, i) { assert.deepStrictEqual(FLOW.finish(FLOW.start(last, { inputs: [v] })).out, [['A', 'A', 'B', 'D', 'F', 'F', 'A'][i]], v); });
  ['101', '-1'].forEach(function (v) { assert.deepStrictEqual(FLOW.finish(FLOW.start(last, { inputs: [v] })).out, ['Invalid']); });
});

test('sum: the loop goes back to its Decision, and the runs show it going round and being skipped', function () {
  var F = DEMO.frames('sum'), last = F[F.length - 1].chart, d = last.nodes.map(function (n) { return n.kind; }).indexOf('decision');
  var body = last.edges.filter(function (e) { return e.from === d && e.port === 0; })[0].to;
  assert.ok(last.edges.some(function (e) { return e.from === body && e.to === d; }), 'the body leads back to the Decision');
  var runs = F.filter(function (f) { return f.run && f.run.k === 0; });
  assert.strictEqual(runs.length, 2);
  var says = F.map(function (f) { return f.say; }).join('\n');
  assert.strictEqual((says.match(/takes the yes arrow/g) || []).length, 3);        // three passes with 3, none with 0
  assert.ok(/Output: writes 6\./.test(says) && /Output: writes 0\./.test(says), says);
  assert.ok(/gives total = 6, i = 4\./.test(says), says);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
