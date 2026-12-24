/**
 * Prilagođava Express i njegove pakete browseru (pravilo u `next.config.ts`):
 * - Node modulima za mrežu, fajlove i kompresiju menja ime u `express-shim-*`, a ta imena vode na zamene iz ovog
 *   foldera. Preko običnog `resolveAlias` za `http` ne može, jer Next.js za njega ima svoju zamenu koja ne radi server.
 * - `view.js` učitava šablone sa diska; `res.render` u zadacima ne koristimo.
 */
module.exports = function (source) {
  if (/express[\\/]lib[\\/]view\.js$/.test(this.resourcePath)) {
    return `module.exports = function View() { throw new Error("res.render is not available here"); };`;
  }
  return source.replace(
    /require\((['"])(?:node:)?(http|net|https|fs|zlib|async_hooks|diagnostics_channel)\1\)/g,
    (_, quote, name) => `require("express-shim-${name === "http" || name === "net" ? name : "empty"}")`,
  );
};
