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
/* ================= charts with function boxes ================= */
function plain(c) { return { nodes: c.nodes, edges: sortEdges(c) }; }
function sameProgram(back, chart, what) {
  assert.deepStrictEqual(plain(back), plain(chart), what + ': main chart changed');
  assert.strictEqual(back.boxes.length, chart.boxes.length, what + ': number of boxes changed');
  chart.boxes.forEach(function (b, i) {
    assert.strictEqual(back.boxes[i].name, b.name); assert.strictEqual(back.boxes[i].desc, b.desc);
    assert.deepStrictEqual(plain(back.boxes[i]), plain(b), what + ': box ' + b.name + ' changed');
  });
}
test('boxes: every sample with boxes is correct, survives the round trip and still passes its tests', async function () {
  for (var name of Object.keys(SAMPLES.boxed)) {
    var s = SAMPLES.boxed[name]();
    assert.deepStrictEqual(FLOW.check(s.chart), [], name + ' has problems');
    var packed = await PACK.packChart(s.chart), back = await PACK.unpackChart(packed);
    assert.ok(/^[23][A-Za-z0-9_-]*$/.test(packed), name + ': wrong flag or not URL-safe: ' + packed.slice(0, 12));
    sameProgram(back, s.chart, name);
    s.prompt.tests.forEach(function (t, i) { assert.ok(FLOW.runTest(back, t).pass, name + ' test ' + (i + 1) + ' failed after unpacking'); });
  }
});

test('boxes: a chart without boxes is packed exactly as it was before boxes existed', async function () {
  for (var name of Object.keys(SAMPLES.typical)) {
    var chart = SAMPLES.typical[name]().chart, before = await PACK.packText(PACK.chartToText(chart));
    assert.strictEqual(await PACK.packChart(chart), before, name);
    assert.strictEqual(await PACK.packChart({ nodes: chart.nodes, edges: chart.edges, boxes: [] }), before, name + ' with an empty list of boxes');
    var back = await PACK.unpackChart(before);
    assert.ok(!('boxes' in back), name + ': an old link must not grow a boxes list');
  }
});

test('boxes: names and descriptions are kept as typed, work in progress included', async function () {
  var chart = { nodes: [{ kind: 'start', text: '', x: 5, y: 2 }], edges: [], boxes: [
    { name: '', desc: '', nodes: [], edges: [] },
    { name: '2 fast!', desc: 'Not a usable name yet — "quotes", ← arrows, café 😀', nodes: [{ kind: 'start', text: 'a, b', x: 9, y: 3 }, { kind: 'end', text: 'a + b', x: 9, y: 9 }], edges: [{ from: 0, port: 0, to: 1 }] },
    { name: '  padded\nname  ', desc: 'two\nlines', nodes: [{ kind: 'end', text: '', x: 1, y: 1 }], edges: [] }] };
  var back = await PACK.unpackChart(await PACK.packChart(chart));
  assert.strictEqual(back.boxes.length, 3);
  assert.deepStrictEqual(back.boxes[0], { name: '', desc: '', nodes: [], edges: [] });
  assert.strictEqual(back.boxes[1].name, '2 fast!'); assert.strictEqual(back.boxes[1].desc, chart.boxes[1].desc);
  assert.deepStrictEqual(back.boxes[1].nodes, chart.boxes[1].nodes); assert.deepStrictEqual(back.boxes[1].edges, chart.boxes[1].edges);
  assert.strictEqual(back.boxes[2].name, 'padded name'); assert.strictEqual(back.boxes[2].desc, 'two lines');
  // a box on its own, with an empty main chart: the layout a shared box will use
  var lone = await PACK.unpackChart(await PACK.packChart({ nodes: [], edges: [], boxes: [chart.boxes[1]] }));
  assert.deepStrictEqual(lone.nodes, []); assert.strictEqual(lone.boxes[0].name, '2 fast!');
});

test('boxes: limits are enforced when packing', async function () {
  function boxes(n, shapes) { var out = []; for (var i = 0; i < n; i++) { var nodes = []; for (var k = 0; k < shapes; k++) nodes.push({ kind: 'process', text: 'x ← 1', x: 5, y: 5 }); out.push({ name: 'b' + i, desc: '', nodes: nodes, edges: [] }); } return out; }
  assert.ok(/at most 12 functions/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: boxes(13, 1) }), '13 boxes')));
  assert.ok(/at most 60 shapes/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: boxes(1, 61) }), 'a box of 61')));
  assert.ok(/at most 150 shapes altogether/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: boxes(3, 51) }), '153 shapes')));
  await PACK.packChart({ nodes: [], edges: [], boxes: boxes(3, 50) });
  assert.ok(/name of a function is longer than 30/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: [{ name: 'n'.repeat(31), desc: '', nodes: [], edges: [] }] }), 'long name')));
  assert.ok(/description of a function is longer than 120/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: [{ name: 'n', desc: 'd'.repeat(121), nodes: [], edges: [] }] }), 'long description')));
  // the fullest chart the limits allow still packs and comes back whole
  var full = SAMPLES.twelveBoxes();
  assert.deepStrictEqual(FLOW.check(full), []);
  sameProgram(await PACK.unpackChart(await PACK.packChart(full)), full, 'twelve boxes');
  // 150 shapes of the longest text would not fit what the reader accepts, so the packer refuses to make it
  var huge = boxes(3, 50); huge.forEach(function (b) { b.nodes.forEach(function (n) { n.text = 'x'.repeat(120) + '←'.repeat(0); }); });
  huge.forEach(function (b) { b.nodes.forEach(function (n) { n.text = '←'.repeat(120); }); });
  assert.ok(/too big to fit in a link/.test(await rejects(PACK.packChart({ nodes: [], edges: [], boxes: huge }), 'too much text')));
});

test('boxes: damaged links are refused, never half-read', async function () {
  var good = await PACK.packChart(SAMPLES.boxed['Score report (4 boxes)']().chart);
  await rejects(PACK.unpackChart(good.slice(0, -7)), 'cut short');
  await rejects(PACK.unpackChart(good[0] + 'AAAA' + good.slice(5)), 'altered');
  await rejects(PACK.unpackChart('2' + '!!'), 'not base64');
  await rejects(PACK.unpackPrompt(good), 'a chart with boxes read as a prompt');
  var text = PACK.programToText(SAMPLES.boxed['Largest of three (max2 box)']().chart);
  async function bad(t, what) { await rejects(PACK.unpackChart(await PACK.packText(t, '23')), what); }
  await bad(text + '\x1c' + 'no header here', 'a box with no header');
  await bad(text + '\x1c' + 'a\x1fb\x1fc\x1dS', 'a box header with three fields');
  await bad(text + '\x1c' + 'n'.repeat(31) + '\x1f\x1d', 'a box name too long');
  await bad(text + '\x1c' + 'n\x1f\x1dX', 'a box holding a shape of no known kind');
  await bad(text + ('\x1c' + 'n\x1f\x1d').repeat(12), '13 boxes');
  // the same text under the old flags is not a chart with boxes: it is refused, not read as one chart
  await rejects(PACK.unpackChart(await PACK.packText(text)), 'boxes layout under the old flag');
  // and the old layout under the new flags reads as a chart with no boxes
  var old = await PACK.unpackChart(await PACK.packText(PACK.chartToText(SAMPLES.typical['Countdown']().chart), '23'));
  assert.deepStrictEqual(old.boxes, []);
});

test('a prompt carries tests of one function alongside tests of the whole chart', async function () {
  var p = { title: 'Largest', text: 'Write largest.', tests: [
    { in: ['3', '4'], out: ['7'] },
    { fn: 'largest', given: ['[3, 9, 2]', '5'], result: '9' },
    { fn: 'greet', given: [], result: '"hi there"' },
    { fn: 'fillWith', given: ['[1, 2]', '0'], result: '', after: '[0, 0]' },
    { fn: 'both', given: ['[1]'], result: '2', after: '[1, 7]' },
    { in: [], out: [] }] };
  assert.deepStrictEqual(await PACK.unpackPrompt(await PACK.packPrompt(p)), p);
  assert.ok(/name is longer than 30/.test(await rejects(PACK.packPrompt({ title: 't', text: 'p', tests: [{ fn: 'x'.repeat(31), given: [], result: '1' }] }), 'long name')));
  assert.ok(/at most 20 given values/.test(await rejects(PACK.packPrompt({ title: 't', text: 'p', tests: [{ fn: 'f', given: new Array(21).fill('1'), result: '1' }] }), 'many givens')));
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
