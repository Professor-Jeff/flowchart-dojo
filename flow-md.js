/* flow-md.js: a small Markdown subset for prompt text. No page code. Works in
   the page (window.FLOWMD) and under node (module.exports) for tests.

   What it understands:
     **bold**   *italic*   `code`
     - item  or  * item        a bullet list
     1. item                   a numbered list
     ``` on a line by itself   starts and ends a block shown exactly as typed
     a blank line              starts a new paragraph
     a line break              is kept

   What it leaves alone on purpose: links, images, headings and HTML. They are
   shown as the characters typed. parse() returns plain data and the page
   builds elements from it with text nodes only, so nothing in a prompt (which
   arrives in a link anyone could write) can become markup or a link.

   parse(text) -> blocks:
     { type: 'p',   lines: [inline, ...] }      one inline per typed line
     { type: 'ul' | 'ol', items: [inline, ...] }
     { type: 'pre', text: '...' }
   inline -> [ 'plain text' | { b: inline } | { i: inline } | { code: '...' } ] */
(function (root) {
'use strict';

function isWord(c) { return c !== undefined && /[A-Za-z0-9]/.test(c); }
function isSpace(c) { return c === undefined || /\s/.test(c); }

/* where the mark that closes an opening at `from` is, or -1 */
function closer(s, mark, from) {
  for (var j = from + mark.length + 1; j <= s.length - mark.length; j++) {
    if (s.substr(j, mark.length) !== mark) continue;
    if (isSpace(s[j - 1])) continue;                               // "a * b * c" is arithmetic
    if (mark === '*' && (s[j + 1] === '*' || s[j - 1] === '*')) continue;
    if (mark === '**' && (s[j + 2] === '*' || s[j - 1] === '*')) { while (s[j + 1] === '*') j++; continue; }   // **** is a blank to fill in
    if (mark === '*' && isWord(s[j + 1])) continue;                // a*b*c is arithmetic too
    return j;
  }
  return -1;
}

function inline(s) {
  var out = [], buf = '', i = 0, j;
  function flush() { if (buf) { out.push(buf); buf = ''; } }
  while (i < s.length) {
    var c = s[i];
    if (c === '*' && s[i + 1] === '*' && s[i + 2] === '*') { while (s[i] === '*') { buf += '*'; i++; } continue; }   // three or more stars are just stars
    if (c === '`') {
      j = s.indexOf('`', i + 1);
      if (j > i + 1) { flush(); out.push({ code: s.slice(i + 1, j) }); i = j + 1; continue; }
    } else if (c === '*' && s[i + 1] === '*' && !isSpace(s[i + 2])) {
      j = closer(s, '**', i);
      if (j > 0) { flush(); out.push({ b: inline(s.slice(i + 2, j)) }); i = j + 2; continue; }
    } else if (c === '*' && s[i + 1] !== '*' && !isSpace(s[i + 1]) && !isWord(s[i - 1])) {
      j = closer(s, '*', i);
      if (j > 0) { flush(); out.push({ i: inline(s.slice(i + 1, j)) }); i = j + 1; continue; }
    }
    buf += c; i++;
  }
  flush();
  return out;
}

function parse(text) {
  var lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
  var blocks = [], cur = null, m;
  function close() { cur = null; }
  function open(type, key) { if (!cur || cur.type !== type) { cur = { type: type }; cur[key] = []; blocks.push(cur); } return cur[key]; }
  for (var n = 0; n < lines.length; n++) {
    var line = lines[n];
    if (/^\s*```\s*$/.test(line)) {
      var end = -1;
      for (var k = n + 1; k < lines.length; k++) if (/^\s*```\s*$/.test(lines[k])) { end = k; break; }
      if (end > 0) { blocks.push({ type: 'pre', text: lines.slice(n + 1, end).join('\n') }); close(); n = end; continue; }
    }
    if (!line.trim()) { close(); continue; }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) { open('ul', 'items').push(inline(m[1].trim())); continue; }
    if ((m = /^\s*\d{1,3}[.)]\s+(.*)$/.exec(line))) { open('ol', 'items').push(inline(m[1].trim())); continue; }
    open('p', 'lines').push(inline(line.trim()));
  }
  return blocks;
}

/* the words alone, for a place that cannot show formatting */
function plain(text) {
  function flat(inl) { return inl.map(function (x) { return typeof x === 'string' ? x : x.code !== undefined ? x.code : flat(x.b || x.i); }).join(''); }
  return parse(text).map(function (b) {
    return b.type === 'pre' ? b.text : (b.lines || b.items).map(flat).join('\n');
  }).join('\n');
}

var FLOWMD = { parse: parse, inline: inline, plain: plain };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWMD; else root.FLOWMD = FLOWMD;
})(typeof window !== 'undefined' ? window : this);
