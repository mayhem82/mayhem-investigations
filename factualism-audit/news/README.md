# Factualism News

This production service publishes verified editorial editions and separate Macleay community notices. The full audit archive is unchanged. The test pilot is not a production edition.

Edit `editions.json` newest first. Use the Australia/Sydney date and stable edition ID. A written edition has `format: "text"`, with no audio fields. When generating or uploading approved narration of that same edition, keep its ID and exact script, change to `format: "audio"`, and add its verified duration, `audio/<edition-id>.mp3`, audio SHA-256 and transcript SHA-256. The transcript hash covers intro, each story text in order, and outro separated by two LF characters. Do not create a duplicate same-day entry just to add audio. The player never substitutes a different voice. Do not publish keys or signed media URLs.

Each audit story needs an explicitly accepted candidate from a full report, the precise confirmed finding and the original primary-source URLs included in that candidate block. A later correction uses the `corrects` list pointing to prior edition IDs, without overwriting the original transcript. A separate `community.json` entry needs a date, publisher, notice category and verified source links. Do not present community leads as audit findings, and do not import private Facebook content.

The programme guide is a proposed live schedule, not a running broadcast. Live delivery needs a separately configured stream host and permitted audio assets. Keep music distinct from news, and verify the correct source and permission before adding it.

Run `node --test tests/factualism-news.test.js`. The existing Pages deploy uses that test suite. List only genuine published editions in the production menu.

## Radio running order

10 am NSW: full bulletin, Read the Fine Print, community good news, Wielded Derangement, Upper Macleay events, Police, then SES. The two replays remain proposed. Preserve the original recording and transcript. Optional programme.radio lists the dated stories clip, interlude and notices clip with audio URL, duration and SHA-256. Split only at a verified boundary, without re-generating the voice. With no prepared split for a later edition, the uncut local recording still plays after the first song.


The four 30 November–3 December archive editions may use their explicitly assigned AI guest presenters; the texts stay unchanged. The daily voice remains Old Trucker Girl. Guest-presenter names appear on the station for those dated editions only.


## Standalone archive

The Factualism News Archive lives at `/mayhem-investigations/factualism-news-archive/`. It reads the same edition manifest and original assets. The station displays the latest seven NSW calendar dates, including today. The archive displays all earlier dates; existing station edition hashes remain valid.

When replacing a published local programme in `community.json`, preserve the existing published JSON (or at least its complete `programme` object inside a JSON object) in `programmes/YYYY-MM-DD.json`. Keep its linked audio in place. The archive uses that dated copy and never substitutes another date's community audio.
