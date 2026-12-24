import type { SqlOutMessage } from "../sql/execute";
import type { RunError, RunInput, RunResult, Runner, SqlOutput, TestResult } from "../types";
import type { WorkerFactory, WorkerLike } from "./worker";

export const SQL_TIMEOUT_MS = 5000;
/** Podizanje baze (pri prvom otvaranju i preuzimanje) ne ulazi u vreme izvršavanja, ali ne sme da traje večno. */
export const SQL_LOAD_TIMEOUT_MS = 60_000;

/** Adapter `sql`: PostgreSQL (PGlite) u Web Worker-u. Svako pokretanje dobija svoj Worker i svoju bazu u memoriji. */
export function createSqlRunner(createWorker: WorkerFactory, loadTimeoutMs = SQL_LOAD_TIMEOUT_MS): Runner {
  return {
    run(input: RunInput): Promise<RunResult> {
      const timeoutMs = input.timeoutMs ?? SQL_TIMEOUT_MS;
      let started = performance.now();
      const tests: TestResult[] = [];
      let sql: SqlOutput | undefined;

      return new Promise<RunResult>((resolve) => {
        let finished = false;
        let worker: WorkerLike | undefined;

        const finish = (error?: RunError) => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          worker?.terminate();
          const timedOut = error?.code === "timeout";
          resolve({ tests, logs: [], sql, error, timedOut, durationMs: Math.round(performance.now() - started) });
        };

        let timer = setTimeout(() => finish({ code: "sql-load", message: "timeout" }), loadTimeoutMs);

        try {
          worker = createWorker();
        } catch (e) {
          finish({ code: "worker", message: (e as Error).message });
          return;
        }

        worker.onmessage = (e) => {
          if (finished) return;
          const m = e.data as SqlOutMessage;
          if (m.type === "started") {
            clearTimeout(timer);
            started = performance.now();
            timer = setTimeout(() => finish({ code: "timeout", ms: timeoutMs }), timeoutMs);
          } else if (m.type === "output") sql = m.output;
          else if (m.type === "test") tests.push(m.test);
          else finish(m.error);
        };
        worker.onerror = (e) => finish({ code: "worker", message: e.message || "Worker error" });

        worker.postMessage({ code: input.files?.[0].code ?? input.code, tests: input.tests, hiddenTests: input.hiddenTests });
      });
    },
  };
}
