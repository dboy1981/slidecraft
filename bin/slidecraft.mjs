#!/usr/bin/env node
// SlideCraft npx installer & CLI entry point.
// - `npx github:dboy1981/slidecraft` (or `slidecraft install`) installs the self-contained skill into detected AI agents.
// - `npx github:dboy1981/slidecraft render|preview|inspect|themes|schema ...` runs the deck engine directly.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli } from '../skills/slidecraft/scripts/cli.mjs';

const SKILL_NAME = 'slidecraft';
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_SKILL_DIR = path.join(ROOT_DIR, 'skills', SKILL_NAME);

const DECK_COMMANDS = new Set(['render', 'export', 'build', 'preview', 'inspect', 'themes', 'schema']);

export const AGENT_TARGETS = Object.freeze({
  agents: {
    label: 'Universal (.agents)',
    globalParent: home => path.join(home, '.agents'),
    globalDir: home => path.join(home, '.agents', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.agents', 'skills', SKILL_NAME)
  },
  claude: {
    label: 'Claude Code',
    globalParent: home => path.join(home, '.claude'),
    globalDir: home => path.join(home, '.claude', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.claude', 'skills', SKILL_NAME)
  },
  codex: {
    label: 'Codex',
    globalParent: home => path.join(home, '.codex'),
    globalDir: home => path.join(home, '.codex', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.codex', 'skills', SKILL_NAME)
  },
  cursor: {
    label: 'Cursor',
    globalParent: home => path.join(home, '.cursor'),
    globalDir: home => path.join(home, '.cursor', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.cursor', 'skills', SKILL_NAME)
  },
  windsurf: {
    label: 'Windsurf',
    globalParent: home => path.join(home, '.codeium', 'windsurf'),
    globalDir: home => path.join(home, '.codeium', 'windsurf', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.windsurf', 'skills', SKILL_NAME)
  },
  opencode: {
    label: 'OpenCode',
    globalParent: home => path.join(home, '.config', 'opencode'),
    globalDir: home => path.join(home, '.config', 'opencode', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.opencode', 'skills', SKILL_NAME)
  },
  antigravity: {
    label: 'Antigravity',
    globalParent: home => path.join(home, '.gemini', 'antigravity'),
    globalDir: home => path.join(home, '.gemini', 'antigravity', 'skills', SKILL_NAME),
    projectDir: cwd => path.join(cwd, '.agents', 'skills', SKILL_NAME)
  }
});

function dedupeTargets(list, platform = process.platform) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const resolved = path.resolve(item.dir);
    const key = platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, dir: resolved });
  }
  return out;
}

export function resolveInstallTargets({
  project = false,
  agents = null,
  customDir = null,
  home = os.homedir(),
  cwd = process.cwd(),
  platform = process.platform,
  existsSync = fs.existsSync
} = {}) {
  if (customDir) {
    const resolved = path.resolve(cwd, customDir);
    const dir = path.basename(resolved) === SKILL_NAME ? resolved : path.join(resolved, SKILL_NAME);
    return [{ agent: 'custom', label: 'Custom directory', dir }];
  }

  if (agents && agents.length > 0) {
    const list = [];
    for (const raw of agents) {
      const name = raw.trim().toLowerCase();
      if (!name) continue;
      if (name === 'all') {
        for (const [k, def] of Object.entries(AGENT_TARGETS)) {
          list.push({ agent: k, label: def.label, dir: project ? def.projectDir(cwd) : def.globalDir(home) });
        }
        continue;
      }
      const def = AGENT_TARGETS[name];
      if (!def) {
        throw new Error(`Unknown agent "${raw}". Supported: ${Object.keys(AGENT_TARGETS).join(', ')}, all`);
      }
      list.push({ agent: name, label: def.label, dir: project ? def.projectDir(cwd) : def.globalDir(home) });
    }
    return dedupeTargets(list, platform);
  }

  if (project) {
    const list = [{ agent: 'agents', label: AGENT_TARGETS.agents.label, dir: AGENT_TARGETS.agents.projectDir(cwd) }];
    for (const key of ['claude', 'codex', 'cursor', 'windsurf', 'opencode']) {
      const parent = path.dirname(path.dirname(AGENT_TARGETS[key].projectDir(cwd)));
      if (existsSync(parent)) {
        list.push({ agent: key, label: AGENT_TARGETS[key].label, dir: AGENT_TARGETS[key].projectDir(cwd) });
      }
    }
    return dedupeTargets(list, platform);
  }

  // Global auto-detect: always include universal ~/.agents/skills/slidecraft, plus any detected agent home dir.
  const list = [{ agent: 'agents', label: AGENT_TARGETS.agents.label, dir: AGENT_TARGETS.agents.globalDir(home) }];
  for (const [key, def] of Object.entries(AGENT_TARGETS)) {
    if (key === 'agents') continue;
    if (existsSync(def.globalParent(home))) {
      list.push({ agent: key, label: def.label, dir: def.globalDir(home) });
    }
  }
  return dedupeTargets(list, platform);
}

function copyDirClean(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

export function installSkill(opts = {}) {
  const srcDir = opts.sourceDir || SOURCE_SKILL_DIR;
  if (!fs.existsSync(path.join(srcDir, 'SKILL.md'))) {
    throw new Error(`Bundled skill missing at ${srcDir}`);
  }
  const targets = resolveInstallTargets(opts);
  const installed = [];
  for (const t of targets) {
    if (!opts.dryRun) {
      copyDirClean(srcDir, t.dir);
    }
    installed.push({ ...t, dryRun: Boolean(opts.dryRun) });
  }
  return installed;
}

export function uninstallSkill(opts = {}) {
  const targets = opts.agents || opts.customDir
    ? resolveInstallTargets(opts)
    : dedupeTargets(
        Object.entries(AGENT_TARGETS).map(([agent, def]) => ({
          agent,
          label: def.label,
          dir: opts.project ? def.projectDir(opts.cwd || process.cwd()) : def.globalDir(opts.home || os.homedir())
        })),
        opts.platform
      );
  const removed = [];
  for (const t of targets) {
    if (fs.existsSync(t.dir)) {
      if (!opts.dryRun) {
        fs.rmSync(t.dir, { recursive: true, force: true });
      }
      removed.push({ ...t, dryRun: Boolean(opts.dryRun) });
    }
  }
  return removed;
}

export function parseInstallerArgs(argv) {
  const args = [...argv];
  let action = 'install';
  if (args[0] && !args[0].startsWith('-')) {
    action = args.shift().toLowerCase();
  }
  const opts = {
    action,
    project: false,
    agents: null,
    customDir: null,
    dryRun: false,
    help: false
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--project' || a === '-p' || a === '--local') {
      opts.project = true;
    } else if (a === '--global' || a === '-g') {
      opts.project = false;
    } else if (a === '--agent' || a === '-a' || a === '--target') {
      const val = args[++i];
      if (!val) throw new Error(`${a} requires a value`);
      opts.agents = [...(opts.agents || []), ...val.split(',').filter(Boolean)];
    } else if (a === '--dir' || a === '-d') {
      opts.customDir = args[++i];
      if (!opts.customDir) throw new Error(`${a} requires a path`);
    } else if (a === '--dry-run') {
      opts.dryRun = true;
    } else if (a === '-h' || a === '--help') {
      opts.help = true;
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return opts;
}

function printMainHelp() {
  console.log(`SlideCraft — zero-dependency AI presentation skill (.pptx / .html / .png / .pdf)

Install the skill via npx:
  npx github:dboy1981/slidecraft                    Auto-install globally for detected agents
  npx github:dboy1981/slidecraft --project          Install into current project (.agents/skills/slidecraft)
  npx github:dboy1981/slidecraft --agent claude,codex
  npx github:dboy1981/slidecraft --dir ./my-skills
  npx github:dboy1981/slidecraft uninstall [--project]
  npx github:dboy1981/slidecraft status [--project]

Or install via the Vercel skills CLI:
  npx skills add dboy1981/slidecraft

Or run the deck engine directly:
  npx github:dboy1981/slidecraft render deck.json -o deck.pptx
  npx github:dboy1981/slidecraft preview deck.json -o preview.png
  npx github:dboy1981/slidecraft render deck.json -o deck.pdf
  npx github:dboy1981/slidecraft inspect existing.pptx -o deck.json
  npx github:dboy1981/slidecraft themes

Supported --agent values: ${Object.keys(AGENT_TARGETS).join(', ')}, all`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] && DECK_COMMANDS.has(argv[0].toLowerCase())) {
    process.exitCode = await runCli(argv);
    return;
  }

  const parsed = parseInstallerArgs(argv);
  if (parsed.help || parsed.action === 'help') {
    printMainHelp();
    return;
  }

  if (parsed.action === 'install') {
    const installed = installSkill(parsed);
    const prefix = parsed.dryRun ? '[dry-run] Would install' : 'Installed';
    console.log(`${prefix} SlideCraft skill (${SKILL_NAME}) to:\n`);
    for (const t of installed) {
      console.log(`  ✓ ${t.label.padEnd(20)} ${t.dir}`);
    }
    console.log('\nNext step: ask your AI agent to create a presentation (e.g., "Make a 10-slide Q4 review deck").');
    console.log('The skill bundles its own zero-dependency scripts/cli.mjs and scripts/pptx.mjs — no npm install or FFmpeg required.');
    return;
  }

  if (parsed.action === 'uninstall' || parsed.action === 'remove') {
    const removed = uninstallSkill(parsed);
    if (removed.length === 0) {
      console.log('SlideCraft skill is not currently installed in the checked locations.');
      return;
    }
    const prefix = parsed.dryRun ? '[dry-run] Would remove' : 'Removed';
    console.log(`${prefix} SlideCraft skill from:\n`);
    for (const t of removed) {
      console.log(`  ✓ ${t.label.padEnd(20)} ${t.dir}`);
    }
    return;
  }

  if (parsed.action === 'status' || parsed.action === 'list') {
    const cwd = process.cwd();
    const home = os.homedir();
    const checked = dedupeTargets(
      Object.entries(AGENT_TARGETS).map(([agent, def]) => ({
        agent,
        label: def.label,
        dir: parsed.project ? def.projectDir(cwd) : def.globalDir(home)
      }))
    );
    const found = checked.filter(t => fs.existsSync(path.join(t.dir, 'SKILL.md')));
    if (found.length === 0) {
      console.log('SlideCraft skill is not installed in the checked locations.');
      return;
    }
    console.log('SlideCraft skill installed at:\n');
    for (const t of found) {
      console.log(`  ✓ ${t.label.padEnd(20)} ${t.dir}`);
    }
    return;
  }

  throw new Error(`Unknown command "${parsed.action}". Run with --help for usage.`);
}

function realPathSafe(p) {
  let r = path.resolve(p);
  try { r = fs.realpathSync.native(r); } catch {}
  return process.platform === 'win32' ? r.toLowerCase() : r;
}

const isMain = Boolean(process.argv[1]) && realPathSafe(process.argv[1]) === realPathSafe(fileURLToPath(import.meta.url));
if (isMain) {
  main().catch(err => {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  });
}
