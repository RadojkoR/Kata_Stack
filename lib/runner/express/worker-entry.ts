import "./shims/set-immediate";
import { executeTests, type ExecInput } from "../execute";
import type { LogEntry } from "../types";
import { dispatch } from "./dispatch";
import { expressGlobals } from "./globals";

const ctx = self as unknown as {
  postMessage(message: unknown): void;
  onmessage: ((e: { data: ExecInput }) => void) | null;
};

// Express neuhvaćenu grešku iz rute ispisuje preko globalne konzole; prikazujemo je korisniku (bez celog steka).
console.error = (first: unknown) => {
  const log: LogEntry = { level: "error", text: String(first).split("\n")[0] };
  ctx.postMessage({ type: "log", log });
};

ctx.onmessage = (e) => {
  ctx.postMessage({ type: "started" });
  void executeTests(e.data, (m) => ctx.postMessage(m), expressGlobals(dispatch));
};
