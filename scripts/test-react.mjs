// Proverava sve React zadatke u pravom browseru (Edge ili Chrome): rešenja prolaze, a početni kod ne.
// Putanja do browsera se može zadati sa CHROME_PATH. Pokretanje: `npm run test:react`.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyFiles, bundleFiles } from "../lib/runner/bundle.ts";
import { transpileJsx, transpileReactModule } from "../lib/runner/transpile.ts";

const PARALLEL = 4;
const RUN_TIMEOUT_MS = 8000;

const browserPaths = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter((p) => p && existsSync(p));
if (browserPaths.length === 0) {
  console.error("Nije nađen Edge ni Chrome. Zadaj putanju sa CHROME_PATH.");
  process.exit(1);
}

/** Zadaci: iz foldera sa sadržajem, ili iz JSON fajla `[{ id, runs: [{ label, code, shouldPass }], tests, hiddenTests }]`. */
function loadJobs() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], "utf8"));
  return ["content/exercises/react", "content/exercises/job"]
    .flatMap((root) => readdirSync(root, { recursive: true, encoding: "utf8" }).map((f) => path.join(root, f)))
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(f, "utf8")))
    .filter((e) => e.runtime === "iframe-react")
    .map((e) => ({
      id: e.id,
      tests: e.tests,
      hiddenTests: e.hiddenTests,
      runs: [
        ...e.solutions.map((s) => ({ label: s.label.sr, code: s.code, files: s.files && applyFiles(e.files, s.files), shouldPass: true })),
        { label: "početni kod", code: e.starterCode, files: e.files, shouldPass: false },
      ],
    }));
}

const server = createServer((req, res) => {
  if (req.url === "/") return res.setHeader("content-type", "text/html").end("<!doctype html><title>t</title>");
  const file = path.join("public", path.normalize(new URL(req.url, "http://x").pathname));
  if (!existsSync(file)) return res.writeHead(404).end();
  res.setHeader("content-type", file.endsWith(".js") ? "text/javascript" : "text/html").end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

const profile = mkdtempSync(path.join(tmpdir(), "kata-react-"));
/** Pokreće browser bez prozora. Vraća `null` ako se odmah ugasi, što Edge ume da uradi posle ažuriranja. */
function launch(browserPath, i) {
  const args = ["--headless", "--remote-debugging-port=0", `--user-data-dir=${path.join(profile, String(i))}`, "about:blank"];
  const browser = spawn(browserPath, args, { stdio: ["ignore", "ignore", "pipe"] });
  return new Promise((resolve) => {
    let out = "";
    browser.on("exit", () => resolve(null));
    browser.stderr.on("data", (d) => {
      out += d;
      const match = out.match(/ws:\/\/[^:]+:(\d+)/);
      if (match) resolve({ browser, port: match[1] });
    });
  });
}
let launched = null;
for (const [i, browserPath] of browserPaths.entries()) if (!launched) launched = await launch(browserPath, i);
if (!launched) {
  console.error(`Browser se ugasio pri pokretanju: ${browserPaths.join(", ")}`);
  process.exit(1);
}
const { browser, port } = launched;
const siteUrl = `http://127.0.0.1:${server.address().port}/`;

/** Otvara tab i vraća funkciju koja u njemu izvršava kod. Svaki tok ima svoj tab, jer okviri na istoj strani otimaju fokus jedan drugom. */
async function openTab() {
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?${siteUrl}`, { method: "PUT" })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve) => (ws.onopen = resolve));
  let nextId = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      waiting.set(++nextId, resolve);
      ws.send(JSON.stringify({ id: nextId, method, params }));
    });
  const evaluate = async (expression) => {
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  // Tab se ponaša kao da je izabran i u fokusu: inače browser usporava tajmere i ne pomera fokus.
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  while (!(await evaluate("location.port !== '' && document.readyState === 'complete'"))) await new Promise((r) => setTimeout(r, 50));
  return { send, evaluate };
}

/** Izvršava se u stranici: isto što i `createReactFrame`, samo bez aplikacije oko njega. */
function runInPage(input, timeoutMs) {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-forms");
    frame.setAttribute("allow", "focus-without-user-activation");
    frame.style.cssText = "position:fixed;inset:0;width:800px;height:600px;opacity:0";
    const result = { tests: [], logs: [] };
    const finish = (error) => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      frame.remove();
      resolve({ ...result, error });
    };
    const timer = setTimeout(() => finish("timeout"), timeoutMs);
    const onMessage = (e) => {
      if (e.source !== frame.contentWindow) return;
      if (e.data.type === "ready") frame.contentWindow.postMessage({ type: "run", input }, "*");
      else if (e.data.type === "test") result.tests.push(e.data.test);
      else if (e.data.type === "log") result.logs.push(e.data.log);
      else if (e.data.type === "done") finish(e.data.error);
    };
    window.addEventListener("message", onMessage);
    frame.src = "/react-frame/index.html";
    document.body.append(frame);
  });
}

let failed = 0;
let count = 0;
try {
  const queue = loadJobs().flatMap((job) => job.runs.map((run) => ({ job, run })));
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      const { evaluate } = await openTab();
      for (let item = queue.shift(); item; item = queue.shift()) {
        const { job, run } = item;
        let result;
        try {
          const input = {
            code: run.files
              ? bundleFiles(run.files.map((f) => ({ name: f.name, code: transpileReactModule(f.code) })))
              : transpileReactModule(run.code),
            tests: transpileJsx(job.tests),
            hiddenTests: job.hiddenTests && transpileJsx(job.hiddenTests),
          };
          result = await evaluate(`(${runInPage})(${JSON.stringify(input)}, ${RUN_TIMEOUT_MS})`);
        } catch (e) {
          result = { tests: [], logs: [], error: e.message };
        }
        count++;
        const passed = !result.error && result.tests.length > 0 && result.tests.every((t) => t.passed);
        // Rešenje ne sme ni da izazove upozorenje React-a (npr. lista bez `key`).
        const warnings = run.shouldPass ? result.logs.filter((l) => l.level !== "log") : [];
        if (passed === run.shouldPass && warnings.length === 0) continue;
        failed++;
        console.log(`✗ ${job.id} (${run.label}): ${run.shouldPass ? "ne prolazi" : "PROLAZI, a ne bi smelo"}`);
        if (run.shouldPass) console.log("  ", JSON.stringify({ ...result, tests: result.tests.filter((t) => !t.passed) }).slice(0, 700));
        else console.log(run.code ?? run.files.map((f) => `// ${f.name}\n${f.code}`).join("\n"));
      }
    }),
  );
} finally {
  await (await openTab()).send("Browser.close");
  await new Promise((resolve) => browser.on("exit", resolve));
  server.close();
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // Privremeni profil briše sistem ako ga browser još drži.
  }
}
console.log(`React zadaci: ${count - failed} od ${count} provera prolazi.`);
process.exit(failed ? 1 : 0);
