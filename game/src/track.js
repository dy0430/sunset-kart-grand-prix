import { CONFIG } from './config.js';

const segments = [];

function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function easeInOut(a, b, n) {
  return a + (b - a) * n;
}

function easeIn(a, b, n) {
  return a + (b - a) * n * n;
}

function addSegment(curve, y) {
  const n = segments.length;
  const p1 = {
    world: { x: 0, y: lastY(), z: n * CONFIG.segmentLength },
    camera: {},
    screen: {}
  };
  const p2 = {
    world: { x: 0, y: y, z: (n + 1) * CONFIG.segmentLength },
    camera: {},
    screen: {}
  };
  segments.push({
    index: n,
    curve,
    p1,
    p2,
    sprites: [],
    itemBox: false,
    coin: false,
    looped: false,
    fog: 0,
    clip: 0,
    colorBand: Math.floor(n / CONFIG.rumbleLength) % 2
  });
}

function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY();
  const endY = startY + y * CONFIG.segmentLength;
  const total = enter + hold + leave;
  
  for (let n = 0; n < enter; n++) {
    addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  
  for (let n = 0; n < hold; n++) {
    addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  }
  
  for (let n = 0; n < leave; n++) {
    addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

addRoad(25, 25, 25, 0, 0);
addRoad(40, 40, 40, 2, 10);
addRoad(30, 30, 30, -3, -5);
addRoad(50, 50, 50, 4, 20);
addRoad(30, 30, 30, 0, -15);
addRoad(40, 40, 40, -4, 5);
addRoad(35, 35, 35, 3, -10);
addRoad(45, 45, 45, -2, 0);
addRoad(30, 30, 30, 5, 15);
addRoad(40, 40, 40, -5, -20);
addRoad(50, 50, 50, 2, 5);
addRoad(30, 30, 30, 0, 0);

const trackLength = segments.length * CONFIG.segmentLength;

for (let i = segments.length - 25; i < segments.length; i++) {
  if (i >= 0 && i < segments.length) {
    segments[i].p2.world.y = 0;
    if (i + 1 < segments.length) segments[i + 1].p1.world.y = 0;
  }
}

if (segments.length > 0) {
  segments[0].p1.world.y = 0;
}

function decorate() {
  const kinds = ['tree', 'lamp', 'sign', 'rock', 'tree', 'grandstand'];
  for (let i = 0; i < segments.length; i++) {
    if (i % 6 === 0) {
      const kind = kinds[i % 6];
      segments[i].sprites.push({ kind, offset: -2.2 });
    } else if (i % 6 === 3) {
      const kind = kinds[i % 6];
      segments[i].sprites.push({ kind, offset: 2.2 });
    }
    if (i % 45 === 20) {
      segments[i].itemBox = true;
    }
    if (i % 17 === 8 && !segments[i].itemBox) {
      segments[i].coin = true;
    }
  }
}

decorate();

export function findSegment(z) {
  return segments[Math.floor(z / CONFIG.segmentLength) % segments.length];
}

export function segmentAt(index) {
  return segments[index % segments.length];
}

export { segments, trackLength };
export default { segments, trackLength };
