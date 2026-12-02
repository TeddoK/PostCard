'use strict';

const query = new URLSearchParams(location.search);
const combatExperiment = query.get('combat') === '1';
const storyKey = 'unfinished-story-v2';
const storageKey = combatExperiment ? 'unfinished-story-combat-v1' : storyKey;
const postcardCode = '163281';
const fresh = (sound = false, admitted = false, language = 'en') => ({
  admitted, language, started: false, stage: 0, completed: 0, sound,
  hints: [0, 0, 0, 0, 0], play: freshPuzzles()
});
let storageAvailable = true;
function load() {
  try {
    let saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (!saved && combatExperiment) {
      saved = JSON.parse(localStorage.getItem(storyKey) || 'null');
    }
    if (saved) return { ...fresh(), ...saved, play: { ...freshPuzzles(), ...saved.play } };
    const previous = JSON.parse(localStorage.getItem('unfinished-story-v1') || 'null');
    return fresh(previous?.sound === true);
  } catch {
    return fresh();
  }
}
let state = load();
let audio;
let redraw = welcome;

const main = document.querySelector('#main');
const world = document.querySelector('#world');
const drawer = document.querySelector('#drawer');
const drawerTitle = document.querySelector('#drawer-title');
const drawerContent = document.querySelector('#drawer-content');
const journal = document.querySelector('#journal');
const restart = document.querySelector('#restart');
const credits = document.querySelector('#artwork-credits');
const sound = document.querySelector('#sound');
const localePicker = document.querySelector('#language');
const saveStatus = document.querySelector('#save-status');

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  updateBar();
}
function updateBar() {
  const lang = languages.includes(state.language) ? state.language : 'en';
  document.documentElement.lang = localePicker.value = lang;
  document.title = t('The Unfinished Story');
  document.querySelector('.brand-name').textContent = document.title;
  localePicker.setAttribute('aria-label', t('Language'));
  sound.textContent = t(state.sound ? 'Sound on' : 'Sound off');
  journal.textContent = t('Journal');
  restart.textContent = t('Restart case');
  credits.textContent = t('Artwork credits');
  document.querySelector('#close').textContent = t('Close');
  sound.setAttribute('aria-pressed', String(state.sound));
  const playing = state.admitted && state.started;
  journal.hidden = restart.hidden = !playing;
  saveStatus.textContent = !playing ? '' : storageAvailable
    ? t('Progress saved on this device') : t('Progress available for this session');
}
function chime(notes) {
  if (!state.sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ||= new Audio();
    audio.resume().catch(() => {});
    notes.forEach((note, i) => {
      const { frequency, delay, duration } = typeof note === 'number'
        ? { frequency: note, delay: i * .12, duration: .23 } : note;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const time = audio.currentTime + delay;
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, time);
      gain.gain.exponentialRampToValueAtTime(.1, time + .03);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
      tone.connect(gain).connect(audio.destination);
      tone.start(time);
      tone.stop(time + duration + .01);
    });
  } catch {
    // Audio is optional on devices that restrict browser playback.
  }
}
function headingFocus() {
  const heading = main.querySelector('h1');
  heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let depthFrame = 0;
function updateDepth() {
  world.style.setProperty('--depth', Math.min(48, Math.max(0, scrollY * .1)) + 'px');
  depthFrame = 0;
}
window.addEventListener('scroll', () => {
  if (!reducedMotion.matches && !depthFrame) depthFrame = requestAnimationFrame(updateDepth);
}, { passive: true });

function showWorld(place) {
  if (world.dataset.place === String(place)) return;
  world.dataset.place = place;
  world.innerHTML = `<div class="world-scene">
    <div class="world-painting"></div><div class="world-air"></div>
    <div class="world-foreground"></div><div class="world-light"></div>
    <div class="world-mist"></div>
  </div>`;
  updateDepth();
}

function welcome() {
  redraw = welcome;
  showWorld('welcome');
  if (!state.admitted) {
    main.innerHTML = `
      <section class="welcome entry-welcome">
        <div class="welcome-copy">
          <div class="entry-seal" aria-hidden="true"><span>◇</span></div>
          <span class="kicker">${t("The river’s edge")}</span>
          <h1 tabindex="-1">${t("The Unfinished Story")}</h1>
          <form id="postcard-entry" class="entry-card" novalidate>
            <label for="postcard-code">${t("Postcard code")}</label>
            <p id="entry-instructions">${t("Enter the six digits on your postcard.")}</p>
            <div class="entry-controls">
              <input id="postcard-code" name="postcard-code" type="text" inputmode="numeric" autocomplete="off"
                maxlength="12" enterkeyhint="go" aria-describedby="entry-instructions entry-feedback" required>
              <button type="submit" class="primary">${t("Unlock the story")}</button>
            </div>
            <p class="feedback" id="entry-feedback" role="status"></p>
          </form>
        </div>
      </section>`;
    return;
  }
  main.innerHTML = `
    <section class="welcome">
      <div class="welcome-copy">
        <span class="kicker">${t("The dispatch archive")}</span>
        <h1 tabindex="-1">${t("The Unfinished Story")}</h1>
        <p class="subtitle">${t("Every mystery begins somewhere. Not every ending is what it seems.")}</p>
        <p class="muted">${t("Mira taught you to knock on her door in the dark. Last night, nobody answered. This morning you found a note in her hand.")}</p>
        <blockquote class="dispatch-line">${t("I took work across the water. I thought I could come home.")}</blockquote>
        <button class="primary" data-action="start">${t(state.started ? 'Continue investigation' : 'Open the first file')}</button>
      </div>
    </section>`;
}

function progress() {
  return `<nav class="route" aria-label="${t('Case file progress')}"><ol class="steps">${stages.map((stage, i) => {
    const locked = i > state.completed;
    const status = i < state.completed ? 'complete' : locked ? 'locked' : 'available';
    return `<li><button data-action="stage" data-value="${i}" aria-label="${t('File {number}: {title}, {status}', { number: i + 1, title: t(stage.title), status: t(status) })}" ${locked ? 'disabled' : ''} ${i < state.completed ? 'data-cleared' : ''} ${i === state.stage ? 'aria-current="step"' : ''}><span class="route-node" aria-hidden="true">${['I', 'II', 'III', 'IV', 'V'][i]}</span></button></li>`;
  }).join('')}</ol></nav>`;
}
function hintProgress(index) {
  if (index === 1 && waitingToCross()) return { hints: ferryHints, counts: state.play, key: 'ferryHints' };
  if (index === 4 && waitingForLight()) return { hints: lanternHints, counts: state.play, key: 'lanternHints' };
  return { hints: stages[index].hints, counts: state.hints, key: index };
}
function puzzleContent(index) {
  const { hints, counts, key } = hintProgress(index);
  const shown = hints.slice(0, counts[key]);
  return `${puzzleScreens[index]()}
    <div class="actions"><button type="button" data-action="hint" ${shown.length === hints.length ? 'disabled' : ''}>${t('Hint ({count}/{total})', { count: shown.length, total: hints.length })}</button></div>
    <p id="feedback" class="feedback" role="status"></p>
    <ol id="hints" class="hints" aria-live="polite" ${shown.length ? '' : 'hidden'}>${shown.map(hint => `<li>${t(hint)}</li>`).join('')}</ol>`;
}

const locations = [
  'The wayhouse',
  'The far bank',
  'The echoing grotto',
  'The gates below',
  'The ascent'
];

function stageScreen() {
  redraw = stageScreen;
  const index = state.stage;
  const stage = stages[index];
  const solved = index < state.completed && !(index === 4 && state.play.replayingAscent);
  showWorld(index);
  main.innerHTML = progress() + `
    <article class="stage scene-${index}">
      <header class="location location-${index}">
        <span class="kicker">${t(locations[index])}</span><h1 tabindex="-1">${t(stage.title)}</h1>
        <p class="note">${t(stage.note)}</p>
      </header>
      <div class="puzzle-surface">${solved ? `<section class="success" tabindex="-1"><h2>${t("File complete")}</h2>
        ${index === 0 ? '<span class="brass-pass" aria-hidden="true">◇</span>' : ''}
        <p>${t(stage.explanation)}</p><p><strong>${t("Journal entry.")}</strong> ${t(stage.clue)}</p>
        <div class="actions"><button class="primary" data-action="next">${t(index === 4 ? 'Read the restored page' : 'Open the next file')}</button>
        ${index === 4 ? control('revisit-ascent', '', 'Revisit the final stair') : ''}</div></section>`
      : `<div id="puzzle" class="form">${puzzleContent(index)}</div>`}</div>
    </article>`;
}

function refreshPuzzle(button, message = '') {
  save();
  const puzzle = main.querySelector('#puzzle');
  const openSections = [...puzzle.querySelectorAll('details')].map(details => details.open);
  puzzle.innerHTML = puzzleContent(state.stage);
  puzzle.querySelectorAll('details').forEach((details, i) => { details.open = openSections[i] ?? false; });
  const sameControl = [...main.querySelectorAll('[data-action]')].find(control =>
    !control.disabled && control.dataset.action === button.dataset.action &&
    control.dataset.value === button.dataset.value);
  const nextAction = { 'enter-passage': 'knock', cross: 'beat', beat: 'send', send: 'hear-reply', 'step-together': 'step-together', gate: 'knock', look: 'keeper', retreat: 'gate' }[button.dataset.action];
  const fallback = (nextAction && puzzle.querySelector(`[data-action="${nextAction}"]:not(:disabled)`))
    || puzzle.querySelector('button:not(:disabled)');
  const effectTarget = {
    beat: '.signal-board',
    send: message ? '.signal-board' : '.signal-board + .paper',
    knock: `.gate:nth-child(${Number(button.dataset.value) + 1})`,
    listen: '.listening-result + .gates .gate:nth-child(2)'
  }[button.dataset.action];
  if (effectTarget) puzzle.querySelector(effectTarget)?.classList.add('is-playing');
  if (['swap-rope', 'cross', 'send', 'turn-shadow', 'step-together', 'knock', 'listen', 'gate', 'forward'].includes(button.dataset.action)) {
    const scene = world.firstElementChild;
    const effect = button.dataset.action === 'cross' ? 'scene-cross' : 'scene-response';
    scene.classList.remove(effect);
    requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.add(effect)));
  }
  if (message) {
    const feedback = main.querySelector('#feedback');
    feedback.textContent = t(message);
    feedback.dataset.message = message;
    feedback.tabIndex = -1;
    feedback.focus();
  } else {
    if (sameControl) sameControl.focus({ preventScroll: true });
    else fallback?.focus();
  }
}

const venuePhoto = ["Empire Theatre, Liverpool (2018)", "Rodhullandemu", "https://commons.wikimedia.org/wiki/File:Empire_Theatre%2C_Liverpool_2018.jpg"];
function photoCredit([title, author, source]) {
  const link = `<a href="${source}" target="_blank" rel="noopener noreferrer">${t(title)}</a>`;
  return `${t('{title} by {author}', { title: link, author })}
    · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>`;
}

function reveal(complete, focus = true) {
  redraw = () => reveal(complete, false);
  showWorld(complete ? 'daylight' : '4');
  main.innerHTML = `<article class="reveal ${complete ? 'curtain-up' : ''}">
    ${complete ? `<span class="kicker">${t("Or perhaps it’s just the beginning.")}</span>
      <h1 tabindex="-1">HADESTOWN</h1>
      <figure class="gift-keepsake">
        <div class="gift-ticket">
          <img src="./scenery/gift-location.webp?v=fc5964f89427" width="1280" height="809" alt="${t('The exterior of Liverpool Empire Theatre on Lime Street')}">
          <div class="gift-stub"><span class="gift-venue">${t("Liverpool Empire Theatre")}</span><strong class="gift">${t("TWO TICKETS!")}</strong></div>
        </div>
        <figcaption>${photoCredit(venuePhoto)}</figcaption>
      </figure>
      <div class="personal"><p>${t("Some stories are worth travelling for.")}</p>
      <p>${t("Get ready for a journey filled with music, love, mythology and a little bit of chaos.")}</p>
      <p>${t("And don't worry, you won't be making this journey alone.")}</p>
      <p>${t("I'll be coming with you!")}</p></div>`
    : `<h1 tabindex="-1">${t("YOU FOUND THE END OF THE STORY...")}</h1>
      <p class="subtitle">${t("OR PERHAPS IT'S JUST THE BEGINNING.")}</p>
      <button class="primary" data-action="reveal">${t("Turn the page")}</button>`}
    </article>`;
  if (focus) headingFocus();
}
function openStage(index) {
  if (!state.admitted) return;
  state.stage = index;
  save();
  stageScreen();
  headingFocus();
}
function showDialog(title, content) {
  drawerTitle.textContent = t(title);
  drawerContent.innerHTML = content;
  drawer.showModal();
}
main.addEventListener('submit', event => {
  if (event.target.id !== 'postcard-entry') return;
  event.preventDefault();
  const input = event.target.elements['postcard-code'];
  const code = input.value.normalize('NFKC').replace(/[\s-]/g, '');
  if (code !== postcardCode) {
    const feedback = document.querySelector('#entry-feedback');
    feedback.dataset.message = /^\d{6}$/.test(code)
      ? 'That code doesn’t match. Check the digits on your postcard.'
      : 'Enter all six digits from your postcard.';
    feedback.textContent = t(feedback.dataset.message);
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    return;
  }
  state.admitted = true;
  save();
  welcome();
  headingFocus();
});

main.addEventListener('input', event => {
  if (event.target.id !== 'postcard-code') return;
  event.target.removeAttribute('aria-invalid');
  const feedback = document.querySelector('#entry-feedback');
  feedback.textContent = '';
  delete feedback.dataset.message;
});

main.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || !state.admitted) return;
  const { action, value } = button.dataset;
  switch (action) {
    case 'start':
      state.started = true;
      openStage(state.stage);
      break;
    case 'stage':
      openStage(Number(value));
      break;
    case 'next':
      if (state.stage === 4) reveal(false);
      else openStage(state.stage + 1);
      break;
    case 'keeper': {
      if (state.stage !== 4 || state.play.keeper !== 'challenge') break;
      const options = new URLSearchParams({ story: combatExperiment ? 'experiment' : '1', lang: state.language, sound: state.sound ? '1' : '0' });
      location.assign('./encounter/?' + options);
      break;
    }
    case 'revisit-ascent':
      if (state.stage !== 4 || state.completed !== stages.length) break;
      Object.assign(state.play, { replayingAscent: true, keeper: null, threshold: true, ascent: 2 });
      openStage(4);
      break;
    case 'reveal':
      reveal(true);
      chime([392, 494, 587, 784]);
      break;
    case 'hint': {
      const list = document.querySelector('#hints');
      const { hints, counts, key } = hintProgress(state.stage);
      const hint = document.createElement('li');
      hint.textContent = t(hints[counts[key]++]);
      list.hidden = false;
      list.append(hint);
      button.textContent = t('Hint ({count}/{total})', { count: counts[key], total: hints.length });
      button.disabled = counts[key] === hints.length;
      if (button.disabled) {
        hint.tabIndex = -1;
        hint.focus({ preventScroll: true });
      }
      save();
      break;
    }
    default: {
      if (action === 'hear-reply') {
        const response = button.closest('.paper');
        response.querySelector('.beats').outerHTML = beats(reply);
        response.classList.add('is-playing');
      }
      const result = puzzleAction(action, value);
      if (result === 'complete') {
        state.completed = Math.max(state.completed, state.stage + 1);
        state.play.replayingAscent = false;
        save();
        stageScreen();
        main.querySelector('.success').focus();
        chime([440, 554, 660]);
      } else if (result === 'render') {
        refreshPuzzle(button);
      } else if (result) {
        refreshPuzzle(button, result);
      }
    }
  }
});

localePicker.addEventListener('change', () => {
  const input = document.querySelector('#postcard-code');
  const feedback = main.querySelector('.feedback[data-message]');
  const openDetails = [...main.querySelectorAll('details')].map(details => details.open);
  state.language = localePicker.value;
  save();
  redraw();
  if (input) document.querySelector('#postcard-code').value = input.value;
  if (feedback) {
    const replacement = document.getElementById(feedback.id);
    replacement.dataset.message = feedback.dataset.message;
    replacement.textContent = t(feedback.dataset.message);
    if (input) document.querySelector('#postcard-code').setAttribute('aria-invalid', 'true');
  }
  main.querySelectorAll('details').forEach((details, i) => { details.open = openDetails[i] ?? false; });
});

sound.addEventListener('click', () => {
  state.sound = !state.sound;
  save();
  chime([440]);
});
journal.addEventListener('click', () => {
  const entries = stages.slice(0, state.completed);
  showDialog('Investigation journal', entries.length
    ? entries.map((stage, i) => `<section class="paper"><h2>${t(stage.title)}</h2><p>${t(stage.clue)}</p>
      ${i === 1 ? `<div id="journal-reply">${beats(reply)}</div><button id="replay-reply" type="button">${t("Replay Mira’s reply")}</button>` : ''}
      </section>`).join('')
    : `<p>${t("The journal is empty. A recovered clue will be filed here when you solve the first file.")}</p>`);
  drawerContent.querySelector('#replay-reply')?.addEventListener('click', () => {
    const rhythm = drawerContent.querySelector('#journal-reply');
    rhythm.innerHTML = beats(reply);
    rhythm.classList.add('is-playing');
    playRhythm(reply);
  });
});
credits.addEventListener('click', () => {
  const venueCredit = world.dataset.place === 'daylight'
    ? `<p>${photoCredit(venuePhoto)}</p>` : '';
  showDialog('Artwork credits', `<p>${t("The scenery and mist were illustrated for this game using AI.")}</p>${venueCredit}`);
});
restart.addEventListener('click', () => {
  showDialog('Restart investigation?', `<p>${t("This clears the clues, hints and puzzle progress saved on this device.")}</p><button class="primary" id="confirm-restart">${t("Clear progress and restart")}</button>`);
  document.querySelector('#confirm-restart').addEventListener('click', () => {
    drawer.close();
    state = fresh(state.sound, state.admitted, state.language);
    save();
    welcome();
    headingFocus();
  });
});
const keeperReturn = query.get('keeper');
const returningToAscent = ['passed', 'retreat', 'back'].includes(keeperReturn) && state.admitted &&
  state.started && state.stage === 4 && state.play.keeper === 'challenge';
if (returningToAscent) {
  if (languages.includes(query.get('lang'))) state.language = query.get('lang');
  if (query.has('sound')) state.sound = query.get('sound') === '1';
  if (keeperReturn === 'passed') state.play.keeper = 'won';
  if (keeperReturn === 'retreat') returnToLastGate(state.play);
}
if (keeperReturn && location.protocol !== 'file:') {
  history.replaceState(null, '', location.pathname + (combatExperiment ? '?combat=1' : ''));
}
updateBar();
if (returningToAscent) openStage(4);
else welcome();
