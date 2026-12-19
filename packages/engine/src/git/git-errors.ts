import { Schema } from "effect";

export class GitNotFound extends Schema.TaggedError<GitNotFound>()(
  "GitNotFound",
  {},
) {}

export class NotAGitRepository extends Schema.TaggedError<NotAGitRepository>()(
  "NotAGitRepository",
  { path: Schema.String },
) {}

export class GitCommandFailed extends Schema.TaggedError<GitCommandFailed>()(
  "GitCommandFailed",
  {
    args: Schema.Array(Schema.String),
    exitCode: Schema.Int,
    stderr: Schema.String,
  },
) {}

export type GitError = GitNotFound | NotAGitRepository | GitCommandFailed;
