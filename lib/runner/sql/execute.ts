import type { PGliteInterface, Results } from "@electric-sql/pglite";
import { shopSql, type SqlCell } from "@/lib/sql/shop";
import type { RunError, SqlOutput, SqlTable, TestResult } from "../types";
import type { SqlCheck } from "./checks";

/** Izvršava korisnikov SQL i provere nad PGlite bazom. Radi isto u Worker-u i u testovima. */

export type SqlInput = { code: string; tests: string; hiddenTests?: string };

export type SqlOutMessage =
  /** Baza je podignuta; od ovog trenutka se meri vreme izvršavanja. */
  | { type: "started" }
  | { type: "output"; output: SqlOutput }
  | { type: "test"; test: TestResult }
  | { type: "done"; error?: RunError };

type Db = Pick<PGliteInterface, "exec">;
type RawResult = Results<unknown[]> & { command?: string };

/** Najviše redova koji se šalju ekranu; poređenje uvek gleda sve redove. */
export const MAX_SHOWN_ROWS = 200;

const NUMERIC_OIDS = new Set([20, 21, 23, 700, 701, 1700]);
const BOOLEAN_OID = 16;
const asText = (value: string) => value;
// Vrednosti se prikazuju onako kako ih ispisuje PostgreSQL (datum kao 2025-01-10, a ne kao JS Date).
const PARSERS = new Proxy({} as Record<number, (value: string) => unknown>, {
  get: (_, oid) => (Number(oid) === BOOLEAN_OID ? (v: string) => v === "t" || v === "true" : asText),
  has: () => true,
});

function toTable(result: RawResult): SqlTable {
  const numeric = result.fields.map((f) => NUMERIC_OIDS.has(f.dataTypeID));
  return {
    columns: result.fields.map((f) => f.name),
    rows: result.rows.map((row) =>
      row.map((value, i): SqlCell => {
        if (value === null || typeof value === "boolean") return value;
        const n = numeric[i] ? Number(value) : NaN;
        return Number.isFinite(n) ? n : String(value);
      }),
    ),
    total: result.rows.length,
  };
}

const limit = (table: SqlTable): SqlTable => ({ ...table, rows: table.rows.slice(0, MAX_SHOWN_ROWS) });

const run = async (db: Db, sql: string) =>
  (await db.exec(sql, { rowMode: "array", parsers: PARSERS })) as unknown as RawResult[];

/** Rezultat poslednje naredbe koja vraća tabelu. */
function lastTable(results: RawResult[]): SqlTable | undefined {
  const result = results.findLast((r) => r.fields.length > 0);
  return result && toTable(result);
}

/** Vraća bazu na početno stanje, šta god da je prethodni kod uradio (i nezavršenu transakciju). */
export async function resetShop(db: Db): Promise<void> {
  await db.exec("ROLLBACK");
  await db.exec("DISCARD ALL");
  await db.exec(`
    DO $$ DECLARE s text; BEGIN
      FOR s IN SELECT nspname FROM pg_namespace WHERE nspname NOT LIKE 'pg\\_%' AND nspname <> 'information_schema' LOOP
        EXECUTE format('DROP SCHEMA %I CASCADE', s);
      END LOOP;
    END $$;
    CREATE SCHEMA public;`);
  await db.exec(shopSql());
}

const rowKey = (row: SqlCell[]) => JSON.stringify(row.map((v) => (typeof v === "number" ? Number(v.toFixed(9)) : v)));

/** Zašto rezultat nije očekivan, ili `undefined` ako jeste. */
export function compareTables(expected: SqlTable, actual: SqlTable | undefined, ordered: boolean): TestResult["failure"] {
  const fail = (code: NonNullable<TestResult["failure"]>["code"]) => ({ code, matcher: "sql" });
  if (!actual) return fail("sql-no-result");
  if (expected.columns.join("\0") !== actual.columns.join("\0")) return fail("sql-columns");

  const want = expected.rows.map(rowKey);
  const got = actual.rows.map(rowKey);
  if (want.length !== got.length) return fail("sql-row-count");
  if ([...want].sort().join("\n") !== [...got].sort().join("\n")) return fail("sql-rows");
  if (ordered && want.join("\n") !== got.join("\n")) return fail("sql-order");
  return undefined;
}

function sqlError(e: unknown, code: string): RunError {
  const { message, position } = e as { message?: string; position?: string };
  // Postgres vraća mesto greške kao redni broj znaka (od 1) u celom tekstu; znak je Unicode kod, ne UTF-16 jedinica.
  const line = position ? [...code].slice(0, Number(position) - 1).filter((c) => c === "\n").length + 1 : undefined;
  return { code: "sql", message: message ?? String(e), line };
}

const errorText = (e: unknown) => (e as Error).message ?? String(e);

async function runCheck(db: Db, code: string, check: SqlCheck, hiddenIndex?: number): Promise<TestResult> {
  const hidden = hiddenIndex !== undefined;
  const secret = { name: "", hidden: true, hiddenIndex };
  await resetShop(db);
  // Greška u pripremi je greška zadatka, ne korisnika, pa se ne hvata ovde.
  if (check.setup) await db.exec(check.setup);

  let actual: SqlTable | undefined;
  try {
    const results = await run(db, code);
    actual = lastTable(check.query ? await run(db, check.query) : results);
  } catch (e) {
    return hidden ? { ...secret, passed: false } : { name: check.name, passed: false, error: errorText(e) };
  }

  const expected: SqlTable = { columns: check.columns, rows: check.rows, total: check.rows.length };
  const failure = compareTables(expected, actual, check.ordered ?? false);
  if (hidden) return { ...secret, passed: !failure };
  if (!failure) return { name: check.name, passed: true };
  return { name: check.name, passed: false, failure, expectedTable: limit(expected), actualTable: actual && limit(actual) };
}

export async function executeSql(db: Db, input: SqlInput, emit: (message: SqlOutMessage) => void): Promise<void> {
  try {
    const visible = JSON.parse(input.tests) as SqlCheck[];
    const hidden = input.hiddenTests ? (JSON.parse(input.hiddenTests) as SqlCheck[]) : [];

    // Prvo nad početnim podacima, da korisnik vidi svoj rezultat i kad test ne prolazi.
    await resetShop(db);
    try {
      const results = await run(db, input.code);
      const table = lastTable(results);
      const changed = results.reduce((sum, r) => sum + (r.affectedRows ?? 0), 0);
      const inspect = visible[0]?.query;
      const after = inspect ? lastTable(await run(db, inspect).catch(() => [])) : undefined;
      emit({
        type: "output",
        output: { table: table && limit(table), changed, after: after && limit(after), empty: results.length === 0 },
      });
    } catch (e) {
      emit({ type: "done", error: sqlError(e, input.code) });
      return;
    }

    for (const check of visible) emit({ type: "test", test: await runCheck(db, input.code, check) });
    for (const [i, check] of hidden.entries()) emit({ type: "test", test: await runCheck(db, input.code, check, i + 1) });
    emit({ type: "done" });
  } catch (e) {
    emit({ type: "done", error: { code: "worker", message: errorText(e) } });
  }
}
