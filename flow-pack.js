/* flow-pack.js: turns a chart, or an authored prompt, into the short text that
   rides in the link, and back. No page code. Works in the page
   (window.FLOWPACK) and under node 18+ (module.exports) for tests.

   A chart is { nodes: [{ kind, text, x, y }], edges: [{ from, port, to }] },
   x and y in grid cells. A prompt is { title, text, tests: [{ in, out }] }.

   Packed form: one flag character, then URL-safe base64.
     '0' = the compact text as it is      '1' = the compact text, deflated
   The packer keeps whichever is shorter. This is link format v=1: once
   students have submitted links, change it only by adding a new version.   */
(function (root) {
'use strict';

var LIMITS = { nodes: 60, nodeText: 120, grid: 4095, title: 80, prompt: 800, tests: 8, testItems: 20, testItem: 80, unpacked: 20000,
  link: 4000 };   // longest submission link the page will make
var A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
var NONE = 63;                                  // "no arrow" (node numbers stop at 59)
var REC = '\x1e', ITEM = '\x1f', HALF = '\x1d'; // separators; never allowed inside text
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
    if (txt.length > LIMITS.nodeText) fail('The link is damaged.');
    chart.nodes.push({ kind: kind, text: txt, x: x, y: y });
  });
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
    .concat(tests.map(function (t) { return list(t.in, 'inputs') + HALF + list(t.out, 'output lines'); })).join(REC);
}
function textToPrompt(text) {
  var recs = text.split(REC);
  if (recs.length < 2 || recs.length > 2 + LIMITS.tests || recs[0].length > LIMITS.title || recs[1].length > LIMITS.prompt) fail('The link is damaged.');
  return { title: recs[0], text: recs[1], tests: recs.slice(2).map(function (r) {
    var h = r.split(HALF);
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
async function packText(text) {
  var bytes = new TextEncoder().encode(text);
  var raw = '0' + toB64(bytes);
  var small = '1' + toB64(await pipe(bytes, new CompressionStream('deflate-raw'), 1e7));
  return small.length < raw.length ? small : raw;
}
async function unpackText(packed) {
  packed = String(packed || '');
  var bytes = fromB64(packed.slice(1));
  if (packed[0] === '1') {
    try { bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), LIMITS.unpacked); }
    catch (e) { fail('The link is damaged.'); }
  } else if (packed[0] !== '0' || bytes.length > LIMITS.unpacked) fail('The link is damaged.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { fail('The link is damaged.'); }
}

/* all four return promises; the unpackers reject with a PackError on a damaged link */
function packChart(chart) { return Promise.resolve().then(function () { return packText(chartToText(chart)); }); }
function unpackChart(packed) { return unpackText(packed).then(textToChart); }
function packPrompt(prompt) { return Promise.resolve().then(function () { return packText(promptToText(prompt)); }); }
function unpackPrompt(packed) { return unpackText(packed).then(textToPrompt); }

var FLOWPACK = { VERSION: 1, LIMITS: LIMITS, PackError: PackError, packChart: packChart, unpackChart: unpackChart,
  packPrompt: packPrompt, unpackPrompt: unpackPrompt, chartToText: chartToText, textToChart: textToChart,
  promptToText: promptToText, textToPrompt: textToPrompt, packText: packText, unpackText: unpackText };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWPACK; else root.FLOWPACK = FLOWPACK;
})(typeof window !== 'undefined' ? window : this);
