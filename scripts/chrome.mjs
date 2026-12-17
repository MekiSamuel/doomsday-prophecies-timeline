// Minimal headless Chrome driver and static server, so the repo needs no packages.
// Used by scripts/build_site.mjs and tests/browser.mjs. Needs Node 22+.

import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".xml": "application/xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

export async function serve(root) {
  const base = path.resolve(root);
  const server = http.createServer((req, res) => {
    let file = path.resolve(base, `.${decodeURIComponent(new URL(req.url, "http://x").pathname)}`);
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(fs.readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export async function openChrome() {
  const executable = CHROME_PATHS.find((p) => p && fs.existsSync(p));
  if (!executable) throw new Error("Chrome not found. Set CHROME_PATH to its location.");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "doomsday-chrome-"));
  const chrome = spawn(executable, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    ...(process.env.CI ? ["--no-sandbox"] : []),
    "about:blank",
  ]);

  const endpoint = await new Promise((resolve, reject) => {
    let log = "";
    const timer = setTimeout(() => reject(new Error(`Chrome did not start.\n${log}`)), 30000);
    chrome.stderr.on("data", (chunk) => {
      log += chunk;
      const match = log.match(/ws:\/\/\S+/);
      if (match) {
        clearTimeout(timer);
        resolve(match[0]);
      }
    });
  });
  const targets = await (await fetch(`http://127.0.0.1:${new URL(endpoint).port}/json`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));

  let nextId = 0;
  const pending = new Map();
  const errors = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    } else if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;
      errors.push(details.exception?.description || details.text);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });

  const run = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result.value;
  };

  await send("Page.enable");
  await send("Runtime.enable");

  return {
    errors,
    send,
    run,
    size: (width, height, mobile = false) =>
      send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile }),
    media: (scheme, motion = "reduce") =>
      send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-color-scheme", value: scheme },
          { name: "prefers-reduced-motion", value: motion },
        ],
      }),
    // Resolves once `ready` is true in the new page
    async go(url, ready = "document.readyState === 'complete'") {
      await run("window.__old = true").catch(() => {});
      await send("Page.navigate", { url });
      await this.until(`!window.__old && (${ready})`, `${url} to load`);
    },
    async until(expression, label = expression) {
      for (let i = 0; i < 200; i++) {
        if (await run(expression).catch(() => false)) return;
        await wait(50);
      }
      throw new Error(`Timed out waiting for ${label}`);
    },
    async screenshot(options = { format: "png" }) {
      return Buffer.from((await send("Page.captureScreenshot", options)).data, "base64");
    },
    async close() {
      const exited = new Promise((resolve) => chrome.once("exit", resolve));
      await Promise.race([send("Browser.close").catch(() => {}), wait(2000)]);
      await Promise.race([exited, wait(5000)]);
      if (chrome.exitCode === null) chrome.kill();
      try {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Windows can hold on to the temporary profile for a moment
      }
    },
  };
}
