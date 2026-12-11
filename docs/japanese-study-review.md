# Japanese terminology and European Portuguese review

Reviewed on 11 December 2026. The study library grows from 151 to **207 distinct
entries**: 95 existing named glossary/technique entries, 102 separately authored
study terms and ten counting entries. This pass adds 56 study entries and revises
several existing study explanations. It does not add animations or recorded speech.

## Scope and language

The additions focus on the five Heian, relevant kihon/practice vocabulary,
footwork, forms of kumite and dojo etiquette. They do not import weapons,
groundwork or an association-specific grading syllabus. The definitions are
original short explanations in European Portuguese, using terms such as
**anca, antebraço, pulso, pontapé, deslocação, contra-ataque, cinto** and
**fato de karaté**. Japanese names, kanji and kana remain separate from the
Portuguese approximation of pronunciation.

New categories distinguish **Deslocações** and **Formas de kumite**. Counting
displays in numerical order when that category is selected, rather than starting
alphabetically with Go. Search ignores accents, macrons and punctuation, accepts
common spelling variants and rejects punctuation-only queries instead of showing
every entry.

## Corrections and distinctions

| Term               | Decision                                                                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Koshi / jōsokutei  | The player's historical `koshi` entry has 上足底 / じょうそくてい and describes the ball of the foot. The study list now displays **Jōsokutei (koshi do pé)**, preserving the existing key and definition. A distinct **Koshi (anca)** entry has 腰 / こし, as used in koshi-gamae. Searching koshi can find both. |
| Empi / Enpi        | **Empi**, 猿臂, remains the elbow term. **Enpi (kata)**, 燕飛, names the Shotokan kata. Alternate romanisation does not merge their meanings.                                                                                                                                                                      |
| Teishō / shōtei    | 底掌 / ていしょう remains the displayed form. 掌底 / しょうてい is searchable as a related spelling/reading. Both refer here to the heel of the palm.                                                                                                                                                              |
| Ryōken koshi-gamae | Both fists at the indicated hip, distinguished from **Ryōken ryōkoshi-gamae**, one fist at each hip. This matters when comparing preparations in Nidan/Yondan with Sandan.                                                                                                                                         |
| Sen no sen         | The explanation describes initiative at the start of the opponent's attack, rather than suggesting an unqualified attack before an opponent acts.                                                                                                                                                                  |
| Fumikomi           | Describes the firm stepping action and explains that fumikomi-geri is a stamping kick. It does not label every step as a kick.                                                                                                                                                                                     |
| Karategi           | Uses “fato de karaté” rather than the ambiguous “fato de treino”. Gi and dōgi remain search aliases.                                                                                                                                                                                                               |
| Ippon kumite       | The broad term is distinguished from the specifically arranged **Kihon ippon kumite** and freer **Jiyū ippon kumite**. Conditions remain the instructor's choice.                                                                                                                                                  |

Existing animated technique descriptions remain authoritative. In particular,
this review does not swap the app's uchi-uke/soto-uke convention based on a
multi-style source. The JKF glossary itself notes that these names can reverse
between schools. No new terms are inserted into the player's `GLOSS`, because
that glossary's interactive pronunciation requires a bundled audio recording.

## Heian and practice vocabulary added

The new entries include haiwan/haishu defenses, nagashi-uke, empi-uke, crossed
high/low blocks, palm-pressure actions, tate-shutō, tsuki-age, knee strikes,
backward elbow strikes, the two backfist arc names, hip guards, gyaku-hanmi and
mizu-nagare-gamae. They describe the vocabulary already encountered in the five
Heian without pretending all terminology is identical between associations.

Footwork entries distinguish tai-sabaki, unsoku, tenshin, ayumi-ashi, yori-ashi,
tsugi-ashi, suri-ashi and fumidashi. Ura-mawashi-geri and
ushiro-ura-mawashi-geri support the additional technique video references being
curated in the practice library. Body and etiquette entries clarify the words
needed to understand those explanations.

## Sources and how they were used

- [JKF Japanese glossary](https://www.jkf.ne.jp/karate-word/): primary federation
  source for Japanese script, anatomical terms, etiquette and the names of
  movement concepts. It covers several styles, so its stance measurements and
  block naming were not copied over the app's Shotokan definitions.
- [JKA of California terminology](https://www.jkakarate.com/terminology.html):
  checks on Shotokan defense, strike and kata vocabulary. Its occasional
  romanisation inconsistencies were not reproduced.
- [JKS Takapuna terminology](https://jkstakapuna.co.nz/terminology/) and
  [syllabus](https://jkstakapuna.co.nz/syllabus/): vocabulary cross-checks for
  kicks, defenses, footwork and kumite training formats; not a universal grading
  progression for this app.
- André Bertel's first-person Shotokan teaching notes for
  [Heian Nidan](https://andrebertel.blogspot.com/2022/01/heian-nidan.html),
  [Sandan](https://andrebertel.blogspot.com/2022/02/heian-sandan.html),
  [Yondan](https://andrebertel.blogspot.com/2025/06/heian-yondan.html) and
  [Godan](https://andrebertel.blogspot.com/2022/02/heian-godan.html): precise
  names for the existing Heian actions and guard distinctions. Individual
  applications are not presented as the only interpretation.
- [JKA training report](https://www.jka.or.jp/en/jka-news/philippinesgasshuku-2025-jka-nkk/):
  Japanese/English usage of gohon kumite, kihon ippon kumite and ura-mawashi-geri.
- [FNK-P definitions](https://www.fnkp.pt/definicoes/): Portuguese federation
  vocabulary for the practice, preserving our established European Portuguese
  house style instead of translating an English glossary word for word.
- [Hakuba anatomy/terminology](https://hakuba-karate.co.uk/karate-terminology/):
  additional confirmation of 腰 versus 上足底 and shared anatomical names.
  This is a Wadō dojo, so its style-specific techniques and stance instructions
  were not imported as Shotokan conventions.
- [JKA kata publications](https://www.jka.or.jp/jka-news/jka-15/) and the JKF
  glossary distinguish 燕飛, the kata, from the elbow technique's 猿臂.

These are source checks and independently authored explanations, not copied
glossary prose. Written pronunciation remains an approximation, not an audio
lesson or phonetic transcription. New entries should receive recordings and
instructor review before they are added to spoken tooltips.

## Validation

`node tools/check-study-terms.mjs` verifies the anatomical/homophone distinctions,
aliases, numerical counting order, punctuation handling and preservation of
existing technique descriptions and recorded glossary boundaries.
The existing study-library and glossary checks also pass.
