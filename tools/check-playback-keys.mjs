import assert from 'node:assert/strict';
import { handlePlaybackKey } from '../public/js/playback-keys.js';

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
