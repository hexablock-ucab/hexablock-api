#!/usr/bin/env node
/**
 * Quality gate: the README says only what the repository shows.
 *
 *  1. A line that holds only a backticked repository path, followed by a fenced
 *     block, is a code excerpt. The block must appear unchanged in that file,
 *     whitespace aside.
 *  2. Every relative link and image target exists, and every `#anchor` resolves
 *     to a heading of the README or of the linked Markdown file.
 *  3. Every backticked path under a known top-level folder exists.
 *
 * Usage: node tool/check-readme.mjs [--root <dir>]
 * Exit code 1 lists every difference with its README line.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const root = path.resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : '.');
const FOLDERS = 'src|prisma|docs|test|tool|levels|odd|\\.github';

const normalize = (line) => line.trim().replace(/\s+/g, ' ');
const isHeading = (line) => /^#{1,6} /.test(line);
// GitHub's anchor rule: lower case, no punctuation, spaces become hyphens.
const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .trim()
    .replace(/ /g, '-');
const headingSlugs = (lines) => new Set(lines.filter(isHeading).map((l) => slug(l.replace(/^#+ /, ''))));

const readmePath = path.join(root, 'README.md');
if (!existsSync(readmePath)) {
  console.error('README.md not found');
  process.exit(1);
}
const lines = readFileSync(readmePath, 'utf8').split('\n');
const failures = [];

// 1. Excerpts.
const captionPattern = new RegExp(`^\`((?:${FOLDERS})/[^\`\\s]+)\`$`);
let excerpts = 0;
for (let i = 0; i < lines.length; i += 1) {
  const caption = captionPattern.exec(lines[i].trim());
  if (!caption) continue;
  let start = i + 1;
  while (start < lines.length && lines[start].trim() === '') start += 1;
  if (start >= lines.length || !lines[start].startsWith('```')) continue;
  const block = [];
  for (let j = start + 1; j < lines.length && !lines[j].startsWith('```'); j += 1) block.push(lines[j]);

  excerpts += 1;
  const file = path.join(root, caption[1]);
  if (!existsSync(file)) {
    failures.push(`README:${i + 1} excerpt file missing: ${caption[1]}`);
    continue;
  }
  const wanted = block.map(normalize).filter((l) => l !== '');
  // Whitespace does not count: Prettier may re-wrap an excerpt, for example a JSON array.
  const squash = (text) => text.replace(/\s+/g, '');
  const found = squash(readFileSync(file, 'utf8')).includes(squash(block.join('\n')));
  if (wanted.length === 0 || !found) {
    failures.push(`README:${i + 1} excerpt differs from ${caption[1]}; first line: "${wanted[0] ?? ''}"`);
  }
}

// 2. Links, images and anchors.
const ownAnchors = headingSlugs(lines);
let links = 0;
for (const [index, line] of lines.entries()) {
  for (const match of line.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const target = match[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    links += 1;
    if (target.startsWith('#')) {
      if (!ownAnchors.has(target.slice(1))) failures.push(`README:${index + 1} anchor missing ${target}`);
      continue;
    }
    const [targetPath, anchor] = target.split('#');
    const file = path.join(root, decodeURIComponent(targetPath));
    if (!existsSync(file)) {
      failures.push(`README:${index + 1} link target missing ${target}`);
      continue;
    }
    if (anchor && statSync(file).isFile() && file.endsWith('.md')) {
      const slugs = headingSlugs(readFileSync(file, 'utf8').split('\n'));
      if (!slugs.has(anchor)) failures.push(`README:${index + 1} anchor ${anchor} missing in ${targetPath}`);
    }
  }
}

// 3. Backticked repository paths.
const pathPattern = new RegExp(`\`((?:${FOLDERS})/[A-Za-z0-9_./*-]+)\``, 'g');
let paths = 0;
for (const [index, line] of lines.entries()) {
  for (const match of line.matchAll(pathPattern)) {
    if (match[1].includes('*')) continue;
    paths += 1;
    if (!existsSync(path.join(root, match[1]))) failures.push(`README:${index + 1} path missing ${match[1]}`);
  }
}

if (failures.length > 0) {
  console.error(`README check failed (${failures.length}):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`README OK: ${excerpts} excerpts, ${links} links and images, ${paths} paths checked.`);
