import type { Metadata } from "next";
import { TicketBoard, type TicketCard } from "@/components/job/TicketBoard";
import { getDictionary, getLocale } from "@/i18n/get-dictionary";
import { localize } from "@/i18n/localized";
import { getExercises } from "@/lib/content";
import { ticketStack } from "@/lib/tickets";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: `${dict.areas.job} · ${dict.meta.title}` };
}

/** Tabla sa tiketima, kao u firmi. Van grupe sa bočnim menijem: treba joj cela širina. */
export default async function JobPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const tickets = getExercises({ area: "job" }).flatMap((e): TicketCard[] =>
    e.type === "ticket"
      ? [
          {
            id: e.id,
            key: e.key,
            title: localize(e.title, locale),
            kind: e.kind,
            priority: e.priority,
            stack: ticketStack(e.runtime),
          },
        ]
      : [],
  );

  return (
    <main className="w-full flex-1 px-4 py-8 md:px-8">
      <TicketBoard
        tickets={tickets}
        locale={locale}
        labels={{ title: dict.areas.job, job: dict.job, kinds: dict.ticketKinds, home: dict.home }}
      />
    </main>
  );
}
