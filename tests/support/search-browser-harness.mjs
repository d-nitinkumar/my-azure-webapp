import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, afterEach, before, beforeEach } from "node:test";
import { chromium } from "playwright-core";
import { getSearchFixtureResponse, resetJobApplicationFixtures } from "../search-fixtures.mjs";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);
const requestedWebUrl = process.env.SEARCH_WEB_URL?.replace(/\/+$/, "");
const viteEntrypoint = path.join(
  path.dirname(require.resolve("vite/package.json")),
  "bin",
  "vite.js",
);
const chromiumPath = findChromiumPath();
let webProcess;
let webUrl = requestedWebUrl;
let webOutput = "";
let browser;
export let page;
let failPath;
let failureCount;
let failStatus;
let lastApiRequest;
let apiRequests = [];

function findChromiumPath() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    process.env.CHROME_PATH,
    "/repl/tools/bin/chromium",
  ];

  if (process.platform === "win32") {
    const programFiles = process.env.ProgramFiles ?? "C:\\Program Files";
    const programFilesX86 = process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)";
    const localAppData = process.env.LOCALAPPDATA ?? "";
    candidates.push(
      path.join(programFiles, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFilesX86, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(programFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(programFilesX86, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    );
  } else {
    candidates.push(
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/opt/google/chrome/chrome",
    );
  }

  return candidates.find((candidate) => candidate && existsSync(candidate));
}

async function getAvailablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Could not reserve a local port for the search test server.");
  }

  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return address.port;
}

async function startTestWeb() {
  if (!existsSync(viteEntrypoint)) {
    throw new Error("Vite is not installed in this project. Run npm ci from the repository root first.");
  }

  const port = await getAvailablePort();
  webUrl = `http://127.0.0.1:${port}`;
  webProcess = spawn(
    process.execPath,
    [viteEntrypoint, "--config", path.join(webRoot, "vite.config.ts"), "--host", "127.0.0.1"],
    {
      cwd: webRoot,
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(port),
        BASE_PATH: "/",
        EVENTS_TIME_ZONE: "UTC",
        LOCAL_HTTPS_CERT_FILE: "",
        LOCAL_HTTPS_KEY_FILE: "",
        VITE_ORGANIZATION_NAME: "Search Test Foundation",
        VITE_ORGANIZATION_SHORT_NAME: "Search Test",
        VITE_BRAND_LOGO_PATH: "/logo.svg",
        VITE_BRAND_ICON_PATH: "/favicon.svg",
        VITE_BRAND_PRIMARY_COLOR: "#194D76",
        VITE_BRAND_ACCENT_COLOR: "#D3A326",
        VITE_SUPPORT_EMAIL: "search-tests@example.org",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  webProcess.stdout.on("data", (chunk) => {
    webOutput += chunk.toString();
  });
  webProcess.stderr.on("data", (chunk) => {
    webOutput += chunk.toString();
  });

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (webProcess.exitCode !== null) {
      throw new Error(`Vite exited before the search tests started. Output: ${webOutput}`);
    }
    try {
      const response = await fetch(`${webUrl}/tests/search-harness.html`);
      if (response.ok) return;
    } catch {
      // The Vite server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  webProcess.kill("SIGTERM");
  throw new Error(`Vite did not serve the search harness in time. Output: ${webOutput}`);
}

export async function openPage(
  timezoneId = "UTC",
  pagePath = "/tests/search-harness.html",
  testRole = "STUDENT",
) {
  page = await browser.newPage({ timezoneId });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const requestUrl = new URL(request.url());
    const method = request.method();
    if (failPath && requestUrl.pathname === failPath && failureCount > 0) {
      failureCount -= 1;
      await route.fulfill({
        status: failStatus,
        contentType: "application/json",
        body: JSON.stringify({ error: "The requested service is unavailable." }),
      });
      return;
    }

    let requestBody = null;
    if (method !== "GET" && method !== "HEAD") {
      try {
        requestBody = request.postDataJSON();
      } catch {
        requestBody = null;
      }
    }
    const apiRequest = {
      method,
      pathname: requestUrl.pathname,
      query: Object.fromEntries(requestUrl.searchParams),
      body: requestBody,
    };
    apiRequests.push(apiRequest);
    if (method !== "GET" && method !== "HEAD") lastApiRequest = apiRequest;
    const result = getSearchFixtureResponse(requestUrl, testRole, method, requestBody);
    await route.fulfill({
      status: result.status,
      contentType: "application/json",
      ...(result.status === 204 ? {} : { body: JSON.stringify(result.body) }),
    });
  });
  await page.goto(`${webUrl}${pagePath}`, { waitUntil: "domcontentloaded" });
}

export function getLastApiRequest() {
  return lastApiRequest;
}

export function getApiRequests() {
  return apiRequests;
}

export async function waitForCards(testId, count) {
  await page.waitForFunction(
    ({ testId, count }) => document.querySelectorAll(`[data-testid^="${testId}"]`).length === count,
    { testId, count },
  );
}

export function failNextRequest(path, count = 1, status = 503) {
  failPath = path;
  failureCount = count;
  failStatus = status;
}

before(async () => {
  if (!webUrl) await startTestWeb();

  try {
    browser = await chromium.launch({
      ...(chromiumPath ? { executablePath: chromiumPath } : {}),
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not launch Chromium. Install Chrome/Chromium/Edge or set CHROMIUM_PATH. ${detail}`,
    );
  }
});

after(async () => {
  await browser?.close();
  if (webProcess && webProcess.exitCode === null) {
    webProcess.kill("SIGTERM");
  }
});

beforeEach(async () => {
  resetJobApplicationFixtures();
  failPath = undefined;
  failureCount = 0;
  lastApiRequest = undefined;
  apiRequests = [];
  await openPage();
});

afterEach(async () => {
  await page?.close();
});
