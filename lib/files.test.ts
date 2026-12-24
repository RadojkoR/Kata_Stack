import { describe, expect, it } from "vitest";
import { changedFiles, joinForAttempt, packEdits, unpackEdits } from "./files";

const classic = [{ name: "", code: "a" }];
const ticket = [
  { name: "app.js", code: "a" },
  { name: "db.js", code: "b" },
  { name: "schema.sql", code: "s", readonly: true },
];

describe("nacrt zadatka", () => {
  it("klasičan zadatak čuva sam kod, kao i ranije", () => {
    expect(packEdits(classic, { "": "x" })).toBe("x");
    expect(unpackEdits(classic, "x")).toEqual({ "": "x" });
  });

  it("tiket čuva samo izmenjene fajlove", () => {
    const draft = packEdits(ticket, { "app.js": "x", "db.js": "b" });
    expect(draft).toBe('{"app.js":"x"}');
    expect(unpackEdits(ticket, draft)).toEqual({ "app.js": "x" });
  });

  it("bez izmena nema nacrta", () => {
    expect(packEdits(classic, { "": "a" })).toBeNull();
    expect(packEdits(ticket, {})).toBeNull();
  });

  it("neispravan nacrt i nepoznati fajlovi se preskaču", () => {
    expect(unpackEdits(ticket, "nije json")).toEqual({});
    expect(unpackEdits(ticket, "null")).toEqual({});
    expect(unpackEdits(ticket, '{"old.js":"x","db.js":5,"schema.sql":"x"}')).toEqual({});
  });

  it("pokušaj beleži izmenjene fajlove sa imenima", () => {
    expect(joinForAttempt(classic, {})).toBe("a");
    expect(joinForAttempt(ticket, { "app.js": "x", "db.js": "y" })).toBe("// app.js\nx\n\n// db.js\ny");
    expect(changedFiles(ticket, { "app.js": "a" })).toEqual([]);
  });
});
