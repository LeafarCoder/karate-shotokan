import assert from 'node:assert/strict';
import { handleMenuKey } from '../public/js/menu-keys.js';
import { handlePlaybackKey } from '../public/js/playback-keys.js';
let focused,
  prevented,
  stopped,
  clicks = 0;
const items = Array.from({ length: 5 }, () => ({
  tagName: 'BUTTON',
  focus() {
    focused = this;
  },
  click() {
    clicks++;
  },
}));
function press(key, overrides = {}, state = {}) {
  prevented = stopped = false;
  handleMenuKey(
    {
      key,
      target: focused || { tagName: 'BODY' },
      preventDefault() {
        prevented = true;
      },
      stopPropagation() {
        stopped = true;
      },
      ...overrides,
    },
    { items, active: focused, ...state },
  );
}
press('ArrowDown');
assert.equal(focused, items[0], 'down enters the list without prior focus');
press('ArrowDown');
assert.equal(focused, items[1]);
assert.ok(prevented && stopped, 'menu navigation does not scroll or reach playback');
press('ArrowUp');
assert.equal(focused, items[0]);
press('ArrowUp');
assert.equal(focused, items[4], 'up wraps');
press('ArrowDown');
assert.equal(focused, items[0], 'down wraps');
assert.equal(clicks, 0, 'arrows never select automatically');
press('Enter');
assert.equal(clicks, 1, 'Enter explicitly activates the focused option');
assert.ok(prevented && stopped, 'native Enter cannot activate a second time');
press('Enter', { repeat: true });
assert.equal(clicks, 1, 'held Enter does not repeat selection');
press('End');
assert.equal(focused, items[4]);
press('Home');
assert.equal(focused, items[0]);
press('ArrowDown', {}, { enabled: false });
assert.equal(focused, items[1], 'hidden shortcut labels do not disable navigation');
items[1].tagName = 'INPUT';
items[1].type = 'checkbox';
press('Enter');
assert.equal(clicks, 2, 'Enter activates switches too');
press('ArrowDown');
assert.equal(focused, items[2], 'arrows can leave a switch');
items[2].tagName = 'INPUT';
items[2].type = 'range';
press('ArrowRight');
assert.ok(stopped && !prevented, 'ranges retain native adjustment without moving the kata');
press('ArrowDown');
assert.equal(focused, items[3], 'up/down move past ranges');
press(' ');
assert.ok(stopped && !prevented, 'Space remains local native activation');
const movement = {
  tagName: 'BUTTON',
  closest: (selector) => (selector === '#stepList' ? {} : null),
};
let resumed = false;
const movementSpace = {
  key: ' ',
  code: 'Space',
  target: movement,
  preventDefault: () => {
    prevented = true;
  },
  stopPropagation: () => {
    stopped = true;
  },
};
prevented = stopped = false;
handleMenuKey(movementSpace, { items: [movement], active: movement });
assert.ok(!stopped && !prevented, 'Space on a selected movement reaches playback');
handlePlaybackKey(movementSpace, {
  mode: 'kata',
  toggle: () => {
    resumed = true;
  },
});
assert.ok(resumed && prevented, 'Space resumes and suppresses native step reselection');
for (const override of [
  { ctrlKey: true },
  { metaKey: true },
  { altKey: true },
  { shiftKey: true },
  { isComposing: true },
  { defaultPrevented: true },
  { target: { tagName: 'INPUT', type: 'text' } },
  { target: { tagName: 'TEXTAREA' } },
  { target: { isContentEditable: true } },
]) {
  press('ArrowDown', override);
  assert.equal(focused, items[3], 'editing and modifier keys are not intercepted');
}
press('ArrowDown', {}, { blocked: true });
assert.equal(focused, items[3], 'walkthrough retains its controls');
press('ArrowDown', {}, { items: [] });
assert.equal(prevented, false, 'empty menus keep native scrolling');
console.log(
  'Menu keyboard checks passed: arrows, wrapping, explicit Enter, switches, ranges, input guards and hidden labels.',
);
