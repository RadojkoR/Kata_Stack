import { describe, expect, it } from "vitest";
import { getRunner } from "..";
import { createInProcessExpressWorker, createInProcessWorker } from "../testing";
import { dispatch } from "./dispatch";
import { createRequest } from "./request";
import type { IncomingMessage, ServerResponse } from "./shims/http";

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
const send = (handler: Handler, path = "/", body?: string) =>
  dispatch(handler, { method: body === undefined ? "GET" : "POST", path, headers: {}, body });

describe("zamena za http", () => {
  it("predaje zahtev i skuplja odgovor", async () => {
    const res = await send((req, out) => {
      out.statusCode = 201;
      out.setHeader("X-Path", req.url);
      out.write("a");
      out.end("š");
    }, "/x?y=1");
    expect(res).toEqual({ status: 201, headers: { "x-path": "/x?y=1" }, text: "aš" });
  });

  it("telo zahteva stiže kao tok podataka", async () => {
    const res = await send((req, out) => {
      let text = "";
      req.on("data", (chunk) => (text += new TextDecoder().decode(chunk)));
      req.on("end", () => out.end(text));
    }, "/", '{"a":"ž"}');
    expect(res.text).toBe('{"a":"ž"}');
  });

  it("zaglavlje posle slanja baca istu grešku kao Node", async () => {
    let code: string | undefined;
    await send((_req, out) => {
      out.end("ok");
      try {
        out.setHeader("X-Late", "1");
      } catch (e) {
        code = (e as { code?: string }).code;
      }
    });
    expect(code).toBe("ERR_HTTP_HEADERS_SENT");
  });

  it("više zaglavlja istog imena se spaja", async () => {
    const res = await send((_req, out) => {
      out.appendHeader("Set-Cookie", "a=1");
      out.appendHeader("Set-Cookie", "b=2");
      out.end();
    });
    expect(res.headers["set-cookie"]).toBe("a=1, b=2");
  });
});

describe("request iz testova", () => {
  const lines: string[] = [];
  const request = createRequest(dispatch, (line) => lines.push(line));

  it("objekat šalje kao JSON i čita JSON odgovor", async () => {
    const app: Handler = (req, res) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ type: req.headers["content-type"], custom: req.headers["x-a"] }));
    };
    const res = await request(app).post("/p").set("X-A", "1").send({ n: 1 });
    expect(res.body).toEqual({ type: "application/json", custom: "1" });
    expect(lines.at(-1)).toContain("POST /p → 200");
  });

  it("bez odgovora prijavljuje razumljivu grešku umesto čekanja", async () => {
    await expect(request(() => {}).get("/slow")).rejects.toMatchObject({ code: "no-response" });
  });

  it("app koji nije Express aplikacija", async () => {
    await expect(request(undefined).get("/")).rejects.toThrow("not an Express application");
  });
});

describe("Express zadatak", () => {
  const runner = getRunner("express", { createWorker: createInProcessWorker, createExpressWorker: createInProcessExpressWorker } as Parameters<typeof getRunner>[1]);
  const app = "const express = require('express'); const app = express(); app.get('/', (req, res) => { res.send('hi'); });";
  const test = (path: string) => `test('t', async () => { expect((await request(app).get('${path}')).text).toBe('hi'); });`;

  it("zahtevi vidljivih testova su u konzoli, a skrivenih nisu", async () => {
    const r = await runner.run({ code: app, tests: test("/"), hiddenTests: test("/?secret") });
    expect(r.tests.map((t) => t.passed)).toEqual([true, true]);
    expect(r.logs.map((l) => l.text)).toEqual(["GET / → 200 hi"]);
  });

  it("nepoznat paket", async () => {
    const r = await runner.run({ code: "require('fs');", tests: test("/") });
    expect(JSON.stringify(r.error)).toContain("Cannot find module 'fs'");
  });
});
