/** Każdy test uruchamia się w osobnym procesie, żeby atrapy Foundry nie mieszały stanu. */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const checks = readdirSync(import.meta.dirname).filter(n => n.endsWith("-check.mjs")).sort();
if (!checks.length) throw new Error("Brak testów");
const failed = [];
for (const name of checks) {
  console.log("\n" + name);
  const result = spawnSync(process.execPath, [join(import.meta.dirname, name)], { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) failed.push(name);
}
console.log(`\nZaliczone skrypty testowe: ${checks.length - failed.length}/${checks.length}`);
if (failed.length) {
  console.error("Błędy w " + failed.join(", "));
  process.exitCode = 1;
}
