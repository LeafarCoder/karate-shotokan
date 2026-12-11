// One stage effect for the kata declaration and the stronger kiai. A newer
// declaration replaces the previous one; its old timer must never hide it.
export function createStageCallout(
  element,
  { setTimer = setTimeout, clearTimer = clearTimeout } = {},
) {
  let timer;
  function clear() {
    clearTimer(timer);
    element.classList.remove('on');
  }
  function show(text, announcement, duration) {
    clearTimer(timer);
    element.textContent = text;
    element.classList.toggle('kata-announcement', announcement);
    element.classList.add('on');
    timer = setTimer(() => element.classList.remove('on'), duration);
  }
  return {
    clear,
    kata: (kanji) => show(kanji, true, 1900),
    kiai: () => show('気合', false, 1000),
  };
}
