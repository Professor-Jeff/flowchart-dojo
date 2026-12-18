/* flow-demo.js: the guided demo. A demo is a correct chart for one built-in
   prompt plus the list of moves that build it, each with a caption. frames()
   turns that into a list of pictures the page shows one after another while
   the chart is built. Running and testing the finished chart is then left to
   the person watching.

   Nothing here is recorded from a person. A demo shows a full correct answer,
   so only prompts listed in DEMOS have one.                                  */
(function (root) {
'use strict';
var SEED = 'demo';     // the test values a demo uses (any valid seed would do)

/* Shapes are numbered in the order they are added. A new chart already holds
   Start (0) and End (1), where the page puts them.                          */
var DEMOS = {
  evenodd: {
    first: [{ kind: 'start', text: '', x: 14, y: 2 }, { kind: 'end', text: '', x: 14, y: 14 }],
    moves: [
      { say: 'A new chart begins with a Start and an End. The task is in the prompt above: read a whole number, then write even or odd.' },
      { move: 1, x: 14, y: 29, say: 'Drag End down to make room. Any shape can be dragged somewhere else at any time.' },
      { add: 'input', x: 14, y: 7, say: 'Add an Input shape: drag it from the palette onto the canvas, or just click it.' },
      { type: 2, text: 'n', say: 'Double-click the shape and type n. An Input asks for a value and stores it in a variable. Naming the variable here is what creates it.' },
      { wire: 0, to: 2, say: 'Drag from the dot under Start to the Input. That draws an arrow: after Start, the chart goes here.' },
      { add: 'process', x: 14, y: 12, say: 'Add a Process. A Process works something out and stores the answer in a variable.' },
      { type: 3, text: 'r ← n mod 2', say: 'Type r <- n mod 2 (the page turns <- into ←). mod is the remainder after dividing, so the new variable r is 0 when n is even.' },
      { wire: 2, to: 3, say: 'Draw an arrow from the Input to the Process.' },
      { add: 'decision', x: 14, y: 17, say: 'Add a Decision. It asks a yes/no question and has two ways out.' },
      { type: 4, text: 'r = 0', say: 'Type the question: r = 0. In a Decision, = means “is equal to”.' },
      { wire: 3, to: 4, say: 'Draw an arrow from the Process to the Decision.' },
      { add: 'output', x: 6, y: 23, say: 'Add an Output for the yes side.' },
      { type: 5, text: '"even"', say: 'Type "even" with the quotes. Quotes mean the word itself; without them, even would mean a variable.' },
      { wire: 4, port: 0, to: 5, say: 'Drag from the Y dot of the Decision to this Output. The chart goes this way when the answer is yes.' },
      { add: 'output', x: 22, y: 23, say: 'Add a second Output for the no side.' },
      { type: 6, text: '"odd"', say: 'Type "odd".' },
      { wire: 4, port: 1, to: 6, say: 'Drag from the N dot of the Decision to it. The chart goes this way when the answer is no.' },
      { wire: 5, to: 1, say: 'Every path has to reach End. Draw an arrow from the first Output to End…' },
      { wire: 6, to: 1, say: '…and one from the second Output to End.' },
      { say: 'The chart is built. Checks, at the right, says there is nothing to fix.' }
    ]
  }
};

function copy(chart) {
  return { nodes: chart.nodes.map(function (n) { return { kind: n.kind, text: n.text, x: n.x, y: n.y }; }),
    edges: chart.edges.map(function (e) { return { from: e.from, port: e.port, to: e.to }; }) };
}
function has(id) { return Object.prototype.hasOwnProperty.call(DEMOS, id); }
/* frames(id) -> [{ chart, say, focus, edge, press }], the last one being the finished chart
   focus: index of the shape to point at;  edge: { from, port } of the arrow just drawn
   press: the palette shape the move uses, as 'pal:input' */
function frames(id) {
  if (!has(id)) return null;
  var d = DEMOS[id], chart = { nodes: d.first.map(function (n) { return { kind: n.kind, text: n.text, x: n.x, y: n.y }; }), edges: [] }, out = [];
  function push(f) { out.push({ chart: copy(chart), say: f.say, focus: f.focus === undefined ? null : f.focus, edge: f.edge || null, press: f.press || null }); }
  d.moves.forEach(function (m) {
    if (m.move !== undefined) { chart.nodes[m.move].x = m.x; chart.nodes[m.move].y = m.y; push({ say: m.say, focus: m.move }); }
    else if (m.add) { chart.nodes.push({ kind: m.add, text: '', x: m.x, y: m.y }); push({ say: m.say, focus: chart.nodes.length - 1, press: 'pal:' + m.add }); }
    else if (m.type !== undefined) { chart.nodes[m.type].text = m.text; push({ say: m.say, focus: m.type }); }
    else if (m.wire !== undefined) { chart.edges.push({ from: m.wire, port: m.port || 0, to: m.to }); push({ say: m.say, edge: { from: m.wire, port: m.port || 0 } }); }
    else push({ say: m.say });
  });
  return out;
}

var FLOWDEMO = { list: Object.keys(DEMOS), has: has, frames: frames, seed: SEED };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWDEMO; else root.FLOWDEMO = FLOWDEMO;
})(typeof window !== 'undefined' ? window : this);
