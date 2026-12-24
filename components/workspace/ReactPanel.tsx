"use client";

import { useRef, useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import type { LogEntry } from "@/lib/runner/types";
import { REACT_FRAME_URL } from "@/lib/runner/react/frame";
import { LogList } from "./OutputConsole";

/** Preveden kod i element koji se prikazuje; `run` se menja pri svakom pokretanju. */
export type Preview = { run: number; code: string; element: string };

type Props = { preview: Preview | null; logs: LogEntry[]; labels: Dictionary["workspace"] };

/** Donji panel React zadatka: živi prikaz komponente i konzola. */
export function ReactPanel({ preview, logs, labels }: Props) {
  const [tab, setTab] = useState<"preview" | "console">("preview");

  return (
    <section aria-label={labels.preview} className="flex h-full min-h-0 flex-col">
      <div role="tablist" className="flex shrink-0 gap-1 border-b border-zinc-200 px-2 dark:border-zinc-800">
        {(["preview", "console"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-2 py-1.5 text-xs font-semibold uppercase tracking-wide ${
              tab === t ? "border-b-2 border-blue-500" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            }`}
          >
            {labels[t]}
            {t === "console" && logs.length > 0 && ` (${logs.length})`}
          </button>
        ))}
      </div>
      {/* Prikaz ostaje u stranici i kad je otvorena konzola, da komponenta ne izgubi stanje. */}
      <div hidden={tab !== "preview"} className="min-h-0 flex-1">
        {preview ? (
          <PreviewFrame key={preview.run} preview={preview} title={labels.preview} />
        ) : (
          <p className="p-3 text-sm text-zinc-500">{labels.previewEmpty}</p>
        )}
      </div>
      <div hidden={tab !== "console"} className="min-h-0 flex-1 overflow-auto p-3 font-mono text-sm">
        <LogList logs={logs} emptyLabel={labels.consoleEmpty} />
      </div>
    </section>
  );
}

function PreviewFrame({ preview, title }: { preview: Preview; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <iframe
      ref={frame}
      title={title}
      src={REACT_FRAME_URL}
      sandbox="allow-scripts allow-forms"
      className="h-full w-full bg-white"
      onLoad={() =>
        frame.current?.contentWindow?.postMessage({ type: "preview", code: preview.code, element: preview.element }, "*")
      }
    />
  );
}
