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

/* a chain of Decisions: the range check first, then one question per grade, each "no" leading to the next */
function letterGrade() {
  var c = builder(), s = c.N('start', '', 14, 2), i = c.N('input', 'score', 14, 7), d0 = c.N('decision', 'score < 0 or score > 100', 14, 13), bad = c.N('output', '"Invalid"', 30, 13),
    e = c.N('end', '', 44, 30), prev = d0;
  c.line(s, i, d0); c.E(d0, bad, 0); c.E(bad, e);
  [['90', 'A'], ['80', 'B'], ['70', 'C'], ['60', 'D']].forEach(function (g, k) {
    var d = c.N('decision', 'score >= ' + g[0], 14, 20 + 7 * k), o = c.N('output', '"' + g[1] + '"', 30, 20 + 7 * k);
    c.E(prev, d, prev === d0 ? 1 : 1); c.E(d, o, 0); c.E(o, e); prev = d;
  });
  var f = c.N('output', '"F"', 30, 48); c.E(prev, f, 1); c.E(f, e);
  return {
    prompt: { title: 'Letter grade', text: 'Read a score. If it is below 0 or above 100, output Invalid. Otherwise output its letter grade: A for 90 and up, B for 80 and up, C for 70 and up, D for 60 and up, and F for anything lower.',
      tests: [{ in: ['95'], out: ['A'] }, { in: ['90'], out: ['A'] }, { in: ['89'], out: ['B'] }, { in: ['70'], out: ['C'] }, { in: ['61'], out: ['D'] }, { in: ['0'], out: ['F'] }, { in: ['101'], out: ['Invalid'] }, { in: ['-5'], out: ['Invalid'] }] },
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

/* ---- charts that carry function boxes ---- */
function asBox(name, desc, c) { var b = c.done(); return { name: name, desc: desc, nodes: b.nodes, edges: b.edges }; }
function max2Box() {
  var c = builder(), s = c.N('start', 'a, b', 14, 2), d = c.N('decision', 'a >= b', 14, 8), ea = c.N('end', 'a', 6, 14), eb = c.N('end', 'b', 22, 14);
  c.E(s, d); c.E(d, ea, 0); c.E(d, eb, 1);
  return asBox('max2', 'Given two numbers, gives back the larger.', c);
}
function largestWithBox() {
  var c = builder(), s = c.N('start', '', 14, 2), i = c.N('input', 'a, b, c', 14, 7), o = c.N('output', 'max2(max2(a, b), c)', 14, 12), e = c.N('end', '', 14, 17);
  c.line(s, i, o, e);
  var chart = c.done(); chart.boxes = [max2Box()];
  return { prompt: largestOfThree().prompt, chart: chart };
}
function factorialRecursive() {
  var c = builder(), s = c.N('start', '', 14, 2), i = c.N('input', 'n', 14, 7), o = c.N('output', 'fact(n)', 14, 12), e = c.N('end', '', 14, 17);
  c.line(s, i, o, e);
  var b = builder(), bs = b.N('start', 'n', 14, 2), bd = b.N('decision', 'n <= 1', 14, 8), b1 = b.N('end', '1', 6, 14), bn = b.N('end', 'n * fact(n - 1)', 24, 14);
  b.E(bs, bd); b.E(bd, b1, 0); b.E(bd, bn, 1);
  var chart = c.done(); chart.boxes = [asBox('fact', 'Given a whole number n, gives back n factorial.', b)];
  return { prompt: { title: 'Factorial', text: 'Read a whole number N (0 or more). Output N factorial: 1 * 2 * ... * N. The factorial of 0 is 1.',
    tests: [{ in: ['5'], out: ['120'] }, { in: ['1'], out: ['1'] }, { in: ['0'], out: ['1'] }, { in: ['10'], out: ['3628800'] }] }, chart: chart };
}
/* a small system: read scores until -1, then report the count, the average, the highest and a letter grade. Four boxes, one of them called by another. */
function scoreReport() {
  var c = builder(), s = c.N('start', '', 16, 2), p0 = c.N('process', 'total ← 0\ncount ← 0\nbest ← 0', 16, 8), i = c.N('input', 'score', 16, 14),
    d = c.N('decision', 'score = -1', 16, 19), p1 = c.N('process', 'total ← total + score\ncount ← count + 1\nbest ← max2(best, score)', 32, 19),
    d2 = c.N('decision', 'count = 0', 16, 26), on = c.N('output', '"No scores"', 5, 32), pr = c.N('process', 'report(count, mean(total, count), best)', 27, 32), e = c.N('end', '', 16, 39);
  c.line(s, p0, i, d); c.E(d, d2, 0); c.E(d, p1, 1); c.E(p1, i); c.E(d2, on, 0); c.E(d2, pr, 1); c.E(on, e); c.E(pr, e);
  var chart = c.done();
  var m = builder(), ms = m.N('start', 'total, count', 14, 2), me = m.N('end', 'total / count', 14, 8); m.E(ms, me);
  var g = builder(), gs = g.N('start', 'avg', 14, 2), g1 = g.N('decision', 'avg >= 90', 14, 8), ga = g.N('end', '"A"', 4, 14), g2 = g.N('decision', 'avg >= 80', 22, 14),
    gb = g.N('end', '"B"', 12, 20), g3 = g.N('decision', 'avg >= 70', 30, 20), gc = g.N('end', '"C"', 20, 26), gf = g.N('end', '"F"', 38, 26);
  g.E(gs, g1); g.E(g1, ga, 0); g.E(g1, g2, 1); g.E(g2, gb, 0); g.E(g2, g3, 1); g.E(g3, gc, 0); g.E(g3, gf, 1);
  var r = builder(), rs = r.N('start', 'count, avg, best', 14, 2), r1 = r.N('output', '"Scores:", count', 14, 7), r2 = r.N('output', '"Average:", avg', 14, 12),
    r3 = r.N('output', '"Highest:", best', 14, 17), r4 = r.N('output', '"Grade:", letter(avg)', 14, 22), re = r.N('end', '', 14, 27);
  r.line(rs, r1, r2, r3, r4, re);
  chart.boxes = [max2Box(), asBox('mean', 'Given a total and how many values made it, gives back the average.', m),
    asBox('letter', 'Given an average, gives back the letter grade: A, B, C or F.', g),
    asBox('report', 'Given the count, the average and the highest score, writes the report.', r)];
  return { prompt: { title: 'Score report', text: 'Read whole-number scores until -1 is entered. Then output the number of scores, their average, the highest score and a letter grade for the average (90 and up is A, 80 and up is B, 70 and up is C, otherwise F), each on its own line with a label. If no scores were entered, output No scores.',
    tests: [{ in: ['90', '80', '100', '-1'], out: ['Scores: 3', 'Average: 90', 'Highest: 100', 'Grade: A'] }, { in: ['70', '75', '-1'], out: ['Scores: 2', 'Average: 72.5', 'Highest: 75', 'Grade: C'] },
      { in: ['-1'], out: ['No scores'] }, { in: ['50', '-1'], out: ['Scores: 1', 'Average: 50', 'Highest: 50', 'Grade: F'] }] }, chart: chart };
}
/* as many boxes as allowed, each as full as the totals allow: 12 boxes of 11 shapes, a main chart of 18 (150 in all) */
function twelveBoxes() {
  var c = builder(), prev = c.N('start', '', 14, 2);
  for (var k = 0; k < 16; k++) { var n = c.N('process', 'v' + k + ' ← box' + (k % 12) + '(' + k + ', ' + (k + 1) + ')', 14, 8 + 6 * k); c.E(prev, n); prev = n; }
  c.E(prev, c.N('end', '', 14, 8 + 6 * 16));
  var chart = c.done(); chart.boxes = [];
  for (var b = 0; b < 12; b++) {
    var x = builder(), last = x.N('start', 'first, second', 14, 2);
    for (var j = 0; j < 9; j++) { var m = x.N('process', 'total' + j + ' ← first * ' + (j + 2) + ' + second', 14, 8 + 6 * j); x.E(last, m); last = m; }
    x.E(last, x.N('end', 'total8 + first', 14, 8 + 6 * 9));
    chart.boxes.push(asBox('box' + b, 'Given two numbers, gives back a total worked out in nine steps.', x));
  }
  return chart;
}

module.exports = {
  boxed: { 'Largest of three (max2 box)': largestWithBox, 'Factorial (recursive box)': factorialRecursive, 'Score report (4 boxes)': scoreReport },
  twelveBoxes: twelveBoxes,
  typical: { 'Even or odd': evenOdd, 'Largest of three': largestOfThree, 'Letter grade': letterGrade, 'Sum of 1 to N': sumToN, 'Countdown': countdown,
    'Average until -1': averageUntilSentinel, 'Grade report': gradeReport },
  sixtyOrdinary: sixtyOrdinary, sixtyFull: sixtyFull, fullPrompt: fullPrompt
};
