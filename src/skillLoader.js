import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const SKILL_ORDER = ['deeper', 'closer', 'kin', 'stranger'];

/**
 * Distill a SKILL.md body into a token-lean rule digest (~350-450 chars per skill)
 * while dynamically reflecting every live edit to SKILL.md on disk.
 */
function compactSkillBody(body, description) {
  const lines = body.replace(/\r/g, '').split('\n');
  const kept = [];
  if (description) kept.push(description);
  let keepSection = false;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) continue;
    if (/^##\s+/.test(l)) {
      keepSection = /Guardrails|Interaction Contracts/i.test(l);
      continue;
    }
    if (keepSection && (/^[-*]|\d+\./.test(l) || l.length < 160)) {
      kept.push(l.replace(/\*\*/g, ''));
    }
  }
  return kept.join(' ').replace(/\s+/g, ' ').trim().slice(0, 460);
}

/** Parse optional YAML frontmatter (`name`, `description`) from a SKILL.md file. */
function parseSkillMarkdown(raw, id, filePath) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) {
    const body = raw.trim();
    return { id, name: id, description: '', body, compact: compactSkillBody(body, ''), raw, path: filePath };
  }
  const fm = m[1];
  const body = m[2].trim();
  const name = fm.match(/^name:\s*(.+)$/m)?.[1]?.trim() || id;
  let description = '';
  const descMatch = fm.match(/^description:\s*(?:>\s*\r?\n([\s\S]*?)|(.+))$/m);
  if (descMatch) {
    description = (descMatch[1] || descMatch[2] || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .join(' ');
  }
  return { id, name, description, body, compact: compactSkillBody(body, description), raw, path: filePath };
}

const skillCache = new Map();

/** Load all 4 SKILL.md files with mtimeMs caching so hot requests do zero disk reads while live edits apply immediately. */
export function loadSkills(rootDir) {
  const skills = {};
  for (const id of SKILL_ORDER) {
    const filePath = join(rootDir, 'skills', id, 'SKILL.md');
    const mt = statSync(filePath).mtimeMs;
    const hit = skillCache.get(filePath);
    if (hit && hit.mt === mt) {
      skills[id] = hit.parsed;
    } else {
      const raw = readFileSync(filePath, 'utf8');
      const parsed = parseSkillMarkdown(raw, id, filePath);
      skillCache.set(filePath, { mt, parsed });
      skills[id] = parsed;
    }
  }
  return skills;
}
