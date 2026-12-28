/* flow-fprg.js: reads a Flowgorithm program file (.fprg) and turns it into a
   chart. One way only: the dojo never writes .fprg. No page code. Works in the
   page (window.FLOWFPRG) and under node (module.exports) for tests.

   A .fprg file is XML:
     flowgorithm > attributes > attribute (name, value)
     flowgorithm > function (name, type, variable) > parameters > parameter (name)
                                                   > body > statements
   Statements: declare, assign (variable, expression), input (variable),
   output (expression), call (expression), if (expression) > then / else,
   while (expression), do (expression), for (variable, start, end, step,
   direction), with a loop's body as its direct children.
   This was worked out from files saved by Flowgorithm, not from a published
   description of the format, so anything unrecognised is skipped and reported.

   A Flowgorithm program is nested (an "if" holds its branches). A chart here is
   shapes and arrows, so each statement becomes shapes placed on the grid:
     if     a Decision; the yes side runs on below it, the no side to its right
     while  a Decision with its body to the right, leading back to it
     for    a Process (set the counter), a Decision, the body, a Process (step)
     do     the body, then a Decision whose yes arrow goes back to the top
   The function called Main becomes the chart; every other function becomes a
   box (chart.boxes), with its parameters as givens and its return variable as
   its result.                                                               */
(function (root) {
'use strict';

function FprgError(msg) { this.message = msg; }
FprgError.prototype = Object.create(Error.prototype);
function fail(msg) { throw new FprgError(msg); }

/* ================= a small XML reader =================
   Enough for these files: elements, attributes, self-closing tags, the usual
   entities. Text between tags, comments and the <?xml ?> line are ignored.
   -> { tag, attrs: { name: value }, kids: [ ... ] }                         */
var ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
function decode(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, function (all, e) {
    if (e[0] === '#') { var n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
    return Object.prototype.hasOwnProperty.call(ENT, e) ? ENT[e] : all;
  });
}
function readXml(text) {
  text = String(text || '');
  if (text.length > 2000000) fail('This file is too big to be a Flowgorithm program.');
  var i = 0, n = text.length, top = { tag: '', attrs: {}, kids: [] }, stack = [top], count = 0;
  var TAG = /^<([A-Za-z_][\w.\-]*)((?:\s+[A-Za-z_:][\w:.\-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/;
  while (i < n) {
    var lt = text.indexOf('<', i);
    if (lt < 0) break;
    if (text.startsWith('<!--', lt)) { var c = text.indexOf('-->', lt); if (c < 0) fail('This is not a complete XML file.'); i = c + 3; continue; }
    if (text.startsWith('<?', lt)) { var q = text.indexOf('?>', lt); if (q < 0) fail('This is not a complete XML file.'); i = q + 2; continue; }
    if (text.startsWith('<!', lt)) { var d = text.indexOf('>', lt); if (d < 0) fail('This is not a complete XML file.'); i = d + 1; continue; }
    if (text[lt + 1] === '/') {
      var gt = text.indexOf('>', lt), name = text.slice(lt + 2, gt < 0 ? n : gt).trim();
      if (gt < 0 || stack.length < 2 || stack[stack.length - 1].tag !== name) fail('This is not a well-formed XML file.');
      stack.pop(); i = gt + 1; continue;
    }
    var m = TAG.exec(text.slice(lt, lt + 20000));
    if (!m) fail('This is not a well-formed XML file.');
    if (++count > 20000) fail('This file is too big to be a Flowgorithm program.');
    var node = { tag: m[1], attrs: {}, kids: [] }, re = /([A-Za-z_:][\w:.\-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, a;
    while ((a = re.exec(m[2]))) node.attrs[a[1]] = decode(a[2] !== undefined ? a[2] : a[3]);
    stack[stack.length - 1].kids.push(node);
    if (!m[3]) { if (stack.length > 200) fail('This file is nested too deeply.'); stack.push(node); }
    i = lt + m[0].length;
  }
  if (stack.length !== 1 || top.kids.length !== 1) fail('This is not a well-formed XML file.');
  return top.kids[0];
}
function kids(node, tag) { return node.kids.filter(function (k) { return k.tag === tag; }); }
function kid(node, tag) { return kids(node, tag)[0] || null; }

/* ================= statements -> shapes ================= */
var ROW = 6, COL = 16, X0 = 14;      // grid cells between rows of shapes and between columns
function oneLine(s) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim(); }
var raw = oneLine;

/* Flowgorithm ignores capitals in names (Total and total are one variable) and the dojo does not. So each name is given
   ONE spelling as the file is read: the one in its Declare (or its parameter list, or where it is first met), and a call
   takes the spelling of the function it calls. Text between quotes, the notation's own words and built-in functions are left as they are.
   vars: { lower-case name: the spelling to use } for this function; fns: the same for the file's function names. */
var KEEP = { 'true': 1, 'false': 1, and: 1, or: 1, not: 1, mod: 1, pi: 1 };
function canon(text, vars, fns) {
  return text.replace(/"[^"]*"?|'[^']*'?|[\p{L}_][\p{L}\p{N}_]*/gu, function (w, at) {
    if (w[0] === '"' || w[0] === "'") return w;
    var low = w.toLowerCase();
    if (/^\s*\(/.test(text.slice(at + w.length))) return fns[low] || w;       // a call: one of the file's functions, else a built-in one
    if (KEEP[low]) return w;
    if (!vars[low]) vars[low] = w;
    return vars[low];
  });
}

/* -> { nodes, edges } for one function; notes: things to tell the user (a Set-like object of text -> count) */
var REAL_FN = { sqrt: 1, sin: 1, cos: 1, tan: 1, arcsin: 1, arccos: 1, arctan: 1, ln: 1, log: 1, log10: 1, toreal: 1 };
function build(fn, isMain, notes, fns, ftypes) {
  ftypes = ftypes || {};
  var nodes = [], edges = [], vars = Object.create(null);
  fns = fns || {};
  function oneLine(s) { return canon(raw(s), vars, fns); }
  /* the spellings to keep, and each variable's Flowgorithm type: parameters and the return variable first, then every Declare, wherever it sits */
  var types = Object.create(null);
  function typed(name, type) { var n = oneLine(name); if (n) types[n.toLowerCase()] = raw(type); }
  (kid(fn, 'parameters') ? kids(kid(fn, 'parameters'), 'parameter') : []).forEach(function (p) { typed(p.attrs.name, p.attrs.type); });
  if (raw(fn.attrs.type) !== 'None') typed(fn.attrs.variable, fn.attrs.type);
  (function declared(list) {
    list.forEach(function (st) {
      if (st.tag === 'declare') { var nm = st.attrs.name !== undefined ? st.attrs.name : String(st.attrs.variables || '').replace(/\[[^\]]*\]/g, ''); raw(nm).split(',').forEach(function (x) { if (x.trim()) typed(x.trim(), st.attrs.type); }); }
      declared(st.kids);
    });
  })((kid(fn, 'body') || { kids: [] }).kids);
  function typeOf(target) { return types[target.replace(/\[.*$/, '').trim().toLowerCase()]; }
  /* could this value have a fraction? Division, a power, a decimal point, pi, a Real variable, or a function that gives a Real */
  function fractional(expr) {
    var bare = expr.replace(/"[^"]*"|'[^']*'/g, '""'), yes = /[\/^]|\d\.\d|(^|[^\w.])\.\d/.test(bare);
    bare.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, function (w, at) {
      var low = w.toLowerCase(), call = /^\s*\(/.test(bare.slice(at + w.length));
      if (call ? (ftypes[low] === 'Real' || REAL_FN[low]) : (low === 'pi' || types[low] === 'Real')) yes = true;
      return w;
    });
    return yes;
  }
  function note(msg) { notes[msg] = (notes[msg] || 0) + 1; }
  function add(kind, text, x, y) { nodes.push({ kind: kind, text: text, x: x, y: y }); return nodes.length - 1; }
  function link(pending, to) { pending.forEach(function (p) { edges.push({ from: p.from, port: p.port, to: to }); }); }
  /* seq: place the statements one under another from (x, y); pending: the arrows waiting for the next shape.
     -> { pending, y: the next free row, w: columns used, first: the first shape placed (or null) } */
  function seq(list, x, y, pending) {
    var w = 0, first = null;
    function placed(n) { if (first === null) first = n; }
    function simple(kind, text) { var n = add(kind, text, x, y); link(pending, n); placed(n); pending = [{ from: n, port: 0 }]; y += ROW; w = Math.max(w, 1); }
    function body(st) { var b = st.kids.filter(function (k) { return k.tag !== 'more'; }); return b.length ? b : [{ tag: '(empty)', attrs: {}, kids: [] }]; }   // a loop must hold something: an arrow cannot go from a shape to itself
    list.forEach(function (st) {
      var a = st.attrs, d, b, r;
      switch (st.tag) {
        case 'declare':
          /* an array Declare becomes  name ← List(size) . The oldest files write it as variables="name[size]" */
          var arrays = [], old = /^\s*([^\[\],]+)\[(.+)\]\s*$/.exec(a.variables || '');
          if (a.array === 'True') oneLine(a.name).split(',').forEach(function (nm) { if (nm.trim()) arrays.push(nm.trim() + ' ← List(' + (oneLine(a.size) || '0') + ')'); });
          else if (a.name === undefined && old) arrays.push(old[1].trim() + ' ← List(' + oneLine(old[2]) + ')');
          if (arrays.length) { simple('process', arrays.join('\n')); note('A Declare for an array became a Process that makes a list of that size, like  a ← List(10)'); }
          else note('Declare shapes were left out: here a variable is created the first time it is set.');
          break;
        case 'assign':
          /* Flowgorithm drops the fraction when a value goes into an Integer variable. Here that is said in the chart, with Int( ), where it could matter */
          d = oneLine(a.expression);
          if (typeOf(oneLine(a.variable)) === 'Integer' && fractional(d)) { d = 'Int(' + d + ')'; note('A value set into a whole-number (Integer) variable was wrapped in Int( ), which drops the fraction as Flowgorithm does.'); }
          simple('process', oneLine(a.variable) + ' ← ' + d); break;
        case 'input':
          simple('input', oneLine(a.variable));
          /* Flowgorithm keeps whatever is typed into a String variable as text, digits included. Here 12 typed at an Input is a number, so it is turned back into text */
          if (typeOf(oneLine(a.variable)) === 'String') { simple('process', oneLine(a.variable) + ' ← ToString(' + oneLine(a.variable) + ')'); note('An Input into a text (String) variable is followed by a Process that turns the value into text with ToString( ), so that digits typed there are text, as in Flowgorithm.'); }
          break;
        case 'output':
          if (a.newline === 'False') note('An Output set not to end its line: here every Output ends the line.');
          simple('output', oneLine(a.expression)); break;
        case 'call': d = oneLine(a.expression); simple('process', /^[\p{L}_][\p{L}\p{N}_]*$/u.test(d) ? d + '()' : d); break;      // Flowgorithm lets a call to a function that is given nothing be written without its ( )
        case '(empty)': simple('process', ''); note('An empty loop was given an empty Process, to be filled in.'); break;
        case 'if':
          d = add('decision', oneLine(a.expression), x, y); link(pending, d); placed(d);
          var t = seq((kid(st, 'then') || { kids: [] }).kids, x, y + ROW, [{ from: d, port: 0 }]);
          var e = seq((kid(st, 'else') || { kids: [] }).kids, x + Math.max(1, t.w) * COL, y + ROW, [{ from: d, port: 1 }]);
          pending = t.pending.concat(e.pending); y = Math.max(t.y, e.y, y + ROW); w = Math.max(w, Math.max(1, t.w) + e.w);
          break;
        case 'while':
          d = add('decision', oneLine(a.expression), x, y); link(pending, d); placed(d);
          b = seq(body(st), x + COL, y, [{ from: d, port: 0 }]);
          link(b.pending, d);
          pending = [{ from: d, port: 1 }]; y = Math.max(y + ROW, b.y); w = Math.max(w, 1 + b.w);
          break;
        case 'for':
          var v = oneLine(a.variable), step = oneLine(a.step) || '1', back = a.direction === 'dec' || /^-/.test(step);
          if (back && !/^-/.test(step)) step = '-' + step;
          r = add('process', v + ' ← ' + oneLine(a.start), x, y); link(pending, r); placed(r);
          d = add('decision', v + (back ? ' >= ' : ' <= ') + oneLine(a.end), x, y + ROW); edges.push({ from: r, port: 0, to: d });
          b = seq(st.kids.filter(function (k) { return k.tag !== 'more'; }), x + COL, y + ROW, [{ from: d, port: 0 }]);
          var inc = add('process', v + ' ← ' + v + (back ? ' - ' + step.slice(1) : ' + ' + step), x + COL, b.y);
          link(b.pending, inc); edges.push({ from: inc, port: 0, to: d });
          pending = [{ from: d, port: 1 }]; y = Math.max(y + 2 * ROW, b.y + ROW); w = Math.max(w, 1 + Math.max(1, b.w));
          break;
        case 'do':
          b = seq(body(st), x, y, pending); placed(b.first);
          d = add('decision', oneLine(a.expression), x, b.y); link(b.pending, d);
          edges.push({ from: d, port: 0, to: b.first });
          pending = [{ from: d, port: 1 }]; y = b.y + ROW; w = Math.max(w, b.w, 1);
          break;
        case 'more': case 'comment': case 'breakpoint': break;      // nothing to run
        default: note('A “' + st.tag + '” shape is not something the dojo has: it was left out.');
      }
    });
    return { pending: pending, y: y, w: w, first: first };
  }
  var params = kid(fn, 'parameters'), given = params ? kids(params, 'parameter').map(function (p) { return oneLine(p.attrs.name); }).filter(Boolean) : [];
  var s = add('start', isMain ? '' : given.join(', '), X0, 2);
  var r = seq((kid(fn, 'body') || { kids: [] }).kids, X0, 2 + ROW, [{ from: s, port: 0 }]);
  var gives = oneLine(fn.attrs.variable), none = !gives || raw(fn.attrs.type) === 'None';
  link(r.pending, add('end', isMain || none ? '' : gives, X0, r.y));
  return { nodes: nodes, edges: edges };
}

/* read(text) -> { title, chart: { nodes, edges, boxes }, functions: [names, Main first], notes: [text] }
   Throws FprgError (with a message for the user) when the file is not a Flowgorithm program. */
function read(text) {
  var doc = readXml(text);
  if (doc.tag !== 'flowgorithm') fail('This is not a Flowgorithm file: it does not begin with <flowgorithm>.');
  var fns = kids(doc, 'function');
  if (!fns.length) fail('This Flowgorithm file holds no program.');
  var main = fns.filter(function (f) { return oneLine(f.attrs.name).toLowerCase() === 'main'; })[0] || fns[0];
  var names = Object.create(null), ftypes = Object.create(null);
  fns.forEach(function (f) { var nm = oneLine(f.attrs.name); if (f !== main && nm && !names[nm.toLowerCase()]) { names[nm.toLowerCase()] = nm; ftypes[nm.toLowerCase()] = oneLine(f.attrs.type); } });
  var notes = {}, chart = build(main, true, notes, names, ftypes);
  chart.boxes = fns.filter(function (f) { return f !== main; }).map(function (f) {
    var b = build(f, false, notes, names, ftypes);
    return { name: oneLine(f.attrs.name), desc: '', nodes: b.nodes, edges: b.edges };
  });
  var title = '', at = kid(doc, 'attributes');
  if (at) kids(at, 'attribute').forEach(function (k) { if (k.attrs.name === 'name') title = oneLine(k.attrs.value); });
  return { title: title, chart: chart, functions: [oneLine(main.attrs.name) || 'Main'].concat(chart.boxes.map(function (b) { return b.name; })),
    notes: Object.keys(notes).map(function (k) { return notes[k] > 1 ? k + ' (' + notes[k] + ' times)' : k; }) };
}

var FLOWFPRG = { read: read, readXml: readXml, FprgError: FprgError };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWFPRG; else root.FLOWFPRG = FLOWFPRG;
})(typeof window !== 'undefined' ? window : this);
