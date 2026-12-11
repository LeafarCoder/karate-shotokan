# Non-Heian kata reference check

Checked on 11 December 2026 against the 21 reference-only entries in
`public/js/data/kata-library.js` and the source inventory in
`references/karate-dev/catalog.json`.

**Result: all 21 URLs returned public YouTube metadata, and all 21 titles matched
the intended kata. No unavailable IDs or title mismatches were found.** Nineteen
videos are uploaded by Soon Pretorius - Karate; Tekki Shodan and Nijūshiho are
uploaded by Colorado Karate Club. These agree with the source-page credits,
while preserving the distinction between an uploader and a visually verified
performer identity.

| Kata          | Duration | Verified uploader       | Reference                                              |
| ------------- | -------: | ----------------------- | ------------------------------------------------------ |
| Tekki Shodan  |    460 s | Colorado Karate Club    | [YouTube](https://www.youtube.com/watch?v=VGTy_Cvjyts) |
| Tekki Nidan   |     71 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=7O8jN6lc250) |
| Tekki Sandan  |     64 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=U4CnF07ueGw) |
| Bassai Dai    |    160 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=3-YAC-DosqQ) |
| Bassai Sho    |    160 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=JS3lRK68bvI) |
| Kanku Dai     |    208 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=chdjFdrPPgw) |
| Kanku Sho     |    198 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=vQnidhH_xis) |
| Gojushiho Dai |    276 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=B7v6wi60GYw) |
| Gojushiho Sho |    269 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=pLR6Gz8zJVs) |
| Enpi          |    154 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=Z9-RIPkuh8I) |
| Sochin        |    176 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=u4TQvHAbXq4) |
| Meikyo        |    158 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=svP5eH-ciIY) |
| Ji'in         |    134 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=iIRTA7gf4eo) |
| Jion          |    167 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=HCPCqsosrOo) |
| Jitte         |    126 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=mBJkLdrO4wI) |
| Hangetsu      |    171 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=2_lMaSjwcyI) |
| Gankaku       |    184 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=OQqX0sqFkp8) |
| Chinte        |    173 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=Jviyvxq93uQ) |
| Nijushiho     |     66 s | Colorado Karate Club    | [YouTube](https://www.youtube.com/watch?v=YCwYb5RYYFg) |
| Unsu          |    202 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=MuVlLm8qMQI) |
| Wankan        |    120 s | Soon Pretorius - Karate | [YouTube](https://www.youtube.com/watch?v=GHA7p6RntTk) |

The check used read-only `yt-dlp` metadata extraction with three bounded parallel
requests, no full-video downloads, a 20-second socket timeout and one retry.
Matching ignored punctuation and macrons; the Enpi/Empi spelling variation is
accepted. No kata-name translations, instructor titles or competition credentials
were imported from the longer YouTube titles.

The compact raw result is preserved locally at
`artifacts/karate-dev/non-heian-metadata-check.json` (ignored by Git). It retains
each ID, title, uploader, channel URL, duration, public-availability response and
review scope. The 21 source IDs were also checked against the actual runtime
catalogue so the verification does not cover an obsolete inventory.

This confirms metadata/link availability at the check time. It does not guarantee
future or region-independent playback, validate every movement, establish a media
redistribution licence, or identify an instructor from visual evidence. These
entries remain external study references without 3D animations or extracted
movement snapshots. The separate five-Heian review covers the requested visual
and movement-reference work.
