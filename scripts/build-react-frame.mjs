// Pakuje React i kod okvira u jedan fajl (public/react-frame), jer izolovani okvir ne može da koristi
// Next.js fajlove stranice. Pokreće se pre `dev` i `build`. Razvojna verzija React-a je namerna:
// daje razumljive greške, upozorenja (npr. za `key`) i `act` za testove.
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "rolldown";

const out = "public/react-frame";

await build({
  input: "lib/runner/react/frame-entry.ts",
  platform: "browser",
  tsconfig: false,
  transform: { define: { "process.env.NODE_ENV": '"development"' } },
  output: { file: `${out}/frame.js`, format: "iife", minify: true },
  logLevel: "warn",
});

mkdirSync(out, { recursive: true });
writeFileSync(
  `${out}/index.html`,
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>React</title>
<style>
  body { margin: 0; padding: 12px; font: 14px/1.5 system-ui, sans-serif; color: #18181b; background: #fff; }
  button, input, select, textarea { font: inherit; }
  .error { color: #b91c1c; white-space: pre-wrap; }
</style>
<body>
<script src="frame.js"></script>
</body>
</html>
`,
);
