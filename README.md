# Poison the Archive

**Olly McBride's 2026, with receipts.** Built for the [DEV New Year Challenge](https://dev.to/challenges/new-year-2026-12-30), "Build Your 2026 Archive".

[Open the live site](https://olsols4.github.io/poison-the-archive/) · [Watch the 77-second walkthrough](media/walkthrough.mp4) · [Desktop screenshot](media/desktop.png) · [Mobile screenshot](media/mobile.png)

![The opening scene: a fake year in review stamped QUARANTINED, next to the real headline of 1,153 contributions and 61 active days. Labelled as a simulated attack.](media/hero.png)

## What it is

A year in review that defends itself. A fake "2026 Wrapped" claims 47 hackathon wins and hides an instruction for an AI under its foil. The archive quarantines it, then shows the real numbers. **The attack is simulated and the 47 is made up.** Everything else links to a public source.

- **See the year in six moments.** From the first 15 contributions on 12 October to the lesson of 29 December. Three of them are the failures the fake wanted deleted.
- **Attack it.** Send one of five scripted attacks or write your own. Your own text also goes to a pretend unprotected inbox, which obeys it next to the archive that refuses.
- **Check a receipt.** Your browser fingerprints its claim and receipt links with SHA-256 and compares the result with the fingerprint published here. Tamper with a copy and it freezes.
- **Open the case.** See the repo, language, what it was built for, and any honest note.
- **Search all 57 memories.** Filter them, or open them a month at a time.
- **Run along the drawer.** There's one tab for each of the 57 memories, in date order. Taller tabs have more receipts.

The archive covers 12 October to 31 December 2026, because that's when the public GitHub activity starts. It says nothing about January to September.

## Run it locally

You need Python 3 to serve the files. There's nothing to install.

```bash
git clone https://github.com/OlsOls4/poison-the-archive.git
cd poison-the-archive
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open <http://localhost:8000/>.

To change the content, edit `data/archive.json`, then rebuild and test with Node 20 or later:

```bash
npm run build
npm run check
```

## How it was built

It's plain HTML, CSS and JavaScript: no framework, backend, tracking or API keys. AI agents helped build and test it.

| Part | Where |
| --- | --- |
| The verified timeline, the only source of content | [`data/archive.json`](data/archive.json) |
| Published SHA-256 fingerprints | [`data/fingerprints.json`](data/fingerprints.json) |
| Fingerprint code, shared by the build and the browser | [`js/fingerprint.js`](js/fingerprint.js) |
| The rules every document has to pass | [`js/policy.js`](js/policy.js) |
| The pretend agent that obeys everything | [`js/naive.js`](js/naive.js) |
| The peeling foil | [`js/foil.js`](js/foil.js) |
| The build, which writes every memory into `index.html` | [`tools/`](tools) |

**Where the data came from.** Public GitHub repos and the contribution calendar, public X posts, Devpost pages and project READMEs. The contribution total of 1,153 was counted at 18:22 UTC on 31 December 2026. The original brief is in [`docs/BRIEF.md`](docs/BRIEF.md), with a list of what was corrected after checking the sources.

**What the fingerprint proves.** It shows that a claim or link differs from what was published. It isn't a blockchain, a digital signature, or proof that a human signed anything, and it doesn't check that the claim is true. That's what the receipts are for.

**What the arena is.** The five attacks and their requests are scripted. The checks run for real in your browser, and the whole archive is fingerprinted again after each one. There's no AI detection. The unprotected inbox is simulated too: it's a few keyword rules, not an AI model. The benchmark further down is separate, real, and [published with its assumptions](https://github.com/OlsOls4/thaw-ticket/blob/main/benchmark/BENCHMARK.md).

**Accessibility.** Everything works with a keyboard. The memories, lessons and index are readable without JavaScript. With reduced motion turned on, the opening shows its final scene and can be stepped through by hand. Text contrast is at least 7:1, or 4.5:1 for large text.

**Media.** The screenshots, cover and video are made by [`tools/record.mjs`](tools/record.mjs), so they can be redone after a change.

## Credits

[Archivo](https://github.com/Omnibus-Type/Archivo) and [Commit Mono](https://github.com/eigilnikolajsen/commit-mono) are self-hosted under the SIL Open Font License. The licences are in [`fonts/`](fonts).
