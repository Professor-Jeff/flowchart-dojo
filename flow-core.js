/* flow-core.js: the Flow Chart Dojo's notation and runner. No page code here:
   it reads the text inside each shape, checks a chart, and steps through it.
   Works in the page (window.FLOW) and under node (module.exports) for tests.

   A chart is { nodes: [{ kind, text }], edges: [{ from, port, to }] }.
   kind: 'start' | 'end' | 'input' | 'output' | 'process' | 'decision'.
   port: 0 for the only arrow out (or a Decision's yes), 1 for a Decision's no. */
(function (root) {
'use strict';

var STEP_LIMIT = 10000;
var PORTS = { start: 1, end: 0, input: 1, output: 1, process: 1, decision: 2 };

function FlowError(msg) { this.message = msg; }
function fail(msg) { throw new FlowError(msg); }

/* ================= reading the text into tokens ================= */
var WORDS = { 'true': ['bool', true], 'false': ['bool', false], 'and': ['op', 'and'], 'or': ['op', 'or'],
  'not': ['op', 'not'], 'div': ['op', 'div'], 'mod': ['op', 'mod'] };
var TWO = { '<=': '<=', '>=': '>=', '==': '==', '!=': '!=', '<>': '!=', '&&': 'and', '||': 'or', '//': 'div' };
var ONE = { '+': '+', '-': '-', '*': '*', '/': '/', '(': '(', ')': ')', ',': ',', '<': '<', '>': '>', '=': '=',
  '!': '!', '%': 'mod', '←': '<-', '≠': '!=', '≤': '<=', '≥': '>=', '×': '*', '÷': '/' };

function tokenize(src) {
  // curly quotes (tablets type them) count as straight ones
  src = src.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  var toks = [], i = 0, n = src.length, m;
  function push(t, v, len) { toks.push({ t: t, v: v, pos: i, end: i + len }); i += len; }
  while (i < n) {
    var c = src[i], rest = src.slice(i);
    if (/\s/.test(c)) { i++; continue; }
    if ((m = /^(\d+\.?\d*|\.\d+)/.exec(rest))) {
      if (/^[A-Za-z_]/.test(src.slice(i + m[0].length))) fail('A name cannot start with a digit.');
      push('num', Number(m[0]), m[0].length); continue;
    }
    if (c === '"' || c === "'") {
      var j = src.indexOf(c, i + 1);
      if (j < 0) fail('This text is missing its closing quote.');
      push('str', src.slice(i + 1, j), j - i + 1); continue;
    }
    if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) {
      var w = WORDS[m[0].toLowerCase()];
      if (w) push(w[0], w[1], m[0].length); else push('id', m[0], m[0].length);
      continue;
    }
    if (rest.slice(0, 2) === '**') fail('** (power) is not part of the notation.');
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
function Parser(toks, eqOk) { this.toks = toks; this.i = 0; this.eqOk = eqOk; }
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
  var a = this.add(), op = this.cmpOp();
  if (!op) return a;
  a = { k: 'bin', op: op, a: a, b: this.add() };
  var t = this.peek();
  if (t.t === 'op' && CMP[t.v]) fail('Compare two things at a time. Join comparisons with "and".');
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
  var a = this.unary();
  for (;;) {
    var t = this.peek();
    if (t.t === 'op' && (t.v === '*' || t.v === '/' || t.v === 'div' || t.v === 'mod')) { this.i++; a = { k: 'bin', op: t.v, a: a, b: this.unary() }; }
    else return a;
  }
};
Parser.prototype.unary = function () {
  if (this.take('-')) return { k: 'un', op: 'neg', a: this.unary() };
  if (this.take('+')) return this.unary();
  if (this.take('!')) return { k: 'un', op: 'not', a: this.unary() };
  return this.primary();
};
Parser.prototype.primary = function () {
  var t = this.peek();
  if (t.t === 'num' || t.t === 'str' || t.t === 'bool') { this.i++; return { k: 'val', v: t.v }; }
  if (t.t === 'id') {
    this.i++;
    if (this.isOp('(')) fail('Functions like ' + t.v + '( ) are not part of the notation.');
    return { k: 'var', n: t.v };
  }
  if (this.take('(')) {
    var e = this.expr();
    if (!this.take(')')) fail('A ( is missing its closing ).');
    return e;
  }
  if (t.t === 'end') fail('Something is missing at the end.');
  fail('Did not expect ' + this.show() + ' here.');
};
Parser.prototype.finish = function () {
  if (this.atEnd()) return;
  var t = this.peek();
  if (t.t === 'op' && t.v === ')') fail('There is a ) with no matching (.');
  fail('Did not expect ' + this.show() + ' here.');
};

/* ================= the text of each kind of shape ================= */
var IN_WORDS = { input: 1, read: 1, get: 1 }, OUT_WORDS = { output: 1, print: 1, display: 1, write: 1 };

function parseAssign(line) {
  var toks = tokenize(line.replace(/;\s*$/, '')), p = new Parser(toks, false);
  var t0 = toks[0], t1 = toks[1], t2 = toks[2];
  var hint = 'A Process box sets a value, like  total ← total + 1';
  if (t0.t !== 'id') fail(hint);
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

/* parseNode(kind, text) -> { ok: true, ast } or { ok: false, msg } */
function parseNode(kind, text) {
  text = String(text === undefined || text === null ? '' : text);
  try {
    if (kind === 'start' || kind === 'end') return { ok: true, ast: null };
    if (!PORTS.hasOwnProperty(kind)) fail('Unknown kind of shape.');
    if (!text.trim()) fail('This shape is empty.');
    if (kind === 'process') {
      var lines = text.split('\n').filter(function (l) { return l.trim(); });
      return { ok: true, ast: lines.map(function (l, i) {
        try { return parseAssign(l); }
        catch (e) { if (e instanceof FlowError && lines.length > 1) e.message = 'Line ' + (i + 1) + ': ' + e.message; throw e; }
      }) };
    }
    var toks = tokenize(text), p = new Parser(toks, true), t1 = toks[1];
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
function kindOf(v) { return typeof v === 'number' ? 'a number' : typeof v === 'string' ? 'text' : 'true/false'; }
function fmtNum(n) { return Number.isInteger(n) ? String(n) : String(parseFloat(n.toPrecision(12))); }
function fmt(v) { return typeof v === 'number' ? fmtNum(v) : String(v); }
function show(v) { return typeof v === 'string' ? '"' + v + '"' : fmt(v); }
var OP_NAME = { '+': '+', '-': '-', '*': '*', '/': '/', div: 'div', mod: 'mod', neg: '-' };

function num(v, op) { if (typeof v !== 'number') fail(OP_NAME[op] + ' needs numbers, but got ' + kindOf(v) + ' (' + show(v) + ').'); return v; }
function bool(v, op) { if (typeof v !== 'boolean') fail('"' + op + '" needs true/false values, but got ' + kindOf(v) + ' (' + show(v) + ').'); return v; }
function finite(n) { if (!isFinite(n)) fail('That number is too large.'); return n; }

function evalExpr(e, vars) {
  var a, b;
  switch (e.k) {
    case 'val': return e.v;
    case 'var':
      if (!(e.n in vars)) fail(e.n + ' has no value yet.');
      return vars[e.n];
    case 'un':
      a = evalExpr(e.a, vars);
      return e.op === 'neg' ? -num(a, 'neg') : !bool(a, 'not');
    case 'bin':
      if (e.op === 'and') return bool(evalExpr(e.a, vars), 'and') && bool(evalExpr(e.b, vars), 'and');
      if (e.op === 'or') return bool(evalExpr(e.a, vars), 'or') || bool(evalExpr(e.b, vars), 'or');
      a = evalExpr(e.a, vars); b = evalExpr(e.b, vars);
      switch (e.op) {
        case '+':
          if (typeof a === 'string' && typeof b === 'string') return a + b;
          if (typeof a === 'number' && typeof b === 'number') return finite(a + b);
          fail('+ needs two numbers or two pieces of text, but got ' + kindOf(a) + ' and ' + kindOf(b) + '.');
          break;
        case '-': return finite(num(a, '-') - num(b, '-'));
        case '*': return finite(num(a, '*') * num(b, '*'));
        case '/': case 'div': case 'mod':
          num(a, e.op); num(b, e.op);
          if (b === 0) fail('Cannot divide by zero.');
          if (e.op === '/') return finite(a / b);
          // the Python rule: div rounds down, mod takes the sign of the divisor
          var q = Math.floor(a / b);
          if (e.op === 'div') return finite(q);
          var r = a % b;
          return (r !== 0 && (r < 0) !== (b < 0)) ? r + b : r + 0;   // + 0 turns -0 into 0
        default:
          if (typeof a !== typeof b) fail('Cannot compare ' + kindOf(a) + ' (' + show(a) + ') with ' + kindOf(b) + ' (' + show(b) + ').');
          if (e.op === '==') return a === b;
          if (e.op === '!=') return a !== b;
          if (typeof a === 'boolean') fail('true/false values can only be compared with = or !=.');
          return e.op === '<' ? a < b : e.op === '<=' ? a <= b : e.op === '>' ? a > b : a >= b;
      }
  }
}

/* an input value that reads as a number becomes a number; anything else is text */
function coerceInput(v) {
  if (typeof v === 'number') return v;
  var s = String(v).trim();
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : s;
}

/* ================= checking a chart ================= */
/* compile(chart, opts) -> { nodes, start, problems }
   problems: [{ node (index or null), code, msg }]. opts.noDecision: the
   assignment hides the Decision shape.                                     */
function compile(chart, opts) {
  opts = opts || {};
  var src = chart.nodes || [], edges = chart.edges || [], problems = [];
  function prob(node, code, msg) { problems.push({ node: node, code: code, msg: msg }); }
  var nodes = src.map(function (nd, i) {
    var r = parseNode(nd.kind, nd.text), ports = PORTS[nd.kind] || 0, out = [];
    for (var k = 0; k < ports; k++) out.push(null);
    if (!r.ok) prob(i, (nd.kind !== 'start' && nd.kind !== 'end' && !String(nd.text || '').trim()) ? 'empty' : 'parse', r.msg);
    if (nd.kind === 'decision' && opts.noDecision) prob(i, 'decision-hidden', 'This exercise does not use Decision shapes.');
    return { kind: nd.kind, ast: r.ok ? r.ast : null, out: out };
  });
  edges.forEach(function (e) {
    var f = nodes[e.from], t = nodes[e.to];
    if (!f || !t) return prob(null, 'bad-edge', 'An arrow is not attached at both ends.');
    if (e.port < 0 || e.port >= f.out.length) return prob(e.from, 'bad-edge', f.kind === 'end' ? 'End cannot have an arrow going out.' : 'This shape has too many arrows going out.');
    if (f.out[e.port] !== null) return prob(e.from, 'bad-edge', 'This shape has two arrows leaving the same place.');
    if (t.kind === 'start') return prob(e.to, 'bad-edge', 'Start cannot have an arrow coming in.');
    if (e.from === e.to) return prob(e.from, 'self-loop', 'This shape\u2019s arrow points back at itself. Point it at the shape that comes next.');
    f.out[e.port] = e.to;
  });
  var starts = [], ends = 0;
  nodes.forEach(function (nd, i) { if (nd.kind === 'start') starts.push(i); if (nd.kind === 'end') ends++; });
  if (!starts.length) prob(null, 'no-start', 'The chart needs a Start.');
  if (starts.length > 1) starts.forEach(function (i) { prob(i, 'many-starts', 'A chart has only one Start.'); });
  if (!ends) prob(null, 'no-end', 'The chart needs an End.');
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
  return { nodes: nodes, start: starts.length === 1 ? starts[0] : null, problems: problems };
}
function check(chart, opts) { return compile(chart, opts).problems; }

/* ================= running a chart ================= */
/* start(chart, opts) -> a run. opts: inputs (values handed to Input shapes in
   order), interactive (when the inputs run out, wait and ask instead of
   failing), limit, noDecision.
   run.status: 'blocked' (chart has problems; see run.problems), 'running',
   'waiting' (call run.provide(value); run.want is the name being read),
   'done', 'error' (run.error = { node, msg }), 'limit'.
   run.at is the shape about to run; run.vars, run.names (in order of first
   use), run.out (lines written), run.changed and run.lastEdge describe the
   step just taken.                                                         */
function start(chart, opts) {
  opts = opts || {};
  var c = compile(chart, opts);
  var run = { status: 'running', problems: c.problems, at: c.start, vars: Object.create(null), names: [], out: [],
    steps: 0, changed: [], lastEdge: null, error: null, want: null };
  if (c.problems.length) { run.status = 'blocked'; run.step = run.provide = function () { return run; }; return run; }
  var inputs = (opts.inputs || []).slice(), used = 0, sub = 0, mid = false, limit = opts.limit || STEP_LIMIT;

  function set(name, v) { if (!(name in run.vars)) run.names.push(name); run.vars[name] = v; run.changed.push(name); }
  function go(port) { run.lastEdge = { from: run.at, port: port }; run.at = c.nodes[run.at].out[port]; }

  run.step = function () {
    if (run.status !== 'running') return run;
    var nd = c.nodes[run.at];
    if (!mid) {   // mid: resuming an Input shape that paused to ask for a value
      if (run.steps >= limit) { run.status = 'limit'; return run; }
      run.steps++; run.changed = [];
    }
    try {
      switch (nd.kind) {
        case 'start': go(0); break;
        case 'end': run.status = 'done'; run.lastEdge = null; break;
        case 'process': nd.ast.forEach(function (s) { set(s.name, evalExpr(s.expr, run.vars)); }); go(0); break;
        case 'output': run.out.push(nd.ast.map(function (e) { return fmt(evalExpr(e, run.vars)); }).join(' ')); go(0); break;
        case 'decision':
          var v = evalExpr(nd.ast, run.vars);
          if (typeof v !== 'boolean') fail('A Decision needs a yes/no question, but this gives ' + kindOf(v) + ' (' + show(v) + ').');
          go(v ? 0 : 1); break;
        case 'input':
          for (; sub < nd.ast.length; sub++) {
            if (used >= inputs.length) {
              if (opts.interactive) { run.status = 'waiting'; run.want = nd.ast[sub]; mid = true; return run; }
              fail('The chart asked for more input than was given.');
            }
            set(nd.ast[sub], coerceInput(inputs[used++]));
          }
          sub = 0; mid = false; go(0); break;
      }
    } catch (e) {
      if (!(e instanceof FlowError)) throw e;
      run.status = 'error'; run.error = { node: run.at, msg: e.message };
    }
    return run;
  };
  run.provide = function (value) {
    if (run.status !== 'waiting') return run;
    inputs.push(value); run.status = 'running'; run.want = null;
    return run.step();
  };
  run.inputsUsed = function () { return used; };
  return run;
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
  var o = { inputs: test.in || [], interactive: false, limit: opts && opts.limit, noDecision: opts && opts.noDecision };
  var run = finish(start(chart, o)), res = { pass: false, why: 'ok', got: run.out, line: -1, error: run.error, steps: run.steps };
  if (run.status === 'blocked') res.why = 'blocked';
  else if (run.status === 'error') res.why = 'error';
  else if (run.status === 'limit') res.why = 'limit';
  else { res.line = compareOutput(run.out, test.out || []); if (res.line >= 0) res.why = 'mismatch'; else res.pass = true; }
  return res;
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

var FLOW = { toMermaid: toMermaid, STEP_LIMIT: STEP_LIMIT, PORTS: PORTS, parseNode: parseNode, compile: compile, check: check, start: start, finish: finish,
  runTest: runTest, compareOutput: compareOutput, coerceInput: coerceInput, fmt: fmt, evalExpr: evalExpr };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOW; else root.FLOW = FLOW;
})(typeof window !== 'undefined' ? window : this);
