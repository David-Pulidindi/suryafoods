import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sealWithPassphrase } from "../src/lib/vault";

describe("decrypt-backup script", () => {
  it("opens what the admin backup produces, and refuses a wrong passphrase", () => {
    const dir = mkdtempSync(join(tmpdir(), "sf-"));
    const f = join(dir, "b.sfbackup");
    writeFileSync(f, JSON.stringify(sealWithPassphrase('{"hello":"world"}', "correct horse battery")));
    const run = (pass: string) => execFileSync("node", ["scripts/decrypt-backup.mjs", f, join(dir, "out.json")], { input: pass + "\n", stdio: ["pipe", "pipe", "pipe"] });
    run("correct horse battery");
    expect(readFileSync(join(dir, "out.json"), "utf8")).toBe('{"hello":"world"}');
    expect(() => run("wrong passphrase!!")).toThrow();
  });
});
