const { closeAllMenus, showStartMenu, showPauseMenu, showScorePanel } = require('../src/game.js');
beforeEach(() => {
  // Reset DOM to only canvas element
  document.body.innerHTML = '<canvas id="game"></canvas>';
});

test('showStartMenu displays start menu', () => {
  showStartMenu(true);
  expect(document.getElementById('start-menu')).not.toBeNull();
});

test('showPauseMenu replaces start menu and displays pause menu', () => {
  showStartMenu(true);
  showPauseMenu();
  expect(document.getElementById('start-menu')).toBeNull();
  expect(document.getElementById('pause-menu-container')).not.toBeNull();
});

test('showScorePanel replaces other menus and displays score panel', () => {
  showStartMenu(true);
  showPauseMenu();
  showScorePanel(2000);
  expect(document.getElementById('start-menu')).toBeNull();
  expect(document.getElementById('pause-menu-container')).toBeNull();
  expect(document.getElementById('score-panel')).not.toBeNull();
});

test('closeAllMenus removes all menus', () => {
  showStartMenu(true);
  showPauseMenu();
  showScorePanel(3000);
  closeAllMenus();
  expect(document.getElementById('start-menu')).toBeNull();
  expect(document.getElementById('pause-menu-container')).toBeNull();
  expect(document.getElementById('score-panel')).toBeNull();
});
