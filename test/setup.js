// Setup JSDOM environment for testing
const { JSDOM } = require('jsdom');

defaultConfig = '<!DOCTYPE html><html><body><canvas id="game"></canvas></body></html>';
const dom = new JSDOM(defaultConfig);
global.window = dom.window;
global.document = dom.window.document;
// Stub canvas.getContext with necessary methods used in game.js draw
const canvas = document.getElementById('game');
canvas.getContext = () => ({
  clearRect: () => {},
  fillRect: () => {},
  save: () => {},
  restore: () => {},
  beginPath: () => {},
  roundRect: () => {},
  arc: () => {},
  fill: () => {},
  stroke: () => {},
  fillText: () => {},
  strokeStyle: '',
  lineWidth: 0,
  fillStyle: ''
});
// Provide Audio stub
class AudioStub {
  constructor() { this.currentTime = 0; this.duration = 1; this.paused = true; this.ended = false; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener() {}
}
global.Audio = AudioStub;

// Mock alert and window.close
global.alert = () => {};
global.window.close = () => {};
