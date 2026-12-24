"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { exerciseHref } from "@/lib/back-link";
import { solvedSets } from "@/lib/browse";
import { interpolate } from "@/lib/runner/messages";
import { useProgressMap } from "@/lib/storage/use-progress";
import { LEVELS, type Level } from "@/types/exercise";
import { jobHref, TICKET_COLUMNS, TICKET_STACKS, ticketColumn, type TicketMeta, type TicketStack } from "@/lib/tickets";

export type TicketCard = TicketMeta & { id: string; title: string; stack: TicketStack };

type Props = {
  tickets: TicketCard[];
  /** Nivo iz adrese (?level=). */
  initialLevel: Level | null;
  locale: string;
  labels: { title: string; job: Dictionary["job"]; kinds: Dictionary["ticketKinds"]; home: Dictionary["home"] };
};

const KIND_CLASS: Record<TicketCard["kind"], string> = {
  bug: "bg-red-500/15 text-red-700 dark:text-red-400",
  feature: "bg-green-500/15 text-green-700 dark:text-green-400",
  refactor: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
};

const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition-colors ${
    active
      ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
      : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
  }`;

/** Tabla kao u firmi: tiketi se sami premeštaju iz kolone u kolonu, prema napretku. */
export function TicketBoard({ tickets, initialLevel, locale, labels }: Props) {
  const progress = useProgressMap();
  const [stack, setStack] = useState<TicketStack | null>(null);
  const [level, setLevel] = useState<Level | null>(initialLevel);
  const chooseLevel = (next: Level | null) => {
    setLevel(next);
    window.history.replaceState(null, "", jobHref(locale, next ?? undefined));
  };
  // Nivo koji još nema tikete se ne nudi.
  const levels = LEVELS.filter((l) => tickets.some((t) => t.level === l));
  const { helpedIds } = solvedSets(progress);
  const done = tickets.filter((t) => ticketColumn(progress[t.id]) === "done").length;
  const shown = tickets.filter((t) => (!stack || t.stack === stack) && (!level || t.level === level));
  const { job } = labels;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{labels.title}</h1>
          <p className="text-sm text-zinc-500">{interpolate(labels.home.overall, { solved: done, total: tickets.length })}</p>
        </div>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{job.intro}</p>
        <p className="max-w-3xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{job.how}</p>
      </header>

      <div role="group" aria-label={job.level} className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-sm text-zinc-500">{job.level}</span>
        <button type="button" aria-pressed={level === null} onClick={() => chooseLevel(null)} className={chip(level === null)}>
          {job.all}
        </button>
        {levels.map((l) => (
          <button key={l} type="button" aria-pressed={level === l} onClick={() => chooseLevel(l)} className={chip(level === l)}>
            {job.levels[l]}
          </button>
        ))}
      </div>

      <div role="group" aria-label={job.filter} className="flex flex-wrap items-center gap-2">
        <span className="w-28 text-sm text-zinc-500">{job.filter}</span>
        <button type="button" aria-pressed={stack === null} onClick={() => setStack(null)} className={chip(stack === null)}>
          {job.all}
        </button>
        {TICKET_STACKS.map((s) => (
          <button key={s} type="button" aria-pressed={stack === s} onClick={() => setStack(s)} className={chip(stack === s)}>
            {job.stacks[s]}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-3">
        {TICKET_COLUMNS.map((column) => {
          const cards = shown.filter((t) => ticketColumn(progress[t.id]) === column);
          return (
            <section
              key={column}
              aria-labelledby={`column-${column}`}
              className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <h2 id={`column-${column}`} className="mb-3 flex justify-between text-sm font-semibold">
                {job.columns[column]}
                <span className="font-normal tabular-nums text-zinc-500">{cards.length}</span>
              </h2>
              {cards.length === 0 && <p className="px-1 text-sm text-zinc-500">{job.empty}</p>}
              <ul className="space-y-2">
                {cards.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={exerciseHref(locale, t.id, jobHref(locale, level ?? undefined))}
                      className="block space-y-2 rounded-md border border-zinc-200 bg-background p-3 transition-colors hover:border-blue-500/60 dark:border-zinc-800"
                    >
                      <span className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                        <span>
                          <span className="font-mono">{t.key}</span> · {job.levels[t.level]}
                        </span>
                        <span>{job.stacks[t.stack]}</span>
                      </span>
                      <span className="block text-sm font-medium">{t.title}</span>
                      <span className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`rounded px-1.5 py-0.5 ${KIND_CLASS[t.kind]}`}>{labels.kinds[t.kind]}</span>
                        <span className="text-zinc-500">
                          {job.priority}: {job.priorities[t.priority]}
                        </span>
                        {helpedIds.has(t.id) && (
                          <span className="text-orange-700 dark:text-orange-400">{labels.home.solvedWithHelp}</span>
                        )}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
