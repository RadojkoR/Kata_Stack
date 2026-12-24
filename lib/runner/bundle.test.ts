import { describe, expect, it } from "vitest";
import { applyFiles, bundleFiles } from "./bundle";
import { createWorkerRunner } from "./adapters/worker";
import { createInProcessExpressWorker } from "./testing";

const runner = createWorkerRunner(createInProcessExpressWorker);
const run = (files: Record<string, string>, tests: string) =>
  runner.run({ code: "", files: Object.entries(files).map(([name, code]) => ({ name, code })), tests });

describe("bundleFiles", () => {
  it("učitava fajlove preko relativnih putanja i pamti ih", async () => {
    const r = await run(
      {
        "app.js": "const a = require('./lib/a'); const b = require('./lib/b.js'); module.exports = { sum: a.n + b.n, same: a.state === b.state };",
        "lib/a.js": "module.exports = { n: 1, state: require('../state') };",
        "lib/b.js": "exports.n = 2; exports.state = require('../state');",
        "state.js": "module.exports = {};",
      },
      "test('t', () => expect(load('app.js')).toEqual({ sum: 3, same: true }));",
    );
    expect(r.error).toBeUndefined();
    expect(r.tests).toEqual([{ name: "t", passed: true }]);
  });

  it("greška u sintaksi kaže u kom je fajlu", async () => {
    const r = await run({ "app.js": "require('./b')", "b.js": "const = 1" }, "load('app.js');");
    expect(r.error).toMatchObject({ code: "exception", message: expect.stringMatching(/^SyntaxError: b\.js: /) });
  });

  it("nepostojeći modul kaže ko ga je tražio", async () => {
    const r = await run({ "app.js": "require('./nope')" }, "load('app.js');");
    expect(r.error).toMatchObject({ message: "Error: Cannot find module './nope' (app.js)" });
  });

  it("App.jsx je dostupan testovima kao App", () => {
    expect(bundleFiles([{ name: "App.jsx", code: "" }])).toContain('const App = load("App.jsx").default;');
    expect(bundleFiles([{ name: "app.js", code: "" }])).not.toContain("const App");
  });

  it("applyFiles menja postojeće i dodaje nove fajlove", () => {
    const base = [{ name: "a", code: "1" }, { name: "b", code: "2" }];
    expect(applyFiles(base, [{ name: "b", code: "3" }, { name: "c", code: "4" }])).toEqual([
      { name: "a", code: "1" },
      { name: "b", code: "3" },
      { name: "c", code: "4" },
    ]);
  });
});
