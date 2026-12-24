import type { Runtime } from "@/types/exercise";

/** Okruženja za koja postoji adapter. `webcontainer` dolazi u Fazi 6. */
export const SUPPORTED_RUNTIMES: readonly Runtime[] = ["worker", "worker-ts", "types", "sql", "express", "iframe-react"];

/** Radni ekran postoji samo za klasične zadatke sa podržanim okruženjem; ostali tipovi dolaze u Fazi 4. */
export function isPlayable(exercise: { type: string; runtime: Runtime }): boolean {
  return exercise.type === "classic" && SUPPORTED_RUNTIMES.includes(exercise.runtime);
}
