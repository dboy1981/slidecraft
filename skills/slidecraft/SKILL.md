---
name: slidecraft
description: Create, redesign, or inspect presentations (.pptx, .html, .pdf, and visual QA contact sheets) using SlideCraft's zero-dependency Node.js engine and anti-slop art-director design system. Use whenever the user asks to make a PPT, PowerPoint, slide deck, pitch deck, QBR, work review, keynote, or convert/redesign an existing .pptx file.
---

# SlideCraft — Zero-Dependency PPT Art Director & Engine

SlideCraft turns one structured `deck.json` (or an existing `.pptx`) into:
- **`.png` Contact Sheet** — single-image full-deck grid with slide numbers for **mandatory visual self-review** before delivery.
- **`.pptx`** — native editable PowerPoint / Keynote / WPS deck (pure OOXML, soft shadows, pill badges, dark/light pacing, tables, embedded images, speaker notes).
- **`.html`** — portable single-file interactive browser presentation (arrow keys, presenter notes `N`, fullscreen `F`, print-to-PDF).
- **`.pdf`** — exact-aspect-ratio, zero-margin vector PDF (via headless Chrome/Edge).

Everything runs via the bundled zero-dependency Node.js CLI at `scripts/cli.mjs` inside this skill directory (resolve `<SKILL_DIR>` from the directory containing this `SKILL.md`). **No `npm install`, Python, or FFmpeg is required.**

---

## 1. CLI Quick Reference

```bash
# 1. Inspect available themes & layouts
node "<SKILL_DIR>/scripts/cli.mjs" themes

# 2. Generate contact sheet for mandatory visual QA
node "<SKILL_DIR>/scripts/cli.mjs" preview deck.json -o preview.png

# 3. Export final editable .pptx, interactive .html, and/or .pdf
node "<SKILL_DIR>/scripts/cli.mjs" render deck.json -o presentation.pptx
node "<SKILL_DIR>/scripts/cli.mjs" render deck.json -o presentation.html
node "<SKILL_DIR>/scripts/cli.mjs" render deck.json -o presentation.pdf

# 4. Inspect / parse an existing .pptx into editable deck.json (+ extract embedded media)
node "<SKILL_DIR>/scripts/cli.mjs" inspect existing.pptx -o deck.json --extract-media ./media
```

> Override options on `render` / `preview`: `--theme <name>`, `--aspect 16:9|16:10|4:3|9:16|1:1`, `--title "..."`, `--chrome <path>` (or env `SLIDECRAFT_CHROME` / `CHROME_PATH`). Pass `-` as input to read `deck.json` from stdin.

---

## 2. Anti-Slop Design System (How to Make Decks Look Designed, Never Generic)

Most AI decks look bad for five reasons: **walls of bullets, monotonous layouts, flat gray boxes, no visual focal point, and delivering without looking at the rendered slides.** Follow these rules:

### Rule 1 — Pick ONE Cohesive Visual Direction (60-30-10 Rule)
Choose a theme matching the audience (60% calm canvas, 30% elevated surface contrast, 10% single accent):

| Scenario | Theme | Vibe |
| --- | --- | --- |
| Executive QBR / Corporate Strategy / Board | `business` (`executive`) | Crisp alabaster + royal cobalt + midnight navy hero slides |
| Tech Product Launch / Engineering / AI | `tech` (`apple_dark`) | Pure obsidian + frosted zinc cards + luminous indigo/cyan |
| Consulting / Editorial / Annual Report | `editorial` (`editorial_pro`) | Warm ivory paper + deep emerald + charcoal contrast |
| Film / Pitch / Storyboard / Keynote | `cinema` (`dark` / `pitch`) | Theater night black + cinema gold + widescreen framing |
| Modern SaaS / Growth / Startup | `mint_modern` (`saas`) | Clean crisp white + forest pine + fresh emerald |
| Consumer Brand / Marketing / Creative | `terracotta` (`brand`) | Soft warm cream + burnt sienna + deep espresso hero |
| Personal Review / Work Diary / Lifestyle | `diary` (`scrapbook` / `pastel`) | Pastel lavender canvas, cream cards with offset shadows, washi tape, sticker tags, airy light covers |
| Warm Notebook / Education / Craft / Wellness | `matcha_diary` (`cream` / `notebook`) | Warm oat-cream paper, matcha green + apricot stickers, cozy light pacing |
| Indie Zine / Anime / Gaming / Youth / Portfolio | `pop_zine` (`zine` / `neo_brutal`) | Warm poster paper, crisp ink outlines, hard offset shadows, bright pop stickers |

> **Non-Corporate Craft Tips (`diary` / `matcha_diary` / `pop_zine`)**:
> - Set deck-level `"eyebrow": "2026 / WORK DIARY"` and `"footer": "Topic / 2026 Review"`.
> - On `two_col` cards, add `"tag"` to each column for tilted pastel sticker badges and `01 / 02 / 03` hairline rows.
> - Cover, section, and closing stay light and playful (`lightHero: true`); only set `"invert": true` when you want a dark accent beat.

### Rule 2 — Choreograph Visual Pacing (Never Repeat Layouts Back-to-Back)
- **Never put two identical layouts next to each other** (especially never `bullets` -> `bullets` -> `bullets`).
- **Use dark/light contrast beats**: `cover`, `section`, and `closing` use the theme's hero canvas automatically. On any high-impact content slide (core KPI, turning point, key quote), set `"invert": true`.
- **Recommended 8–10 Slide Rhythm**:
  1. `cover` (hero title + subtitle + optional bespoke visual)
  2. `bento` (asymmetric executive overview: 1 hero card + 2–3 supporting cards)
  3. `hero_stat` (one giant killer number like `128%` or `3.4x` + 2–4 crisp takeaways on the right)
  4. `bars` or `table` (ranked evidence or structured plan)
  5. `section` (chapter divider with oversized watermark number — resets visual fatigue)
  6. `two_col` (sharp Before/After, Plan vs Actual, or Problem vs Solution contrast)
  7. `cards` or `image` (visual proof, screenshots, case studies)
  8. `timeline` (3–5 crisp milestones / roadmap)
  9. `bullets` + `callout` (3–4 numbered action items + highlight callout)
  10. `closing` (final takeaway or Q&A + contact metadata)

### Rule 3 — Ruthless Copy Compression (One Takeaway Per Slide, >=35% Whitespace)
- **Conclusion headlines, not topic labels**: write `"Automation Cut Delivery Time by 55%"` instead of `"Background & Efficiency Analysis"`. Keep titles **<= 18 Chinese chars** (<= 9 English words).
- **Kill paragraphs**: turn prose into `{ "title": "Short Label", "text": "One crisp conclusion" }`.
- **Hard density caps**:
  - `bullets`: **3–4 items** ideal (max 5).
  - `hero_stat`: 1 giant focal value (`+128%`, `$1.8M`, `4.5d`) + 2–4 concise right-side points.
  - `bento`: 1 left hero card (`tag`, `value`, `title`, `text`, optional `image`) + 2–3 compact right cards.
  - `metrics`: 3–4 KPI cards + at most 1–2 bottom takeaway strips.
  - `table`: <= 5 columns x 6 rows (split dense tables across two slides).
  - `cards`: 3, 4, or 6 balanced cards; 1–2 short lines each.
  - `timeline`: 3–5 milestones.

### Rule 4 — Art-Direct Bespoke Images When Visuals Matter
If your agent environment includes an image generation tool, generate **1–3 cohesive, text-free visuals** for the `cover` right-hand frame, `bento` hero card, or `image` slide. Prompt for clean editorial/architectural/3D studio lighting matching the theme's exact palette, **strictly no text/letters/watermarks**, with generous negative space.

---

## 3. Mandatory Visual Self-Review Loop (Never Deliver Blind!)

Before handing a `.pptx` or `.pdf` to the user, ALWAYS run this 3-step loop:

1. **Draft `deck.json`** following the Anti-Slop rules above.
2. **Render Contact Sheet & Inspect With Your Own Eyes**:
   ```bash
   node "<SKILL_DIR>/scripts/cli.mjs" preview deck.json -o preview.png
   ```
   Open `preview.png` with your image-reading tool and check **every slide tile** against the 5-point Visual QA Rubric:
   - [ ] **No overflow or clipping**: every title, badge, card, and table cell fits comfortably.
   - [ ] **Balanced whitespace**: no cramped text walls and no awkward dead zones.
   - [ ] **Instant focal point**: the key message of each slide is clear within 2 seconds even at thumbnail scale.
   - [ ] **Layout & contrast rhythm**: no back-to-back identical layouts; section/invert slides punctuate the flow.
   - [ ] **Image harmony**: embedded images are sharp, properly framed, and color-matched.
3. **Iterate & Export Final Deliverables**:
   Fix any weak slide in `deck.json`, re-run `preview` if major layout edits were made, then export `.pptx` (and `.html` / `.pdf` if requested). If headless Chrome/Edge is not installed on the machine, inform the user that contact-sheet preview was skipped and still export `.pptx` and `.html` cleanly.

---

## 4. `deck.json` Schema Reference (13 Layouts)

Run `node "<SKILL_DIR>/scripts/cli.mjs" schema` to print a full working template, or follow this structure:

```json
{
  "title": "Q4 Growth Review & Q1 Plan",
  "author": "Product Team",
  "date": "2026-12",
  "eyebrow": "Q4 REVIEW",
  "footer": "Product Strategy · 2026",
  "theme": "business",
  "aspect": "16:9",
  "slides": [
    { "layout": "cover", "eyebrow": "Q4 REVIEW", "title": "Core KPI Reached 128%", "subtitle": "Automation drove speed and retention", "image": "cover.png" },
    { "layout": "bento", "eyebrow": "OVERVIEW", "title": "Four Pillars Moved Together", "bento": { "hero": { "tag": "TOP WIN", "value": "$1.8M", "title": "Record Revenue", "text": "Direct & partner channels both accelerated" }, "items": [{ "tag": "RETENTION", "value": "68.5%", "title": "Month-2 +6.2pt" }, { "tag": "SPEED", "value": "-55%", "title": "Cycle Cut in Half" }, { "tag": "NPS", "value": "74", "title": "Top Decile" }] } },
    { "layout": "hero_stat", "eyebrow": "EFFICIENCY", "title": "Turnaround Dropped to 4.5 Days", "stat": { "value": "-55%", "label": "End-to-End Cycle", "delta": "2.2x faster YoY", "context": "Structured templates removed rework" }, "bullets": [{ "title": "Single Source", "text": "One deck.json exports PPTX, HTML, and PDF" }, { "title": "Visual QA", "text": "Contact-sheet review cut layout bugs 60%" }] },
    { "layout": "section", "number": "02", "title": "Next Quarter Roadmap", "subtitle": "Scale quality without extra headcount" },
    { "layout": "closing", "title": "Thank You · Q&A", "meta": "team@example.com" }
  ]
}
```

- **All 13 layouts**: `cover`, `section`, `bento`, `hero_stat`, `bullets` (+ optional `callout` or `image`), `two_col`, `metrics`, `bars`, `table`, `cards`, `image`, `timeline`, `closing`.
- **Per-slide modifiers**: `invert: true|false`, `bg: "#..."`, `eyebrow`, `notes` (PowerPoint speaker notes + HTML presenter notes).
- **Redesigning an existing `.pptx`**: run `inspect existing.pptx -o raw.json --extract-media ./media`, reorganize the extracted content into clean SlideCraft layouts, preview with `preview`, then render the upgraded `.pptx`.
