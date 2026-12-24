import Link from "next/link";
import type { Dictionary } from "@/i18n/get-dictionary";

type Props = {
  title: string;
  backHref: string;
  nextHref?: string;
  labels: Dictionary["workspace"];
  running: "run" | "submit" | null;
  resetArmed: boolean;
  focus: boolean;
  solved: boolean;
  /** Rešeno uz pomoć (otvoreno rešenje): prikazuje se narandžasto umesto zeleno. */
  helped: boolean;
  elapsedSeconds: number;
  onRun: () => void;
  onSubmit: () => void;
  onReset: () => void;
  /** Izostavljeno kad za jezik zadatka nema formatiranja. */
  onFormat?: () => void;
  onToggleFocus: () => void;
};

const formatTime = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

const button =
  "rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function TopBar({
  title,
  backHref,
  nextHref,
  labels,
  running,
  resetArmed,
  focus,
  solved,
  helped,
  elapsedSeconds,
  onRun,
  onSubmit,
  onReset,
  onFormat,
  onToggleFocus,
}: Props) {
  return (
    <div className="flex h-11 shrink-0 items-center gap-3 border-b border-zinc-200 px-3 dark:border-zinc-800">
      <Link href={backHref} className="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        ← {labels.back}
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h1>

      {solved && (
        <span
          className={`rounded px-2 py-0.5 text-xs ${
            helped
              ? "bg-orange-500/15 text-orange-700 dark:text-orange-400"
              : "bg-green-500/15 text-green-700 dark:text-green-400"
          }`}
        >
          {helped ? labels.solvedWithHelpBadge : labels.solvedBadge}
        </span>
      )}

      <span className="font-mono text-sm tabular-nums text-zinc-500" title={labels.timer}>
        ⏱ {formatTime(elapsedSeconds)}
      </span>

      {onFormat && (
        <button type="button" onClick={onFormat} className={button}>
          {labels.format}
        </button>
      )}
      <button
        type="button"
        onClick={onReset}
        className={`${button} ${resetArmed ? "border-red-500 text-red-600 dark:text-red-400" : ""}`}
      >
        {resetArmed ? labels.resetConfirm : labels.reset}
      </button>
      <button type="button" onClick={onToggleFocus} aria-pressed={focus} className={button}>
        {focus ? labels.exitFocus : labels.focus}
      </button>
      <button type="button" onClick={onRun} disabled={running !== null} title={labels.shortcuts} className={button}>
        {running === "run" ? labels.statusRunning : `▶ ${labels.run}`}
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={running !== null}
        title={labels.shortcuts}
        className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-500 disabled:opacity-50"
      >
        {running === "submit" ? labels.statusRunning : `✓ ${labels.submit}`}
      </button>
      {nextHref && (
        <Link
          href={nextHref}
          className={`rounded px-3 py-1 text-sm ${
            solved
              ? "bg-green-600 text-white hover:bg-green-500"
              : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          }`}
        >
          {labels.next} →
        </Link>
      )}
    </div>
  );
}
