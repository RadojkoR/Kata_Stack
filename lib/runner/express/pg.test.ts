import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetShop } from "../sql/execute";
import { createPg } from "./pg";

let db: PGlite;
beforeAll(async () => {
  db = await PGlite.create();
}, 30_000);
beforeEach(() => resetShop(db));

const pool = () => new (createPg(db, () => {}).Pool)();

describe("zamena za paket pg", () => {
  it("vrednosti stižu kao iz pravog paketa", async () => {
    const { rows } = await pool().query("SELECT count(*) AS n, 1.50::numeric AS price, 3 AS i FROM products");
    expect(rows).toEqual([{ n: "8", price: "1.50", i: 3 }]);
  });

  it("parametri: broj, tekst sa brojem, undefined i niz", async () => {
    const p = pool();
    expect((await p.query("SELECT name FROM products WHERE id = $1", ["2"])).rows).toEqual([{ name: "Monitor" }]);
    expect((await p.query("SELECT id FROM products WHERE name = $1", [5])).rows).toEqual([]);
    expect((await p.query("SELECT $1::text AS v", [undefined])).rows).toEqual([{ v: null }]);
    expect((await p.query({ text: "SELECT id FROM products WHERE id = ANY($1) ORDER BY id", values: [[1, 3]] })).rows).toEqual([
      { id: 1 },
      { id: 3 },
    ]);
  });

  it("rowCount za čitanje i izmenu", async () => {
    const p = pool();
    expect((await p.query("SELECT id FROM products")).rowCount).toBe(8);
    expect((await p.query("UPDATE products SET stock = 1 WHERE id < 3")).rowCount).toBe(2);
    expect((await p.query("DELETE FROM orders WHERE id = 99")).rowCount).toBe(0);
  });

  it("transakcije se ne mešaju: druga čeka da se prva završi", async () => {
    const p = pool();
    const steps: string[] = [];
    const work = async (name: string) => {
      const client = await p.connect();
      steps.push(`${name} počinje`);
      await client.query("SELECT 1");
      await client.query("SELECT 1");
      steps.push(`${name} gotov`);
      client.release();
    };
    await Promise.all([work("a"), work("b")]);
    expect(steps).toEqual(["a počinje", "a gotov", "b počinje", "b gotov"]);
  });

  it("zaboravljen release daje jasnu grešku umesto čekanja bez kraja", async () => {
    const p = pool();
    await p.connect();
    await expect(p.query("SELECT 1")).rejects.toThrow(/client\.release\(\)/);
  });
});
