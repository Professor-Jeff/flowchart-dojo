/* Tests for flow-core.js. Run with:  node flow-core.test.js  */
'use strict';
var assert = require('assert');
var FLOW = require('./flow-core.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}

/* value of an expression, by way of a one-line Output box */
function val(src, vars) {
  var r = FLOW.parseNode('output', src);
  assert.ok(r.ok, 'did not parse: ' + src + ' -> ' + r.msg);
  var v = Object.create(null); Object.keys(vars || {}).forEach(function (k) { v[k] = vars[k]; });
  return FLOW.evalExpr(r.ast[0], v);
}
function runErr(src, vars) { try { val(src, vars); } catch (e) { return e.message; } return null; }
function bad(kind, src) { var r = FLOW.parseNode(kind, src); assert.ok(!r.ok, 'should not parse: ' + src); return r.msg; }
function good(kind, src) { var r = FLOW.parseNode(kind, src); assert.ok(r.ok, 'should parse: ' + src + ' -> ' + r.msg); return r.ast; }

/* chart builder: N(kind, text) adds a shape and returns its index; E(from, to, port) wires */
function chart() {
  var c = { nodes: [], edges: [] };
  c.N = function (kind, text) { c.nodes.push({ kind: kind, text: text || '' }); return c.nodes.length - 1; };
  c.E = function (from, to, port) { c.edges.push({ from: from, port: port || 0, to: to }); return c; };
  c.line = function () { for (var i = 0; i + 1 < arguments.length; i++) c.E(arguments[i], arguments[i + 1]); return c; };
  return c;
}
function codes(c, opts) { return FLOW.check(c, opts).map(function (p) { return p.code; }).sort(); }

/* sum of 1..n, with a loop */
function sumChart() {
  var c = chart(), s = c.N('start'), i = c.N('input', 'n'), p = c.N('process', 'total ← 0\ni ← 1'),
    d = c.N('decision', 'i <= n'), b = c.N('process', 'total = total + i\ni <- i + 1'), o = c.N('output', 'total'), e = c.N('end');
  c.line(s, i, p, d); c.E(d, b, 0); c.E(b, d); c.E(d, o, 1); c.E(o, e);
  return c;
}

/* ---------------- arithmetic ---------------- */
test('precedence and parentheses', function () {
  assert.strictEqual(val('2 + 3 * 4'), 14);
  assert.strictEqual(val('(2 + 3) * 4'), 20);
  assert.strictEqual(val('10 - 4 - 3'), 3);
  assert.strictEqual(val('-2 * 3'), -6);
  assert.strictEqual(val('2 - -3'), 5);
  assert.strictEqual(val('2 × 3'), 6);
});
test('/ is true division', function () {
  assert.strictEqual(val('7 / 2'), 3.5);
  assert.strictEqual(val('6 / 3'), 2);
});
test('div and mod follow the Python rule', function () {
  assert.strictEqual(val('7 div 2'), 3);
  assert.strictEqual(val('7 mod 2'), 1);
  assert.strictEqual(val('-7 div 3'), -3);
  assert.strictEqual(val('-7 mod 3'), 2);
  assert.strictEqual(val('7 div -3'), -3);
  assert.strictEqual(val('7 mod -3'), -2);
  assert.strictEqual(val('-7 mod -3'), -1);
  assert.strictEqual(val('6 mod 3'), 0);
  assert.strictEqual(val('-6 mod 3'), 0);
  assert.strictEqual(val('7 % 2'), 1);
  assert.strictEqual(val('7 // 2'), 3);
  assert.strictEqual(val('7 DIV 2'), 3);
});
test('divide by zero is a run error', function () {
  assert.ok(/zero/.test(runErr('1 / 0')));
  assert.ok(/zero/.test(runErr('1 div 0')));
  assert.ok(/zero/.test(runErr('1 mod 0')));
});
test('strings join with +, and do not mix with numbers', function () {
  assert.strictEqual(val('"ab" + \'cd\''), 'abcd');
  assert.strictEqual(val('“hi” + " there"'), 'hi there');
  assert.ok(/two numbers or two pieces of text/.test(runErr('"a" + 1')));
  assert.ok(/needs numbers/.test(runErr('"a" * 2')));
});

/* ---------------- comparisons and logic ---------------- */
test('comparisons in every accepted spelling', function () {
  assert.strictEqual(val('3 = 3'), true);
  assert.strictEqual(val('3 == 4'), false);
  assert.strictEqual(val('3 != 4'), true);
  assert.strictEqual(val('3 <> 3'), false);
  assert.strictEqual(val('3 ≠ 4'), true);
  assert.strictEqual(val('3 <= 3'), true);
  assert.strictEqual(val('3 ≥ 4'), false);
  assert.strictEqual(val('"apple" < "banana"'), true);
  assert.strictEqual(val('x < -5', { x: -9 }), true);
  assert.strictEqual(val('x <-5', { x: -9 }), true);     // not an arrow outside a Process box
});
test('and / or / not, and the symbol spellings', function () {
  assert.strictEqual(val('true and false'), false);
  assert.strictEqual(val('True or False'), true);
  assert.strictEqual(val('not true'), false);
  assert.strictEqual(val('1 < 2 && 2 < 3'), true);
  assert.strictEqual(val('1 > 2 || 2 < 3'), true);
  assert.strictEqual(val('!(1 > 2)'), true);
  assert.strictEqual(val('not x = 3', { x: 4 }), true);  // not applies to the whole comparison
  assert.strictEqual(val('n mod 2 = 0 and n > 10', { n: 12 }), true);
});
test('and / or stop early', function () {
  assert.strictEqual(val('x != 0 and 10 / x > 1', { x: 0 }), false);
  assert.strictEqual(val('x = 0 or 10 / x > 1', { x: 0 }), true);
});
test('type mistakes are run errors', function () {
  assert.ok(/Cannot compare/.test(runErr('3 = "3"')));
  assert.ok(/Cannot compare/.test(runErr('3 < "x"')));
  assert.ok(/true\/false/.test(runErr('1 and 2')));
  assert.ok(/true\/false/.test(runErr('not 5')));
  assert.ok(/has no value yet/.test(runErr('y + 1')));
});
test('chained comparison is refused', function () {
  assert.ok(/two things at a time/.test(bad('decision', '1 < x < 5')));
});

/* ---------------- the text of each shape ---------------- */
test('Process: every arrow spelling, several lines', function () {
  assert.strictEqual(good('process', 'x ← 1')[0].name, 'x');
  assert.strictEqual(good('process', 'x <- 1')[0].name, 'x');
  assert.strictEqual(good('process', 'x = 1')[0].name, 'x');
  assert.strictEqual(good('process', 'x = 1;')[0].name, 'x');
  assert.strictEqual(good('process', 'a = 1\n\n b = a + 1 \n').length, 2);
  var ast = good('process', 'x <- -5');
  assert.strictEqual(FLOW.evalExpr(ast[0].expr, {}), -5);
  ast = good('process', 'x <-5');
  assert.strictEqual(FLOW.evalExpr(ast[0].expr, {}), 5);
  ast = good('process', 'ok = n == 3');
  assert.strictEqual(FLOW.evalExpr(ast[0].expr, { n: 3 }), true);
});
test('Process: helpful refusals', function () {
  assert.ok(/sets a value/.test(bad('process', 'x + 1')));
  assert.ok(/sets a value/.test(bad('process', 'x == 1')));
  assert.ok(/no types needed/.test(bad('process', 'int x = 5')));
  assert.ok(/in full/.test(bad('process', 'x += 1')));
  assert.ok(/Use ==/.test(bad('process', 'a = b = 3')));
  assert.ok(/^Line 2: /.test(bad('process', 'a = 1\nb +')));
  assert.ok(/empty/.test(bad('process', '   ')));
  assert.ok(/sets a value/.test(bad('process', 'true = 1')));
});
test('Decision', function () {
  good('decision', 'n mod 2 = 0');
  good('decision', 'if x > 3');
  good('decision', 'if (x > 3)');
  good('decision', 'a > b\nand a > c');
  assert.ok(/Did not expect/.test(bad('decision', 'x ← 5')));
  assert.ok(/missing/.test(bad('decision', 'x >')));
  assert.ok(/closing \)/.test(bad('decision', '(x > 1')));
  assert.ok(/no matching/.test(bad('decision', 'x > 1)')));
});
test('Input', function () {
  assert.deepStrictEqual(good('input', 'n'), ['n']);
  assert.deepStrictEqual(good('input', 'a, b ,c'), ['a', 'b', 'c']);
  assert.deepStrictEqual(good('input', 'input n'), ['n']);
  assert.deepStrictEqual(good('input', 'Read a, b'), ['a', 'b']);
  assert.deepStrictEqual(good('input', 'input'), ['input']);
  assert.ok(/lists the names/.test(bad('input', 'n + 1')));
  assert.ok(/lists the names/.test(bad('input', '5')));
  assert.ok(/lists the names/.test(bad('input', 'a,')));
});
test('Output', function () {
  assert.strictEqual(good('output', 'total').length, 1);
  assert.strictEqual(good('output', '"Sum:", a + b').length, 2);
  assert.strictEqual(good('output', 'print total').length, 1);
  assert.strictEqual(good('output', 'print(total)').length, 1);
  assert.strictEqual(good('output', 'output "hi"').length, 1);
  assert.strictEqual(good('output', 'print - 1').length, 1);
  assert.strictEqual(good('output', 'print').length, 1);          // a variable called print
});
test('things that are not in the notation', function () {
  assert.ok(/Functions/.test(bad('output', 'sqrt(x)')));
  assert.ok(/power/.test(bad('output', '2 ** 3')));
  assert.ok(/closing quote/.test(bad('output', '"abc')));
  assert.ok(/not part of the notation/.test(bad('output', 'a @ b')));
  assert.ok(/start with a digit/.test(bad('output', '2x')));
  assert.ok(/semicolons/.test(bad('output', 'a; b')));
});
test('names are case sensitive; Start and End hold nothing', function () {
  assert.ok(/Total has no value/.test(runErr('Total', { total: 1 })));
  assert.ok(FLOW.parseNode('start', 'anything at all').ok);
  assert.ok(FLOW.parseNode('end', '').ok);
});
test('number formatting', function () {
  assert.strictEqual(FLOW.fmt(3), '3');
  assert.strictEqual(FLOW.fmt(3.5), '3.5');
  assert.strictEqual(FLOW.fmt(0.1 + 0.2), '0.3');
  assert.strictEqual(FLOW.fmt(10 / 3), '3.33333333333');
  assert.strictEqual(FLOW.fmt(true), 'true');
  assert.strictEqual(FLOW.fmt('hi'), 'hi');
});
test('input values: numbers become numbers, the rest is text', function () {
  assert.strictEqual(FLOW.coerceInput('42'), 42);
  assert.strictEqual(FLOW.coerceInput(' -3.5 '), -3.5);
  assert.strictEqual(FLOW.coerceInput(7), 7);
  assert.strictEqual(FLOW.coerceInput('yes'), 'yes');
  assert.strictEqual(FLOW.coerceInput('true'), 'true');
  assert.strictEqual(FLOW.coerceInput('1e5'), '1e5');
});

/* ---------------- checking a chart ---------------- */
test('a sound chart has no problems', function () {
  assert.deepStrictEqual(FLOW.check(sumChart()), []);
});
test('missing Start, missing End, two Starts', function () {
  var c = chart(); c.N('process', 'x = 1');
  assert.ok(codes(c).indexOf('no-start') >= 0 && codes(c).indexOf('no-end') >= 0);
  c = chart(); var a = c.N('start'), b = c.N('start'), e = c.N('end'); c.E(a, e); c.E(b, e);
  assert.deepStrictEqual(codes(c), ['many-starts', 'many-starts']);
});
test('missing arrows', function () {
  var c = chart(), s = c.N('start'), d = c.N('decision', 'true'), e = c.N('end');
  c.E(s, d);
  var p = FLOW.check(c);
  assert.ok(p.some(function (x) { return x.node === d && /yes arrow and a no arrow/.test(x.msg); }));
  c.E(d, e, 0);
  p = FLOW.check(c);
  assert.strictEqual(p.length, 1);
  assert.ok(/a no arrow/.test(p[0].msg));
  c.E(d, e, 1);
  assert.deepStrictEqual(FLOW.check(c), []);
});
test('unreachable, empty and unparseable shapes', function () {
  var c = chart(), s = c.N('start'), e = c.N('end'), lost = c.N('process', ''), bad2 = c.N('output', '1 +');
  c.E(s, e); c.E(lost, e); c.E(bad2, e);
  var p = FLOW.check(c);
  function has(node, code) { return p.some(function (x) { return x.node === node && x.code === code; }); }
  assert.ok(has(lost, 'empty') && has(lost, 'unreachable') && has(bad2, 'parse') && has(bad2, 'unreachable'));
  assert.strictEqual(p.length, 4);
});
test('bad arrows', function () {
  var c = chart(), s = c.N('start'), p = c.N('process', 'x = 1'), e = c.N('end');
  c.line(s, p, e); c.E(e, p); c.E(p, s); c.E(s, e); c.E(p, e, 1);
  assert.deepStrictEqual(codes(c), ['bad-edge', 'bad-edge', 'bad-edge', 'bad-edge']);
});
test('the no-decisions option', function () {
  assert.deepStrictEqual(codes(sumChart(), { noDecision: true }), ['decision-hidden']);
});
test('a chart with problems will not run', function () {
  var c = chart(); c.N('start');
  var run = FLOW.start(c);
  assert.strictEqual(run.status, 'blocked');
  assert.strictEqual(run.step().status, 'blocked');
  assert.strictEqual(FLOW.runTest(c, { in: [], out: [] }).why, 'blocked');
});

/* ---------------- running a chart ---------------- */
test('sum of 1..n, with a loop', function () {
  var run = FLOW.finish(FLOW.start(sumChart(), { inputs: ['5'] }));
  assert.strictEqual(run.status, 'done');
  assert.deepStrictEqual(run.out, ['15']);
  assert.deepStrictEqual(run.names, ['n', 'total', 'i']);
  assert.strictEqual(run.vars.i, 6);
});
test('stepping reports where it is and what changed', function () {
  var c = sumChart(), run = FLOW.start(c, { inputs: [2] });
  assert.strictEqual(run.at, 0);
  run.step(); assert.strictEqual(run.at, 1); assert.deepStrictEqual(run.lastEdge, { from: 0, port: 0 });
  run.step(); assert.deepStrictEqual(run.changed, ['n']);
  run.step(); assert.deepStrictEqual(run.changed, ['total', 'i']);
  run.step(); assert.deepStrictEqual(run.changed, []); assert.deepStrictEqual(run.lastEdge, { from: 3, port: 0 });
  assert.strictEqual(run.at, 4);
  assert.strictEqual(run.steps, 4);
});
test('spaghetti: two loops sharing shapes, and two Ends', function () {
  // counts down from n; odd values jump back through a shared Output; ends in one of two Ends
  var c = chart(), s = c.N('start'), i = c.N('input', 'n'), d0 = c.N('decision', 'n <= 0'), e1 = c.N('end'),
    d1 = c.N('decision', 'n mod 2 = 1'), o = c.N('output', 'n'), dec = c.N('process', 'n = n - 1'),
    d2 = c.N('decision', 'n = 3'), e2 = c.N('end');
  c.line(s, i, d0); c.E(d0, e1, 0); c.E(d0, d1, 1); c.E(d1, o, 0); c.E(d1, dec, 1); c.E(o, dec);
  c.E(dec, d2); c.E(d2, e2, 0); c.E(d2, d0, 1);
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: [7] })).out, ['7', '5']);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: [2] })).out, ['1']);
});
test('output joins values with a space', function () {
  var c = chart(), s = c.N('start'), o = c.N('output', '"Sum:", 2 + 3, 1 < 2, 7 / 2'), e = c.N('end');
  c.line(s, o, e);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c)).out, ['Sum: 5 true 3.5']);
});
test('run errors name the shape', function () {
  var c = chart(), s = c.N('start'), p = c.N('process', 'x = 1\ny = x / 0'), e = c.N('end');
  c.line(s, p, e);
  var run = FLOW.finish(FLOW.start(c));
  assert.strictEqual(run.status, 'error');
  assert.strictEqual(run.error.node, p);
  assert.ok(/zero/.test(run.error.msg));
  assert.strictEqual(run.vars.x, 1);
});
test('a Decision must give true/false', function () {
  var c = chart(), s = c.N('start'), d = c.N('decision', '1 + 1'), e = c.N('end');
  c.E(s, d); c.E(d, e, 0); c.E(d, e, 1);
  var run = FLOW.finish(FLOW.start(c));
  assert.strictEqual(run.status, 'error');
  assert.ok(/yes\/no question/.test(run.error.msg));
});
test('the step limit catches an endless loop', function () {
  var c = chart(), s = c.N('start'), p = c.N('process', 'x = 1'), e = c.N('end'), d = c.N('decision', 'x = 1');
  c.line(s, p, d); c.E(d, p, 0); c.E(d, e, 1);
  var run = FLOW.finish(FLOW.start(c));
  assert.strictEqual(run.status, 'limit');
  assert.strictEqual(run.steps, FLOW.STEP_LIMIT);
  assert.strictEqual(FLOW.finish(FLOW.start(c, { limit: 50 })).steps, 50);
  assert.strictEqual(FLOW.runTest(c, { in: [], out: [] }).why, 'limit');
});
test('running out of input: an error in a test, a pause by hand', function () {
  var c = chart(), s = c.N('start'), i = c.N('input', 'a, b'), o = c.N('output', 'a + b'), e = c.N('end');
  c.line(s, i, o, e);
  var run = FLOW.finish(FLOW.start(c, { inputs: [1] }));
  assert.strictEqual(run.status, 'error');
  assert.ok(/more input/.test(run.error.msg));

  run = FLOW.finish(FLOW.start(c, { interactive: true }));
  assert.strictEqual(run.status, 'waiting'); assert.strictEqual(run.want, 'a'); assert.strictEqual(run.at, i);
  run.provide('4');
  assert.strictEqual(run.status, 'waiting'); assert.strictEqual(run.want, 'b');
  assert.deepStrictEqual(run.changed, ['a']);
  run.provide('6');
  assert.strictEqual(run.status, 'running'); assert.deepStrictEqual(run.changed, ['a', 'b']);
  FLOW.finish(run);
  assert.strictEqual(run.status, 'done');
  assert.deepStrictEqual(run.out, ['10']);
  assert.strictEqual(run.steps, 4);
});
test('text input stays text', function () {
  var c = chart(), s = c.N('start'), i = c.N('input', 'name'), o = c.N('output', '"Hello, " + name'), e = c.N('end');
  c.line(s, i, o, e);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['Ada'] })).out, ['Hello, Ada']);
});

/* ---------------- test cases ---------------- */
test('runTest: pass, mismatch, error', function () {
  var c = sumChart();
  var r = FLOW.runTest(c, { in: [5], out: ['15'] });
  assert.ok(r.pass); assert.strictEqual(r.why, 'ok');
  r = FLOW.runTest(c, { in: [0], out: [0] });
  assert.ok(r.pass);
  r = FLOW.runTest(c, { in: [5], out: ['16'] });
  assert.ok(!r.pass); assert.strictEqual(r.why, 'mismatch'); assert.strictEqual(r.line, 0); assert.deepStrictEqual(r.got, ['15']);
  r = FLOW.runTest(c, { in: ['five'], out: ['15'] });
  assert.strictEqual(r.why, 'error'); assert.ok(/Cannot compare/.test(r.error.msg));
  r = FLOW.runTest(c, { in: [], out: ['15'] });
  assert.strictEqual(r.why, 'error');
});
test('comparing output', function () {
  assert.strictEqual(FLOW.compareOutput(['3'], ['3.0']), -1);
  assert.strictEqual(FLOW.compareOutput(['  hi '], ['hi']), -1);
  assert.strictEqual(FLOW.compareOutput(['0.3'], [0.1 + 0.2]), -1);
  assert.strictEqual(FLOW.compareOutput(['Hi'], ['hi']), 0);
  assert.strictEqual(FLOW.compareOutput(['1', '2'], ['1']), 1);
  assert.strictEqual(FLOW.compareOutput(['1'], ['1', '2']), 1);
  assert.strictEqual(FLOW.compareOutput([], []), -1);
  assert.strictEqual(FLOW.compareOutput(['3 4'], ['3  4']), 0);
});

/* ---------------- Mermaid text ---------------- */
test('a chart as Mermaid text', function () {
  assert.strictEqual(FLOW.toMermaid(sumChart()), [
    'flowchart TD',
    '  n0([Start])',
    '  n1[/"input: n"/]',
    '  n2["total ← 0<br/>i ← 1"]',
    '  n3{"i #lt;= n"}',
    '  n4["total = total + i<br/>i #lt;- i + 1"]',
    '  n5[/"output: total"/]',
    '  n6([End])',
    '  n0 --> n1',
    '  n1 --> n2',
    '  n2 --> n3',
    '  n3 -- yes --> n4',
    '  n3 -- no --> n5',
    '  n4 --> n3',
    '  n5 --> n6',
    ''].join('\n'));
});
test('Mermaid text: awkward characters, empty shapes, loose arrows', function () {
  var c = chart(), o = c.N('output', '"A&B #1:", a > b'), p = c.N('process', ''), d = c.N('decision', 'x <> 3');
  c.E(d, o, 1); c.E(o, 9);
  assert.strictEqual(FLOW.toMermaid(c), [
    'flowchart TD',
    '  n0[/"output: #quot;A#amp;B #35;1:#quot;, a #gt; b"/]',
    '  n1[" "]',
    '  n2{"x #lt;#gt; 3"}',
    '  n2 -- no --> n0',
    ''].join('\n'));
  assert.strictEqual(FLOW.toMermaid({ nodes: [], edges: [] }), 'flowchart TD\n');
});

test('check: an arrow from a shape back to itself is a problem, and the chart will not run', function () {
  var c = { nodes: [{ kind: 'start', text: '' }, { kind: 'process', text: 'i \u2190 1' }, { kind: 'end', text: '' }], edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 1 }] };
  var codes = FLOW.check(c).map(function (p) { return p.code; });
  assert.ok(codes.indexOf('self-loop') >= 0, codes.join(','));
  assert.strictEqual(FLOW.start(c).status, 'blocked');
  c.edges[1].to = 2;
  assert.deepStrictEqual(FLOW.check(c), []);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
