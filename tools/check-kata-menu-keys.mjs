import assert from 'node:assert/strict';
import { handleKataMenuKey } from '../public/js/kata-menu-keys.js';

let focused,
  prevented,
  clicks = 0;
const tray = { hidden: true };
const buttons = Array.from({ length: 5 }, (_, i) => ({
  focus() {
    focused = this;
  },
  getAttribute() {
    return String(i === 2);
  },
}));
const trigger = {
  click() {
    tray.hidden = !tray.hidden;
    clicks++;
  },
  focus() {
    focused = this;
  },
};
function press(key, overrides = {}, state = {}) {
  prevented = false;
  handleKataMenuKey(
    {
      key,
      target: { tagName: 'BUTTON' },
      preventDefault() {
        prevented = true;
      },
      ...overrides,
    },
    { trigger, tray, buttons, active: focused, enabled: true, blocked: false, ...state },
  );
}
press('k');
assert.equal(focused, buttons[2], 'K opens on the selected kata');
assert.equal(clicks, 1);
press('ArrowDown');
assert.equal(focused, buttons[3]);
assert.equal(prevented, true, 'menu arrows prevent page scrolling');
press('ArrowUp');
assert.equal(focused, buttons[2]);
press('End');
press('ArrowDown');
assert.equal(focused, buttons[0], 'down wraps to the first option');
press('ArrowUp');
assert.equal(focused, buttons[4], 'up wraps to the last option');
press('Enter');
assert.equal(prevented, false, 'Enter retains native button selection');
assert.equal(clicks, 1, 'arrows only focus, without selecting a kata');
press('k', { repeat: true });
assert.equal(clicks, 1, 'holding K does not toggle the menu repeatedly');
press('k');
assert.equal(tray.hidden, true);
assert.equal(focused, trigger);
press('ArrowDown');
assert.equal(prevented, false, 'closed menu does not consume arrows');
for (const state of [{ enabled: false }, { blocked: true }]) {
  press('k', {}, state);
  assert.equal(tray.hidden, true);
}
for (const overrides of [
  { ctrlKey: true },
  { metaKey: true },
  { altKey: true },
  { shiftKey: true },
  { isComposing: true },
  { defaultPrevented: true },
  { target: { tagName: 'INPUT' } },
  { target: { isContentEditable: true } },
]) {
  press('k', overrides);
  assert.equal(tray.hidden, true, 'editing and modified keys remain untouched');
}
console.log(
  'Kata menu keys passed: K, focused selection, arrows, wrapping, native Enter and input guards.',
);
