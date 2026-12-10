import type { LineIssue } from "./pricing";

export class OrderError extends Error {
  constructor(
    message: string,
    public issues: LineIssue[] = [],
  ) {
    super(message);
  }
}
