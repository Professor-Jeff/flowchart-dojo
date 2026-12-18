/* flow-demo.js: the guided demo. A demo is a correct chart for one built-in
   prompt plus the list of moves that build it, each with a caption. frames()
   turns that into a list of pictures the page shows one after another:
   building the chart, stepping through runs, then the tests.

   Nothing here is recorded from a person. A demo shows a full correct answer,
   so only prompts listed in DEMOS have one.                                  */
(function (root) {
'use strict';
var FLOW = typeof module !== 'undefined' && module.exports ? require('./flow-core.js') : root.FLOW;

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
      { say: 'Checks, at the right, now says there is nothing to fix. Until then it lists what is missing, such as a shape with no arrow out.' },
      { run: ['7'], say: 'Now run it. Step carries out one shape at a time. The green outline marks the shape that comes next.' },
      { run: ['4'], say: 'Run it again with a different number, to see the other way out of the Decision.' },
      { tests: true, say: 'Run tests tries the chart on every test for this prompt and compares what it writes with what is expected. Here they all pass.' },
      { end: true, say: 'That is the whole loop: build, step through, run the tests. On an assignment, Submit… then makes a link to paste into Canvas. Now try it yourself.' }
    ]
  }
};

function copy(chart) {
  return { nodes: chart.nodes.map(function (n) { return { kind: n.kind, text: n.text, x: n.x, y: n.y }; }),
    edges: chart.edges.map(function (e) { return { from: e.from, port: e.port, to: e.to }; }) };
}
function has(id) { return Object.prototype.hasOwnProperty.call(DEMOS, id); }
function show(v) { return typeof v === 'string' ? '"' + v + '"' : FLOW.fmt(v); }

/* the caption for one step of a run: what the shape that was just carried out did */
function stepSay(node, before, run, given) {
  var text = node.text.trim().replace(/\s+/g, ' ');
  var set = run.changed.map(function (name) { return name + ' = ' + show(run.vars[name]); }).join(', ');
  switch (node.kind) {
    case 'start': return 'Start: follow its arrow to the first shape.';
    case 'input': return 'Input: the page asks for a value. The demo gives ' + given.slice(before.used, run.inputsUsed()).join(', ') + '. Variables now shows ' + set + '.';
    case 'process': return 'Process: ' + text + ' gives ' + set + '.';
    case 'decision': return 'Decision: is ' + text + '? ' + (run.lastEdge.port === 0 ? 'Yes' : 'No') + ', so the chart takes the ' + (run.lastEdge.port === 0 ? 'yes' : 'no') + ' arrow.';
    case 'output': return 'Output: writes ' + run.out[run.out.length - 1] + '. It appears under Output, at the right.';
    default: return 'End: the chart is finished.';
  }
}

/* frames(id) -> [{ chart, say, focus, edge, press, run, tests, end, phase }]
   phase: 'build', then 'run', then 'test', in that order
   focus: index of the shape to point at;  edge: { from, port } of the arrow just drawn
   press: the control the move uses ('pal:input', 'step', 'tests');  run: { inputs, k } = k steps into a run with those inputs */
function frames(id) {
  if (!has(id)) return null;
  var d = DEMOS[id], chart = { nodes: d.first.map(function (n) { return { kind: n.kind, text: n.text, x: n.x, y: n.y }; }), edges: [] }, out = [];
  function push(f) {
    out.push({ chart: copy(chart), say: f.say, focus: f.focus === undefined ? null : f.focus, edge: f.edge || null, press: f.press || null,
      run: f.run || null, tests: !!f.tests, end: !!f.end, phase: f.run ? 'run' : f.tests || f.end ? 'test' : 'build' });
  }
  d.moves.forEach(function (m) {
    if (m.move !== undefined) { chart.nodes[m.move].x = m.x; chart.nodes[m.move].y = m.y; push({ say: m.say, focus: m.move }); }
    else if (m.add) { chart.nodes.push({ kind: m.add, text: '', x: m.x, y: m.y }); push({ say: m.say, focus: chart.nodes.length - 1, press: 'pal:' + m.add }); }
    else if (m.type !== undefined) { chart.nodes[m.type].text = m.text; push({ say: m.say, focus: m.type }); }
    else if (m.wire !== undefined) { chart.edges.push({ from: m.wire, port: m.port || 0, to: m.to }); push({ say: m.say, edge: { from: m.wire, port: m.port || 0 } }); }
    else if (m.run) {
      var run = FLOW.start(chart, { inputs: m.run }), k = 0;
      push({ say: m.say + ' This run uses ' + m.run.join(', ') + '.', run: { inputs: m.run.slice(), k: 0 }, press: 'step' });
      while (run.status === 'running') {
        var node = chart.nodes[run.at], before = { used: run.inputsUsed() };
        run.step(); k++;
        if (run.status === 'error' || run.status === 'limit') throw new Error('demo ' + id + ': the chart does not run');
        push({ say: stepSay(node, before, run, m.run), run: { inputs: m.run.slice(), k: k }, press: 'step' });
      }
    }
    else if (m.tests) push({ say: m.say, tests: true, press: 'tests' });
    else push({ say: m.say, end: m.end });
  });
  return out;
}

var PHASES = ['build', 'run', 'test'];
var FLOWDEMO = { phases: PHASES, list: Object.keys(DEMOS), has: has, frames: frames, seed: SEED };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWDEMO; else root.FLOWDEMO = FLOWDEMO;
})(typeof window !== 'undefined' ? window : this);
