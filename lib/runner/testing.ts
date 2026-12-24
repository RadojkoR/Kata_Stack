/** Pomoćni kod samo za Vitest: pokreće isti kod van browsera. Ne uvozi se iz aplikacije. */
import { Worker } from "node:worker_threads";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";
import { executeTests, type ExecInput, type ExtraGlobals } from "./execute";
import { executeSql, resetShop, type SqlInput } from "./sql/execute";
import { createServer } from "node:http";
import { expressGlobals } from "./express/globals";
import { expressPgGlobals } from "./express/pg";
import type { Transport } from "./express/request";
import type { TypeChecker } from "./adapters/worker-ts";
import type { WorkerFactory, WorkerLike } from "./adapters/worker";
import { WEB_API_DTS } from "./test-lib/web-dts";

/** Pravi HTTP: potvrđuje da se zadaci ponašaju kao na pravom serveru, a ne samo uz naše zamene. */
const httpTransport: Transport = async (app, { method, path, headers, body }) => {
  const server = createServer(app as Parameters<typeof createServer>[1]);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as { port: number };
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers, body, redirect: "manual" });
    return { status: res.status, headers: Object.fromEntries(res.headers), text: await res.text() };
  } finally {
    server.closeAllConnections();
    server.close();
  }
};

/** Express zadaci u istom procesu, preko pravog HTTP-a na slobodnom portu. */
export const createInProcessExpressWorker: WorkerFactory = () => inProcessWorker(expressGlobals(httpTransport));

/** Express sa bazom: ista baza kao za SQL zadatke u procesu, vraćena na početak pre svakog pokretanja. */
export function createInProcessExpressPgWorker(): WorkerFactory {
  let db: Promise<PGlite> | undefined;
  return () => {
    let inner: WorkerLike | undefined;
    let terminated = false;
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage(message) {
        void (async () => {
          const ready = await (db ??= PGlite.create());
          await resetShop(ready);
          if (terminated) return;
          w.onmessage?.({ data: { type: "started" } });
          inner = inProcessWorker(expressPgGlobals(httpTransport, ready));
          inner.onmessage = (e) => w.onmessage?.(e);
          inner.postMessage(message);
        })();
      },
      terminate() {
        terminated = true;
        inner?.terminate();
      },
    };
    return w;
  };
}

/** "Worker" koji izvršava test u istom procesu. Ne može da prekine beskonačnu petlju. */
export const createInProcessWorker: WorkerFactory = () => inProcessWorker();

function inProcessWorker(extraGlobals?: ExtraGlobals): WorkerLike {
  let terminated = false;
  const w: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage(message) {
      setTimeout(() => {
        void executeTests(
          message as ExecInput,
          (out) => {
            setTimeout(() => {
              if (!terminated) w.onmessage?.({ data: out });
            }, 0);
          },
          extraGlobals,
        );
      }, 0);
    },
    terminate() {
      terminated = true;
    },
  };
  return w;
}

/**
 * SQL "Worker" u istom procesu. Baza je zajednička (podizanje traje sekundu-dve); `executeSql` je vraća na
 * početno stanje pre svake provere. Pokretanja zato ne smeju da idu paralelno.
 */
export function createInProcessSqlWorker(): WorkerFactory {
  let db: Promise<PGlite> | undefined;
  return () => {
    let terminated = false;
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage(message) {
        void (async () => {
          const ready = await (db ??= PGlite.create());
          const emit = (data: unknown) => {
            if (!terminated) w.onmessage?.({ data });
          };
          emit({ type: "started" });
          await executeSql(ready, message as SqlInput, emit);
        })();
      },
      terminate() {
        terminated = true;
      },
    };
    return w;
  };
}

/** Pravi Node `worker_threads` Worker iz fajla, sa istim sučeljem kao Web Worker. */
export function createNodeWorker(file: string): WorkerFactory {
  return () => {
    const nodeWorker = new Worker(file);
    const w: WorkerLike = {
      onmessage: null,
      onerror: null,
      postMessage: (m) => nodeWorker.postMessage(m),
      terminate: () => void nodeWorker.terminate(),
    };
    nodeWorker.on("message", (data) => w.onmessage?.({ data }));
    nodeWorker.on("error", (e) => w.onerror?.({ message: e.message }));
    return w;
  };
}

/** Provera tipova preko TypeScript kompajlera; u browseru to radi Monaco. */
export function createTsChecker(): TypeChecker {
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.es2022.d.ts"],
    types: [],
    skipLibCheck: true,
  };

  // Biblioteke se parsiraju samo jednom: bez toga svaka provera traje dovoljno dugo da okine timeout testova.
  const libs = new Map<string, ts.SourceFile | undefined>();
  const webFile = ts.createSourceFile("web-api.d.ts", WEB_API_DTS, ts.ScriptTarget.ES2022);

  return async (source) => {
    const host = ts.createCompilerHost(options);
    const getSourceFile = host.getSourceFile.bind(host);
    const fileExists = host.fileExists.bind(host);
    const readFile = host.readFile.bind(host);
    host.getSourceFile = (name, ...rest) => {
      if (name === "main.ts") return ts.createSourceFile(name, source, ts.ScriptTarget.ES2022);
      if (name === "web-api.d.ts") return webFile;
      if (!libs.has(name)) libs.set(name, getSourceFile(name, ...rest));
      return libs.get(name);
    };
    host.fileExists = (name) => name === "main.ts" || name === "web-api.d.ts" || fileExists(name);
    host.readFile = (name) => (name === "main.ts" ? source : readFile(name));

    const program = ts.createProgram(["web-api.d.ts", "main.ts"], options, host);
    return ts
      .getPreEmitDiagnostics(program)
      .filter((d) => d.file?.fileName === "main.ts" && d.start !== undefined)
      .map((d) => {
        const { line, character } = d.file!.getLineAndCharacterOfPosition(d.start!);
        return { line: line + 1, column: character + 1, message: ts.flattenDiagnosticMessageText(d.messageText, "\n") };
      });
  };
}
