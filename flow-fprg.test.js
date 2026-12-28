/* Tests for flow-fprg.js. Run with:  node flow-fprg.test.js
   The programs below are written here in Flowgorithm's file layout; none is
   copied from anyone's file.                                                */
'use strict';
var assert = require('assert');
var FLOW = require('./flow-core.js');
var PACK = require('./flow-pack.js');
var FPRG = require('./flow-fprg.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n').join('\n      ')); }
}
function file(functions, title) {
  return '<?xml version="1.0"?>\r\n<flowgorithm fileversion="2.11">\r\n  <attributes>\r\n    <attribute name="name" value="' + (title || 'Test') + '"/>\r\n' +
    '    <attribute name="authors" value="someone"/>\r\n    <attribute name="saved" value="2026-12-18 10:00:00 AM"/>\r\n  </attributes>\r\n' + functions + '\r\n</flowgorithm>\r\n';
}
function main(body) { return '<function name="Main" type="None" variable="">\n<parameters/>\n<body>\n' + body + '\n</body>\n</function>'; }
function run(chart, inputs) { var r = FLOW.finish(FLOW.start(chart, { inputs: inputs || [] })); assert.strictEqual(r.status, 'done', r.error ? r.error.msg : JSON.stringify(r.problems)); return r.out; }
function overlaps(c) {      // no two shapes in the same place
  var seen = {}; c.nodes.forEach(function (n) { var k = n.x + ',' + n.y; assert.ok(!seen[k], 'two shapes at ' + k); seen[k] = 1; assert.ok(n.x >= 3 && n.y >= 1); });
}

var MAX3 = file(main(
  '<declare name="N1, N2, N3, MAX" type="Real" array="False" size=""/>\n<input variable="N1"/><input variable="N2"/><input variable="N3"/>\n' +
  '<if expression="N1&gt;N2"><then><assign variable="MAX" expression="N1"/></then><else><assign variable="MAX" expression="N2"/></else></if>\n' +
  '<if expression="N3 &gt; MAX"><then><assign variable="MAX" expression="N3"/></then><else/></if>\n' +
  '<output expression="&quot;Largest: &quot; &amp; MAX" newline="True"/>'), 'Maximum of 3 numbers');

test('a straight program with nested if/else becomes a chart that runs', function () {
  var r = FPRG.read(MAX3);
  assert.strictEqual(r.title, 'Maximum of 3 numbers');
  assert.deepStrictEqual(r.functions, ['Main']);
  assert.deepStrictEqual(r.chart.boxes, []);
  assert.deepStrictEqual(FLOW.check(r.chart), []);
  overlaps(r.chart);
  assert.deepStrictEqual(run(r.chart, ['3', '9', '4']), ['Largest: 9']);
  assert.deepStrictEqual(run(r.chart, ['12', '5', '7']), ['Largest: 12']);
  assert.deepStrictEqual(run(r.chart, ['1', '2', '8']), ['Largest: 8']);
  assert.strictEqual(r.chart.nodes.filter(function (n) { return n.kind === 'decision'; }).length, 2);
  assert.ok(r.notes.some(function (n) { return /Declare shapes were left out/.test(n); }), r.notes.join('|'));
  assert.strictEqual(r.chart.nodes[0].kind, 'start'); assert.strictEqual(r.chart.nodes[r.chart.nodes.length - 1].kind, 'end');
});

test('while, for (up and down) and do loops', function () {
  var w = FPRG.read(file(main('<input variable="n"/><while expression="n &gt; 0"><output expression="n" newline="True"/><assign variable="n" expression="n - 1"/></while><output expression="&quot;Liftoff!&quot;" newline="True"/>')));
  assert.deepStrictEqual(FLOW.check(w.chart), []); overlaps(w.chart);
  assert.deepStrictEqual(run(w.chart, ['3']), ['3', '2', '1', 'Liftoff!']);
  assert.deepStrictEqual(run(w.chart, ['0']), ['Liftoff!']);

  var f = FPRG.read(file(main('<input variable="n"/><assign variable="total" expression="0"/><for variable="i" start="1" end="n" direction="inc" step="1"><assign variable="total" expression="total + i"/></for><output expression="total" newline="True"/>')));
  assert.deepStrictEqual(FLOW.check(f.chart), []); overlaps(f.chart);
  assert.deepStrictEqual(run(f.chart, ['5']), ['15']);
  assert.deepStrictEqual(run(f.chart, ['0']), ['0']);

  var down = FPRG.read(file(main('<for variable="k" start="6" end="2" direction="dec" step="2"><output expression="k" newline="True"/></for>')));
  assert.deepStrictEqual(FLOW.check(down.chart), []);
  assert.deepStrictEqual(run(down.chart), ['6', '4', '2']);
  var neg = FPRG.read(file(main('<for variable="k" start="3" end="1" step="-1"><output expression="k" newline="True"/></for>')));
  assert.deepStrictEqual(run(neg.chart), ['3', '2', '1']);

  var d = FPRG.read(file(main('<assign variable="n" expression="0"/><do expression="n &lt; 3"><assign variable="n" expression="n + 1"/><output expression="n" newline="True"/></do>')));
  assert.deepStrictEqual(FLOW.check(d.chart), []); overlaps(d.chart);
  assert.deepStrictEqual(run(d.chart), ['1', '2', '3']);
});

test('loops inside loops and ifs inside loops keep their shapes apart', function () {
  var body = '<for variable="i" start="1" end="3" step="1"><for variable="j" start="1" end="2" step="1">' +
    '<if expression="(i + j) mod 2 == 0"><then><output expression="i &amp; &quot;,&quot; &amp; j" newline="True"/></then><else><assign variable="skip" expression="1"/></else></if>' +
    '</for><while expression="false"><more/></while></for>';
  var r = FPRG.read(file(main(body)));
  overlaps(r.chart);
  assert.deepStrictEqual(FLOW.check(r.chart).map(function (p) { return p.code; }), ['empty']);          // the empty while got an empty Process to fill in
  assert.ok(r.notes.some(function (n) { return /empty loop/.test(n); }));
  r.chart.nodes.forEach(function (n) { if (n.kind === 'process' && !n.text) n.text = 'skip ← 0'; });
  assert.deepStrictEqual(run(r.chart), ['1,1', '2,2', '3,1']);
});

test('other functions become boxes: parameters are givens, the return variable is the result', function () {
  var fns = main('<input variable="a"/><input variable="b"/><output expression="&quot;Larger: &quot; &amp; Larger(a, b)" newline="True"/><call expression="Show(a + b)"/>') +
    '<function name="Larger" type="Integer" variable="m"><parameters><parameter name="x" type="Integer" array="False"/><parameter name="y" type="Integer" array="False"/></parameters>' +
    '<body><declare name="m" type="Integer" array="False" size=""/><if expression="x &gt;= y"><then><assign variable="m" expression="x"/></then><else><assign variable="m" expression="y"/></else></if></body></function>' +
    '<function name="Show" type="None" variable=""><parameters><parameter name="v" type="Integer" array="False"/></parameters><body><output expression="&quot;Sum: &quot; &amp; v" newline="True"/></body></function>';
  var r = FPRG.read(file(fns));
  assert.deepStrictEqual(r.functions, ['Main', 'Larger', 'Show']);
  assert.strictEqual(r.chart.boxes[0].name, 'Larger'); assert.strictEqual(r.chart.boxes[0].nodes[0].text, 'x, y');
  assert.strictEqual(r.chart.boxes[0].nodes[r.chart.boxes[0].nodes.length - 1].text, 'm');
  assert.strictEqual(r.chart.boxes[1].nodes[0].text, 'v'); assert.strictEqual(r.chart.boxes[1].nodes[r.chart.boxes[1].nodes.length - 1].text, '');
  assert.deepStrictEqual(FLOW.check(r.chart), []);
  assert.deepStrictEqual(run(r.chart, ['4', '9']), ['Larger: 9', 'Sum: 13']);
  assert.ok(FLOW.runBoxTest(r.chart, { box: 'Larger', given: ['7', '2'], result: '7' }).pass);
  assert.ok(PACK.programToText(r.chart).length < 600);      // and it is small enough to ride in a link
});

test('what the dojo does not have is left out and reported, never guessed', function () {
  var r = FPRG.read(file(main('<declare name="A" type="Integer" array="True" size="10"/><comment text="hello"/><turn angle="90"/><output expression="&quot;x&quot;" newline="False"/><output expression="Random(6) + 1" newline="True"/><breakpoint/>')));
  assert.strictEqual(r.chart.nodes.length, 5);                      // Start, the list's Process, two Outputs, End
  assert.strictEqual(r.chart.nodes[1].text, 'A ← List(10)');
  assert.ok(r.notes.some(function (n) { return /became a Process that makes a list/.test(n); }));
  assert.ok(r.notes.some(function (n) { return /“turn” shape/.test(n); }));
  assert.ok(!r.notes.some(function (n) { return /breakpoint/.test(n); }));      // a breakpoint is dropped without comment
  assert.ok(r.notes.some(function (n) { return /not to end its line/.test(n); }));
  // Flowgorithm's built-in functions come through as written and run
  assert.strictEqual(FLOW.check(r.chart).length, 0);
  // a function it does not have is caught by the ordinary checks
  var p = FLOW.check(FPRG.read(file(main('<output expression="Split(s)" newline="True"/>'))).chart);
  assert.strictEqual(p.length, 1); assert.ok(/There is no function called Split in this chart/.test(p[0].msg));
  // a call written without its brackets is given them
  var bare = FPRG.read(file(main('<call expression="Greet"/>') + '<function name="Greet" type="None" variable=""><parameters/><body><output expression="1" newline="True"/></body></function>'));
  assert.strictEqual(bare.chart.nodes[1].text, 'Greet()'); assert.strictEqual(FLOW.check(bare.chart).length, 0);
  // several of the same note are counted, not repeated
  var many = FPRG.read(file(main('<declare name="a" type="Integer" array="False" size=""/><declare name="b" type="Integer" array="False" size=""/><assign variable="a" expression="1"/>')));
  assert.deepStrictEqual(many.notes, ['Declare shapes were left out: here a variable is created the first time it is set. (2 times)']);
});

test('arrays come in as lists and run', function () {
  var body = '<declare name="w, v" type="Integer" array="True" size="n"/><declare name="i" type="Integer" array="False" size=""/>' +
    '<for variable="i" start="0" end="Size(w) - 1" direction="inc" step="1"><assign variable="w[i]" expression="i * i"/></for>' +
    '<input variable="v[0]"/><call expression="Bump(w, 2)"/><output expression="w[2] &amp; &quot; &quot; &amp; v[0] &amp; &quot; &quot; &amp; Total(w)" newline="True"/>';
  var fns = '<function name="Main" type="None" variable=""><parameters/><body><declare name="n" type="Integer" array="False" size=""/><assign variable="n" expression="4"/>' + body + '</body></function>' +
    '<function name="Bump" type="None" variable=""><parameters><parameter name="a" type="Integer" array="True"/><parameter name="k" type="Integer" array="False"/></parameters><body><assign variable="a[k]" expression="a[k] + 100"/></body></function>' +
    '<function name="Total" type="Integer" variable="t"><parameters><parameter name="a" type="Integer" array="True"/></parameters><body><assign variable="t" expression="0"/><for variable="j" start="0" end="Size(a) - 1" direction="inc" step="1"><assign variable="t" expression="t + a[j]"/></for></body></function>';
  var r = FPRG.read(file(fns));
  assert.strictEqual(r.chart.nodes[2].text, 'w ← List(n)\nv ← List(n)');
  assert.deepStrictEqual(FLOW.check(r.chart), []);
  // the function changed the caller's list, as in Flowgorithm: 0 + 1 + 104 + 9
  assert.deepStrictEqual(FLOW.finish(FLOW.start(r.chart, { inputs: ['7'] })).out, ['104 7 114']);
  // the oldest files declare an array as variables="name[size]"
  var old = FPRG.read(file(main('<declare variables="x[3]" type="Integer"/><assign variable="x[1]" expression="5"/><output expression="x[1]"/>')));
  assert.strictEqual(old.chart.nodes[1].text, 'x ← List(3)');
  assert.deepStrictEqual(FLOW.finish(FLOW.start(old.chart)).out, ['5']);
});

test('names that differ only in capitals are given one spelling, as Flowgorithm reads them', function () {
  var fns = '<function name="Main" type="None" variable=""><parameters/><body>' +
    '<declare name="Total, count" type="Integer" array="False" size=""/><assign variable="total" expression="0"/>' +
    '<for variable="COUNT" start="1" end="3" direction="inc" step="1"><assign variable="TOTAL" expression="total + Count"/></for>' +
    '<output expression="&quot;total and Count: &quot; &amp; TOTAL &amp; tostring(count) &amp; (Not False)" newline="True"/>' +
    '<call expression="SHOW(total)"/><output expression="Twice(PI) &gt; 6 AND true" newline="True"/></body></function>' +
    '<function name="Show" type="None" variable=""><parameters><parameter name="Value" type="Integer" array="False"/></parameters><body><output expression="value" newline="True"/></body></function>' +
    '<function name="twice" type="Real" variable="Result"><parameters><parameter name="x" type="Real" array="False"/></parameters><body><assign variable="result" expression="X * 2"/></body></function>';
  var r = FPRG.read(file(fns)), texts = r.chart.nodes.map(function (n) { return n.text; });
  assert.strictEqual(texts[1], 'Total \u2190 0');                                   // the Declare's spelling wins
  assert.strictEqual(texts[2], 'count \u2190 1');
  assert.strictEqual(texts[4], 'Total \u2190 Total + count');
  assert.strictEqual(texts[6], '"total and Count: " & Total & tostring(count) & (Not False)');   // text in quotes, built-ins and the notation's words are untouched
  assert.strictEqual(texts[7], 'Show(Total)');                                       // a call takes the function's own spelling
  assert.strictEqual(texts[8], 'twice(PI) > 6 AND true');
  assert.strictEqual(r.chart.boxes[0].nodes[0].text, 'Value'); assert.strictEqual(r.chart.boxes[0].nodes[1].text, 'Value');
  assert.strictEqual(r.chart.boxes[1].nodes[1].text, 'Result \u2190 x * 2'); assert.strictEqual(r.chart.boxes[1].nodes[2].text, 'Result');
  assert.deepStrictEqual(FLOW.check(r.chart), []);
  assert.deepStrictEqual(FLOW.finish(FLOW.start(r.chart)).out, ['total and Count: 64true', '6', 'true']);
});

test('Flowgorithm\u2019s types are kept where they change the answer: Integer drops the fraction, String input stays text', function () {
  var fns = '<function name="Main" type="None" variable=""><parameters/><body>' +
    '<declare name="half, n, k" type="Integer" array="False" size=""/><declare name="r" type="Real" array="False" size=""/><declare name="choice" type="String" array="False" size=""/><declare name="w" type="Integer" array="True" size="2"/>' +
    '<input variable="n"/><input variable="choice"/>' +
    '<assign variable="half" expression="n / 2"/><assign variable="r" expression="n / 2"/><assign variable="k" expression="n + 1"/><assign variable="k" expression="k * r"/>' +
    '<assign variable="w[0]" expression="Sqrt(n)"/><assign variable="w[1]" expression="Avg(n, 2)"/><assign variable="k" expression="Twice(k) + Len(&quot;a/b 1.5&quot;)"/>' +
    '<if expression="choice == &quot;7&quot;"><then><output expression="half &amp; &quot; &quot; &amp; r &amp; &quot; &quot; &amp; w[0] &amp; &quot; &quot; &amp; w[1] &amp; &quot; &quot; &amp; k" newline="True"/></then><else/></if></body></function>' +
    '<function name="Avg" type="Real" variable="m"><parameters><parameter name="a" type="Integer" array="False"/><parameter name="b" type="Integer" array="False"/></parameters><body><assign variable="m" expression="(a + b) / 2"/></body></function>' +
    '<function name="Twice" type="Integer" variable="t"><parameters><parameter name="a" type="Integer" array="False"/></parameters><body><assign variable="t" expression="a * 2"/></body></function>';
  var r = FPRG.read(file(fns)), texts = r.chart.nodes.map(function (n) { return n.text; });
  assert.deepStrictEqual(texts.slice(1, 12), ['w \u2190 List(2)', 'n', 'choice', 'choice \u2190 ToString(choice)', 'half \u2190 Int(n / 2)', 'r \u2190 n / 2', 'k \u2190 n + 1', 'k \u2190 Int(k * r)',
    'w[0] \u2190 Int(Sqrt(n))', 'w[1] \u2190 Int(Avg(n, 2))', 'k \u2190 Twice(k) + Len("a/b 1.5")']);
  assert.strictEqual(r.chart.boxes[0].nodes[1].text, 'm \u2190 (a + b) / 2');      // a Real is left alone
  assert.ok(r.notes.some(function (n) { return /wrapped in Int\( \)/.test(n); }) && r.notes.some(function (n) { return /ToString\( \)/.test(n); }));
  assert.deepStrictEqual(FLOW.check(r.chart), []);
  // 7 typed into the String variable is the text "7"; 7 / 2 in an Integer is 3
  assert.deepStrictEqual(FLOW.finish(FLOW.start(r.chart, { inputs: ['7', '7'] })).out, ['3 3.5 2 4 63']);
});

test('expressions come through unchanged: entities, line breaks, spellings', function () {
  var r = FPRG.read(file(main('<assign variable="ok" expression="n &gt; 0&#13;&#10;   &amp;&amp; (c == &quot;y&quot; || c == &apos;Y&apos;)"/><if expression="not ok and x &lt;&gt; 3"><then/><else/></if>')));
  assert.strictEqual(r.chart.nodes[1].text, 'ok ← n > 0 && (c == "y" || c == \'Y\')');
  assert.strictEqual(r.chart.nodes[2].text, 'not ok and x <> 3');
  assert.ok(FLOW.parseNode('process', r.chart.nodes[1].text).ok);
  assert.ok(FLOW.parseNode('decision', r.chart.nodes[2].text).ok);
});

test('files that are not Flowgorithm programs are refused with a plain message', function () {
  function refused(text, re) { try { FPRG.read(text); } catch (e) { assert.ok(e instanceof FPRG.FprgError, String(e)); assert.ok(re.test(e.message), e.message); return; } assert.fail('should have been refused'); }
  refused('', /not a well-formed XML file/);
  refused('hello', /not a well-formed XML file/);
  refused('<html><body>hi</body></html>', /not a Flowgorithm file/);
  refused('<flowgorithm fileversion="2.11"><attributes/></flowgorithm>', /holds no program/);
  refused('<flowgorithm><function name="Main"><body><if expression="x"></body></function></flowgorithm>', /not a well-formed XML file/);
  refused('<flowgorithm><function name="Main">', /not a well-formed XML file/);
  refused('<flowgorithm></flowgorithm><flowgorithm></flowgorithm>', /not a well-formed XML file/);
  // a program with no function called Main: the first function is taken as the chart
  var r = FPRG.read('<flowgorithm><function name="Begin" type="None" variable=""><parameters/><body><output expression="1" newline="True"/></body></function></flowgorithm>');
  assert.deepStrictEqual(r.functions, ['Begin']); assert.deepStrictEqual(run(r.chart), ['1']);
  // comments and a doctype in the file are skipped
  assert.deepStrictEqual(run(FPRG.read('<?xml version="1.0"?><!-- saved --><flowgorithm fileversion="4.2"><!-- x --><function name="Main" type="None" variable=""><parameters/><body><output expression="2" newline="True"/></body></function></flowgorithm>').chart), ['2']);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
