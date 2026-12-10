import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const guard = /requirePermission\(|requireAdmin\(|hasPermission\(|isAdmin\(/;

describe("every admin entry point checks who is asking", () => {
  it("admin pages and admin route handlers call a guard (or redirect only)", () => {
    const files = walk("src/app/admin").concat(walk("src/app/api/admin")).filter((f) => /(page\.tsx|route\.ts)$/.test(f));
    const redirectOnly = new Set([join("src/app/admin/(panel)/orders/new/page.tsx")]);
    const bad = files.filter((f) => !redirectOnly.has(f) && !guard.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });

  it("every server action checks permission first, except sign-in and sign-out", () => {
    const allow = new Set(["loginAction", "secondStepAction", "logoutAction"]);
    const files = walk("src/app/admin").filter((f) => /actions\.ts$/.test(f));
    const problems: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, "utf8");
      const parts = src.split(/^export async function /m).slice(1);
      for (const part of parts) {
        const name = part.slice(0, part.indexOf("("));
        const body = part.slice(0, 700); // the guard must be near the top
        if (allow.has(name)) continue;
        if (!guard.test(body)) problems.push(`${f}: ${name}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("the public API routes that exist are the expected ones", () => {
    const routes = walk("src/app/api").filter((f) => f.endsWith("route.ts")).map((f) => f.replace(/\\/g, "/")).sort();
    expect(routes).toEqual([
      "src/app/api/admin/upload/route.ts",
      "src/app/api/enquiries/route.ts",
      "src/app/api/health/route.ts",
      "src/app/api/orders/route.ts",
      "src/app/api/quote/route.ts",
    ]);
  });
});
