import type { PGliteInterface } from "@electric-sql/pglite";
import type { ExtraGlobals } from "../execute";
import { resetShop } from "../sql/execute";
import { expressGlobals } from "./globals";
import type { Transport } from "./request";

/**
 * Zamena za paket `pg` (`new Pool()`, `pool.query`, `pool.connect`) nad PGlite bazom. Vrednosti stižu kao iz pravog
 * paketa: `bigint` i `numeric` su tekst, a `undefined` u parametrima postaje NULL.
 */

/** Koliko upit čeka vezu koju drži neko drugi. Kraće od čekanja na odgovor, da korisnik dobije pravi razlog. */
const CONNECTION_WAIT_MS = 400;
const INT8 = 20;
const NUMERIC = 1700;
const asText = (value: string) => value;

type Db = Pick<PGliteInterface, "exec" | "query">;
type QueryConfig = string | { text: string; values?: unknown[] };

function toParam(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return typeof value === "number" || typeof value === "bigint" ? String(value) : value;
}

export function createPg(db: Db, onQuery: (text: string) => void) {
  // Baza ima samo jednu vezu, pa se transakcije ne smeju mešati: ko pozove `connect` drži je do `release`.
  let last: Promise<void> = Promise.resolve();
  const acquire = async (): Promise<() => void> => {
    const previous = last;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    last = previous.then(() => held);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        release();
        reject(new Error("Database connection is busy: inside a transaction use client.query(), and always call client.release()"));
      }, CONNECTION_WAIT_MS);
    });
    try {
      await Promise.race([previous, waited]);
    } finally {
      clearTimeout(timer);
    }
    return release;
  };

  const execute = async (query: QueryConfig, params?: unknown[]) => {
    const text = typeof query === "string" ? query : query.text;
    const values = (typeof query === "string" ? params : (query.values ?? params)) ?? [];
    onQuery(text);
    const r = await db.query<Record<string, unknown>>(text, values.map(toParam), { parsers: { [INT8]: asText, [NUMERIC]: asText } });
    return { rows: r.rows, rowCount: r.affectedRows || r.rows.length };
  };

  class Pool {
    async query(query: QueryConfig, params?: unknown[]) {
      const release = await acquire();
      try {
        return await execute(query, params);
      } finally {
        release();
      }
    }
    async connect() {
      const release = await acquire();
      return { query: execute, release };
    }
    on() {
      return this;
    }
    async end() {}
  }
  return { Pool, default: { Pool } };
}

/**
 * Express sa bazom. Testovi pored `request` vide i `db.query(sql, params)` za pripremu i proveru podataka i
 * `db.queries`, spisak upita koje je poslala aplikacija. Baza se posle svakog testa vraća na početno stanje.
 */
export const expressPgGlobals =
  (transport: Transport, db: Db): ExtraGlobals =>
  (context) => {
    const base = expressGlobals(transport)(context);
    const queries: string[] = [];
    const pg = createPg(db, (text) => queries.push(text));
    const direct = createPg(db, () => {});
    const pool = new direct.Pool();
    const baseRequire = base.require as (name: string) => unknown;
    return {
      ...base,
      require: (name: string) => (name === "pg" ? pg : baseRequire(name)),
      db: { queries, // ROLLBACK: test gleda bazu kao druga veza, pa ne vidi transakciju koju je aplikacija zaboravila da potvrdi.
        query: async (text: string, params?: unknown[]) => {
          await db.exec("ROLLBACK");
          return pool.query(text, params);
        } },
      async __afterEach() {
        queries.length = 0;
        await resetShop(db);
      },
    };
  };
