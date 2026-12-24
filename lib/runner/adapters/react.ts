import { transpileJsx, transpileReactModule } from "../transpile";
import type { RunInput, RunResult, Runner } from "../types";
import { createWorkerRunner, type WorkerFactory } from "./worker";

/** Adapter `iframe-react`: JSX se prevodi ovde, a izvršava u izolovanom okviru (iframe) u kome je React. */
export function createReactRunner(createFrame: WorkerFactory, options: Parameters<typeof createWorkerRunner>[1]): Runner {
  const inner = createWorkerRunner(createFrame, options);
  return {
    async run(input: RunInput): Promise<RunResult> {
      let code = "";
      let files: RunInput["files"];
      let current = "";
      try {
        if (input.files) {
          files = input.files.map((f) => {
            current = `${f.name}: `;
            return { name: f.name, code: transpileReactModule(f.code) };
          });
        } else code = transpileReactModule(input.code);
      } catch (e) {
        const error = { code: "transpile", message: current + (e as Error).message } as const;
        return { tests: [], logs: [], error, timedOut: false, durationMs: 0 };
      }
      return inner.run({
        ...input,
        code,
        files,
        tests: transpileJsx(input.tests),
        hiddenTests: input.hiddenTests && transpileJsx(input.hiddenTests),
      });
    },
  };
}
