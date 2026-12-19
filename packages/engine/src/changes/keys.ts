const PULL_REQUEST = /\(#(\d+)\)\s*$/u;

const PULL_REQUEST_MERGES = [
  /^Merge pull request (?:#\d+ |.* \(#\d+\) )from /mu,
  /^Merge pull request #\d+ in \S+ from /mu,
  /^Pull request #\d+: /mu,
  /^Merged in .* \(pull request #\d+\)/mu,
  /^See merge request \S*!\d+/mu,
  /^Merged PR \d+:/mu,
] as const;

const MERGED_BRANCHES = [
  /^Merge pull request #\d+ from [^/\s]+\/(\S+)/mu,
  /^Merge pull request '.*' \(#\d+\) from (\S+) into /mu,
  /^Merged in (\S+) \(pull request #/mu,
  /^Merge (?:pull request #\d+ )?in \S+ from (\S+) to /mu,
  /^Merge branch '([^']+)' into /mu,
] as const;

const INTEGRATION_BRANCH =
  /^(?:(?:main|master|trunk|develop|development|dev|staging|stable|next|integration)|(?:releases?|stable)(?:[/_-].*)?)$/iu;

const SQUASHED_SUBJECTS = [/^Merged PR \d+:/u, /^Pull request #\d+:/u] as const;

const NOT_TICKET_PROJECTS: ReadonlySet<string> = new Set([
  "AES",
  "BSD",
  "CVE",
  "CWE",
  "ECMA",
  "ES",
  "GHSA",
  "GPL",
  "GPT",
  "HTTP",
  "HTTPS",
  "IE",
  "IEC",
  "IEEE",
  "IPV",
  "ISO",
  "LGPL",
  "MD",
  "MIT",
  "PEP",
  "RFC",
  "RSA",
  "SHA",
  "SSH",
  "SSL",
  "TCP",
  "TLS",
  "UCS",
  "UDP",
  "UTF",
  "WCAG",
  "X64",
  "X86",
]);

const TICKET = /(?<![A-Za-z0-9])([A-Z][A-Z0-9]+)-\d+(?![A-Za-z0-9])/gu;

export const pullRequestOf = (subject: string): string | undefined =>
  PULL_REQUEST.exec(subject)?.[1];

export const isSquashedPullRequest = (subject: string): boolean =>
  PULL_REQUEST.test(subject) ||
  SQUASHED_SUBJECTS.some((pattern) => pattern.test(subject));

export const pullRequestMergeKind = (
  message: string,
): "branch" | "integration" | undefined => {
  if (!PULL_REQUEST_MERGES.some((pattern) => pattern.test(message))) {
    return undefined;
  }
  const branch = MERGED_BRANCHES.map(
    (pattern) => pattern.exec(message)?.[1],
  ).find((name) => name !== undefined);
  return branch !== undefined && INTEGRATION_BRANCH.test(branch)
    ? "integration"
    : "branch";
};

export const ticketOf = (subject: string): string | undefined =>
  Array.from(subject.matchAll(TICKET)).find(
    ([, project = ""]) => !NOT_TICKET_PROJECTS.has(project),
  )?.[0];
