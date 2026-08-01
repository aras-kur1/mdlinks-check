import { readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

export type LinkKind = 'external' | 'anchor' | 'relative';

export interface LinkRef {
  source: string;
  line: number;
  target: string;
  kind: LinkKind;
}

export interface MissingLink {
  source: string;
  line: number;
  target: string;
  resolved: string;
}

export interface CheckOptions {
  ignore: string[];
}

const INLINE_LINK = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const REFERENCE_DEF = /^\s{0,3}\[[^\]]+\]:\s*(\S+)/;
const FENCE = /^\s*(?:```|~~~)/;

export function classify(target: string): LinkKind {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) {
    return 'external';
  }
  if (target.startsWith('#')) {
    return 'anchor';
  }
  return 'relative';
}

export function stripFragment(target: string): string {
  const hash = target.indexOf('#');
  const withoutHash = hash === -1 ? target : target.slice(0, hash);
  const query = withoutHash.indexOf('?');
  return query === -1 ? withoutHash : withoutHash.slice(0, query);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function extractLinks(content: string, source: string): LinkRef[] {
  const links: LinkRef[] = [];
  let inFence = false;
  const lines = content.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const text = lines[index] ?? '';
    if (FENCE.test(text)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    for (const match of text.matchAll(INLINE_LINK)) {
      const target = match[1];
      if (target === undefined) {
        continue;
      }
      links.push({ source, line: index + 1, target, kind: classify(target) });
    }
    const reference = REFERENCE_DEF.exec(text);
    if (reference !== null && reference[1] !== undefined) {
      const target = reference[1];
      links.push({ source, line: index + 1, target, kind: classify(target) });
    }
  }
  return links;
}

function exists(path: string): boolean {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

export function checkContent(content: string, source: string, options: CheckOptions): MissingLink[] {
  const missing: MissingLink[] = [];
  for (const link of extractLinks(content, source)) {
    if (link.kind !== 'relative') {
      continue;
    }
    if (options.ignore.some((prefix) => link.target.startsWith(prefix))) {
      continue;
    }
    const raw = stripFragment(link.target);
    if (raw === '') {
      continue;
    }
    const resolved = isAbsolute(raw) ? raw : resolve(dirname(source), safeDecode(raw));
    if (!exists(resolved)) {
      missing.push({ source, line: link.line, target: link.target, resolved });
    }
  }
  return missing;
}

export function checkFiles(files: string[], options: CheckOptions): MissingLink[] {
  const missing: MissingLink[] = [];
  for (const file of files) {
    missing.push(...checkContent(readFileSync(file, 'utf8'), file, options));
  }
  return missing;
}
