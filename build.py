"""Run with Python 3 to regenerate the static fallback."""
import json, os
from pathlib import Path
from html import escape as e
from urllib.parse import urlparse
os.chdir(Path(__file__).parent)
d=json.loads(Path('data/archive.json').read_text())
mem=d['memories']
assert len(set(m['id'] for m in mem))==len(mem)
def link(url,title):
    assert url.startswith('https://')
    return f'<a href="{e(url)}">{e(title)}</a>'
def entry(m):
    assert m['receipts'], m['id']
    links=' '.join(link(u,urlparse(u).hostname) for u in m['receipts'])
    return f"""<li><time>{e(m['date'])}</time> <span>{e(m['title'])}</span> <span>{links}</span></li>"""
index='\n'.join(map(entry,mem))
lessons='\n'.join(f"""<blockquote>“{e(l['quote'])}” <cite>{link(l['source'],l['date']+' ↗')}</cite></blockquote>""" for l in d['lessons'])
p=d['profile']
Path('index.html').write_text(f"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Poison the Archive · Olly’s 2026, with receipts</title>
<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="hero.css"><link rel="stylesheet" href="cards.css">
<script type="module" src="app.js"></script></head>
<body><a class="skip" href="#index">Skip to archive index</a>
<nav aria-label="Archive"><a href="#intro">Olly / 2026</a><a href="#arena" hidden>Arena</a><a href="#memories" hidden>Memories</a><a href="#lessons">Lessons</a><a href="#index">Index</a></nav>
<main>
<section id="intro"><h1>Poison the Archive</h1><p>Olly’s 2026, with receipts · Public GitHub activity from 12 October to 31 December 2026.</p></section>
<section id="arena" hidden tabindex="-1"><h2>Attack Arena</h2>
<p>Send a simulated attack. These are scripted demonstrations, not live AI detection. The original memories never change.</p>
<div id="attacks"></div><div id="result" role="status" aria-live="polite" aria-atomic="true">Choose a document to test the archive.</div>
<div id="bench"></div></section>
<section id="memories" hidden><h2>Memory files</h2>
<p>My public GitHub activity starts on 12 October 2026. This archive runs through 31 December 2026. {link(d['stats']['source'],'GitHub snapshot ↗')}</p>
<div id="files"></div></section>
<section id="lessons"><h2>Lessons</h2>{lessons}</section>
<section id="index"><h2>Archive index</h2><ul>{index}</ul></section>
</main><footer>{link(p['github'],'GitHub OlsOls4')} · {link(p['x'],'X @OlsOls4')} · {link('https://github.com/OlsOls4/poison-the-archive','Source code')}
<p>Built with AI assistance. Attack documents are simulated. All memories link to public sources.</p></footer></body></html>""")
