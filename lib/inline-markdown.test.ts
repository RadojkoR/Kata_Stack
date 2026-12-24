import { describe, expect, it } from "vitest";
import { parseInline } from "./inline-markdown";

const text = (t: string) => ({ type: "text", text: t });
const code = (t: string) => ({ type: "code", text: t });

describe("parseInline", () => {
  it("razdvaja tekst i kod", () => {
    expect(parseInline("vrati `a + b` odmah")).toEqual([text("vrati "), code("a + b"), text(" odmah")]);
  });

  it("prepoznaje podebljan tekst, i sa kodom u njemu", () => {
    expect(parseInline("pravi **nov** niz")).toEqual([
      text("pravi "),
      { type: "strong", children: [text("nov")] },
      text(" niz"),
    ]);
    expect(parseInline("**samo `x`**")).toEqual([{ type: "strong", children: [text("samo "), code("x")] }]);
  });

  it("zvezdice unutar koda ostaju kod", () => {
    expect(parseInline("`2 ** 3` i `4 ** 2`")).toEqual([code("2 ** 3"), text(" i "), code("4 ** 2")]);
  });

  it("dupli kosi apostrofi čuvaju kod koji sadrži kosi apostrof", () => {
    expect(parseInline("apostrofi (`` ` ``) su")).toEqual([text("apostrofi ("), code("`"), text(") su")]);
    expect(parseInline("`` ` ${a}` ``: šablon")).toEqual([code("` ${a}`"), text(": šablon")]);
  });

  it("nezatvorene oznake ostaju običan tekst", () => {
    expect(parseInline("a ** b i ` c")).toEqual([text("a ** b i ` c")]);
  });
});
