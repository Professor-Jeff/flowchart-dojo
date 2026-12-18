/* measure-links.js: how long are real submission links?
   Run with:  node measure-links.js  (node 18 or later)                      */
'use strict';
var zlib = require('zlib');
var PACK = require('./flow-pack.js');
var SAMPLES = require('./flow-samples.js');

/* Everything in a submission link except the chart and the prompt. The page
   address is an assumption (the other dojos sit under this site).           */
var BASE = 'https://professor-jeff.github.io/flowchart-dojo/';
var NAME = encodeURIComponent('Maria Hernandez-Lopez');
var STAMP = Date.now().toString(36), SEAL = 'x'.repeat(14);
function link(q, a) { return BASE + '#v=1&q=' + q + '&lock=1&name=' + NAME + '&a=' + a + '&t0=' + STAMP + '&at=' + STAMP + '&z=' + SEAL; }
function assignment(q) { return BASE + '#v=1&q=' + q + '&lock=1'; }
function practice(a) { return BASE + '#v=1&b=3&s=k7m2pq&name=' + NAME + '&a=' + a + '&t0=' + STAMP + '&at=' + STAMP + '&z=' + SEAL; }
function jsonDeflated(chart) { return zlib.deflateRawSync(Buffer.from(JSON.stringify(chart))).toString('base64url').length + 1; }
function pad(s, n) { s = String(s); return n < 0 ? s.padStart(-n) : s.padEnd(n); }

(async function () {
  var cols = [['chart', 30], ['shapes', -6], ['as text', -8], ['chart a=', -9], ['(JSON)', -7], ['prompt q=', -10], ['assign.', -8], ['practice', -9], ['SUBMIT', -7]];
  console.log(cols.map(function (c) { return pad(c[0], c[1]); }).join(' '));
  console.log(cols.map(function (c) { return '-'.repeat(Math.abs(c[1])); }).join(' '));
  async function row(label, chart, prompt) {
    var a = await PACK.packChart(chart), q = await PACK.packPrompt(prompt);
    var shapes = chart.nodes.length + (chart.boxes || []).reduce(function (n, b) { return n + b.nodes.length; }, 0);
    var cells = [label, shapes, (chart.boxes ? PACK.programToText(chart) : PACK.chartToText(chart)).length, a.length, jsonDeflated(chart), q.length, assignment(q).length, practice(a).length, link(q, a).length];
    console.log(cells.map(function (v, i) { return pad(v, cols[i][1]); }).join(' '));
    return link(q, a).length;
  }
  for (var name of Object.keys(SAMPLES.typical)) { var s = SAMPLES.typical[name](); await row(name, s.chart, s.prompt); }
  var big = SAMPLES.typical['Grade report']().prompt;
  await row('60 shapes, ordinary text', SAMPLES.sixtyOrdinary(), big);
  await row('60 shapes, ordinary, max prompt', SAMPLES.sixtyOrdinary(), SAMPLES.fullPrompt());
  await row('LIMIT: 60 full shapes, max prompt', SAMPLES.sixtyFull(), SAMPLES.fullPrompt());
  console.log('');
  for (var bname of Object.keys(SAMPLES.boxed)) { var bs = SAMPLES.boxed[bname](); await row(bname, bs.chart, bs.prompt); }
  await row('LIMIT: 12 boxes, 150 shapes', SAMPLES.twelveBoxes(), big);
  console.log('\nAll lengths are characters. "chart a=" and "prompt q=" are the packed fields; "(JSON)" is the chart as deflated JSON, for comparison.');
  console.log('"assign." is the link the instructor posts; "practice" a practice submission; SUBMIT a full assignment submission.');
  console.log('Fixed part of a submission link (address, name, timestamps, seal): ' + link('', '').length + ' characters.');
})();
