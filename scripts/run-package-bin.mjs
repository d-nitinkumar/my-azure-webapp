import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import path from "node:path";

const [packageName, commandName, ...args] = process.argv.slice(2);

if (!packageName || !commandName) {
  throw new Error("Usage: run-package-bin.mjs <package> <command> [...args]");
}

const require = createRequire(import.meta.url);
const packageJsonPath = require.resolve(`${packageName}/package.json`);
const packageRoot = path.dirname(packageJsonPath);
const packageJson = JSON.parse(await readFile(packageJsonPath, "utf8"));
const commandPath =
  typeof packageJson.bin === "string"
    ? packageJson.bin
    : packageJson.bin?.[commandName];

if (!commandPath) {
  throw new Error(`Package "${packageName}" does not expose the "${commandName}" command.`);
}

const child = spawn(
  process.execPath,
  [path.resolve(packageRoot, commandPath), ...args],
  { stdio: "inherit", env: process.env },
);

child.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
