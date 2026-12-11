# karate.dev research and Embusen integration

Inspected on 11 December 2026: the homepage and all six linked learning sections.
The five new Heian videos have now been visually reviewed using end-to-end
overview sheets and finer phase sampling. All 117 counted movements have a new
source anchor, with 148 added snapshots in total. The other 21 kata links were
checked directly for YouTube availability, titles and uploaders; they remain
reference-only and were not visually reviewed. See the dedicated reports below.

## Findings and decisions

| Source                                     | Material found                                                    | Application to Embusen                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| [Japanese terms](https://karate.dev/terms) | 356 entries in 15 categories                                      | Curate Shotokan terms, add Japanese script and original European Portuguese explanations, and accept spelling variants. |
| [Practice](https://karate.dev/practice)    | 16 videos: five kihon, six technique, three kumite, two etiquette | Add an attributed library with category filtering and links from relevant technique explanations.                       |
| [Kata](https://karate.dev/kata)            | 26 linked demonstrations, including five Heian                    | Add supplementary Heian links and preserve the wider inventory for future research.                                     |
| [Class](https://karate.dev/class)          | Commands, counting and dojo precepts                              | Add a short dojo reference, cross-checked against SKIF and ISKF.                                                        |
| [Ranks](https://karate.dev/ranks)          | One example of kyū/dan progression                                | Explain the numbering without treating one belt chart as universal.                                                     |
| [Reference](https://karate.dev/reference)  | Twelve stances, eight punches, masters and organisations          | Compare coverage and verify technical and biographical claims independently.                                            |

The useful product pattern is the separation of searchable vocabulary, practice
material and kata references. Our 3D player already adds camera control, counted
navigation and per-movement galleries. A study library complements those features
and opens in a separate tab from the explanation panel, preserving the current
training session.

## Implemented locally

- `public/library.html`: 207 searchable Japanese terms, 24 practice video links,
  all 26 kata grouped by family, and dojo notes using the existing visual style.
- The terms now distinguish the foot and hip meanings of koshi, elbow empi from
  the kata Enpi, and related guards and stepping actions. European Portuguese
  explanations, Japanese writing, search aliases and numerical counting order
  are covered by dedicated checks. New terms do not claim recorded audio.
- Eight additional practice demonstrations were visually sampled. Durations and
  direct YouTube metadata were checked for all 24. Relevant vocabulary links and
  existing technique associations help connect practice with study.
- The kata menu opens six groups: Heian, Tekki, Bassai, Kankū, Gojūshiho and
  Outros kata. Five entries are labelled **Animação 3D**; the other 21 open their
  specific reference page in another tab, pausing the current demonstration.
  Reference-only kata never enter the animation core or silently become Shodan.
- The study page links each animated Heian back to the correct 3D kata. Its
  deep links and browser history also support reference-only selection.
- 148 new Heian snapshots are integrated under **Colorado Karate Club** in each
  movement gallery. The collection now has 953 snapshots from 26 videos, covering
  all 117 application counts. Existing source selections and animation poses
  were preserved.
- The library and catalogue work offline once the shell cache completes; external
  videos, full research files and on-demand reference images need internet.

The reports retain evidence, provenance, scope and remaining limitations:

- [Heian video review and snapshot mapping](karate-dev-heian-review.md)
- [European Portuguese and Japanese terminology](japanese-study-review.md)
- [Practice video expansion](practice-library-review.md)
- [Non-Heian link and metadata verification](non-heian-reference-check.md)

## Five additional Heian references

All five are credited by karate.dev to Colorado Karate Club:

| Kata   | Supplementary reference                                |
| ------ | ------------------------------------------------------ |
| Shodan | [YouTube](https://www.youtube.com/watch?v=oqhVPnPTHUQ) |
| Nidan  | [YouTube](https://www.youtube.com/watch?v=c8rva21Qda0) |
| Sandan | [YouTube](https://www.youtube.com/watch?v=6f3gfs206zI) |
| Yondan | [YouTube](https://www.youtube.com/watch?v=qosspLJ8fW4) |
| Godan  | [YouTube](https://www.youtube.com/watch?v=BPMrhvUStwA) |

These IDs were absent from the existing `references/kata/*/manifest.json`
collections when inspected. Each is now source **KD** in the research and in-app collections, with one
visually mapped main reference per application count and selected extra phases.
These are illustrative comparisons, not calibrated motion capture. Animation
choreography and timing were not changed by this integration.

## Source quality and exclusions

The terms page mixes karate with judo throws, groundwork and weapons. Examples
requiring spelling review include `Necho ashi dachi`, `Kitskay`, `Haitto` and
`Denzook`. Our `neko-ashi-dachi` spelling is preserved; ambiguous entries are
omitted. The source's historical-era gloss for Heian is not used as the kata
definition. Our existing explanation of the kata name remains in place.

The glossary and reference page label hangetsu-dachi differently. This reinforces
the need to check each entry. Terms already defined in Embusen reuse the existing
definition. Uchi-hachiji-dachi, tate-zuki and kagi-zuki are vocabulary additions,
not unreviewed animations. Technique descriptions and body mechanics need
instructor review when expanded.

The rank page begins at 10th kyū, whereas the
[JKA FAQ](https://www.jka.or.jp/en/faq-en/) describes entry at 9th kyū. Our notes
explain organisation-specific progression and distinguish a Heian level name
from an awarded dan rank. Instructor affiliations on the reference page should
also be checked against the relevant organisation before adding biographies.

## Reuse boundary

No explicit open licence or public source repository was found in the inspected
navigation/footer or focused search. That does not establish that none exists.
For this update, reuse consists of external links, factual terminology and our
own explanations and interface. Attribution names karate.dev as the discovery
source and retains its performer credit. The first library update copied no media. This follow-up adds the explicitly
requested, attributed Heian snapshots; they remain the creator’s work. Full video
files stay in ignored local research storage and are not deployed. Site code,
prose and transcripts were not copied.

Before adding downloaded clips, frames, translations of substantial passages or
other redistributed media, check the specific creator's licence or obtain their
permission. Attribution alone does not establish permission. A licence on the
website would not necessarily cover third-party videos it embeds.

## Useful next work

1. Turn source comparisons into a reviewed correction queue. Distinguish genuine
   choreography errors from different instructors' conventions; in particular,
   preserve the documented Godan count-11 hand difference rather than silently
   replacing the app's action from a single video.
2. Add short, instructor-reviewed practice routines with repetitions, rest and
   level. A video's title or duration does not establish a complete routine.
3. Add recorded pronunciation for the new vocabulary before exposing it as spoken
   tooltips. The present expansion deliberately provides written readings.
4. Add favourites or a small study-progress list for kata, terms and practice
   references. This would help users return to their chosen material.
5. Keep periodic link checking as a maintenance task when requested. All 26 kata
   links and 24 practice links were available during this review; availability
   can change.

## Independent checks

- [SKA vocabulary](https://sandiego.ska.org/shotokan-vocabulary/): common class
  vocabulary, kicks and counting.
- [SKIF class guidance](https://www.skifworld.com/SKIF-Important-Points.php):
  commands and differences between opening and closing rituals.
- [JKA FAQ](https://www.jka.or.jp/en/faq-en/): training structure and grades.
- [ISKF Dōjō kun](https://www.iskf.com/dojokun.html): dojo precepts.

`npm test` includes the shared library, terminology, practice and kata-catalogue
checks. `npm run test:references` validates all 953 snapshot assets, native source
identity, per-count coverage and source-consistent selection.
`node tools/check-pwa.mjs` verifies offline routes including the library and
query-string navigation. The normal syntax, formatting and animation checks
remain applicable. Browser verification covers desktop and 390-pixel phone
layouts, search/no-results, pagination, category filters and technique links.
