#!/usr/bin/env node
/*
 * shortcut-tools — keyboard shortcuts & CLI commands in your terminal.
 * Data: https://shortcut-tools.com (271 platforms / 4,400+ shortcuts)
 * Zero dependencies. Requires Node 18+ (built-in fetch).
 */

const API = 'https://shortcut-tools.com/api/v1';
const VERSION = '1.0.0';

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const c = {
  bold: (s) => (useColor ? `\x1b[1m${s}\x1b[0m` : s),
  dim: (s) => (useColor ? `\x1b[2m${s}\x1b[0m` : s),
  cyan: (s) => (useColor ? `\x1b[36m${s}\x1b[0m` : s),
  yellow: (s) => (useColor ? `\x1b[33m${s}\x1b[0m` : s),
  green: (s) => (useColor ? `\x1b[32m${s}\x1b[0m` : s),
  red: (s) => (useColor ? `\x1b[31m${s}\x1b[0m` : s),
};

function help() {
  console.log(`
${c.bold('shortcut-tools')} v${VERSION} — keyboard shortcuts in your terminal

${c.bold('Usage:')}
  npx shortcut-tools <platform>        Show shortcuts for a platform (e.g. vscode, tmux, vim)
  npx shortcut-tools list              List all ${c.cyan('271')} platforms
  npx shortcut-tools list <group>      List platforms in a group (e.g. dev, productivity)
  npx shortcut-tools search <query>    Search 4,400+ shortcuts (e.g. "copy line")

${c.bold('Options:')}
  --json        Raw JSON output (pipe-friendly)
  --version     Print version
  --help        Show this help

${c.bold('Examples:')}
  npx shortcut-tools vscode
  npx shortcut-tools search duplicate line --json
  npx shortcut-tools list dev

Data & interactive reference: ${c.cyan('https://shortcut-tools.com')}
API docs: ${c.cyan('https://shortcut-tools.com/en/api/')}
`);
}

async function get(path) {
  let res;
  try {
    res = await fetch(`${API}${path}`, { headers: { 'user-agent': `shortcut-tools-cli/${VERSION}` } });
  } catch (e) {
    console.error(c.red('Network error: could not reach shortcut-tools.com'));
    process.exit(1);
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    console.error(c.red(`API error: HTTP ${res.status}`));
    process.exit(1);
  }
  return res.json();
}

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

async function showPlatform(key, asJson) {
  const data = await get(`/shortcuts/${encodeURIComponent(key)}.json`);
  if (!data) {
    console.error(c.red(`Unknown platform: "${key}"`));
    console.error(`Try ${c.bold('npx shortcut-tools list')} or ${c.bold(`npx shortcut-tools search ${key}`)}`);
    process.exit(1);
  }
  if (asJson) return console.log(JSON.stringify(data, null, 2));

  console.log(`\n${c.bold(data.name)} ${c.dim(`— ${data.shortcutCount} shortcuts · ${data.web}`)}\n`);
  const keyWidth = Math.min(
    28,
    Math.max(...data.categories.flatMap((cat) => cat.shortcuts.map((s) => s.keys.length)), 4) + 2
  );
  for (const cat of data.categories) {
    console.log(c.yellow(`▸ ${cat.name}`));
    for (const s of cat.shortcuts) {
      console.log(`  ${c.cyan(pad(s.keys, keyWidth))} ${s.description}`);
    }
    console.log('');
  }
}

async function listPlatforms(group, asJson) {
  const data = await get('/platforms.json');
  let items = data.platforms || data;
  if (group) items = items.filter((p) => (p.group || '').toLowerCase() === group.toLowerCase());
  if (asJson) return console.log(JSON.stringify(items, null, 2));
  if (!items.length) {
    console.error(c.red(`No platforms in group "${group}"`));
    process.exit(1);
  }
  console.log(`\n${c.bold(`${items.length} platforms`)}${group ? c.dim(` in ${group}`) : ''}\n`);
  const w = Math.max(...items.map((p) => p.key.length)) + 2;
  for (const p of items) {
    console.log(`  ${c.cyan(pad(p.key, w))} ${pad(p.name, 28)} ${c.dim(p.group || '')}`);
  }
  console.log(`\n${c.dim('Show one:')} npx shortcut-tools <key>\n`);
}

async function search(terms, asJson) {
  const q = terms.join(' ');
  const data = await get(`/search?q=${encodeURIComponent(q)}&limit=20`);
  if (asJson) return console.log(JSON.stringify(data, null, 2));
  if (!data || !data.results || !data.results.length) {
    console.log(`No results for "${q}".`);
    return;
  }
  console.log(`\n${c.bold(`${data.count} results`)} ${c.dim(`for "${q}"`)}\n`);
  const w = Math.min(28, Math.max(...data.results.map((r) => r.keys.length)) + 2);
  for (const r of data.results) {
    console.log(`  ${c.cyan(pad(r.keys, w))} ${pad(r.description, 34)} ${c.dim(r.platformName)}`);
  }
  console.log('');
}

(async () => {
  const args = process.argv.slice(2).filter((a) => a !== '--json');
  const asJson = process.argv.includes('--json');

  if (!args.length || args.includes('--help') || args.includes('-h')) return help();
  if (args.includes('--version') || args.includes('-v')) return console.log(VERSION);

  const cmd = args[0].toLowerCase();
  if (cmd === 'list') return listPlatforms(args[1], asJson);
  if (cmd === 'search') {
    if (!args[1]) {
      console.error(c.red('Usage: npx shortcut-tools search <query>'));
      process.exit(1);
    }
    return search(args.slice(1), asJson);
  }
  return showPlatform(cmd, asJson);
})();
