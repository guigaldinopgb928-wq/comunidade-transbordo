import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const command = process.argv[2];
const allowedCommands = new Set(["dev", "build", "start"]);

if (!command || !allowedCommands.has(command)) {
  console.error("Usage: node ./scripts/run-vinext.mjs <dev|build|start>");
  process.exit(1);
}

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const executable = join(root, "node_modules", "vinext", "dist", "cli.js");

if (!existsSync(executable)) {
  console.error(`Missing vinext executable at ${executable}`);
  process.exit(1);
}

const child = spawn(process.execPath, [executable, command, ...process.argv.slice(3)], {
  env: {
    ...process.env,
    WRANGLER_LOG_PATH: process.env.WRANGLER_LOG_PATH ?? ".wrangler/wrangler.log",
  },
  shell: false,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
