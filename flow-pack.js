/* flow-pack.js: turns a chart, or an authored prompt, into the short text that
   rides in the link, and back. No page code. Works in the page
   (window.FLOWPACK) and under node 18+ (module.exports) for tests.

   A chart is { nodes: [{ kind, text, x, y }], edges: [{ from, port, to }] },
   x and y in grid cells. A prompt is { title, text, tests: [{ in, out }] }.

   A chart may carry function boxes: chart.boxes = [{ name, desc, nodes,
   edges }], each a chart of its own (see flow-core.js).

   Packed form: one flag character, then URL-safe base64.
     '0' = the compact text as it is      '1' = the compact text, deflated
     '2' and '3' = the same two, for a chart that carries boxes
   The packer keeps whichever of the pair is shorter. The flag says which
   layout follows, so the two never need telling apart by anything else in
   the link. A chart without boxes is packed exactly as it always was ('0' or
   '1'); those links are read as before, and so are links made before boxes
   existed. Once students have submitted links, change a layout only by adding
   a new flag.                                                               */
(function (root) {
'use strict';

var LIMITS = { nodes: 60, nodeText: 120, grid: 4095, title: 80, prompt: 800, tests: 8, testItems: 20, testItem: 80, unpacked: 20000,
  link: 4000,     // longest submission link the page will make
  boxes: 12, boxName: 30, boxDesc: 120,   // function boxes in one chart, and the length of a box's name and description
  allNodes: 150 };                        // shapes in the main chart and all its boxes together (each still at most `nodes`)
var A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
var NONE = 63;                                  // "no arrow" (node numbers stop at 59)
var REC = '\x1e', ITEM = '\x1f', HALF = '\x1d'; // separators; never allowed inside text
var PART = '\x1c';                              // between the main chart and each box
var KINDS = { start: 'S', end: 'E', input: 'I', output: 'O', process: 'P', decision: 'D' };
var KIND_OF = {}; Object.keys(KINDS).forEach(function (k) { KIND_OF[KINDS[k]] = k; });
var PORTS = { start: 1, end: 0, input: 1, output: 1, process: 1, decision: 2 };

function PackError(msg) { this.message = msg; }
PackError.prototype = Object.create(Error.prototype);
function fail(msg) { throw new PackError(msg); }

function clean(s, max, what) {
  s = String(s === undefined || s === null ? '' : s).replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f]/g, '').trim();
  if (s.length > max) fail(what + ' is longer than ' + max + ' characters.');
  return s;
}
function two(n) { n = Math.max(0, Math.min(LIMITS.grid, Math.round(n) || 0)); return A64[n >> 6] + A64[n & 63]; }
function digit(c) { var i = A64.indexOf(c); if (i < 0 || c === '' || c === undefined) fail('The link is damaged.'); return i; }

/* ================= chart <-> compact text ================= */
/* one record per shape: kind letter, x (2 chars), y (2 chars), one character
   per arrow out (the shape it goes to), then the shape's text               */
function chartToText(chart) {
  var nodes = chart.nodes || [];
  if (nodes.length > LIMITS.nodes) fail('A chart can have at most ' + LIMITS.nodes + ' shapes.');
  var outs = nodes.map(function (nd) {
    if (!KINDS[nd.kind]) fail('Unknown kind of shape.');
    var o = []; for (var k = 0; k < PORTS[nd.kind]; k++) o.push(NONE); return o;
  });
  (chart.edges || []).forEach(function (e) {   // arrows the checker would refuse are simply not kept
    if (outs[e.from] && e.port >= 0 && e.port < outs[e.from].length && e.to >= 0 && e.to < nodes.length && e.to === Math.floor(e.to)) outs[e.from][e.port] = e.to;
  });
  return nodes.map(function (nd, i) {
    return KINDS[nd.kind] + two(nd.x) + two(nd.y) + outs[i].map(function (t) { return A64[t]; }).join('') + clean(nd.text, LIMITS.nodeText, 'The text in a shape');
  }).join(REC);
}
function textToChart(text) {
  var chart = { nodes: [], edges: [] };
  if (text === '') return chart;
  var recs = text.split(REC);
  if (recs.length > LIMITS.nodes) fail('The link is damaged.');
  recs.forEach(function (r, i) {
    var kind = KIND_OF[r[0]];
    if (!kind) fail('The link is damaged.');
    var x = digit(r[1]) * 64 + digit(r[2]), y = digit(r[3]) * 64 + digit(r[4]), n = PORTS[kind];
    for (var k = 0; k < n; k++) {
      var t = digit(r[5 + k]);
      if (t === NONE) continue;
      if (t >= recs.length) fail('The link is damaged.');
      chart.edges.push({ from: i, port: k, to: t });
    }
    var txt = r.slice(5 + n);
    if (txt.length > LIMITS.nodeText || /[\x00-\x09\x0b-\x1f]/.test(txt)) fail('The link is damaged.');      // no packer ever leaves a control character in a shape's text
    chart.nodes.push({ kind: kind, text: txt, x: x, y: y });
  });
  return chart;
}

/* ================= chart with boxes <-> compact text ================= */
/* the main chart as above, then for each box: PART, its name, ITEM, its
   description, HALF, and the box's own shapes laid out like a chart's.
   A box's name is kept as typed, even one the checker would refuse: a link
   has to hold work in progress.                                             */
function programToText(chart) {
  var boxes = chart.boxes || [], count = (chart.nodes || []).length;
  if (boxes.length > LIMITS.boxes) fail('A chart can have at most ' + LIMITS.boxes + ' functions.');
  var parts = [chartToText(chart)].concat(boxes.map(function (b) {
    count += (b.nodes || []).length;
    return clean(b.name, LIMITS.boxName, 'The name of a function').replace(/\n/g, ' ') + ITEM + clean(b.desc, LIMITS.boxDesc, 'The description of a function').replace(/\n/g, ' ') + HALF + chartToText(b);
  }));
  if (count > LIMITS.allNodes) fail('A chart and its functions can have at most ' + LIMITS.allNodes + ' shapes altogether.');
  return parts.join(PART);
}
function textToProgram(text) {
  var parts = text.split(PART), count = 0;
  if (parts.length - 1 > LIMITS.boxes) fail('The link is damaged.');
  var chart = textToChart(parts[0]);
  count = chart.nodes.length;
  chart.boxes = parts.slice(1).map(function (p) {
    var h = p.indexOf(HALF), head = h < 0 ? [] : p.slice(0, h).split(ITEM);
    if (head.length !== 2 || head[0].length > LIMITS.boxName || head[1].length > LIMITS.boxDesc) fail('The link is damaged.');
    var b = textToChart(p.slice(h + 1));
    count += b.nodes.length;
    return { name: head[0], desc: head[1], nodes: b.nodes, edges: b.edges };
  });
  if (count > LIMITS.allNodes) fail('The link is damaged.');
  return chart;
}

/* ================= prompt <-> compact text ================= */
function list(items, what) {
  items = items || [];
  if (items.length > LIMITS.testItems) fail('A test case can have at most ' + LIMITS.testItems + ' ' + what + '.');
  return items.map(function (v) { return clean(v, LIMITS.testItem, 'A test value').replace(/\n/g, ' ') + ITEM; }).join('');
}
function unlist(s) {
  if (s === undefined) fail('The link is damaged.');
  var items = s.split(ITEM);
  if (items.pop() !== '' || items.length > LIMITS.testItems) fail('The link is damaged.');
  return items;
}
function promptToText(p) {
  var tests = p.tests || [];
  if (tests.length > LIMITS.tests) fail('A prompt can have at most ' + LIMITS.tests + ' test cases.');
  return [clean(p.title, LIMITS.title, 'The title').replace(/\n/g, ' '), clean(p.text, LIMITS.prompt, 'The prompt')]
    .concat(tests.map(function (t) {
      // a test of one function has three parts: its name, what it is given, and what it should return
      if (typeof t.fn === 'string') return clean(t.fn, LIMITS.boxName, 'A function’s name').replace(/\n/g, ' ') + HALF + list(t.given, 'given values') + HALF + list([t.result === undefined ? '' : t.result].concat(t.after === undefined || t.after === '' ? [] : [t.after]), 'results');
      return list(t.in, 'inputs') + HALF + list(t.out, 'output lines');
    })).join(REC);
}
function textToPrompt(text) {
  var recs = text.split(REC);
  if (recs.length < 2 || recs.length > 2 + LIMITS.tests || recs[0].length > LIMITS.title || recs[1].length > LIMITS.prompt) fail('The link is damaged.');
  return { title: recs[0], text: recs[1], tests: recs.slice(2).map(function (r) {
    var h = r.split(HALF);
    if (h.length === 3) {
      var res = unlist(h[2]);
      if (res.length < 1 || res.length > 2 || !h[0] || h[0].length > LIMITS.boxName || h[0].indexOf(ITEM) >= 0) fail('The link is damaged.');
      var ft = { fn: h[0], given: unlist(h[1]), result: res[0] };
      if (res.length === 2) ft.after = res[1];      // what the list it was handed should end up as
      return ft;
    }
    if (h.length !== 2) fail('The link is damaged.');
    return { in: unlist(h[0]), out: unlist(h[1]) };
  }) };
}

/* ================= text <-> packed ================= */
function toB64(bytes) {
  var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) fail('The link is damaged.');
  var bin; try { bin = atob(s.replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { fail('The link is damaged.'); }
  var out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
/* through the browser's built-in deflate; the output is capped so a crafted link cannot balloon */
async function pipe(bytes, stream, cap) {
  var reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), chunks = [], total = 0;
  for (;;) {
    var r = await reader.read();
    if (r.done) break;
    total += r.value.length;
    if (total > cap) { try { await reader.cancel(); } catch (e) {} fail('The link is damaged.'); }
    chunks.push(r.value);
  }
  var out = new Uint8Array(total), at = 0;
  chunks.forEach(function (c) { out.set(c, at); at += c.length; });
  return out;
}
/* flags: the pair of flag characters to use, 'as it is' first: '01' (the default) or '23' */
async function packText(text, flags) {
  flags = flags || '01';
  var bytes = new TextEncoder().encode(text);
  if (bytes.length > LIMITS.unpacked) fail('This is too big to fit in a link.');      // or the reader would refuse what we made
  var raw = flags[0] + toB64(bytes);
  var small = flags[1] + toB64(await pipe(bytes, new CompressionStream('deflate-raw'), 1e7));
  return small.length < raw.length ? small : raw;
}
/* -> the text; flags: the pair the flag character must belong to */
async function unpackText(packed, flags) {
  flags = flags || '01';
  packed = String(packed || '');
  var bytes = fromB64(packed.slice(1));
  if (packed[0] === flags[1]) {
    try { bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), LIMITS.unpacked); }
    catch (e) { fail('The link is damaged.'); }
  } else if (packed[0] !== flags[0] || bytes.length > LIMITS.unpacked) fail('The link is damaged.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { fail('The link is damaged.'); }
}

/* all four return promises; the unpackers reject with a PackError on a damaged link */
/* a chart with boxes is packed in the boxes layout; one without is packed exactly as before boxes existed */
function hasBoxes(chart) { return !!(chart.boxes && chart.boxes.length); }
function packChart(chart) {
  return Promise.resolve().then(function () { return hasBoxes(chart) ? packText(programToText(chart), '23') : packText(chartToText(chart)); });
}
/* -> the chart; with a boxes list only if the link was packed in the boxes layout */
function unpackChart(packed) {
  var f = String(packed || '')[0];
  return f === '2' || f === '3' ? unpackText(packed, '23').then(textToProgram) : unpackText(packed).then(textToChart);
}
function packPrompt(prompt) { return Promise.resolve().then(function () { return packText(promptToText(prompt)); }); }
function unpackPrompt(packed) { return unpackText(packed).then(textToPrompt); }

var FLOWPACK = { VERSION: 1, LIMITS: LIMITS, PackError: PackError, packChart: packChart, unpackChart: unpackChart,
  packPrompt: packPrompt, unpackPrompt: unpackPrompt, chartToText: chartToText, textToChart: textToChart,
  programToText: programToText, textToProgram: textToProgram,
  promptToText: promptToText, textToPrompt: textToPrompt, packText: packText, unpackText: unpackText };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWPACK; else root.FLOWPACK = FLOWPACK;
})(typeof window !== 'undefined' ? window : this);
