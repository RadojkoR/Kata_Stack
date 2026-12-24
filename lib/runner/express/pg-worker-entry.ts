import { PGlite } from "@electric-sql/pglite";
import "./shims/set-immediate";
import { executeTests, type ExecInput } from "../execute";
import { resetShop } from "../sql/execute";
import type { LogEntry } from "../types";
import { dispatch } from "./dispatch";
import { expressPgGlobals } from "./pg";

// Express i PostgreSQL u istom Worker-u. Baza se podiže čim se Worker napravi, pre nego što stigne kod.
const ctx = self as unknown as {
  postMessage(message: unknown): void;
  onmessage: ((e: { data: ExecInput }) => void) | null;
};

const ready = PGlite.create().then(async (db) => {
  await resetShop(db);
  return db;
});
ready.catch(() => {});

ctx.onmessage = async (e) => {
  try {
    const db = await ready;
    // Neuhvaćenu grešku iz rute Express ispisuje preko globalne konzole; prikazuje se korisniku, bez celog steka.
    console.error = (first: unknown) => {
      const log: LogEntry = { level: "error", text: String(first).split("\n")[0] };
      ctx.postMessage({ type: "log", log });
    };
    ctx.postMessage({ type: "started" });
    await executeTests(e.data, (m) => ctx.postMessage(m), expressPgGlobals(dispatch, db));
  } catch (error) {
    ctx.postMessage({ type: "done", error: (error as Error).message ?? String(error) });
  }
};
