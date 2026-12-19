type Change = {
  readonly path: string;
  readonly renamedFrom?: string;
  readonly removed?: true;
  readonly created?: true;
  readonly blob?: string;
  readonly blobs?: { readonly old: string; readonly new: string };
  readonly typeChanged?: true;
  readonly added: number;
  readonly deleted: number;
};

export type Commit = {
  readonly sha: string;
  readonly time: number;
  readonly moveOnly: boolean;
  readonly reverts: string | undefined;
  readonly subject: string;
  readonly changes: ReadonlyArray<Change>;
};

const COMMIT_MARKER = "\u0001";
const NUMSTAT = /^(\d+|-)\t(\d+|-)\t(.*)$/su;
const RAW_STATUS =
  /^:\d+ \d+ ([0-9a-f]+)(?:\.{3})? ([0-9a-f]+)(?:\.{3})? ([A-Z])(\d*)$/u;
const REVERTS_LINE = /^This reverts commit ([0-9a-f]{40}|[0-9a-f]{64})\b/mu;

type Phase =
  | "entry"
  | "time"
  | "message"
  | "rawPath"
  | "renamedFrom"
  | "renamedTo";

type OpenCommit = {
  sha: string;
  time: number;
  reverts: string | undefined;
  subject: string;
  entries: number;
  moves: number;
  changes: Array<Change>;
};

const changesNoContent = (
  status: string,
  similarity: string,
  blobs: { readonly old: string; readonly new: string },
): boolean =>
  (status === "R" && similarity === "100") ||
  (status === "M" && blobs.old === blobs.new);

const lineCount = (field: string | undefined): number =>
  field === undefined || field === "-" ? 0 : Number(field);

export class LogParser {
  #tail = "";
  #phase: Phase = "entry";
  #open: OpenCommit | undefined;
  #counts = { added: 0, deleted: 0 };
  #renamedFrom = "";
  #marks = new Map<
    string,
    Pick<Change, "removed" | "created" | "blob" | "blobs" | "typeChanged">
  >();
  #rawPaths = 0;
  #rawStatus = "";
  #rawBlobs = { old: "", new: "" };

  push(chunk: string): ReadonlyArray<Commit> {
    const tokens = (this.#tail + chunk).split("\0");
    this.#tail = tokens.pop() ?? "";
    return tokens.flatMap((token) => this.#consume(token));
  }

  end(): ReadonlyArray<Commit> {
    const last = this.#tail === "" ? [] : this.#consume(this.#tail);
    this.#tail = "";
    return [...last, ...this.#close()];
  }

  #consume(token: string): ReadonlyArray<Commit> {
    if (this.#phase === "time") {
      return this.#readTime(token);
    }
    if (this.#phase === "message") {
      this.#readMessage(token);
      return [];
    }
    if (this.#phase === "rawPath") {
      this.#readRawPath(token);
      return [];
    }
    if (this.#phase === "renamedFrom") {
      this.#renamedFrom = token;
      this.#phase = "renamedTo";
      return [];
    }
    if (this.#phase === "renamedTo") {
      return this.#readRenamedTo(token);
    }
    const entry = token.replace(/^\n/u, "");
    return entry.startsWith(COMMIT_MARKER)
      ? this.#begin(entry.slice(COMMIT_MARKER.length))
      : this.#readEntry(entry);
  }

  #readRenamedTo(path: string): ReadonlyArray<Commit> {
    this.#open?.changes.push({
      path,
      renamedFrom: this.#renamedFrom,
      ...this.#counts,
      ...this.#marks.get(path),
    });
    this.#phase = "entry";
    return [];
  }

  #close(): ReadonlyArray<Commit> {
    const finished = this.#open;
    this.#open = undefined;
    if (finished === undefined) {
      return [];
    }
    const { entries, moves, ...commit } = finished;
    return [{ ...commit, moveOnly: entries > 0 && moves === entries }];
  }

  #begin(sha: string): ReadonlyArray<Commit> {
    const finished = this.#close();
    this.#open = {
      sha,
      time: 0,
      reverts: undefined,
      subject: "",
      entries: 0,
      moves: 0,
      changes: [],
    };
    this.#marks = new Map();
    this.#phase = "time";
    return finished;
  }

  #readTime(token: string): ReadonlyArray<Commit> {
    if (this.#open !== undefined) {
      this.#open.time = Number(token);
    }
    this.#phase = "message";
    return [];
  }

  #readMessage(message: string): void {
    if (this.#open !== undefined) {
      this.#open.reverts = REVERTS_LINE.exec(message)?.[1];
      this.#open.subject = (message.split("\n", 1)[0] ?? "").trim();
    }
    this.#phase = "entry";
  }

  #readRawPath(path: string): void {
    if (this.#rawPaths === 1) {
      this.#marks.set(path, this.#markOfRawEntry());
    }
    this.#rawPaths -= 1;
    if (this.#rawPaths === 0) {
      this.#phase = "entry";
    }
  }

  #markOfRawEntry() {
    const blobs = { ...this.#rawBlobs };
    if (this.#rawStatus === "D") {
      return { removed: true, blob: blobs.old, blobs } as const;
    }
    if (this.#rawStatus === "A") {
      return { created: true, blob: blobs.new, blobs } as const;
    }
    return this.#rawStatus === "T"
      ? ({ typeChanged: true, blobs } as const)
      : { blobs };
  }

  #readRawEntry(raw: RegExpExecArray): void {
    const status = raw[3] ?? "";
    this.#rawBlobs = { old: raw[1] ?? "", new: raw[2] ?? "" };
    this.#rawStatus = status;
    if (this.#open !== undefined) {
      this.#open.entries += 1;
      if (changesNoContent(status, raw[4] ?? "", this.#rawBlobs)) {
        this.#open.moves += 1;
      }
    }
    this.#rawPaths = status === "R" || status === "C" ? 2 : 1;
    this.#phase = "rawPath";
  }

  #readEntry(entry: string): ReadonlyArray<Commit> {
    const raw = RAW_STATUS.exec(entry);
    if (raw !== null) {
      this.#readRawEntry(raw);
      return [];
    }
    const match = NUMSTAT.exec(entry);
    if (this.#open === undefined || match === null) {
      return [];
    }
    const [, added, deleted, path = ""] = match;
    this.#counts = { added: lineCount(added), deleted: lineCount(deleted) };
    if (path === "") {
      this.#phase = "renamedFrom";
    } else {
      this.#open.changes.push({
        path,
        ...this.#counts,
        ...this.#marks.get(path),
      });
    }
    return [];
  }
}
