/* flow-bank.js: the built-in practice prompts. Each has a generator that turns
   a seed into test inputs, and a reference answer that works out the expected
   output, so the same seed always gives the same tests. No page code. Works in
   the page (window.FLOWBANK) and under node (module.exports).

   IMPORTANT: once students have submitted practice links, do not change a
   prompt's generator or answer: an old link's seed must keep giving the tests
   the student saw. To change a prompt, add it under a new id and retire the
   old one from the list (keep its code).                                    */
(function (root) {
'use strict';
var FLOW = root.FLOW || (typeof require !== 'undefined' ? require('./flow-core.js') : null);
var fmt = FLOW.fmt;

/* ================= seeded randomness (same recipe as the other dojos) ================= */
function hashStr(str) {
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0; i < str.length; i++) {
    var ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 ^ h1) >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/* practice seeds: six lowercase letters/digits (no look-alikes) */
function practiceSeed() { var c = 'abcdefghjkmnpqrstuvwxyz23456789', s = ''; for (var i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function isSeed(s) { return /^[a-z0-9]{1,12}$/.test(s || ''); }

/* what a generator gets to draw with */
function tools(rnd) {
  var t = {
    int: function (lo, hi) { return lo + Math.floor(rnd() * (hi - lo + 1)); },
    shuffle: function (arr) { for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = arr[i]; arr[i] = arr[j]; arr[j] = x; } return arr; },
    /* k different whole numbers from lo..hi, smallest first */
    distinct: function (k, lo, hi) { var seen = {}, out = []; while (out.length < k) { var v = t.int(lo, hi); if (!seen[v]) { seen[v] = 1; out.push(v); } } return out.sort(function (a, b) { return a - b; }); }
  };
  return t;
}

/* ================= the prompts =================
   cases(t): lists of input values, always including the prompt's edge cases.
   answer(values): the lines a correct chart writes for those inputs.        */
var BANK = [
  {
    id: 'rect', title: 'Rectangle',
    text: 'Read the width and then the height of a rectangle. Output its area, then its perimeter, each on its own line.',
    cases: function (t) {
      var a = t.distinct(2, 2, 12), b = t.distinct(2, 3, 15), k = t.int(2, 9);
      return [[a[1], a[0]], [b[0], b[1]], [k, k], [1, t.int(2, 20)]];
    },
    answer: function (v) { return [v[0] * v[1], 2 * (v[0] + v[1])]; }
  },
  {
    id: 'avg3', title: 'Average of three',
    text: 'Read three numbers. Output their average.',
    cases: function (t) {
      var k = t.int(1, 20), a = t.int(1, 9), b = t.int(1, 9), c = t.int(1, 9);
      while ((a + b + c) % 3 === 0) c++;                               // one average that is not a whole number
      return [[t.int(0, 20) * 3, t.int(0, 20) * 3, t.int(0, 20) * 3], [a, b, c], [k, k, k], [-t.int(1, 9), t.int(1, 9), 0], [0, 0, 0]];
    },
    answer: function (v) { return [(v[0] + v[1] + v[2]) / 3]; }
  },
  {
    id: 'evenodd', title: 'Even or odd',
    text: 'Read one whole number. Output the word even if it is even, or odd if it is odd.',
    cases: function (t) { return t.shuffle([[t.int(1, 49) * 2], [t.int(0, 49) * 2 + 1], [0], [-(t.int(0, 20) * 2 + 1)], [-t.int(1, 20) * 2]]); },
    answer: function (v) { return [v[0] % 2 === 0 ? 'even' : 'odd']; }
  },
  {
    id: 'max3', title: 'Largest of three',
    text: 'Read three numbers. Output the largest of the three. If two or more are tied for largest, output that value once.',
    cases: function (t) {
      var a = t.distinct(3, 1, 40), b = t.distinct(3, 1, 40), c = t.distinct(3, 1, 40), n = t.distinct(3, 1, 30), m = t.int(5, 30), k = t.int(1, 20);
      return [[a[2], a[0], a[1]], [b[1], b[2], b[0]], [c[0], c[1], c[2]], t.shuffle([m, m, m - t.int(1, 4)]), [-n[1], -n[2], -n[0]], [k, k, k]];
    },
    answer: function (v) { return [Math.max(v[0], v[1], v[2])]; }
  },
  {
    id: 'grade', title: 'Letter grade',
    text: 'Read a score. If it is below 0 or above 100, output Invalid. Otherwise output its letter grade: A for 90 and up, B for 80 and up, C for 70 and up, D for 60 and up, and F for anything lower.',
    cases: function (t) {
      var edge = [90, 80, 70, 60][t.int(0, 3)], under = [90, 80, 70, 60][t.int(0, 3)] - 1;
      return t.shuffle([[100], [edge], [under], [t.int(61, 99)], [t.int(1, 59)], [0], [t.int(101, 150)], [-t.int(1, 20)]]);
    },
    answer: function (v) { var s = v[0]; return [s < 0 || s > 100 ? 'Invalid' : s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'F']; }
  },
  {
    id: 'sum', title: 'Sum of 1 to N',
    text: 'Read a whole number N. Output the sum 1 + 2 + ... + N. If N is zero or negative, output 0.',
    cases: function (t) { return [[t.int(3, 12)], [t.int(20, 60)], [1], [0], [-t.int(1, 9)]]; },
    answer: function (v) { var s = 0; for (var i = 1; i <= v[0]; i++) s += i; return [s]; }
  },
  {
    id: 'count', title: 'Countdown',
    text: 'Read a whole number N. Output N, N-1, ... down to 1, each on its own line, then output Liftoff! If N is less than 1, output only Liftoff!',
    cases: function (t) { return [[t.int(3, 6)], [1], [0], [-t.int(1, 5)]]; },
    answer: function (v) { var out = []; for (var i = v[0]; i >= 1; i--) out.push(i); out.push('Liftoff!'); return out; }
  },
  {
    id: 'mean', title: 'Average until -1',
    text: 'Read numbers one at a time until the value -1 is read. The -1 is a signal to stop and is not part of the data. Output the average of the numbers that came before it. If there were none, output No values.',
    cases: function (t) {
      var a = [], n = t.int(3, 4), x = t.int(1, 20), y = t.int(1, 20), k = t.int(2, 30);
      for (var i = 0; i < n; i++) a.push(t.int(1, 20));
      if ((x + y) % 2 === 0) y++;                                      // one average that is not a whole number
      return [a, [x, y], [k], [], [0, 0], [-t.int(2, 9), t.int(2, 9), t.int(10, 20)]].map(function (c) { return c.concat([-1]); });
    },
    answer: function (v) {
      var s = 0, n = v.length - 1;
      for (var i = 0; i < n; i++) s += v[i];
      return [n ? s / n : 'No values'];
    }
  }
];
var BY_ID = {}; BANK.forEach(function (p) { BY_ID[p.id] = p; });

/* get(id, seed) -> { id, title, text, tests: [{ in, out }] } with every value as text, or null */
function get(id, seed) {
  var p = BY_ID.hasOwnProperty(id) ? BY_ID[id] : null;
  if (!p || !isSeed(seed)) return null;
  var t = tools(mulberry32(hashStr('flow|' + id + '|' + seed)));
  return { id: p.id, title: p.title, text: p.text, tests: p.cases(t).map(function (c) {
    return { in: c.map(String), out: p.answer(c).map(function (v) { return typeof v === 'number' ? fmt(v) : String(v); }) };
  }) };
}

var FLOWBANK = { list: BANK.map(function (p) { return { id: p.id, title: p.title }; }), has: function (id) { return BY_ID.hasOwnProperty(id); },
  get: get, practiceSeed: practiceSeed, isSeed: isSeed, hashStr: hashStr };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWBANK; else root.FLOWBANK = FLOWBANK;
})(typeof window !== 'undefined' ? window : this);
