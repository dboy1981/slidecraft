# SlideCraft

**Zero-dependency AI presentation skill & OOXML engine.**  
Turn one structured `deck.json` (or an existing `.pptx`) into native editable **PowerPoint (`.pptx`)**, portable interactive **HTML (`.html`)**, full-bleed **PDF (`.pdf`)**, and a single-image **visual QA contact sheet (`.png`)** — with **zero `npm install`, zero Python, and zero FFmpeg**.

[中文文档](./README.zh-CN.md)

---

## Install via `npx`

### Option 1 — Direct `npx` from GitHub (no extra CLI required)

```bash
# Auto-detect installed agents (~/.agents, Claude Code, Codex, Cursor, Windsurf, OpenCode, Antigravity)
npx github:dboy1981/slidecraft

# Or install into the current project only (./.agents/skills/slidecraft)
npx github:dboy1981/slidecraft --project

# Or specify target agent(s) / custom directory
npx github:dboy1981/slidecraft --agent claude,codex
npx github:dboy1981/slidecraft --dir ./my-skills
```

### Option 2 — Vercel `skills` CLI

```bash
npx skills add dboy1981/slidecraft
```

Once installed, just ask your AI agent to create or redesign a presentation (e.g., *"Create a 10-slide Q4 product review PPT in the editorial theme"*).

---

## Why SlideCraft?

- **Pure Zero-Dependency OOXML Engine**: Hand-crafted `.pptx` writer & parser using only Node.js built-ins (`node:fs`, `node:zlib`, `node:path`). No broken Python environments, no `pptxgenjs` install failures, no FFmpeg.
- **Anti-Slop Art Direction Built In**: 9 curated visual themes (from corporate `business` / `tech` / `editorial` to non-corporate `diary` / `matcha_diary` / `pop_zine`) and 13 layouts (`bento`, `hero_stat`, `two_col`, `metrics`, `bars`, `table`, `cards`, `timeline`, `image`, etc.).
- **Mandatory Visual Self-Review Loop**: Renders a numbered contact sheet (`preview.png`) so the AI agent visually inspects every slide for overflow, whitespace balance, and layout rhythm before delivering the final `.pptx`.
- **Cross-Platform & Cross-Agent**: Works identically on macOS, Windows, and Linux across Claude Code, Codex, Cursor, Windsurf, Antigravity, OpenCode, Cindy, and any Open Agent Skills host.
- **Existing `.pptx` Inspection**: Parse any `.pptx` back into structured JSON + extracted media to redesign or migrate decks.

---

## Direct CLI Usage

You can also run the engine directly without installing the skill:

```bash
# List all 9 themes and 13 layouts
npx github:dboy1981/slidecraft themes

# Print a sample deck.json schema
npx github:dboy1981/slidecraft schema > deck.json

# Render a visual QA contact sheet (uses local Chrome/Chromium/Edge)
npx github:dboy1981/slidecraft preview deck.json -o preview.png

# Export editable .pptx, interactive .html, or vector .pdf
npx github:dboy1981/slidecraft render deck.json -o deck.pptx
npx github:dboy1981/slidecraft render deck.json -o deck.html
npx github:dboy1981/slidecraft render deck.json -o deck.pdf

# Parse an existing .pptx into structured JSON
npx github:dboy1981/slidecraft inspect old.pptx -o extracted.json --extract-media ./media
```

### Uninstall / Status

```bash
npx github:dboy1981/slidecraft status
npx github:dboy1981/slidecraft uninstall
```

---

## Requirements

- **Node.js 20+** (required for `.pptx`, `.html`, and `.pptx` inspection)
- **Google Chrome / Chromium / Microsoft Edge** (optional — only needed for `.png` contact-sheet preview and `.pdf` export; auto-detected on macOS/Windows/Linux, or set `SLIDECRAFT_CHROME` / `CHROME_PATH`)

---

## Development & Tests

```bash
npm test
```

## License

MIT
