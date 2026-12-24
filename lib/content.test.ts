import { describe, expect, it } from "vitest";
import { getExercises } from "./content";
import { getRunner } from "./runner";
import { allPassed } from "./runner/types";
import { SUPPORTED_RUNTIMES } from "./runner/runtimes";
import { applyFiles } from "./runner/bundle";
import { createInProcessExpressPgWorker, createInProcessExpressWorker, createInProcessSqlWorker, createInProcessWorker, createTsChecker } from "./runner/testing";

/**
 * Svaki zadatak mora biti rešiv: sva njegova rešenja prolaze vidljive i skrivene testove,
 * a početni kod ne sme da prođe (inače zadatak nema smisla).
 * React zadaci traže pravi browser, pa njih na isti način proverava `npm run test:react`.
 */
const deps = { createWorker: createInProcessWorker, typeCheck: createTsChecker(), createSqlWorker: createInProcessSqlWorker(), createExpressWorker: createInProcessExpressWorker, createExpressPgWorker: createInProcessExpressPgWorker() };

describe.each(getExercises().filter((e) => e.type === "classic" && SUPPORTED_RUNTIMES.includes(e.runtime) && e.runtime !== "iframe-react"))(
  "zadatak $id",
  (exercise) => {
    if (exercise.type !== "classic") return;
    const runner = getRunner(exercise.runtime, deps);

    it.each(exercise.solutions.map((s) => [s.label, s.code] as const))("rešenje '%s' prolazi sve testove", async (_label, code) => {
      const r = await runner.run({ code, tests: exercise.tests, hiddenTests: exercise.hiddenTests });
      expect(r.error).toBeUndefined();
      expect(r.tests.filter((t) => !t.passed)).toEqual([]);
      expect(allPassed(r)).toBe(true);
      // Greške tipova ne obaraju zadatak, ali naše rešenje ne sme da ih prikaže u editoru.
      expect(r.typeErrors ?? []).toEqual([]);
    });

    it("početni kod ne prolazi testove", async () => {
      const r = await runner.run({ code: exercise.starterCode, tests: exercise.tests, hiddenTests: exercise.hiddenTests });
      expect(allPassed(r)).toBe(false);
    });
  },
);

describe.each(getExercises().filter((e) => e.type === "ticket" && e.runtime !== "iframe-react"))("tiket $id", (ticket) => {
  if (ticket.type !== "ticket") return;
  const runner = getRunner(ticket.runtime, deps);
  const run = (files: typeof ticket.files) => runner.run({ code: "", files, tests: ticket.tests, hiddenTests: ticket.hiddenTests });

  it.each(ticket.solutions.map((s) => [s.label.sr, s.files] as const))("rešenje '%s' prolazi sve testove", async (_label, changed) => {
    const r = await run(applyFiles(ticket.files, changed));
    expect(r.error).toBeUndefined();
    expect(r.tests.filter((t) => !t.passed)).toEqual([]);
    expect(allPassed(r)).toBe(true);
  });

  it("početni kod se učitava, ali ne prolazi testove", async () => {
    const r = await run(ticket.files);
    expect(r.error).toBeUndefined();
    expect(allPassed(r)).toBe(false);
  });
});

describe("objašnjenje rešenja", () => {
  it("svako rešenje svakog klasičnog zadatka ima objašnjenje po linijama", () => {
    const missing = getExercises().flatMap((e) =>
      e.type === "classic" ? e.solutions.flatMap((s, i) => (s.walkthrough ? [] : [`${e.id} (rešenje ${i + 1})`])) : [],
    );
    expect(missing).toEqual([]);
  });
});
