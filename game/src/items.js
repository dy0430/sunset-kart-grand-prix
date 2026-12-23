import { ITEM_DEFS } from './config.js';

export function rollItem(position, rng = Math.random) {
  let weights;
  if (position <= 2) {
    weights = [1, 2, 3, 2];
  } else if (position <= 5) {
    weights = [3, 2, 2, 2];
  } else {
    weights = [5, 3, 1, 1];
  }
  const itemIds = ['pepper', 'comet', 'oil', 'shield'];
  let totalWeight = weights.reduce((a, b) => a + b, 0);
  let rand = rng() * totalWeight;
  for (let i = 0; i < itemIds.length; i++) {
    rand -= weights[i];
    if (rand <= 0) {
      return { ...ITEM_DEFS[i] };
    }
  }
  return { ...ITEM_DEFS[0] };
}

export function itemById(id) {
  return ITEM_DEFS.find(item => item.id === id);
}