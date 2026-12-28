import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PPT_LAYOUTS,
  PPT_THEMES,
  buildPptxBuffer,
  inspectImageBuffer,
  packZipBuffers,
  parsePptxBuffer,
  renderDeckContactSheetHtml,
  renderDeckHtml,
  unpackZipBuffers
} from '../skills/slidecraft/scripts/pptx.mjs';
import {
  findChrome,
  getSampleDeck,
  getThemesSummary,
  inspectPptxFile,
  renderDeckFile
} from '../skills/slidecraft/scripts/cli.mjs';
import {
  installSkill,
  parseInstallerArgs,
  resolveInstallTargets,
  uninstallSkill
} from '../bin/slidecraft.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin', 'slidecraft.mjs');
const SKILL_CLI = path.join(ROOT, 'skills', 'slidecraft', 'scripts', 'cli.mjs');

// Minimal valid 1x1 blue PNG buffer (zero external dependencies)
const SAMPLE_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC';

function writeSamplePng(filePath) {
  fs.writeFileSync(filePath, Buffer.from(SAMPLE_PNG_B64, 'base64'));
  return filePath;
}

function makeRichDeck(imgPath) {
  return {
    title: 'Q4 商业汇报 & 年度复盘',
    author: 'SlideCraft',
    date: '2026-12',
    theme: 'business',
    aspect: '16:9',
    slides: [
      { layout: 'cover', eyebrow: 'Q4 REVIEW', title: '核心指标达成 128%', subtitle: '零依赖 PPT 引擎实战验证', image: imgPath, notes: '开场致谢' },
      {
        layout: 'bento',
        eyebrow: 'OVERVIEW',
        title: '四大业务支柱同步突破',
        bento: {
          hero: { tag: 'TOP WIN', value: '¥1,280万', title: '季度收入新高', text: '直客与生态渠道双轮驱动', image: imgPath },
          items: [
            { tag: 'RETENTION', value: '68.5%', title: '次月留存 +6.2pt' },
            { tag: 'SPEED', value: '-55%', title: '交付周期腰斩' },
            { tag: 'NPS', value: '74', title: '进入行业前 10%' }
          ]
        }
      },
      {
        layout: 'hero_stat',
        eyebrow: 'EFFICIENCY',
        title: '交付周期从 10 天降至 4.5 天',
        stat: { value: '-55%', label: '端到端周期', delta: '提速 2.2x', context: '标准化模板与视觉自检' },
        bullets: [{ title: '单源多端', text: '一份 JSON 产出 PPTX / HTML / PDF' }]
      },
      { layout: 'section', number: '02', title: '核心指标拆解', subtitle: '数据与对比' },
      { layout: 'two_col', title: '前后对比', left: { tag: '之前', title: '旧流程', bullets: ['脚本易报错', '盲交无自检'] }, right: { tag: '现在', title: 'SlideCraft', bullets: ['零依赖稳定导出', '联系表视觉把关'] } },
      { layout: 'metrics', title: '关键 KPI', metrics: [{ label: '转化率', value: '34.2%', delta: '+6.1pt' }, { label: '满意度', value: '96%', delta: '新高' }, { label: '复购', value: '48%', delta: '+11%' }] },
      { layout: 'bars', title: '渠道贡献排行', bars: [{ label: '直客', value: 68, max: 100 }, { label: '生态', value: 45, max: 100 }, { label: '口碑', value: 32, max: 100 }] },
      { layout: 'table', title: '季度节奏', headers: ['阶段', '目标', '状态'], rows: [['Q1', '引擎上线', '完成'], ['Q2', '生态扩展', '进行中']] },
      { layout: 'cards', title: '三大亮点', cards: [{ title: '零依赖', text: '仅需 Node.js' }, { title: '反 AI 味', text: '9 套视觉主题' }, { title: '跨平台', text: 'macOS / Win / Linux' }] },
      { layout: 'image', title: '视觉参考', image: imgPath, caption: '内嵌图片渲染校验' },
      { layout: 'timeline', title: '演进路线', steps: [{ time: 'M1', title: 'OOXML 引擎' }, { time: 'M2', title: '联系表自检' }, { time: 'M3', title: '独立 Skill 分发' }] },
      { layout: 'bullets', title: '下一步行动', bullets: [{ title: '推广使用', text: '一行 npx 全平台安装' }], callout: { title: '核心原则', text: '方法论进 Skill，确定性留工具' } },
      { layout: 'closing', title: '感谢聆听 · Q&A', meta: 'slidecraft@example.com' }
    ]
  };
}

test('pptx engine: zip round-trip, image inspection, 9 themes & 13 layouts round-trip', () => {
  const packed = packZipBuffers([
    { name: 'hello.txt', data: Buffer.from('SlideCraft 零依赖测试', 'utf8') },
    { name: 'nested/a.json', data: Buffer.from('{"ok":true}', 'utf8') }
  ]);
  const unpacked = unpackZipBuffers(packed);
  assert.equal(unpacked.get('hello.txt').toString('utf8'), 'SlideCraft 零依赖测试');
  assert.equal(unpacked.get('nested/a.json').toString('utf8'), '{"ok":true}');

  const pngInfo = inspectImageBuffer(Buffer.from(SAMPLE_PNG_B64, 'base64'));
  assert.equal(pngInfo.ext, 'png');
  assert.equal(pngInfo.width, 1);
  assert.equal(pngInfo.height, 1);

  assert.equal(Object.keys(PPT_THEMES).length, 9);
  assert.equal(PPT_LAYOUTS.length, 13);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-engine-'));
  try {
    const imgPath = writeSamplePng(path.join(tmpDir, '测试 封面.png'));
    const deck = makeRichDeck(imgPath);
    const built = buildPptxBuffer(deck, { baseDir: tmpDir });
    assert.equal(built.slideCount, 13);
    assert.ok(built.buffer.length > 5000);

    const mediaOut = path.join(tmpDir, 'extracted');
    const parsed = parsePptxBuffer(built.buffer, { extractMediaDir: mediaOut });
    assert.equal(parsed.slides.length, 13);
    assert.equal(parsed.slides[0].notes, '开场致谢');
    assert.ok(fs.readdirSync(mediaOut).length >= 1);

    // Non-corporate themes render cleanly
    for (const theme of ['diary', 'matcha_diary', 'pop_zine']) {
      const themed = buildPptxBuffer({ ...deck, theme }, { baseDir: tmpDir });
      assert.equal(themed.slideCount, 13);
    }

    const html = renderDeckHtml(deck, { baseDir: tmpDir, embedImages: true });
    assert.match(html, /@page\s*\{\s*size:\s*1920px\s+1080px;\s*margin:\s*0;\s*\}/);
    assert.match(html, /print-color-adjust:\s*exact/);
    assert.match(html, /data:image\/png;base64,/);

    const sheet = renderDeckContactSheetHtml(deck, { baseDir: tmpDir });
    assert.ok(sheet.width > 1000 && sheet.height > 600);
    assert.match(sheet.html, /核心指标达成 128%/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('cli: render .pptx/.html, inspect .pptx, themes/schema, protect inputs', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-cli-'));
  try {
    const imgPath = writeSamplePng(path.join(tmpDir, 'cover.png'));
    const deckPath = path.join(tmpDir, '汇报 deck.json');
    fs.writeFileSync(deckPath, JSON.stringify(makeRichDeck(imgPath), null, 2), 'utf8');

    const pptxOut = path.join(tmpDir, '成品 汇报.pptx');
    const htmlOut = path.join(tmpDir, '成品 汇报.html');
    const rPptx = await renderDeckFile(deckPath, pptxOut);
    assert.equal(rPptx.ok, true);
    assert.equal(rPptx.format, 'pptx');
    assert.equal(rPptx.slideCount, 13);
    assert.ok(fs.existsSync(pptxOut));

    const rHtml = await renderDeckFile(deckPath, htmlOut, { theme: 'diary' });
    assert.equal(rHtml.ok, true);
    assert.equal(rHtml.theme, 'diary');
    assert.ok(fs.readFileSync(htmlOut, 'utf8').includes('#EFEAF9'));

    // Refuse to overwrite input .pptx
    await assert.rejects(() => renderDeckFile(pptxOut, pptxOut), /Refusing to overwrite input file/);

    // Inspect .pptx back to JSON
    const inspectedOut = path.join(tmpDir, 'inspected.json');
    const mediaDir = path.join(tmpDir, 'media');
    const insp = inspectPptxFile(pptxOut, { out: inspectedOut, extractMediaDir: mediaDir });
    assert.equal(insp.ok, true);
    assert.equal(insp.slideCount, 13);
    assert.ok(fs.existsSync(inspectedOut));
    assert.ok(fs.readdirSync(mediaDir).length >= 1);

    // Subprocess smoke test via bin/slidecraft.mjs
    const themesJson = JSON.parse(execFileSync(process.execPath, [BIN, 'themes', '--json'], { encoding: 'utf8' }));
    assert.equal(themesJson.themes.length, 9);
    assert.equal(themesJson.layouts.length, 13);

    const schemaJson = JSON.parse(execFileSync(process.execPath, [SKILL_CLI, 'schema'], { encoding: 'utf8' }));
    assert.equal(schemaJson.slides.length, getSampleDeck().slides.length);

    // If Chrome/Edge is available on this host, verify real PNG contact-sheet + PDF export
    const chrome = findChrome();
    if (chrome) {
      const pngOut = path.join(tmpDir, 'preview.png');
      const pdfOut = path.join(tmpDir, 'deck.pdf');
      const rPng = await renderDeckFile(deckPath, pngOut, { chromePath: chrome });
      assert.equal(rPng.format, 'contact_sheet');
      assert.deepEqual(fs.readFileSync(pngOut).subarray(0, 4), Buffer.from([0x89, 0x50, 0x4e, 0x47]));

      const rPdf = await renderDeckFile(deckPath, pdfOut, { chromePath: chrome });
      assert.equal(rPdf.format, 'pdf');
      assert.equal(fs.readFileSync(pdfOut).subarray(0, 5).toString('ascii'), '%PDF-');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('findChrome: cross-platform resolution (macOS / Windows / Linux / env override)', () => {
  const fakeStat = validSet => p => ({ isFile: () => validSet.has(p) });

  assert.equal(
    findChrome({
      platform: 'win32',
      env: { SLIDECRAFT_CHROME: 'D:\\Tools\\chrome.exe' },
      statSync: fakeStat(new Set(['D:\\Tools\\chrome.exe']))
    }),
    'D:\\Tools\\chrome.exe'
  );

  assert.equal(
    findChrome({
      platform: 'win32',
      home: 'C:\\Users\\Alice',
      env: { ProgramFiles: 'C:\\Program Files', PATH: '' },
      statSync: fakeStat(new Set(['C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe']))
    }),
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );

  assert.equal(
    findChrome({
      platform: 'linux',
      home: '/home/alice',
      env: { PATH: '/usr/local/bin:/usr/bin' },
      statSync: fakeStat(new Set(['/usr/bin/chromium-browser']))
    }),
    '/usr/bin/chromium-browser'
  );

  assert.equal(
    findChrome({
      platform: 'darwin',
      home: '/Users/alice',
      env: { PATH: '' },
      statSync: fakeStat(new Set(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']))
    }),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  );
});

test('installer: auto-detect, project mode, custom dir, standalone skill execution, uninstall', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-install-'));
  try {
    const fakeHome = path.join(tmpDir, 'home');
    const fakeProject = path.join(tmpDir, 'project');
    fs.mkdirSync(path.join(fakeHome, '.claude'), { recursive: true });
    fs.mkdirSync(path.join(fakeHome, '.codex'), { recursive: true });
    fs.mkdirSync(fakeProject, { recursive: true });

    const autoTargets = resolveInstallTargets({ home: fakeHome, cwd: fakeProject });
    const agents = autoTargets.map(t => t.agent);
    assert.deepEqual(agents, ['agents', 'claude', 'codex']);

    const installed = installSkill({ home: fakeHome, cwd: fakeProject });
    assert.equal(installed.length, 3);
    for (const item of installed) {
      assert.ok(fs.existsSync(path.join(item.dir, 'SKILL.md')));
      assert.ok(fs.existsSync(path.join(item.dir, 'scripts', 'cli.mjs')));
      assert.ok(fs.existsSync(path.join(item.dir, 'scripts', 'pptx.mjs')));
    }

    // Verify the installed skill runs completely standalone from its installed folder
    const installedCli = path.join(installed[0].dir, 'scripts', 'cli.mjs');
    const samplePath = path.join(tmpDir, 'sample.json');
    const outPptx = path.join(tmpDir, 'standalone.pptx');
    fs.writeFileSync(samplePath, JSON.stringify(getSampleDeck()), 'utf8');
    const out = JSON.parse(execFileSync(process.execPath, [installedCli, 'render', samplePath, '-o', outPptx], { encoding: 'utf8' }));
    assert.equal(out.ok, true);
    assert.equal(out.format, 'pptx');
    assert.ok(fs.existsSync(outPptx));

    // Uninstall removes cleanly
    const removed = uninstallSkill({ home: fakeHome, cwd: fakeProject });
    assert.equal(removed.length, 3);
    for (const item of installed) {
      assert.equal(fs.existsSync(item.dir), false);
    }

    // Project install
    const projInstalled = installSkill({ project: true, home: fakeHome, cwd: fakeProject });
    assert.equal(projInstalled.length, 1);
    assert.equal(projInstalled[0].dir, path.join(fakeProject, '.agents', 'skills', 'slidecraft'));

    // Arg parsing
    const parsed = parseInstallerArgs(['--project', '--agent', 'claude,cursor', '--dry-run']);
    assert.equal(parsed.action, 'install');
    assert.equal(parsed.project, true);
    assert.deepEqual(parsed.agents, ['claude', 'cursor']);
    assert.equal(parsed.dryRun, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('themes summary covers all exported themes and layouts', () => {
  const summary = getThemesSummary();
  assert.equal(summary.themes.length, Object.keys(PPT_THEMES).length);
  assert.deepEqual(summary.layouts, [...PPT_LAYOUTS]);
});
