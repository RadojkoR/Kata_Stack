import { AssertionError } from "../test-lib/expect";

/** Pretraga ekrana u testovima React zadataka, po uzoru na Testing Library: `getBy...`, `queryBy...`, `getAllBy...`. */

type Matcher = string | RegExp;
type ByRoleOptions = { name?: Matcher };

const clean = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
const matches = (text: string, matcher: Matcher) => (typeof matcher === "string" ? text === matcher : matcher.test(text));
const describe = (matcher: Matcher) => (typeof matcher === "string" ? `"${matcher}"` : String(matcher));

/** Tekst samog elementa, bez teksta iz ugnežđenih elemenata. */
const ownText = (el: Element) =>
  clean([...el.childNodes].map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : "")).join(""));

const ROLES: Record<string, string> = {
  button: "button, input[type=button], input[type=submit]",
  textbox: "textarea, input:not([type]), input[type=text], input[type=email], input[type=search], input[type=url], input[type=tel]",
  spinbutton: "input[type=number]",
  checkbox: "input[type=checkbox]",
  radio: "input[type=radio]",
  combobox: "select",
  option: "option",
  heading: "h1, h2, h3, h4, h5, h6",
  link: "a[href]",
  img: "img",
  list: "ul, ol",
  listitem: "li",
  table: "table",
  row: "tr",
  cell: "td",
  form: "form",
  navigation: "nav",
  article: "article",
};

/** Tekst oznake bez sadržaja samog polja: uneti tekst u `textarea` i opcije u `select` nisu deo oznake. */
function labelText(label: Element): string {
  const copy = label.cloneNode(true) as Element;
  for (const field of copy.querySelectorAll("textarea, select")) field.remove();
  return clean(copy.textContent);
}

const labelsOf = (el: Element) => [...((el as HTMLInputElement).labels ?? [])].map(labelText);

function accessibleName(el: Element): string {
  const aria = el.getAttribute("aria-label");
  if (aria) return clean(aria);
  const labels = labelsOf(el);
  if (labels.length > 0) return labels.join(" ");
  return clean(el.getAttribute("alt") ?? el.textContent);
}

export function createScreen(root: () => Element) {
  const all = (selector: string) => [...root().querySelectorAll(selector)];

  const finders = {
    Text: (matcher: Matcher) => all("*").filter((el) => ownText(el) !== "" && matches(ownText(el), matcher)),
    Role: (role: string, options: ByRoleOptions = {}) =>
      all(`[role="${role}"]${ROLES[role] ? `, ${ROLES[role]}` : ""}`).filter(
        (el) =>
          (el.getAttribute("role") ?? role) === role &&
          (options.name === undefined || matches(accessibleName(el), options.name)),
      ),
    LabelText: (matcher: Matcher) =>
      all("input, select, textarea, button").filter(
        (el) => labelsOf(el).some((l) => matches(l, matcher)) || matches(clean(el.getAttribute("aria-label")), matcher),
      ),
    PlaceholderText: (matcher: Matcher) => all("[placeholder]").filter((el) => matches(el.getAttribute("placeholder")!, matcher)),
    TestId: (matcher: Matcher) => all("[data-testid]").filter((el) => matches(el.getAttribute("data-testid")!, matcher)),
  };

  const screen: Record<string, (...args: never[]) => unknown> = {};
  for (const [kind, find] of Object.entries(finders) as [string, (m: Matcher, o?: ByRoleOptions) => Element[]][]) {
    const label = (m: Matcher, o?: ByRoleOptions) =>
      `${kind} ${describe(m)}${o?.name === undefined ? "" : ` (name ${describe(o.name)})`}`;
    const one = (m: Matcher, o: ByRoleOptions | undefined, found: Element[]) => {
      if (found.length > 1) throw new AssertionError("several-elements", `getBy${kind}`, label(m, o), String(found.length));
      return found[0];
    };
    const need = (m: Matcher, o: ByRoleOptions | undefined, found: Element[]) => {
      if (found.length === 0) throw new AssertionError("no-element", `getBy${kind}`, label(m, o));
      return found;
    };
    Object.assign(screen, {
      [`queryAllBy${kind}`]: (m: Matcher, o?: ByRoleOptions) => find(m, o),
      [`queryBy${kind}`]: (m: Matcher, o?: ByRoleOptions) => one(m, o, find(m, o)) ?? null,
      [`getAllBy${kind}`]: (m: Matcher, o?: ByRoleOptions) => need(m, o, find(m, o)),
      [`getBy${kind}`]: (m: Matcher, o?: ByRoleOptions) => one(m, o, need(m, o, find(m, o))),
    });
  }
  return screen;
}
