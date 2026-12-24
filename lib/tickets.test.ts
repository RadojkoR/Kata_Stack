import { describe, expect, it } from "vitest";
import type { ExerciseProgress } from "@/types/progress";
import { ticketColumn, ticketStack } from "./tickets";

const progress = (status: ExerciseProgress["status"]) => ({ status }) as ExerciseProgress;

describe("tabla sa tiketima", () => {
  it("kolona zavisi od napretka", () => {
    expect(ticketColumn(undefined)).toBe("todo");
    expect(ticketColumn(progress("in_progress"))).toBe("doing");
    expect(ticketColumn(progress("solved"))).toBe("done");
    expect(ticketColumn(progress("solved_with_help"))).toBe("done");
  });

  it("deo sistema zavisi od okruženja", () => {
    expect(ticketStack("sql")).toBe("database");
    expect(ticketStack("express-pg")).toBe("backend");
    expect(ticketStack("iframe-react")).toBe("frontend");
  });
});
