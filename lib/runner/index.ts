import type { Runtime } from "@/types/exercise";
import { createReactRunner } from "./adapters/react";
import { createSqlRunner } from "./adapters/sql";
import { createTypesRunner } from "./adapters/types-only";
import { createWorkerRunner, type WorkerFactory } from "./adapters/worker";
import { createWorkerTsRunner, type TypeChecker } from "./adapters/worker-ts";
import type { RunInput, RunResult, Runner } from "./types";

export * from "./types";
export type { TypeChecker, WorkerFactory };

export class UnsupportedRuntimeError extends Error {
  constructor(readonly runtime: Runtime) {
    super(`Runtime "${runtime}" is not supported yet`);
    this.name = "UnsupportedRuntimeError";
  }
}

export interface RunnerDeps {
  createWorker: WorkerFactory;
  /** Obavezan za `types`, opcion za `worker-ts` (u browseru ga daje Monaco). */
  typeCheck?: TypeChecker;
  /** Obavezan za `sql`: Worker u kome radi baza. */
  createSqlWorker?: WorkerFactory;
  /** Obavezan za `express`: Worker u kome je učitan Express. */
  createExpressWorker?: WorkerFactory;
  /** Obavezan za `express-pg`: Worker sa Express-om i bazom. */
  createExpressPgWorker?: WorkerFactory;
  /** Obavezan za `iframe-react`: izolovani okvir sa React-om, sa istim sučeljem kao Worker. */
  createReactFrame?: WorkerFactory;
}

const LOAD_TIMEOUT_MS = 60_000;

/** UI ne zna gde se kod izvršava: zadatak kaže `runtime`, a ovde se bira adapter. */
export function getRunner(runtime: Runtime, deps: RunnerDeps): Runner {
  switch (runtime) {
    case "worker":
      return createWorkerRunner(deps.createWorker);
    case "worker-ts":
      return createWorkerTsRunner(deps.createWorker, deps.typeCheck);
    case "types":
      if (!deps.typeCheck) throw new Error('Runtime "types" requires a typeCheck function');
      return createTypesRunner(deps.typeCheck);
    case "sql":
      if (!deps.createSqlWorker) throw new Error('Runtime "sql" requires createSqlWorker');
      return createSqlRunner(deps.createSqlWorker);
    case "express":
      if (!deps.createExpressWorker) throw new Error('Runtime "express" requires createExpressWorker');
      return createWorkerRunner(deps.createExpressWorker, { timeoutMs: 8000, loadMs: LOAD_TIMEOUT_MS });
    case "express-pg":
      if (!deps.createExpressPgWorker) throw new Error('Runtime "express-pg" requires createExpressPgWorker');
      return createWorkerRunner(deps.createExpressPgWorker, { timeoutMs: 8000, loadMs: LOAD_TIMEOUT_MS });
    case "iframe-react":
      if (!deps.createReactFrame) throw new Error('Runtime "iframe-react" requires createReactFrame');
      return createReactRunner(deps.createReactFrame, { timeoutMs: 5000, loadMs: LOAD_TIMEOUT_MS });
    default:
      throw new UnsupportedRuntimeError(runtime);
  }
}

export function runCode(runtime: Runtime, input: RunInput, deps: RunnerDeps): Promise<RunResult> {
  return getRunner(runtime, deps).run(input);
}
