import { SIDE } from './data/techniques.js';
import { LV } from './core/techniques.js';

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function kihonName(technique, { side, lv }, { side: showSide, height }) {
  const parts = [];
  if (showSide && technique.base) parts.push(SIDE[side]);
  const level = LV[technique.levels.length === 1 ? technique.levels[0] : lv];
  // Gedan-barai is a technique name; do not duplicate or strip its "gedan".
  if (height && technique.levels.length && !/^(?:Jōdan|Chūdan|Gedan)[ -]/i.test(technique.rom))
    parts.push(level);
  parts.push(technique);
  return {
    nm: capitalise(parts.map((part) => part.rom).join(' ')),
    kj: parts.map((part) => part.kj).join(''),
    kana: parts.map((part) => part.kana).join(' '),
  };
}

export function kataName(info, { side, height }) {
  let { rom, kj, kana } = info;
  if (!side) {
    rom = rom.replace(/^(?:Hidari|Migi)\s+/i, '');
    kj = kj.replace(/^[左右]/u, '');
    kana = kana.replace(/^(?:ひだり|みぎ)\s+/u, '');
  }
  if (!height) {
    const level = /^(?:(?:Hidari|Migi)\s+)?(Jōdan|Chūdan|Gedan)\s+/i.exec(rom);
    if (level) {
      rom = rom.replace(/\b(?:Jōdan|Chūdan|Gedan)\s+/i, '');
      // Keep the side prefix when only height is omitted.
      kj = kj.replace(/^([左右]?)(?:上段|中段|下段)/u, '$1');
      kana = kana.replace(/^((?:(?:ひだり|みぎ)\s+)?)(?:じょうだん|ちゅうだん|げだん)\s+/u, '$1');
    }
  }
  return { nm: capitalise(rom), kj, kana };
}
