// Named forms are starting points for animation. Angles are in degrees.
// Positive spread goes toward the thumb on either hand. Omitted channels
// follow the rig's fitted open hand or fist, including during transitions.
const straight = { mcp: 2, pip: 2, dip: 2 };
const folded = { mcp: 75, pip: 92, dip: 48 };
const bent = { mcp: 6, pip: 86, dip: 58 };
const curved = { mcp: 12, pip: 64, dip: 43 };
const four = (pose) => ({ index: pose, middle: pose, ring: pose, pinky: pose });
export const HAND_FORMS = {
  shuto: { open: true },
  haishu: { open: true },
  seiken: { open: false },
  nukite: { open: true, middle: { mcp: 3, pip: 7, dip: 8 } },
  ipponNukite: {
    open: true,
    index: straight,
    middle: { ...folded, mcp: 65 },
    ring: folded,
    pinky: folded,
  },
  nihonNukite: {
    open: true,
    index: { ...straight, spread: 12 },
    middle: { ...straight, spread: 2 },
    ring: { ...folded, mcp: 55, spread: 0 },
    pinky: folded,
  },
  hiraken: { open: true, ...four(bent) },
  kumade: { open: true, ...four(curved), middle: { ...curved, spread: 2 } },
  spread: {
    open: true,
    index: { spread: 14 },
    middle: { spread: 4 },
    ring: { spread: -6 },
    pinky: { spread: -18 },
  },
};

export function handForm(gesture) {
  if (typeof gesture === 'string')
    return Object.hasOwn(HAND_FORMS, gesture) ? HAND_FORMS[gesture] : undefined;
  return gesture;
}
