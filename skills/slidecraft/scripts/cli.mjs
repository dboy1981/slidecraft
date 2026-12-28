#!/usr/bin/env node
// Self-contained zero-dependency CLI for the SlideCraft skill.
// Supports .pptx, .html, .png (contact sheet preview), .pdf (headless Chrome/Edge), and .pptx inspection.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  PPT_LAYOUTS,
  PPT_THEMES,
  buildPptxBuffer,
  normalizeDeck,
  parsePptxBuffer,
  renderDeckContactSheetHtml,
  renderDeckHtml
} from './pptx.mjs';

const SUPPORTED_OUT_EXTS = ['.pptx', '.html', '.htm', '.png', '.pdf'];

const THEME_NOTES = {
  business: 'Executive QBR / Corporate Strategy / Board (light alabaster + royal cobalt + dark navy hero)',
  tech: 'Tech Product Launch / Engineering / AI (pure obsidian + frosted zinc + indigo/cyan)',
  editorial: 'Consulting / Editorial / Annual Report (warm ivory paper + deep emerald + charcoal)',
  cinema: 'Film / Short-Drama Pitch / Storyboard (theater night black + cinema gold)',
  mint_modern: 'Modern SaaS / Growth / Startup (crisp white + forest pine + fresh emerald)',
  terracotta: 'Consumer Brand / Marketing / Creative (warm cream + burnt sienna + espresso)',
  diary: 'Personal Review / Work Diary / Lifestyle (pastel lavender + cream cards + washi tape & stickers)',
  matcha_diary: 'Warm Notebook / Education / Craft / Wellness (oat-cream paper + matcha green + apricot stickers)',
  pop_zine: 'Indie Zine / Anime / Gaming / Youth / Portfolio (poster paper + ink outlines + pop stickers)'
};

function candidateBinaryDirs({ platform = process.platform, home = os.homedir() } = {}) {
  if (platform === 'darwin') {
    return ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', path.join(home, '.local', 'bin')];
  }
  if (platform === 'win32') {
    return [path.join(home, 'scoop', 'shims'), 'C:\\ProgramData\\chocolatey\\bin'];
  }
  return ['/usr/local/bin', '/usr/bin', '/snap/bin', path.join(home, '.local', 'bin')];
}

function findInDirs(names, dirs, platform = process.platform) {
  const exts = platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of dirs) {
    if (!dir) continue;
    for (const name of names) {
      for (const ext of exts) {
        const full = path.join(dir, name.endsWith(ext) ? name : `${name}${ext}`);
        try {
          if (fs.statSync(full).isFile()) return full;
        } catch {}
      }
    }
  }
  return null;
}

export function findChrome({ platform = process.platform, env = process.env, home = os.homedir(), statSync = fs.statSync } = {}) {
  const isFile = p => {
    if (!p) return false;
    try { return statSync(p).isFile(); } catch { return false; }
  };

  for (const key of ['SLIDECRAFT_CHROME', 'CHROME_PATH', 'PUPPETEER_EXECUTABLE_PATH']) {
    const val = env[key];
    if (isFile(val)) return val;
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      path.join(home, 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
      path.join(home, 'Applications', 'Chromium.app', 'Contents', 'MacOS', 'Chromium')
    ];
    for (const c of candidates) {
      if (isFile(c)) return c;
    }
  } else if (platform === 'win32') {
    const pf = env.ProgramFiles || 'C:\\Program Files';
    const pf86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    const candidates = [
      path.win32.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.win32.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.win32.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.win32.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.win32.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.win32.join(local, 'Chromium', 'Application', 'chrome.exe')
    ];
    for (const c of candidates) {
      if (isFile(c)) return c;
    }
  }

  const pathDirs = (env.PATH || '').split(platform === 'win32' ? ';' : ':').filter(Boolean);
  const dirs = [...pathDirs, ...candidateBinaryDirs({ platform, home })];
  const exts = platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome', 'microsoft-edge', 'microsoft-edge-stable', 'msedge'];
  const joinFn = platform === 'win32' ? path.win32.join : path.join;
  for (const dir of dirs) {
    for (const name of names) {
      for (const ext of exts) {
        const full = joinFn(dir, name.endsWith(ext) ? name : `${name}${ext}`);
        if (isFile(full)) return full;
      }
    }
  }
  return null;
}

function runBinary(bin, args, { timeoutMs = 60_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      try { child.kill(); } catch {}
    }, timeoutMs);
    child.stdout.on('data', d => { stdout += d.toString(); });
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('error', err => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', code => {
      clearTimeout(timer);
      if (timedOut) {
        reject(new Error(`Browser timed out after ${timeoutMs}ms`));
      } else if (code !== 0) {
        reject(new Error(`Browser exited with code ${code}: ${(stderr || stdout).trim().slice(0, 400)}`));
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function normalizePathKey(p, platform = process.platform) {
  let resolved = path.resolve(p);
  try { resolved = fs.realpathSync.native(resolved); } catch {}
  return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function assertDistinctOutput(outPath, inputPaths) {
  const outKey = normalizePathKey(outPath);
  for (const inp of inputPaths) {
    if (inp && normalizePathKey(inp) === outKey) {
      throw new Error(`Refusing to overwrite input file: ${outPath}`);
    }
  }
}

function writeAtomic(outPath, data) {
  const dir = path.dirname(path.resolve(outPath));
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.${path.basename(outPath)}.${process.pid}.${Date.now()}.tmp`);
  try {
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, outPath);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch {}
    throw err;
  }
}

async function withTempDir(prefix, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`));
  try {
    return await fn(dir);
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  }
}

function collectDeckImageRefs(deck) {
  const refs = [];
  const push = v => {
    if (!v) return;
    const s = typeof v === 'object' ? (v.src || v.path) : v;
    if (typeof s === 'string' && s.trim() && !/^(data:|https?:)/i.test(s.trim())) refs.push(s.trim());
  };
  for (const s of (deck.slides || [])) {
    push(s.image);
    for (const it of (s.images || [])) push(it);
    for (const c of (s.cards || [])) push(c?.image);
    push(s.left?.image);
    push(s.right?.image);
    for (const col of (s.columns || [])) push(col?.image);
    push(s.bento?.hero?.image);
    for (const it of (s.bento?.items || [])) push(it?.image);
  }
  return refs;
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { buf += chunk; });
    process.stdin.on('end', () => resolve(buf));
    process.stdin.on('error', reject);
  });
}

async function loadInputDeck(inputArg, { theme, aspect, title } = {}) {
  const inputPaths = [];
  let baseDir = process.cwd();
  let rawDeck = null;
  let cleanupDir = null;

  if (inputArg === '-') {
    const raw = await readStdin();
    if (!raw.trim()) throw new Error('Empty JSON received from stdin');
    rawDeck = JSON.parse(raw);
  } else {
    const absInput = path.resolve(inputArg);
    if (!fs.existsSync(absInput)) {
      throw new Error(`Input file not found: ${absInput}`);
    }
    inputPaths.push(absInput);
    baseDir = path.dirname(absInput);
    const ext = path.extname(absInput).toLowerCase();
    if (ext === '.pptx') {
      cleanupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'slidecraft-in-'));
      rawDeck = parsePptxBuffer(fs.readFileSync(absInput), { extractMediaDir: cleanupDir });
    } else {
      rawDeck = JSON.parse(fs.readFileSync(absInput, 'utf8'));
    }
  }

  const merged = {
    ...rawDeck,
    ...(theme ? { theme } : {}),
    ...(aspect ? { aspect } : {}),
    ...(title ? { title } : {})
  };
  const deck = normalizeDeck(merged);
  const resolveImage = (imgStr, dir) => {
    if (!imgStr) return imgStr;
    if (path.isAbsolute(imgStr)) return imgStr;
    const primary = path.resolve(dir || baseDir, imgStr);
    if (fs.existsSync(primary)) return primary;
    const cwdCandidate = path.resolve(process.cwd(), imgStr);
    return fs.existsSync(cwdCandidate) ? cwdCandidate : primary;
  };
  for (const ref of collectDeckImageRefs(deck)) {
    inputPaths.push(resolveImage(ref, baseDir));
  }

  return {
    deck,
    baseDir,
    inputPaths,
    resolveImage,
    cleanup: () => {
      if (cleanupDir) {
        try { fs.rmSync(cleanupDir, { recursive: true, force: true }); } catch {}
      }
    }
  };
}

export async function renderDeckFile(inputArg, outArg, opts = {}) {
  const outPath = path.resolve(outArg);
  const ext = path.extname(outPath).toLowerCase();
  if (!SUPPORTED_OUT_EXTS.includes(ext)) {
    throw new Error(`Unsupported output extension "${ext}". Supported: ${SUPPORTED_OUT_EXTS.join(', ')}`);
  }

  const loaded = await loadInputDeck(inputArg, opts);
  try {
    assertDistinctOutput(outPath, loaded.inputPaths);
    const { deck, baseDir, resolveImage } = loaded;

    if (ext === '.pptx') {
      const built = buildPptxBuffer(deck, { baseDir, resolveImage });
      writeAtomic(outPath, built.buffer);
      return {
        ok: true,
        format: 'pptx',
        out: outPath,
        slideCount: built.slideCount,
        theme: deck.theme.name,
        res: `${deck.aspectInfo.pxW}x${deck.aspectInfo.pxH}`,
        ...(built.warnings.length ? { warnings: built.warnings } : {})
      };
    }

    if (ext === '.html' || ext === '.htm') {
      const html = renderDeckHtml(deck, { baseDir, embedImages: true, resolveImage });
      writeAtomic(outPath, Buffer.from(html, 'utf8'));
      return {
        ok: true,
        format: 'html',
        out: outPath,
        slideCount: deck.slides.length,
        theme: deck.theme.name,
        res: `${deck.aspectInfo.pxW}x${deck.aspectInfo.pxH}`
      };
    }

    const chrome = opts.chromePath || findChrome();
    if (!chrome) {
      throw new Error(
        `Headless Chrome/Chromium/Edge is required to render ${ext} files. ` +
        'Install Google Chrome or Microsoft Edge, or set SLIDECRAFT_CHROME / CHROME_PATH.'
      );
    }

    if (ext === '.png') {
      const sheet = renderDeckContactSheetHtml(deck, { baseDir, resolveImage });
      await withTempDir('slidecraft-sheet', async dir => {
        const htmlFile = path.join(dir, 'sheet.html');
        const pngFile = path.join(dir, 'sheet.png');
        fs.writeFileSync(htmlFile, sheet.html, 'utf8');
        await runBinary(chrome, [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          `--window-size=${sheet.width},${sheet.height}`,
          `--screenshot=${pngFile}`,
          pathToFileURL(htmlFile).href
        ], { timeoutMs: 60_000 });
        if (!fs.existsSync(pngFile)) {
          throw new Error('Browser did not produce contact-sheet screenshot');
        }
        writeAtomic(outPath, fs.readFileSync(pngFile));
      });
      return {
        ok: true,
        format: 'contact_sheet',
        out: outPath,
        slideCount: deck.slides.length,
        theme: deck.theme.name,
        res: `${sheet.width}x${sheet.height}`
      };
    }

    if (ext === '.pdf') {
      const html = renderDeckHtml(deck, { baseDir, embedImages: true, resolveImage });
      await withTempDir('slidecraft-pdf', async dir => {
        const htmlFile = path.join(dir, 'deck.html');
        const pdfFile = path.join(dir, 'deck.pdf');
        fs.writeFileSync(htmlFile, html, 'utf8');
        await runBinary(chrome, [
          '--headless=new',
          '--disable-gpu',
          '--no-pdf-header-footer',
          `--print-to-pdf=${pdfFile}`,
          pathToFileURL(htmlFile).href
        ], { timeoutMs: 60_000 });
        if (!fs.existsSync(pdfFile)) {
          throw new Error('Browser did not produce PDF output');
        }
        writeAtomic(outPath, fs.readFileSync(pdfFile));
      });
      return {
        ok: true,
        format: 'pdf',
        out: outPath,
        slideCount: deck.slides.length,
        theme: deck.theme.name,
        res: `${deck.aspectInfo.pxW}x${deck.aspectInfo.pxH}`
      };
    }
  } finally {
    loaded.cleanup();
  }
}

export function inspectPptxFile(inputArg, { out = null, extractMediaDir = null } = {}) {
  const absInput = path.resolve(inputArg);
  if (!fs.existsSync(absInput)) {
    throw new Error(`PPTX file not found: ${absInput}`);
  }
  const mediaDir = extractMediaDir ? path.resolve(extractMediaDir) : null;
  if (mediaDir) fs.mkdirSync(mediaDir, { recursive: true });
  const parsed = parsePptxBuffer(fs.readFileSync(absInput), { extractMediaDir: mediaDir });
  if (out) {
    const outPath = path.resolve(out);
    assertDistinctOutput(outPath, [absInput]);
    writeAtomic(outPath, Buffer.from(`${JSON.stringify(parsed, null, 2)}\n`, 'utf8'));
    return { ok: true, out: outPath, slideCount: parsed.slides.length, title: parsed.title };
  }
  return parsed;
}

export function getThemesSummary() {
  return {
    themes: Object.keys(PPT_THEMES).map(name => ({
      name,
      dark: Boolean(PPT_THEMES[name].dark),
      style: PPT_THEMES[name].style || 'studio',
      accent: PPT_THEMES[name].accent,
      bg: PPT_THEMES[name].bg,
      description: THEME_NOTES[name] || ''
    })),
    layouts: [...PPT_LAYOUTS],
    formats: ['pptx', 'html', 'png (contact sheet)', 'pdf']
  };
}

export function getSampleDeck() {
  return {
    title: 'Q4 Growth Review & Q1 Plan',
    author: 'Product Team',
    date: '2026-12',
    theme: 'business',
    aspect: '16:9',
    slides: [
      {
        layout: 'cover',
        eyebrow: 'Q4 REVIEW',
        title: 'Core KPI Reached 128%',
        subtitle: 'Automation drove both delivery speed and retention'
      },
      {
        layout: 'bento',
        eyebrow: 'OVERVIEW',
        title: 'Four Pillars Moved Together',
        bento: {
          hero: { tag: 'TOP WIN', value: '$1.8M', title: 'Record Quarterly Revenue', text: 'Direct enterprise and partner channels both accelerated' },
          items: [
            { tag: 'RETENTION', value: '68.5%', title: 'Month-2 Retention +6.2pt' },
            { tag: 'SPEED', value: '-55%', title: 'Delivery Cycle Cut in Half' },
            { tag: 'NPS', value: '74', title: 'Top Decile Satisfaction' }
          ]
        }
      },
      {
        layout: 'hero_stat',
        eyebrow: 'EFFICIENCY',
        title: 'Turnaround Dropped from 10 Days to 4.5 Days',
        stat: { value: '-55%', label: 'End-to-End Cycle Time', delta: '2.2x faster YoY', context: 'Structured templates eliminated rework' },
        bullets: [
          { title: 'Standardized Decks', text: 'One source JSON outputs editable PPTX, HTML, and PDF' },
          { title: 'Visual QA Loop', text: 'Contact-sheet self-review cut layout bugs by 60%' }
        ]
      },
      {
        layout: 'two_col',
        eyebrow: 'COMPARISON',
        title: 'Before vs After Workflow',
        left: { title: 'Before', bullets: ['Ad-hoc scripts break OOXML', 'No visual check before handoff', 'Generic bullet walls'] },
        right: { title: 'After', bullets: ['Zero-dep deterministic engine', 'Mandatory contact-sheet QA', 'Curated 60-30-10 visual system'] }
      },
      {
        layout: 'closing',
        title: 'Thank You · Q&A',
        meta: 'team@example.com'
      }
    ]
  };
}

function parseCliArgs(argv) {
  const args = [...argv];
  const cmd = args.shift() || 'help';
  const positionals = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-o' || a === '--out' || a === '--output') {
      flags.out = args[++i];
    } else if (a === '--theme' || a === '-t') {
      flags.theme = args[++i];
    } else if (a === '--aspect' || a === '-a') {
      flags.aspect = args[++i];
    } else if (a === '--title') {
      flags.title = args[++i];
    } else if (a === '--extract-media') {
      flags.extractMedia = args[++i];
    } else if (a === '--chrome') {
      flags.chrome = args[++i];
    } else if (a === '--json') {
      flags.json = true;
    } else if (a === '-h' || a === '--help') {
      flags.help = true;
    } else if (!a.startsWith('-')) {
      positionals.push(a);
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return { cmd, positionals, flags };
}

function printHelp() {
  console.log(`SlideCraft CLI — zero-dependency deck engine (.pptx / .html / .png / .pdf)

Usage:
  cli.mjs render <deck.json|input.pptx|-> -o <out.pptx|out.html|out.png|out.pdf> [--theme <name>] [--aspect 16:9]
  cli.mjs preview <deck.json|input.pptx|-> [-o preview.png] [--theme <name>] [--aspect 16:9]
  cli.mjs inspect <input.pptx> [-o deck.json] [--extract-media <dir>]
  cli.mjs themes [--json]
  cli.mjs schema

Options:
  -o, --out <path>         Output file path (.pptx, .html, .png, .pdf)
  -t, --theme <name>       Override theme (business, tech, editorial, cinema, mint_modern, terracotta, diary, matcha_diary, pop_zine)
  -a, --aspect <ratio>     Override aspect ratio (16:9, 16:10, 4:3, 9:16, 1:1)
  --chrome <path>          Explicit Chrome/Chromium/Edge binary path (or set SLIDECRAFT_CHROME)
  --json                   Print machine-readable JSON output
`);
}

export async function runCli(argv) {
  const { cmd, positionals, flags } = parseCliArgs(argv);
  if (cmd === 'help' || cmd === '--help' || cmd === '-h' || flags.help) {
    printHelp();
    return 0;
  }

  if (cmd === 'themes') {
    const info = getThemesSummary();
    if (flags.json) {
      console.log(JSON.stringify(info, null, 2));
    } else {
      console.log('Themes:');
      for (const t of info.themes) {
        console.log(`  - ${t.name.padEnd(13)} ${t.description}`);
      }
      console.log(`\nLayouts (${info.layouts.length}): ${info.layouts.join(', ')}`);
      console.log(`Formats: ${info.formats.join(', ')}`);
    }
    return 0;
  }

  if (cmd === 'schema') {
    console.log(JSON.stringify(getSampleDeck(), null, 2));
    return 0;
  }

  if (cmd === 'inspect') {
    const input = positionals[0];
    if (!input) throw new Error('inspect requires an input .pptx path');
    const result = inspectPptxFile(input, { out: flags.out, extractMediaDir: flags.extractMedia });
    console.log(JSON.stringify(result, null, 2));
    return 0;
  }

  if (cmd === 'preview') {
    const input = positionals[0];
    if (!input) throw new Error('preview requires a deck.json or .pptx path');
    let out = flags.out || positionals[1];
    if (!out) {
      if (input === '-') {
        out = 'preview.png';
      } else {
        const parsed = path.parse(path.resolve(input));
        out = path.join(parsed.dir, `${parsed.name}.preview.png`);
      }
    }
    const res = await renderDeckFile(input, out, {
      theme: flags.theme,
      aspect: flags.aspect,
      title: flags.title,
      chromePath: flags.chrome
    });
    console.log(JSON.stringify(res, null, 2));
    return 0;
  }

  if (cmd === 'render' || cmd === 'export' || cmd === 'build') {
    const input = positionals[0];
    const out = flags.out || positionals[1];
    if (!input || !out) {
      throw new Error(`${cmd} requires <input> and -o <output>`);
    }
    const res = await renderDeckFile(input, out, {
      theme: flags.theme,
      aspect: flags.aspect,
      title: flags.title,
      chromePath: flags.chrome
    });
    console.log(JSON.stringify(res, null, 2));
    return 0;
  }

  throw new Error(`Unknown command "${cmd}". Run with --help for usage.`);
}

function realPathSafe(p) {
  let r = path.resolve(p);
  try { r = fs.realpathSync.native(r); } catch {}
  return process.platform === 'win32' ? r.toLowerCase() : r;
}

const isMain = Boolean(process.argv[1]) && realPathSafe(process.argv[1]) === realPathSafe(fileURLToPath(import.meta.url));
if (isMain) {
  runCli(process.argv.slice(2)).then(
    code => { process.exitCode = code; },
    err => {
      console.error(`Error: ${err.message}`);
      process.exitCode = 1;
    }
  );
}
