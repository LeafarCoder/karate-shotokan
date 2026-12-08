const KM = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  が: 'ga',
  ぎ: 'gui',
  ぐ: 'gu',
  げ: 'gue',
  ご: 'go',
  さ: 'sa',
  し: 'xi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  ざ: 'za',
  じ: 'dji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  た: 'ta',
  ち: 'tchi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  だ: 'da',
  ぢ: 'dji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ia',
  ゆ: 'iu',
  よ: 'io',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'ua',
  を: 'o',
};
const YO = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
// kana -> syllables a Portuguese speaker reads close to the Japanese sound
function phon(kana) {
  return kana
    .split(' ')
    .map((w) => {
      const out = [];
      let dbl = false;
      for (const c of w) {
        if (c === 'っ') {
          dbl = true;
          continue;
        }
        if (YO[c] && out.length) {
          const p = out.pop().replace(/i$/, '');
          out.push(p + (/(x|dj|tch)$/.test(p) ? '' : 'i') + YO[c]);
          continue;
        }
        if (c === 'ん') {
          if (out.length) out[out.length - 1] += 'n';
          else out.push('n');
          continue;
        }
        if (c === 'う' && out.length && /[ou]$/.test(out[out.length - 1])) {
          out[out.length - 1] = out[out.length - 1].replace(/o$/, 'ō').replace(/u$/, 'ū');
          continue;
        }
        const m = KM[c];
        if (!m) continue;
        if (dbl && out.length) {
          out[out.length - 1] += m[0];
          dbl = false;
        }
        out.push(m);
      }
      return out.join('-');
    })
    .join(' ');
}

export { phon };
