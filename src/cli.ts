import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkFiles, type MissingLink } from './links.ts';

export interface CliOptions {
  target: string;
  ignore: string[];
  json: boolean;
  help: boolean;
}

const USAGE = `Usage: mdlinks [path] [options]

Check relative links in Markdown files.

Options:
  --ignore <prefix>  Skip targets starting with this prefix (repeatable)
  --json             Print findings as JSON
  --help             Show this message
`;

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { target: '.', ignore: [], json: false, help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--ignore') {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error('--ignore needs a value');
      }
      options.ignore.push(value);
      index += 1;
    } else if (arg !== undefined && arg.startsWith('-')) {
      throw new Error(`unknown flag ${arg}`);
    } else if (arg !== undefined) {
      options.target = arg;
    }
  }
  return options;
}

export function collectMarkdown(root: string): string[] {
  if (!statSync(root).isDirectory()) {
    return root.endsWith('.md') ? [root] : [];
  }
  const found: string[] = [];
  const pending = [root];
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) {
      break;
    }
    for (const entry of readdirSync(current).sort()) {
      if (entry === 'node_modules' || entry.startsWith('.')) {
        continue;
      }
      const full = join(current, entry);
      if (statSync(full).isDirectory()) {
        pending.push(full);
      } else if (entry.endsWith('.md')) {
        found.push(full);
      }
    }
  }
  return found.sort();
}

export function formatReport(missing: MissingLink[], fileCount: number): string {
  const lines = missing.map((item) => `${item.source}:${item.line}  missing  ${item.target}`);
  const noun = missing.length === 1 ? 'link' : 'links';
  const fileNoun = fileCount === 1 ? 'file' : 'files';
  return [...lines, `${missing.length} missing ${noun} in ${fileCount} ${fileNoun}`].join('\n');
}

export function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    return 2;
  }
  if (options.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  let files: string[];
  try {
    files = collectMarkdown(resolve(options.target));
  } catch {
    process.stderr.write(`cannot read ${options.target}\n`);
    return 2;
  }
  const missing = checkFiles(files, { ignore: options.ignore });
  if (options.json) {
    process.stdout.write(`${JSON.stringify({ files: files.length, missing }, null, 2)}\n`);
  } else if (missing.length > 0) {
    process.stdout.write(`${formatReport(missing, files.length)}\n`);
  } else {
    const noun = files.length === 1 ? 'file' : 'files';
    process.stdout.write(`no missing links in ${files.length} ${noun}\n`);
  }
  return missing.length > 0 ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exit(main(process.argv.slice(2)));
}
