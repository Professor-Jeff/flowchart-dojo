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
  assert.ok(/There is no function called substr in this chart, and it is not one of the built-in ones/.test(bad('output', 'substr(x)')));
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
test('input values are read like the same characters in a shape: number, true/false, quoted text, else text', function () {
  assert.strictEqual(FLOW.coerceInput('42'), 42);
  assert.strictEqual(FLOW.coerceInput(' -3.5 '), -3.5);
  assert.strictEqual(FLOW.coerceInput(7), 7);
  assert.strictEqual(FLOW.coerceInput('yes'), 'yes');
  assert.strictEqual(FLOW.coerceInput('true'), true);
  assert.strictEqual(FLOW.coerceInput(' FALSE '), false);
  assert.strictEqual(FLOW.coerceInput('"true"'), 'true');
  assert.strictEqual(FLOW.coerceInput('"5"'), '5');
  assert.strictEqual(FLOW.coerceInput("'007'"), '007');
  assert.strictEqual(FLOW.coerceInput('\u201c12\u201d'), '12');           // curly quotes from a tablet
  assert.strictEqual(FLOW.coerceInput('""'), '');
  assert.strictEqual(FLOW.coerceInput('Ada Lovelace'), 'Ada Lovelace');
  assert.strictEqual(FLOW.coerceInput('"a" and "b"'), '"a" and "b"');    // not one quoted text: kept as typed
  assert.strictEqual(FLOW.coerceInput('"'), '"');
  assert.strictEqual(FLOW.coerceInput('5.0'), 5);
  assert.strictEqual(FLOW.coerceInput('1e5'), '1e5');
  var c = chain([N('start'), N('input', 'ok, code'), N('decision', 'ok and code = "5"'), N('output', '"yes"'), N('end')]);
  c.edges.push({ from: 2, port: 1, to: 4 });
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['true', '"5"'] })).out, ['yes']);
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

test('& joins any two values as text', function () {
  function out(text, inputs) { var c = { nodes: [{ kind: 'start', text: '' }, { kind: 'input', text: 'n' }, { kind: 'output', text: text }, { kind: 'end', text: '' }], edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }] };
    var r = FLOW.finish(FLOW.start(c, { inputs: inputs || ['7'] })); assert.strictEqual(r.status, 'done', r.error && r.error.msg); return r.out[0]; }
  assert.strictEqual(out('"Your guess of " & n & " is too low."'), 'Your guess of 7 is too low.');
  assert.strictEqual(out('n & n + 1'), '78');                 // arithmetic first, then the join
  assert.strictEqual(out('"a" & 1 + 2 * 3'), 'a7');
  assert.strictEqual(out('"n" & n = "n7"'), 'true');          // and joining comes before comparing
  assert.strictEqual(out('"is even: " & (n mod 2 = 0)'), 'is even: false');
  assert.strictEqual(out('1.5 & "x"'), '1.5x');
  assert.ok(FLOW.parseNode('decision', 'a > 0 && b > 0').ok);   // && is still "and"
});

/* ================= function boxes ================= */
function N(kind, text) { return { kind: kind, text: text || '' }; }
function chain(nodes) { var e = []; for (var i = 0; i + 1 < nodes.length; i++) e.push({ from: i, port: 0, to: i + 1 }); return { nodes: nodes, edges: e }; }
function box(name, nodes, edges) { var b = edges ? { nodes: nodes, edges: edges } : chain(nodes); b.name = name; b.desc = ''; return b; }
function withBoxes(main, boxes) { main.boxes = boxes; return main; }
var SQUARE = function () { return box('square', [N('start', 'x'), N('end', 'x * x')]); };
/* max2: Start(a, b) -> a >= b ? End(a) : End(b) */
var MAX2 = function () { return box('max2', [N('start', 'a, b'), N('decision', 'a >= b'), N('end', 'a'), N('end', 'b')],
  [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 1, port: 1, to: 3 }]); };
/* fact: Start(n) -> n <= 1 ? End(1) : End(n * fact(n - 1)) */
var FACT = function () { return box('fact', [N('start', 'n'), N('decision', 'n <= 1'), N('end', '1'), N('end', 'n * fact(n - 1)')],
  [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 1, port: 1, to: 3 }]); };
function outOf(chart, inputs) { var r = FLOW.finish(FLOW.start(chart, { inputs: inputs || [] })); assert.strictEqual(r.status, 'done', r.error ? r.error.msg : JSON.stringify(r.problems)); return r.out; }

test('boxes: a call gives back the box’s result, in a Process, a Decision and an Output', function () {
  var c = withBoxes(chain([N('start'), N('input', 'n'), N('process', 'y ← square(n) + 1'), N('output', 'y, square(y)'), N('end')]), [SQUARE()]);
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(outOf(c, ['3']), ['10 100']);
  var d = withBoxes({ nodes: [N('start'), N('decision', 'max2(3, 8) = 8'), N('output', '"yes"'), N('output', '"no"'), N('end')],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 1, port: 1, to: 3 }, { from: 2, port: 0, to: 4 }, { from: 3, port: 0, to: 4 }] }, [MAX2()]);
  assert.deepStrictEqual(outOf(d), ['yes']);
});

test('boxes: calls inside calls, two calls in one line, and a box calling another box', function () {
  var quad = box('quad', [N('start', 'x'), N('end', 'square(square(x))')]);
  var c = withBoxes(chain([N('start'), N('output', 'max2(square(2), square(3)) + max2(1, 2)'), N('output', 'quad(2)'), N('end')]), [SQUARE(), MAX2(), quad]);
  assert.deepStrictEqual(outOf(c), ['11', '16']);
});

test('boxes: variables are local, and givens are copies', function () {
  var b = box('bump', [N('start', 'x'), N('process', 'x ← x + 1\ny ← 99'), N('end', 'x')]);
  var c = withBoxes(chain([N('start'), N('process', 'x ← 5\ny ← 1'), N('process', 'z ← bump(x)'), N('output', 'x, y, z'), N('end')]), [b]);
  assert.deepStrictEqual(outOf(c), ['5 1 6']);
  // a box cannot see the caller's variables
  var peek = box('peek', [N('start', ''), N('end', 'secret')]);
  var r = FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('process', 'secret ← 7'), N('output', 'peek()'), N('end')]), [peek])));
  assert.strictEqual(r.status, 'error');
  assert.strictEqual(r.error.box, 0); assert.strictEqual(r.error.node, 1);
  assert.ok(/secret has no value yet/.test(r.error.msg));
});

test('boxes: a Process line is not carried out twice when a later line calls a box', function () {
  var c = withBoxes(chain([N('start'), N('process', 'i ← 0'), N('process', 'i ← i + 1\ns ← square(i) + square(i + 1)\ni ← i + 1'), N('output', 'i, s'), N('end')]), [SQUARE()]);
  assert.deepStrictEqual(outOf(c), ['2 5']);
});

test('boxes: recursion works, and runaway recursion is stopped', function () {
  var c = withBoxes(chain([N('start'), N('input', 'n'), N('output', 'fact(n)'), N('end')]), [FACT()]);
  assert.deepStrictEqual(outOf(c, ['5']), ['120']);
  assert.deepStrictEqual(outOf(c, ['1']), ['1']);
  var forever = box('forever', [N('start', 'n'), N('end', 'forever(n + 1)')]);
  var r = FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('output', 'forever(1)'), N('end')]), [forever])));
  assert.strictEqual(r.status, 'error');
  assert.ok(/waiting on one another/.test(r.error.msg), r.error.msg);
});

test('boxes: a box that gives nothing back is a line of its own, and can write and read', function () {
  var show2 = box('show2', [N('start', 'a, b'), N('output', '"sum:", a + b'), N('end', '')]);
  var c = withBoxes(chain([N('start'), N('process', 'show2(1, 2)\nshow2(10, 20)'), N('end')]), [show2]);
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(outOf(c), ['sum: 3', 'sum: 30']);
  var bad = withBoxes(chain([N('start'), N('process', 'x ← show2(1, 2)'), N('end')]), [show2]);
  assert.ok(/returns nothing, so it can only be used as a line of its own/.test(FLOW.check(bad)[0].msg), FLOW.check(bad)[0].msg);
  // a box with a result may also be called on its own; the result is dropped
  assert.deepStrictEqual(outOf(withBoxes(chain([N('start'), N('process', 'square(3)'), N('output', '"ok"'), N('end')]), [SQUARE()])), ['ok']);
  // a box may ask the user itself
  var ask = box('ask', [N('start', ''), N('input', 'v'), N('end', 'v * 2')]);
  assert.deepStrictEqual(outOf(withBoxes(chain([N('start'), N('output', 'ask() + ask()'), N('end')]), [ask]), ['4', '5']), ['18']);
});

test('boxes: stepping goes into the box and comes back to the shape that called', function () {
  var c = withBoxes(chain([N('start'), N('process', 'y ← square(4)'), N('output', 'y'), N('end')]), [SQUARE()]);
  var r = FLOW.start(c), seen = [];
  while (r.status === 'running') { seen.push((r.box === null ? 'main' : 'box' + r.box) + ':' + r.at + '@' + r.depth); r.step(); }
  assert.deepStrictEqual(seen, ['main:0@0', 'main:1@0', 'box0:0@1', 'box0:1@1', 'main:1@0', 'main:2@0', 'main:3@0']);
  assert.strictEqual(r.steps, 6);                 // the Process is counted once, though it is visited twice
  assert.deepStrictEqual(r.out, ['16']);
  // while inside, the box's own variables are the ones shown, and the caller's are still there underneath
  var q = FLOW.start(c); q.step(); q.step();
  assert.strictEqual(q.box, 0); assert.deepStrictEqual(q.names, ['x']); assert.strictEqual(q.vars.x, 4);
  var fr = q.frames();
  assert.strictEqual(fr.length, 2); assert.strictEqual(fr[0].box, null); assert.strictEqual(fr[0].at, 1); assert.strictEqual(fr[1].box, 0);
  q.step(); assert.deepStrictEqual(q.lastEdge, { from: 0, port: 0, box: 0 });
});

test('boxes: checks on names, givens, results and calls', function () {
  function msgs(c) { return FLOW.check(c).map(function (p) { return (p.box === undefined ? 'main' : 'box' + p.box) + ' ' + p.code + ': ' + p.msg; }); }
  function one(c, re) { var m = msgs(c); assert.ok(m.some(function (x) { return re.test(x); }), m.join('\n')); }
  var main = function (text) { return chain([N('start'), N('output', text), N('end')]); };
  one(withBoxes(main('square(1, 2)'), [SQUARE()]), /main parse: square is given 1 value, but this hands it 2\./);
  one(withBoxes(main('max2()'), [MAX2()]), /max2 is given 2 values, but this hands it none\./);
  one(withBoxes(main('cube(2)'), [SQUARE()]), /There is no function called cube in this chart, and/);
  one(main('sqroot(2)'), /There is no function called sqroot in this chart, and it is not one of the built-in ones\./);
  one(withBoxes(main('1'), [box('2fast', [N('start'), N('end')])]), /box0 box-name: A function’s name is letters/);
  one(withBoxes(main('1'), [box('', [N('start'), N('end')])]), /box0 box-name: This function needs a name\./);
  one(withBoxes(main('1'), [box('mod', [N('start'), N('end')])]), /mod is a word of the notation/);
  one(withBoxes(main('1'), [SQUARE(), SQUARE()]), /box1 box-name: Two functions are both called square\./);
  one(withBoxes(main('1'), [box('f', [N('start', 'a, a'), N('end', 'a')])]), /box0 parse: a is listed twice\./);
  one(withBoxes(main('1'), [box('f', [N('start', 'a + 1'), N('end', 'a')])]), /box0 parse: A function’s Start lists the names it is given/);
  one(withBoxes(main('1'), [box('f', [N('start', 'a'), N('decision', 'a > 0'), N('end', 'a'), N('end', '')],
    [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 1, port: 1, to: 3 }])]), /box0 no-result: This Return hands nothing back, but another Return of this function returns a value/);
  one(withBoxes(main('1'), [box('f', [N('start', 'a'), N('process', ''), N('end', 'a')])]), /box0 empty/);
  one(withBoxes(main('1'), [{ name: 'f', nodes: [N('start', 'a')], edges: [] }]), /box0 no-end: The function needs a Return\./);
  // a chart whose box has a problem will not run
  assert.strictEqual(FLOW.start(withBoxes(main('1'), [box('f', [N('start', 'a'), N('process', ''), N('end', 'a')])])).status, 'blocked');
  // a box that is never called is not a problem
  assert.deepStrictEqual(FLOW.check(withBoxes(main('1'), [SQUARE()])), []);
  // "given" and "result" may be written out
  assert.deepStrictEqual(outOf(withBoxes(main('f(2, 3)'), [box('f', [N('start', 'given a, b'), N('end', 'result a * b')])])), ['6']);
});

test('boxes: in the main chart, Start and End text is still ignored and charts without boxes behave as before', function () {
  assert.deepStrictEqual(FLOW.check(chain([N('start', 'a, b'), N('end', 'a + b')])), []);
  assert.ok(FLOW.parseNode('start', 'a, b', { inBox: true }).ok);
  assert.deepStrictEqual(FLOW.parseNode('start', 'a, b', { inBox: true }).ast, ['a', 'b']);
  assert.deepStrictEqual(FLOW.parseNode('start', '', { inBox: true }).ast, []);
  assert.strictEqual(FLOW.parseNode('end', '', { inBox: true }).ast, null);
  assert.ok(!FLOW.parseNode('process', 'x ← f(1)').ok);
  assert.ok(FLOW.parseNode('process', 'x ← f(1)', { boxes: { f: { index: 0, givens: 1, result: true } } }).ok);
});

test('boxes: a box can be tested on its own with givens and an expected result', function () {
  var c = withBoxes(chain([N('start'), N('end')]), [MAX2(), FACT(), box('quiet', [N('start', 'a'), N('output', 'a'), N('end', '')])]);
  assert.ok(FLOW.runBoxTest(c, { box: 'max2', given: ['3', '9'], result: '9' }).pass);
  assert.ok(FLOW.runBoxTest(c, { box: 'max2', given: [7, 2], result: 7 }).pass);
  assert.ok(FLOW.runBoxTest(c, { box: 'fact', given: ['6'], result: '720' }).pass);
  var wrong = FLOW.runBoxTest(c, { box: 'max2', given: ['3', '9'], result: '3' });
  assert.ok(!wrong.pass); assert.strictEqual(wrong.why, 'mismatch'); assert.strictEqual(wrong.got, 9);
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'quiet', given: ['1'], result: '1' }).why, 'no-result');
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'nope', given: [], result: '1' }).why, 'blocked');
  var few = FLOW.runBoxTest(c, { box: 'max2', given: ['3'], result: '3' });
  assert.strictEqual(few.why, 'blocked'); assert.ok(/max2 is given 2 values, but the test hands it 1\./.test(few.problems[0].msg), few.problems[0].msg);
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'max2', given: ['3', 'x'], result: '3' }).why, 'error');      // comparing a number with text
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'max2', given: ['3', '9'], result: 'nine' }).why, 'mismatch');
  var r = FLOW.finish(FLOW.startBox(c, 'fact', [4]));
  assert.strictEqual(r.status, 'done'); assert.strictEqual(r.result, 24);
});

test('boxes: a loop inside a box, called in a loop', function () {
  /* sumto(n): total <- 0, i <- 1; while i <= n: total += i, i += 1; result total */
  var sumto = box('sumto', [N('start', 'n'), N('process', 'total ← 0\ni ← 1'), N('decision', 'i <= n'), N('process', 'total ← total + i\ni ← i + 1'), N('end', 'total')],
    [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 2 }, { from: 2, port: 1, to: 4 }]);
  var main = { nodes: [N('start'), N('process', 'k ← 1'), N('decision', 'k <= 4'), N('output', 'sumto(k)'), N('process', 'k ← k + 1'), N('end')],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 4 }, { from: 4, port: 0, to: 2 }, { from: 2, port: 1, to: 5 }] };
  assert.deepStrictEqual(outOf(withBoxes(main, [sumto])), ['1', '3', '6', '10']);
  // the step limit still stops a box that never ends
  var spin = box('spin', [N('start', ''), N('decision', '1 = 1'), N('end', '')], [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 1 }, { from: 1, port: 1, to: 2 }]);
  var r = FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('process', 'spin()'), N('end')]), [spin]), { limit: 500 }));
  assert.ok(r.status === 'limit' || FLOW.check(withBoxes(chain([N('start'), N('process', 'spin()'), N('end')]), [spin])).length > 0);
});

/* ---- powers, built-in functions, names in other alphabets ---- */
function outs(lines, inputs) {
  var nodes = [N('start')].concat(lines.map(function (l) { return N('output', l); })).concat([N('end')]);
  var r = FLOW.finish(FLOW.start(chain(nodes), { inputs: inputs || [] }));
  return r.status === 'done' ? r.out : 'ERROR: ' + (r.error ? r.error.msg : r.status);
}
test('^ and ** raise to a power, above * and below a minus sign only with brackets', function () {
  assert.deepStrictEqual(outs(['2 ^ 3', '2 ** 3', '1 + 3 ^ 2', '2 * 3 ^ 2', '2 ^ -1', '(-2) ^ 2', '-(2 ^ 2)', '9 ^ 0.5', '2 ↑ 4']), ['8', '8', '10', '18', '0.5', '4', '-4', '3', '16']);
  assert.ok(/brackets round the part/.test(bad('output', '-2 ^ 2')));
  assert.ok(/one power follows another/.test(bad('output', '2 ^ 3 ^ 2')));
  assert.strictEqual(good('output', '1 - 2 ^ 2').length, 1);          // a minus between two values is a subtraction, not a sign
  assert.ok(/needs numbers/.test(outs(['"a" ^ 2'])));
  assert.ok(/divide by zero/.test(outs(['0 ^ -1'])));
  assert.ok(/not whole/.test(outs(['(-8) ^ 0.5'])));
  assert.ok(/too large/.test(outs(['10 ^ 400'])));
});
test('built-in functions: maths', function () {
  assert.deepStrictEqual(outs(['Abs(-3)', 'sqrt(16)', 'SQRT(2) * Sqrt(2)', 'Sgn(-9) & Sgn(0) & Sgn(4)', 'Int(3.7) & " " & Int(-3.7)', 'Log10(1000)', 'Ln(1)', 'Log(1)', 'Sin(0) + Cos(0)', 'ArcTan(0)']),
    ['3', '4', '2', '-101', '3 -3', '3', '0', '0', '1', '0']);
  assert.ok(/Sqrt needs a number that is not negative, but got -1/.test(outs(['Sqrt(-1)'])));
  assert.ok(/Ln needs a number above zero/.test(outs(['Ln(0)'])));
  assert.ok(/Abs needs a number, but got text/.test(outs(['Abs("x")'])));
  assert.ok(/Sqrt takes 1 value, but this hands it 2/.test(bad('output', 'sqrt(1, 2)')));
  assert.ok(/Abs takes 1 value, but this hands it none/.test(bad('output', 'abs()')));
});
test('built-in functions: text and converting', function () {
  assert.deepStrictEqual(outs(['Len("hello")', 'Char("hello", 1)', 'ToCode("A")', 'ToChar(66)', 'ToString(3.5) & "!"', 'ToInteger("42") + 1', 'ToInteger("7.9")', 'ToReal("2,5") * 2', 'ToFixed(3.14159, 2)', 'ToFixed(2, 3)', 'len("")']),
    ['5', 'e', '65', 'B', '3.5!', '43', '7', '5', '3.14', '2.000', '0']);
  assert.ok(/no place 5 in "hello" \(places are counted from 0 to 4\)/.test(outs(['Char("hello", 5)'])));
  assert.ok(/ToInteger cannot read "abc" as a number/.test(outs(['ToInteger("abc")'])));
  assert.ok(/Len needs text, but got a number/.test(outs(['Len(5)'])));
  // a line break made from character codes starts a new output line, as it does in Flowgorithm
  assert.deepStrictEqual(outs(['"a" & ToChar(13) & ToChar(10) & "b"', '"c" & ToChar(10) & "d"']), ['a', 'b', 'c', 'd']);
});
test('Random(n) picks a whole number from 0 to n - 1', function () {
  var seq = [0, 0.5, 0.999999], k = 0;
  FLOW.setRandom(function () { return seq[k++ % 3]; });
  try { assert.deepStrictEqual(outs(['Random(6)', 'Random(6)', 'Random(6)', 'Random(1)']), ['0', '3', '5', '0']); }
  finally { FLOW.setRandom(null); }
  for (var i = 0; i < 200; i++) { var v = Number(outs(['random(3)'])[0]); assert.ok(v === 0 || v === 1 || v === 2); }
  assert.ok(/Random needs a whole number of 1 or more/.test(outs(['Random(0)'])));
});
test('a built-in function cannot stand as a step of its own; the chart\u2019s own function of the same name wins', function () {
  assert.ok(/Sqrt works out a value/.test(bad('process', 'sqrt(4)')));
  var abs = box('abs', [N('start', 'x'), N('end', '"mine"')]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('output', 'abs(-1)'), N('end')]), [abs]))).out, ['mine']);
});
test('capitals matter in a function\u2019s name, and the message says which name was meant', function () {
  function msgs(c) { return FLOW.check(c).map(function (p) { return p.code + ': ' + p.msg; }); }
  var c = withBoxes(chain([N('start'), N('output', 'SQUARE(3)'), N('process', 'Square(2)'), N('end')]), [SQUARE()]);
  assert.deepStrictEqual(msgs(c), ['parse: There is no function called SQUARE. Did you mean square? Capitals matter.', 'parse: There is no function called Square. Did you mean square? Capitals matter.']);
  // two functions that differ only in capitals are two functions
  var two = withBoxes(chain([N('start'), N('output', 'F(1) & f(1) '), N('end')]), [box('f', [N('start', 'x'), N('end', '"low"')]), box('F', [N('start', 'x'), N('end', '"cap"')])]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(two)).out, ['caplow']);
  // a built-in function is read in any capitals, and a near miss of a function of the chart does not hide it
  assert.deepStrictEqual(FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('output', 'ABS(-2) + abs(-1)'), N('end')]), [SQUARE()]))).out, ['3']);
});
test('capitals matter in a variable\u2019s name: caught before running, and explained if it gets as far as running', function () {
  function msgs(c) { return FLOW.check(c).map(function (p) { return p.node + ' ' + p.code + ': ' + p.msg; }); }
  var c = chain([N('start'), N('input', 'n'), N('process', 'total \u2190 0\ntotal \u2190 Total + N'), N('decision', 'TOTAL > 3'), N('output', 'total, Total'), N('end')]);
  c.edges.push({ from: 3, port: 1, to: 5 });
  assert.deepStrictEqual(msgs(c), [
    '2 capitals: Total is never given a value, but total is. Did you mean total? Capitals matter.',
    '2 capitals: N is never given a value, but n is. Did you mean n? Capitals matter.',
    '3 capitals: TOTAL is never given a value, but total is. Did you mean total? Capitals matter.',
    '4 capitals: Total is never given a value, but total is. Did you mean total? Capitals matter.']);
  // both spellings set: two variables, nothing to report
  assert.deepStrictEqual(msgs(chain([N('start'), N('process', 'a \u2190 1\nA \u2190 2'), N('output', 'a + A'), N('end')])), []);
  // a name that is simply never set is left for the run to report, as before
  assert.deepStrictEqual(msgs(chain([N('start'), N('output', 'x'), N('end')])), []);
  // lists, items and what a function is given all count
  assert.deepStrictEqual(msgs(chain([N('start'), N('process', 'scores \u2190 List(2)\nScores[0] \u2190 1'), N('input', 'SCORES[1]'), N('output', 'Size(scores)'), N('end')])),
    ['1 capitals: Scores is never given a value, but scores is. Did you mean scores? Capitals matter.', '2 capitals: SCORES is never given a value, but scores is. Did you mean scores? Capitals matter.']);
  var fn = box('twice', [N('start', 'value'), N('end', 'Value * 2')]);
  assert.deepStrictEqual(FLOW.check(withBoxes(chain([N('start'), N('output', 'twice(2)'), N('end')]), [fn])).map(function (p) { return p.box + ' ' + p.code; }), ['0 capitals']);
  // pi: a chart that sets pi and then writes Pi would quietly get the built-in one, so it is caught too
  assert.deepStrictEqual(msgs(chain([N('start'), N('process', 'pi \u2190 3'), N('output', 'Pi'), N('end')])), ['2 capitals: Pi is never given a value, but pi is. Did you mean pi? Capitals matter.']);
  // at run time (a name set only on a path not taken is not a capitals problem, so the run explains it)
  var vars = { total: 5 }, err = null;
  try { FLOW.evalExpr({ k: 'var', n: 'Total' }, vars); } catch (e) { err = e.message; }
  assert.strictEqual(err, 'Total has no value yet. Did you mean total? Capitals matter.');
});
test('pi is there to use, and a chart can still set its own', function () {
  assert.deepStrictEqual(outs(['ToFixed(pi, 4)', 'ToFixed(Pi * 2, 2)', 'ToFixed(π, 2)']), ['3.1416', '6.28', '3.14']);
  var c = chain([N('start'), N('process', 'pi ← 3'), N('output', 'pi'), N('end')]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c)).out, ['3']);
});
test('names may use letters of any alphabet; the extra operator signs read as their words', function () {
  var c = chain([N('start'), N('process', 'sayı ← 4\nÜç ← 3'), N('output', 'sayı + Üç'), N('output', '¬ (1 > 2) ∧ (2 ≥ 2 ∨ 1 ≠ 1)'), N('end')]);
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c)).out, ['7', 'true']);
  assert.ok(/start with a digit/.test(bad('output', '2ü')));
});

/* ---- lists ---- */
function runOf(nodes, inputs) { var r = FLOW.finish(FLOW.start(chain([N('start')].concat(nodes).concat([N('end')])), { inputs: inputs || [] })); return r.status === 'done' ? r.out : 'ERROR: ' + (r.error ? r.error.msg : r.status); }
test('lists: written out, made empty, read, set, sized, shown', function () {
  assert.deepStrictEqual(runOf([N('process', 'a ← [3, 1, 2]\nb ← List(3)\nb[0] ← "x"\nb[2] = a[0] + a[2]\na[1] <- 10'), N('output', 'a'), N('output', 'b'), N('output', 'Size(a), Len(b), a[1] + a[2]'), N('output', '"L: " & a'), N('output', '[]'), N('output', '[1, 2][1]')]),
    ['[3, 10, 2]', '["x", _, 5]', '3 3 12', 'L: [3, 10, 2]', '[]', '2']);
  // a list of lists
  assert.deepStrictEqual(runOf([N('process', 'g ← [[1, 2], [3, 4]]\ng[1][0] ← 9'), N('output', 'g[1][0] + g[0][1]'), N('output', 'g')]), ['11', '[[1, 2], [9, 4]]']);
});
test('lists: a loop fills and adds up', function () {
  var c = { nodes: [N('start'), N('input', 'n'), N('process', 'a ← List(n)\ni ← 0\ntotal ← 0'), N('decision', 'i < Size(a)'), N('process', 'a[i] ← i * i\ntotal ← total + a[i]\ni ← i + 1'), N('output', 'total, a'), N('end')],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 4 }, { from: 4, port: 0, to: 3 }, { from: 3, port: 1, to: 5 }, { from: 5, port: 0, to: 6 }] };
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['4'] })).out, ['14 [0, 1, 4, 9]']);
});
test('lists: Input reads into an item; the variables that changed are reported', function () {
  var c = chain([N('start'), N('process', 'a ← List(2)'), N('input', 'a[0], a[1], k'), N('output', 'a[0] + a[1] + k'), N('end')]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['1', '2', '3'] })).out, ['6']);
  var run = FLOW.start(c, { interactive: true }); run.step(); run.step(); run.step();
  assert.strictEqual(run.status, 'waiting'); assert.strictEqual(run.want, 'a[0]');
  run.provide('5'); assert.strictEqual(run.want, 'a[1]'); run.provide('6'); assert.strictEqual(run.want, 'k'); run.provide('7');
  assert.deepStrictEqual(run.changed, ['a', 'a', 'k']);
  assert.deepStrictEqual(FLOW.finish(run).out, ['18']);
});
test('lists: mistakes are explained', function () {
  assert.ok(/There is no a\[3\]: its 3 items are numbered 0 to 2\./.test(runOf([N('process', 'a ← [1, 2, 3]'), N('output', 'a[3]')])));
  assert.ok(/There is no a\[-1\]/.test(runOf([N('process', 'a ← [1]\na[-1] ← 0'), N('output', '1')])));
  assert.ok(/a\[1\] has no value yet/.test(runOf([N('process', 'a ← List(2)'), N('output', 'a[1]')])));
  assert.ok(/must be a whole number, but got 1.5/.test(runOf([N('process', 'a ← [1, 2]'), N('output', 'a[1.5]')])));
  assert.ok(/n is a number \(5\), not a list/.test(runOf([N('process', 'n ← 5'), N('output', 'n[0]')])));
  assert.ok(/use Char\(s, place\)/.test(runOf([N('process', 's ← "hi"'), N('output', 's[0]')])));
  assert.ok(/the list is empty/.test(runOf([N('process', 'a ← []'), N('output', 'a[0]')])));
  assert.ok(/Lists cannot be compared whole/.test(runOf([N('process', 'a ← [1]\nb ← [1]'), N('output', 'a = b')])));
  assert.ok(/needs numbers, but got a list/.test(runOf([N('process', 'a ← [1]'), N('output', 'a * 2')])));
  assert.ok(/List makes a list of 0 to 1000 items, but was asked for 5000/.test(runOf([N('process', 'a ← List(5000)'), N('output', '1')])));
  assert.ok(/Size needs a list/.test(runOf([N('output', 'Size(3)')])));
  assert.ok(/missing its closing \]/.test(bad('output', 'a[1')));
  assert.ok(/Say which item/.test(bad('output', 'a[]')));
  assert.ok(/One place at a time/.test(bad('output', 'a[1, 2]')));
  assert.ok(/\] with no matching \[/.test(bad('output', 'a]')));
  assert.ok(/To set an item of a list/.test(bad('process', 'a[0] + 1')));
  assert.ok(/Use a single = or ←/.test(bad('process', 'a[0] == 1')));
});
test('lists: a function is handed the list itself and can give one back', function () {
  var fill = box('fill', [N('start', 'a, v'), N('process', 'a[0] ← v'), N('end', '')]);
  var pair = box('minmax', [N('start', 'a, b'), N('decision', 'a < b'), N('end', '[a, b]'), N('end', '[b, a]')]);
  pair.edges = [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 1, port: 1, to: 3 }];
  var c = withBoxes(chain([N('start'), N('process', 'x ← [0, 0]\nfill(x, 7)\nm ← minmax(9, 4)'), N('output', 'x[0], m[0], m[1], minmax(1, 2)[1]'), N('end')]), [fill, pair]);
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c)).out, ['7 4 9 2']);
  // an item set from a call to a function: nothing is stored until the call has come back
  var sq = withBoxes(chain([N('start'), N('process', 'a ← List(2)\na[square(1)] ← square(3)'), N('output', 'a'), N('end')]), [SQUARE()]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(sq)).out, ['[_, 9]']);
});

/* ---- Append, grids, and more text functions ---- */
test('Append adds to the end of a list, on a line of its own', function () {
  assert.deepStrictEqual(runOf([N('process', 'a \u2190 []\nAppend(a, 3)\nappend(a, "x")\nAppend(a, [1, 2])'), N('output', 'a'), N('output', 'Size(a)')]), ['[3, "x", [1, 2]]', '3']);
  // a list is built without knowing its size first
  var c = { nodes: [N('start'), N('process', 'evens \u2190 []\ni \u2190 1'), N('decision', 'i <= 6'), N('decision', 'i mod 2 = 0'), N('process', 'Append(evens, i)'), N('process', 'i \u2190 i + 1'), N('output', 'evens'), N('end')],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 4 }, { from: 4, port: 0, to: 5 }, { from: 3, port: 1, to: 5 }, { from: 5, port: 0, to: 2 }, { from: 2, port: 1, to: 6 }, { from: 6, port: 0, to: 7 }] };
  assert.deepStrictEqual(FLOW.check(c), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c)).out, ['[2, 4, 6]']);
  // the value can come from a function of the chart, and is added once
  var sq = withBoxes(chain([N('start'), N('process', 'a \u2190 []\nAppend(a, square(3))\nAppend(a, square(2) + square(1))'), N('output', 'a'), N('end')]), [SQUARE()]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(sq)).out, ['[9, 5]']);
  // a function handed a list can add to the caller's list
  var add = box('addTwice', [N('start', 'list, v'), N('process', 'Append(list, v)\nAppend(list, v)'), N('end', '')]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(withBoxes(chain([N('start'), N('process', 'x \u2190 [1]\naddTwice(x, 7)'), N('output', 'x'), N('end')]), [add]))).out, ['[1, 7, 7]']);
  var run = FLOW.start(chain([N('start'), N('process', 'a \u2190 []'), N('process', 'Append(a, 1)'), N('end')])); run.step(); run.step(); run.step();
  assert.deepStrictEqual(run.changed, ['a']);
  assert.ok(/Append changes a list and gives nothing back, so it goes on a line of its own/.test(bad('output', 'Append(a, 1)')));
  assert.ok(/Append changes a list and gives nothing back/.test(bad('process', 'x \u2190 Append(a, 1)')));
  assert.ok(/Append takes 2 values, but this hands it 1/.test(bad('process', 'Append(a)')));
  assert.ok(/Append needs a list first, like  Append\(scores, 90\) , but got a number \(5\)/.test(runOf([N('process', 'n \u2190 5\nAppend(n, 1)'), N('output', '1')])));
  assert.ok(/cannot be added to itself/.test(runOf([N('process', 'a \u2190 []\nAppend(a, a)'), N('output', '1')])));
  assert.ok(/holds at most 1000 items/.test(runOf([N('process', 'a \u2190 List(1000)\nAppend(a, 1)'), N('output', '1')])));
});
test('List(rows, cols) makes a grid whose rows are separate lists', function () {
  assert.deepStrictEqual(runOf([N('process', 'g \u2190 List(2, 3)\ng[0][1] \u2190 5\ng[1][2] \u2190 "x"'), N('output', 'g'), N('output', 'Size(g), Size(g[0])')]), ['[[_, 5, _], [_, _, "x"]]', '2 3']);
  assert.deepStrictEqual(runOf([N('output', 'List(0, 4)'), N('output', 'List(2, 0)'), N('output', 'List(2)')]), ['[]', '[[], []]', '[_, _]']);
  assert.ok(/List takes 1 or 2 values, but this hands it 3/.test(bad('output', 'List(1, 2, 3)')));
  assert.ok(/List takes 1 or 2 values, but this hands it none/.test(bad('output', 'List()')));
  assert.ok(/A grid holds at most 10000 places, but 200 rows of 100 is 20000/.test(runOf([N('output', 'List(200, 100)')])));
  assert.ok(/needs a whole number for how many columns, but got 2\.5/.test(runOf([N('output', 'List(2, 2.5)')])));
  assert.ok(/g\[0\]\[0\] has no value yet|has no value yet/.test(runOf([N('process', 'g \u2190 List(1, 1)'), N('output', 'g[0][0]')])));
});
test('ToUpper, ToLower, Find and Mid', function () {
  assert.deepStrictEqual(outs(['ToUpper("Hello, World 3")', 'tolower("HeLLo")', 'ToLower("Y") = "y"', 'Find("banana", "an")', 'Find("banana", "x")', 'Find("banana", "")', 'find("Hello", "h")', 'Find(ToLower("Hello"), "h")']),
    ['HELLO, WORLD 3', 'hello', 'true', '1', '-1', '0', '-1', '0']);
  assert.deepStrictEqual(outs(['Mid("flowchart", 4, 5)', 'Mid("flowchart", 0, 4)', 'Mid("abc", 1, 99)', 'Mid("abc", 3, 2) & "|"', 'Mid("abc", 0, 0) & "|"', 'mid("a,b", Find("a,b", ",") + 1, 1)']),
    ['chart', 'flow', 'bc', '|', '|', 'b']);
  assert.ok(/ToUpper needs text, but got a number/.test(outs(['ToUpper(5)'])));
  assert.ok(/Find looks inside a text\. To look for a value in a list/.test(runOf([N('process', 'a \u2190 [1, 2]'), N('output', 'Find(a, 2)')])));
  assert.ok(/Find needs text, but got a number/.test(outs(['Find("a1", 1)'])));
  assert.ok(/Mid: "abc" has no place 4 to start from \(places are counted from 0 to 3\)/.test(outs(['Mid("abc", 4, 1)'])));
  assert.ok(/Mid cannot take -1 characters/.test(outs(['Mid("abc", 0, -1)'])));
  assert.ok(/Mid takes 3 values, but this hands it 2/.test(bad('output', 'Mid("abc", 1)')));
  assert.ok(/ToLower works out a value/.test(bad('process', 'ToLower("A")')));
  // under C++ arithmetic the places must still be whole numbers
  assert.ok(/Mid needs a whole number for the place to start, but got 1\.0/.test(cppRun(['Mid("abc", 1.0, 1)']).out));
});

/* ---- tests of one function ---- */
test('runCase runs either kind of test, and a function test says how the call reads', function () {
  var big = box('largest', [N('start', 'items'), N('process', 'best \u2190 items[0]\ni \u2190 1'), N('decision', 'i < Size(items)'), N('decision', 'items[i] > best'), N('process', 'best \u2190 items[i]'), N('process', 'i \u2190 i + 1'), N('end', 'best')]);
  big.edges = [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 4 }, { from: 4, port: 0, to: 5 }, { from: 3, port: 1, to: 5 }, { from: 5, port: 0, to: 2 }, { from: 2, port: 1, to: 6 }];
  var pair = box('ends', [N('start', 'items'), N('end', '[items[0], items[Size(items) - 1]]')]);
  var quiet = box('quiet', [N('start', 'x'), N('output', 'x'), N('end', '')]);
  var c = withBoxes(chain([N('start'), N('input', 'n'), N('output', 'n + 1'), N('end')]), [big, pair, quiet, SQUARE()]);
  var r = FLOW.runCase(c, { fn: 'largest', given: ['[3, 9, 2]'], result: '9' });
  assert.strictEqual(r.pass, true); assert.strictEqual(r.fn, true); assert.strictEqual(r.call, 'largest([3, 9, 2])'); assert.strictEqual(r.wantText, '9'); assert.strictEqual(r.gotText, '9');
  r = FLOW.runCase(c, { fn: 'largest', given: ['["pear", "apple"]'], result: 'pear' });
  assert.strictEqual(r.pass, true); assert.strictEqual(r.call, 'largest(["pear", "apple"])'); assert.strictEqual(r.wantText, '"pear"');
  r = FLOW.runCase(c, { fn: 'largest', given: ['[3, 9, 2]'], result: '3' });
  assert.strictEqual(r.pass, false); assert.strictEqual(r.why, 'mismatch'); assert.strictEqual(r.gotText, '9');
  // a list as the result; a number is not the text of that number
  assert.strictEqual(FLOW.runCase(c, { fn: 'ends', given: ['[4, 5, 6]'], result: '[4, 6]' }).pass, true);
  assert.strictEqual(FLOW.runCase(c, { fn: 'ends', given: ['[4, 5, 6]'], result: '[4, 5]' }).pass, false);
  assert.strictEqual(FLOW.runCase(c, { fn: 'square', given: ['4'], result: '16' }).pass, true);
  assert.strictEqual(FLOW.runCase(c, { fn: 'square', given: ['4'], result: '"16"' }).pass, false);
  assert.strictEqual(FLOW.runCase(c, { fn: 'square', given: ['0.1'], result: '0.01' }).pass, true);        // within a hair
  // what can go wrong, each with its reason
  r = FLOW.runCase(c, { fn: 'smallest', given: ['[1]'], result: '1' });
  assert.strictEqual(r.why, 'blocked'); assert.strictEqual(r.problems[0].code, 'no-box');
  r = FLOW.runCase(c, { fn: 'square', given: ['1', '2'], result: '1' });
  assert.strictEqual(r.why, 'blocked'); assert.strictEqual(r.problems[0].code, 'givens');
  assert.strictEqual(FLOW.runCase(c, { fn: 'quiet', given: ['1'], result: '1' }).why, 'no-result');
  r = FLOW.runCase(c, { fn: 'largest', given: ['[]'], result: '1' });
  assert.strictEqual(r.why, 'error'); assert.ok(/the list is empty/.test(r.error.msg)); assert.strictEqual(r.error.box, 0);
  // a function name must match exactly, capitals included
  assert.strictEqual(FLOW.runCase(c, { fn: 'Largest', given: ['[1]'], result: '1' }).why, 'blocked');
  // the other kind of test still goes through the whole chart
  r = FLOW.runCase(c, { in: ['4'], out: ['5'] });
  assert.strictEqual(r.pass, true); assert.strictEqual(r.fn, undefined);
  // under C++ arithmetic the given values follow its rule: 7.0 is a decimal
  var half = withBoxes(chain([N('start'), N('end')]), [box('half', [N('start', 'n'), N('end', 'n / 2')])]);
  assert.strictEqual(FLOW.runCase(half, { fn: 'half', given: ['7'], result: '3' }, { cpp: true }).pass, true);
  assert.strictEqual(FLOW.runCase(half, { fn: 'half', given: ['7.0'], result: '3.5' }, { cpp: true }).pass, true);
  assert.strictEqual(FLOW.runCase(half, { fn: 'half', given: ['7'], result: '3.5' }).pass, true);
});
test('a function test can check what the list it was handed ends up as', function () {
  var fill = box('fillWith', [N('start', 'items, v'), N('process', 'i \u2190 0'), N('decision', 'i < Size(items)'), N('process', 'items[i] \u2190 v\ni \u2190 i + 1'), N('end', '')]);
  fill.edges = [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 2 }, { from: 2, port: 1, to: 4 }];
  var push = box('addAndCount', [N('start', 'n, items'), N('process', 'Append(items, n)'), N('end', 'Size(items)')]);
  var mark = box('mark', [N('start', 'grid, r, c'), N('process', 'grid[r][c] \u2190 "#"'), N('end', '')]);
  var c = withBoxes(chain([N('start'), N('end')]), [fill, push, mark, SQUARE()]);
  var r = FLOW.runCase(c, { fn: 'fillWith', given: ['[1, 2, 3]', '0'], result: '', after: '[0, 0, 0]' });
  assert.strictEqual(r.pass, true); assert.strictEqual(r.afterWantText, '[0, 0, 0]'); assert.strictEqual(r.afterText, '[0, 0, 0]'); assert.strictEqual(r.wantText, '');
  r = FLOW.runCase(c, { fn: 'fillWith', given: ['[1, 2, 3]', '0'], after: '[0, 0, 9]' });
  assert.strictEqual(r.pass, false); assert.strictEqual(r.why, 'after'); assert.strictEqual(r.afterText, '[0, 0, 0]');
  // both at once: what it returns and what it did; the list need not be the first value handed over
  assert.strictEqual(FLOW.runCase(c, { fn: 'addAndCount', given: ['7', '[1]'], result: '2', after: '[1, 7]' }).pass, true);
  assert.strictEqual(FLOW.runCase(c, { fn: 'addAndCount', given: ['7', '[1]'], result: '3', after: '[1, 7]' }).why, 'mismatch');
  assert.strictEqual(FLOW.runCase(c, { fn: 'addAndCount', given: ['7', '[1]'], result: '2', after: '[1]' }).why, 'after');
  // a grid
  assert.strictEqual(FLOW.runCase(c, { fn: 'mark', given: ['[[".", "."], [".", "."]]', '1', '0'], after: '[[".", "."], ["#", "."]]' }).pass, true);
  // a function that returns nothing, with nothing asked about a list, has nothing to check
  assert.strictEqual(FLOW.runCase(c, { fn: 'fillWith', given: ['[1]', '0'], result: '' }).why, 'no-result');
  assert.strictEqual(FLOW.runCase(c, { fn: 'square', given: ['3'], after: '[9]' }).why, 'no-list');
  // each run starts from the list as written: one test does not see another's changes
  assert.strictEqual(FLOW.runCase(c, { fn: 'addAndCount', given: ['7', '[1]'], result: '2' }).pass, true);
  assert.strictEqual(FLOW.runCase(c, { fn: 'addAndCount', given: ['7', '[1]'], result: '2' }).pass, true);
});
test('a function test can be stepped through: the run begins in the function', function () {
  var c = withBoxes(chain([N('start'), N('output', '"main"'), N('end')]), [SQUARE()]);
  var run = FLOW.startCase(c, { fn: 'square', given: ['5'], result: '25' }, { interactive: true });
  assert.strictEqual(run.entry, 0); assert.strictEqual(run.box, 0); assert.deepStrictEqual(run.vars.n === undefined ? Object.keys(run.vars).length : 1, 1);
  FLOW.finish(run);
  assert.strictEqual(run.status, 'done'); assert.strictEqual(run.result, 25); assert.deepStrictEqual(run.out, []);
  var whole = FLOW.startCase(c, { in: [], out: ['main'] }, { interactive: true });
  assert.strictEqual(whole.entry, null); assert.deepStrictEqual(FLOW.finish(whole).out, ['main']);
});
test('values written in a test: lists, and what cannot be read is left as text', function () {
  assert.deepStrictEqual(FLOW.readValue('[1, "a", true, [2]]'), [1, 'a', true, [2]]);
  assert.deepStrictEqual(FLOW.readValue(' [] '), []);
  assert.strictEqual(FLOW.readValue('[1, 2'), '[1, 2');
  assert.strictEqual(FLOW.readValue('[x]'), '[x]');                // a name has no value in a test
  assert.strictEqual(FLOW.readValue('[1] + [2]'), '[1] + [2]');
  assert.strictEqual(FLOW.readValue('5'), 5); assert.strictEqual(FLOW.readValue('"5"'), '5');
  assert.strictEqual(FLOW.show(FLOW.readValue('[1.0, 2]', true)), '[1.0, 2]');
  assert.strictEqual(FLOW.sameValue([1, [2, 'a']], [1, [2, 'a']]), true); assert.strictEqual(FLOW.sameValue([1, 2], [1, 2, 3]), false); assert.strictEqual(FLOW.sameValue(1, '1'), false);
});

/* ---- C++ arithmetic (opts.cpp) ---- */
function cppRun(nodes, inputs, off) {
  var r = FLOW.finish(FLOW.start(chain([N('start')].concat(nodes.map(function (x) { return typeof x === 'string' ? N('output', x) : x; })).concat([N('end')])), { inputs: inputs || [], cpp: !off }));
  return { out: r.status === 'done' ? r.out : 'ERROR: ' + (r.error ? r.error.msg : r.status), notes: r.notes, run: r };
}
test('C++ arithmetic: / between two whole numbers drops the fraction; a decimal on either side keeps it', function () {
  assert.deepStrictEqual(cppRun(['7 / 2', '7.0 / 2', '7 / 2.0', '7. / 2', '6 / 3', '-7 / 2', '1 / 2', '.5 * 4']).out, ['3', '3.5', '3.5', '3.5', '2', '-3', '0', '2']);
  // the same chart with the option off: one kind of number, exact division
  assert.deepStrictEqual(cppRun(['7 / 2', '7.0 / 2', '-7 / 2', '1 / 2'], [], true).out, ['3.5', '3.5', '-3.5', '0.5']);
  assert.deepStrictEqual(cppRun(['7 / 2'], [], true).notes, []);
});
test('C++ arithmetic: the kind travels with the value, which is the average bug and its fix', function () {
  var r = cppRun([N('input', 'sum, count'), N('process', 'avg \u2190 sum / count\ngood \u2190 sum * 1.0 / count\nalso \u2190 (sum + 0.0) / count'), 'avg, good, also'], ['7', '2']);
  assert.deepStrictEqual(r.out, ['3 3.5 3.5']);
  assert.strictEqual(r.notes.length, 1);
  assert.ok(/^7 \/ 2 gave 3, not 3\.5: both are whole numbers, so the fraction is dropped\./.test(r.notes[0]), r.notes[0]);
  // what is typed decides the kind too: 7.0 typed is a decimal
  assert.deepStrictEqual(cppRun([N('input', 'a, b'), 'a / 2, b / 2'], ['7.0', '7']).out, ['3.5 3']);
  // a note is given once, however often the same division happens, and never for an exact one
  var loop = { nodes: [N('start'), N('process', 'i \u2190 0'), N('decision', 'i < 3'), N('process', 'x \u2190 5 / 2\ny \u2190 4 / 2\ni \u2190 i + 1'), N('end')],
    edges: [{ from: 0, port: 0, to: 1 }, { from: 1, port: 0, to: 2 }, { from: 2, port: 0, to: 3 }, { from: 3, port: 0, to: 2 }, { from: 2, port: 1, to: 4 }] };
  assert.strictEqual(FLOW.finish(FLOW.start(loop, { cpp: true })).notes.length, 1);
});
test('C++ arithmetic: div and mod round toward zero', function () {
  assert.deepStrictEqual(cppRun(['-7 div 3', '-7 mod 3', '7 mod -3', '7 div 2', '7 mod 2', '7.5 mod 2', '-7 % 3', '7 // 2']).out, ['-2', '-1', '1', '3', '1', '1.5', '-1', '3']);
  assert.deepStrictEqual(cppRun(['-7 div 3', '-7 mod 3', '7 mod -3'], [], true).out, ['-3', '2', '-2']);
  assert.ok(/divide by zero/.test(cppRun(['1 / 0']).out)); assert.ok(/divide by zero/.test(cppRun(['1.0 / 0']).out)); assert.ok(/divide by zero/.test(cppRun(['5 mod 0']).out));
});
test('C++ arithmetic: which answers are decimals, and how they are shown', function () {
  // Output writes a decimal 7.0 as 7 (as C++ does); a list and the Variables panel show the point
  var r = cppRun([N('process', 'a \u2190 1 + 2.0\nb \u2190 3 * 2\nc \u2190 2 ^ 3\nd \u2190 Sqrt(16)\ne \u2190 Int(7.9)\nf \u2190 Abs(-2.0)\ng \u2190 Abs(-2)\nh \u2190 -4.0\nk \u2190 ToReal("3")\nm \u2190 ToInteger("3.9")\nn \u2190 Sgn(-2.5)'), 'a, b, c, d, e, f, g, h, k, m, n', '[a, b, c, d, e, f, g, h, k, m, n]']);
  assert.deepStrictEqual(r.out, ['3 6 8 4 7 2 2 -4 3 3 -1', '[3.0, 6, 8.0, 4.0, 7, 2.0, 2, -4.0, 3.0, 3, -1]']);
  assert.strictEqual(FLOW.show(r.run.vars.a), '3.0'); assert.strictEqual(FLOW.show(r.run.vars.b), '6'); assert.strictEqual(FLOW.fmt(r.run.vars.a), '3');
  assert.deepStrictEqual(cppRun(['2.5 + 1', '"x" & 2.0', 'ToString(2.0) & "!"', 'ToFixed(7 / 2, 2)', 'ToFixed(7.0 / 2, 2)', 'pi > 3 and pi < 4']).out, ['3.5', 'x2', '2!', '3.00', '3.50', 'true']);
  // so the way back to a whole number is Int( )
  assert.deepStrictEqual(cppRun(['Int(7.0 / 2) / 2', 'Int(9.99)']).out, ['1', '9']);
});
test('C++ arithmetic: comparing, and where only a whole number will do', function () {
  assert.deepStrictEqual(cppRun(['7 = 7.0', '7.0 != 7', '2.5 > 2', '3 <= 3.0']).out, ['true', 'false', 'true', 'true']);
  assert.ok(/Cannot compare a number \(2\.0\) with text/.test(cppRun(['2.0 = "2"']).out));
  assert.ok(/The place in a\[ \] must be a whole number, but got 1\.0\./.test(cppRun([N('process', 'a \u2190 [1, 2]'), 'a[1.0]']).out));
  assert.deepStrictEqual(cppRun([N('process', 'a \u2190 [1, 2]'), 'a[Int(1.0)]', 'a[3 / 2]']).out, ['2', '2']);
  assert.ok(/List needs a whole number for how many items, but got 3\.0\./.test(cppRun([N('process', 'a \u2190 List(3.0)'), '1']).out));
  assert.ok(/Char needs a whole number for the place, but got 0\.0\./.test(cppRun(['Char("hi", 0.0)']).out));
  assert.ok(/\+ needs two numbers or two pieces of text, but got a number and text/.test(cppRun(['2.0 + "a"']).out));
});
test('C++ arithmetic: functions, tests and the option not leaking', function () {
  var half = box('half', [N('start', 'n'), N('end', 'n / 2')]);
  var c = withBoxes(chain([N('start'), N('input', 'x'), N('output', 'half(x), half(x * 1.0), half(7)'), N('end')]), [half]);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['5'], cpp: true })).out, ['2 2.5 3']);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['5'] })).out, ['2.5 2.5 3.5']);
  assert.strictEqual(FLOW.runTest(c, { in: ['5'], out: ['2 2.5 3'] }, { cpp: true }).pass, true);
  assert.strictEqual(FLOW.runTest(c, { in: ['5'], out: ['2 2.5 3'] }).pass, false);
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'half', given: ['7'], result: '3' }, { cpp: true }).pass, true);
  assert.strictEqual(FLOW.runBoxTest(c, { box: 'half', given: ['7.0'], result: '3.5' }, { cpp: true }).pass, true);
  // a run with the option on, stepped part way, does not change one with it off
  var on = FLOW.start(c, { inputs: ['5'], cpp: true }); on.step(); on.step();
  assert.deepStrictEqual(FLOW.finish(FLOW.start(c, { inputs: ['5'] })).out, ['2.5 2.5 3.5']);
  assert.strictEqual(FLOW.evalExpr({ k: 'bin', op: '/', a: { k: 'val', v: 7 }, b: { k: 'val', v: 2 } }, {}), 3.5);
  assert.deepStrictEqual(FLOW.finish(on).out, ['2 2.5 3']);
  assert.strictEqual(FLOW.coerceInput('7.0'), 7); assert.strictEqual(FLOW.show(FLOW.coerceInput('7.0', true)), '7.0'); assert.strictEqual(FLOW.coerceInput('7', true), 7);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
