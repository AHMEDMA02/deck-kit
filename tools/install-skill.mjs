// Installs (or refreshes) this kit as the Claude Code skill "deck-studio".
// Usage: node deck-kit/tools/install-skill.mjs [targetDir]
// Default target: ~/.claude/skills/deck-studio  →  SKILL.md + kit/ (this folder).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.resolve(process.argv[2] || path.join(os.homedir(), '.claude', 'skills', 'deck-studio'));
const dest = path.join(target, 'kit');
const skip = (rel) => /(^|[\\/])review([\\/]|$)/.test(rel) || rel === 'SKILL.md';

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
fs.cpSync(KIT, dest, { recursive: true, filter: (src) => !skip(path.relative(KIT, src)) });
fs.copyFileSync(path.join(KIT, 'SKILL.md'), path.join(target, 'SKILL.md'));
console.log(`installed deck-studio → ${target}`);
