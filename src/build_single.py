#!/usr/bin/env python3
"""Inline CSS, JS, images and the pixel font into one portable HTML file."""
from pathlib import Path
import base64
import mimetypes

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / 'index.html'

# Explicit MIME types keep the generated single file byte-identical across
# operating systems (system mime databases differ for .woff2/.mp3).
MIME_TYPES = {
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
    '.woff2': 'font/woff2',
}

def data_uri(path: Path) -> str:
    mime = MIME_TYPES.get(path.suffix.lower())
    if not mime:
        mime = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"

html = (ROOT / 'index.html').read_text(encoding='utf-8')
css = (ROOT / 'styles.css').read_text(encoding='utf-8')
js = (ROOT / 'game.js').read_text(encoding='utf-8')

asset_files = [
    'orange.png', 'durian.png', 'orange-burst.png', 'orange-burst-vivid.png', 'splat-orange.png', 'durian-darts.png', 'splat-red.png',
    'audio/bgm.mp3', 'audio/failure.mp3', 'audio/victory-cheer.mp3', 'audio/orange-burst.mp3',
    'fonts/fusion-pixel-12px-proportional-zh_hans.woff2'
]
asset_files += [f'costumes/{p.name}' for p in sorted((ROOT / 'assets' / 'costumes').glob('*.webp'))]
asset_files += [f'hero/{p.name}' for p in sorted((ROOT / 'assets' / 'hero').glob('*.webp'))]
asset_files += [f'wardrobe/{p.name}' for p in sorted((ROOT / 'assets' / 'wardrobe').glob('*.webp'))]
asset_files.append('audio/home.mp3')
for rel in asset_files:
    path = ROOT / 'assets' / rel
    uri = data_uri(path)
    css = css.replace(f'url("assets/{rel}")', f'url("{uri}")')
    js = js.replace(f"'assets/{rel}'", f"'{uri}'")
    html = html.replace(f'"assets/{rel}"', f'"{uri}"')

css = css.replace('@font-face {', '@font-face {')
html = html.replace('  <link rel="preload" href="assets/fonts/fusion-pixel-12px-proportional-zh_hans.woff2" as="font" type="font/woff2" crossorigin>\n', '')
# Remove now-inlined relative references.
html = html.replace('<link rel="stylesheet" href="styles.css">', f'<style>\n{css}\n</style>')
html = html.replace('<script src="game.js"></script>', f'<script>\n{js}\n</script>')
OUT.write_text(html, encoding='utf-8')
print(f'Built {OUT} ({OUT.stat().st_size / 1024 / 1024:.2f} MB)')
