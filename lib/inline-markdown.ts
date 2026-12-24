/** Deo reda teksta: običan tekst, `kod` ili **podebljano** (koje može da sadrži kod). */
export type InlineToken =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: InlineToken[] };

// Redosled je bitan: dupli kosi apostrofi (kod koji sadrži `), pa jednostruki, pa podebljano.
const PATTERN = /``(.+?)``(?!`)|`([^`]+)`|\*\*(?=\S)(.+?)(?<=\S)\*\*/g;

/** Kao u Markdown-u: jedan razmak uz duple apostrofe se skida, da kod može da počne ili završi znakom `. */
function trimOne(code: string): string {
  return code.length > 2 && code.startsWith(" ") && code.endsWith(" ") ? code.slice(1, -1) : code;
}

export function parseInline(source: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const match of source.matchAll(PATTERN)) {
    if (match.index > last) tokens.push({ type: "text", text: source.slice(last, match.index) });
    const [whole, doubled, single, strong] = match;
    if (doubled !== undefined) tokens.push({ type: "code", text: trimOne(doubled) });
    else if (single !== undefined) tokens.push({ type: "code", text: single });
    else tokens.push({ type: "strong", children: parseInline(strong) });
    last = match.index + whole.length;
  }
  if (last < source.length) tokens.push({ type: "text", text: source.slice(last) });
  return tokens;
}
