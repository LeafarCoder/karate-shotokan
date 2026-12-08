import assert from 'node:assert/strict';
import { handlePlaybackKey } from '../public/js/playback-keys.js';
import { CONTROL_SHORTCUTS, handleControlShortcut } from '../public/js/control-shortcuts.js';

const keys = CONTROL_SHORTCUTS.filter((binding) => !binding.native).map((binding) => binding.key);
assert.equal(new Set(keys).size, keys.length, 'shortcut keys must be distinct');
function controlKey(key, overrides = {}, options = {}) {
  const calls = [];
  handleControlShortcut(
    { key, target: { tagName: 'BODY' }, preventDefault: () => calls.push('prevent'), ...overrides },
    {
      blocked: false,
      activate: (binding) => calls.push(binding.selector),
      ...options,
    },
  );
  return calls;
}
for (const binding of CONTROL_SHORTCUTS.filter((binding) => !binding.native)) {
  assert.deepEqual(controlKey(binding.key), ['prevent', binding.selector]);
  assert.deepEqual(controlKey(binding.key, {}, { blocked: true }), []);
  for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA'])
    assert.deepEqual(controlKey(binding.key, { target: { tagName } }), []);
  for (const flag of [
    'ctrlKey',
    'metaKey',
    'altKey',
    'shiftKey',
    'repeat',
    'isComposing',
    'defaultPrevented',
  ])
    assert.deepEqual(controlKey(binding.key, { [flag]: true }), []);
}
assert.deepEqual(controlKey(' ', { code: 'Space' }), [], 'Space belongs to playback handler');
assert.deepEqual(controlKey('ArrowRight'), [], 'arrows keep kata navigation');
assert.deepEqual(controlKey('a', { target: { isContentEditable: true } }), []);
assert.deepEqual(controlKey('a', { target: { closest: () => ({}) } }), []);

function dispatch(overrides = {}, mode = 'kihon') {
  const calls = [];
  const event = {
    key: ' ',
    code: 'Space',
    target: { tagName: 'BODY' },
    preventDefault: () => calls.push('prevent'),
    ...overrides,
  };
  handlePlaybackKey(event, {
    mode,
    toggle: () => calls.push('toggle'),
    previous: () => calls.push('previous'),
    next: () => calls.push('next'),
  });
  return calls;
}
for (const mode of ['kihon', 'kata']) {
  assert.deepEqual(dispatch({}, mode), ['prevent', 'toggle']);
  assert.deepEqual(dispatch({ target: { tagName: 'BUTTON' } }, mode), ['prevent', 'toggle']);
  assert.deepEqual(dispatch({ repeat: true }, mode), ['prevent']);
  for (const tagName of ['INPUT', 'SELECT', 'TEXTAREA']) {
    assert.deepEqual(dispatch({ target: { tagName } }, mode), []);
  }
  assert.deepEqual(dispatch({ target: { tagName: 'DIV', isContentEditable: true } }, mode), []);
  for (const modifier of ['altKey', 'metaKey', 'ctrlKey', 'shiftKey']) {
    assert.deepEqual(dispatch({ [modifier]: true }, mode), []);
  }
}
assert.deepEqual(
  dispatch({ target: { tagName: 'BUTTON', closest: () => ({}) } }),
  [],
  'walkthrough buttons keep native Space activation',
);
assert.deepEqual(dispatch({ key: 'ArrowRight', code: 'ArrowRight' }, 'kata'), ['prevent', 'next']);
assert.deepEqual(dispatch({ key: 'ArrowLeft', code: 'ArrowLeft' }, 'kata'), [
  'prevent',
  'previous',
]);
assert.deepEqual(dispatch({ key: 'ArrowRight', code: 'ArrowRight' }), []);
console.log(
  'Playback shortcuts passed: Kihon/Kata, focused buttons, held keys, editing, modifiers, navigation.',
);
