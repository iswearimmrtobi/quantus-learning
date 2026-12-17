/**
 * What the pack build reports: an error keeps the pack from being built, a warning is listed and
 * the pack is built (design/platform-v2.md § Build checks). Each names the file of the pack and,
 * where known, the line.
 */
export interface Issue {
  /** The file, relative to the pack (`lessons/ohm.yaml`). */
  file: string;
  /** The line in the file, from 1. */
  line?: number;
  message: string;
}

/** `lessons/ohm.yaml:12: message`. */
export const formatIssue = ({ file, line, message }: Issue) => `${file}${line ? `:${line}` : ''}: ${message}`;

/** Thrown where the build cannot go on with a file. */
export class IssueError extends Error {
  constructor(readonly issue: Issue) {
    super(formatIssue(issue));
  }
}
