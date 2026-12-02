import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadEnv } from "vite";

const outputRoot = path.resolve("dist/public");
const requiredKeys = [
  "VITE_API_BASE_URL",
  "VITE_ORGANIZATION_NAME",
  "VITE_ORGANIZATION_SHORT_NAME",
  "VITE_BRAND_LOGO_PATH",
  "VITE_BRAND_ICON_PATH",
  "VITE_BRAND_PRIMARY_COLOR",
  "VITE_BRAND_ACCENT_COLOR",
  "VITE_SUPPORT_EMAIL",
];
const assets = [];

const fileValues = loadEnv("production", process.cwd(), "VITE_");
const expected = Object.fromEntries(
  requiredKeys.map((key) => [key, process.env[key] ?? fileValues[key]]),
);

async function collectAssets(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await collectAssets(filePath);
    } else if (!entry.name.endsWith(".map")) {
      assets.push(filePath);
    }
  }
}

await collectAssets(outputRoot);
const builtContents = (await Promise.all(assets.map((filePath) => readFile(filePath, "utf8")))).join("\n");
const missing = requiredKeys.filter((key) => {
  const value = expected[key]?.trim();
  return !value || !builtContents.includes(value);
});

if (missing.length > 0) {
  console.error(
    `The production bundle is missing configured client values: ${missing.join(", ")}. Check the Azure Pipeline variables and rebuild.`,
  );
  process.exitCode = 1;
} else {
  console.log("Verified: the production bundle contains all configured VITE_* values.");
}
