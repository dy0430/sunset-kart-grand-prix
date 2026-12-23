import { CONFIG } from './config.js';
import { segments, trackLength, findSegment } from './track.js';
import { ranking } from './karts.js';

const W = CONFIG.width, H = CONFIG.height;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const interpolate = (a, b, p) => a + (b - a) * p;
export const exponentialFog = (d, density) => Math.exp(-d * density);

export function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CONFIG.cameraDepth / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * CONFIG.roadWidth * W / 2);
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, x1, y1, w1, x2, y2, w2, band) {
  const r1 = w1 / 8, r2 = w2 / 8;
  ctx.fillStyle = band ? '#4c9440' : '#58a447';
  ctx.fillRect(0, y2, W, y1 - y2);
  poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, band ? '#e8e8e8' : '#d33f2e');
  poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, band ? '#e8e8e8' : '#d33f2e');
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, band ? '#5a5a62' : '#62626c');
  if (!band) {
    const l1 = w1 * 2 / CONFIG.lanes, l2 = w2 * 2 / CONFIG.lanes;
    for (let i = 1; i < CONFIG.lanes; i++) {
      const lx1 = x1 - w1 + l1 * i, lx2 = x2 - w2 + l2 * i;
      poly(ctx, lx1 - w1 / 60, y1, lx1 + w1 / 60, y1, lx2 + w2 / 60, y2, lx2 - w2 / 60, y2, '#f5f5f5');
    }
  }
}

function drawSprite(ctx, kind, x, y, scale) {
  const s = clamp(scale * CONFIG.roadWidth * W / 2 * 0.85, 4, 380);
  ctx.save(); ctx.translate(x, y);
  if (kind === 'tree') {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-s * 0.04, -s * 0.42, s * 0.08, s * 0.42);
    ctx.fillStyle = '#1e7a34';
    for (const [cx, cy, r] of [[0, -0.62, 0.30], [-0.2, -0.48, 0.22], [0.2, -0.48, 0.22]]) {
      ctx.beginPath(); ctx.arc(cx * s, cy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2fa84f';
    ctx.beginPath(); ctx.arc(-s * 0.08, -s * 0.68, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'lamp') {
    ctx.fillStyle = '#3a3a44'; ctx.fillRect(-s * 0.02, -s * 0.85, s * 0.04, s * 0.85);
    ctx.fillRect(-s * 0.02, -s * 0.85, s * 0.22, s * 0.04);
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.8, s * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,163,0.25)';
    ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.8, s * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#555'; ctx.fillRect(-s * 0.03, -s * 0.55, s * 0.06, s * 0.55);
    ctx.fillStyle = '#f39c12'; ctx.fillRect(-s * 0.3, -s * 0.95, s * 0.6, s * 0.42);
    ctx.fillStyle = '#222'; ctx.font = `bold ${Math.max(8, s * 0.3)}px Arial`;
    ctx.textAlign = 'center'; ctx.fillText('»', 0, -s * 0.62);
  } else if (kind === 'rock') {
    ctx.fillStyle = '#7d7d88';
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, 0); ctx.lineTo(-s * 0.18, -s * 0.3); ctx.lineTo(s * 0.1, -s * 0.42);
    ctx.lineTo(s * 0.34, -s * 0.12); ctx.lineTo(s * 0.3, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9a9aa6';
    ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.3); ctx.lineTo(s * 0.1, -s * 0.42); ctx.lineTo(s * 0.12, -s * 0.1); ctx.lineTo(-s * 0.05, -s * 0.08); ctx.closePath(); ctx.fill();
  } else if (kind === 'grandstand') {
    ctx.fillStyle = '#8e44ad'; ctx.fillRect(-s * 0.55, -s * 0.62, s * 1.1, s * 0.62);
    for (let r = 0; r < 4; r++) {
      ctx.fillStyle = ['#f1c40f', '#e74c3c', '#3498db', '#ecf0f1'][r];
      for (let c = 0; c < 12; c++) ctx.fillRect(-s * 0.5 + c * s * 0.085, -s * 0.56 + r * s * 0.14, s * 0.05, s * 0.08);
    }
    poly(ctx, -s * 0.62, -s * 0.62, s * 0.62, -s * 0.62, s * 0.45, -s * 0.85, -s * 0.45, -s * 0.85, '#5b2c6f');
  }
  ctx.restore();
}

export function drawKart(ctx, x, y, w, color, name, isPlayer, steer = 0, spin = 0, boosting = false) {
  w = clamp(w, 16, 300);
  const h = w * 0.62;
  ctx.save(); ctx.translate(x, y);
  if (spin > 0) ctx.rotate(Math.sin(spin * 14) * 0.5);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.03, w * 0.52, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  if (boosting) {
    for (const fx of [-w * 0.22, w * 0.22]) {
      const fl = h * (0.55 + Math.random() * 0.4);
      poly(ctx, fx - w * 0.07, -h * 0.12, fx + w * 0.07, -h * 0.12, fx, -h * 0.12 + fl, fx, -h * 0.12 + fl, '#ff7b1c');
      poly(ctx, fx - w * 0.035, -h * 0.12, fx + w * 0.035, -h * 0.12, fx, -h * 0.12 + fl * 0.6, fx, -h * 0.12 + fl * 0.6, '#ffd54f');
    }
  }
  ctx.fillStyle = '#15151c';
  for (const [wx, wy, ww, wh] of [[-0.52, -0.30, 0.20, 0.30], [0.32, -0.30, 0.20, 0.30], [-0.46, -0.52, 0.15, 0.24], [0.31, -0.52, 0.15, 0.24]]) {
    ctx.beginPath(); ctx.roundRect(wx * w, wy * h, ww * w, wh * h, w * 0.05); ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(-w * 0.42, -h * 0.52, w * 0.84, h * 0.42, w * 0.1); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.roundRect(-w * 0.42, -h * 0.52, w * 0.84, h * 0.14, w * 0.07); ctx.fill();
  ctx.fillStyle = '#22222c';
  ctx.fillRect(-w * 0.46, -h * 0.78, w * 0.92, h * 0.1);
  ctx.fillRect(-w * 0.06, -h * 0.7, w * 0.12, h * 0.2);
  ctx.fillStyle = '#2c2c38';
  ctx.beginPath(); ctx.roundRect(-w * 0.24, -h * 0.72, w * 0.48, h * 0.3, w * 0.08); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(steer * w * 0.05, -h * 0.82, w * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20242e';
  ctx.beginPath(); ctx.roundRect(-w * 0.17 + steer * w * 0.05, -h * 0.9, w * 0.34, h * 0.13, w * 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-w * 0.08 + steer * w * 0.05, -h * 0.94, w * 0.055, 0, Math.PI * 2); ctx.fill();
  if (name && !isPlayer && w > 44) {
    ctx.font = `bold ${clamp(w * 0.16, 11, 20)}px Arial`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(name).width + 12;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.roundRect(-tw / 2, -h * 1.32, tw, clamp(w * 0.22, 16, 26), 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, 0, -h * 1.32 + clamp(w * 0.17, 12, 20));
  }
  ctx.restore();
}

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, '#2b1055'); g.addColorStop(0.45, '#7597de');
  g.addColorStop(0.78, '#ff9a5a'); g.addColorStop(1, '#ffd194');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const sunX = W * 0.72 - ((state.skyOffset * 6) % (W * 1.4)) + W * 0.2;
  const sunY = H * 0.36;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,214,120,0.95)'); glow.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = '#ffe3a3';
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 230 + 90 - state.skyOffset * 14) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 46 + (i % 3) * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 38, cy + 5, 44, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [par, base, amp, color] of [[26, 0.60, 0.20, '#4a2a6e'], [48, 0.66, 0.15, '#33204f']]) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H * base);
    for (let x = 0; x <= W; x += 32) {
      const t = (x + state.hillOffset * par) / 190;
      ctx.lineTo(x, H * base - Math.abs(Math.sin(t)) * H * amp - Math.sin(t * 2.7) * 12);
    }
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  }
}

export function renderScene(ctx, state) {
  const position = state.position;
  const playerX = state.playerX || 0;
  const baseSegment = findSegment(position);
  const basePercent = (position % CONFIG.segmentLength) / CONFIG.segmentLength;
  const playerZ = CONFIG.cameraHeight * CONFIG.cameraDepth;
  const playerSegment = findSegment(position + playerZ);
  const playerPercent = ((position + playerZ) % CONFIG.segmentLength) / CONFIG.segmentLength;
  const playerY = interpolate(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  drawSky(ctx, state);
  let maxy = H, x = 0, dx = -(baseSegment.curve * basePercent);
  for (let n = 0; n < CONFIG.drawDistance; n++) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = exponentialFog(n / CONFIG.drawDistance, 4.2);
    seg.clip = maxy;
    const camZ = position - (seg.looped ? trackLength : 0);
    project(seg.p1, playerX * CONFIG.roadWidth - x, playerY + CONFIG.cameraHeight, camZ);
    project(seg.p2, playerX * CONFIG.roadWidth - x - dx, playerY + CONFIG.cameraHeight, camZ);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CONFIG.cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    drawSegment(ctx, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w, seg.colorBand);
    if (seg.fog < 0.92) {
      ctx.fillStyle = `rgba(255,154,90,${(1 - seg.fog) * 0.55})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
    maxy = seg.p1.screen.y;
  }
  const takenBoxes = state.takenBoxes || new Set();
  const takenCoins = state.takenCoins || new Set();
  for (let n = CONFIG.drawDistance - 1; n > 0; n--) {
    const seg = segments[(baseSegment.index + n) % segments.length];
    const scale = seg.p1.screen.scale;
    if (!scale || seg.p1.screen.y > seg.clip + 60) continue;
    for (const sp of seg.sprites || []) {
      const sx = seg.p1.screen.x + scale * sp.offset * CONFIG.roadWidth * W / 2;
      drawSprite(ctx, sp.kind, sx, seg.p1.screen.y, scale);
    }
    if (seg.itemBox && !takenBoxes.has(seg.index)) {
      const bx = seg.p1.screen.x + scale * -0.5 * CONFIG.roadWidth * W / 2;
      const bs = clamp(scale * CONFIG.roadWidth * W / 2 * 0.30, 8, 96);
      const bob = Math.sin(state.time * 4 + seg.index) * bs * 0.12;
      ctx.save(); ctx.translate(bx, seg.p1.screen.y - bs * 0.75 + bob);
      ctx.rotate(Math.sin(state.time * 2.4 + seg.index) * 0.18);
      ctx.fillStyle = 'rgba(255,213,79,0.35)';
      ctx.beginPath(); ctx.arc(0, 0, bs * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7043';
      ctx.beginPath(); ctx.roundRect(-bs / 2, -bs / 2, bs, bs, bs * 0.16); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.font = `bold ${bs * 0.72}px Arial`; ctx.textAlign = 'center';
      ctx.fillText('?', 0, bs * 0.27);
      ctx.restore();
    }
    if (seg.coin && !takenCoins.has(seg.index)) {
      const cx = seg.p1.screen.x + scale * 0.35 * CONFIG.roadWidth * W / 2;
      const cs = clamp(scale * CONFIG.roadWidth * W / 2 * 0.18, 5, 56);
      ctx.fillStyle = '#f7c948';
      ctx.beginPath();
      ctx.ellipse(cx, seg.p1.screen.y - cs * 0.8, cs * Math.abs(Math.cos(state.time * 3 + seg.index)) * 0.5 + 2, cs * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b8860b'; ctx.lineWidth = Math.max(1, cs * 0.09); ctx.stroke();
    }
    for (const kart of state.karts) {
      if (kart.isPlayer) continue;
      const ks = findSegment(kart.dist);
      if (ks.index !== seg.index) continue;
      const pct = (kart.dist % CONFIG.segmentLength) / CONFIG.segmentLength;
      const kScale = interpolate(seg.p1.screen.scale, seg.p2.screen.scale, pct);
      const kx = interpolate(seg.p1.screen.x, seg.p2.screen.x, pct) + kScale * kart.offset * CONFIG.roadWidth * W / 2;
      const ky = interpolate(seg.p1.screen.y, seg.p2.screen.y, pct);
      if (ky > seg.clip + 30) continue;
      drawKart(ctx, kx, ky, kScale * CONFIG.roadWidth * W / 2 * 0.52, kart.color, kart.name, false, kart.steer || 0, kart.spin || 0);
      if (kart.shield) {
        ctx.strokeStyle = 'rgba(79,195,247,0.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(kx, ky - 26, clamp(kScale * W * 0.5, 18, 90), 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
}

export function drawPlayerKart(ctx, state) {
  const bounce = Math.sin(state.time * 26) * (state.speedKmh > 5 ? 2.2 : 0.6);
  drawKart(ctx, W / 2 + (state.player.steer || 0) * 34, H - 4 + bounce, 252,
    state.player.color, '', true, state.player.steer || 0, state.player.spin || 0, state.boosting);
  if (state.player.shield) {
    ctx.strokeStyle = 'rgba(79,195,247,0.85)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(W / 2, H - 92, 128, 0, Math.PI * 2); ctx.stroke();
  }
}

let minimapPts = null;
function drawMinimap(ctx, state) {
  if (!minimapPts) {
    let hx = 0, hy = 0, ang = 0; const pts = [];
    for (const s of segments) {
      ang += s.curve * 0.0035;
      hx += Math.sin(ang) * 10; hy -= Math.cos(ang) * 10;
      pts.push([hx, hy]);
    }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    minimapPts = pts.map(([px, py]) => [(px - minX) / (maxX - minX || 1), (py - minY) / (maxY - minY || 1)]);
  }
  const mx = W - 168, my = 92, mw = 138, mh = 104;
  ctx.fillStyle = 'rgba(10,6,24,0.62)';
  ctx.beginPath(); ctx.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 12); ctx.fill();
  ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  minimapPts.forEach(([px, py], i) => {
    const X = mx + px * mw, Y = my + py * mh;
    i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  for (const k of state.karts) {
    const idx = Math.floor((((k.dist % trackLength) + trackLength) % trackLength) / CONFIG.segmentLength) % segments.length;
    const [px, py] = minimapPts[idx];
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(mx + px * mw, my + py * mh, k.isPlayer ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,6,24,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
}
const fmtTime = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor((s % 1) * 10);

export function drawHUD(ctx, state) {
  ctx.textAlign = 'left';
  panel(ctx, 18, 16, 212, 66);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 25px Arial';
  ctx.fillText(`LAP ${state.lap}/${state.totalLaps}`, 34, 48);
  ctx.font = 'bold 19px Arial'; ctx.fillStyle = '#ffd54f';
  ctx.fillText(fmtTime(state.timeSec), 34, 73);
  panel(ctx, W - 196, 16, 178, 66);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 34px Arial'; ctx.textAlign = 'center';
  ctx.fillText(`${state.rank} / ${state.totalKarts}`, W - 107, 60);
  drawMinimap(ctx, state);
  panel(ctx, W - 196, H - 92, 178, 76);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 36px Arial';
  ctx.fillText(`${state.speedKmh}`, W - 122, H - 48);
  ctx.font = 'bold 15px Arial'; ctx.fillStyle = '#ffd54f';
  ctx.fillText('km/h', W - 62, H - 48);
  ctx.font = 'bold 17px Arial'; ctx.fillText(`● ${state.coins} coins`, W - 107, H - 26);
  panel(ctx, 18, H - 92, 178, 76);
  if (state.item) {
    ctx.fillStyle = state.item.color;
    ctx.beginPath(); ctx.roundRect(32, H - 78, 52, 48, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px Arial';
    ctx.fillText('?', 58, H - 45);
    ctx.font = 'bold 16px Arial'; ctx.textAlign = 'left';
    ctx.fillText(state.item.name, 94, H - 52);
    ctx.font = '13px Arial'; ctx.fillStyle = '#cfd8dc';
    ctx.fillText('SPACE to use', 94, H - 32);
  } else {
    ctx.fillStyle = '#90a4ae'; ctx.font = 'bold 17px Arial';
    ctx.fillText('NO ITEM', 107, H - 48);
  }
  if (state.message) {
    ctx.font = 'bold 34px Arial'; ctx.textAlign = 'center';
    const tw = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 96, tw, 52, 14); ctx.fill();
    ctx.fillStyle = '#ffe082'; ctx.fillText(state.message, W / 2, 133);
  }
  if (state.countdown !== null && state.countdown !== undefined) {
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = state.countdown === 0 ? '#69f0ae' : (3 - state.countdown > i ? '#ff5252' : 'rgba(255,255,255,0.25)');
      ctx.beginPath(); ctx.arc(W / 2 - 56 + i * 56, 196, 22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 76px Arial';
    ctx.fillText(state.countdown === 0 ? 'GO!' : String(state.countdown), W / 2, 300);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,4,20,0.72)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 64px Arial'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '20px Arial'; ctx.fillText('Press P to resume', W / 2, H / 2 + 42);
  }
  if (state.muted) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'left';
    ctx.fillText('MUTED (M)', 22, 104);
  }
}

export function drawTitle(ctx, state) {
  renderScene(ctx, state);
  drawPlayerKart(ctx, state);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(20,6,40,0.55)'); g.addColorStop(0.55, 'rgba(20,6,40,0.12)'); g.addColorStop(1, 'rgba(20,6,40,0.45)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px Arial';
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText('SUNSET KART', W / 2 + 4, 128);
  const tg = ctx.createLinearGradient(0, 44, 0, 132);
  tg.addColorStop(0, '#ffe082'); tg.addColorStop(0.6, '#ff9a5a'); tg.addColorStop(1, '#ff5252');
  ctx.fillStyle = tg; ctx.fillText('SUNSET KART', W / 2, 124);
  ctx.font = 'bold 44px Arial'; ctx.fillStyle = '#fff';
  ctx.fillText('G R A N D   P R I X', W / 2, 178);
  panel(ctx, W / 2 - 252, 202, 504, 96);
  ctx.font = '19px Arial'; ctx.fillStyle = '#eceff1';
  ctx.fillText('8 racers · 3 laps · items, coins & drift boosts', W / 2, 234);
  ctx.fillText('Arrows / WASD drive · SPACE item · SHIFT drift', W / 2, 262);
  ctx.fillText('P pause · M mute', W / 2, 288);
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    ctx.font = 'bold 30px Arial'; ctx.fillStyle = '#ffe082';
    ctx.fillText('PRESS ENTER TO START', W / 2, 352);
  }
}

export function drawFinish(ctx, state) {
  renderScene(ctx, state);
  drawPlayerKart(ctx, state);
  ctx.fillStyle = 'rgba(12,5,28,0.66)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 56px Arial';
  ctx.fillText('FINISH', W / 2, 84);
  const sorted = ranking(state.karts, trackLength);
  panel(ctx, W / 2 - 280, 108, 560, 356);
  sorted.forEach((k, i) => {
    const y = 152 + i * 40;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,213,79,0.22)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 262, y - 27, 524, 36, 8); ctx.fill();
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 23px Arial';
    ctx.fillText(`${i + 1}.`, W / 2 - 238, y);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(W / 2 - 196, y - 19, 30, 22, 5); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(k.name + (k.isPlayer ? ' (you)' : '') + (i === 0 ? '  🏆' : ''), W / 2 - 152, y);
    ctx.textAlign = 'right';
    ctx.fillText(k.finishTime ? fmtTime(k.finishTime) : 'DNF', W / 2 + 238, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe082'; ctx.font = 'bold 24px Arial';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', W / 2, 512);
}
