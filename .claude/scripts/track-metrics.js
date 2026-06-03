'use strict';
require('./generate-map');

const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.join(__dirname, '../..');
const metricsFilePath = path.join(ROOT, 'AI_METRICS.md');
const activeTaskPath  = path.join(ROOT, 'ACTIVE_TASK.md');
const historyDir      = path.join(ROOT, '.claude', 'task-history');

// ── Detect call context (PostToolUse stdin vs SessionEnd) ─────────────────
function readStdinContext() {
  try {
    const raw = fs.readFileSync('/dev/stdin', { encoding: 'utf8', flag: 'r' });
    if (!raw.trim()) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// ── Archive ACTIVE_TASK.md → task-history ─────────────────────────────────
function archiveActiveTask() {
  if (!fs.existsSync(activeTaskPath)) return false;
  fs.mkdirSync(historyDir, { recursive: true });

  const content    = fs.readFileSync(activeTaskPath, 'utf8');
  const titleMatch = content.match(/^##\s+Feature Title\s*[\r\n]+(.+)/m);
  const safeName   = titleMatch
    ? titleMatch[1].trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 60)
    : 'task';
  const timestamp   = new Date().toISOString().split('T')[0];
  const archivePath = path.join(historyDir, `${timestamp}-${safeName}.md`);

  // Avoid overwriting if already archived this session
  if (fs.existsSync(archivePath)) {
    console.log(`📁 Already archived: ${timestamp}-${safeName}.md`);
    return false;
  }

  fs.renameSync(activeTaskPath, archivePath);
  console.log(`📁 Task archived → .claude/task-history/${timestamp}-${safeName}.md`);
  return true;
}

// ── Check if ACTIVE_TASK.md is now Status: Done ───────────────────────────
function isTaskDone() {
  if (!fs.existsSync(activeTaskPath)) return false;
  const content = fs.readFileSync(activeTaskPath, 'utf8');
  // Matches "## Status\nDone" (with any whitespace between)
  return /^##\s+Status\s*[\r\n]+Done/m.test(content);
}

// ── PostToolUse path: archive on Done, skip token tracking ───────────────
const ctx = readStdinContext();
const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit'];

if (ctx) {
  const toolName   = ctx.tool_name || ctx.toolName || '';
  const editedFile = ctx.tool_input?.file_path || '';
  const isEdit     = EDIT_TOOLS.includes(toolName);
  const isTaskFile = path.basename(editedFile) === 'ACTIVE_TASK.md';

  if (isEdit && isTaskFile && isTaskDone()) {
    console.log('✅ ACTIVE_TASK.md status → Done detected.');
    archiveActiveTask();
  }
  // PostToolUse: skip full session metrics
  process.exit(0);
}

// ── SessionEnd path: full token tracking + archive ────────────────────────

function projectSlug(dir) {
  return dir.replace(/\//g, '-');
}

function findLatestSessionLog() {
  const slug = projectSlug(ROOT);
  const projectDir = path.join(os.homedir(), '.claude', 'projects', slug);
  if (!fs.existsSync(projectDir)) return null;
  const files = fs.readdirSync(projectDir)
    .filter(f => f.endsWith('.jsonl'))
    .map(f => ({ f, mtime: fs.statSync(path.join(projectDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return files.length ? path.join(projectDir, files[0].f) : null;
}

function readTokensFromLog(logPath) {
  const t = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
  const lines = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    try {
      const u = JSON.parse(line)?.message?.usage;
      if (!u) continue;
      t.input      += u.input_tokens                  || 0;
      t.cacheWrite += u.cache_creation_input_tokens   || 0;
      t.cacheRead  += u.cache_read_input_tokens       || 0;
      t.output     += u.output_tokens                 || 0;
    } catch { /* skip malformed lines */ }
  }
  return t;
}

function calcCost(t) {
  return (
    (t.input      * 0.000003)    +
    (t.cacheWrite * 0.00000375)  +
    (t.cacheRead  * 0.0000003)   +
    (t.output     * 0.000015)
  ).toFixed(4);
}

function detectStrategy(logPath) {
  if (!logPath) return 'Standard';
  try {
    const hits = (fs.readFileSync(logPath, 'utf8').match(/CAVEMAN MODE ACTIVE/g) || []).length;
    if (hits >= 5) return 'Caveman 🥷';
  } catch { /* ignore */ }
  return 'Standard';
}

function appendSessionRow(row) {
  if (!fs.existsSync(metricsFilePath)) {
    const header = [
      '# 📈 AI Native Performance Dashboard\n',
      '## Session Log\n',
      '| Date | Strategy | Input Tokens | Output Tokens | Est. Cost ($) |',
      '| :--- | :--- | :--- | :--- | :--- |',
    ].join('\n') + '\n';
    fs.writeFileSync(metricsFilePath, header);
  }
  const content   = fs.readFileSync(metricsFilePath, 'utf8');
  const SEPARATOR = '| :--- | :--- | :--- | :--- | :--- |';
  const idx       = content.lastIndexOf(SEPARATOR);
  if (idx === -1) { fs.appendFileSync(metricsFilePath, row + '\n'); return; }
  const insertAt  = idx + SEPARATOR.length;
  fs.writeFileSync(metricsFilePath, content.slice(0, insertAt) + '\n' + row + content.slice(insertAt));
}

const logPath = findLatestSessionLog();
let inputTotal = 0, outputTokens = 0, cost = '0.0000';

if (logPath) {
  const t    = readTokensFromLog(logPath);
  inputTotal   = t.input + t.cacheWrite + t.cacheRead;
  outputTokens = t.output;
  cost         = calcCost(t);
  console.log(`📂 Session log: ${path.basename(logPath)}`);
  console.log(`   new=${t.input}  cache_write=${t.cacheWrite}  cache_read=${t.cacheRead}  output=${t.output}`);
} else {
  console.warn('⚠ No session log found — token counts unavailable.');
}

const strategy = detectStrategy(logPath);
const dateStr  = new Date().toISOString().split('T')[0];
appendSessionRow(`| ${dateStr} | ${strategy} | ${inputTotal} | ${outputTokens} | $${cost} |`);
console.log('📊 AI_METRICS.md updated.');

// Archive if still present at session end
archiveActiveTask();
