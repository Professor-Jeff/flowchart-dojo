/* Tests for flow-pack.js. Run with:  node flow-pack.test.js  (node 18 or later) */
'use strict';
var assert = require('assert');
var FLOW = require('./flow-core.js');
var PACK = require('./flow-pack.js');
var SAMPLES = require('./flow-samples.js');

var tests = [];
function test(name, fn) { tests.push([name, fn]); }
async function rejects(promise, what) {
  try { await promise; } catch (e) { assert.ok(e instanceof PACK.PackError, what + ': wrong kind of error: ' + e); return e.message; }
  assert.fail(what + ': should have been refused');
}
function sortEdges(c) { return c.edges.slice().sort(function (a, b) { return a.from - b.from || a.port - b.port; }); }

test('every sample chart is correct, and survives the round trip', async function () {
  for (var name of Object.keys(SAMPLES.typical)) {
    var s = SAMPLES.typical[name]();
    assert.deepStrictEqual(FLOW.check(s.chart), [], name + ' has problems');
    var packed = await PACK.packChart(s.chart), back = await PACK.unpackChart(packed);
    assert.ok(/^[01][A-Za-z0-9_-]*$/.test(packed), name + ': packed form is not URL-safe');
    assert.deepStrictEqual(back.nodes, s.chart.nodes, name + ': shapes changed');
    assert.deepStrictEqual(sortEdges(back), sortEdges(s.chart), name + ': arrows changed');
    var prompt = await PACK.unpackPrompt(await PACK.packPrompt(s.prompt));
    assert.deepStrictEqual(prompt, s.prompt, name + ': prompt changed');
    prompt.tests.forEach(function (t, i) {
      var r = FLOW.runTest(back, t);
      assert.ok(r.pass, name + ' test ' + (i + 1) + ' failed after unpacking: ' + r.why + ' ' + JSON.stringify(r.got));
    });
  }
});
test('the charts at the limits round trip', async function () {
  for (var make of [SAMPLES.sixtyOrdinary, SAMPLES.sixtyFull]) {
    var c = make();
    assert.strictEqual(c.nodes.length, 60);
    var back = await PACK.unpackChart(await PACK.packChart(c));
    assert.deepStrictEqual(back.nodes, c.nodes);
    assert.deepStrictEqual(sortEdges(back), sortEdges(c));
  }
  var p = SAMPLES.fullPrompt();
  assert.deepStrictEqual(await PACK.unpackPrompt(await PACK.packPrompt(p)), p);
});
test('an empty chart, and a chart with loose shapes', async function () {
  assert.deepStrictEqual(await PACK.unpackChart(await PACK.packChart({ nodes: [], edges: [] })), { nodes: [], edges: [] });
  var c = { nodes: [{ kind: 'start', text: '', x: 0, y: 0 }, { kind: 'decision', text: 'x > 1', x: 4095, y: 4095 }, { kind: 'end', text: '', x: 3, y: 9 }],
    edges: [{ from: 1, port: 1, to: 2 }] };
  assert.deepStrictEqual(await PACK.unpackChart(await PACK.packChart(c)), c);
});
test('text is kept exactly: line breaks, quotes, arrows, accents, emoji', async function () {
  var texts = ['a ← 1\nb ← a + 1', '"Sum:", a + b', "'it''s'", 'n ≠ 0 and n ≤ 9', '"café 🚀"', '"a&b=c#d%20+e/f?g"'];
  var c = { nodes: texts.map(function (t, i) { return { kind: 'process', text: t, x: i, y: i * 2 }; }), edges: [] };
  var back = await PACK.unpackChart(await PACK.packChart(c));
  assert.deepStrictEqual(back.nodes.map(function (n) { return n.text; }), texts);
});
test('tidying on the way in', async function () {
  var c = { nodes: [{ kind: 'process', text: '  x = 1\r\ny = 2\x1e\x1f\t ', x: 3.4, y: -7 }, { kind: 'end', text: undefined, x: 99999, y: 2 }],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 0, port: 1, to: 1 }, { from: 1, port: 0, to: 0 }, { from: 0, port: 0, to: 9 }, { from: 7, port: 0, to: 0 }] };
  var back = await PACK.unpackChart(await PACK.packChart(c));
  assert.deepStrictEqual(back.nodes, [{ kind: 'process', text: 'x = 1\ny = 2', x: 3, y: 0 }, { kind: 'end', text: '', x: 4095, y: 2 }]);
  assert.deepStrictEqual(back.edges, [{ from: 0, port: 0, to: 1 }]);      // arrows that cannot exist are dropped
});
test('limits are enforced when packing', async function () {
  var many = { nodes: [], edges: [] }; for (var i = 0; i < 61; i++) many.nodes.push({ kind: 'process', text: 'x = 1', x: 0, y: i });
  assert.ok(/at most 60/.test(await rejects(PACK.packChart(many), '61 shapes')));
  var long = { nodes: [{ kind: 'output', text: '"' + 'a'.repeat(119) + '"', x: 0, y: 0 }], edges: [] };
  assert.ok(/longer than 120/.test(await rejects(PACK.packChart(long), 'long text')));
  assert.ok(/Unknown kind/.test(await rejects(PACK.packChart({ nodes: [{ kind: 'loop', text: '', x: 0, y: 0 }] }), 'bad kind')));
  assert.ok(/longer than 800/.test(await rejects(PACK.packPrompt({ title: 't', text: 'a'.repeat(801), tests: [] }), 'long prompt')));
  var nine = []; for (i = 0; i < 9; i++) nine.push({ in: [], out: ['1'] });
  assert.ok(/at most 8/.test(await rejects(PACK.packPrompt({ title: 't', text: 'p', tests: nine }), '9 tests')));
});
test('test cases keep empty lists and empty values apart', async function () {
  var p = { title: 'T', text: 'P', tests: [{ in: [], out: [] }, { in: [''], out: ['', 'x'] }, { in: ['a b', '3'], out: ['3 4'] }] };
  assert.deepStrictEqual(await PACK.unpackPrompt(await PACK.packPrompt(p)), p);
  assert.deepStrictEqual(await PACK.unpackPrompt(await PACK.packPrompt({ title: 'T', text: 'P' })), { title: 'T', text: 'P', tests: [] });
  var q = await PACK.unpackPrompt(await PACK.packPrompt({ title: 'T', text: 'P', tests: [{ in: [5, -2.5], out: [2.5] }] }));
  assert.deepStrictEqual(q.tests, [{ in: ['5', '-2.5'], out: ['2.5'] }]);   // numbers come back as text; the runner reads them as numbers
});
test('short text is stored as it is, long text is deflated', async function () {
  assert.strictEqual((await PACK.packText('hi'))[0], '0');
  assert.strictEqual((await PACK.packText('total ← total + 1 '.repeat(40)))[0], '1');
});
test('damaged links are refused, never half-read', async function () {
  var good = await PACK.packChart(SAMPLES.typical['Grade report']().chart);
  assert.strictEqual(good[0], '1');
  var damaged = ['', '2abc', 'x', '1', '1AAAA', good.slice(0, 40), '1' + good.slice(1).split('').reverse().join(''), '0!!!!', '1 ' + good.slice(2),
    '0' + Buffer.from('X0000').toString('base64url'),            // unknown kind
    '0' + Buffer.from('PAAAA').toString('base64url'),            // arrow character missing
    '0' + Buffer.from('PAAAAZx').toString('base64url'),          // arrow to a shape that is not there
    '0' + Buffer.from('P??AA_').toString('base64url'),           // bad position
    '0' + Buffer.from([0x50, 0x41, 0x41, 0x41, 0x41, 0x5f, 0xff]).toString('base64url')];   // not valid text
  for (var d of damaged) await rejects(PACK.unpackChart(d), JSON.stringify(d));
  for (d of ['', '0', '0' + Buffer.from('only a title').toString('base64url'), '0' + Buffer.from('T\x1eP\x1eno halves').toString('base64url'),
    '0' + Buffer.from('T\x1eP\x1ea\x1d').toString('base64url')]) await rejects(PACK.unpackPrompt(d), JSON.stringify(d));
});
test('a link that would unpack to something huge is refused', async function () {
  var zlib = require('zlib');
  var bomb = '1' + zlib.deflateRawSync(Buffer.alloc(5e6, 0x41)).toString('base64url');
  assert.ok(bomb.length < 10000);
  await rejects(PACK.unpackChart(bomb), 'bomb');
});
test('our deflate is ordinary deflate (so any browser can read any link)', async function () {
  var zlib = require('zlib'), text = PACK.chartToText(SAMPLES.typical['Grade report']().chart);
  var ours = await PACK.packText(text);
  assert.strictEqual(zlib.inflateRawSync(Buffer.from(ours.slice(1), 'base64url')).toString('utf8'), text);
  var theirs = '1' + zlib.deflateRawSync(Buffer.from(text, 'utf8')).toString('base64url');
  assert.strictEqual(await PACK.unpackText(theirs), text);
});

(async function () {
  var passed = 0, failed = 0;
  for (var t of tests) {
    try { await t[1](); passed++; }
    catch (e) { failed++; console.log('FAIL  ' + t[0] + '\n      ' + String(e.message).split('\n').join('\n      ')); }
  }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
