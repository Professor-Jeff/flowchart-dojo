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
    label: 'The basics: every shape',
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
  },
  /* a logic chain: the range check, then one Decision per grade */
  grade: {
    label: 'A logic chain: letter grades',
    first: [{ kind: 'start', text: '', x: 14, y: 2 }, { kind: 'end', text: '', x: 14, y: 14 }],
    moves: (function () {
      var m = [
        { say: 'A logic chain is a row of Decisions, each asking one question. A yes leaves the chain with an answer. A no carries on to the next question.' },
        { move: 1, x: 44, y: 30, say: 'Drag End out to the right. Every answer will finish there.' },
        { add: 'input', text: 'score', x: 14, y: 7, say: 'Add an Input and type score.' },
        { wire: 0, to: 2, say: 'Start leads to the Input.' },
        { add: 'decision', text: 'score < 0 or score > 100', x: 14, y: 13, say: 'First, catch a score that cannot be right. The word or joins two questions: the answer is yes if either one is true.' },
        { wire: 2, to: 3, say: 'The Input leads to that check.' },
        { add: 'output', text: '"Invalid"', x: 30, y: 13, say: 'A score outside 0 to 100 gets the answer Invalid.' },
        { wire: 3, port: 0, to: 4, say: 'Yes, it is out of range: go to Invalid…' },
        { wire: 4, to: 1, say: '…and from there to End.' }
      ];
      /* each grade: a Decision under the last one, reached by its no arrow; an Output beside it; and the Output's arrow to End */
      var grades = [['90', 'A', 'Now the grades, highest first. Is the score 90 or more?', 'The no arrow of the range check comes here: the score is a real one, so start asking about grades.'],
        ['80', 'B', 'Not an A. Is it at least 80? There is no need to ask “and under 90”: the chart only gets here when it is.', 'A no from the question above leads to this one.'],
        ['70', 'C', 'The same pattern again for C…', 'Each no drops down one question.'],
        ['60', 'D', '…and for D.', 'One more no arrow.']];
      grades.forEach(function (g, k) {
        var d = 5 + 2 * k, y = 20 + 7 * k;
        m.push({ add: 'decision', text: 'score >= ' + g[0], x: 14, y: y, say: g[2] });
        m.push({ wire: k ? d - 2 : 3, port: 1, to: d, say: g[3] });
        m.push({ add: 'output', text: '"' + g[1] + '"', x: 30, y: y, say: 'Add an Output for the answer ' + g[1] + '.' });
        m.push({ wire: d, port: 0, to: d + 1, say: 'Yes: the grade is ' + g[1] + '.' });
        m.push({ wire: d + 1, to: 1, say: k ? 'And ' + g[1] + ' goes to End as well.' : 'Every answer goes to End.' });
      });
      return m.concat([
        { add: 'output', text: '"F"', x: 30, y: 48, say: 'If every answer was no, only F is left. The last no needs no question of its own.' },
        { wire: 11, port: 1, to: 13, say: 'The last no arrow goes straight to F…' },
        { wire: 13, to: 1, say: '…and F goes to End. Six answers, and every one of them reaches End.' },
        { say: 'Checks, at the right, says there is nothing to fix. The order of the questions matters: asking for 60 first would call a 95 a D.' },
        { run: ['85'], say: 'Run it. Watch the score fall through the chain until a question says yes.' },
        { run: ['150'], say: 'Now a score that is out of range. The first question catches it.' },
        { tests: true, say: 'The tests try the edges, such as exactly 90, 89, 0, 100 and numbers outside the range. Here they all pass.' },
        { end: true, say: 'That is a logic chain: check for bad values first, then ask one question at a time, in order. Now try it yourself.' }
      ]);
    })()
  },
  /* a loop: a Decision whose yes side leads back to itself */
  sum: {
    label: 'A loop: adding up 1 to N',
    first: [{ kind: 'start', text: '', x: 14, y: 2 }, { kind: 'end', text: '', x: 14, y: 14 }],
    moves: [
      { say: 'This task repeats a step: add 1, then 2, then 3, up to N. A loop does that. In a flow chart a loop is a Decision with an arrow that leads back to it.' },
      { move: 1, x: 14, y: 31, say: 'Drag End down to make room.' },
      { add: 'input', text: 'n', x: 14, y: 7, say: 'Add an Input and type n: how far to count.' },
      { wire: 0, to: 2, say: 'Start leads to the Input.' },
      { add: 'process', x: 14, y: 12, say: 'Add a Process. A loop needs its variables set up before it begins.' },
      { type: 3, text: 'total ← 0\ni ← 1', say: 'Two lines: total is the sum so far, and i is the next number to add. Setting them here is what creates them.' },
      { wire: 2, to: 3, say: 'The Input leads to it.' },
      { add: 'decision', text: 'i <= n', x: 14, y: 18, say: 'Now the loop’s question: is there another number to add? It is asked before every pass.' },
      { wire: 3, to: 4, say: 'The set-up leads to the question.' },
      { add: 'process', x: 30, y: 18, say: 'Add a Process beside it for the work done on each pass.' },
      { type: 5, text: 'total ← total + i\ni ← i + 1', say: 'Add i to the total, then move i on by one. Without that second line the answer would never change and the loop would never end.' },
      { wire: 4, port: 0, to: 5, say: 'Yes, there is another number: go and add it.' },
      { wire: 5, to: 4, say: 'This arrow makes it a loop. It leads back to the Decision, so the question is asked again after every pass.' },
      { add: 'output', text: 'total', x: 14, y: 25, say: 'Add an Output for the total.' },
      { wire: 4, port: 1, to: 6, say: 'No, i has gone past n: the loop is over, so leave by the no arrow.' },
      { wire: 6, to: 1, say: 'The Output leads to End.' },
      { say: 'Checks, at the right, says there is nothing to fix. A loop is not a special shape: it is just an arrow that goes back.' },
      { run: ['3'], say: 'Run it with 3. Watch i and total under Variables as the chart goes round.' },
      { run: ['0'], say: 'With 0 the question is no the very first time, so the loop is skipped altogether.' },
      { tests: true, say: 'The tests include 1, 0 and a negative number, where a loop is easiest to get wrong. Here they all pass.' },
      { end: true, say: 'That is a loop: set up, ask, do the work, go back, and leave when the answer is no. Now try it yourself.' }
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
    else if (m.add) { chart.nodes.push({ kind: m.add, text: m.text || '', x: m.x, y: m.y }); push({ say: m.say, focus: chart.nodes.length - 1, press: 'pal:' + m.add }); }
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
var ORDER = ['evenodd', 'grade', 'sum'];      // the order the page offers them in
var FLOWDEMO = { phases: PHASES, list: ORDER, label: function (id) { return has(id) ? DEMOS[id].label : ''; }, has: has, frames: frames, seed: SEED };
if (typeof module !== 'undefined' && module.exports) module.exports = FLOWDEMO; else root.FLOWDEMO = FLOWDEMO;
})(typeof window !== 'undefined' ? window : this);
