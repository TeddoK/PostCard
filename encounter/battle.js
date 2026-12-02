'use strict';

const params = new URLSearchParams(location.search);
const storyRoute = params.get('story');
const fromStory = storyRoute === '1' || storyRoute === 'experiment';
const locale = document.querySelector('#locale');
const soundButton = document.querySelector('#sound');
const assist = document.querySelector('#assist');
const pauseButton = document.querySelector('#pause');
const arena = document.querySelector('#arena');
const turn = document.querySelector('#turn');
const status = document.querySelector('#status');
const controls = document.querySelector('#controls');
const focus = document.querySelector('#focus');
const cue = arena.querySelector('.cue');
const track = document.querySelector('#beat-track');
const impact = document.querySelector('#impact');
const health = {
  keeper: document.querySelector('#keeper-health'),
  traveller: document.querySelector('#traveller-health')
};
const outputs = {
  keeper: document.querySelector('#keeper-hp'),
  traveller: document.querySelector('#traveller-hp')
};
const back = document.querySelector('#back');

const moves = {
  pluck: { cost: 0, damage: 18, bonus: 12, duration: 1020 },
  chord: { cost: 2, damage: 36, bonus: 18, duration: 1340 },
  reprise: { cost: 1, healing: 32 }
};
const patterns = [
  [{ name: 'oar', duration: 1250, damage: 18 }, { name: 'oar', duration: 950, damage: 18 }],
  [{ name: 'feint', duration: 1570, damage: 24 }, { name: 'oar', duration: 790, damage: 16 }],
  [{ name: 'oar', duration: 960, damage: 20 }, { name: 'sweep', duration: 1410, damage: 27 }, { name: 'feint', duration: 1180, damage: 22 }],
  [{ name: 'feint', duration: 1370, damage: 22 }, { name: 'oar', duration: 800, damage: 19 }, { name: 'oar', duration: 760, damage: 19 }]
];
let battle;
let phase;
let text;
let timer;
let beat;
let frameId;
let pausedAt;
let focusControls = false;
let audio;
let soundOn = params.get('sound') === '1';

locale.value = Array.from(locale.options).some(option => option.value === params.get('lang')) ? params.get('lang') : 'en';
soundButton.setAttribute('aria-pressed', String(soundOn));

function say(key, values = {}) {
  const index = locale.selectedIndex;
  return (battleCopy[key][index] || battleCopy[key][0]).replace(/\{(\w+)\}/g, (_, name) => values[name]);
}
function renderCopy() {
  document.documentElement.lang = locale.value;
  document.title = say('keeper') + ' · ' + say('story');
  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = say(node.dataset.copy); });
  document.querySelectorAll('[data-label]').forEach(node => node.setAttribute('aria-label', say(node.dataset.label)));
  if (fromStory) {
    back.textContent = say('backToStair');
    document.querySelector('.eyebrow').textContent = say('ascent');
  }
  back.href = storyURL();
}
function storyURL(outcome = 'back') {
  if (!fromStory) return '../';
  const query = new URLSearchParams({ keeper: outcome, lang: locale.value, sound: soundOn ? '1' : '0' });
  if (storyRoute === 'experiment') query.set('combat', '1');
  return '../?' + query;
}

function playSound(notes) {
  if (!soundOn) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ||= new Audio();
    audio.resume().catch(() => {});
    notes.forEach((frequency, i) => {
      const at = audio.currentTime + i * .055;
      const voice = audio.createOscillator();
      const envelope = audio.createGain();
      voice.type = frequency < 160 ? 'triangle' : 'sine';
      voice.frequency.value = frequency;
      envelope.gain.setValueAtTime(.001, at);
      envelope.gain.linearRampToValueAtTime(.14, at + .014);
      envelope.gain.exponentialRampToValueAtTime(.001, at + .3);
      voice.connect(envelope).connect(audio.destination);
      voice.start(at);
      voice.stop(at + .31);
    });
  } catch {
    // The visual timing cue remains available when playback is restricted.
  }
}

function freshBattle() {
  return { traveller: health.traveller.max, keeper: health.keeper.max, focus: 1, round: 0,
    enraged: false, combo: [], beatIndex: 0, parries: 0 };
}
function button(key, action = key, { primary = false, disabled = false, hint = '', shortcut = '' } = {}) {
  return `<button type="button" data-battle="${action}" ${primary ? 'class="primary"' : ''} ${disabled ? 'disabled' : ''}
    ${shortcut ? `aria-keyshortcuts="${shortcut}"` : ''}><span>${say(key)}</span>${hint ? `<small>${hint}</small>` : ''}</button>`;
}
function battleButtons() {
  switch (phase) {
    case 'intro': return button('begin', 'begin', { primary: true });
    case 'choice':
      return ['pluck', 'chord', 'reprise'].map(move => {
        const cost = moves[move].cost;
        const fullHealth = move === 'reprise' && battle.traveller === health.traveller.max;
        return button(move, move, { primary: !cost, disabled: cost > battle.focus || fullHealth,
          hint: cost ? say('spend', { count: cost }) : say('gain') });
      }).join('');
    case 'strike':
      return button('release', 'release', { primary: true, shortcut: 'Space' });
    case 'windup':
      return button('dodge', 'dodge', { shortcut: 'Q' }) + button('parry', 'parry', { primary: true, shortcut: 'E' });
    case 'victory':
      return fromStory ? button('continue', 'continue', { primary: true }) : button('replay', 'retry', { primary: true });
    case 'defeat': return button('retry', 'retry', { primary: true }) + (fromStory ? button('retreat') : '');
    default: return '';
  }
}
function windowFor(action) {
  if (assist.checked) return action === 'parry' ? [230, 225] : [305, 330];
  return action === 'parry' ? [95, 110] : action === 'release' ? [150, 180] : [175, 205];
}
function renderHUD() {
  for (const combatant of Object.keys(health)) {
    health[combatant].value = battle[combatant];
    outputs[combatant].value = battle[combatant] + ' / ' + health[combatant].max;
  }
  focus.hidden = phase === 'intro';
  focus.setAttribute('aria-label', say('focusCount', { count: battle.focus }));
  focus.querySelectorAll('i').forEach((pip, i) => { pip.classList.toggle('filled', i < battle.focus); });
}

function render() {
  renderHUD();
  turn.textContent = say(text.title, text.values);
  status.textContent = [text.instruction, text.detail].filter(Boolean).map(key => say(key, text.values)).join(' ');
  arena.dataset.motion = text.motion || phase;
  arena.dataset.enraged = String(battle.enraged);
  arena.dataset.attack = beat?.name || '';
  if (text.result) impact.textContent = say(text.result, text.values);
  const automatic = Boolean(beat || timer);
  pauseButton.hidden = !automatic;
  pauseButton.textContent = say(pausedAt === undefined ? 'pause' : 'resume');
  if (pausedAt !== undefined) status.textContent = say('paused');
  const hadFocus = controls.contains(document.activeElement);
  controls.innerHTML = battleButtons();
  if (pausedAt !== undefined) controls.querySelectorAll('button').forEach(control => { control.disabled = true; });
  if (hadFocus || (focusControls && document.activeElement === document.body)) {
    controls.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
}
function display(next, title, detail, { values, motion, result, instruction } = {}) {
  phase = next;
  text = { title, detail, values, motion, result, instruction };
  beat = timer = undefined;
  cue.hidden = track.hidden = true;
  impact.hidden = !result;
  render();
}
function later(duration, action) {
  timer = { at: performance.now() + duration, action };
  pauseButton.hidden = false;
  queueFrame();
}
function focusChange(amount) {
  battle.focus = Math.min(4, Math.max(0, battle.focus + amount));
}
function playerTurn() {
  display('choice', 'player', 'choice');
}
function startBeat(next, name, duration, title, detail, options) {
  display(next, title, detail, options);
  const now = performance.now();
  beat = { name, start: now, at: now + duration, signaled: false };
  track.style.setProperty('--beat', '0');
  cue.style.setProperty('--compression', '0');
  updateTimingDisplay(now);
  arena.style.setProperty('--duration', duration + 'ms');
  cue.hidden = track.hidden = false;
  arena.dataset.signal = 'false';
  arena.dataset.attack = name;
  pauseButton.hidden = false;
  queueFrame();
}

function playMove(move) {
  const skill = moves[move];
  if (!skill || battle.focus < skill.cost) return;
  focusChange(skill.cost ? -skill.cost : 1);
  if (skill.healing) {
    const count = Math.min(skill.healing, health.traveller.max - battle.traveller);
    battle.traveller += count;
    const values = { count };
    display('player-result', 'reprise', 'healResult', { values, motion: 'heal', result: 'healResult' });
    playSound([294, 440, 588]);
    later(850, enemyTurn);
    return;
  }
  startBeat('strike', move, skill.duration, 'strike', 'strikePrompt');
  playSound([146, 220]);
}
function onBeat(action, now = performance.now()) {
  const [before, after] = windowFor(action);
  return now >= beat.at - before && now <= beat.at + after;
}
function releaseNotes(timed) {
  const skill = moves[beat.name];
  const damage = skill.damage + (timed ? skill.bonus : 0);
  battle.keeper = Math.max(0, battle.keeper - damage);
  const result = timed ? 'trueNote' : 'weakNote';
  display('player-result', timed ? 'trueNote' : 'weakNote', 'enemy',
    { values: { damage }, motion: 'player-hit', result });
  playSound(timed ? [196, 294, 392, 587] : [148, 220]);
  later(760, enemyTurn);
}

function victory() {
  display('victory', 'won', fromStory ? 'ascentVictory' : 'victory');
  playSound([220, 294, 440, 660]);
}
function enemyTurn() {
  if (!battle.keeper) return victory();
  if (!battle.enraged && battle.keeper <= health.keeper.max / 2) {
    battle.enraged = true;
    battle.round = 0;
    display('fracture', 'fracture', 'fractureNote');
    playSound([73, 98, 147]);
    later(1180, enemyTurn);
    return;
  }
  const pool = battle.enraged ? [2, 3] : [0, 1];
  battle.combo = patterns[pool[battle.round % pool.length]];
  battle.round++;
  battle.beatIndex = 0;
  battle.parries = 0;
  attack();
}
function attack() {
  const { name, duration } = battle.combo[battle.beatIndex];
  const values = { number: battle.beatIndex + 1, total: battle.combo.length };
  startBeat('windup', name, duration, name, 'volley', { values, instruction: name === 'sweep' ? 'sweepPrompt' : 'guard' });
  playSound(name === 'feint' ? [83] : name === 'sweep' ? [73, 87] : [98]);
}
function defend(action) {
  const strike = battle.combo[battle.beatIndex];
  const timed = action && onBeat(action);
  let result;
  let motion;
  if (timed && action === 'parry' && strike.name !== 'sweep') {
    battle.parries++;
    focusChange(1);
    result = 'parried';
    motion = 'parry';
    playSound([391, 586, 782]);
  } else if (timed && action === 'dodge') {
    result = 'dodged';
    motion = 'dodge';
    playSound([113, 164]);
  } else {
    result = timed ? 'blocked' : action && performance.now() < beat.at ? 'early' : 'missed';
    motion = 'enemy-hit';
    battle.traveller = Math.max(0, battle.traveller - strike.damage);
    playSound([73, 53]);
  }
  display('enemy-result', result, 'enemy', { values: { damage: strike.damage }, motion, result });
  later(560, nextStrike);
}
function nextStrike() {
  if (!battle.traveller) {
    display('defeat', 'lost', 'defeat');
    return;
  }
  if (++battle.beatIndex < battle.combo.length) {
    attack();
    return;
  }
  if (battle.parries === battle.combo.length) {
    const damage = 31;
    battle.keeper = Math.max(0, battle.keeper - damage);
    display('counter', 'counter', 'counterNote', { values: { damage }, result: 'counter' });
    playSound([146, 220, 440, 660, 784]);
    later(920, () => battle.keeper ? playerTurn() : victory());
    return;
  }
  playerTurn();
}
function updateTimingDisplay(now) {
  const action = phase === 'windup' ? (beat.name === 'sweep' ? 'dodge' : 'parry') : 'release';
  const [early, accurateLate] = windowFor(action);
  const [, late] = windowFor(phase === 'windup' ? 'dodge' : 'release');
  const progress = Math.max(0, (now - beat.start) / (beat.at - beat.start));
  const total = beat.at + late - beat.start;
  cue.style.setProperty('--compression', String(Math.min(1, progress)));
  track.style.setProperty('--beat', String(Math.max(0, (now - beat.start) / total)));
  track.style.setProperty('--mark', String((beat.at - early - beat.start) / total));
  track.style.setProperty('--mark-end', String((late - accurateLate) / total));
  if (!beat.signaled && now >= beat.at - early) {
    beat.signaled = true;
    arena.dataset.signal = 'true';
    playSound([660]);
  }
  return late;
}
function frame(now) {
  frameId = undefined;
  if (pausedAt !== undefined) return;
  if (timer && now >= timer.at) {
    const action = timer.action;
    timer = undefined;
    action();
  }
  if (beat) {
    const late = updateTimingDisplay(now);
    if (now >= beat.at + late) {
      if (phase === 'windup') defend();
      else releaseNotes(false);
    }
  }
  if (beat || timer) queueFrame();
}
function queueFrame() {
  if (frameId === undefined && pausedAt === undefined) frameId = requestAnimationFrame(frame);
}
function togglePause() {
  if (!beat && !timer) return;
  const now = performance.now();
  if (pausedAt === undefined) {
    pausedAt = now;
    if (frameId !== undefined) cancelAnimationFrame(frameId);
    frameId = undefined;
  } else {
    const elapsed = now - pausedAt;
    pausedAt = undefined;
    if (timer) timer.at += elapsed;
    if (beat) {
      beat.at += elapsed;
      beat.start += elapsed;
    }
    queueFrame();
  }
  arena.classList.toggle('paused', pausedAt !== undefined);
  render();
}
function handle(action) {
  if (pausedAt !== undefined) return;
  if (phase === 'intro' && action === 'begin') {
    playSound([147, 196, 294]);
    playerTurn();
  } else if (phase === 'choice' && moves[action]) {
    playMove(action);
  } else if (phase === 'strike' && action === 'release') {
    releaseNotes(onBeat(action));
  } else if (phase === 'windup' && (action === 'parry' || action === 'dodge')) {
    defend(action);
  } else if ((phase === 'victory' || phase === 'defeat') && action === 'retry') {
    battle = freshBattle();
    playerTurn();
  } else if (phase === 'victory' && action === 'continue' && fromStory) {
    location.replace(storyURL('passed'));
  } else if (phase === 'defeat' && action === 'retreat' && fromStory) {
    location.replace(storyURL('retreat'));
  }
}
controls.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  focusControls = event.detail === 0;
  handle(control.dataset.battle);
});
pauseButton.addEventListener('click', togglePause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && pausedAt === undefined && (beat || timer)) togglePause();
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.target.matches('select,input')) return;
  if (event.code === 'Space' && event.target.closest('a,button') && !controls.contains(event.target)) return;
  const action = { Space: 'release', KeyQ: 'dodge', KeyE: 'parry' }[event.code];
  if ((phase === 'strike' && action === 'release') ||
      (phase === 'windup' && (action === 'parry' || action === 'dodge'))) {
    event.preventDefault();
    if (!event.repeat) {
      focusControls = true;
      handle(action);
    }
  }
});
locale.addEventListener('change', () => {
  renderCopy();
  render();
});
soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  soundButton.setAttribute('aria-pressed', String(soundOn));
  back.href = storyURL();
  playSound([220, 330]);
});

renderCopy();
battle = freshBattle();
display('intro', fromStory ? 'atTheStair' : 'introduction', fromStory ? 'ascentIntro' : 'intro');
