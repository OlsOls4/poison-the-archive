# Poison the Archive

Olly McBride's 2026, with receipts. Entry for the DEV New Year Challenge (Build Your 2026 Archive). Build brief: docs/BRIEF.md

[GitHub Pages](https://olsols4.github.io/poison-the-archive/) · [Desktop](media/1440.png) · [Mobile](media/390.png) · [Captioned tour](media/tour.mp4)

![A simulated year-in-review document stamped QUARANTINED on the archive desk](media/preview.jpg)

## How it was built

Static HTML, CSS and JavaScript, with AI agents helping build and test the opener, memory cards and interactions. No backend, third-party scripts, analytics or API keys.

[The snapshot](data/archive.json) comes from [the supplied brief](docs/BRIEF.md). It covers public GitHub activity from 12 October through 31 December 2026 and includes linked X posts and project receipts. The five attacks are scripted, separate from the sourced Thaw Ticket benchmark.

Thaw uses WebCrypto SHA-256 over UTF-8 JSON for `[claim, receipts]` in source order. It compares a temporary copy against the loaded original, not against a trusted signature. It does not authenticate the author or fetch the linked pages. Receipts remain available without WebCrypto or JavaScript.

## Run locally

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open http://localhost:8000/. No dependencies or installation required. After changing the JSON, run `python3 build.py` to check receipt coverage and regenerate the static index and lessons. Commit the generated HTML too.

For GitHub Pages, publish the root of `main`.
