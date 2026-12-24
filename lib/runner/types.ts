/**
 * Ugovor koji važi za sve adaptere (worker, worker-ts, types, kasnije iframe-react i webcontainer).
 * Runner ne vraća rečenice na srpskom ili engleskom nego kodove i vrednosti; prevodi ih UI.
 */

import type { LocalizedString } from "@/i18n/localized";
import type { SqlCell } from "@/lib/sql/shop";

/** Ime testa: običan string ili po jedan tekst za svaki jezik. */
export type TestName = string | LocalizedString;

/** Jedan fajl tiketa; `name` je putanja, npr. `routes/orders.js`. */
export interface SourceFile {
  name: string;
  code: string;
}

export interface RunInput {
  code: string;
  /** Tiketi: fajlovi umesto `code`. */
  files?: SourceFile[];
  tests: string;
  /** Skriveni testovi se šalju samo pri Submit-u. */
  hiddenTests?: string;
  timeoutMs?: number;
}

export type AssertionCode =
  /** Vrednost nije ona koja se očekuje. */
  | "mismatch"
  /** Provera sa `.not` je prošla, a nije smela. */
  | "negated"
  /** `toThrow`: ništa nije bačeno. */
  | "not-thrown"
  /** `.rejects`: promise je razrešen. */
  | "resolved-unexpectedly"
  /** `.resolves`: promise je odbijen. */
  | "rejected-unexpectedly"
  /** Express: ruta nije poslala odgovor. */
  | "no-response"
  /** React: traženi element ne postoji na ekranu. */
  | "no-element"
  /** React: `getBy...` traži jedan element, a ima ih više. */
  | "several-elements"
  /** SQL: kod nije vratio tabelu. */
  | "sql-no-result"
  /** SQL: imena ili redosled kolona nisu očekivani. */
  | "sql-columns"
  /** SQL: broj redova nije očekivan. */
  | "sql-row-count"
  /** SQL: broj redova je dobar, ali vrednosti nisu. */
  | "sql-rows"
  /** SQL: redovi su dobri, ali nisu traženim redom. */
  | "sql-order";

/** Rezultat upita. `rows` može biti skraćen za prikaz; `total` je pravi broj redova. */
export interface SqlTable {
  columns: string[];
  rows: SqlCell[][];
  total: number;
}

/** Šta je korisnikov SQL vratio nad početnim podacima. */
export interface SqlOutput {
  table?: SqlTable;
  /** Broj redova koje su INSERT, UPDATE i DELETE promenili. */
  changed: number;
  /** Stanje tabele posle izvršavanja, kod zadataka koji menjaju podatke. */
  after?: SqlTable;
  /** Nema nijedne naredbe (prazan editor ili samo komentari). */
  empty: boolean;
}

export interface TestResult {
  name: TestName;
  passed: boolean;
  /** Skriveni testovi ne otkrivaju ni ime ni vrednosti; UI prikazuje samo `hiddenIndex`. */
  hidden?: boolean;
  hiddenIndex?: number;
  /** Kad padne provera iz `expect`: koja je i šta se očekivalo/dobilo (vrednosti, ne rečenice). */
  failure?: { code: AssertionCode; matcher: string };
  expected?: string;
  actual?: string;
  /** SQL: ceo očekivani i dobijeni rezultat, za prikaz u tabeli. */
  expectedTable?: SqlTable;
  actualTable?: SqlTable;
  /** Poruka izuzetka koji je test bacio mimo `expect` (izvorna poruka JavaScript-a). */
  error?: string;
}

export interface LogEntry {
  level: "log" | "warn" | "error";
  text: string;
}

export interface TypeErrorInfo {
  line: number;
  column?: number;
  /** Poruka TypeScript kompajlera (na engleskom). */
  message: string;
}

export type RunError =
  | { code: "timeout"; ms: number }
  /** Greška koju je prijavio PostgreSQL; `line` je linija u korisnikovom kodu. */
  | { code: "sql"; message: string; line?: number }
  /** Baza nije mogla da se podigne. */
  | { code: "sql-load"; message: string }
  /** Izuzetak ili sintaksna greška pri učitavanju koda; `message` je izvorna poruka. */
  | { code: "exception" | "transpile" | "worker"; message: string };

export interface RunResult {
  tests: TestResult[];
  logs: LogEntry[];
  /** Greška van testova. */
  error?: RunError;
  typeErrors?: TypeErrorInfo[];
  sql?: SqlOutput;
  timedOut: boolean;
  durationMs: number;
}

export interface Runner {
  run(input: RunInput): Promise<RunResult>;
}

/** Zadatak je rešen kad nema greške, nije isteklo vreme i svi testovi prolaze. Greške tipova se računaju posebno. */
export function allPassed(result: RunResult): boolean {
  return !result.error && !result.timedOut && result.tests.length > 0 && result.tests.every((t) => t.passed);
}

export const DEFAULT_TIMEOUT_MS = 3000;
