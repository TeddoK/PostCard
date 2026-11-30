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
    title: 'A Line Through the Wall',
    note: 'Mira is behind the wall. She can reach the stairs if you guide her, but further down she won’t be able to hear you. The stone channels used to carry voices from bank to bank.',
    hints: [
      'Start at the brass inlet at the upper left. Rotate its elbow until it points left and down.',
      'A lit tile gets air from the inlet. At the last lit tile, check that its exit lines up with the opening of the next tile.',
      'Follow the outer wall down, over once, up through the centre, then around the upper right corner and down to the outlet.'
    ],
    clue: 'The speaking line is connected. Mira can hear you all the way to the last gate.',
    explanation: 'A continuous line carries the signal from the brass inlet to the far gate. You can hear the reply in every section of the passage.'
  },
  {
    title: 'Two Ways Through',
    note: 'You meet at two stone gates. The keeper here finally tells you what Mira was promised: work for a winter, food and shelter in return. The season is over. The doors have stayed shut.',
    hints: [
      'Leave one person on the bell plate while the other crosses the shutter.',
      'Once someone reaches the gallery, send them to the lamp plate. Keep the person on the bell plate where they are.',
      'The lamp plate opens a direct way from the bell plate to the gallery. Switch travellers, take the shortcut, then walk both out.'
    ],
    clue: 'You and Mira got through the shutters by taking turns holding the way open. The line beyond the stairs still carries her reply.',
    explanation: 'The bell plate opened the shutter for one traveller. The lamp plate opened a different way for the other. Both of you reached the tunnel.'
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
const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
const pipeShapes = [[0, 1], [0, 1], [0, 1], [0, 2], [0, 2], [0, 2], [0, 1], [0, 1], [0, 1]];
const places = ['Landing', 'Bell plate', 'Shutter', 'Gallery', 'Lamp plate', 'Tunnel'];
const corridors = [[0, 1], [0, 2], [2, 3], [3, 4], [1, 3], [3, 5]];
const chambers = [
  { title: 'The fork', routes: [['Frosted gate', 'SSL'], ['Iron gate', 'LSL'], ['Narrow gate', 'LLS']] },
  { title: 'The bend', routes: [['Low gate', reply], ['Blue gate', reply, true], ['Ribbed gate', 'SLL']] },
  { title: 'The threshold', routes: [['Copper gate', 'SLS'], ['Canvas gate', 'SSL'], ['Plain gate', 'LSL']] }
];

const river = [
  '###D#',
  '#.>>#',
  '.#.#.',
  '.<#.#',
  '##S##'
].join('');
const ferryStart = river.indexOf('S');
const ferryLanding = river.indexOf('D');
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
  'The current moves you after you pick a tile. Check where it leaves you for the following row.',
  'Head right from the starting dock, then come back towards the middle. The last current can put you in line with the landing.'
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
    box: null, opened: [], boxMarks: [], crossed: false, ferryPath: [ferryStart], ferryHints: 0, rhythm: '', response: '',
    pipes: [1, 0, 3, 1, 1, 1, 0, 3, 0],
    travellers: [0, 0], active: 0, moves: [],
    lanterns: startingLanterns, lanternHistory: [], lanternHints: 0, lanternsReady: false,
    chamber: 0, heard: [], listened: false, threshold: false, ascent: 0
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
function nextStroke(from, to) {
  return Math.floor(to / 5) === Math.floor(from / 5) - 1 && Math.abs(from % 5 - to % 5) <= 1;
}
function riverDestination(cell) {
  const tile = river[cell];
  if (!tile || tile === '#') return null;
  const current = tile === '<' ? -1 : tile === '>' ? 1 : 0;
  const destination = cell + current;
  return Math.floor(destination / 5) === Math.floor(cell / 5) && river[destination] !== '#' ? destination : null;
}
function ferryPuzzle() {
  const path = state.play.ferryPath;
  const boat = path.at(-1);
  const atLanding = boat === ferryLanding;
  const glyphs = { '#': '◆', '.': '·', '<': '‹', '>': '›', D: '◈', S: '○' };
  const tiles = { '#': 'Rock', '.': 'Still water', '<': 'Current left', '>': 'Current right', D: 'Landing', S: 'Departure dock' };
  return `<section class="paper"><span class="kicker">${t('The crossing')}</span>
    <p>${t('Guide the ferry from the bottom dock to the landing at the top. Each stroke moves one row up, straight or diagonally. A current slides you one space in its direction. Watch for rocks.')}</p></section>
    <div class="river-grid" aria-label="${t('River crossing map')}">${[...river].map((tile, i) => {
      const label = t('Row {row}, column {column}: {tile}', { row: Math.floor(i / 5) + 1, column: i % 5 + 1,
        tile: t(i === boat ? 'Your ferry' : tiles[tile]) });
      const classes = `river-tile ${tile === '#' ? 'reef' : ''} ${path.includes(i) ? 'visited' : ''} ${i === boat ? 'boat' : ''} ${tile === 'D' ? 'landing' : ''}`;
      const content = `<span aria-hidden="true">${i === boat ? '<span class="boat-symbol"></span>' : glyphs[tile]}</span>`;
      return nextStroke(boat, i)
        ? control('row-ferry', i, content, `class="${classes} reachable" aria-label="${label}"`)
        : `<span class="${classes}" role="img" aria-label="${label}">${content}</span>`;
    }).join('')}</div>
    <div class="river-legend" aria-hidden="true"><span>◆ ${t('Rock')}</span><span>‹ › ${t('Current')}</span><span>◈ ${t('Landing')}</span></div>
    <div class="actions">${atLanding ? control('cross', '', 'Step ashore', 'class="primary"')
      : control('undo-ferry', '', 'Undo stroke', path.length > 1 ? '' : 'disabled')}</div>`;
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
function openings(i) {
  return pipeShapes[i].map(side => (side + state.play.pipes[i]) % 4);
}
function pipeFlow() {
  const reached = new Set();
  if (!openings(0).includes(3)) return reached;
  const pending = [0];
  while (pending.length) {
    const index = pending.pop();
    if (reached.has(index)) continue;
    reached.add(index);
    for (const side of openings(index)) {
      if ((side === 1 && index % 3 === 2) || (side === 3 && index % 3 === 0)) continue;
      const next = index + [-3, 1, 3, -1][side];
      if (pipeShapes[next] && openings(next).includes((side + 2) % 4)) pending.push(next);
    }
  }
  return reached;
}
function pipePuzzle() {
  return `<section class="paper"><p>${t("Turn the stone channels to carry the signal from the inlet at <strong>A’s left edge</strong> to the outlet at <strong>I’s right edge</strong>. Connected tubes light up. Press the test button to send a knock.")}</p></section>
    ${pipeBoard()}
    <div class="actions">${control('test-line', '', 'Send a knock through', 'class="primary"')}</div>`;
}
function pipeBoard(solved = false) {
  const flow = [...pipeFlow()];
  return `<div class="pipe-grid ${solved ? 'signal-sent' : ''}" aria-label="${t('Speaking pipes')}">${pipeShapes.map((_, i) => {
    const sides = openings(i);
    const position = flow.indexOf(i);
    const label = t('Tube {letter}, open {directions}{connected}', {
      letter: letters[i],
      directions: t('{first} and {second}', { first: t(directions[sides[0]]), second: t(directions[sides[1]]) }),
      connected: position >= 0 ? t(', connected') : ''
    });
    return control('rotate', i,
      `<span class="tube-id">${letters[i]}</span><span class="pipe-icon" aria-hidden="true">${sides.map(side => `<i class="${directions[side]}"></i>`).join('')}</span>`,
      `aria-label="${label}" class="pipe-tile ${position >= 0 ? 'flow' : ''}" style="--travel:${position * 95}ms" ${solved ? 'disabled' : ''}`);
  }).join('')}</div>`;
}
function canCross(from, to, other) {
  if (!corridors.some(edge => edge.includes(from) && edge.includes(to)) || from === to) return false;
  if ([from, to].includes(2) && [from, to].includes(3)) return other === 1;
  if ([from, to].includes(1) && [from, to].includes(3)) return other === 4;
  return true;
}
function stairPuzzle() {
  const { travellers, active, moves } = state.play;
  const names = ['You', 'Mira'];
  const targets = places.map((_, i) => i).filter(i => canCross(travellers[active], i, travellers[1 - active]));
  const bellHeld = travellers.includes(1);
  const lampHeld = travellers.includes(4);
  return `<section class="paper"><p>${t("Choose a traveller, then tap a highlighted room to move them. The <strong>bell plate</strong> holds the shutter open. The <strong>lamp plate</strong> lights a shortcut. Step off a plate and it releases.")}</p>
      <details><summary>${t("Read the stair plan")}</summary><p>${t("Landing connects to Bell plate and Shutter. Shutter connects to Gallery while Bell plate is held. Gallery connects to Lamp plate and Tunnel. Bell plate connects directly to Gallery while Lamp plate is held.")}</p></details></section>
    <div class="travellers" aria-label="${t('Choose who to move')}">${names.map((name, i) => control('traveller', i, `<strong>${t(name)}</strong><br>${t(places[travellers[i]])}`, `aria-pressed="${i === active}"`)).join('')}</div>
    <div class="mechanisms" aria-live="polite"><span class="${bellHeld ? 'engaged' : ''}">${t(bellHeld ? 'Shutter open' : 'Shutter closed')}</span><span class="${lampHeld ? 'engaged' : ''}">${t(lampHeld ? 'Shortcut lit' : 'Shortcut dark')}</span></div>
    <div class="stairs-map" aria-label="${t('Stair plan')}">
      ${places.map((place, index) => {
        const content = `<strong>${t(place)}</strong>${travellers.map((position, i) => position === index ? `<span class="traveller-marker ${i === active ? 'active' : ''}">${t(names[i])}</span>` : '').join('')}`;
        const card = `stair-place ${travellers.includes(index) ? 'occupied' : ''}`;
        return targets.includes(index)
          ? control('walk', index, content, `class="${card} reachable" aria-label="${t(place)}"`)
          : `<div class="${card}">${content}</div>`;
      }).join('')}
    </div>
    <div class="actions">${control('undo', '', 'Undo move', moves.length ? '' : 'disabled')}</div>`;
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
  const { chamber, heard, threshold } = state.play;
  if (threshold) {
    const ascent = state.play.ascent;
    const steps = [
      'Mira gives the reply one more time. You hear her take the first step behind you.',
      'Loose stone falls into the dark. You stop and wait. Nothing calls your name.',
      'Daylight reaches your hands. Mira is still on the last stair. One more step will give her room to come through.'
    ];
    return `<section class="threshold ascent ascent-${ascent}">
      <h2>${t(['The first step', 'The silence', 'Daylight'][ascent])}</h2>
      <p role="status">${t(steps[ascent])}</p>
      ${ascent === 0 ? beats(reply) : ''}
      <div class="actions">
        ${control('forward', '', ascent === 2 ? 'Step into daylight' : 'Take another step', 'class="primary"')}
        ${control('look', '', 'Look back')}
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
const puzzleScreens = [boxPuzzle, signalPuzzle, pipePuzzle, stairPuzzle, passagePuzzle];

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
    case 'row-ferry': {
      const boat = p.ferryPath.at(-1);
      if (!nextStroke(boat, index)) return;
      const destination = riverDestination(index);
      if (destination === null) return 'Rocks block the ferry here. Choose a different stroke.';
      p.ferryPath.push(destination);
      if (destination === ferryLanding) {
        chime([330, 440, 550]);
        return 'render';
      }
      if (![...river].some((_, cell) => nextStroke(destination, cell) && riverDestination(cell) !== null)) {
        return 'There’s no way forward from here. Undo the last stroke and try another route.';
      }
      return 'render';
    }
    case 'undo-ferry':
      if (p.ferryPath.length > 1) p.ferryPath.pop();
      return 'render';
    case 'cross':
      if (p.ferryPath.at(-1) !== ferryLanding) return;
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
    case 'rotate':
      p.pipes[index] = (p.pipes[index] + 1) % 4;
      return 'render';
    case 'test-line': {
      const flow = pipeFlow();
      if (flow.size === 9 && openings(8).includes(1)) {
        playRhythm(reply);
        return 'complete';
      }
      return flow.size ? 'The knock gets partway and stops. Follow the lit tubes to the break.' : 'No air enters the first tube. It needs an opening facing left.';
    }
    case 'traveller':
      p.active = index;
      return 'render';
    case 'walk':
      if (!canCross(p.travellers[p.active], index, p.travellers[1 - p.active])) return;
      p.moves.push({ travellers: [...p.travellers], active: p.active });
      p.travellers[p.active] = index;
      return p.travellers.every(position => position === 5) ? 'complete' : 'render';
    case 'undo': {
      const previous = p.moves.pop();
      if (previous) {
        p.travellers = previous.travellers;
        p.active = previous.active;
      }
      return 'render';
    }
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
      p.threshold = false;
      p.ascent = 0;
      return 'You turn. Mira’s step goes quiet, and the passage returns you to the last gate. This time you already know the way.';
    case 'forward':
      if (!p.threshold) return;
      if (p.ascent === 2) return 'complete';
      p.ascent++;
      return 'render';
  }
}
