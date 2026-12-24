import { z } from "zod";
import { LocalizedStringSchema } from "@/i18n/localized";

/**
 * Testovi SQL zadatka. U JSON-u zadatka su i dalje string (polja `tests` i `hiddenTests`), ali string
 * sadrži JSON niz ovih provera. Svaka provera se izvršava nad čistom bazom prodavnice.
 */
const CellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const SqlCheckSchema = z
  .strictObject({
    name: z.union([z.string().min(1), LocalizedStringSchema]),
    /** SQL pre korisnikovog koda: menja početne podatke, da upisan gotov rezultat ne prođe. */
    setup: z.string().min(1).optional(),
    /** SQL posle korisnikovog koda (za INSERT, UPDATE, CREATE...). Bez njega se proverava rezultat korisnikovog upita. */
    query: z.string().min(1).optional(),
    columns: z.array(z.string().min(1)).min(1),
    rows: z.array(z.array(CellSchema)),
    /** Da li je redosled redova deo zadatka. */
    ordered: z.boolean().optional(),
  })
  .refine((c) => c.rows.every((r) => r.length === c.columns.length), "red nema isti broj vrednosti kao kolona");

export type SqlCheck = z.infer<typeof SqlCheckSchema>;

const ChecksSchema = z.array(SqlCheckSchema).min(1);

/** Opis greške u testovima SQL zadatka ili `null`. */
export function sqlChecksProblem(source: string): string | null {
  let json: unknown;
  try {
    json = JSON.parse(source);
  } catch (e) {
    return `nije validan JSON (${(e as Error).message})`;
  }
  const result = ChecksSchema.safeParse(json);
  return result.success ? null : result.error.issues.map((i) => `${i.path.join(".") || "(koren)"}: ${i.message}`).join("; ");
}
