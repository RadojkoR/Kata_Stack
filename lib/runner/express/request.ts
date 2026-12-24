import { AssertionError } from "../test-lib/expect";

/** `request(app).get("/products")` iz testova, po uzoru na biblioteku supertest. */

export type RawRequest = { method: string; path: string; headers: Record<string, string>; body?: string };
export type RawResponse = { status: number; headers: Record<string, string>; text: string };

/** Šalje zahtev aplikaciji: u browseru bez mreže (`dispatch.ts`), u testovima pravim HTTP-om. */
export type Transport = (app: unknown, req: RawRequest) => Promise<RawResponse>;

export type TestResponse = RawResponse & { body: unknown };

export const RESPONSE_TIMEOUT_MS = 700;

const METHODS = ["get", "post", "put", "patch", "delete"] as const;

class TestRequest implements PromiseLike<TestResponse> {
  private headers: Record<string, string> = {};
  private body?: string;

  constructor(
    private app: unknown,
    private method: string,
    private path: string,
    private transport: Transport,
    private onResponse: (line: string) => void,
  ) {}

  set(name: string, value: string) {
    this.headers[name.toLowerCase()] = value;
    return this;
  }
  /** Objekat se šalje kao JSON, a string onakav kakav je. */
  send(body: unknown) {
    const isText = typeof body === "string";
    this.headers["content-type"] ??= isText ? "text/plain" : "application/json";
    this.body = isText ? body : JSON.stringify(body);
    return this;
  }

  private async run(): Promise<TestResponse> {
    if (typeof this.app !== "function") throw new TypeError("request(app): app is not an Express application");
    const label = `${this.method} ${this.path}`;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        this.onResponse(`${label} → …`);
        reject(new AssertionError("no-response", "request", label, ""));
      }, RESPONSE_TIMEOUT_MS);
    });
    try {
      const raw = await Promise.race([
        this.transport(this.app, { method: this.method, path: this.path, headers: this.headers, body: this.body }),
        timeout,
      ]);
      const text = raw.text.length > 300 ? `${raw.text.slice(0, 300)}…` : raw.text;
      this.onResponse(`${label} → ${raw.status}${text ? ` ${text}` : ""}`);
      const isJson = /\bjson\b/.test(raw.headers["content-type"] ?? "");
      return { ...raw, body: isJson && raw.text ? JSON.parse(raw.text) : {} };
    } finally {
      clearTimeout(timer);
    }
  }

  then<A = TestResponse, B = never>(ok?: ((r: TestResponse) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, fail);
  }
}

export function createRequest(transport: Transport, onResponse: (line: string) => void) {
  return (app: unknown) =>
    Object.fromEntries(
      METHODS.map((m) => [m, (path: string) => new TestRequest(app, m.toUpperCase(), path, transport, onResponse)]),
    ) as Record<(typeof METHODS)[number], (path: string) => TestRequest>;
}
