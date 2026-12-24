/**
 * Zamena za Node modul `http` u browseru, samo onoliko koliko Express koristi. Nema mreže: zahtev pravi
 * `request` iz testova, a odgovor ostaje u memoriji. U testovima (Node) se koristi pravi `http`.
 */
import { EventEmitter } from "events";
import { Readable } from "stream";

export const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

type HeaderValue = string | number | readonly string[];

/** Express proverava da li veza još postoji i sluša njene događaje (npr. pre slanja stranice za 404). */
const createSocket = () =>
  Object.assign(new EventEmitter(), { readable: true, writable: true, encrypted: false, remoteAddress: "127.0.0.1", destroy() {} });

export class IncomingMessage extends Readable {
  method = "GET";
  url = "/";
  httpVersion = "1.1";
  httpVersionMajor = 1;
  httpVersionMinor = 1;
  complete = false;
  headers: Record<string, string> = {};
  socket = createSocket();
  connection = this.socket;

  _read() {}
}

export class ServerResponse extends EventEmitter {
  statusCode = 200;
  statusMessage = "";
  finished = false;
  headersSent = false;
  socket = createSocket();
  connection = this.socket;
  chunks: Uint8Array[] = [];
  private headerMap = new Map<string, HeaderValue>();

  constructor(readonly req: IncomingMessage) {
    super();
  }
  get writableEnded() {
    return this.finished;
  }
  get writableFinished() {
    return this.finished;
  }
  setHeader(name: string, value: HeaderValue) {
    // Ista greška kao u Node-u, jer je dvostruki odgovor česta greška početnika.
    if (this.headersSent) {
      throw Object.assign(new Error("Cannot set headers after they are sent to the client"), { code: "ERR_HTTP_HEADERS_SENT" });
    }
    this.headerMap.set(name.toLowerCase(), value);
    return this;
  }
  appendHeader(name: string, value: string) {
    const old = this.getHeader(name);
    return this.setHeader(name, old === undefined ? value : [...(Array.isArray(old) ? old : [String(old)]), value]);
  }
  getHeader(name: string) {
    return this.headerMap.get(name.toLowerCase());
  }
  getHeaders() {
    return Object.fromEntries(this.headerMap);
  }
  getHeaderNames() {
    return [...this.headerMap.keys()];
  }
  hasHeader(name: string) {
    return this.headerMap.has(name.toLowerCase());
  }
  removeHeader(name: string) {
    this.headerMap.delete(name.toLowerCase());
  }
  writeHead(status: number, headers?: Record<string, HeaderValue>) {
    this.statusCode = status;
    for (const [name, value] of Object.entries(headers ?? {})) this.setHeader(name, value);
    this.headersSent = true;
    return this;
  }
  flushHeaders() {
    this.headersSent = true;
  }
  write(chunk: string | Uint8Array) {
    this.headersSent = true;
    this.chunks.push(typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk);
    return true;
  }
  end(chunk?: string | Uint8Array) {
    if (this.finished) return this;
    if (chunk !== undefined && chunk !== null && typeof chunk !== "function") this.write(chunk);
    this.headersSent = true;
    this.finished = true;
    queueMicrotask(() => this.emit("finish"));
    return this;
  }
}

/** `app.listen(3000)` ne ruši kod, ali ništa ne otvara. */
export function createServer() {
  const server = Object.assign(new EventEmitter(), {
    listen(...args: unknown[]) {
      const callback = args.findLast((a) => typeof a === "function") as (() => void) | undefined;
      if (callback) queueMicrotask(callback);
      return server;
    },
    close() {
      return server;
    },
    address: () => ({ port: 3000 }),
  });
  return server;
}

const http = { METHODS, IncomingMessage, ServerResponse, createServer };
export default http;
