# Factualism News publishing

The audit remains the original record. This directory is a separate news edition and does not admit or modify audit evidence. The page reads `editions.json`, newest first.

For a new bulletin, use only identified accepted candidates from full audit reports and check each spoken fact against the primary source. Report exactly what is confirmed; e.g. a regulator opened an investigation, not that the allegation is proven. Rejected or pending candidates, unsupported claims and recovered-only extracts must not enter. If there is no new confirmed story, do not publish.

Add a new edition with date in Australia/Sydney, audit and candidate identifiers, plain primary-source URLs, exact narrated text and an Old Trucker Girl MP3 under `audio/`. Generate from the exact intro, story paragraphs in order and outro, joined with two LF characters. Record SHA-256 hashes of that text and the actual MP3. Listen before publication; the hashes help detect drift after review, not prove what the recording says. Do not publish API credentials or expiring media links. To correct an earlier recording, prepend a new narrated edition with `corrects` containing the old edition ID. Keep the old transcript and show a link to the correction; the public player removes superseded audio from playback. 

Run `node --test tests/factualism-news.test.js`. The existing Pages deploy already runs this test suite. Nothing regenerates or spends credits when a visitor listens, changes speed or opens the archive. Recurring narration is not configured by this change.
