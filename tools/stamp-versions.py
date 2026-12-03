#!/usr/bin/env python3
"""Stamp every CSS/JS link in the site's HTML pages with ?v=<hash of the file's contents>.

Browsers and GitHub Pages cache these files for a while; a new ?v= makes them fetch the new
version right away, so a page never runs new HTML with an old stylesheet or script.
The hash only changes when the file changes. Run it before committing changes to assets/css or assets/js:

    python3 tools/stamp-versions.py
"""
import hashlib
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
REF = re.compile(r'((?:href|src)=")([^"?]*assets/(?:css|js)/[^"?]+)(?:\?v=[^"]*)?(")')


def version(html: pathlib.Path, url: str) -> str:
    asset = ROOT / url.lstrip('/') if url.startswith('/') else (html.parent / url).resolve()
    return hashlib.sha256(asset.read_bytes()).hexdigest()[:8]


changed = 0
for html in sorted(ROOT.rglob('*.html')):
    if any(part.startswith('.') for part in html.relative_to(ROOT).parts):
        continue  # skip .git, .claude and other hidden folders
    text = html.read_text(encoding='utf-8')
    stamped = REF.sub(lambda m: f'{m[1]}{m[2]}?v={version(html, m[2])}{m[3]}', text)
    if stamped != text:
        html.write_text(stamped, encoding='utf-8')
        changed += 1
        print('stamped', html.relative_to(ROOT))
print(f'{changed} page(s) updated' if changed else 'all versions are current')
