# codeheat

codeheat reads your git history and shows where the design of a codebase hurts:

- **Hotspots**: files that are large or deeply nested _and_ change all the time. Bugs, merge conflicts, and slow reviews concentrate there.
- **Change coupling**: files that keep changing together. When they sit in different modules, a boundary is in the wrong place.
- **Hidden coupling**: coupled files with no import between them (TypeScript and JavaScript), so nothing in the code warns you when one side changes alone.

Humans get a ranked terminal view and an interactive treemap. Agents get bounded, explained JSON.

## Getting started

Requires Node.js 22.12 or newer and `git` on your PATH. Works for any language and needs the full git history.

```bash
npx codeheat analyze                          # where to start, hotspots, couplings
npx codeheat analyze --html                   # the interactive report in the browser
npx codeheat analyze --json                   # the same as JSON, for agents and scripts
npx codeheat inspect src/billing/invoice.ts   # what to know before editing a file
```

To install it, run `npm install --global codeheat`.

## Commands

**`codeheat analyze [path]`** analyzes a repository, or only the files under `path`.

| Flag                        | Meaning                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| `--since <when>`            | History window: `90d`, `6w`, `12m` (default), `2y`, or `YYYY-MM-DD`     |
| `--compare <duration>`      | The latest window of that length against the one before, such as `3m`   |
| `--include`, `--exclude`    | Globs of files to analyze or to leave out; repeatable                   |
| `--html`                    | Write `codeheat-report.html` (one file, works offline) and open it      |
| `--out <file>`, `--no-open` | Where the HTML report goes; do not open the browser                     |
| `--json`, `--limit <n>`     | One JSON document on stdout; entries per list (default 25, `0` for all) |

**`codeheat inspect <file-or-glob...>`** shows a file's rank, the reasons for it, and the files that usually change with it. Quote globs. Takes `--json` and `--since`.

`codeheat <command> --help` lists every flag.

| Exit code | Meaning                                                |
| --------- | ------------------------------------------------------ |
| 0         | Success                                                |
| 1         | Unexpected failure                                     |
| 2         | Usage error                                            |
| 3         | Not inside a git repository, or `git` is not installed |
| 4         | `inspect` matched no file                              |

## Reading the result

- **Verdict**: whether the design _holds up_, _holds in parts_, or is _under strain_, by how much of the work happens in areas whose changes keep reaching into other areas. The HTML report opens with it.
- **Where to start**: at most ten places where the design does not fit the way the code changes, each with its evidence and a design move. Read this list first.
- **Territories** are areas of the code, and **modules** are packages (or folders where there are none). _Cohesion_ is the share of a module's changes that stay inside it; low means its boundary leaks.
- **Score** (0 to 1) combines how often a file changes with its size and nesting. It ranks files within one repository; do not compare it between repositories.
- **Degree** says how strongly two files are coupled: their shared changes divided by the mean of their changes. Commits of one pull request count as one change.
- **`hidden`** in the imports column marks a pair that no import links. A test and its source are expected to change together and are not a warning.
- **Chronic** hotspots have been hot for a long time and are a design problem. **Acute** ones reflect current work and may settle.
- In the treemap, area is lines of code and color is hotspot rank. Select a file to see why it is hot and to light up its partners.

Merges, bulk renames, and formatting commits do not count as changes, and generated, vendored, ignored, and binary files are left out. A shallow clone lacks history; run `git fetch --unshallow` first.

## For agents

With `--json`, stdout holds exactly one JSON document; everything else goes to stderr. `schemaVersion` versions its shape: new fields may appear, but a field is not renamed or removed without a new version. The report carries its own cut points under `thresholds`.

Paste this into the `AGENTS.md` or `CLAUDE.md` of a repository:

```md
Before changing a file, run `npx codeheat inspect <file> --json` and read `matches`:

- `partners` with `probability` of 0.5 or more usually change with this file. Read them, and update them in the same change or say why not.
- `imports: "none"` is hidden coupling: the compiler will not tell you when one side breaks the other. `distant: true` means the change crosses a design boundary.
- `kind: "contract"` is an interface definition or schema that drives this file. Change the contract first.
- A low `rank` (1 is hottest) or a `chronic` `heat` means: keep the change small, test first, and extract instead of adding.
- `copyFamily` lists near-copies that change in lockstep. Apply the change to all of them.

For orientation, run `npx codeheat analyze --json` once: `verdict`, `entryPoints` (where to start), `files` (hotspots), and `couplings`.
```

## Development

Node.js 24 and pnpm. `packages/engine` turns git history into the report, `packages/viewer` renders it as HTML, and `apps/cli` is the published command.

```bash
pnpm install
pnpm --filter codeheat dev analyze ../..   # run the CLI from source
pnpm check                                 # the gate that CI runs
```

A visible change needs a changeset (`pnpm changeset`). Merging the Version Packages pull request publishes to npm.

MIT, see [LICENSE](LICENSE).
