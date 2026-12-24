"use client";

import { useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { interpolate } from "@/lib/runner/messages";
import type { SqlOutput } from "@/lib/runner/types";
import { SHOP_TABLES } from "@/lib/sql/shop";
import { ResultTable } from "./ResultTable";

type Props = { output: SqlOutput | undefined; labels: Dictionary["workspace"]["sql"] };

/** Donji panel SQL zadatka: rezultat poslednjeg pokretanja i početne tabele. */
export function SqlPanel({ output, labels }: Props) {
  const [tab, setTab] = useState<string | null>(null);
  const [seen, setSeen] = useState(output);
  // Posle svakog pokretanja prikazuje se rezultat.
  if (output !== seen) {
    setSeen(output);
    if (output) setTab(null);
  }
  const table = SHOP_TABLES.find((t) => t.name === tab);

  return (
    <section aria-label={labels.tables} className="flex h-full min-h-0 flex-col">
      <div role="tablist" className="flex shrink-0 gap-1 overflow-x-auto border-b border-zinc-200 px-2 dark:border-zinc-800">
        {[null, ...SHOP_TABLES.map((t) => t.name)].map((name) => (
          <button
            key={name ?? ""}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={`whitespace-nowrap px-2 py-1.5 text-xs font-semibold ${name ? "font-mono" : "uppercase tracking-wide"} ${
              tab === name ? "border-b-2 border-blue-500" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            {name ?? labels.result}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto p-3 text-sm">
        {table ? (
          <ResultTable
            table={{ columns: table.columns.map((c) => c.name), rows: table.rows, total: table.rows.length }}
            types={table.columns.map((c) => c.type.split(" ")[0])}
            labels={labels}
          />
        ) : (
          <Result output={output} labels={labels} />
        )}
      </div>
    </section>
  );
}

function Result({ output, labels }: Props) {
  if (!output) return <p className="text-zinc-500">{labels.resultEmpty}</p>;
  if (output.empty) return <p className="text-zinc-500">{labels.noStatement}</p>;
  return (
    <div className="space-y-3">
      {output.table && <ResultTable table={output.table} labels={labels} />}
      {output.changed > 0 && <p>{interpolate(labels.changed, { n: output.changed })}</p>}
      {output.after && <ResultTable caption={labels.after} table={output.after} labels={labels} />}
      {!output.table && !output.after && output.changed === 0 && <p className="text-zinc-500">{labels.noTable}</p>}
    </div>
  );
}
