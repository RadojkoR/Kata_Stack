import type { ReactNode } from "react";
import { parseInline, type InlineToken } from "@/lib/inline-markdown";

/** Najmanji deo Markdown-a koji opisi zadataka koriste: pasusi, liste sa "- ", `kod` i **podebljano** u liniji i ``` blokovi. */

function render(tokens: InlineToken[]): ReactNode[] {
  return tokens.map((token, i) => {
    if (token.type === "text") return token.text;
    if (token.type === "strong") return <strong key={i}>{render(token.children)}</strong>;
    return (
      <code key={i} className="rounded bg-zinc-200 px-1 py-0.5 font-mono text-[0.9em] dark:bg-zinc-800">
        {token.text}
      </code>
    );
  });
}

const inline = (text: string) => render(parseInline(text));

export function SimpleMarkdown({ source }: { source: string }) {
  const blocks: ReactNode[] = [];

  source.split(/```[a-z]*\n?/).forEach((chunk, i) => {
    if (i % 2 === 1) {
      blocks.push(
        <pre key={`c${i}`} className="overflow-x-auto rounded bg-zinc-200 p-3 font-mono text-sm dark:bg-zinc-800">
          {chunk.trimEnd()}
        </pre>,
      );
      return;
    }
    chunk
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .forEach((paragraph, j) => {
        const lines = paragraph.split("\n");
        const isList = lines.every((l) => l.startsWith("- "));
        const lead = !isList && lines.length > 1 && lines.slice(1).every((l) => l.startsWith("- "));
        const items = (lead ? lines.slice(1) : lines).map((l) => l.slice(2));

        if (isList || lead) {
          blocks.push(
            <div key={`p${i}-${j}`}>
              {lead && <p>{inline(lines[0])}</p>}
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {items.map((item, k) => (
                  <li key={k}>{inline(item)}</li>
                ))}
              </ul>
            </div>,
          );
        } else {
          blocks.push(<p key={`p${i}-${j}`}>{inline(paragraph)}</p>);
        }
      });
  });

  return <div className="space-y-3 text-sm leading-relaxed">{blocks}</div>;
}
