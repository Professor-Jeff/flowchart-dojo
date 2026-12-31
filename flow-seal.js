/* flow-seal.js: the seal on a Flow Chart Dojo submission link.

   The seal is a keyed checksum over the link's fields. It only keeps honest
   people honest: the key is in the page, so someone who reads the code can
   forge it. Treat a seal that does not match as a reason to ask for the work
   again, not as proof of anything.

   THE RULE FOR CHANGING LINKS
   - Adding a field to the link is safe. The seal covers the fields a link
     actually has, sorted by name, so a link made before the field existed
     hashes exactly as it did then.
   - Changing HOW the hashed text is built (below, in text2) is not safe. Give
     the new way a new version number, keep the old version's code so old
     links still check, and add a frozen link of the new version to
     flow-seal.test.js.
   - A seal whose version this page does not know is reported as 'unknown'
     ("can't be checked"), never as a mismatch.

   The seal travels as z = <version>.<checksum>, for example z=2.0abc...   */
(function (root) {
'use strict';

function hashStr(str) {               // cyrb53 -> 32 bits; the same function as dojo-core.js
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0; i < str.length; i++) {
    var ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 ^ h1) >>> 0;
}
function sum(key, str) {
  var a = hashStr(key + '|' + str) >>> 0, b = hashStr(str + '|' + key + '|' + a) >>> 0;
  return a.toString(36).padStart(7, '0') + b.toString(36).padStart(7, '0');
}
function has(v) { return v !== undefined && v !== null && v !== ''; }

/* version 2: every field the link has (all but z), sorted by name, each value
   percent-encoded so that a value can never be mistaken for another field   */
function text2(q) {
  return Object.keys(q).filter(function (k) { return k !== 'z' && has(q[k]); }).sort()
    .map(function (k) { return k + '=' + encodeURIComponent(String(q[k])); }).join('&');
}
var VERSIONS = { '2': text2 };        // version -> how the hashed text is built. Never change an entry; add one.
var CURRENT = '2';

var KEY = [110, 106, 108, 108, 106, 127, 127, 127, 126, 103, 96, 97, 122, 126, 124, 106, 121, 125, 102, 111]
  .map(function (c) { return String.fromCharCode(c ^ 0x2b); }).join('');

function seal(q) { return CURRENT + '.' + sum(KEY, CURRENT + '|' + VERSIONS[CURRENT](q)); }
/* 'ok', 'bad' (the seal does not match what the link holds), 'none' (a
   submission with no seal at all) or 'unknown' (made by a version of the page
   whose seal this one cannot check)                                         */
function check(q) {
  var z = String(q.z === undefined || q.z === null ? '' : q.z);
  if (!z) return 'none';
  var m = /^([0-9a-z]{1,3})\.([0-9a-z]+)$/.exec(z);
  if (!m || !VERSIONS[m[1]]) return 'unknown';
  return m[2] === sum(KEY, m[1] + '|' + VERSIONS[m[1]](q)) ? 'ok' : 'bad';
}

var API = { seal: seal, check: check, CURRENT: CURRENT };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.FLOWSEAL = API;
})(typeof window !== 'undefined' ? window : global);
