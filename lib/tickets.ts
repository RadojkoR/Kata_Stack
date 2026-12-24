import type { Runtime, TicketExercise } from "@/types/exercise";
import type { ExerciseProgress } from "@/types/progress";

export const TICKET_STACKS = ["database", "backend", "frontend"] as const;
export type TicketStack = (typeof TICKET_STACKS)[number];

/** Deo sistema na kome se radi. */
export function ticketStack(runtime: Runtime): TicketStack {
  if (runtime === "sql") return "database";
  return runtime === "iframe-react" ? "frontend" : "backend";
}

export const TICKET_COLUMNS = ["todo", "doing", "done"] as const;
export type TicketColumn = (typeof TICKET_COLUMNS)[number];

/** Kolona na tabli. Zapis nastaje pri prvom pokretanju ili belešci, i tada je tiket "u toku". */
export function ticketColumn(progress: ExerciseProgress | undefined): TicketColumn {
  if (!progress) return "todo";
  return progress.status === "in_progress" ? "doing" : "done";
}

/** Tabla, po potrebi sa izabranim nivoom, da se povratak sa tiketa otvori na istom nivou. */
export const jobHref = (locale: string, level?: string) => `/${locale}/job${level ? `?level=${level}` : ""}`;

export type TicketMeta = Pick<TicketExercise, "key" | "kind" | "priority" | "level">;
