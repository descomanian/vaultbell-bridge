// Bundles the sources (with a small stand-in for Obsidian) and runs the tests with Node's test runner.
import { spawnSync } from "node:child_process";
import { build } from "esbuild";

await build({
  entryPoints: ["src/core.ts", "src/main.ts"],
  outdir: "test/.build",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  format: "esm",
  alias: { obsidian: "./test/obsidian-stub.mjs" },
  logLevel: "warning",
});
const { status } = spawnSync(process.execPath, ["--test", "test/core.test.mjs", "test/plugin.test.mjs"], { stdio: "inherit" });
process.exit(status ?? 1);
