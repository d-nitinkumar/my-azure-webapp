# B2C Web

The client can be installed and run directly from this folder with npm on
Windows, macOS, or Linux. It does not require source files from sibling
packages.

## Requirements

- Node.js 20.19.0 or newer, or 22.12.0 or newer
- npm (included with Node.js)

## Install and run

From this folder:

1. Install dependencies with `npm ci` (uses the included lockfile and installs
   the native Tailwind package for the current operating system).
2. Set local values in `.env`. Start from `.env.example`; `PORT` selects the
   local dev and preview port, and `BASE_PATH` is usually `/`.
3. Run `npm run dev` for development.
4. For a production-style local run, build with `npm run build`, then run
   `npm start`.

If a hosting platform supplies `PORT` or `BASE_PATH` in the process environment,
those values take precedence over `.env`.

Only browser-public configuration belongs in `VITE_*` variables. Never place
database credentials, Entra client secrets, or other secrets in this file.

## Local HTTPS sign-in without a tunnel

The API requires HTTPS application and callback URLs for Microsoft Entra sign-in.
For tunnel-free local sign-in, serve the Vite app over HTTPS and keep its `/api`
proxy pointed at the local HTTP API. The browser then uses one origin for the UI,
API requests, and identity-provider callback.

1. Install [mkcert](https://github.com/FiloSottile/mkcert#installation) for your
   operating system.
2. From this folder, install the local development CA and generate a certificate:

   ```sh
   mkcert -install
   node -e "require('node:fs').mkdirSync('.local-https', { recursive: true })"
   mkcert -cert-file .local-https/localhost.pem -key-file .local-https/localhost-key.pem localhost 127.0.0.1 ::1
   ```

   `mkcert -install` adds a local CA to the machine's trust store. Restart the
   browser if it was open during installation.
3. Set these optional values in the project `.env` file:

   ```env
   LOCAL_HTTPS_CERT_FILE=.local-https/localhost.pem
   LOCAL_HTTPS_KEY_FILE=.local-https/localhost-key.pem
   ```

   Set both values or leave both unset. Relative paths are resolved from this
   folder. Certificate and key files are ignored by Git and excluded from
   deployment images.
4. In `b2c-api/.env`, use the HTTPS Vite origin for both application and API
   public URLs. With the default Vite port:

   ```env
   APPLICATION_BASE_URL=https://localhost:5173
   API_PUBLIC_URL=https://localhost:5173
   EXTERNAL_REDIRECT_URI=https://localhost:5173/api/v1/auth/callback
   EXTERNAL_POST_LOGOUT_REDIRECT_URI=https://localhost:5173/
   WORKFORCE_REDIRECT_URI=https://localhost:5173/api/v1/auth/workforce/callback
   WORKFORCE_POST_LOGOUT_REDIRECT_URI=https://localhost:5173/
   ```

   Keep the callback paths exact. If the web `PORT` changes, use that port in
   these URLs. The API remains on its configured HTTP port (usually `8080`); Vite
   forwards `/api` requests to it. Do not set `API_PUBLIC_URL` or either callback
   URI to `https://localhost:8080`—the API listener serves HTTP, not HTTPS.
5. Register the External ID and Workforce callback URLs in their respective
   Microsoft Entra app registrations. Use the matching post-logout URI if one
   is configured in the app registration.
6. Restart the API and start the web development server with `npm run dev`.
   Open `https://localhost:5173/sign-in`. For this flow, do not use `npm start`:
   Vite's production preview does not provide the development HTTPS certificate
   and `/api` proxy.

If only one certificate setting is provided, either file cannot be read, or the
certificate and private key do not match, Vite stops with a configuration error.
Leaving both settings blank preserves the regular HTTP development workflow.

### Troubleshooting `ERR_SSL_PROTOCOL_ERROR`

This error commonly means the browser requested HTTPS from a listener that only
speaks HTTP. For local sign-in, open the HTTPS web URL (`https://localhost:5173`)
and make sure the API's `API_PUBLIC_URL` and Entra callback URLs use that same
web origin. Do not browse to the API's HTTP port (`http://localhost:8080`) with
HTTPS or send Entra callbacks directly to it. The API readiness response marks
`API_PUBLIC_URL` invalid if it points to the API's own local HTTP port.
