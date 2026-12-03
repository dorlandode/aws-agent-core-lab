import { loadScores, saveScore } from './leaderboard.js';
import { NightSky } from './sky.js';

const $ = (id) => document.getElementById(id);
const FLIGHTS = 10;
const FLIGHT_MS = 2200;
const MAX_FLIGHT_SCORE = 1000;
const TARGET_RADIUS = 0.105;
const sky = new NightSky($('sky'));
const dots = Array.from({ length: FLIGHTS }, () => {
  const dot = document.createElement('span');
  dot.className = 'flight-dot';
  $('flight-dots').append(dot);
  return dot;
});
let state = 'idle';
let roundStart = 0;
let currentFlight = 0;
let score = 0;
let signaled = false;
let submitted = false;
let submitting = false;
let refreshing = false;
let roundId = 0;
let animation;
let feedbackUntil = 0;
let boardRevision = 0;

function announce(message) { $('announcement').textContent = message; }
function mothPosition(elapsed) {
  // Alternating direction and pace add variety while keeping every flight achievable.
  const phase = Math.max(0, Math.min(1, elapsed / FLIGHT_MS));
  const progress = Math.pow(phase, [1, 1.15, .88, 1.08, .94][currentFlight % 5]);
  return currentFlight % 2 === 0 ? progress : 1 - progress;
}
function setFeedback(title, detail) {
  $('feedback').textContent = title;
  $('feedback-detail').textContent = detail;
}
function nextFlight(index) {
  if (index > currentFlight && !signaled) {
    dots[currentFlight].className = 'flight-dot miss';
    announce('Moth missed. Try the next flight.');
  }
  currentFlight = index;
  signaled = false;
  $('flight').textContent = String(index + 1).padStart(2, '0');
  $('signal').disabled = false;
  dots[index].classList.add('current');
  setFeedback('Meet me in the middle.', 'One signal. Wait for the lantern beam.');
}
function startRound() {
  if (submitting) return;
  cancelAnimationFrame(animation);
  roundId += 1;
  state = 'playing';
  score = 0;
  currentFlight = 0;
  submitted = false;
  feedbackUntil = 0;
  $('score').textContent = '00000';
  $('intro').hidden = true;
  $('end').hidden = true;
  $('play-message').hidden = false;
  $('score-form').hidden = true;
  $('submit-status').textContent = '';
  $('submit-instruction').textContent = 'The night is underway. Your next spot on the board is waiting.';
  $('scene-status').textContent = 'SIGNAL OPEN / FOLLOW THE LIGHT';
  for (const dot of dots) dot.className = 'flight-dot';
  nextFlight(0);
  roundStart = performance.now();
  $('signal').focus({ preventScroll: true });
  announce('Night started. Ten flights. Press Space or Send signal when the moth reaches the center beam.');
  animation = requestAnimationFrame(tick);
}
function finishRound() {
  state = 'finished';
  for (let index = currentFlight; index < FLIGHTS; index++) {
    if (index !== currentFlight || !signaled) dots[index].className = 'flight-dot miss';
  }
  $('flight').textContent = '10';
  $('time').textContent = '0.0s';
  $('signal').disabled = true;
  $('play-message').hidden = true;
  $('end').hidden = false;
  $('scene-status').textContent = 'SHIFT COMPLETE / ALL WINGS ACCOUNTED FOR';
  $('final-score').textContent = score.toLocaleString();
  $('submission-score').textContent = score.toLocaleString();
  $('tip').textContent = score >= 7000
    ? 'Next flight: aim for the thin center line to turn good landings into perfect ones.'
    : 'Next flight: wait until the moth’s body reaches the thin center line, then signal.';
  $('submit-instruction').textContent = 'Claim your place among the night lights.';
  $('score-form').hidden = false;
  $('submit-score').disabled = false;
  $('pilot-name').disabled = false;
  sky.draw(.76, 0, false, true);
  $('restart').focus({ preventScroll: true });
  announce(`Night complete. You earned ${score} points out of 10000. Enter your pilot name to save, or fly again.`);
}
function tick(now) {
  if (state !== 'playing') return;
  const elapsed = now - roundStart;
  if (elapsed >= FLIGHTS * FLIGHT_MS) { finishRound(); return; }
  const index = Math.floor(elapsed / FLIGHT_MS);
  if (index !== currentFlight) {
    // A background tab can skip multiple flights. They all count as misses.
    for (let i = currentFlight; i < index; i++) {
      if (i !== currentFlight || !signaled) dots[i].className = 'flight-dot miss';
    }
    nextFlight(index);
  }
  $('time').textContent = `${Math.max(0, (FLIGHTS * FLIGHT_MS - elapsed) / 1000).toFixed(1)}s`;
  if (feedbackUntil && now > feedbackUntil && signaled) {
    setFeedback('Signal sent.', 'The next moth is on its way…');
    feedbackUntil = 0;
  }
  sky.draw(mothPosition(elapsed % FLIGHT_MS), now, true, false, signaled);
  animation = requestAnimationFrame(tick);
}
function sendSignal() {
  if (state !== 'playing' || signaled) return;
  const now = performance.now();
  const elapsed = now - roundStart;
  if (elapsed >= FLIGHTS * FLIGHT_MS) { finishRound(); return; }
  const index = Math.floor(elapsed / FLIGHT_MS);
  if (index !== currentFlight) {
    for (let i = currentFlight; i < index; i++) {
      if (i !== currentFlight || !signaled) dots[i].className = 'flight-dot miss';
    }
    nextFlight(index);
  }
  const distance = Math.abs(mothPosition(elapsed % FLIGHT_MS) - .5);
  const earned = Math.max(0, Math.round(MAX_FLIGHT_SCORE * (1 - distance / TARGET_RADIUS)));
  signaled = true;
  score += earned;
  $('score').textContent = String(score).padStart(5, '0');
  dots[currentFlight].className = earned > 0 ? 'flight-dot hit' : 'flight-dot miss';
  $('signal').disabled = true;
  const title = earned >= 900 ? 'A perfect little landing.' : earned > 0 ? 'Found the light.' : 'A little off course.';
  setFeedback(title, earned > 0 ? `+${earned} points · Signal received` : '0 points · Aim for the center beam');
  feedbackUntil = now + 1300;
  announce(`${title} ${earned} points. Total ${score}.`);
}

function renderScores(scores) {
  $('scores').replaceChildren();
  for (const [index, entry] of scores.entries()) {
    const row = document.createElement('li');
    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = String(index + 1).padStart(2, '0');
    const name = document.createElement('span');
    name.className = 'pilot';
    name.textContent = entry.name;
    const points = document.createElement('span');
    points.className = 'points';
    points.textContent = entry.score.toLocaleString();
    row.append(rank, name, points);
    $('scores').append(row);
  }
  $('leaderboard-status').classList.remove('error');
  $('leaderboard-status').textContent = scores.length ? '' : 'No lights in the sky yet. Finish a round and be the first.';
  $('leaderboard-status').hidden = scores.length > 0;
}
async function refreshScores() {
  if (refreshing || submitting) return;
  refreshing = true;
  const revision = boardRevision;
  $('refresh').disabled = true;
  $('leaderboard-status').hidden = false;
  $('leaderboard-status').classList.remove('error');
  $('leaderboard-status').textContent = 'Looking for night lights…';
  try {
    const scores = await loadScores();
    if (revision === boardRevision) renderScores(scores);
  }
  catch (error) {
    if (revision === boardRevision) {
      $('leaderboard-status').textContent = error.message;
      $('leaderboard-status').classList.add('error');
    }
  } finally {
    refreshing = false;
    $('refresh').disabled = submitting;
  }
}
$('score-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (state !== 'finished' || submitting || submitted) return;
  submitting = true;
  const submissionRound = roundId;
  const name = $('pilot-name').value;
  const earnedScore = score;
  $('submit-score').disabled = true;
  $('pilot-name').disabled = true;
  $('restart').disabled = true;
  $('refresh').disabled = true;
  $('submit-status').classList.remove('error');
  $('submit-status').textContent = 'Sending your light…';
  try {
    const result = await saveScore(name, earnedScore);
    if (submissionRound !== roundId) return;
    submitted = true;
    boardRevision += 1;
    renderScores(result.scores);
    $('score-form').hidden = true;
    $('submit-instruction').textContent = `${result.entry.name}, your ${result.entry.score.toLocaleString()} points are saved.`;
    $('submit-status').textContent = 'Signal received. See you next night.';
  } catch (error) {
    $('submit-status').classList.add('error');
    $('submit-status').textContent = error.message;
  } finally {
    submitting = false;
    $('submit-score').disabled = submitted;
    $('pilot-name').disabled = submitted;
    $('restart').disabled = false;
    $('refresh').disabled = refreshing;
  }
});
$('start').addEventListener('click', startRound);
$('restart').addEventListener('click', startRound);
$('signal').addEventListener('click', sendSignal);
$('refresh').addEventListener('click', refreshScores);
document.addEventListener('keydown', (event) => {
  // Preserve form typing and ordinary keyboard activation on other controls.
  if (event.code !== 'Space' || state !== 'playing' || event.repeat) return;
  if (event.target.closest('input, textarea, select, [contenteditable], button:not(#signal), a')) return;
  event.preventDefault();
  sendSignal();
});
sky.draw(.76, 0, false);
refreshScores();
