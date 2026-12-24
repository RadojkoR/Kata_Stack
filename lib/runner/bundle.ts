import type { SourceFile } from "./types";

/**
 * Tiketi imaju više fajlova. Ovde se spajaju u jedan izvor koji daje funkciju `load(ime)`: ona učitava fajl kao
 * CommonJS modul, sa `require` i relativnim putanjama kao u Node-u. Testovi do koda dolaze preko nje.
 * Svaki fajl se prevodi posebno, pa greška u sintaksi nosi ime fajla.
 */
const LOADER = `((files) => {
  const host = typeof require === "function" ? require : undefined;
  const react = typeof React === "undefined" ? undefined : React;
  const cache = {};
  const load = (path, from = "") => {
    const parts = from.split("/").slice(0, -1);
    for (const part of path.split("/")) {
      if (part === "..") parts.pop();
      else if (part !== "." && part !== "") parts.push(part);
    }
    const full = parts.join("/");
    const name = [full, full + ".js", full + ".jsx", full + "/index.js"].find((p) => Object.hasOwn(files, p));
    if (!name) throw new Error("Cannot find module '" + path + "'" + (from ? " (" + from + ")" : ""));
    if (cache[name]) return cache[name].exports;
    let run;
    try {
      run = new Function("module", "exports", "require", "React", "console", '"use strict"; {' + files[name] + "\\n}");
    } catch (e) {
      e.message = name + ": " + e.message;
      throw e;
    }
    const module = (cache[name] = { exports: {} });
    const requireFrom = (id) => {
      if (/^\\.\\.?\\//.test(id)) return load(id, name);
      if (!host) throw new Error("Cannot find module '" + id + "' (" + name + ")");
      return host(id);
    };
    run(module, module.exports, requireFrom, react, console);
    return module.exports;
  };
  return load;
})`;

export function bundleFiles(files: readonly SourceFile[]): string {
  const sources = Object.fromEntries(files.map((f) => [f.name, f.code]));
  const app = "App.jsx" in sources ? `\nconst App = load("App.jsx").default;` : "";
  return `const load = ${LOADER}(${JSON.stringify(sources)});${app}`;
}

/** Fajlovi zadatka sa izmenama: `changed` zamenjuje istoimene i dodaje nove. */
export function applyFiles(base: readonly SourceFile[], changed: readonly SourceFile[]): SourceFile[] {
  const byName = new Map(base.map((f) => [f.name, f.code]));
  for (const f of changed) byName.set(f.name, f.code);
  return [...byName].map(([name, code]) => ({ name, code }));
}
