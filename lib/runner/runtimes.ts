import type { Runtime } from "@/types/exercise";

/** Okruženja za koja postoji adapter. `webcontainer` dolazi u Fazi 6. */
export const SUPPORTED_RUNTIMES: readonly Runtime[] = ["worker", "worker-ts", "types", "sql", "express", "express-pg", "iframe-react"];

/** Radni ekran postoji za klasične zadatke i tikete sa podržanim okruženjem; ostali tipovi dolaze u Fazi 4. */
export function isPlayable(exercise: { type: string; runtime: Runtime }): boolean {
  return (exercise.type === "classic" || exercise.type === "ticket") && SUPPORTED_RUNTIMES.includes(exercise.runtime);
}
