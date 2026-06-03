#!/usr/bin/env node
'use strict';

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '../..');

// PostToolUse hook context arrives on stdin as JSON
let toolName = '';
let editedFile = '';

try {
  const stdin = fs.readFileSync('/dev/stdin', { encoding: 'utf8', flag: 'r' });
  if (stdin.trim()) {
    const ctx = JSON.parse(stdin);
    toolName = ctx.tool_name || ctx.toolName || '';
    editedFile = ctx.tool_input?.file_path || ctx.tool_input?.path || '';
  }
} catch {
  // stdin not available or not JSON — run both checks
}

// Only run on file-edit tools
const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit'];
if (toolName && !EDIT_TOOLS.includes(toolName)) {
  process.exit(0);
}

// Determine which workspace(s) to check
const inBackend = editedFile.includes('/backend/');
const inFrontend = editedFile.includes('/frontend/');
const checkBoth = !editedFile || (!inBackend && !inFrontend);

const results = [];

function run(label, cmd) {
  try {
    execSync(cmd, { cwd: ROOT, stdio: 'pipe' });
    results.push({ label, ok: true, errors: [] });
  } catch (err) {
    const output = (err.stdout?.toString() || '') + (err.stderr?.toString() || '');
    const errors = parseErrors(output);
    results.push({ label, ok: false, errors });
  }
}

function parseErrors(output) {
  return output
    .split('\n')
    .filter(line => /error (TS|NG)\d+/.test(line) || /error:/.test(line))
    .map(line => {
      // Match: path/to/file.ts:line:col - error TS1234: message
      const m = line.match(/^(.+?):(\d+):(\d+)\s+-\s+error\s+((?:TS|NG)\d+):\s+(.+)$/);
      if (m) return `  [${m[1]}:${m[2]}:${m[3]}]  ${m[4]}  ${m[5]}`;
      return `  [build]  ${line.trim()}`;
    });
}

if (inBackend || checkBoth) {
  run('Backend (NestJS)', 'npm run build -w backend');
}

if (inFrontend || checkBoth) {
  run('Frontend (Angular)', 'npm run build -w frontend');
}

// Prisma validate (only if schema file touched or checkBoth)
if (checkBoth || editedFile.includes('prisma')) {
  try {
    execSync('node_modules/.bin/prisma validate', { cwd: path.join(ROOT, 'backend'), stdio: 'pipe' });
    results.push({ label: 'Database (Prisma)', ok: true, errors: [] });
  } catch (err) {
    const msg = err.stderr?.toString() || err.stdout?.toString() || 'Schema validation failed';
    results.push({ label: 'Database (Prisma)', ok: false, errors: [`  [backend/prisma/schema.prisma]  ${msg.trim()}`] });
  }
}

// Print summary
const pad = s => s.padEnd(22);
const border = '+------------------------+--------+';
console.log(border);
console.log('| Step                   | Status |');
console.log(border);
for (const r of results) {
  console.log(`| ${pad(r.label)}| ${r.ok ? '✓ OK  ' : '✗ FAIL'} |`);
}
console.log(border);

const failures = results.filter(r => !r.ok);
const totalErrors = failures.reduce((n, r) => n + r.errors.length, 0);

if (failures.length === 0) {
  console.log('\n✓ All checks passed.\n');
  process.exit(0);
}

console.log(`\nTotal errors: ${totalErrors}\n`);
for (const f of failures) {
  console.log(`✗ ${f.label}:\n${f.errors.join('\n')}`);
}
console.log('\n--- AGENT INSTRUCTIONS ---');
console.log('Fix the errors above. Re-run the relevant build command after each fix to verify.');
console.log('--- END AGENT INSTRUCTIONS ---\n');
process.exit(1);
