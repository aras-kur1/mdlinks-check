# mdlinks-check

Check relative links in Markdown files before they rot. `mdlinks` walks a docs tree, extracts inline and reference-style links, and reports targets that do not exist on disk. External URLs are skipped unless you filter them yourself.

## Quick start

```sh
node --experimental-strip-types src/cli.ts docs/
```

Sample output:

```text
docs/guides/setup.md:14  missing  ../api/auth.md
docs/index.md:3          missing  ./quickstart.md
2 missing links in 41 files
```

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `<path>` | `.` | File or directory to scan; directories are walked recursively |
| `--ignore <prefix>` | none | Skip targets starting with this prefix; repeatable |
| `--json` | off | Emit machine-readable findings |
| `--help` | | Print usage and exit |

There are no environment variables. The tool only reads the filesystem and never writes to it.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Every relative link resolved |
| 1 | At least one link target is missing |
| 2 | Bad arguments or an unreadable path |

## What counts as a link

- Inline links and images: `[text](target)` and `![alt](target)`
- Reference definitions: `[label]: target`
- Fragments and query strings are stripped before resolution
- Links inside fenced code blocks are ignored
- Anything with a URL scheme (`http:`, `mailto:`, `tel:`) is external and skipped

Anchors within a page are not validated; only the file target is checked. Symlinked directories are followed once, so cyclic layouts can still finish.

## Tests

```sh
node --experimental-strip-types --test tests/
```

The suite covers extraction, fragment stripping, reference definitions, missing-target detection, and the ignore prefix filter.
