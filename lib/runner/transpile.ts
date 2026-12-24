import { transform } from "sucrase";

/** TypeScript → JavaScript. Brojevi linija ostaju isti, pa se greške mogu prikazati u editoru. */
export function transpileTs(source: string): string {
  return transform(source, { transforms: ["typescript"], disableESTransforms: true }).code;
}

/** JSX → pozivi `React.createElement`. Koristi se za testove i živi prikaz React zadataka. */
export function transpileJsx(source: string): string {
  return transform(source, { transforms: ["jsx"], jsxRuntime: "classic", production: true, disableESTransforms: true }).code;
}

/** Isto za korisnikov kod, u kome smeju da stoje i `import` i `export`. */
export function transpileReactModule(source: string): string {
  return transform(source, {
    transforms: ["jsx", "imports"],
    jsxRuntime: "classic",
    production: true,
    disableESTransforms: true,
  }).code;
}
