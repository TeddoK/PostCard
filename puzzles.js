'use strict';

const stages = [
  {
    title: 'Lost Property',
    note: 'At the last shelter before the river, you find four locked travelling chests. Mira left a brass pass in one of them. She used to leave riddles like this for you when you stayed out too late.',
    hints: [
      'Imagine the pass is in one particular box. Read all four tags and see which claims would be true.',
      'The tin’s tag agrees with the oak’s. Those two are either both right or both wrong.',
      'If the oak tag were right, the tin and painted tags would also be right. That would make three true tags.'
    ],
    clue: 'Mira’s brass pass was in the tin box. Its inscription reads “Tap twice. Then hold.”',
    explanation: 'If the pass were in the leather or painted box, three tags would be true. If it were in the oak, none would be true. Only the tin makes exactly two true: the leather and painted tags.'
  },
  {
    title: 'The Other Side',
    note: 'Mira’s brass pass lets you take the crossing. The ferryman points to a landing on the far bank. Something taps from inside the stone.',
    hints: [
      'Look in the journal for the words engraved on the brass pass.',
      'A tap makes a short mark and a hold makes a long one. Use the controls to build the signal, then send it.',
      'Write down what comes back. A reply can be different from the signal that summoned it.'
    ],
    clue: 'Mira’s call is short, short, long. Her reply is long, short, long. She waits for you to knock before she answers, even when the machinery falls quiet.',
    explanation: 'The brass pass told you how to call. You heard a different rhythm come back, followed by Mira’s voice.'
  },
  {
    title: 'The Broken Shadow',
    note: 'Mira is behind the wall. She can see a lock shaped like a keyhole on her side. You have two fragments of the shadow on yours.',
    hints: [
      'Watch the stone behind the two shadows. Their combined shape should fill the entire pale outline, with nothing sticking out.',
      'The amber piece belongs on the left side of the key. Turn it first, then fit the blue piece around it.',
      'Both pieces turn around the middle of the frame. A red patch means two shadows are trying to occupy the same space, or one has slipped outside the outline.'
    ],
    clue: 'Together you made a key out of two incomplete shadows. Mira is waiting for you at the stone gates.',
    explanation: 'Each fragment covered a different part of the outline. When the two fitted without overlapping, Mira could open the lock from her side.'
  },
  {
    title: 'Two Ways Through',
    note: 'You meet at two stone gates. The keeper promised Mira food and shelter for a winter’s work. The winter is over, but the gates will only open for two travellers who move in step.',
    hints: [
      'A single move sends you both in the same direction. When only one person hits a wall, the other can still move.',
      'Start by taking two steps right. The wall holds Mira in place while you get around the rocks.',
      'Both exits are on the top row. Use the walls to line yourselves up beneath them before the last step up.'
    ],
    clue: 'You and Mira walked different paths to the same beat and reached the exit together.',
    explanation: 'The walls let one traveller wait while the other moved. By using those stops, you lined up with both exits on the same step.'
  },
  {
    title: 'The Last Passage',
    note: 'The keeper agrees to let you both leave on one condition. You walk ahead. Mira follows. If you turn before the two of you reach daylight, the way opens only for you.',
    hints: [
      'You can knock on each gate’s speaking tube before you decide where to go.',
      'Mira’s reply is filed in the journal. The rhythm you sent to call her was different.',
      'At the bend, two gates sound right after a knock. Listen without knocking. The gate that keeps playing is a recording.'
    ],
    clue: 'You led Mira through the dark by recognising her reply. She made it to the threshold with you.',
    explanation: 'The machinery could repeat Mira’s rhythm. Only Mira left a silence for you to speak into and answered when you called.'
  }
];

const boxes = [
  { name: 'Oak box', claim: 'The pass is in the leather case or the painted box.', wrong: 'Inside is an inventory of spare hinges. Several have been marked “emotionally unavailable”.' },
  { name: 'Leather case', claim: 'The pass is in the tin box.', wrong: 'You find a sandwich with its own inventory number. Best leave it to the proper authorities.' },
  { name: 'Tin box', claim: 'The oak box’s tag is telling the truth.' },
  { name: 'Painted box', claim: 'The pass isn’t in the oak box.', wrong: 'It contains a note that says “DO NOT OPEN AGAIN.” Fair enough.' }
];
const call = 'SSL';
const reply = 'LSL';
const directions = ['up', 'right', 'down', 'left'];
const chambers = [
  { title: 'The fork', routes: [['Frosted gate', 'SSL'], ['Iron gate', 'LSL'], ['Narrow gate', 'LLS']] },
  { title: 'The bend', routes: [['Low gate', reply], ['Blue gate', reply, true], ['Ribbed gate', 'SLL']] },
  { title: 'The threshold', routes: [['Copper gate', 'SLS'], ['Canvas gate', 'SSL'], ['Plain gate', 'LSL']] }
];

const startingRopes = [3, 0, 4, 2, 1];
const ropeSymbols = ['●', '◆', '■', '▲', '✣'];
const ropeColours = ['#e1aa68', '#83c1c3', '#e88677', '#a5afe2', '#b8c37f'];

const shadowPieces = [[1, 6, 11, 12, 17, 22], [2, 3, 8, 13, 18, 23]];
const shadowOutline = new Set(shadowPieces.flat());
const paths = ['...D.##.##..S...', 'D#.#..#.......#S'];
const exits = paths.map(path => path.indexOf('D'));

const allLanterns = (1 << 9) - 1;
const lanternMasks = Array.from({ length: 9 }, (_, index) => {
  const row = Math.floor(index / 3);
  const column = index % 3;
  return [index, row > 0 ? index - 3 : -1, row < 2 ? index + 3 : -1,
    column > 0 ? index - 1 : -1, column < 2 ? index + 1 : -1]
    .filter(cell => cell >= 0).reduce((mask, cell) => mask | (1 << cell), 0);
});
const startingLanterns = allLanterns ^ lanternMasks[0] ^ lanternMasks[4] ^ lanternMasks[7];

const ferryHints = [
  'Each rope has a symbol at both ends. Straight ropes run to matching symbols directly across from one another.',
  'Start with the ring furthest left. Find its matching symbol on the dock, then swap it into line.'
];
const lanternHints = [
  'Tapping a lit lantern can help. Think about the unlit neighbours it will change.',
  'Try the top-left lantern, then look in the middle column.'
];

function waitingToCross() {
  const { crossed, rhythm, response } = state.play;
  return !crossed && !rhythm && !response;
}
function waitingForLight() {
  const { lanternsReady, chamber, heard, threshold } = state.play;
  return !lanternsReady && !chamber && !heard.length && !threshold;
}

function freshPuzzles() {
  return {
    box: null, opened: [], boxMarks: [], crossed: false, ropes: [...startingRopes], ropeSelection: null, ropeHistory: [], ferryHints: 0, rhythm: '', response: '',
    shadows: [1, 3],
    travellersTogether: paths.map(path => path.indexOf('S')), stepHistory: [],
    lanterns: startingLanterns, lanternHistory: [], lanternHints: 0, lanternsReady: false,
    chamber: 0, heard: [], listened: false, threshold: false, ascent: 0, keeper: null, replayingAscent: false
  };
}
function control(action, value, label, extra = '') {
  return `<button type="button" data-action="${action}" data-value="${value}" ${extra}>${t(label)}</button>`;
}
function beats(pattern) {
  let delay = 0;
  return `<span class="beats">${[...pattern].map(beat => {
    const duration = beat === 'L' ? .28 : .09;
    const mark = `<span class="beat ${beat === 'S' ? 'short' : 'long'}" style="--delay:${delay.toFixed(2)}s;--duration:${duration}s">${t(beat === 'S' ? 'Short' : 'Long')}</span>`;
    delay += duration + .12;
    return mark;
  }).join(' ')}</span>`;
}
function boxPuzzle() {
  return `<div class="evidence">
    <section class="paper"><span class="kicker">${t("Mira’s postcard")}</span>
    <p>${t("“Exactly one box holds my pass. Exactly two tags tell the truth. Work out where I put it before you open anything.”")}</p></section></div>
    <p>${t("Mark the tags as you test a theory, then select the box you want to open.")}</p>
    <div class="box-grid">${boxes.map((box, i) => {
      const mark = ['Unmarked', 'True', 'False'][state.play.boxMarks[i] || 0];
      return `<section class="box-card ${state.play.box === i ? 'selected' : ''}">
      ${control('inspect', i, `<span class="box-art ${state.play.opened.includes(i) ? 'opened' : ''}" aria-hidden="true"><i></i></span>${t(box.name)}`, `aria-pressed="${state.play.box === i}"`)}
      <p class="claim-tag">${t(box.claim)}</p>
      ${control('mark-tag', i, mark, `class="mark-tag" aria-label="${t('Mark {box} claim, currently {mark}', { box: t(box.name), mark: t(mark).toLowerCase() })}" title="${t('Cycle your note: unmarked, true, false')}"`)}
      ${state.play.box === i ? `
        ${state.play.opened.includes(i) ? `<p class="box-result">${t(box.wrong)}</p>` : control('open-box', i, t('Open {box}', { box: t(box.name).toLowerCase() }), 'class="primary"')}` : ''}
    </section>`;
    }).join('')}</div>`;
}
function crossedRopes(ropes) {
  return ropes.reduce((count, rope, i) => count + ropes.slice(i + 1).filter(next => next < rope).length, 0);
}
function ferryPuzzle() {
  const { ropes, ropeSelection, ropeHistory } = state.play;
  const crossings = crossedRopes(ropes);
  return `<section class="paper"><span class="kicker">${t('The crossing')}</span>
    <p>${t('The ferry’s ropes are twisted together. Tap two rings on the boat to swap their ropes. Line up the symbols so the boat can pull away.')}</p></section>
    <div class="mooring-board">
      <div class="moor-line moor-dock" aria-hidden="true">${ropeSymbols.map((symbol, i) => `<span style="--rope:${ropeColours[i]}">${symbol}</span>`).join('')}</div>
      <div class="moor-water" aria-hidden="true">${ropes.map((rope, ring) => `<i style="--rope:${ropeColours[rope]};--dock:${10 + rope * 20}%;--ring:${10 + ring * 20}%"></i>`).join('')}</div>
      <div class="moor-line moor-boat">${ropes.map((rope, ring) => control('swap-rope', ring, ropeSymbols[rope],
        `class="rope-ring" style="--rope:${ropeColours[rope]}" aria-label="${t('Ring {position}, rope {symbol}', { position: ring + 1, symbol: ropeSymbols[rope] })}" aria-pressed="${ring === ropeSelection}"`)).join('')}</div>
    </div>
    <p class="puzzle-counter" role="status">${crossings ? t('Rope crossings: {count}', { count: crossings }) : t('The ropes are clear.')}</p>
    <div class="actions">${crossings ? '' : control('cross', '', 'Step ashore', 'class="primary"')}
      ${control('undo-rope', '', 'Undo swap', ropeHistory.length ? '' : 'disabled')}</div>`;
}
function signalPuzzle() {
  if (waitingToCross()) return ferryPuzzle();
  const { rhythm, response } = state.play;
  return `<section class="paper"><span class="kicker">${t("The landing")}</span><p>${t("Knock on the stone using the signal engraved on Mira’s pass. The wood on this side will carry it to her.")}</p></section>
    <div class="signal-board"><span class="diaphragm" aria-hidden="true"></span><p>${t("Your signal")}</p>${rhythm ? beats(rhythm) : `<p class="muted">${t("No knocks yet.")}</p>`}
      <div class="actions">
        ${control('beat', 'S', 'Tap · short', rhythm.length >= 3 ? 'disabled' : '')}
        ${control('beat', 'L', 'Hold · long', rhythm.length >= 3 ? 'disabled' : '')}
        ${control('clear-beats', '', 'Clear')}
        ${control('send', '', 'Send signal', 'class="primary"')}
      </div>
    </div>
    ${response ? `<section class="paper"><h2>${t("From the other side")}</h2>${beats(response)}
      <p>${t("“You came. I thought you might.” Mira pauses. “I’ll wait for you to knock before I answer. The walls remember voices here. Sometimes they give them back.”")}</p>
      ${control('hear-reply', '', 'Hear reply again')}
      ${control('finish-signal', '', 'Keep the line open', 'class="primary"')}</section>` : ''}`;
}
function turnShadow(cell, turns) {
  for (let i = 0; i < turns; i++) cell = (cell % 5) * 5 + 4 - Math.floor(cell / 5);
  return cell;
}
function shadowState() {
  const [amber, blue] = shadowPieces.map((piece, i) => new Set(piece.map(cell => turnShadow(cell, state.play.shadows[i]))));
  const overlap = [...amber].some(cell => blue.has(cell));
  const covered = [...shadowOutline].filter(cell => amber.has(cell) || blue.has(cell)).length;
  return { amber, blue, covered, matches: !overlap && covered === shadowOutline.size };
}
function shadowPuzzle() {
  const { amber, blue, covered, matches } = shadowState();
  return `<section class="paper"><p>${t('Turn the two fragments until their shadows fill the key on the stone. A red patch marks an overlap or a shadow outside the outline.')}</p></section>
    <div class="shadow-frame" aria-hidden="true">${Array.from({ length: 25 }, (_, cell) => {
      const a = amber.has(cell);
      const b = blue.has(cell);
      const outline = shadowOutline.has(cell);
      return `<span class="${outline ? 'socket' : ''} ${a ? 'amber' : ''} ${b ? 'blue' : ''} ${a && b || (a || b) && !outline ? 'misfit' : ''}"></span>`;
    }).join('')}</div>
    <div class="shadow-actions">
      ${control('turn-shadow', 0, 'Turn amber fragment')}
      ${control('turn-shadow', 1, 'Turn blue fragment')}
    </div>
    <p role="status" class="puzzle-counter">${matches ? t('The key is whole.') : t('Outline covered: {count} of {total}', { count: covered, total: shadowOutline.size })}</p>
    <div class="actions">${matches ? control('lift-shadow-lock', '', 'Open the shadow lock', 'class="primary"') : ''}</div>`;
}
function sharedStep(place, path, direction) {
  const row = Math.floor(place / 4);
  const column = place % 4;
  const nextRow = row + [-1, 0, 1, 0][direction];
  const nextColumn = column + [0, 1, 0, -1][direction];
  const destination = nextRow * 4 + nextColumn;
  if (nextRow < 0 || nextRow > 3 || nextColumn < 0 || nextColumn > 3 || path[destination] === '#') return place;
  return destination;
}
function atBothExits() {
  return state.play.travellersTogether.every((place, i) => place === exits[i]);
}
function stairPuzzle() {
  const { travellersTogether, stepHistory } = state.play;
  const names = ['You', 'Mira'];
  return `<section class="paper"><p>${t('Choose a direction to move both travellers. If one meets a wall, only the other moves. Get both to the golden exits at the same time.')}</p></section>
    <div class="paired-paths">${paths.map((path, i) => `<section class="path-panel">
      <h2>${t(names[i])}</h2>
      <div class="path-grid" aria-hidden="true">${[...path].map((cell, j) => `<span class="${cell === '#' ? 'wall' : ''} ${cell === 'D' ? 'door-mark' : ''} ${j === travellersTogether[i] ? 'walker' : ''}">${j === travellersTogether[i] ? '●' : cell === 'D' ? '◈' : ''}</span>`).join('')}</div>
      <p class="path-location">${t('Row {row}, column {column}', { row: Math.floor(travellersTogether[i] / 4) + 1, column: travellersTogether[i] % 4 + 1 })}</p></section>`).join('')}</div>
    <div class="step-pad" aria-label="${t('Move together')}">${['↑', '→', '↓', '←'].map((symbol, i) => {
      const next = travellersTogether.map((place, traveller) => sharedStep(place, paths[traveller], i));
      const moving = next.map((place, traveller) => place !== travellersTogether[traveller]);
      const label = moving[0] && moving[1] ? 'Move {direction}: both travellers'
        : moving[0] ? 'Move {direction}: only you' : moving[1] ? 'Move {direction}: only Mira' : 'Move {direction}: blocked';
      return control('step-together', i, symbol, `aria-label="${t(label, { direction: t(directions[i]) })}" ${!moving.some(Boolean) ? 'disabled' : ''}`);
    }).join('')}</div>
    <div class="actions">${atBothExits() ? control('leave-gates', '', 'Pass through together', 'class="primary"') : ''}
      ${control('undo-step', '', 'Undo move', stepHistory.length ? '' : 'disabled')}</div>`;
}
function lanternPuzzle() {
  const { lanterns, lanternHistory } = state.play;
  const litCount = lanternMasks.reduce((count, _, i) => count + Number(Boolean(lanterns & (1 << i))), 0);
  return `<section class="paper"><span class="kicker">${t('The lantern chamber')}</span>
    <p>${t('Light all nine lanterns to mark the way. Each tap changes that lantern and the ones directly above, below, left and right.')}</p></section>
    <div class="lantern-board" aria-label="${t('Lantern chamber puzzle')}">${lanternMasks.map((_, i) => {
      const lit = Boolean(lanterns & (1 << i));
      const label = t('Lantern {number}: {state}', { number: i + 1, state: t(lit ? 'Lit' : 'Unlit') });
      return control('lamp', i, '<span class="lantern-flame" aria-hidden="true"></span>',
        `class="lantern-cell ${lit ? 'is-lit' : ''}" aria-label="${label}" aria-pressed="${lit}"`);
    }).join('')}</div>
    <p class="lantern-count" role="status">${t('{count} of 9 lanterns lit', { count: litCount })}</p>
    <div class="actions">${lanterns === allLanterns ? control('enter-passage', '', 'Enter the passage', 'class="primary"') : ''}
      ${control('undo-lamp', '', 'Undo move', lanternHistory.length ? '' : 'disabled')}</div>`;
}

function passagePuzzle() {
  if (waitingForLight()) return lanternPuzzle();
  const { chamber, heard, threshold, ascent, keeper } = state.play;
  if (keeper === 'challenge') {
    return `<section class="threshold ascent-1"><h2>${t('Behind you')}</h2>
      <p>${t('You turn. Mira stands a step below you. Behind her, the Keeper lays his bronze oar across the stair.')}</p>
      <div class="actions">${control('keeper', '', 'Face the Bronze Keeper', 'class="primary"')}
        ${control('retreat', '', 'Return to the last gate')}</div></section>`;
  }
  if (threshold) {
    const steps = [
      'Mira gives the reply one more time. You hear her take the first step behind you.',
      'Loose stone falls into the dark. You stop and wait. Nothing calls your name.',
      'Daylight reaches your hands. Mira is still on the last stair. One more step will give her room to come through.'
    ];
    return `<section class="threshold ascent ascent-${ascent}">
      <h2>${t(['The first step', 'The silence', 'Daylight'][ascent])}</h2>
      <p role="status">${t(keeper === 'won' ? 'The bronze oar hits the stone. Mira catches your hand and pulls you toward the light.' : steps[ascent])}</p>
      ${ascent === 0 ? beats(reply) : ''}
      <div class="actions">
        ${control('forward', '', ascent === 2 ? 'Step into daylight' : 'Take another step', 'class="primary"')}
        ${keeper === 'won' ? '' : control('look', '', 'Look back')}
      </div></section>`;
  }
  const scene = chambers[chamber];
  const atBend = chamber === 1;
  const status = state.play.listened ? `<p class="listening-result">${t("Only the blue tube plays while you stand in silence.")}</p>` : '';
  const trail = `<ol class="lantern-trail" aria-label="${t('Progress through the passage')}">${chambers.map((item, i) => `<li class="${i <= chamber ? 'lit' : ''}" ${i === chamber ? 'aria-current="step"' : ''}>${t(item.title)}</li>`).join('')}</ol>`;
  return `<section class="threshold">${trail}<h2>${t(scene.title)}</h2>
    <p>${t(atBend ? 'Two tubes carry the same rhythm. One plays even if nobody calls. Put your ear to the tubes and wait.' : 'Knock on the speaking tubes. Follow the gate that carries Mira’s reply.')}</p>
    ${atBend ? control('listen', '', state.play.listened ? 'Listen in silence again' : 'Listen in silence') + status : ''}
    <div class="gates">${scene.routes.map(([name, rhythm, recording], i) => `<section class="gate ${heard.includes(i) ? 'heard' : ''}">
      <h3>${t(name)}</h3>
      ${heard.includes(i) || (recording && state.play.listened) ? beats(rhythm) : `<p class="muted">${t("Awaiting a knock.")}</p>`}
      ${state.play.listened ? `<p class="quiet-status">${t(recording ? 'Plays by itself' : 'Silent until you knock')}</p>` : ''}
      <div class="actions">${control('knock', i, t(heard.includes(i) ? 'Knock again at {gate}' : 'Knock at {gate}', { gate: t(name) }))}
      ${heard.includes(i) ? control('gate', i, t('Take {gate}', { gate: t(name) }), 'class="primary"') : ''}</div></section>`).join('')}</div></section>`;
}
function returnToLastGate(play) {
  Object.assign(play, { threshold: false, ascent: 0, keeper: null });
}
const puzzleScreens = [boxPuzzle, signalPuzzle, shadowPuzzle, stairPuzzle, passagePuzzle];

function playRhythm(pattern) {
  if (!state.sound) return;
  let delay = 0;
  const notes = [...pattern].map(beat => {
    const duration = beat === 'L' ? .28 : .09;
    const note = { frequency: 175, delay, duration };
    delay += duration + .12;
    return note;
  });
  chime(notes);
}
function puzzleAction(action, value) {
  const p = state.play;
  const index = Number(value);
  switch (action) {
    case 'inspect':
      p.box = index;
      return 'render';
    case 'mark-tag':
      p.boxMarks[index] = ((p.boxMarks[index] || 0) + 1) % 3;
      return 'render';
    case 'open-box':
      if (p.box !== index) return;
      if (index === 2) return 'complete';
      p.opened.push(index);
      return 'render';
    case 'swap-rope':
      if (p.ropeSelection === null) {
        p.ropeSelection = index;
      } else {
        if (p.ropeSelection !== index) {
          p.ropeHistory.push([...p.ropes]);
          [p.ropes[p.ropeSelection], p.ropes[index]] = [p.ropes[index], p.ropes[p.ropeSelection]];
          if (!crossedRopes(p.ropes)) chime([330, 440, 550]);
        }
        p.ropeSelection = null;
      }
      return 'render';
    case 'undo-rope':
      if (p.ropeHistory.length) p.ropes = p.ropeHistory.pop();
      p.ropeSelection = null;
      return 'render';
    case 'cross':
      if (crossedRopes(p.ropes)) return;
      p.crossed = true;
      return 'render';
    case 'beat':
      if (p.rhythm.length < 3) p.rhythm += value;
      playRhythm(value);
      return 'render';
    case 'clear-beats':
      p.rhythm = '';
      return 'render';
    case 'send':
      if (p.rhythm !== call) return 'The hatch clicks against the stone and stays shut. Check the instruction on the pass.';
      p.response = reply;
      playRhythm(reply);
      return 'render';
    case 'hear-reply':
      playRhythm(reply);
      return;
    case 'finish-signal':
      if (p.response === reply) return 'complete';
      return;
    case 'turn-shadow':
      p.shadows[index] = (p.shadows[index] + 1) % 4;
      if (shadowState().matches) chime([294, 392, 587]);
      return 'render';
    case 'lift-shadow-lock':
      if (shadowState().matches) return 'complete';
      return;
    case 'step-together': {
      const next = p.travellersTogether.map((place, traveller) => sharedStep(place, paths[traveller], index));
      if (next.every((place, i) => place === p.travellersTogether[i])) return;
      p.stepHistory.push([...p.travellersTogether]);
      p.travellersTogether = next;
      if (atBothExits()) chime([330, 440, 550]);
      return 'render';
    }
    case 'undo-step':
      if (p.stepHistory.length) p.travellersTogether = p.stepHistory.pop();
      return 'render';
    case 'leave-gates':
      if (atBothExits()) return 'complete';
      return;
    case 'lamp':
      p.lanternHistory.push(p.lanterns);
      p.lanterns ^= lanternMasks[index];
      if (p.lanterns === allLanterns) chime([294, 392, 587]);
      return 'render';
    case 'undo-lamp':
      if (p.lanternHistory.length) p.lanterns = p.lanternHistory.pop();
      return 'render';
    case 'enter-passage':
      if (p.lanterns !== allLanterns) return;
      p.lanternsReady = true;
      return 'render';
    case 'listen':
      p.listened = true;
      playRhythm(reply);
      return 'render';
    case 'knock': {
      const rhythm = chambers[p.chamber].routes[index][1];
      if (!p.heard.includes(index)) p.heard.push(index);
      playRhythm(rhythm);
      return 'render';
    }
    case 'gate':
      if (!p.heard.includes(index)) return;
      if (chambers[p.chamber].routes[index][2]) return 'The tube carries on after you stop. It was a recording. You step back.';
      if (chambers[p.chamber].routes[index][1] !== reply) return 'You start towards the gate. The reply is wrong, and nobody follows. You step back.';
      if (p.chamber === 1 && !p.listened) return 'The other tube might be repeating the same rhythm. Listen in silence to find out which one answers you.';
      if (p.chamber === chambers.length - 1) {
        p.threshold = true;
        playRhythm(reply);
      } else {
        p.chamber++;
        p.heard = [];
        p.listened = false;
      }
      return 'render';
    case 'look':
      if (p.threshold && p.ascent === 2 && p.keeper === null) {
        p.keeper = 'challenge';
        return 'render';
      }
      returnToLastGate(p);
      return 'You turn. Mira’s step goes quiet, and the passage returns you to the last gate. This time you already know the way.';
    case 'retreat':
      if (p.keeper !== 'challenge') return;
      returnToLastGate(p);
      return 'render';
    case 'forward':
      if (!p.threshold || p.keeper === 'challenge') return;
      if (p.ascent === 2) return 'complete';
      p.ascent++;
      return 'render';
  }
}
