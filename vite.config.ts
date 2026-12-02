import path from 'path';
import { readFileSync } from 'node:fs';
import { createSecureContext } from 'node:tls';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

const fileEnv = loadEnv(process.env.NODE_ENV ?? 'development', import.meta.dirname, '');
const rawPort = process.env.PORT ?? fileEnv.PORT;

if (!rawPort) {
  throw new Error(
    'PORT is required. Set it in the project .env file for local runs or in the process environment.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? fileEnv.BASE_PATH;

if (!basePath) {
  throw new Error(
    'BASE_PATH is required. Set it in the project .env file for local runs or in the process environment.',
  );
}

const apiProxyTarget =
  process.env.API_PROXY_TARGET ?? fileEnv.API_PROXY_TARGET ?? 'http://127.0.0.1:8080';
const eventsTimeZone =
  process.env.EVENTS_TIME_ZONE
  ?? fileEnv.EVENTS_TIME_ZONE
  ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

try {
  new Intl.DateTimeFormat('en', { timeZone: eventsTimeZone }).format(new Date());
} catch {
  throw new Error('EVENTS_TIME_ZONE must be a valid IANA time zone.');
}

function getLocalHttpsOptions() {
  const certFile = (process.env.LOCAL_HTTPS_CERT_FILE ?? fileEnv.LOCAL_HTTPS_CERT_FILE)?.trim();
  const keyFile = (process.env.LOCAL_HTTPS_KEY_FILE ?? fileEnv.LOCAL_HTTPS_KEY_FILE)?.trim();

  if (!certFile && !keyFile) return undefined;
  if (!certFile || !keyFile) {
    throw new Error(
      'Local HTTPS requires both LOCAL_HTTPS_CERT_FILE and LOCAL_HTTPS_KEY_FILE. Leave both unset to use HTTP.',
    );
  }

  const resolveLocalFile = (value: string) =>
    path.isAbsolute(value) ? value : path.resolve(import.meta.dirname, value);
  const certPath = resolveLocalFile(certFile);
  const keyPath = resolveLocalFile(keyFile);

  let cert: Buffer;
  let key: Buffer;
  try {
    cert = readFileSync(certPath);
  } catch {
    throw new Error(
      `Local HTTPS certificate file is missing or unreadable: ${certPath}`,
    );
  }
  try {
    key = readFileSync(keyPath);
  } catch {
    throw new Error(`Local HTTPS private key file is missing or unreadable: ${keyPath}`);
  }

  try {
    createSecureContext({ cert, key });
  } catch {
    throw new Error(
      'Local HTTPS certificate and private key must be valid and belong to the same certificate.',
    );
  }

  return { cert, key };
}

const isBuildCommand = process.argv.includes('build');
const isReplitPreview = process.env.REPL_ID !== undefined;
const localHttpsOptions =
  isBuildCommand || isReplitPreview ? undefined : getLocalHttpsOptions();

export default defineConfig({
  base: basePath,
  define: {
    __EVENTS_TIME_ZONE__: JSON.stringify(eventsTimeZone),
  },
  plugins: [
    react(),
    tailwindcss({ optimize: false }),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    https: localHttpsOptions,
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
