/* flow-samples.js: realistic prompts with a correct chart for each, laid out on
   the grid as a student might. Used by the tests and by measure-links.js.
   Node only (not loaded by the page).                                       */
'use strict';

function builder() {
  var c = { nodes: [], edges: [] };
  c.N = function (kind, text, x, y) { c.nodes.push({ kind: kind, text: text || '', x: x, y: y }); return c.nodes.length - 1; };
  c.E = function (from, to, port) { c.edges.push({ from: from, port: port || 0, to: to }); return c; };
  c.line = function () { for (var i = 0; i + 1 < arguments.length; i++) c.E(arguments[i], arguments[i + 1]); return c; };
  c.done = function () { return { nodes: c.nodes, edges: c.edges }; };
  return c;
}

function evenOdd() {
  var c = builder(), s = c.N('start', '', 20, 2), i = c.N('input', 'n', 20, 7), d = c.N('decision', 'n mod 2 = 0', 20, 12),
    ev = c.N('output', '"even"', 11, 18), od = c.N('output', '"odd"', 29, 18), e = c.N('end', '', 20, 24);
  c.line(s, i, d); c.E(d, ev, 0); c.E(d, od, 1); c.E(ev, e); c.E(od, e);
  return {
    prompt: { title: 'Even or odd', text: 'Read one whole number. Output the word even if it is even, or odd if it is odd.',
      tests: [{ in: ['4'], out: ['even'] }, { in: ['7'], out: ['odd'] }, { in: ['0'], out: ['even'] }, { in: ['-3'], out: ['odd'] }] },
    chart: c.done()
  };
}

function largestOfThree() {
  var c = builder(), s = c.N('start', '', 20, 2), i = c.N('input', 'a, b, c', 20, 7), d1 = c.N('decision', 'a >= b and a >= c', 20, 12),
    oa = c.N('output', 'a', 8, 18), d2 = c.N('decision', 'b >= c', 30, 18), ob = c.N('output', 'b', 22, 24), oc = c.N('output', 'c', 38, 24),
    e = c.N('end', '', 20, 30);
  c.line(s, i, d1); c.E(d1, oa, 0); c.E(d1, d2, 1); c.E(d2, ob, 0); c.E(d2, oc, 1); c.E(oa, e); c.E(ob, e); c.E(oc, e);
  return {
    prompt: { title: 'Largest of three', text: 'Read three numbers. Output the largest of the three. If two or more are tied for largest, output that value once.',
      tests: [{ in: ['3', '9', '4'], out: ['9'] }, { in: ['12', '5', '7'], out: ['12'] }, { in: ['1', '2', '8'], out: ['8'] },
        { in: ['5', '5', '2'], out: ['5'] }, { in: ['-4', '-9', '-1'], out: ['-1'] }] },
    chart: c.done()
  };
}

function sumToN() {
  var c = builder(), s = c.N('start', '', 20, 2), i = c.N('input', 'n', 20, 7), p = c.N('process', 'total ← 0\ni ← 1', 20, 12),
    d = c.N('decision', 'i <= n', 20, 18), b = c.N('process', 'total ← total + i\ni ← i + 1', 33, 18),
    o = c.N('output', 'total', 20, 24), e = c.N('end', '', 20, 29);
  c.line(s, i, p, d); c.E(d, b, 0); c.E(b, d); c.E(d, o, 1); c.E(o, e);
  return {
    prompt: { title: 'Sum of 1 to N', text: 'Read a whole number N. Output the sum 1 + 2 + ... + N. If N is zero or negative, output 0.',
      tests: [{ in: ['5'], out: ['15'] }, { in: ['1'], out: ['1'] }, { in: ['0'], out: ['0'] }, { in: ['100'], out: ['5050'] }, { in: ['-3'], out: ['0'] }] },
    chart: c.done()
  };
}

function countdown() {
  var c = builder(), s = c.N('start', '', 20, 2), i = c.N('input', 'n', 20, 7), d = c.N('decision', 'n > 0', 20, 12),
    o = c.N('output', 'n', 32, 12), p = c.N('process', 'n = n - 1', 32, 18), l = c.N('output', '"Liftoff!"', 20, 24), e = c.N('end', '', 20, 29);
  c.line(s, i, d); c.E(d, o, 0); c.E(o, p); c.E(p, d); c.E(d, l, 1); c.E(l, e);
  return {
    prompt: { title: 'Countdown', text: 'Read a whole number N. Output N, N-1, ... down to 1, each on its own line, then output Liftoff! If N is less than 1, output only Liftoff!',
      tests: [{ in: ['3'], out: ['3', '2', '1', 'Liftoff!'] }, { in: ['1'], out: ['1', 'Liftoff!'] }, { in: ['0'], out: ['Liftoff!'] }] },
    chart: c.done()
  };
}

function averageUntilSentinel() {
  var c = builder(), s = c.N('start', '', 20, 2), p0 = c.N('process', 'total <- 0\ncount <- 0', 20, 7), i = c.N('input', 'x', 20, 12),
    d = c.N('decision', 'x = -1', 20, 17), add = c.N('process', 'total <- total + x\ncount <- count + 1', 34, 17),
    d2 = c.N('decision', 'count = 0', 20, 23), none = c.N('output', '"No values"', 8, 29), avg = c.N('output', 'total / count', 30, 29),
    e = c.N('end', '', 20, 35);
  c.line(s, p0, i, d); c.E(d, d2, 0); c.E(d, add, 1); c.E(add, i); c.E(d2, none, 0); c.E(d2, avg, 1); c.E(none, e); c.E(avg, e);
  return {
    prompt: { title: 'Average until -1', text: 'Read numbers one at a time until the value -1 is read. The -1 is a signal to stop and is not part of the data. Output the average of the numbers that came before it. If there were none, output No values.',
      tests: [{ in: ['4', '8', '-1'], out: ['6'] }, { in: ['10', '-1'], out: ['10'] }, { in: ['-1'], out: ['No values'] },
        { in: ['1', '2', '2', '-1'], out: ['1.66666666667'] }, { in: ['0', '0', '-1'], out: ['0'] }] },
    chart: c.done()
  };
}

/* a large chart, about the size of an end-of-term exercise (27 shapes) */
function gradeReport() {
  var c = builder(), s = c.N('start', '', 30, 2),
    p1 = c.N('process', 'countA ← 0\ncountB ← 0\ncountC ← 0\ncountF ← 0', 30, 7),
    p2 = c.N('process', 'count ← 0\ntotal ← 0', 30, 13),
    p3 = c.N('process', 'highest ← -1\nlowest ← 101', 30, 18),
    i = c.N('input', 'score', 30, 23),
    dStop = c.N('decision', 'score = -1', 30, 28),
    dBad = c.N('decision', 'score < 0 or score > 100', 46, 28),
    oBad = c.N('output', '"Invalid score, try again"', 62, 23),
    pAdd = c.N('process', 'total ← total + score\ncount ← count + 1', 46, 34),
    dHi = c.N('decision', 'score > highest', 46, 40), pHi = c.N('process', 'highest ← score', 62, 40),
    dLo = c.N('decision', 'score < lowest', 46, 46), pLo = c.N('process', 'lowest ← score', 62, 46),
    dA = c.N('decision', 'score >= 90', 46, 52), pA = c.N('process', 'countA ← countA + 1', 62, 52),
    dB = c.N('decision', 'score >= 80', 46, 58), pB = c.N('process', 'countB ← countB + 1', 62, 58),
    dC = c.N('decision', 'score >= 70', 46, 64), pC = c.N('process', 'countC ← countC + 1', 62, 64),
    pF = c.N('process', 'countF ← countF + 1', 46, 70),
    dNone = c.N('decision', 'count = 0', 30, 34), oNone = c.N('output', '"No scores entered"', 14, 40),
    oAvg = c.N('output', '"Average:", total / count', 30, 40), oHi = c.N('output', '"Highest:", highest', 30, 45),
    oLo = c.N('output', '"Lowest:", lowest', 30, 50),
    oCounts = c.N('output', '"A:", countA, "B:", countB, "C:", countC, "F:", countF', 30, 55),
    e = c.N('end', '', 30, 62);
  c.line(s, p1, p2, p3, i, dStop);
  c.E(dStop, dNone, 0); c.E(dStop, dBad, 1); c.E(dBad, oBad, 0); c.E(oBad, i); c.E(dBad, pAdd, 1); c.E(pAdd, dHi);
  c.E(dHi, pHi, 0); c.E(dHi, dLo, 1); c.E(pHi, dLo); c.E(dLo, pLo, 0); c.E(dLo, dA, 1); c.E(pLo, dA);
  c.E(dA, pA, 0); c.E(dA, dB, 1); c.E(dB, pB, 0); c.E(dB, dC, 1); c.E(dC, pC, 0); c.E(dC, pF, 1);
  c.E(pA, i); c.E(pB, i); c.E(pC, i); c.E(pF, i);
  c.E(dNone, oNone, 0); c.E(dNone, oAvg, 1); c.E(oNone, e); c.line(oAvg, oHi, oLo, oCounts, e);
  return {
    prompt: { title: 'Grade report', text: 'Read exam scores one at a time until -1 is read. A valid score is from 0 to 100. For any other value, output Invalid score, try again and do not count it. ' +
        'When -1 is read, output four lines: the average (Average: 72), the highest score (Highest: 95), the lowest score (Lowest: 40), and how many scores earned each letter ' +
        '(A: 1 B: 1 C: 1 F: 1), where A is 90 and up, B is 80 to 89, C is 70 to 79 and F is below 70. If no valid scores were read, output only No scores entered.',
      tests: [
        { in: ['95', '82', '71', '40', '-1'], out: ['Average: 72', 'Highest: 95', 'Lowest: 40', 'A: 1 B: 1 C: 1 F: 1'] },
        { in: ['-1'], out: ['No scores entered'] },
        { in: ['150', '90', '-1'], out: ['Invalid score, try again', 'Average: 90', 'Highest: 90', 'Lowest: 90', 'A: 1 B: 0 C: 0 F: 0'] },
        { in: ['0', '100', '-1'], out: ['Average: 50', 'Highest: 100', 'Lowest: 0', 'A: 1 B: 0 C: 0 F: 1'] },
        { in: ['-5', '-1'], out: ['Invalid score, try again', 'No scores entered'] },
        { in: ['89', '80', '79', '70', '69', '-1'], out: ['Average: 77.4', 'Highest: 89', 'Lowest: 69', 'A: 0 B: 2 C: 2 F: 1'] }
      ] },
    chart: c.done()
  };
}

/* the limits, for measuring the worst case (these charts are not meant to make sense) */
function seeded(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }
function fullChart(textFor) {
  var c = builder(), prev = c.N('start', '', 20, 2);
  for (var k = 0; k < 58; k++) {
    var kind = k % 4 === 3 ? 'decision' : k % 4 === 1 ? 'output' : 'process';
    var n = c.N(kind, textFor(kind, k), 10 + (k % 5) * 14, 7 + k * 5);
    c.E(prev, n, 0); if (c.nodes[prev].kind === 'decision') c.E(prev, n, 1);
    prev = n;
  }
  var e = c.N('end', '', 20, 300); c.E(prev, e, 0); if (c.nodes[prev].kind === 'decision') c.E(prev, e, 1);
  return c.done();
}
/* 60 shapes, each with text of ordinary length */
function sixtyOrdinary() {
  var names = ['total', 'count', 'score', 'highest', 'lowest', 'average', 'price', 'tax', 'i', 'n', 'answer', 'guess'], r = seeded(7);
  function nm() { return names[Math.floor(r() * names.length)]; }
  return fullChart(function (kind) {
    if (kind === 'decision') return nm() + [' > ', ' <= ', ' = ', ' != '][Math.floor(r() * 4)] + (r() < .5 ? nm() : Math.floor(r() * 100));
    if (kind === 'output') return '"' + nm() + ':", ' + nm();
    return nm() + ' ← ' + nm() + [' + ', ' - ', ' * '][Math.floor(r() * 3)] + (r() < .5 ? nm() : Math.floor(r() * 10) + 1);
  });
}
/* 60 shapes, every one filled to the 120-character limit with text that barely compresses */
function sixtyFull() {
  var r = seeded(11), abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return fullChart(function () { var s = '"'; while (s.length < 119) s += abc[Math.floor(r() * abc.length)]; return s + '"'; });
}
function fullPrompt() {
  var r = seeded(3), words = ['read', 'number', 'output', 'the', 'largest', 'value', 'until', 'each', 'line', 'total', 'average', 'whole', 'student', 'score', 'if', 'then'], text = '';
  while (text.length < 790) text += words[Math.floor(r() * words.length)] + ' ';
  var tests = [];
  for (var t = 0; t < 8; t++) tests.push({ in: ['12', '7', '-1', '40', '3'], out: ['Average: ' + (t * 7 + 3), 'Highest: ' + (t * 11 + 9), 'Lowest: ' + t] });
  return { title: 'An assignment with the longest prompt allowed', text: text.slice(0, 800).trim(), tests: tests };
}

module.exports = {
  typical: { 'Even or odd': evenOdd, 'Largest of three': largestOfThree, 'Sum of 1 to N': sumToN, 'Countdown': countdown,
    'Average until -1': averageUntilSentinel, 'Grade report': gradeReport },
  sixtyOrdinary: sixtyOrdinary, sixtyFull: sixtyFull, fullPrompt: fullPrompt
};
