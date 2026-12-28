/* Tests for flow-md.js. Run with:  node flow-md.test.js */
'use strict';
var assert = require('assert');
var MD = require('./flow-md.js');
var BANK = require('./flow-bank.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; }
  catch (e) { failed++; console.log('FAIL ' + name + '\n  ' + (e && e.message)); }
}
var eq = assert.deepStrictEqual;

test('plain text is one paragraph', function () {
  eq(MD.parse('Print a greeting.'), [{ type: 'p', lines: [['Print a greeting.']] }]);
  eq(MD.parse(''), []);
});

test('line breaks are kept, a blank line starts a new paragraph', function () {
  eq(MD.parse('one\ntwo\n\nthree\r\nfour'), [
    { type: 'p', lines: [['one'], ['two']] },
    { type: 'p', lines: [['three'], ['four']] }]);
});

test('bold, italic and code', function () {
  eq(MD.inline('a **b** c *d* e `f*g`'), ['a ', { b: ['b'] }, ' c ', { i: ['d'] }, ' e ', { code: 'f*g' }]);
  eq(MD.inline('**bold with *italic* inside**'), [{ b: ['bold with ', { i: ['italic'] }, ' inside'] }]);
  eq(MD.inline('*(optional)*.'), [{ i: ['(optional)'] }, '.']);
});

test('arithmetic stars are not formatting', function () {
  eq(MD.inline('a * b * c'), ['a * b * c']);
  eq(MD.inline('a*b*c'), ['a*b*c']);
  eq(MD.inline('2 ** 3 ** 4'), ['2 ** 3 ** 4']);
  eq(MD.inline('area = w * h'), ['area = w * h']);
  eq(MD.inline('my name is ****'), ['my name is ****']);
  eq(MD.inline('"Hello, my name is ****" where **** is your name'), ['"Hello, my name is ****" where **** is your name']);
  eq(MD.inline('one * star and a lone ` tick'), ['one * star and a lone ` tick']);
});

test('underscores are left alone (they are in variable names)', function () {
  eq(MD.inline('use my_total_count and _x_'), ['use my_total_count and _x_']);
});

test('lists', function () {
  eq(MD.parse('Steps:\n- read **n**\n- write it\n\n1. first\n2) second'), [
    { type: 'p', lines: [['Steps:']] },
    { type: 'ul', items: [['read ', { b: ['n'] }], ['write it']] },
    { type: 'ol', items: [['first'], ['second']] }]);
  eq(MD.parse('* a\n* b'), [{ type: 'ul', items: [['a'], ['b']] }]);
  eq(MD.parse('-5 is negative\n3.14 is pi'), [{ type: 'p', lines: [['-5 is negative'], ['3.14 is pi']] }]);
});

test('a fenced block is kept exactly', function () {
  eq(MD.parse('Output:\n```\nHello **you**\n  indented\n\n```\nDone'), [
    { type: 'p', lines: [['Output:']] },
    { type: 'pre', text: 'Hello **you**\n  indented\n' },
    { type: 'p', lines: [['Done']] }]);
  eq(MD.parse('```\nnever closed'), [{ type: 'p', lines: [['```'], ['never closed']] }]);
});

test('links, images, headings and HTML stay as typed', function () {
  var s = '[x](http://e.example) ![i](a.png) <b onclick="x()">hi</b> <script>1</script>';
  eq(MD.parse(s), [{ type: 'p', lines: [[s]] }]);
  eq(MD.parse('# Title'), [{ type: 'p', lines: [['# Title']] }]);
});

test('plain() gives the words alone', function () {
  eq(MD.plain('Say **hi** to `x`\n- *one*\n- two'), 'Say hi to x\none\ntwo');
});

test('the built-in prompts read the same with and without formatting', function () {
  BANK.list.forEach(function (it) { var id = it.id;
    var p = BANK.get(id, "abc123");
    eq(MD.plain(p.text), p.text.replace(/\r\n?/g, '\n').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n'), id);
  });
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
