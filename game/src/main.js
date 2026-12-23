import { CONFIG, ITEM_DEFS } from './config.js';
import { trackLength, findSegment } from './track.js';
import { createKarts, ranking, totalProgress, updateAI } from './karts.js';
import { rollItem } from './items.js';
import { GameAudio } from './audio.js';
import { renderScene, drawPlayerKart, drawHUD, drawTitle, drawFinish, clamp } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = parseInt(params.get('seed') || '1', 10) || 1;
const rng = () => {
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};

const playerZ = CONFIG.cameraHeight * CONFIG.cameraDepth;
const wrap = d => ((d % trackLength) + trackLength) % trackLength;
const wrapDiff = d => { d = wrap(d); return d > trackLength / 2 ? d - trackLength : d; };

let mode = 'title';
let karts = createKarts();
let player = karts[0];
let position = wrap(-playerZ);
let skyOffset = 0, hillOffset = 0;
let raceTime = 0, countdownT = 0, lastCount = 4;
let takenBoxes = new Set(), takenCoins = new Set();
let boostT = 0, driftCharge = 0;
let message = '', messageT = 0;
let paused = false;
const keys = {};
const audio = new GameAudio();

function resetRace() {
  karts = createKarts();
  player = karts[0];
  raceTime = 0; boostT = 0; driftCharge = 0;
  takenBoxes.clear(); takenCoins.clear();
  message = ''; messageT = 0; paused = false;
  mode = 'countdown'; countdownT = 3.999; lastCount = 4;
  position = wrap(player.dist - playerZ);
}

const rankPos = () => ranking(karts, trackLength).indexOf(player) + 1;
function say(msg, t = 1.3) { message = msg; messageT = t; }

function useItem() {
  if (!player.item || mode !== 'racing') return;
  const item = player.item;
  player.item = null;
  const rivals = karts.slice(1);
  if (item.id === 'pepper') {
    boostT = 2.2; audio.boost(); say('Turbo Pepper!');
  } else if (item.id === 'comet') {
    const ahead = rivals.filter(k => totalProgress(k, trackLength) > totalProgress(player, trackLength))
      .sort((a, b) => totalProgress(a, trackLength) - totalProgress(b, trackLength))[0];
    if (ahead && !ahead.shield) { ahead.spin = 1.3; say('Comet hit ' + ahead.name + '!'); }
    else if (ahead) { ahead.shield = false; say(ahead.name + ' blocked the comet!'); }
    else say('Comet fizzled…');
    audio.hit();
  } else if (item.id === 'oil') {
    const behind = rivals.filter(k => totalProgress(k, trackLength) < totalProgress(player, trackLength))
      .sort((a, b) => totalProgress(b, trackLength) - totalProgress(a, trackLength))[0];
    if (behind && totalProgress(player, trackLength) - totalProgress(behind, trackLength) < 9000 && !behind.shield) {
      behind.spin = 1.1; say(behind.name + ' slipped on oil!');
    } else say('Oil slick dropped');
    audio.pickup();
  } else if (item.id === 'shield') {
    player.shield = true; audio.pickup(); say('Bubble Shield up!');
  }
}

function moveKart(k, dt, isPlayer) {
  k.dist += k.speed * dt;
  if (k.dist >= trackLength) {
    k.dist -= trackLength;
    k.lap++;
    if (isPlayer) {
      takenBoxes.clear(); takenCoins.clear();
      if (k.lap > CONFIG.totalLaps) finishRace();
      else say(`Lap ${k.lap}/${CONFIG.totalLaps}`, 1.5);
    } else if (k.lap > CONFIG.totalLaps && !k.finished) {
      k.finished = true; k.finishTime = raceTime;
    }
  }
}

function finishRace() {
  mode = 'finished';
  player.finished = true;
  player.finishTime = raceTime;
  audio.fanfare();
  audio.setEngine(0);
}

function update(dt) {
  if (messageT > 0) messageT -= dt;
  if (mode === 'title') {
    position = wrap(position + 2200 * dt);
    skyOffset += dt * 3; hillOffset += dt * 2;
    return;
  }
  if (mode === 'countdown') {
    countdownT -= dt;
    const c = Math.ceil(countdownT);
    if (c !== lastCount && c >= 0) { lastCount = c; audio.count(c === 0); }
    if (countdownT <= 0) { mode = 'racing'; say('GO!', 1); }
    return;
  }
  if (mode === 'finished') {
    for (const k of karts.slice(1)) {
      updateAI(k, dt, player, trackLength, findSegment(k.dist).curve);
      moveKart(k, dt, false);
    }
    return;
  }
  raceTime += dt;
  const seg = findSegment(player.dist);
  const speedPercent = player.speed / CONFIG.maxSpeed;
  const dx = dt * 2.4 * Math.max(speedPercent, 0.12);
  const steerInput = ((keys.ArrowRight || keys.d || keys.D) ? 1 : 0) - ((keys.ArrowLeft || keys.a || keys.A) ? 1 : 0);
  if (player.spin > 0) {
    player.spin -= dt;
    player.speed *= Math.max(0, 1 - 2.2 * dt);
  } else {
    player.offset += steerInput * dx;
    player.steer += (steerInput - player.steer) * Math.min(1, dt * 10);
  }
  player.offset -= dx * speedPercent * seg.curve * CONFIG.centrifugal;
  if (keys.ArrowUp || keys.w || keys.W) player.speed += (CONFIG.maxSpeed / 5) * dt;
  else if (keys.ArrowDown || keys.s || keys.S) player.speed -= CONFIG.maxSpeed * dt;
  else player.speed -= (CONFIG.maxSpeed / 6) * dt;
  const drifting = keys.Shift && steerInput !== 0 && speedPercent > 0.45 && player.spin <= 0;
  if (drifting) {
    driftCharge += dt;
    player.offset += steerInput * dx * 0.75;
  } else {
    if (driftCharge > 0.7) { boostT = Math.max(boostT, 0.9); say('Mini-boost!'); audio.boost(); }
    driftCharge = 0;
  }
  if (boostT > 0) {
    boostT -= dt;
    player.speed += (CONFIG.maxSpeed * 1.22 - player.speed) * Math.min(1, dt * 2.2);
  }
  if (Math.abs(player.offset) > 1 && player.speed > CONFIG.maxSpeed / 4) {
    player.speed -= (CONFIG.maxSpeed / 1.1) * dt;
  }
  player.offset = clamp(player.offset, -2.2, 2.2);
  player.speed = clamp(player.speed, 0, CONFIG.maxSpeed * (boostT > 0 ? 1.22 : 1));
  moveKart(player, dt, true);
  if (mode !== 'racing') return;
  position = wrap(player.dist - playerZ);
  skyOffset += seg.curve * speedPercent * dt * 6;
  hillOffset += seg.curve * speedPercent * dt * 14;
  for (const k of karts.slice(1)) {
    updateAI(k, dt, player, trackLength, findSegment(k.dist).curve);
    moveKart(k, dt, false);
    if (Math.abs(wrapDiff(player.dist - k.dist)) < 380 &&
        Math.abs(player.offset - k.offset) < 0.45 && player.speed > k.speed + 800 && player.spin <= 0) {
      if (player.shield) {
        player.shield = false; say('Shield saved you!');
      } else {
        player.spin = 0.9; player.speed *= 0.45;
        audio.hit(); say('Spin out!');
      }
    }
  }
  const pSeg = findSegment(player.dist);
  if (pSeg.itemBox && !takenBoxes.has(pSeg.index) && !player.item && Math.abs(player.offset + 0.5) < 0.8) {
    player.item = rollItem(rankPos(), rng);
    takenBoxes.add(pSeg.index);
    audio.pickup(); say(player.item.name + '!');
  }
  if (pSeg.coin && !takenCoins.has(pSeg.index) && Math.abs(player.offset - 0.35) < 0.85) {
    takenCoins.add(pSeg.index);
    player.coins = Math.min(10, player.coins + 1);
    player.speed = Math.min(player.speed + 120, CONFIG.maxSpeed);
    audio.pickup();
  }
  audio.setEngine(player.speed / CONFIG.maxSpeed);
}

function buildState() {
  return {
    position, playerX: player.offset, player, karts,
    skyOffset, hillOffset, time: performance.now() / 1000,
    lap: Math.min(player.lap, CONFIG.totalLaps), totalLaps: CONFIG.totalLaps,
    rank: rankPos(), totalKarts: 8,
    speedKmh: Math.round(player.speed / CONFIG.maxSpeed * 180),
    timeSec: raceTime, coins: player.coins, item: player.item,
    takenBoxes, takenCoins, boosting: boostT > 0,
    muted: audio.muted, paused,
    countdown: mode === 'countdown' ? Math.ceil(countdownT) : (message === 'GO!' && messageT > 0 ? 0 : null),
    message: messageT > 0 && message !== 'GO!' ? message : null,
  };
}

function render() {
  const s = buildState();
  if (mode === 'title') drawTitle(ctx, s);
  else if (mode === 'finished') drawFinish(ctx, s);
  else { renderScene(ctx, s); drawPlayerKart(ctx, s); drawHUD(ctx, s); }
  window.__gameState = { mode, lap: player.lap, rank: rankPos(), dist: Math.round(player.dist), speed: Math.round(player.speed) };
}

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key] = true;
  audio.ensure();
  if (e.key === 'Enter' && (mode === 'title' || mode === 'finished')) resetRace();
  else if ((e.key === 'p' || e.key === 'P') && mode === 'racing') paused = !paused;
  else if (e.key === 'm' || e.key === 'M') audio.toggleMute();
  else if (e.key === ' ' && !e.repeat) useItem();
});
addEventListener('keyup', e => { keys[e.key] = false; });
canvas.addEventListener('click', () => {
  audio.ensure();
  if (mode === 'title' || mode === 'finished') resetRace();
});

if (shot) {
  if (shot === 'play') {
    resetRace(); mode = 'racing';
    player.dist = trackLength * 0.42; player.lap = 2;
    player.speed = CONFIG.maxSpeed * 0.86; player.offset = -0.25;
    player.item = { ...ITEM_DEFS[0] }; player.coins = 6; raceTime = 74.5;
    const gaps = [1900, 3600, 5400, -1600, -3400, -5400, -7800];
    const offs = [-0.4, 0.35, -0.1, 0.5, -0.55, 0.2, -0.3];
    karts.slice(1).forEach((k, i) => {
      k.dist = wrap(player.dist + gaps[i]); k.lap = 2;
      k.offset = offs[i]; k.speed = k.topSpeed * 0.9;
    });
    position = wrap(player.dist - playerZ);
    say('Lap 2/3', 5);
  } else if (shot === 'end') {
    resetRace(); mode = 'finished';
    player.lap = 3; player.finished = true; player.finishTime = 182.4;
    player.dist = trackLength * 0.985; player.speed = CONFIG.maxSpeed * 0.7;
    karts.slice(1).forEach((k, i) => {
      k.lap = 3; k.finished = true; k.finishTime = 182.4 + (i + 1) * 2.7;
      k.dist = wrap(player.dist - (i + 1) * 900);
    });
    raceTime = 182.4;
    position = wrap(player.dist - playerZ);
  }
  render(); render();
  window.__shotReady = true;
} else {
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!paused) update(dt);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
