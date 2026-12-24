import type { SourceFile } from "@/lib/runner/types";

/** Izmene korisnika po fajlu. Klasičan zadatak ima jedan fajl bez imena (""). */
export type Edits = Record<string, string>;

/** Fajl u radnom ekranu; `readonly` se samo prikazuje (npr. opis baze) i ne izvršava se. */
export type WorkspaceFile = SourceFile & { readonly?: boolean };

/** Samo fajlovi koji se razlikuju od početnih. */
export function changedFiles(files: readonly WorkspaceFile[], edits: Edits): SourceFile[] {
  return files.flatMap((f) => {
    const code = edits[f.name];
    return code === undefined || code === f.code ? [] : [{ name: f.name, code }];
  });
}

/** Nacrt se čuva kao tekst: klasičan zadatak kao sam kod, a tiket kao JSON `{ fajl: kod }`. */
export function packEdits(files: readonly WorkspaceFile[], edits: Edits): string | null {
  const changed = changedFiles(files, edits);
  if (changed.length === 0) return null;
  if (files[0].name === "") return changed[0].code;
  return JSON.stringify(Object.fromEntries(changed.map((f) => [f.name, f.code])));
}

export function unpackEdits(files: readonly WorkspaceFile[], draft: string | null): Edits {
  if (draft === null) return {};
  if (files[0].name === "") return { "": draft };
  try {
    const parsed: unknown = JSON.parse(draft);
    if (typeof parsed !== "object" || parsed === null) return {};
    // Fajl koji zadatak više nema, ili vrednost koja nije tekst, preskače se.
    return Object.fromEntries(
      files.flatMap((f) => {
        const code = (parsed as Record<string, unknown>)[f.name];
        return typeof code === "string" && !f.readonly ? [[f.name, code]] : [];
      }),
    );
  } catch {
    return {};
  }
}

/** Kod pokušaja za napredak: klasičan zadatak ceo kod, tiket samo izmenjeni fajlovi sa imenima. */
export function joinForAttempt(files: readonly WorkspaceFile[], edits: Edits): string {
  if (files[0].name === "") return edits[""] ?? files[0].code;
  return changedFiles(files, edits)
    .map((f) => `// ${f.name}\n${f.code}`)
    .join("\n\n");
}
