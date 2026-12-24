import type { WorkerFactory } from "./adapters/worker";

/** Pravi Web Worker u browseru. Uvozi se samo iz klijentskog koda. */
export const createBrowserWorker: WorkerFactory = () =>
  new Worker(new URL("./worker-entry.ts", import.meta.url), { type: "module" }) as unknown as ReturnType<WorkerFactory>;

export const createExpressWorker: WorkerFactory = () =>
  new Worker(new URL("./express/worker-entry.ts", import.meta.url), { type: "module" }) as unknown as ReturnType<WorkerFactory>;

const newSqlWorker: WorkerFactory = () =>
  new Worker(new URL("./sql/worker-entry.ts", import.meta.url), { type: "module" }) as unknown as ReturnType<WorkerFactory>;

export const newExpressPgWorker: WorkerFactory = () =>
  new Worker(new URL("./express/pg-worker-entry.ts", import.meta.url), { type: "module" }) as unknown as ReturnType<WorkerFactory>;

export type SqlWorkers = { create: WorkerFactory; warmUp(): void; dispose(): void };

/**
 * Baza se podiže sekundu-dve, pa se sledeći Worker pravi unapred: pri otvaranju zadatka i posle svakog pokretanja.
 * Svaki se i dalje koristi samo jednom.
 */
export function createSqlWorkers(factory: WorkerFactory = newSqlWorker): SqlWorkers {
  let spare: ReturnType<WorkerFactory> | undefined;
  let disposed = false;
  const prepare = () => {
    const worker = factory();
    // Worker koji je pukao dok je čekao se odbacuje, da ga ne bi dobilo sledeće pokretanje.
    worker.onerror = () => {
      if (spare === worker) spare = undefined;
      worker.terminate();
    };
    spare = worker;
  };

  return {
    create() {
      const worker = spare ?? factory();
      worker.onerror = null;
      spare = undefined;
      const terminate = worker.terminate.bind(worker);
      // Sledeći se pravi tek kad se ovaj ugasi, da dve baze ne rade istovremeno.
      worker.terminate = () => {
        terminate();
        if (!disposed && !spare) prepare();
      };
      return worker;
    },
    warmUp() {
      disposed = false;
      if (!spare) prepare();
    },
    dispose() {
      disposed = true;
      spare?.terminate();
      spare = undefined;
    },
  };
}
