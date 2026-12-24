import { interpolate } from "@/lib/runner/messages";
import type { SqlTable } from "@/lib/runner/types";
import type { Dictionary } from "@/i18n/get-dictionary";

type Props = {
  caption?: string;
  table: SqlTable;
  /** Tip kolone ispod imena, za početne tabele. */
  types?: string[];
  labels: Dictionary["workspace"]["sql"];
};

const cell = "border border-zinc-200 px-2 py-1 text-left align-top dark:border-zinc-700";

export function ResultTable({ caption, table, types, labels }: Props) {
  const shown = table.rows.length;
  return (
    <div>
      {caption && <p className="mb-1 text-xs font-semibold text-zinc-500">{caption}</p>}
      <div className="overflow-x-auto">
        <table aria-label={caption} className="border-collapse font-mono text-xs">
          <thead>
            <tr>
              {table.columns.map((name, i) => (
                <th key={i} scope="col" className={`${cell} bg-zinc-100 font-semibold dark:bg-zinc-800`}>
                  {name}
                  {types && <span className="block font-normal text-zinc-500">{types[i]}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((value, j) => (
                  <td key={j} className={`${cell} whitespace-pre`}>
                    {value === null ? <span className="italic text-zinc-500">NULL</span> : String(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-zinc-500">
        {shown < table.total
          ? interpolate(labels.truncated, { shown, n: table.total })
          : interpolate(labels.rowCount, { n: table.total })}
      </p>
    </div>
  );
}
