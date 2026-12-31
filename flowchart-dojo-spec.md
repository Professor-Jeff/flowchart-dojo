FLOW CHART DOJO — PROJECT SPEC
(Companion to the COMP 220 dojos; aimed at the intro Python and C++ classes)

OVERVIEW
--------
Flow Chart Dojo lets students design a program as a flow chart, in response
to a written prompt, before (or instead of) writing code. It belongs to no
programming language, so the same page serves the intro Python and intro C++
classes.

Students drag shapes onto a canvas, type into them, and wire them together.
The chart is EXECUTABLE: the page can step through it, show the variables
changing, and run it against test cases.

Like the other dojos, the page is a static web page, the student's work is
encoded in a link, and that link is what the student submits into a Canvas
quiz.

Decisions already made:
- Free-form wiring. Spaghetti charts are allowed.
- Charts are executable and checked against test cases.
- Prompts come from instructor-authored links, plus a small built-in bank
  for practice.
- The link records the usual start and submit timestamps, nothing more
  about the editing process.
- Version 1 handles single values only (numbers, strings, booleans). No
  lists yet.
- Mermaid is an export format only. It is not the editor and not the
  stored format.


SHAPES
------
Six node kinds, dragged from a palette onto a snap-to-grid canvas:

  Kind      Shape           Arrows out        Holds
  Start     rounded pill    1                 nothing
  End       rounded pill    0                 nothing
  Input     parallelogram   1                 one or more variable names
  Output    parallelogram   1                 one or more expressions
  Process   rectangle       1                 one or more assignments
  Decision  diamond         2 (yes and no)    one condition

- Any node except Start may have any number of arrows coming in.
- A chart has exactly one Start and at least one End.
- A new chart opens with a Start and an End already placed.


EDITING
-------
- Drag from the palette to add a node. Drag a node to move it.
- Drag from a node's out-port to another node to wire them. A Decision has
  two out-ports, labelled yes and no.
- Dragging a new arrow from a port that already has one replaces it.
- Double-click (or double-tap) a node to edit its text.
  While the text box is open, a hint under it says what that kind of
  shape accepts, with an example, and how to finish (as built).
  Start and End hold no text; double-clicking one shows a hint saying
  that every run begins at Start and must reach End (as built).
- Select a node or arrow and press Delete, or use an on-screen delete
  button, to remove it. Deleting a node removes its arrows.
- Undo and redo within the session.
- Arrows are simple elbow or curved lines from port to port. There is no
  automatic routing, and no draggable bend points in version 1.
- Works with mouse and touch (Chromebooks, tablets).


THE NOTATION
------------
A small neutral notation, the same for both courses. It accepts the
spellings students bring from either language.

Values
- Numbers (whole or decimal), strings in single or double quotes, and
  true / false.

Variables
- Letters, digits and underscore, not starting with a digit. Case matters.
- A variable exists once it has been assigned or read by an Input node.
  Using one before that is a run error.

Process nodes
- One assignment per line:  total ← total + n
- Accepted spellings of the arrow: ←, <-, and =. Inside a Process node a
  single = always means assignment.

Decision nodes
- One condition:  n mod 2 = 0
- Inside a Decision node a single = means "equals". == is also accepted.
- Not-equal: !=, <>, or ≠. Also <, <=, >, >=.
- and / or / not, also accepted as && / || / !.

Arithmetic
- + - * / with the usual precedence and parentheses.
- / is always true division (7 / 2 is 3.5).
- & joins any two values as text: "Total: " & total. It is worked out
  after + and -, and before comparisons (as in Flowgorithm and BASIC).
  + still joins two pieces of text, and still refuses text with a number.
- div is whole-number division and mod is the remainder. These two words
  exist so the notation does not inherit either language's rules for /.
- On negative numbers div and mod follow the Python (mathematical) rule:
  div rounds down, and mod takes the sign of the divisor, so -7 div 3 is
  -3 and -7 mod 3 is 2. C++ gives -2 and -1. The page's notation help
  says this in one line, since the C++ class will meet the difference.
- + also joins two strings. Mixing a number and a string with + is a run
  error.
- ^ raises to a power (** is accepted too). It is worked out before * and
  /. Mathematics and Python read -2 ^ 2 as -4 and 2 ^ 3 ^ 2 as 512;
  Flowgorithm reads them as 4 and 64. The notation takes neither side:
  a power with a minus sign in front of it, and one power straight after
  another, are refused with a message asking for brackets. 2 ^ -1 is fine.
- pi can be used without being set (π too). A chart that sets its own pi
  uses that instead.

Lists (built)
- A list is a value that holds several values, numbered from 0 (as in
  Python, C++ and Flowgorithm). It can hold numbers, text, true/false
  and other lists, mixed.
- Written out:  scores ← [90, 75, 60]   An empty list is [].
- Made empty at a given size:  scores ← List(3)  . Its items have no
  value yet, and reading one before it is set is a run error, the same
  rule as for a variable.
- One item:  scores[i]  . Set one:  scores[i] ← 100  . Read into one:
  an Input of  scores[i]  . A list of lists is reached with  grid[r][c] .
- Size(scores), or Len(scores), is how many items it holds.
- Append(scores, 88) adds an item to the end. It is the one built-in
  that does something instead of working out a value, so it is a Process
  line of its own and cannot be used inside a value. (Python's
  list.append and C++'s vector push_back.)
- List(rows, cols) makes a grid: a list of rows, each a separate list of
  cols places with no value yet, reached as grid[r][c]. Setting one cell
  never changes another row. At most 10,000 places.
- The place must be a whole number from 0 to size - 1. Anything else is a
  run error that says how the items are numbered. Negative places do not
  count from the end, and a place with a fraction is not rounded.
- A list is shared, not copied:  b ← a  makes b another name for the
  same list, and a function handed a list changes the caller's list (as
  Python lists and Flowgorithm arrays do).
- A function can give a list back as its result, which is how a function
  gives back more than one value:  End  [low, high] .
- An Output of a list writes it as [3, "a", _], where _ is an item with
  no value yet. The Variables panel shows it the same way.
- Whole lists cannot be compared with = ; items are compared one by one.
  Text is not a list: one character is Char(s, i).
- At most 1,000 items in a list.
- Not yet: lists as a test's given values or expected result for a
  function test.

Built-in functions
- The same names and meanings as Flowgorithm's, so that charts brought in
  from it run. Capitals do not matter. A function of the chart's own with
  the same name is used instead of the built-in one.
  - Maths: Abs, Sqrt, Sgn, Int (drops the fraction), Sin, Cos, Tan,
    ArcSin, ArcCos, ArcTan (radians), Ln and Log (natural), Log10.
  - Text: Len(s), Char(s, i) with places counted from 0.
  - Text, added beyond Flowgorithm's list (December 2026), each with an
    equal in both Python and C++: ToUpper(s), ToLower(s); Find(s, piece),
    the place where piece first begins or -1; Mid(s, start, count), count
    characters from place start, fewer if the text ends first. Find works
    on text only: finding a value in a list is left for students to
    chart.
  - Converting: ToInteger, ToReal (a comma or a full stop as the decimal
    mark), ToString, ToFixed(x, places), ToChar(code), ToCode(c).
  - Random(n): a whole number from 0 to n - 1. A chart that uses it gives
    different output each run, so it cannot be checked by exact-output
    tests; it is for stepping and running.
- A built-in function works out a value, so it cannot be a Process line
  on its own.
- Each refuses the wrong kind or number of values with a message that
  names the function (Sqrt of a negative, Char past the end of the text).
- Not built from Flowgorithm's list: EOF, which belongs to files.

C++ arithmetic (an option, decided and built December 2026)
- By default the notation's arithmetic is Python 3's: one kind of
  number, / exact, div rounding down, mod taking the divisor's sign.
  That serves the Python course as it is.
- "C++ arithmetic" is an option for the C++ course, to teach the
  whole-number division hurdle. It is set by the instructor on an
  assignment (a tick box, carried in the sealed link as cx=1), and can
  be chosen for practice and free drawing with the Arithmetic choice at
  the top of the page. A student cannot change it on an assignment.
- With it on:
  - There are two kinds of number, told apart by how they are written:
    7 is a whole number; 7.0, 7. and .5 are decimal numbers. What is
    typed at an Input follows the same rule.
  - / between two whole numbers drops the fraction (7 / 2 is 3, -7 / 2
    is -3). With a decimal on either side it is exact (7.0 / 2 is 3.5).
  - The kind travels with the value. avg ← total / count with two whole
    values is whole; total * 1.0 / count keeps the fraction. No types
    are declared.
  - + - * give a decimal if either side is one. ^, Sqrt, the trig
    functions, the logs, ToReal and pi always give a decimal. Abs keeps
    the kind it was given. Int, Sgn, ToInteger, Len, Size, ToCode and
    Random give whole numbers. Int( ) is the way back from a decimal.
  - div and mod round toward zero: -7 div 3 is -2, -7 mod 3 is -1.
  - 7 and 7.0 are equal when compared.
  - A place in a list, a size for List( ) and a place for Char( ) must
    be a whole number; 1.0 is refused.
  - Output writes a decimal 3.0 as 3, as C++ does. The Variables panel
    and a list show the point (3.0), so the kind is visible while
    stepping.
- A NOTE appears under Output the first time a / between two whole
  numbers drops a fraction: "7 / 2 gave 3, not 3.5: both are whole
  numbers, so the fraction is dropped. To keep it, make one a decimal".
  Each different division is noted once, up to six notes.
- Shown wherever it applies: a badge under the prompt, a row in the
  submission summary ("Arithmetic: C++ rules" or "standard"), and the
  tick box when an assignment link is loaded back into the form.
- Tests run under the assignment's arithmetic. The practice prompts'
  expected answers are the true ones, so under C++ arithmetic a chart
  that averages with whole-number division fails its test, which is the
  lesson.
- Not modelled: overflow of whole numbers, declared types, and C++'s
  refusal of mod on decimals (7.5 mod 2 gives 1.5 here).
- In the code: a decimal is a Dec object and a whole number a plain
  number; with the option off no Dec is ever made, so nothing about the
  default changes.

Capitals (decided December 2026)
- Names a chart makes up, its variables and its functions, must be
  spelled the same way every time, capitals included: total and Total
  are two different names. This is the rule in Python and C++, and the
  notation keeps it as a ramp into them. Flowgorithm ignores capitals;
  that is friendlier at first and has to be unlearned later.
- What the notation supplies is read in any capitals: and, or, not, mod,
  div, true, false, and the built-in functions (Sqrt, sqrt).
- The cost of the rule is a confusing failure, so the failure is named:
  - Before running (under Checks, code "capitals"): a name that is used
    but never given a value, when a name that IS given a value differs
    from it only in capitals. "Total is never given a value, but total
    is. Did you mean total? Capitals matter." Givens, Input names and
    Process assignments count as giving a value. If both spellings are
    given values they are two variables and nothing is said.
  - A call: "There is no function called Square. Did you mean square?
    Capitals matter."
  - While running: "Total has no value yet. Did you mean total? Capitals
    matter.", for the case the check cannot see (a name set only on a
    path that was not taken).
- A chart that sets its own pi and then writes Pi would quietly get the
  built-in value, so that is caught by the same check.
- An Output whose text holds a line break (made with ToChar(13) or
  ToChar(10), the Flowgorithm idiom) writes more than one line.
- A name may use letters of any alphabet (sayı, größe), then digits and _.
  The signs ¬ ∧ ∨ ↑ read as not, and, or, ^.

Input nodes
- One or more variable names, separated by commas. Each takes the next
  input value.
- LITERAL RULE (decided December 2026). The way a value is written says
  what kind it is, and there are no type names. An input value is read
  as the same characters would be read in a shape: 5 or 2.5 is a number,
  true or false (any capitals) is a true/false value, and "5" or "true"
  in quotes is that text without the quotes. Anything else is text as
  typed, so a name or a sentence needs no quotes. The same rule reads
  the input values of a test.
- There is one kind of number: 5 and 5.0 are the same value and both
  print as 5. Whole-number behaviour is asked for with div, mod and
  Int( ), not by how the number is written.

Output nodes
- One or more expressions, separated by commas. Each Output node writes
  one line, with its values separated by a space.

Forgiving spellings (added while building the parser)
- % is accepted for mod and // for div.
- true, false, and, or, not, div, mod are recognised in any capitals
  (True, AND), and cannot be used as variable names.
- A leading "if" in a Decision, "input" / "read" / "get" in an Input, and
  "output" / "print" / "display" / "write" in an Output is ignored, so
  "print total" and "print(total)" both work.
- A trailing semicolon on a Process line is ignored.
- Curly quotes count as straight quotes.

Strictness (added while building the runner)
- Comparing a number with text, or either with true/false, is a run error
  rather than quietly false.
- and / or / not need true/false values, and a Decision must work out to
  true or false. There is no "0 counts as false".
- Chained comparisons (1 < x < 5) are refused with a hint to use "and",
  because Python and C++ read them differently.
- Shorthand like x += 1, typed declarations like int x = 5, function
  calls and ** are refused, each with its own plain-language hint.

Errors
- A node whose text does not parse is marked on the canvas as soon as the
  student finishes editing it, with a short plain-language message.


CHECKS BEFORE RUNNING
---------------------
Shown live, on the canvas and in a short list:
- No Start, or more than one.
- No End.
- A node with a missing arrow out (a Decision needs both yes and no).
- An arrow from a shape back to itself. The editor will not draw one;
  the check catches one that arrives in a link.
- A node that cannot be reached from Start.
- A node whose text does not parse, or is empty.

These are warnings while editing. A chart with any of them cannot be run
or tested, but it CAN still be submitted.


RUNNING A CHART
---------------
- Step: move one node forward. The current node is highlighted, and the
  arrow just taken is highlighted.
- Run: step automatically at an adjustable speed. Pause and Reset.
- Variables panel: every variable and its current value, with the one that
  just changed highlighted.
- Output panel: the lines written so far.
- Input: when running by hand, an Input node asks the student for a value.
  When running a test, the test supplies the values in order.
- A run ends at an End node, at a run error (the node is marked and the
  message shown), or at the step limit.
- Step limit: 10,000 steps. Reaching it is reported as "this chart may
  loop forever".


TEST CASES
----------
- A test case is a list of input values and the expected output lines.
- "Run tests" runs every case and shows pass or fail for each, with the
  expected and actual output side by side for a failing case.
- Output is compared line by line, ignoring leading and trailing spaces.
  A line that is a number on both sides is compared as a number, so 3 and
  3.0 match.
- A test fails if the chart asks for more input than the case supplies,
  hits a run error, or reaches the step limit.
- TESTS OF ONE FUNCTION (built December 2026). A test can check a single
  function instead of the whole chart: the function's name, the values
  it is given, and the value it should return. Nothing is typed in and
  what the function writes is not compared.
  - The student sees the call and the expected value: largest([3, 9, 2])
    expect 9. A failing test also shows the value returned.
  - It passes when the chart has a function of exactly that name
    (capitals included) that returns that value. Numbers match within a
    hair; a number is not the text of that number; lists match item by
    item.
  - The reasons it can fail are each said: no function of that name yet;
    the function takes a different number of values; it returns nothing;
    it returned a different value; it stopped with an error; it did not
    finish.
  - "Step through" walks through the function alone, starting in its tab
    with the given values already in its variables, and ends "largest
    returned 9".
  - Values are written as an input value is (5, "text", true), and a
    list can be written out: [3, 1, 2]. Under C++ arithmetic 7.0 is a
    decimal.
  - In the instructor form: "Add a function test" beside "Add a test".
    The Fill button calls the function on the reference chart and writes
    down what it returns. The two kinds can be mixed, up to 8 in all.
  - In the link: a function test is a test record with three parts
    (name, given values, result) where a whole-chart test has two. The
    result part holds a second item when "list after" is set.
  - A FUNCTION THAT CHANGES A LIST. A function test can also say what
    the list it was handed should end up as ("list after"), for a
    function whose job is to change a list and which may return nothing:
    fillWith([1, 2, 3], 0), list after [0, 0, 0]. The list checked is
    the first list among the given values. A test can check the returned
    value, the list afterwards, or both; it needs at least one. The Fill
    button writes the list down when the call changed it.
  - Not covered: a function that returns nothing and changes no list
    (one that only writes output). Test it through the whole chart.
- In version 1 all test cases are visible to the student. They act as
  worked examples of what the prompt is asking for.
- Each test has a "Step through" button that starts a run with that
  test's input values, so a student can watch exactly where a failing
  case goes wrong.
- Test results are cleared as soon as the chart's logic changes, so a
  stale "passed" is never shown. Moving shapes does not clear them.


PROMPTS
-------
Instructor-authored (the main path)
- With the instructor key unlocked, an authoring panel takes a title, the
  prompt text and up to 8 test cases, and produces an ASSIGNMENT LINK to
  post in Canvas.
- Tests are OPTIONAL. An assignment whose output cannot be checked
  exactly (for example "print a greeting with your own name") is made
  with no tests: students build, run and submit, and the instructor
  assesses each submitted chart by eye. Such a link shows students no
  Tests panel, and the instructor view has no Tests row.
- The prompt and tests travel in the link. Adding an assignment never
  requires editing the page.
- The author can build a reference chart in the same session to confirm
  that the tests are passable before posting. The reference chart is not
  put in the assignment link.
- "No decisions" option: the author can tick a function that hides the Decision
  shape from the palette, for very early straight-line exercises. A chart
  opened from such a link cannot contain a Decision, and the instructor
  view says the option was on.

The authoring panel as built
- Shown only with the instructor key unlocked, as a fold-out above the
  canvas: "Instructor: make an assignment link".
- While it is open, the form's title, prompt and tests are the page's
  live prompt, and the canvas holds a reference chart kept apart from any
  student work. Run tests and Step through work against the form.
- Test cases are typed one value per line.
- "Fill expected output from my chart" runs the reference chart on each
  test's inputs and writes what it outputs into Expected output. A test
  the chart cannot finish gets a note saying why.
- The prompt text takes a small Markdown subset (flow-md.js): **bold**,
  *italic*, `code`, list lines starting "- " or "1. ", a block between
  two lines of ``` shown exactly as typed, a blank line for a new
  paragraph, and line breaks kept. A list line indented by a tab or two
  spaces is a sublist of the item above, to three levels, and bullets
  and numbers can mix. A numbered list that starts at a number other
  than 1 keeps that number. In the Prompt box, Tab on a list line indents it
  by two spaces and Shift+Tab brings it back; on any other line Tab
  moves to the next field as usual. Links, images, headings and HTML are
  NOT formatted; they show as the characters typed, and the page builds
  the prompt from text nodes only, so a hand-made link cannot put markup
  or a clickable link on the page. Three or more stars in a row (a
  "****" blank to fill in), stars with spaces round them (a * b) and
  underscores are left alone. The markup counts toward the 800 characters.
- The form starts with no tests and says that is fine. A test row left
  wholly blank is ignored.
- "Create assignment link" needs a title and a prompt, and expected
  output for every test there is. It reports the link's length and whether the reference
  chart passes the tests.
- "Load": paste an existing assignment link (or a submission made from
  one) to bring its title, prompt, tests and options back into the form.
  Links already posted are not changed; a revised assignment is a new
  link, and student work saved under the old link stays under the old.
- The form and the reference chart are saved in the browser.
- The key gates this panel only. The link format is not secret: someone
  who reads the page's code could build an assignment-style link. The
  summary on every submission shows the prompt it was made against.

Built-in bank (practice)
- A handful of prompts built into the page: for example sum of 1 to N,
  largest of three, even or odd, countdown, average of values until a
  sentinel.
- Opening the page with no link offers these.
- Practice prompts are SEEDED, like practice in the other dojos. Each
  built-in prompt has a small generator that turns a seed into test input
  values, and a built-in reference answer that computes the expected
  output for them. A new six-character practice seed gives the same
  prompt with different test values; the same seed always gives the same
  tests.
- "New values" draws a fresh seed. The seed is in the link, so a practice
  submission can be re-checked against exactly the tests the student saw.
- Each generator always includes the prompt's edge cases (for example
  zero, a negative, a tie) so that a seed never produces an easy set.

The bank as built (flow-bank.js; the id is the link's b field)
  rect     Rectangle: area and perimeter (no decision needed)
  avg3     Average of three (no decision needed)
  evenodd  Even or odd
  max3     Largest of three
  grade    Letter grade (Invalid outside 0 to 100, then A, B, C, D, F)
  sum      Sum of 1 to N
  count    Countdown
  mean     Average until -1
- Each practice prompt keeps its own saved chart in the browser, so
  switching prompts does not lose work. "Free drawing" has no prompt and
  no tests.
- Once practice links have been submitted, a prompt's generator must not
  change, or an old link's seed would give different tests. A test pins
  one seed's output (flow-bank.pinned.json) to catch this. To change a
  prompt, add it under a new id.
- The tests check, for 300 seeds of every prompt, that a correct chart
  passes every generated case and that a plausible wrong chart (off by
  one, a forgotten comparison, a missing "none" check) is caught.


LINKS AND SUBMISSION
--------------------
Follows the other dojos: everything is in the part of the link after the
#, which the browser never sends to the server.

Proposed fields (final names are settled during implementation, and must
not collide with fields dojo-core.js already gives meaning to):

  v      link format version, present from day one
  b      id of a built-in prompt (practice)
  s      practice seed that sets that prompt's test values
  q      an authored prompt with its tests, packed
  nd     1 when the Decision shape is hidden ("no decisions")
  fr     1 on a shared-computer link (work is kept in the tab only)
  lock   1 on an assignment link
  name   the student's name
  p      1 on a submission link (opens the read-only view)
  a      the chart, packed
  t0     when this assignment was first opened (kept through reloads)
  at     when the submit link was made
  z      the seal over all of the above

- A SUBMISSION LINK is self-contained: prompt, tests, name, chart,
  timestamps and seal. Opening it shows what was asked and what was drawn.
- Pass/fail is NOT stored in the link. Whoever opens the link re-runs the
  tests, so a result can never be edited in.
- The seal is the same keyed checksum the other dojos use. It keeps honest
  people honest; someone who reads the page's code can forge it.
- Work in progress on an assignment link is saved in the browser's local
  storage, keyed by the prompt, and restored on reload.
- RESTORE NOTICE (built December 2026). When a chart with real work in
  it (more than Start and End) comes back from an earlier visit, a line
  under the prompt says "Picked up where you left off" with a Start over
  link. It goes away at the first change. It is not shown when the page
  itself just put the chart there (a demo's "try it from here", or "Keep
  working on this chart" from a submission).
- SHARED COMPUTERS (built December 2026). An assignment can be marked
  "Shared computers" in the instructor form (a tick box, carried in the
  link as fr=1 and sealed into the submission). On such a link:
    - the chart, its build record and the first-opened time are kept in
      the tab's own storage (sessionStorage), not in local storage. A
      reload keeps them; closing the tab, or opening the link in another
      tab or after another student, starts from an empty canvas;
    - nothing saved earlier in that browser is read;
    - a line under the prompt tells the student the chart is kept only
      while the tab is open;
    - the instructor view of the submission has a row saying so.
  Why not "clear on load": the page cannot tell the same student
  reloading from the next student sitting down, so wiping on every load
  would lose work on an accidental refresh. Off by default: for homework
  the lasting save is the kinder choice. Limits: a student who removes
  fr=1 from the address gets the lasting save back (and the submission
  then shows no shared-computer row); a browser's "reopen closed tab" or
  "duplicate tab" can bring a tab's storage back.
- NAMING (decided 31 December 2026). What the student sees is SHARE, not
  Submit: the button is "Share...", the panel "Share your chart", the
  button in it "Create my link", and the instructor's view is headed
  "Shared chart" with a "Link made" time. Reasons: pressing the button
  hands nothing in (the link still has to be pasted into Canvas, and the
  panel says so in bold); and it matches the Share button on the C++ and
  Python pages. Wording only: the link, its fields and the seal are
  unchanged. This document and the code still say "submission" for the
  link that carries a name and a chart.
- Submit asks for a name, then shows the link with a Copy button.
  Submitting with failing tests or warnings is allowed, with a notice.

As built
- Link order: v, b, s, q, nd, cx, fr, lock, t0, name, p, at, ed, bk, sr, a,
  then the seal z.
- THE SEAL (flow-seal.js; rebuilt 31 December 2026 after adding the fr
  field made every earlier submission read as "edited").
    - It covers every field the link HAS, sorted by name, each value
      percent-encoded. A field the link does not carry plays no part, so
      adding a field to the format never changes the seal of an earlier
      link. Adding, removing or changing a field by hand still does.
    - It carries a version: z = <version>.<checksum>, now version 2.
      Changing how the sealed text is built needs a new version, with
      the old version's code kept so old links still check.
    - Opening a submission gives one of four results: intact; does not
      match; missing; or "can't be checked" for a version the page does
      not know. The last is worded neutrally and is never shown as a
      mismatch. Links made before versions existed fall here.
    - A mismatch says the seal does not match and to ask for the work
      again. It does not say the link was edited: the seal catches
      casual changes only, and a link cut short in copying fails it too.
    - flow-seal.test.js holds FROZEN links, one for each optional field.
      They must keep checking for ever; a failure there means a change
      would break links already handed in.
    - Once students are using the page, avoid releasing a change that
      touches the seal during a term.
- The seal key is this dojo's own (not shared with the other dojos), so a
  seal from another dojo cannot be reused here.
- t0 is kept per prompt in the browser's local storage, set the first
  time that prompt is opened there.
- The name is NOT kept in the browser (decided December 2026): it is typed
  at each Submit and exists only in the submission link. The name box has
  the browser's own autofill turned off, and a name saved by an earlier
  version of the page is removed on load.
- "Clear my saved work" in the footer removes every saved chart and the
  times.
- A link shown in the submit function is hidden again as soon as the chart
  changes, so a stale link is not copied by mistake.
- A submission can be made with no prompt (free drawing); it then has no
  tests.
- "Keep working on this chart" in the read-only view opens the chart for
  editing again, without the name and times. If the browser already has
  a different saved chart for that prompt it asks before replacing it.

Packing the chart
- Per node: kind, grid column, grid row, text. Per arrow: from-node,
  which port, to-node.
- Written as compact text, compressed with the browser's built-in
  deflate, and written in URL-safe base64.
- Limits: 60 nodes per chart, 120 characters of text per node, 800
  characters of prompt, 8 test cases.
- A submission link is never longer than 4,000 characters (see RESOLVED
  QUESTIONS).
- Target: a typical submission link (15 to 25 nodes) under 2,000
  characters.

Packed format, as built (flow-pack.js, link format v=1)
- One record per shape: a kind letter, x and y in grid cells (two
  characters each, 0 to 4095), one character per arrow out naming the
  shape it goes to, then the shape's text. Arrows are stored with the
  shape they leave, so there is no separate arrow list.
- A prompt is packed the same way: title, text, then each test's inputs
  and expected lines.
- The packed field starts with a flag: 0 = stored as it is, 1 = deflated.
  The packer keeps whichever is shorter (small charts are shorter
  undeflated).
- Unpacking refuses anything malformed with one message ("The link is
  damaged") and refuses a link that would unpack to more than 20,000
  characters.

Measured link lengths (node measure-links.js; characters, whole link
including page address, a 21-letter name, timestamps and seal)

  Chart                              Shapes  Chart field  Submission link
  Even or odd                             6           85              348
  Largest of three                        8          105              420
  Sum of 1 to N                           7          115              407
  Countdown                               7          100              410
  Average until -1                        9          159              538
  Grade report (end-of-term size)        27          468            1,140
  60 shapes, ordinary text               60          876            1,548
  60 shapes each filled to 120 chars     60        7,355            7,974

- The fixed part of a submission link is 135 characters.
- The grade report's prompt (555 characters of text, 6 tests) packs to
  537. A prompt at the 800-character limit should pack to roughly 750.
- The target is met: typical work is 350 to 1,150 characters, and a full
  60-shape chart with ordinary text is about 1,550.
- The last row is the theoretical ceiling, not a realistic chart: every
  shape stuffed with 120 characters of random text. It still round-trips,
  but see the open question on a link-length cap.
- For comparison, the realistic charts as deflated JSON are 1.6 to 2.7
  times longer in the chart field.


INSTRUCTOR VIEW
---------------
Opening a submission link shows the chart read-only with a summary:
- Student name, prompt title.
- Seal valid or not.
- Opened at, submitted at, time between.
- Tests passed, out of how many, re-run on the spot.
- Any structural warnings.
- Whether it came from an assignment link (lock=1) or from practice.

The instructor (or the student) can Step and Run the submitted chart, but
cannot edit it. A "Copy as Mermaid" button gives the chart as Mermaid text
for pasting into notes or slides. That text is generated by the page; the
Mermaid library itself is not loaded.

The instructor key works as in the other dojos and shares their saved
unlock.


PRIVACY (FERPA)
---------------
- Static page. No server-side code, no accounts, no analytics, no cookies.
- Nothing is loaded from a third party. Every script and font is served
  from the same site.
- The student's name exists in one place only: the link they submit. The
  browser keeps the chart (and when it was first opened, and how it was
  built), never the name, so nothing kept there identifies anyone.
- Because all of it sits after the # in the link, the web host never
  receives a name or an answer.
- The only copy held by the institution is the link in Canvas.
- On a shared lab computer, saved work stays in that browser until
  cleared. The page offers a "Clear my saved work" control.
- The design keeps the page from ever receiving student records. How the
  links are stored and shared afterwards is governed by the institution's
  own practice.


OUT OF SCOPE FOR VERSION 1
--------------------------
- Lists (indexing, length). The version field in the link is what allows
  these to be added later without breaking old submissions.
- Subroutine or function nodes. (Designed but not built: see FUNCTIONS.)
- A "show as Python / show as C++" view of the chart.
- Recording the editing history, edit counts or run counts in the link.
- Draggable bend points on arrows, and automatic layout.
- Hidden test cases.


TECHNICAL SHAPE
---------------
- Folder flowchart_dojo with index.html and its own copy of dojo-core.js,
  matching the COMP 220 dojos. Plain JavaScript, no build step.
- Canvas drawn in SVG with pointer events. No diagram library.
- The notation's parser and the step-by-step runner are hand-written and
  kept in their own file (flow-core.js), free of any page code, so they
  can be tested on their own.
- Compression uses the browser's built-in CompressionStream.


COPY AS MERMAID (as built)
--------------------------
- A "Copy as Mermaid" button in the canvas toolbar, in both the editing
  and the read-only view, puts the chart on the clipboard as Mermaid
  flowchart text (top to bottom).
- Start and End are rounded, Process a rectangle, Decision a diamond with
  its arrows labelled yes and no, and Input and Output are parallelograms
  whose text begins "input:" or "output:".
- The student's own layout is not carried over: Mermaid lays the chart
  out itself.
- Characters Mermaid would misread (quotes, <, >, &, #) are written as
  Mermaid entity codes, and line breaks as <br/>.


COPY, CUT, PASTE, DUPLICATE (built)
-----------------------------------
- Ctrl or Cmd with C copies the selected shapes, with their text and the
  arrows that run between them. X cuts. D makes a copy two cells down
  and right without touching the clipboard. V pastes. The same commands
  are in the menu on a shape, on several selected shapes, on an arrow
  ("Paste here") and on the empty background ("Paste").
- The clipboard is the page's own, not the computer's: nothing is read
  from or written to the system clipboard. It lasts until the page is
  closed and goes from tab to tab, so shapes can be carried between the
  main chart and a function.
- Start is never copied (a chart has one). A copy that would pass the
  shape limits, or put a Decision in a "No decisions" assignment, is
  refused with a message.
- Where a paste lands:
  - On an arrow (the arrow selected, the arrow under the pointer, or the
    arrow whose menu was used): the copy is WIRED IN when it has one way
    in and one way out. That means a single shape (a Decision's yes
    arrow carries on, as when one is put in from the menu), or a run of
    shapes with exactly one that nothing in the run leads to and exactly
    one arrow left undrawn. Shapes below move down to make room, as for
    any shape put in on an arrow.
  - On an arrow, but with more than one way in or out (or an End in it):
    left floating beside the arrow, with a message saying why.
  - Elsewhere: floating, centred under the pointer when the pointer is
    over the canvas, else a little down and right of where it was copied.
- Pasted shapes are selected, so they can be dragged into place at once.
  One undo takes a paste or a cut back.
- The keys work while the canvas has the keyboard or the pointer is over
  it. Text being typed in a shape copies and pastes as text as usual.

BUILD IN PLACE (as built)
-------------------------
- A second way to build, beside dragging shapes and drawing arrows:
  right-click an arrow (or press it twice quickly) and a menu of shapes
  comes up. The chosen shape is put on that arrow, already wired in, and
  opens for typing. Both ways can be mixed freely in one chart.
- The menu: Input, Output, Process, Decision, and two patterns.
    If    a Decision with an empty Process on its yes side; both ways
          rejoin at the shape the arrow pointed to.
    Loop  a Decision with an empty Process beside it; yes goes to the
          Process, the Process goes back to the Decision, and no carries
          on to the shape the arrow pointed to.
  A plain Decision's yes arrow carries on; its no arrow is left to draw.
- When the arrow leads down the page and there is no room, the target
  and every shape at or below it move down. On an arrow that goes back
  or sideways the new shape goes halfway along it and nothing moves.
- The patterns add no new kind of shape: a loop is still a Decision
  with an arrow that goes back. One undo removes a whole insert.
- A Decision's Y and N dots now sit where their arrows actually leave
  the shape, so the letters always match the arrows.
- With "no Decision" set on an assignment, the menu offers only Input,
  Output and Process.

THE MENU ON A SHAPE (as built)
------------------------------
- Right-clicking a shape opens a menu for it. The same menu opens from
  the More... button in the toolbar (for whatever is selected), from a
  long press with a finger or pen, and from the keyboard's menu key or
  Shift+F10. Arrows have their own menu the same four ways (see BUILD
  IN PLACE); it also offers "Delete this arrow".
- On an Input, Output, Process or Decision:
    Edit its text          the same as double-clicking
    Change to ...          any of the other three kinds. The shape keeps
                           its place, its text and every arrow pointing
                           at it. Made into a Decision, its arrow becomes
                           the yes arrow and the no arrow is left to
                           draw. Made from a Decision, it keeps the yes
                           arrow and the no arrow is removed.
    Delete and join the    the shape is taken out and whatever led to it
    arrows                 leads to the shape it pointed to. Offered only
                           when the shape has one arrow out, something
                           leads to it, and the join would not make an
                           arrow from a shape to itself (so never on a
                           Decision).
    Delete                 as before: its arrows go with it
- Text is never thrown away when the kind changes. If it no longer
  suits the new kind, the usual marking and Checks message say so.
- Start and End cannot be changed: their menu has only what the shape
  is for, and Delete.
- With several shapes selected, the menu on one of them offers to
  delete them all. ("Make a function from these shapes" will go here.)
- Every action is one undo.

OPENING A FLOWGORITHM FILE (as built)
-------------------------------------
- "Open Flowgorithm file..." in the canvas toolbar reads a .fprg file
  (the XML file Flowgorithm, a Windows flow chart app, saves) and puts
  its program on the canvas. It is for bringing in existing programs as
  test material and for people arriving from Flowgorithm.
- One way only: the dojo does not write .fprg. A Flowgorithm program is
  nested and laid out automatically; a chart here is free shapes and
  arrows, with positions, which that format cannot hold.
- The file is read in the browser. It is never uploaded.
- The format was worked out from files saved by Flowgorithm, not from a
  published description (flow-fprg.js lists what is read).
- How statements become shapes:
    assign   a Process          input    an Input
    output   an Output          call     a Process line that calls
    if       a Decision; the yes side below it, the no side to its right
    while    a Decision with its body to the right, leading back to it
    for      a Process (set the counter), a Decision, the body, and a
             Process that steps the counter and leads back
    do       the body, then a Decision whose yes arrow goes back up
- A Declare for an array becomes a Process that makes a list of that
  size (a ← List(10)), in the same place, with a note. Indexed
  assignments and inputs (w[i]) and Size come over as written.
- Left out, and said so in a note above the canvas: Declare shapes for
  ordinary variables (a variable here is created when first set), an
  Output that does not end its line, and shapes the dojo has no equal for
  (turtle graphics, files). Comments and breakpoints are dropped without
  a note, since they do nothing when the chart runs. An empty loop gets
  an empty Process.
- Expressions are brought over as written. Flowgorithm's spellings
  (==, !=, <>, &&, ||, and, or, not, mod, %, & for joining text) are
  all part of the notation, and so are power (^) and its built-in
  functions (see Built-in functions). Anything that is not, such as
  EOF, arrives as typed and is caught by the ordinary
  checks. A Call written without brackets (Greet) is given them
  (Greet()).
- TYPES ARE AN IMPORT-ONLY DETAIL (decided December 2026). The notation
  has no declared types, so where a Flowgorithm type would change the
  answer the importer says it in the chart, in ordinary notation:
  - A value assigned to an Integer variable (or an item of an Integer
    array) that could have a fraction is wrapped in Int( ): half ← Int(n
    / 2). "Could have a fraction" means it holds / or ^, a decimal
    point, pi, a Real variable, or a function that gives a Real.
  - An Input into a String variable is followed by a Process that turns
    the value into text: choice ← ToString(choice). Digits typed there
    are then text, as in Flowgorithm. Leading zeros are lost this way
    (007 becomes "7") unless the value is typed in quotes.
  Each adds a note above the canvas. Real and Boolean need nothing.
- Flowgorithm ignores capitals in names and the dojo does not, so each
  name is given one spelling as the file is read: the spelling in its
  Declare (or parameter list, or where it is first met), and a call
  takes the spelling of the function it calls. Text between quotes, the
  notation's words and built-in functions are left as written.
- Measured on 149 real .fprg files from public repositories (December
  2026): all open, and 138 have nothing listed under Checks (69 before
  powers and built-in functions, 106 before lists). Fed small numbers as
  input, 131 of those run to End (108 before names were given one
  spelling, 113 before types were carried over). Whether the output
  matches Flowgorithm's has not been checked. The files
  are not kept in the repository.
- The function called Main becomes the chart. Every other function
  becomes a function on its own tab: its parameters are the function's givens and
  its return variable is the function's result.
- A program is refused if its main program or any function needs more
  than 60 shapes, if it has more than 12 functions besides Main, or if
  it needs more than 150 shapes altogether. Opening a file
  replaces the chart on the canvas after asking, and can be undone.

HOW A CHART WAS BUILT: THE RECORD IN A SUBMISSION (built December 2026)
-----------------------------------------------------------------------
Why: a Flowgorithm file is text that a program can write, so a chart
could be generated elsewhere and opened here with no drawing at all. The
same goes for any way a whole chart arrives at once.

- NO FILE INTO AN ASSIGNMENT. On a page opened from an assignment link
  the "Open Flowgorithm file" button is not shown and a file is refused
  with a message. Files still open in Free drawing and in practice.
- A RECORD IS KEPT beside each saved chart, in the browser only:
  - how many changes were made (each shape placed, text typed, arrow
    drawn, move);
  - the most shapes that ever arrived in one step from outside the
    page's own drawing tools, and where from: a Flowgorithm file, a
    submitted chart's link ("Keep working on this chart"), a demo ("Try
    it from here"), or some other way.
  Putting in a shape, an If or a Loop adds at most two shapes and is not
  bulk. Copying and pasting your own shapes is not counted, but shapes
  that arrived in bulk stay marked when copied into another chart. Undo
  takes the record back with the chart, and Start over clears it, since
  the shapes are gone too.
- IN THE SUBMISSION. The record travels in the sealed link (ed, bk, sr)
  and the instructor view shows two rows: "Changes made" (flagged when
  there are fewer changes than shapes, which drawing cannot produce) and
  "Arrived in bulk" (what and from where, or "nothing: built a shape at
  a time"). Read with "Time between", already shown.
- THE STUDENT IS TOLD. Before the link is made, the submit box says
  "Your instructor will see that 14 shapes were opened from a
  Flowgorithm file, not built here a shape at a time."
- "Keep working on this chart" on a submitted link marks the chart as
  carried over from a link, unless this browser already holds that very
  chart (a student carrying on with their own).
- LIMITS, stated plainly. The record contains nothing personal. It is a
  flag for the instructor to weigh, not proof: the seal stops casual
  editing of a link but is not cryptography, and a student with
  programming skill could alter what the browser stores. A chart copied
  out by hand, shape by shape, from an answer made elsewhere looks like
  any other hand-built chart, apart from how little time it took.

MOVING A STEP: PULL OUT, AND DROP ON AN ARROW (built December 2026)
- PULL OUT OF THE FLOW takes a shape out of where it is wired and leaves
  it on the canvas with no arrows. Where it had one way out and something
  led to it, what led to it now leads to the next shape, so the flow
  closes up behind it (the same join as "Delete and join the arrows").
  Two ways to do it: hold Shift and drag the shape, or the shape menu's
  "Pull out of the flow" (which also steps the shape to the side).
- Start cannot be pulled out. A Decision cannot either: it has two ways
  out, so there is no one way to close up behind it; the page says so and
  the drag is then an ordinary move. Cut and paste covers that case.
- DROP ON AN ARROW. A single shape with no arrows of its own, let go on
  an arrow, is wired into that arrow (a Decision by its yes arrow, as
  with paste). While it is dragged, the arrow it would join is drawn
  dashed. This is how a pulled-out shape goes back in elsewhere, and it
  works for any unwired shape. A shape that has arrows is never rewired
  by being dragged; End has no way out and is never wired in.
- WHICH ARROW. A dragged shape counts as over an arrow when the pointer
  is on it, or else the shape's middle, or else one of its dots or the
  middle of its top or bottom edge. So a shape held by its side can be
  lined up by eye. (A new shape from the palette goes by the pointer,
  which carries its label centred.)
- A NEW SHAPE dragged from the palette and let go on an arrow is wired
  in the same way, with the same dashed arrow while it is over one. (A
  click on the palette still adds the shape unwired.)
- MAKING ROOM. Wiring in follows paste-on-an-arrow: on an arrow that runs
  downward the shape lines up with it (in the column when both ends share
  one, else above the far end), and when the arrow is shorter than two
  rows everything from the arrow's far end down moves lower to make room.
  On a long arrow the shape keeps the height it was let go at. An arrow
  that runs sideways or back up leaves the shape where it was dropped.
- Shift-click without dragging still adds a shape to the selection or
  takes it out. Escape during the drag puts everything back. One undo
  step covers the whole drag.
- Not done: pulling out several shapes at once; Shift-drag on a touch
  screen (the menu item is the way there).

HOW ARROWS ARE DRAWN (as built)
-------------------------------
- An arrow normally leaves from the side of its shape that faces where
  it is going and arrives as a smooth curve on the side that faces where
  it came from. A Decision's yes and no never share a side.
- An arrow GOES ROUND, with square corners, in two cases: when it loops
  back up to a shape above it in the same column (the validated-input
  loop: a check that sends the flow back to an earlier step), and when
  its direct curve would run under another shape.
- An arrow that goes round leaves by the left or right side of its
  shape, runs along a lane clear of every shape in between, and comes in
  at the same side of the shape it points to.
- The side is the one a Decision's other arrow has not taken, else the
  nearer clear one. Two arrows that go round on the same side get lanes
  of their own, side by side.
- Not done: a loop whose last step sits below and to one side of its
  Decision still comes back as a curve to the Decision's corner. Coming
  back in over the top of the Decision would read better.
- This is drawing only. Nothing about routes is saved in a chart or a
  link.

ZOOM, PAN AND SELECTING SEVERAL SHAPES (as built)
-------------------------------------------------
- Zoom runs from 25% to 250%. Toolbar: minus, the percentage (click for
  100%), plus, Fit (the whole chart) and Selection (the selected shapes).
  Keys, while the canvas is in use: Ctrl or Cmd with + / - / 0, Shift+1
  for Fit, Shift+2 for Selection. Ctrl or Cmd with the scroll wheel, or
  a trackpad pinch, zooms about the pointer. The browser's own zoom keys
  still work when the canvas is not in use.
- Zoom is a view setting only: it is not saved and not in any link.
- Pan: hold the space bar and drag, or drag with the middle button; the
  scroll bars and wheel still work. In read-only views and the demo,
  dragging anywhere on the canvas pans. A finger scrolls as before.
- The canvas has empty room on every side of the chart, so the view can
  be moved in any direction even when the whole chart fits. The room to
  the left and above is shaded and holds no shapes: shapes still live at
  x >= 0, y >= 0, and nothing about saved charts or links changes.
- Dragging across the empty background draws a box and selects every
  shape it touches; with Shift held, it adds them to the selection.
- Ctrl or Cmd with A selects every shape. Shift-click adds a shape to
  the selection or takes it out. Selected shapes drag, nudge with the
  arrow keys and delete together; the group stops at the canvas edge as
  one. A plain click on one shape, or on the background, ends it.
- Zoom and pan work in read-only views; selecting does not.

DEMO PLAYBACK (as built)
------------------------
- A demo link, #demo=1&b=<prompt>, plays a guided build of a correct
  chart for a built-in prompt. Three prompts have one:
    evenodd   The basics: every shape
    grade     A logic chain: letter grades, with the out-of-range check
              first, then one Decision per grade
    sum       A loop: adding up 1 to N, with the arrow that goes back
  A picker in the demo switches between them. On the main page, "Watch
  a demo" opens the demo for the prompt on screen when it has one, and
  the first demo otherwise (in a new tab).
- Nothing is recorded from a person and the link carries no chart. The
  moves and their captions are written in flow-demo.js; the page rebuilds
  each picture from them, so the slider can jump to any point.
- 36 pictures: the chart is built one move at a time (move End, add a
  shape, type in it, draw an arrow), then stepped through twice (with 7
  and with 4, to show both ways out of the Decision), then the tests are
  run. The palette shape or button each move uses is outlined.
- Three phases, shown as steps above the caption: Build, Run, Test. The
  parts of the page a phase does not use are greyed (Run, Variables,
  Output and Tests during Build; the palette during Run and Test). A
  phase's step is greyed and cannot be clicked until the phase before it
  has been seen to its end; after that, clicking it jumps to its start.
  The slider is not held back.
- Motion, when going forward one move, is led by a ghost hand. The hand
  travels to where the next action happens and then carries it out: it
  goes to the palette and drags a new shape into place, drags End when
  it is moved, goes to a shape's dot and draws the arrow (the arrowhead
  and any yes/no word appear when it arrives), goes to a shape before
  its typed words appear, and presses Step and Run tests during the
  run. Its travel fills the time between moves, so the demo reads as one
  continuous action without being faster.
- Jumping with the slider shows no motion (the hand just rests where
  that move ended), and neither does a browser set to reduce motion,
  where the hand is not shown at all.
- The Even or odd demo chart has a Process (r <- n mod 2) so that every kind of shape
  appears.
- Controls: play/pause, back, forward, slider, speed; left and right arrow
  keys and the space bar. It starts playing by itself after a moment.
  Longer captions stay up longer.
- Nothing can be changed during a demo and nothing is saved.
- "Try it yourself" leaves the demo without reloading the page and opens
  the same prompt for editing, with the chart already saved for it in
  that browser, or an empty one. The arrow beside it opens a menu with
  "Try it from here": the chart as the demo has built it so far becomes
  the viewer's own chart to carry on with. If the browser already holds
  a chart of theirs for the prompt, it asks before replacing it.
- A demo shows a full correct answer, so only the three prompts above
  have one. demo=1 with any other prompt just opens that prompt.


FUNCTIONS (engine, link format and page built)
----------------------------------------------
Built: the engine (flow-core.js), the link format (flow-pack.js) and the
page: tabs, editing a function, checks and stepping across functions. Still to
build, in order: "Make a function from these shapes", tests that check a function directly,
then sharing a function by link.

Naming
- Students see the word "function" everywhere: on the tabs, in messages
  and in the help. "Box" was the working name during design and is kept
  only where students never look: in the code and in the packed link
  (chart.boxes).
- "Given" is kept for a function's inputs, and the help glosses it once
  as "parameters".
- RETURN. On a function's tab the terminal shape is called Return, not
  End, and reads "Return" with the value under it ("Return / total"),
  or "Return / nothing" when it is empty. The palette button, the hint,
  the menus, the status line and the checks all say Return and
  "returns" there. The main chart keeps End, since the program ends
  there. This is the word Python, C++ and Java use, and the label a
  subroutine's terminal carries in classic flowcharts. Where this
  document says a function's End or its "result", read Return and the
  value it returns: it is the same shape (kind "end") in the chart and
  in the link, with a different label, so nothing saved changed.
- A function can have several Returns, one for each way out. All of them
  return a value or none of them does.
- A call to something that is neither a function of the chart nor a
  built-in one says "There is no function called X in this chart, and
  it is not one of the built-in ones."

The page, as built
- A row of tabs above the canvas: "Main chart", one tab for each function
  (showing its name), and "+ Function". A tab with something to fix shows a
  red dot; the tab a run is in is underlined in green.
- "+ Function" adds a function holding a Start and an End, named function1, function2, ...
  with the name ready to type over. At most 12 functions.
- With a function's tab showing, a bar under the tabs holds its Name, a line
  for "What it does", and "Delete this function". A name the checks refuse
  is outlined in red and listed under Checks.
- In a function, Start and End can be typed in like any other shape. Start
  reads "given: a, b" (or "given nothing"), End reads "result: a + b"
  (or "no result"), each with its own hint. In the main chart Start and
  End stay as they were.
- A function is called by typing its name in a shape of another chart:
  m <- max2(x, y). There is no call shape.
- Checks cover every chart at once. A problem on another tab says which
  ("In max2: ...") and clicking it goes there.
- Running follows the run. When a shape calls a function, Step goes to the
  function's tab; when the function ends it comes back. Variables lists each chart
  or function in progress under its name, the one running last, the others
  marked "(waiting)". On the caller's tab the shape that is waiting for
  a function is outlined with a dashed line.
- Undo and redo cover everything, including adding, renaming and
  deleting a function, and go back to the tab where the change was made.
- Saved work, submission links and the read-only view all carry the
  functions. The read-only view shows the tabs and lets them be looked at;
  the summary counts shapes in the main chart and in the functions.
- Limits: 60 shapes in the main chart and in each function, 150 altogether.
- Opening a Flowgorithm file now brings its functions in as functions.
- Copy as Mermaid copies the tab being shown.
- Not built yet in the page: making a function out of selected shapes, and
  tests that hand a function its givens directly.

Engine, as built
- A chart may carry functions: chart.boxes = [{ name, desc, nodes, edges }].
- A function's Start text is its givens ("a, b", or empty for none) and its
  End text is its result (a value or calculation, or empty for none).
  The words "given" and "result" may be written first and are ignored.
  In the main chart, Start and End text is ignored, as before.
- A call is name(values), allowed wherever a value can go. No call
  shape was added: a function that gives nothing back is called as a line of
  its own in a Process, such as  report(total) . A function with a result may
  also be called that way; the result is dropped.
- Checks: a function needs a name (letters, digits and _, not a word of the
  notation, not used twice); a call must name a function of the chart and
  hand it as many values as it has givens; a function that gives nothing
  back cannot be used inside a calculation; if one End of a function gives a
  result, every End must; a given cannot be listed twice. Every check
  that applies to a chart applies inside a function. A function that is never
  called is not a problem.
- Running: one step is one shape. A shape that calls a function steps into
  the function first and is finished when the function comes back; it is counted
  once. Variables are local to each call. Recursion works. At most 200
  calls may be waiting on one another; the step limit still applies.
- A function can be run and tested on its own with givens and an expected
  result (runBoxTest).
- Copy as Mermaid still covers the main chart only.

Link format, as built
- The packed chart field (a=) begins with a flag character. '0' and '1'
  are the layout used since the start: one chart, as it is or deflated.
  '2' and '3' are the same pair for a chart that carries functions. The flag
  alone says which layout follows, so the link's v field stays 1.
- A chart without functions is packed exactly as before, character for
  character. Every existing link reads as it always did.
- Functions layout: the main chart as before, then for each function a separator,
  its name, its description and its own shapes laid out like a chart's.
- A function's name and description are kept as typed, including a name the
  checks would refuse, because a link has to hold work in progress.
- A function alone, with an empty main chart, uses the same layout. That is
  what a shared function link will be.
- Limits: 12 functions; 60 shapes in the main chart and in each function; 150
  shapes altogether; a function name of 30 characters and a description of
  120. The 4,000-character cap on a submission link is unchanged.
- An older copy of the page still open in a browser tab will call a
  link with functions damaged, since it does not know flags '2' and '3'.
- Measured submission links (assignment link, typical name):

      chart                          shapes   chart a=   SUBMIT
      Largest of three (max2 function)         8        164      479
      Factorial (recursive function)           8        161      451
      Score report (4 functions)             29        584    1,068
      12 functions, 150 shapes (limit)      150        597    1,269

  The last row is repetitive text that deflates unusually well; a real
  system of that size would be longer. The same task without functions
  (Largest of three) is 420.

The design, as discussed:

What a function is
- A function is a small chart of its own, with its own Start and
  End. A chart can hold several functions beside its main chart.
- A function has a name and a one-line description of what it is given and
  what it gives back. Both are required from the start, because they
  are what a team agrees on before splitting up work (see Sharing).

Givens and result
- The function's Start carries its givens: the names of the values handed to
  it, as in "Given a, b, c". Givens are the function's arguments.
- The function's End carries its result: one value or calculation, as in
  "Result largest".
- Exactly one result, like a function in mathematics. The result may be
  left empty for a function that only does something (such as writing
  output). Several results are not allowed; tuples or lists are the
  planned way to give back more than one value later.
- No new palette shape is needed to declare a function. "Givens" is not a
  shape of its own: it is what the function's Start says.

    Part                Says                  Python               C++
    Start of the function    Given a, b, c         def max3(a, b, c):   int max3(int a, int b, int c)
    End of the function      Result largest        return largest       return largest;
    Call (main chart)   m <- max3(x, y, z)    the same             the same

Calling a function
- A call is written where a value can go: in a Process
  (m <- max3(x, y, z)), in a Decision (max3(a, b, c) > 10) or in an
  Output. This is the one place the notation gains function-call
  syntax; calls to anything that is not a function in the chart stay refused
  as now.
- A function with no result can only be called as a step on its own, not
  inside a calculation. As built, that step is a line of its own in a
  Process; no separate call shape (the classic double-barred rectangle)
  was added. One could be added later if calls prove hard to spot.
- The number of values in a call must match the number of givens. A
  mismatch is a check, shown before running.

Variables
- Variables inside a function are local to it. The givens are the only way
  values get in and the result is the only way a value gets out. A function
  cannot see or change the variables of the chart that called it.
- This is the answer to "where do variables come from": Input and
  Process create variables in the chart they are in (as now), and a
  given creates one in its function.

Input is not an argument
- An Input asks the person at the keyboard; a given is handed over by
  the caller. The page never turns one into the other silently, because
  mixing them up (input with parameters, output with return) is a
  misunderstanding the tool should not teach.
- A function may contain an Input shape. It then asks the user itself.

"Make a function from these shapes" (conversion)
- With several shapes selected, an action turns them into a function and
  replaces them with a call. The page works out the interface and shows
  its reasoning:
    - variables the selection uses but never sets become the givens;
    - a variable it sets that is used afterwards becomes the result.
- If the selection sets two or more variables that are used afterwards,
  the action is refused and names them: there is no single result. The
  student selects less or restructures.
- If the selection contains an Input, the student chooses: keep it in
  the function (the function asks the user), or lift it out, so that the Input
  stays in the calling chart and its value is passed in as a given.
  Lifting an Input out is always the student's choice.
- The selection must have one way in and one way out, or it cannot be
  replaced by a single call. The exact rule is open.

Running
- Step goes into a function at a call and comes back at its End. While
  inside, the function's own variables are shown apart from the caller's.
- Recursion is allowed, with a limit on call depth alongside the
  existing step limit.

Tests
- A prompt can test a function directly: the test supplies the givens and
  the expected result, with nothing typed and nothing written. This is
  in addition to the existing input/output tests on the main chart.

Where functions live
- One chart per tab above the canvas: the main chart and each function.
  Functions are not drawn nested inside the main chart.

Links
- The packed chart needs a new format version that holds a list of
  charts (main chart plus functions, each function with its name, description,
  givens and result) where version 1 holds exactly one. Version 1 links
  keep working.
- The 4,000-character cap on a submission link stays. The 60-shape
  limit applies to each chart, with 150 for the whole link (as built).

Sharing functions (later, after functions themselves)
- The aim is for students to share functions through Canvas and build
  larger systems together. Because a function takes only its givens and
  gives back only its result, it can be moved from one student's chart
  to another's without breaking anything.
- "Share this function" makes a link holding just that function; "Add a function from
  a link" copies it into the chart as a new tab. It is a copy, not a
  live connection.
- A link with one function and a link with a whole system use the same
  format (the list of charts above), so sharing needs no second format.
- To be decided when it is built: a function that calls other functions must
  carry them along; two functions with the same name need a rule (rename on
  import, or ask); a large system will be several links, not one; a
  submission should show which functions were imported and which the
  student built, under the seal; a shared function link carries no name by
  default, since Canvas already shows who posted it.

Decided
- Inputs are never turned into arguments automatically.
- Givens on the function's Start, result on its End; no "givens" shape.
- Variables in a function are local.
- Exactly one result, or none. Tuples or lists later for more.
- Every function has a name and a description.
- The new link format holds a list of charts.

Open
- The exact rule for which selections can be made into a function.
- The notation for the givens and the result (the wording "Given" and
  "Result", and whether the result may be a calculation or only a
  variable).


BUILD ORDER
-----------
  1. Notation parser and runner, with tests, no interface.
  2. Chart packing and unpacking; measure link lengths on sample charts.
  3. Editor: palette, drag, wire, edit text, delete, undo.
  4. Live checks, Step / Run, variables and output panels.
  5. Test cases, built-in prompt bank.
  6. Submit link, seal, saved work, instructor view.
  7. Authoring panel for assignment links.
  8. Copy as Mermaid.

All eight steps are built. Demo playback was added afterwards.


RESOLVED QUESTIONS
------------------
- mod and div on negative numbers follow the Python rule (see THE
  NOTATION).
- An assignment link can hide the Decision shape (see PROMPTS). There is
  no cap on node count beyond the general 60-node limit.
- Built-in practice prompts are seeded (see PROMPTS).
- Link-length cap: the page will not make a submission link longer than
  4,000 characters. It asks the student to shorten the text in their
  shapes instead. (The largest realistic chart measured is about 1,550.)
