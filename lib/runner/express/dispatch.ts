import { IncomingMessage, ServerResponse } from "./shims/http";
import type { Transport } from "./request";

/** Predaje zahtev Express aplikaciji bez mreže i čeka kraj odgovora. Radi samo uz zamenu za `http` iz `shims`. */
export const dispatch: Transport = (app, { method, path, headers, body }) =>
  new Promise((resolve) => {
    const req = new IncomingMessage();
    req.method = method;
    req.url = path;
    req.headers = { host: "localhost", ...headers };
    const bytes = body === undefined ? undefined : new TextEncoder().encode(body);
    if (bytes) {
      req.headers["content-length"] = String(bytes.length);
      req.push(bytes);
    }
    req.push(null);
    req.complete = true;

    const res = new ServerResponse(req);
    res.on("finish", () => {
      const all = new Uint8Array(res.chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of res.chunks) {
        all.set(c, at);
        at += c.length;
      }
      const out = Object.entries(res.getHeaders()).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v)]);
      resolve({ status: res.statusCode, headers: Object.fromEntries(out), text: new TextDecoder().decode(all) });
    });
    (app as (req: unknown, res: unknown) => void)(req, res);
  });
