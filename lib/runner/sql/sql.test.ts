import { describe, expect, it } from "vitest";
import { createSqlRunner } from "../adapters/sql";
import type { WorkerLike } from "../adapters/worker";
import { createSqlWorkers } from "../browser-worker";
import { failureMessage, runErrorMessage } from "../messages";
import { createInProcessSqlWorker } from "../testing";
import { allPassed } from "../types";
import sr from "@/i18n/dictionaries/sr.json";
import { sqlChecksProblem } from "./checks";
import { MAX_SHOWN_ROWS } from "./execute";

const runner = createSqlRunner(createInProcessSqlWorker());
const one = (check: object) => JSON.stringify([{ name: "t", ...check }]);
const cities = { columns: ["name"], rows: [["Marko"], ["Sara"]] };
const run = (code: string, check: object = cities, hidden?: object) =>
  runner.run({ code, tests: one(check), hiddenTests: hidden && one(hidden) });

describe("sql runner", () => {
  it("prolazi kad se rezultat poklapa, bez obzira na redosled", async () => {
    const r = await run("SELECT name FROM customers WHERE city = 'Novi Sad' ORDER BY id DESC");
    expect(allPassed(r)).toBe(true);
    expect(r.sql).toMatchObject({ table: { columns: ["name"], total: 2 }, changed: 0, empty: false });
  });

  it("razlikuje zašto rezultat nije dobar", async () => {
    const code = async (sql: string, check: object = cities) => (await run(sql, check)).tests[0].failure?.code;
    expect(await code("SELECT name AS n FROM customers WHERE city = 'Novi Sad'")).toBe("sql-columns");
    expect(await code("SELECT name FROM customers")).toBe("sql-row-count");
    expect(await code("SELECT name FROM customers WHERE id < 3")).toBe("sql-rows");
    expect(await code("SELECT name FROM customers WHERE city = 'Novi Sad' ORDER BY id DESC", { ...cities, ordered: true })).toBe("sql-order");
    expect(await code("UPDATE products SET price = 1")).toBe("sql-no-result");
    expect(await code("")).toBe("sql-no-result");
  });

  it("ponavljanje istog reda se računa", async () => {
    const check = { columns: ["x"], rows: [[1], [1], [2]] };
    expect(allPassed(await run("VALUES (1), (1), (2)", { ...check, columns: ["column1"] }))).toBe(true);
    expect(allPassed(await run("VALUES (1), (2), (2)", { ...check, columns: ["column1"] }))).toBe(false);
  });

  it("vrednosti: datum kao tekst, brojevi kao brojevi, NULL, true, i dve kolone istog imena", async () => {
    const r = await run(
      "SELECT o.order_date AS d, 2.50 AS n, avg(1) AS a, NULL AS e, true AS b, o.id AS x, c.id AS x, '5' AS s FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = 2 GROUP BY o.id, c.id",
      { columns: ["d", "n", "a", "e", "b", "x", "x", "s"], rows: [["2025-01-15", 2.5, 1, null, true, 2, 2, "5"]] },
    );
    expect(r.tests).toEqual([{ name: "t", passed: true }]);
  });

  it("tekst '5' nije isto što i broj 5", async () => {
    expect(allPassed(await run("SELECT '5' AS x", { columns: ["x"], rows: [[5]] }))).toBe(false);
  });

  it("greška u SQL-u se vraća sa linijom, i posle znakova van osnovnog Unicode opsega", async () => {
    const r = await run("SELECT name -- 😀😀😀\nFROM customers\nWHER id = 1");
    expect(r.error).toMatchObject({ code: "sql", line: 3 });
    expect(r.tests).toEqual([]);
    expect(runErrorMessage(r.error!, sr.runner)).toMatch(/^Greška u SQL-u, red 3: syntax error/);
  });

  it("INSERT/UPDATE/DELETE: provera čita tabelu posle izvršavanja, a ekran dobija stanje i broj promena", async () => {
    const r = await run("DELETE FROM order_items WHERE order_id = 1", {
      query: "SELECT count(*) AS n FROM order_items",
      columns: ["n"],
      rows: [[8]],
    });
    expect(allPassed(r)).toBe(true);
    expect(r.sql).toMatchObject({ changed: 2, after: { rows: [[8]] } });
  });

  it("skriveni test koristi druge podatke i ne otkriva ništa osim rednog broja", async () => {
    const hidden = { ...cities, setup: "DELETE FROM customers WHERE id = 5", rows: [["Marko"]] };
    const good = await run("SELECT name FROM customers WHERE city = 'Novi Sad'", cities, hidden);
    expect(allPassed(good)).toBe(true);
    const typed = await run("SELECT * FROM (VALUES ('Marko'), ('Sara')) AS t (name)", cities, hidden);
    expect(typed.tests[1]).toEqual({ name: "", hidden: true, hiddenIndex: 1, passed: false });
  });

  it("svaka provera kreće od čiste baze, i posle DROP, nove šeme i nezavršene transakcije", async () => {
    const mess = "BEGIN; CREATE SCHEMA mine; CREATE TABLE mine.t (x int); SET search_path = mine; DROP TABLE public.order_items";
    await run(mess);
    await run("CREATE SCHEMA mine; SET search_path = mine; DROP TABLE public.order_items");
    const r = await run("CREATE SCHEMA mine; SELECT name FROM customers WHERE city = 'Novi Sad'", cities, cities);
    expect(allPassed(r)).toBe(true);
  });

  it("veliki rezultat se skraćuje za prikaz, a ukupan broj ostaje tačan", async () => {
    const r = await run("SELECT generate_series(1, 1000) AS name");
    expect(r.sql?.table).toMatchObject({ total: 1000 });
    expect(r.sql?.table?.rows).toHaveLength(MAX_SHOWN_ROWS);
    expect(failureMessage(r.tests[0], sr.runner)).toBe("Očekivano redova: 2, dobijeno: 1000.");
  });
});

/** Worker kojim test ručno upravlja. */
function fakeWorker() {
  const w = { onmessage: null, onerror: null, terminated: 0, postMessage() {}, terminate() { w.terminated++; } } as WorkerLike & { terminated: number };
  return w;
}

describe("sql adapter", () => {
  const input = { code: "x", tests: "[]", timeoutMs: 20 };

  it("vreme se meri tek od podignute baze; upit koji ne staje se prekida", async () => {
    const w = fakeWorker();
    const result = createSqlRunner(() => w).run(input);
    await new Promise((r) => setTimeout(r, 60));
    expect(w.terminated).toBe(0);
    w.onmessage?.({ data: { type: "started" } });
    expect(await result).toMatchObject({ timedOut: true, error: { code: "timeout", ms: 20 } });
    expect(w.terminated).toBe(1);
  });

  it("baza koja se nikad ne podigne daje grešku učitavanja", async () => {
    const r = await createSqlRunner(fakeWorker, 20).run(input);
    expect(r).toMatchObject({ timedOut: false, error: { code: "sql-load" } });
  });
});

describe("createSqlWorkers", () => {
  it("priprema sledeći Worker unapred, svaki koristi jednom i gasi ih na kraju", () => {
    const made: ReturnType<typeof fakeWorker>[] = [];
    const workers = createSqlWorkers(() => (made.push(fakeWorker()), made.at(-1)!));
    workers.warmUp();
    workers.warmUp();
    expect(made).toHaveLength(1);
    const first = workers.create();
    expect(first).toBe(made[0]);
    first.terminate();
    expect(made).toHaveLength(2);
    expect(workers.create()).toBe(made[1]);
    workers.dispose();
    made[1].terminate();
    expect(made).toHaveLength(2);
  });

  it("Worker koji je pukao dok je čekao se ne daje sledećem pokretanju", () => {
    const made: ReturnType<typeof fakeWorker>[] = [];
    const workers = createSqlWorkers(() => (made.push(fakeWorker()), made.at(-1)!));
    workers.warmUp();
    made[0].onerror?.({ message: "x" });
    expect(workers.create()).toBe(made[1]);
  });
});

describe("sqlChecksProblem", () => {
  it("prihvata ispravne provere i opisuje neispravne", () => {
    expect(sqlChecksProblem(one(cities))).toBeNull();
    expect(sqlChecksProblem("nije json")).toMatch(/JSON/);
    expect(sqlChecksProblem("[]")).not.toBeNull();
    expect(sqlChecksProblem(one({ columns: ["a", "b"], rows: [[1]] }))).toMatch(/broj vrednosti/);
    expect(sqlChecksProblem(one({ ...cities, orderd: true }))).not.toBeNull();
  });
});
