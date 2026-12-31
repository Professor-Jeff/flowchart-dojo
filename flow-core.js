/* flow-core.js: the Flow Chart Dojo's notation and runner. No page code here:
   it reads the text inside each shape, checks a chart, and steps through it.
   Works in the page (window.FLOW) and under node (module.exports) for tests.

   A chart is { nodes: [{ kind, text }], edges: [{ from, port, to }] }.
   kind: 'start' | 'end' | 'input' | 'output' | 'process' | 'decision'.
   port: 0 for the only arrow out (or a Decision's yes), 1 for a Decision's no.

   A chart may also carry function boxes: chart.boxes = [{ name, desc, nodes,
   edges }]. A box is a small chart of its own. Its Start lists its givens
   ("a, b") and its End says its one result ("a + b"), or nothing. A box is
   called by name where a value can go, max3(x, y, z), or, when it gives
   nothing back, as a line of its own in a Process. Its variables are its own. */
(function (root) {
'use strict';

var STEP_LIMIT = 10000, DEPTH_LIMIT = 200;      // DEPTH_LIMIT: how many calls may be waiting on one another
var PORTS = { start: 1, end: 0, input: 1, output: 1, process: 1, decision: 2 };

function FlowError(msg) { this.message = msg; }
function fail(msg) { throw new FlowError(msg); }

/* ================= reading the text into tokens ================= */
var WORDS = { 'true': ['bool', true], 'false': ['bool', false], 'and': ['op', 'and'], 'or': ['op', 'or'],
  'not': ['op', 'not'], 'div': ['op', 'div'], 'mod': ['op', 'mod'] };
var TWO = { '<=': '<=', '>=': '>=', '==': '==', '!=': '!=', '<>': '!=', '&&': 'and', '||': 'or', '//': 'div', '**': '^' };
var ONE = { '+': '+', '-': '-', '*': '*', '/': '/', '(': '(', ')': ')', ',': ',', '<': '<', '>': '>', '=': '=',
  '!': '!', '%': 'mod', '&': '&', '←': '<-', '≠': '!=', '≤': '<=', '≥': '>=', '×': '*', '÷': '/',
  '^': '^', '↑': '^', '¬': '!', '∧': 'and', '∨': 'or', '[': '[', ']': ']' };
var NAME_RE = /^[\p{L}_][\p{L}\p{N}_]*/u;      // a name: a letter (of any alphabet) or _, then letters, digits and _

function tokenize(src) {
  // curly quotes (tablets type them) count as straight ones
  src = src.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  var toks = [], i = 0, n = src.length, m;
  function push(t, v, len) { toks.push({ t: t, v: v, pos: i, end: i + len }); i += len; }
  while (i < n) {
    var c = src[i], rest = src.slice(i);
    if (/\s/.test(c)) { i++; continue; }
    if ((m = /^(\d+\.?\d*|\.\d+)/.exec(rest))) {
      if (NAME_RE.test(src.slice(i + m[0].length))) fail('A name cannot start with a digit.');
      push('num', Number(m[0]), m[0].length); if (m[0].indexOf('.') >= 0) toks[toks.length - 1].d = true; continue;      // d: written with a decimal point
    }
    if (c === '"' || c === "'") {
      var j = src.indexOf(c, i + 1);
      if (j < 0) fail('This text is missing its closing quote.');
      push('str', src.slice(i + 1, j), j - i + 1); continue;
    }
    if ((m = NAME_RE.exec(rest))) {
      var w = WORDS[m[0].toLowerCase()];
      if (w) push(w[0], w[1], m[0].length); else push('id', m[0], m[0].length);
      continue;
    }
    if (TWO[rest.slice(0, 2)]) { push('op', TWO[rest.slice(0, 2)], 2); continue; }
    if (ONE[c]) { push('op', ONE[c], 1); continue; }
    if (c === ';') fail('No semicolons needed. Put each step on its own line.');
    fail('The character ' + c + ' is not part of the notation.');
  }
  toks.push({ t: 'end', v: null, pos: n, end: n });
  return toks;
}

/* ================= expressions ================= */
/* eqOk: whether a single = means "equals" here (yes everywhere except the
   right-hand side of an assignment, where it would read as a second assignment) */
/* boxes: the boxes that may be called, as { name: { index, givens (how many, or null if its Start cannot be read), result (does it give one back) } } */
function Parser(toks, eqOk, boxes) { this.toks = toks; this.i = 0; this.eqOk = eqOk; this.boxes = boxes || null; this.top = false; }
Parser.prototype.peek = function () { return this.toks[this.i]; };
Parser.prototype.isOp = function (v) { var t = this.toks[this.i]; return t.t === 'op' && t.v === v; };
Parser.prototype.take = function (v) { if (this.isOp(v)) { this.i++; return true; } return false; };
Parser.prototype.atEnd = function () { return this.toks[this.i].t === 'end'; };
Parser.prototype.show = function () {
  var t = this.peek();
  return t.t === 'end' ? 'the end' : t.t === 'str' ? '"' + t.v + '"' : t.v === '<-' ? '←' : String(t.v);
};
Parser.prototype.expr = function () {
  var a = this.and();
  while (this.take('or')) a = { k: 'bin', op: 'or', a: a, b: this.and() };
  return a;
};
Parser.prototype.and = function () {
  var a = this.not();
  while (this.take('and')) a = { k: 'bin', op: 'and', a: a, b: this.not() };
  return a;
};
Parser.prototype.not = function () {
  if (this.take('not')) return { k: 'un', op: 'not', a: this.not() };
  return this.cmp();
};
var CMP = { '=': '==', '==': '==', '!=': '!=', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };
Parser.prototype.cmpOp = function () {
  var t = this.peek();
  if (t.t !== 'op' || !CMP[t.v]) return null;
  if (t.v === '=' && !this.eqOk) fail('Use == to compare inside a Process box. A single = sets a value.');
  this.i++; return CMP[t.v];
};
Parser.prototype.cmp = function () {
  var a = this.cat(), op = this.cmpOp();
  if (!op) return a;
  a = { k: 'bin', op: op, a: a, b: this.cat() };
  var t = this.peek();
  if (t.t === 'op' && CMP[t.v]) fail('Compare two things at a time. Join comparisons with "and".');
  return a;
};
/* & joins any two values as text. It is worked out after + and -, so  "Total: " & a + b  joins the sum. */
Parser.prototype.cat = function () {
  var a = this.add();
  while (this.take('&')) a = { k: 'bin', op: '&', a: a, b: this.add() };
  return a;
};
Parser.prototype.add = function () {
  var a = this.mul();
  for (;;) {
    if (this.take('+')) a = { k: 'bin', op: '+', a: a, b: this.mul() };
    else if (this.take('-')) a = { k: 'bin', op: '-', a: a, b: this.mul() };
    else return a;
  }
};
Parser.prototype.mul = function () {
  var a = this.pow();
  for (;;) {
    var t = this.peek();
    if (t.t === 'op' && (t.v === '*' || t.v === '/' || t.v === 'div' || t.v === 'mod')) { this.i++; a = { k: 'bin', op: t.v, a: a, b: this.pow() }; }
    else return a;
  }
};
/* ^ is "to the power of". Mathematics, Python and Flowgorithm do not agree on what  -2 ^ 2  and  2 ^ 3 ^ 2  mean,
   so neither is guessed at: both ask for brackets. A minus after the ^ is fine:  2 ^ -1                          */
Parser.prototype.pow = function () {
  var signed = this.isOp('-') || this.isOp('+'), a = this.unary();
  if (!this.take('^')) return a;
  if (signed) fail('Put brackets round the part that is raised to a power, like  (-2) ^ 2  or  -(2 ^ 2)');
  a = { k: 'bin', op: '^', a: a, b: this.unary() };
  if (this.isOp('^')) fail('Use brackets when one power follows another, like  (2 ^ 3) ^ 2  or  2 ^ (3 ^ 2)');
  return a;
};
Parser.prototype.unary = function () {
  if (this.take('-')) return { k: 'un', op: 'neg', a: this.unary() };
  if (this.take('+')) return this.unary();
  if (this.take('!')) return { k: 'un', op: 'not', a: this.unary() };
  return this.primary();
};
/* a value, then any number of [place] after it:  scores[i]  grid[r][c]  */
Parser.prototype.primary = function () {
  var a = this.atom();
  while (this.isOp('[')) {
    var from = this.peek().pos;
    this.i++;
    if (this.isOp(']')) fail('Say which item between the [ ], like  scores[0]');
    var ix = this.expr();
    if (this.isOp(',')) fail('One place at a time between [ ], like  grid[r][c]');
    if (!this.take(']')) fail('A [ is missing its closing ].');
    a = { k: 'idx', a: a, i: ix, pos: from };
  }
  return a;
};
Parser.prototype.atom = function () {
  var t = this.peek();
  if (t.t === 'num' && t.d) { this.i++; return { k: 'val', v: t.v, d: true }; }
  if (t.t === 'num' || t.t === 'str' || t.t === 'bool') { this.i++; return { k: 'val', v: t.v }; }
  if (t.t === 'id') {
    this.i++;
    if (this.isOp('(')) return this.call(t.v);
    return { k: 'var', n: t.v };
  }
  if (this.take('(')) {
    var e = this.expr();
    if (!this.take(')')) fail('A ( is missing its closing ).');
    return e;
  }
  if (this.take('[')) {                           // a list written out: [3, 1, 2]
    var items = [];
    if (!this.take(']')) {
      do { items.push(this.expr()); } while (this.take(','));
      if (!this.take(']')) fail('A [ is missing its closing ].');
    }
    if (items.length > LIST_MAX) fail('A list holds at most ' + LIST_MAX + ' items.');
    return { k: 'list', items: items };
  }
  if (t.t === 'end') fail('Something is missing at the end.');
  if (t.t === 'op' && t.v === ']') fail('There is a ] with no matching [.');
  fail('Did not expect ' + this.show() + ' here.');
};
function hasBox(boxes, name) { return !!boxes && Object.prototype.hasOwnProperty.call(boxes, name); }
/* Names a chart makes up (its variables and its functions) must be spelled the same way every time, capitals included,
   as in Python and C++. What the notation supplies (and, mod, Sqrt) is read in any capitals.
   nearName: the name in `names` that differs from `name` only in capitals, or null. */
function nearName(names, name) {
  var low = name.toLowerCase();
  for (var i = 0; i < names.length; i++) if (names[i] !== name && names[i].toLowerCase() === low) return names[i];
  return null;
}
var CAPITALS = ' Capitals matter.';
function boxNamed(boxes, name) { return hasBox(boxes, name) ? name : null; }
function noBox(boxes, name) {
  var near = boxes ? nearName(Object.keys(boxes), name) : null;
  if (near) fail('There is no function called ' + name + '. Did you mean ' + near + '?' + CAPITALS);
  fail('There is no function called ' + name + ' in this chart, and it is not one of the built-in ones.');
}

/* ================= built-in functions =================
   The ones Flowgorithm has, under the same names, so a chart brought in from
   it runs. Names are read in any mix of capitals. A function of the chart's
   own with the same name is used instead. n: how many values each takes.    */
var rand = Math.random, LIST_MAX = 1000, GRID_MAX = 10000;      // LIST_MAX: the most items a list can hold

/* ================= C++ arithmetic (an option of the run: opts.cpp) =================
   Without it there is one kind of number and / is exact, as in Python 3. With it there are two kinds, told apart by how
   a number is written: 7 is a whole number and 7.0 is a decimal one. Then, as in C++:
     /  between two whole numbers drops the fraction (7 / 2 is 3); with a decimal on either side it is exact
     div and mod round toward zero, so -7 div 3 is -2 and -7 mod 3 is -1
     + - * give a decimal if either side is one; ^ and the maths functions (Sqrt, Sin, Ln) always give a decimal
   A decimal number is a Dec; a whole number stays a plain JavaScript number, so nothing changes when the option is off
   (CPP is false and no Dec is ever made). CPP and NOTES are set for the length of one step of a run, never longer. */
var CPP = false, NOTES = null;
function Dec(v) { this.v = v; }
function isNum(v) { return typeof v === 'number' || v instanceof Dec; }
function nv(v) { return v instanceof Dec ? v.v : v; }
function isDec(v) { return v instanceof Dec; }
function R(x, dec) { return CPP && dec ? new Dec(x) : x; }
function noteOnce(text) { if (NOTES && NOTES.length < 6 && NOTES.indexOf(text) < 0) NOTES.push(text); }
function isList(v) { return Array.isArray(v); }
function needNum(v, f) { if (!isNum(v)) fail(f + ' needs a number, but got ' + kindOf(v) + ' (' + show(v) + ').'); return nv(v); }
function needText(v, f) { if (typeof v !== 'string') fail(f + ' needs text, but got ' + kindOf(v) + ' (' + show(v) + ').'); return v; }
function needWhole(v, f, what) { var x = needNum(v, f); if (isDec(v) || !Number.isInteger(x)) fail(f + ' needs a whole number for ' + what + ', but got ' + show(v) + '.'); return x; }
function toNumber(v, f) {
  if (isNum(v)) return nv(v);
  var t = needText(v, f).trim().replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) fail(f + ' cannot read "' + v + '" as a number.');
  return Number(t);
}
/* kind: what the answer is under C++ arithmetic: 'dec' always a decimal (the default), 'same' as what it was given, 'whole' */
function maths(f, fn, ok, why, kind) {
  return { n: 1, fn: function (a) {
    var x = needNum(a[0], f);
    if (ok && !ok(x)) fail(f + ' ' + why + ', but got ' + show(a[0]) + '.');
    return R(finite(fn(x)), kind === 'whole' ? false : kind === 'same' ? isDec(a[0]) : true);
  } };
}
var BUILTIN = {
  abs: maths('Abs', Math.abs, null, '', 'same'), sgn: maths('Sgn', function (x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }, null, '', 'whole'),
  int: maths('Int', function (x) { return Math.trunc(x) + 0; }, null, '', 'whole'),
  sqrt: maths('Sqrt', Math.sqrt, function (x) { return x >= 0; }, 'needs a number that is not negative'),
  sin: maths('Sin', Math.sin), cos: maths('Cos', Math.cos), tan: maths('Tan', Math.tan),
  arcsin: maths('ArcSin', Math.asin, function (x) { return x >= -1 && x <= 1; }, 'needs a number from -1 to 1'),
  arccos: maths('ArcCos', Math.acos, function (x) { return x >= -1 && x <= 1; }, 'needs a number from -1 to 1'),
  arctan: maths('ArcTan', Math.atan),
  ln: maths('Ln', Math.log, function (x) { return x > 0; }, 'needs a number above zero'),
  log: maths('Log', Math.log, function (x) { return x > 0; }, 'needs a number above zero'),
  log10: maths('Log10', Math.log10, function (x) { return x > 0; }, 'needs a number above zero'),
  len: { n: 1, fn: function (a) { return isList(a[0]) ? a[0].length : needText(a[0], 'Len').length; } },
  size: { n: 1, fn: function (a) { if (!isList(a[0])) fail('Size needs a list, but got ' + kindOf(a[0]) + ' (' + show(a[0]) + ').'); return a[0].length; } },
  /* List(n): n empty places. List(rows, cols): a grid, a list of `rows` lists of `cols` places, reached as grid[r][c].
     Each row is a list of its own: setting one cell never changes another row. */
  list: { n: 1, n2: 2, fn: function (a) {
    var n = needWhole(a[0], 'List', a.length === 2 ? 'how many rows' : 'how many items');
    if (n < 0 || n > LIST_MAX) fail('List makes a list of 0 to ' + LIST_MAX + ' items, but was asked for ' + n + '.');
    if (a.length === 1) return new Array(n).fill(undefined);
    var cols = needWhole(a[1], 'List', 'how many columns'), rows = [];
    if (cols < 0 || cols > LIST_MAX) fail('List makes rows of 0 to ' + LIST_MAX + ' items, but was asked for ' + cols + '.');
    if (n * cols > GRID_MAX) fail('A grid holds at most ' + GRID_MAX + ' places, but ' + n + ' rows of ' + cols + ' is ' + (n * cols) + '.');
    for (var r = 0; r < n; r++) rows.push(new Array(cols).fill(undefined));
    return rows;
  } },
  /* Append(list, value): the one built-in that does something instead of working out a value, so it is a Process line of its own */
  append: { n: 2, act: true, fn: function (a) {
    if (!isList(a[0])) fail('Append needs a list first, like  Append(scores, 90) , but got ' + kindOf(a[0]) + ' (' + show(a[0]) + ').');
    if (a[0].length >= LIST_MAX) fail('A list holds at most ' + LIST_MAX + ' items, so nothing more can be added to this one.');
    if (a[1] === a[0]) fail('A list cannot be added to itself.');
    a[0].push(a[1]);
  } },
  toupper: { n: 1, fn: function (a) { return needText(a[0], 'ToUpper').toUpperCase(); } },
  tolower: { n: 1, fn: function (a) { return needText(a[0], 'ToLower').toLowerCase(); } },
  /* Find(text, piece): the place where piece first begins in text, counted from 0, or -1 when it is not there */
  find: { n: 2, fn: function (a) {
    if (isList(a[0])) fail('Find looks inside a text. To look for a value in a list, go through its items one at a time.');
    return needText(a[0], 'Find').indexOf(needText(a[1], 'Find'));
  } },
  /* Mid(text, start, count): count characters of text beginning at place start (counted from 0); fewer if the text ends first */
  mid: { n: 3, fn: function (a) {
    var t = needText(a[0], 'Mid'), from = needWhole(a[1], 'Mid', 'the place to start'), count = needWhole(a[2], 'Mid', 'how many characters');
    if (from < 0 || from > t.length) fail('Mid: ' + show(t) + ' has no place ' + from + ' to start from (places are counted from 0 to ' + t.length + ').');
    if (count < 0) fail('Mid cannot take ' + count + ' characters.');
    return t.substr(from, count);
  } },
  char: { n: 2, fn: function (a) {
    var t = needText(a[0], 'Char'), i = needWhole(a[1], 'Char', 'the place');
    if (i < 0 || i >= t.length) fail('Char: there is no place ' + i + ' in ' + show(t) + ' (places are counted from 0 to ' + (t.length - 1) + ').');
    return t[i];
  } },
  tochar: { n: 1, fn: function (a) { var c = needWhole(a[0], 'ToChar', 'the code'); if (c < 0 || c > 0xffff) fail('ToChar: ' + c + ' is not the code of a character.'); return String.fromCharCode(c); } },
  tocode: { n: 1, fn: function (a) { var t = needText(a[0], 'ToCode'); if (!t.length) fail('ToCode needs a character, but the text is empty.'); return t.charCodeAt(0); } },
  tostring: { n: 1, fn: function (a) { return fmt(a[0]); } },
  tointeger: { n: 1, fn: function (a) { return Math.trunc(toNumber(a[0], 'ToInteger')) + 0; } },
  toreal: { n: 1, fn: function (a) { return R(toNumber(a[0], 'ToReal'), true); } },
  tofixed: { n: 2, fn: function (a) {
    var d = needWhole(a[1], 'ToFixed', 'the number of decimal places');
    if (d < 0 || d > 20) fail('ToFixed gives 0 to 20 decimal places, but was asked for ' + d + '.');
    return needNum(a[0], 'ToFixed').toFixed(d);
  } },
  random: { n: 1, fn: function (a) {
    var n = needWhole(a[0], 'Random', 'how many values to pick from');
    if (n < 1) fail('Random needs a whole number of 1 or more, but got ' + n + '.');
    return Math.min(n - 1, Math.floor(rand() * n));
  } }
};
var BUILTIN_NAME = { abs: 'Abs', sgn: 'Sgn', int: 'Int', sqrt: 'Sqrt', sin: 'Sin', cos: 'Cos', tan: 'Tan', arcsin: 'ArcSin', arccos: 'ArcCos', arctan: 'ArcTan', ln: 'Ln', log: 'Log', log10: 'Log10',
  len: 'Len', size: 'Size', list: 'List', append: 'Append', toupper: 'ToUpper', tolower: 'ToLower', find: 'Find', mid: 'Mid', char: 'Char', tochar: 'ToChar', tocode: 'ToCode', tostring: 'ToString', tointeger: 'ToInteger', toreal: 'ToReal', tofixed: 'ToFixed', random: 'Random' };
function builtin(name) { var low = name.replace(/\u0130/g, 'I').replace(/\u0131/g, 'i').toLowerCase();      // a Turkish keyboard's dotted capital I and dotless i
  return Object.prototype.hasOwnProperty.call(BUILTIN, low) ? low : null; }
function values(n) { return n === 1 ? '1 value' : n + ' values'; }
/* a call to a box: name( values ). this.top is true only for a call that is a whole Process line, where a box that gives nothing back is allowed */
Parser.prototype.call = function (name) {
  var own = boxNamed(this.boxes, name), bi = own === null ? builtin(name) : null;
  if (own === null && bi === null) noBox(this.boxes, name);
  var top = this.top, args = [];
  this.top = false;
  this.i++;                                       // the (
  if (!this.take(')')) {
    do { args.push(this.expr()); } while (this.take(','));
    if (!this.take(')')) fail('A ( is missing its closing ).');
  }
  if (bi !== null) {
    var B = BUILTIN[bi];
    if (args.length !== B.n && args.length !== B.n2) fail(BUILTIN_NAME[bi] + ' takes ' + (B.n2 ? B.n + ' or ' + values(B.n2) : values(B.n)) + ', but this hands it ' + (args.length || 'none') + '.');
    if (B.act && !top) fail(BUILTIN_NAME[bi] + ' changes a list and gives nothing back, so it goes on a line of its own in a Process box.');
    if (top && !B.act) fail(BUILTIN_NAME[bi] + ' works out a value, so use it in a line that sets something, like  x ← ' + BUILTIN_NAME[bi] + '(…)');
    return { k: 'fn', f: bi, args: args };
  }
  name = own;
  var sig = this.boxes[name];
  if (sig.givens !== null && args.length !== sig.givens) fail(name + ' is given ' + values(sig.givens) + ', but this hands it ' + (args.length || 'none') + '.');
  if (!sig.result && !top) fail(name + ' returns nothing, so it can only be used as a line of its own in a Process box.');
  return { k: 'call', name: name, box: sig.index, args: args };
};
Parser.prototype.finish = function () {
  if (this.atEnd()) return;
  var t = this.peek();
  if (t.t === 'op' && t.v === ')') fail('There is a ) with no matching (.');
  if (t.t === 'op' && t.v === ']') fail('There is a ] with no matching [.');
  fail('Did not expect ' + this.show() + ' here.');
};

/* ================= the text of each kind of shape ================= */
var IN_WORDS = { input: 1, read: 1, get: 1 }, OUT_WORDS = { output: 1, print: 1, display: 1, write: 1 };

function parseAssign(line, boxes) {
  var toks = tokenize(line.replace(/;\s*$/, '')), p = new Parser(toks, false, boxes);
  var t0 = toks[0], t1 = toks[1], t2 = toks[2];
  var hint = 'A Process box sets a value, like  total ← total + 1';
  if (t0.t !== 'id') fail(hint);
  if (t1.t === 'op' && t1.v === '(') {            // a line that only calls a box: report(total)
    if (boxNamed(boxes, t0.v) === null && builtin(t0.v) === null) noBox(boxes, t0.v);
    p.top = true;
    var c = p.primary();
    if (!p.atEnd()) fail('A Process line either sets a value or calls a function on its own.');
    return { call: c };
  }
  if (t1.t === 'op' && t1.v === '[') {            // sets one item of a list: scores[i] ← 0
    var target = p.primary();
    if (target.k !== 'idx') fail(hint);
    if (!(p.take('<-') || p.take('=') || (p.isOp('<') && toks[p.i + 1].t === 'op' && toks[p.i + 1].v === '-' && toks[p.i + 1].pos === toks[p.i].end && (p.i += 2)))) {
      if (p.isOp('==')) fail('A Process box sets a value. Use a single = or ← here.');
      fail('To set an item of a list, write  ' + t0.v + '[0] ← 5');
    }
    var val = p.expr(); p.finish();
    return { target: target, expr: val };
  }
  if (t1.t === 'id') fail('Just write the name, like  ' + t1.v + ' ← 0  (no types needed).');
  if (t1.t === 'op' && t1.v === '==') fail('A Process box sets a value. Use a single = or ← here.');
  if (t1.t === 'op' && '+-*/'.indexOf(t1.v) >= 0 && t2.t === 'op' && t2.v === '=' && t2.pos === t1.end)
    fail('Write it out in full, like  ' + t0.v + ' ← ' + t0.v + ' ' + t1.v + ' 1');
  if (t1.t === 'op' && (t1.v === '<-' || t1.v === '=')) p.i = 2;
  else if (t1.t === 'op' && t1.v === '<' && t2.t === 'op' && t2.v === '-' && t2.pos === t1.end) p.i = 3;   // typed <-
  else fail(hint);
  var e = p.expr(); p.finish();
  return { name: t0.v, expr: e };
}

function commaList(p, item) {
  var out = [item()];
  while (p.take(',')) out.push(item());
  p.finish();
  return out;
}

/* parseNode(kind, text, ctx) -> { ok: true, ast } or { ok: false, msg }
   ctx (optional): { boxes: the boxes that may be called (see Parser), inBox: this shape is inside a box }.
   Start and End hold text only inside a box: the givens ("a, b") and the result ("a + b").
   ast: Start in a box -> [names]; End in a box -> an expression, or null when it gives nothing back;
        Process -> [{ name, expr } or { call }]; Input -> [names]; Output -> [expressions]; Decision -> an expression. */
var GIVEN_WORDS = { given: 1, givens: 1 }, RESULT_WORDS = { result: 1, 'return': 1 };
function parseNode(kind, text, ctx) {
  text = String(text === undefined || text === null ? '' : text);
  var boxes = ctx && ctx.boxes || null, inBox = !!(ctx && ctx.inBox);
  try {
    if (kind === 'start' || kind === 'end') {
      if (!inBox) return { ok: true, ast: null };            // the main chart is given nothing and gives nothing back
      if (!text.trim()) return { ok: true, ast: kind === 'start' ? [] : null };
      var tk = tokenize(text), q = new Parser(tk, true, boxes), lead = kind === 'start' ? GIVEN_WORDS : RESULT_WORDS, n1 = tk[1];
      if (tk[0].t === 'id' && lead[tk[0].v.toLowerCase()] && n1.t !== 'end' && !(n1.t === 'op' && n1.v !== '(' && n1.v !== '-' && n1.v !== 'not' && n1.v !== '!')) q.i = 1;
      if (kind === 'end') { var res = q.expr(); q.finish(); return { ok: true, ast: res }; }
      var givenHint = 'A function\u2019s Start lists the names it is given, like  a, b', seen = {};
      return { ok: true, ast: commaList(q, function () {
        var g = q.peek();
        if (g.t !== 'id') fail(givenHint);
        q.i++;
        if (!q.atEnd() && !q.isOp(',')) fail(givenHint);
        if (seen[g.v]) fail(g.v + ' is listed twice.');
        seen[g.v] = true;
        return g.v;
      }) };
    }
    if (!PORTS.hasOwnProperty(kind)) fail('Unknown kind of shape.');
    if (!text.trim()) fail('This shape is empty.');
    if (kind === 'process') {
      var lines = text.split('\n').filter(function (l) { return l.trim(); });
      return { ok: true, ast: lines.map(function (l, i) {
        try { return parseAssign(l, boxes); }
        catch (e) { if (e instanceof FlowError && lines.length > 1) e.message = 'Line ' + (i + 1) + ': ' + e.message; throw e; }
      }) };
    }
    var toks = tokenize(text), p = new Parser(toks, true, boxes), t1 = toks[1];
    // a leading word like "if", "input" or "print" is allowed and ignored,
    // as long as something that can begin a value follows it
    var words = kind === 'decision' ? { 'if': 1 } : kind === 'input' ? IN_WORDS : OUT_WORDS;
    var valueNext = t1.t !== 'end' && !(t1.t === 'op' && t1.v !== '(' && t1.v !== '-' && t1.v !== 'not' && t1.v !== '!');
    if (toks[0].t === 'id' && words[toks[0].v.toLowerCase()] && valueNext) p.i = 1;
    if (kind === 'decision') {
      var e = p.expr(); p.finish();
      return { ok: true, ast: e };
    }
    var namesHint = 'An Input box lists the names to read, like  n  or  a, b';
    if (kind === 'input') {
      return { ok: true, ast: commaList(p, function () {
        var t = p.peek();
        if (t.t !== 'id') fail(namesHint);
        if (toks[p.i + 1].t === 'op' && toks[p.i + 1].v === '[') {          // read into one item of a list: scores[i]
          var item = p.primary();
          if (!p.atEnd() && !p.isOp(',')) fail(namesHint);
          return { target: item, text: text.slice(t.pos, p.peek().pos).trim() };
        }
        p.i++;
        if (!p.atEnd() && !p.isOp(',')) fail(namesHint);
        return t.v;
      }) };
    }
    return { ok: true, ast: commaList(p, function () { return p.expr(); }) };
  } catch (e) {
    if (e instanceof FlowError) return { ok: false, msg: e.message };
    throw e;
  }
}

/* ================= working out values ================= */
function kindOf(v) { return isList(v) ? 'a list' : v === undefined ? 'nothing' : isNum(v) ? 'a number' : typeof v === 'string' ? 'text' : 'true/false'; }
function fmtNum(n) { return Number.isInteger(n) ? String(n) : String(parseFloat(n.toPrecision(12))); }
function fmt(v) {                                  // a list is shown as [3, "a", _] where _ is an item with no value yet
  if (isList(v)) return '[' + v.map(function (x) { return x === undefined ? '_' : show(x); }).join(', ') + ']';
  return isNum(v) ? fmtNum(nv(v)) : String(v);         // what Output writes: a decimal 7.0 is written 7, as C++ writes it
}
/* how a value is shown in the Variables panel and in messages: text in quotes, and a decimal number always with its point (7.0) */
function show(v) { return typeof v === 'string' ? '"' + v + '"' : isDec(v) && Number.isInteger(v.v) && Math.abs(v.v) < 1e15 ? fmtNum(v.v) + '.0' : fmt(v); }
var OP_NAME = { '+': '+', '-': '-', '*': '*', '/': '/', div: 'div', mod: 'mod', neg: '-', '^': '^' };

function num(v, op) { if (!isNum(v)) fail(OP_NAME[op] + ' needs numbers, but got ' + kindOf(v) + ' (' + show(v) + ').'); return nv(v); }
function bool(v, op) { if (typeof v !== 'boolean') fail('"' + op + '" needs true/false values, but got ' + kindOf(v) + ' (' + show(v) + ').'); return v; }
function finite(n) { if (!isFinite(n)) fail('That number is too large.'); return n; }

/* which item of which list  name[place]  means -> { list, at, name }. Places count from 0. */
function place(e, vars, call) {
  var list = evalExpr(e.a, vars, call), at = evalExpr(e.i, vars, call), name = e.a.k === 'var' ? e.a.n : 'the list';
  if (!isList(list)) fail(typeof list === 'string' ? 'To take one character of a text use Char(' + name + ', place). [ ] is for lists.' : name + ' is ' + kindOf(list) + ' (' + show(list) + '), not a list, so it has no items.');
  if (typeof at !== 'number' || !Number.isInteger(at)) fail('The place in ' + name + '[ ] must be a whole number, but got ' + show(at) + '.');
  if (at < 0 || at >= list.length) fail(list.length ? 'There is no ' + name + '[' + at + ']: its ' + list.length + (list.length === 1 ? ' item is' : ' items are') + ' numbered 0 to ' + (list.length - 1) + '.' : 'There is no ' + name + '[' + at + ']: the list is empty.');
  return { list: list, at: at, name: name };
}

/* call(e, values): asked for the value of a call to a box. Without it, calls cannot be worked out. */
function evalExpr(e, vars, call) {
  var a, b;
  switch (e.k) {
    case 'val': return e.d ? R(e.v, true) : e.v;
    case 'var':
      if (!(e.n in vars)) {
        var like = nearName(Object.keys(vars), e.n);
        if (like) fail(e.n + ' has no value yet. Did you mean ' + like + '?' + CAPITALS);
        if (e.n.toLowerCase() === 'pi' || e.n === 'π') return R(Math.PI, true);      // pi is there to use, unless the chart sets a pi of its own
        fail(e.n + ' has no value yet.');
      }
      return vars[e.n];
    case 'fn':
      return BUILTIN[e.f].fn(e.args.map(function (x) { return evalExpr(x, vars, call); }));
    case 'list':
      return e.items.map(function (x) { return evalExpr(x, vars, call); });
    case 'idx':
      var slot = place(e, vars, call), got = slot.list[slot.at];
      if (got === undefined) fail(slot.name + '[' + slot.at + '] has no value yet.');
      return got;
    case 'call':
      var given = e.args.map(function (x) { return evalExpr(x, vars, call); });
      if (!call) fail('A function cannot be called here.');
      return call(e, given);
    case 'un':
      a = evalExpr(e.a, vars, call);
      return e.op === 'neg' ? R(-num(a, 'neg'), isDec(a)) : !bool(a, 'not');
    case 'bin':
      if (e.op === 'and') return bool(evalExpr(e.a, vars, call), 'and') && bool(evalExpr(e.b, vars, call), 'and');
      if (e.op === 'or') return bool(evalExpr(e.a, vars, call), 'or') || bool(evalExpr(e.b, vars, call), 'or');
      a = evalExpr(e.a, vars, call); b = evalExpr(e.b, vars, call);
      switch (e.op) {
        case '+':
          if (typeof a === 'string' && typeof b === 'string') return a + b;
          if (isNum(a) && isNum(b)) return R(finite(nv(a) + nv(b)), isDec(a) || isDec(b));
          fail('+ needs two numbers or two pieces of text, but got ' + kindOf(a) + ' and ' + kindOf(b) + '.');
          break;
        case '&': return fmt(a) + fmt(b);      // "Total: " & 5 is the text Total: 5
        case '-': return R(finite(num(a, '-') - num(b, '-')), isDec(a) || isDec(b));
        case '*': return R(finite(num(a, '*') * num(b, '*')), isDec(a) || isDec(b));
        case '^':
          var pa = num(a, '^'), pb = num(b, '^');
          if (pa === 0 && pb < 0) fail('Cannot divide by zero.');
          var pw = Math.pow(pa, pb);
          if (isNaN(pw)) fail('A negative number cannot be raised to a power that is not whole (' + show(a) + ' ^ ' + show(b) + ').');
          return R(finite(pw), true);
        case '/': case 'div': case 'mod':
          var da = num(a, e.op), db = num(b, e.op), dec = isDec(a) || isDec(b);
          if (db === 0) fail('Cannot divide by zero.');
          if (CPP) {                              // the C++ rule: whole / whole drops the fraction; div and mod round toward zero
            if (e.op === 'mod') return R(da % db + 0, dec);
            if (e.op === 'div' || !dec) {
              var whole = Math.trunc(da / db) + 0;
              if (e.op === '/' && whole !== da / db) noteOnce(show(a) + ' / ' + show(b) + ' gave ' + whole + ', not ' + fmtNum(da / db) + ': both are whole numbers, so the fraction is dropped. To keep it, make one a decimal: ' + show(a) + '.0 / ' + show(b) + ', or multiply by 1.0 first.');
              return finite(whole);
            }
            return R(finite(da / db), true);
          }
          if (e.op === '/') return finite(da / db);
          // the Python rule: div rounds down, mod takes the sign of the divisor
          var q = Math.floor(da / db);
          if (e.op === 'div') return finite(q);
          var r = da % db;
          return (r !== 0 && (r < 0) !== (db < 0)) ? r + db : r + 0;   // + 0 turns -0 into 0
        default:
          if (isList(a) || isList(b)) fail('Lists cannot be compared whole. Compare their items one at a time.');
          if (isNum(a) && isNum(b)) { a = nv(a); b = nv(b); }      // 7 and 7.0 are equal
          if (typeof a !== typeof b || isNum(a) !== isNum(b)) fail('Cannot compare ' + kindOf(a) + ' (' + show(a) + ') with ' + kindOf(b) + ' (' + show(b) + ').');
          if (e.op === '==') return a === b;
          if (e.op === '!=') return a !== b;
          if (typeof a === 'boolean') fail('true/false values can only be compared with = or !=.');
          return e.op === '<' ? a < b : e.op === '<=' ? a <= b : e.op === '>' ? a > b : a >= b;
      }
  }
}

/* An input value is read the way the same characters would be read in a shape: 5 is a number, true and false are
   true/false values, and "5" in quotes is the text 5. Anything else is text as typed, so a name needs no quotes. */
function coerceInput(v, cpp) {
  if (typeof v !== 'string') return v;
  var s = v.trim().replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'");
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return cpp && s.indexOf('.') >= 0 ? new Dec(Number(s)) : Number(s);      // under C++ arithmetic 7.0 typed is a decimal
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (s.length >= 2 && (s[0] === '"' || s[0] === "'") && s[s.length - 1] === s[0] && s.indexOf(s[0], 1) === s.length - 1) return s.slice(1, -1);
  return s;
}

/* A value written in a test (what a function is given, or what it should return): read as an input value is, and a
   list can be written out too: [3, 1, 2] or ["a", "b"]. A list that cannot be read is left as the text typed. */
function readValue(v, cpp) {
  if (typeof v !== 'string' || v.trim()[0] !== '[') return coerceInput(v, cpp);
  var was = CPP;
  try {
    var p = new Parser(tokenize(v), true, null), e = p.expr(); p.finish();
    if (e.k !== 'list') return v.trim();
    CPP = !!cpp;
    return evalExpr(e, Object.create(null), null);
  } catch (err) { if (err instanceof FlowError) return v.trim(); throw err; }
  finally { CPP = was; }
}
/* are two values the same? Numbers within a hair of each other, lists item by item */
function sameValue(a, b) {
  if (isList(a) || isList(b)) return isList(a) && isList(b) && a.length === b.length && a.every(function (x, i) { return sameValue(x, b[i]); });
  if (isNum(a) && isNum(b)) { var x = nv(a), y = nv(b); return Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)); }
  return a === b;
}

/* ================= checking a chart ================= */
/* compile(chart, opts) -> { nodes, start, problems, boxes: [{ name, nodes, start }], sigs }
   problems: [{ node (index or null), code, msg }], and for a problem inside a
   box also box: its index in chart.boxes. opts.noDecision: the assignment
   hides the Decision shape.                                                */
function compileOne(chart, opts, ctx, problems, box) {
  var src = chart.nodes || [], edges = chart.edges || [];
  function prob(node, code, msg) { var p = { node: node, code: code, msg: msg }; if (box !== null) p.box = box; problems.push(p); }
  var what = box === null ? 'chart' : 'function';
  var nodes = src.map(function (nd, i) {
    var r = parseNode(nd.kind, nd.text, ctx), ports = PORTS[nd.kind] || 0, out = [];
    for (var k = 0; k < ports; k++) out.push(null);
    if (!r.ok) prob(i, (nd.kind !== 'start' && nd.kind !== 'end' && !String(nd.text || '').trim()) ? 'empty' : 'parse', r.msg);
    if (nd.kind === 'decision' && opts.noDecision) prob(i, 'decision-hidden', 'This exercise does not use Decision shapes.');
    return { kind: nd.kind, ast: r.ok ? r.ast : null, out: out };
  });
  edges.forEach(function (e) {
    var f = nodes[e.from], t = nodes[e.to];
    if (!f || !t) return prob(null, 'bad-edge', 'An arrow is not attached at both ends.');
    if (e.port < 0 || e.port >= f.out.length) return prob(e.from, 'bad-edge', f.kind === 'end' ? (box === null ? 'End' : 'Return') + ' cannot have an arrow going out.' : 'This shape has too many arrows going out.');
    if (f.out[e.port] !== null) return prob(e.from, 'bad-edge', 'This shape has two arrows leaving the same place.');
    if (t.kind === 'start') return prob(e.to, 'bad-edge', 'Start cannot have an arrow coming in.');
    if (e.from === e.to) return prob(e.from, 'self-loop', 'This shape’s arrow points back at itself. Point it at the shape that comes next.');
    f.out[e.port] = e.to;
  });
  var starts = [], ends = [];
  nodes.forEach(function (nd, i) { if (nd.kind === 'start') starts.push(i); if (nd.kind === 'end') ends.push(i); });
  if (!starts.length) prob(null, 'no-start', 'The ' + what + ' needs a Start.');
  if (starts.length > 1) starts.forEach(function (i) { prob(i, 'many-starts', 'A ' + what + ' has only one Start.'); });
  if (!ends.length) prob(null, 'no-end', box === null ? 'The chart needs an End.' : 'The function needs a Return.');
  /* a box gives back one result or none: if any End says a result, every End must */
  if (box !== null && ends.some(function (i) { return String(src[i].text || '').trim(); }))
    ends.forEach(function (i) { if (!String(src[i].text || '').trim()) prob(i, 'no-result', 'This Return hands nothing back, but another Return of this function returns a value. Every Return of a function must do the same.'); });
  /* capitals: a name that is used but never set, when a name that IS set differs from it only in capitals */
  var setNames = [], isSet = Object.create(null);
  function sets(n) { if (!isSet[n]) { isSet[n] = true; setNames.push(n); } }
  function root(t) { while (t.k === 'idx') t = t.a; return t.k === 'var' ? t.n : null; }
  nodes.forEach(function (nd) {
    if (!nd.ast) return;
    if (nd.kind === 'start') nd.ast.forEach(sets);
    else if (nd.kind === 'input') nd.ast.forEach(function (it) { if (typeof it === 'string') sets(it); });
    else if (nd.kind === 'process') nd.ast.forEach(function (l) { if (l.name) sets(l.name); });
  });
  function used(e, out) {
    if (!e) return;
    if (e.k === 'var') out.push(e.n);
    else if (e.k === 'un') used(e.a, out);
    else if (e.k === 'bin') { used(e.a, out); used(e.b, out); }
    else if (e.k === 'idx') { used(e.a, out); used(e.i, out); }
    else if (e.k === 'list') e.items.forEach(function (x) { used(x, out); });
    else if (e.k === 'call' || e.k === 'fn') e.args.forEach(function (x) { used(x, out); });
  }
  nodes.forEach(function (nd, i) {
    if (!nd.ast) return;
    var names = [];
    if (nd.kind === 'process') nd.ast.forEach(function (l) { if (l.call) used(l.call, names); else { used(l.expr, names); if (l.target) used(l.target, names); } });
    else if (nd.kind === 'input') nd.ast.forEach(function (it) { if (typeof it !== 'string') used(it.target, names); });
    else if (nd.kind === 'output') nd.ast.forEach(function (x) { used(x, names); });
    else if (nd.kind === 'decision' || nd.kind === 'end') used(nd.ast, names);
    var told = {};
    names.forEach(function (n) {
      var like = isSet[n] ? null : nearName(setNames, n);
      if (like && !told[n]) { told[n] = true; prob(i, 'capitals', n + ' is never given a value, but ' + like + ' is. Did you mean ' + like + '?' + CAPITALS); }
    });
  });
  nodes.forEach(function (nd, i) {
    if (nd.kind === 'decision') {
      var y = nd.out[0] === null, n = nd.out[1] === null;
      if (y || n) prob(i, 'missing-out', 'This Decision needs ' + (y && n ? 'a yes arrow and a no arrow.' : y ? 'a yes arrow.' : 'a no arrow.'));
    } else if (nd.out.length && nd.out[0] === null) prob(i, 'missing-out', 'This shape needs an arrow going out.');
  });
  if (starts.length === 1) {
    var seen = {}, todo = [starts[0]];
    seen[starts[0]] = true;
    while (todo.length) nodes[todo.pop()].out.forEach(function (t) { if (t !== null && !seen[t]) { seen[t] = true; todo.push(t); } });
    nodes.forEach(function (nd, i) { if (!seen[i]) prob(i, 'unreachable', 'Nothing leads to this shape from Start.'); });
  }
  return { nodes: nodes, start: starts.length === 1 ? starts[0] : null };
}
/* signatures(chart) -> { name: { index, givens, result } } for every box with a usable name; name problems go to problems */
function signatures(chart, problems) {
  var sigs = Object.create(null);
  (chart.boxes || []).forEach(function (b, i) {
    var name = String(b.name === undefined || b.name === null ? '' : b.name).trim();
    function prob(msg) { problems.push({ node: null, code: 'box-name', msg: msg, box: i }); }
    if (!name) return prob('This function needs a name.');
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return prob('A function’s name is letters, digits and _ only, and cannot start with a digit.');
    if (WORDS[name.toLowerCase()]) return prob(name + ' is a word of the notation, so a function cannot be called that.');
    if (hasBox(sigs, name)) return prob('Two functions are both called ' + name + '.');
    var st = (b.nodes || []).filter(function (n) { return n.kind === 'start'; })[0], g = st ? parseNode('start', st.text, { inBox: true }) : null;
    sigs[name] = { index: i, givens: g && g.ok ? g.ast.length : null,
      result: (b.nodes || []).some(function (n) { return n.kind === 'end' && String(n.text || '').trim(); }) };
  });
  return sigs;
}
function compile(chart, opts) {
  opts = opts || {};
  var problems = [], sigs = signatures(chart, problems);
  var main = compileOne(chart, opts, { boxes: sigs, inBox: false }, problems, null);
  var boxes = (chart.boxes || []).map(function (b, i) {
    var c = compileOne(b, opts, { boxes: sigs, inBox: true }, problems, i);
    c.name = String(b.name || '').trim();
    return c;
  });
  return { nodes: main.nodes, start: main.start, problems: problems, boxes: boxes, sigs: sigs };
}
function check(chart, opts) { return compile(chart, opts).problems; }

/* ================= running a chart ================= */
/* start(chart, opts) -> a run. opts: inputs (values handed to Input shapes in
   order), interactive (when the inputs run out, wait and ask instead of
   failing), limit, noDecision.
   run.status: 'blocked' (chart has problems; see run.problems), 'running',
   'waiting' (call run.provide(value); run.want is the name being read),
   'done', 'error' (run.error = { node, box, msg }), 'limit'.
   run.at is the shape about to run and run.box the box it is in (null for the
   main chart); run.vars and run.names (in order of first use) are those of
   the chart or box being run; run.depth is how many calls are waiting.
   run.out (lines written), run.changed and run.lastEdge describe the step
   just taken. run.frames() lists every chart and box in progress, outermost
   first. One step carries out one shape. A shape that calls a box goes into
   the box first (run.at moves to its Start) and is finished, without being
   counted again, when the box comes back.                                  */
function NeedCall(box, args) { this.box = box; this.args = args; }
function start(chart, opts) { return launch(chart, opts || {}, null, []); }
function launch(chart, opts, entry, given) {
  var c = compile(chart, opts);
  var run = { status: 'running', problems: c.problems, at: null, box: null, vars: Object.create(null), names: [], out: [],
    steps: 0, changed: [], lastEdge: null, error: null, want: null, depth: 0, result: undefined, cpp: !!opts.cpp, notes: [],
    entry: entry === null || entry === undefined ? null : entry };      // entry: the function this run began in (a function test), or null for the whole chart
  var cpp = !!opts.cpp;
  function dead() { run.status = 'blocked'; run.step = run.provide = function () { return run; }; run.frames = function () { return []; }; run.inputsUsed = function () { return 0; }; return run; }
  if (c.problems.length) return dead();
  var inputs = (opts.inputs || []).slice(), used = 0, limit = opts.limit || STEP_LIMIT, stack = [], F = null;

  function chartOf(box) { return box === null ? c : c.boxes[box]; }
  function sync() { F = stack[stack.length - 1]; run.at = F.at; run.box = F.box; run.vars = F.vars; run.names = F.names; run.depth = stack.length - 1; }
  /* F.sub: how far into the shape's list it has got (Input names, Process lines); F.mid: the shape has begun and is waiting (for input, or for a box);
     F.calls: what the boxes called so far by the part being worked out gave back, in order */
  function enter(box, args) {
    var ch = chartOf(box), f = { box: box, at: ch.start, vars: Object.create(null), names: [], sub: 0, mid: false, calls: [], ci: 0 };
    if (box !== null) ch.nodes[ch.start].ast.forEach(function (name, i) { f.vars[name] = args[i]; f.names.push(name); });
    stack.push(f); sync();
  }
  function set(name, v) { if (!(name in F.vars)) F.names.push(name); F.vars[name] = v; run.changed.push(name); }
  function go(port) {
    run.lastEdge = { from: F.at, port: port }; if (F.box !== null) run.lastEdge.box = F.box;
    F.at = chartOf(F.box).nodes[F.at].out[port]; F.sub = 0; F.mid = false; F.calls = [];
    run.at = F.at;
  }
  /* Working out a value that calls a box: the first time, the call is not answered yet, so the shape stops and the box is entered.
     When the box comes back its answer is kept in F.calls and the value is worked out again from the start, this time finding the answer there. */
  function answer(e, args) { if (F.ci < F.calls.length) return F.calls[F.ci++]; throw new NeedCall(e.box, args); }
  function ev(expr) { F.ci = 0; return evalExpr(expr, F.vars, answer); }
  /* set one item of a list: the list, the place and the value are all worked out before anything is stored */
  function put(target, expr, take) {
    F.ci = 0;
    var slot = place(target, F.vars, answer), v = expr ? evalExpr(expr, F.vars, answer) : take();
    slot.list[slot.at] = v;
    var root = target; while (root.k === 'idx') root = root.a;
    if (root.k === 'var') run.changed.push(root.n);
  }

  run.step = function () { CPP = cpp; NOTES = run.notes; try { return step1(); } finally { CPP = false; NOTES = null; } };
  function step1() {
    if (run.status !== 'running') return run;
    var nd = chartOf(F.box).nodes[F.at];
    if (!F.mid) {
      if (run.steps >= limit) { run.status = 'limit'; return run; }
      run.steps++; run.changed = [];
    }
    try {
      switch (nd.kind) {
        case 'start': go(0); break;
        case 'end':
          var res = F.box !== null && nd.ast ? ev(nd.ast) : undefined;
          run.lastEdge = null;
          if (stack.length === 1) { run.status = 'done'; run.result = res; }
          else { stack.pop(); sync(); F.calls.push(res); }           // back in the shape that called: it finishes on the next step
          break;
        case 'process':
          for (; F.sub < nd.ast.length; F.sub++) {
            var line = nd.ast[F.sub];
            if (line.call) { ev(line.call); if (line.call.k === 'fn' && line.call.args[0] && line.call.args[0].k === 'var') run.changed.push(line.call.args[0].n); }      // Append(scores, 90) changed scores
            else if (line.target) put(line.target, line.expr);
            else set(line.name, ev(line.expr));
            F.calls = [];
          }
          go(0); break;
        case 'output':
          F.ci = 0;
          var parts = nd.ast.map(function (e) { return fmt(evalExpr(e, F.vars, answer)); });
          parts.join(' ').split(/\r\n|\r|\n/).forEach(function (l) { run.out.push(l); });      // a line break made with ToChar(13) or ToChar(10) starts a new line
          go(0); break;
        case 'decision':
          var v = ev(nd.ast);
          if (typeof v !== 'boolean') fail('A Decision needs a yes/no question, but this gives ' + kindOf(v) + ' (' + show(v) + ').');
          go(v ? 0 : 1); break;
        case 'input':
          for (; F.sub < nd.ast.length; F.sub++) {
            if (used >= inputs.length) {
              if (opts.interactive) { run.status = 'waiting'; run.want = typeof nd.ast[F.sub] === 'string' ? nd.ast[F.sub] : nd.ast[F.sub].text; F.mid = true; return run; }
              fail('The chart asked for more input than was given.');
            }
            if (typeof nd.ast[F.sub] === 'string') set(nd.ast[F.sub], coerceInput(inputs[used++], cpp));
            else { put(nd.ast[F.sub].target, null, function () { return coerceInput(inputs[used++], cpp); }); F.calls = []; }
          }
          go(0); break;
      }
    } catch (e) {
      if (e instanceof NeedCall) {
        if (stack.length > DEPTH_LIMIT) { run.status = 'error'; run.error = { node: F.at, box: F.box, msg: 'Too many function calls are waiting on one another (' + DEPTH_LIMIT + '). A function may be calling itself for ever.' }; return run; }
        F.mid = true; run.lastEdge = null;
        enter(e.box, e.args);
        return run;
      }
      if (!(e instanceof FlowError)) throw e;
      run.status = 'error'; run.error = { node: F.at, box: F.box, msg: e.message };
    }
    return run;
  };
  run.provide = function (value) {
    if (run.status !== 'waiting') return run;
    inputs.push(value); run.status = 'running'; run.want = null;
    return run.step();
  };
  run.inputsUsed = function () { return used; };
  run.frames = function () { return stack.map(function (f) { return { box: f.box, at: f.at, vars: f.vars, names: f.names }; }); };

  if (entry === null) enter(null, []);
  else {
    var ch = c.boxes[entry], want = ch.nodes[ch.start].ast.length;
    if (given.length !== want) { run.problems = [{ node: null, code: 'givens', msg: ch.name + ' is given ' + values(want) + ', but the test hands it ' + (given.length || 'none') + '.', box: entry }]; return dead(); }
    run.given = given.map(function (g) { return readValue(g, cpp); });      // the very values handed over: a list among them shows what the function did to it
    enter(entry, run.given);
  }
  return run;
}
/* startBox(chart, name, given, opts) -> a run of that box alone, handed those values. run.result is what it gives back. */
function startBox(chart, name, given, opts) {
  var sigs = signatures(chart, []);
  if (!hasBox(sigs, name)) {
    var run = launch({ nodes: [] }, {}, null, []);
    run.problems = [{ node: null, code: 'no-box', msg: 'There is no function called ' + name + ' in this chart.' }];
    return run;
  }
  return launch(chart, opts || {}, sigs[name].index, given || []);
}
function finish(run) { while (run.status === 'running') run.step(); return run; }

/* ================= test cases ================= */
function sameLine(got, want) {
  var g = String(got).trim(), w = String(want).trim(), num = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
  if (num.test(g) && num.test(w)) { var a = Number(g), b = Number(w); return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }
  return g === w;
}
/* compareOutput -> -1 when every line matches, else the index of the first line that differs */
function compareOutput(got, want) {
  for (var i = 0; i < Math.max(got.length, want.length); i++) if (i >= got.length || i >= want.length || !sameLine(got[i], want[i])) return i;
  return -1;
}
/* test: { in: [values], out: [expected lines] }
   -> { pass, why: 'ok' | 'mismatch' | 'error' | 'limit' | 'blocked', got, line, error, steps } */
function runTest(chart, test, opts) {
  var o = { inputs: test.in || [], interactive: false, limit: opts && opts.limit, noDecision: opts && opts.noDecision, cpp: opts && opts.cpp };
  var run = finish(start(chart, o)), res = { pass: false, why: 'ok', got: run.out, line: -1, error: run.error, steps: run.steps };
  if (run.status === 'blocked') res.why = 'blocked';
  else if (run.status === 'error') res.why = 'error';
  else if (run.status === 'limit') res.why = 'limit';
  else { res.line = compareOutput(run.out, test.out || []); if (res.line >= 0) res.why = 'mismatch'; else res.pass = true; }
  return res;
}

/* a test of one box: { box: name, given: [values], result: expected value }
   -> { pass, why: 'ok' | 'mismatch' | 'no-result' | 'error' | 'limit' | 'blocked', got, out, error, problems, steps }
   got is what the box gave back (undefined if nothing). Nothing is typed and what the box writes is not compared. */
function runBoxTest(chart, test, opts) {
  var o = { inputs: [], interactive: false, limit: opts && opts.limit, noDecision: opts && opts.noDecision, cpp: opts && opts.cpp };
  var run = finish(startBox(chart, test.box, test.given || [], o));
  var res = { pass: false, why: 'ok', got: run.result, out: run.out, error: run.error, problems: run.problems, steps: run.steps };
  if (run.status === 'blocked') res.why = 'blocked';
  else if (run.status === 'error') res.why = 'error';
  else if (run.status === 'limit') res.why = 'limit';
  else {
    /* result: what it should return (left out or '' when the function returns nothing).
       after: what the list it was handed should end up as (the first list among the given values); left out when not checked. */
    var wantResult = test.result !== undefined && test.result !== '', wantAfter = test.after !== undefined && test.after !== '';
    var lists = (run.given || []).filter(isList);
    if (wantAfter) res.after = lists[0];
    if (wantResult && run.result === undefined) res.why = 'no-result';
    else if (wantResult && !sameValue(run.result, readValue(test.result, o.cpp))) res.why = 'mismatch';
    else if (wantAfter && !lists.length) res.why = 'no-list';
    else if (wantAfter && !sameValue(lists[0], readValue(test.after, o.cpp))) res.why = 'after';
    else if (!wantResult && !wantAfter) res.why = 'no-result';
    else res.pass = true;
  }
  return res;
}
/* A test is one of two kinds:
     { in: [values], out: [lines] }               the whole chart: what is typed, and what it should write
     { fn: name, given: [values], result: value, after: value }
                                                  one function, called with those values: what it should return, and/or what
                                                  the list it was handed should end up as (a function that changes a list)
   runCase(chart, test, opts) runs either kind -> the result of runTest or runBoxTest, and for a function test also
   fn: true, gotText and wantText (the two values as they would be shown), call (how the call reads: max2(3, 9)). */
function isFnTest(t) { return !!t && typeof t.fn === 'string'; }
function callText(t, cpp) { return t.fn + '(' + (t.given || []).map(function (g) { return show(readValue(g, cpp)); }).join(', ') + ')'; }
function runCase(chart, test, opts) {
  if (!isFnTest(test)) return runTest(chart, test, opts);
  var cpp = !!(opts && opts.cpp), r = runBoxTest(chart, { box: test.fn, given: test.given, result: test.result, after: test.after }, opts);
  r.fn = true; r.call = callText(test, cpp);
  r.wantText = test.result === undefined || test.result === '' ? '' : show(readValue(test.result, cpp)); r.gotText = r.got === undefined ? '' : show(r.got);
  r.afterWantText = test.after === undefined || test.after === '' ? '' : show(readValue(test.after, cpp)); r.afterText = r.after === undefined ? '' : show(r.after);
  return r;
}
/* a run to step through for either kind of test (opts as for start) */
function startCase(chart, test, opts) {
  opts = opts || {};
  if (!isFnTest(test)) { var o = {}; for (var k in opts) o[k] = opts[k]; o.inputs = test.in || []; return start(chart, o); }
  return startBox(chart, test.fn, test.given || [], opts);
}

/* ================= the chart as Mermaid text =================
   For pasting into notes, Markdown or slides. Only text is produced here; the
   Mermaid library is never loaded. Layout is Mermaid's own, top to bottom.   */
function mermaidText(s) {
  s = String(s || '').trim().replace(/#/g, '#35;').replace(/&/g, '#amp;').replace(/"/g, '#quot;').replace(/</g, '#lt;').replace(/>/g, '#gt;');
  return s.replace(/\r\n?|\n/g, '<br/>') || ' ';
}
function toMermaid(chart) {
  var lines = ['flowchart TD'];
  (chart.nodes || []).forEach(function (n, i) {
    var id = 'n' + i, t = mermaidText(n.text);
    lines.push('  ' + id + (n.kind === 'start' ? '([Start])' : n.kind === 'end' ? '([End])' :
      n.kind === 'decision' ? '{"' + t + '"}' : n.kind === 'process' ? '["' + t + '"]' :
      '[/"' + n.kind + ': ' + t + '"/]'));
  });
  (chart.edges || []).slice().sort(function (a, b) { return a.from - b.from || a.port - b.port; }).forEach(function (e) {
    var f = chart.nodes[e.from];
    if (!f || !chart.nodes[e.to]) return;
    lines.push('  n' + e.from + (f.kind === 'decision' ? (e.port === 0 ? ' -- yes --> ' : ' -- no --> ') : ' --> ') + 'n' + e.to);
  });
  return lines.join('\n') + '\n';
}

var FLOW = { BUILTINS: Object.keys(BUILTIN_NAME).map(function (k) { return BUILTIN_NAME[k]; }), setRandom: function (fn) { rand = fn || Math.random; }, toMermaid: toMermaid, startBox: startBox, runBoxTest: runBoxTest, DEPTH_LIMIT: DEPTH_LIMIT, STEP_LIMIT: STEP_LIMIT, PORTS: PORTS, parseNode: parseNode, compile: compile, check: check, start: start, finish: finish,
  runTest: runTest, runCase: runCase, startCase: startCase, isFnTest: isFnTest, callText: callText, readValue: readValue, sameValue: sameValue, compareOutput: compareOutput, coerceInput: coerceInput, fmt: fmt, show: show, LIST_MAX: LIST_MAX, evalExpr: evalExpr };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOW; else root.FLOW = FLOW;
})(typeof window !== 'undefined' ? window : this);
