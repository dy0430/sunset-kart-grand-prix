import { CONFIG, KART_NAMES, KART_COLORS } from './config.js';

export function createKarts() {
  const karts = [];
  for (let i = 0; i < 8; i++) {
    const isPlayer = i === 0;
    const offset = [-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5][i];
    const dist = isPlayer ? 0 : (8 - i) * 450;
    const topSpeed = isPlayer ? CONFIG.maxSpeed : CONFIG.maxSpeed * (0.84 + i * 0.014);
    karts.push({
      name: KART_NAMES[i],
      color: KART_COLORS[i],
      isPlayer,
      offset,
      dist,
      speed: 0,
      topSpeed,
      lap: 1,
      finished: false,
      finishTime: 0,
      spin: 0,
      shield: false,
      item: null,
      coins: 0,
      steer: 0,
      seedPhase: i * 1.7
    });
  }
  return karts;
}

export function totalProgress(k, trackLength) {
  return (k.lap - 1) * trackLength + k.dist;
}

export function ranking(karts, trackLength) {
  return [...karts].sort((a, b) => totalProgress(b, trackLength) - totalProgress(a, trackLength));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function updateAI(k, dt, player, trackLength, segmentCurve) {
  if (k.finished) {
    k.speed = Math.max(0, k.speed - CONFIG.maxSpeed * dt);
    return;
  }
  const gap = totalProgress(k, trackLength) - totalProgress(player, trackLength);
  let effTop = k.topSpeed * (gap > 9000 ? 0.96 : gap < -9000 ? 1.04 : 1);
  if (k.spin > 0) {
    k.spin -= dt;
    effTop *= 0.35;
  }
  k.speed += clamp(effTop - k.speed, -CONFIG.maxSpeed * dt, (CONFIG.maxSpeed / 6) * dt);
  const targetOffset = clamp(-segmentCurve * 0.22, -0.65, 0.65) + Math.sin(k.dist / 2800 + k.seedPhase) * 0.22;
  k.offset += clamp(targetOffset - k.offset, -0.9 * dt, 0.9 * dt);
  k.steer = clamp((targetOffset - k.offset) * 2, -1, 1);
}