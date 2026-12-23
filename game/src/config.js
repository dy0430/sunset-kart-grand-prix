export const CONFIG = {
  width: 960,
  height: 540,
  segmentLength: 200,
  roadWidth: 2000,
  rumbleLength: 3,
  lanes: 3,
  cameraHeight: 1100,
  cameraDepth: 0.84,
  drawDistance: 70,
  centrifugal: 0.31,
  maxSpeed: 12000,
  totalLaps: 3
};

export const KART_NAMES = [
  'You',
  'Red Lightning',
  'Aqua Speed',
  'Thunder Blue',
  'Forest Green',
  'Golden Bolt',
  'Desert Flame',
  'Mystic Violet',
  'Rose Blast'
];

export const KART_COLORS = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#96CEB4',
  '#F7DC6F',
  '#E67E22',
  '#9B59B6',
  '#E91E63'
];

export const ITEM_DEFS = [
  {id:'pepper',name:'Turbo Pepper',color:'#ff5722'},
  {id:'comet',name:'Comet',color:'#ffd54f'},
  {id:'oil',name:'Oil Slick',color:'#37474f'},
  {id:'shield',name:'Bubble Shield',color:'#4fc3f7'}
];

export const ITEM_NAMES = new Map([
  ['pepper', 'Turbo Pepper'],
  ['comet', 'Comet'],
  ['oil', 'Oil Slick'],
  ['shield', 'Bubble Shield']
]);
