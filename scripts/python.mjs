import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

// Prefer the project environment without requiring shell-specific activation.
const local = resolve(
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
const command = existsSync(local)
  ? local
  : process.platform === "win32"
    ? "python"
    : "python3";
const child = spawn(command, process.argv.slice(2), {
  stdio: "inherit",
  windowsHide: true,
});
child.on("error", (error) => {
  console.error(`Could not start Python: ${error.message}`);
  process.exit(1);
});
child.on("exit", (code) => process.exit(code ?? 1));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
