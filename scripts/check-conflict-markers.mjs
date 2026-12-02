import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const sourceRoot = path.resolve("src");
const conflictMarker = /^(<<<<<<< |=======|>>>>>>> )/m;
const sourceExtensions = new Set([".css", ".html", ".js", ".jsx", ".ts", ".tsx"]);
const conflictedFiles = [];

async function inspectDirectory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await inspectDirectory(filePath);
      continue;
    }

    if (!sourceExtensions.has(path.extname(entry.name))) continue;
    const contents = await readFile(filePath, "utf8");
    const match = conflictMarker.exec(contents);
    if (match) {
      const line = contents.slice(0, match.index).split("\n").length;
      conflictedFiles.push(`${path.relative(process.cwd(), filePath)}:${line}`);
    }
  }
}

await inspectDirectory(sourceRoot);

if (conflictedFiles.length > 0) {
  console.error(
    `Unresolved Git conflict markers found in client source:\n${conflictedFiles.map((file) => `  ${file}`).join("\n")}`,
  );
  process.exitCode = 1;
}
