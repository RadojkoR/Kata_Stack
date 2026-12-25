"use client";

import type { WorkspaceFile } from "@/lib/files";

type Props = {
  files: WorkspaceFile[];
  /** Ime za fajl bez imena (kod klasičnog zadatka). */
  mainName: string;
  active: string;
  /** Imena fajlova koje je korisnik izmenio. */
  changed: ReadonlySet<string>;
  onSelect: (name: string) => void;
  labels: { files: string; fileChanged: string; fileReadonly: string };
};

/** Fajlovi projekta iznad editora. Prikazuju se kod tiketa i kod zadataka sa opisom baze. */
export function FileTabs({ files, mainName, active, changed, onSelect, labels }: Props) {
  return (
    <div
      role="tablist"
      aria-label={labels.files}
      className="flex shrink-0 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800"
    >
      {files.map((f) => (
        <button
          key={f.name}
          type="button"
          role="tab"
          aria-selected={f.name === active}
          onClick={() => onSelect(f.name)}
          className={`shrink-0 border-r border-zinc-200 px-3 py-1.5 font-mono text-xs dark:border-zinc-800 ${
            f.name === active
              ? "bg-blue-500/10 text-zinc-900 dark:text-zinc-100"
              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
          }`}
        >
          {f.name || mainName}
          {changed.has(f.name) && (
            <span role="img" aria-label={labels.fileChanged} title={labels.fileChanged} className="ml-1.5 text-amber-600 dark:text-amber-400">
              ●
            </span>
          )}
          {f.readonly && <span className="ml-1.5 text-zinc-500">({labels.fileReadonly})</span>}
        </button>
      ))}
    </div>
  );
}
