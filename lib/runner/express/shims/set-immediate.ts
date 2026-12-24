/** Browser nema `setImmediate`, a Express ga koristi (npr. pre slanja stranice za 404). Učitava se pre Express-a. */
const scope = globalThis as { setImmediate?: unknown };
scope.setImmediate ??= (run: (...args: unknown[]) => void, ...args: unknown[]) => setTimeout(run, 0, ...args);
export {};
