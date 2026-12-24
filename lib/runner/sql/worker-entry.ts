import { PGlite } from "@electric-sql/pglite";
import { executeSql, type SqlInput, type SqlOutMessage } from "./execute";

// Ulazna tačka SQL Worker-a. Baza se podiže čim se Worker napravi, pre nego što stigne kod.
const ctx = self as unknown as {
  postMessage(message: SqlOutMessage): void;
  onmessage: ((e: { data: SqlInput }) => void) | null;
};

const ready = PGlite.create();
// Greška se prijavljuje kad stigne kod; ovo samo sprečava "unhandled rejection" pre toga.
ready.catch(() => {});

ctx.onmessage = async (e) => {
  try {
    const db = await ready;
    ctx.postMessage({ type: "started" });
    await executeSql(db, e.data, (m) => ctx.postMessage(m));
  } catch (error) {
    ctx.postMessage({ type: "done", error: { code: "sql-load", message: (error as Error).message ?? String(error) } });
  }
};
