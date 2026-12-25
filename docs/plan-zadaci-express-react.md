# Plan: oblasti Express i React

## Express

- Pravi `express` (verzija 5) radi u Web Worker-u u browseru, bez servera i mreže. Kod je u `lib/runner/express/`.
- `next.config.ts` propušta Express i njegove pakete kroz `shims/loader.cjs`, koji Node module (`http`, `net`, `fs`...) zameni malim zamenama iz `shims/`. Posle promene tog fajla treba obrisati `.next/cache` (i `.next/dev`), jer Turbopack ne prati izmene u njemu.
- Korisnikov kod počinje sa `const express = require('express');`. Aplikacija je u `app`, ili je vraća funkcija `createApp()` kad test menja podatke, pa svaki test kreće od početka. `listen` ne treba.
- Testovi: `const res = await request(app).get('/x').set('Ime', 'v').send({...})`, pa `res.status`, `res.headers` (imena malim slovima), `res.text`, `res.body`. Preusmeravanja se ne prate. Ruta koja ne odgovori za 700 ms daje razumljivu grešku.
- Zahtevi vidljivih testova se ispisuju u konzoli, a skrivenih ne.
- Vitest iste zadatke pušta preko pravog HTTP-a, da potvrdi da se ponašaju kao na pravom serveru.

## React

- Kod radi u izolovanom okviru (`iframe` sa `sandbox`), sa React-om 19. `scripts/build-react-frame.mjs` ga pakuje u `public/react-frame/` pre `dev` i `build`; folder nije u git-u.
- Testovi, po uzoru na Testing Library:
  - `await render(<X />)` → `{ container, rerender, unmount }`
  - `screen.getBy.../queryBy.../getAllBy.../queryAllBy...` sa `Text`, `Role`, `LabelText`, `PlaceholderText`, `TestId`
  - `await user.click/type/clear/selectOptions/keyboard`
  - `await waitFor(() => ...)`, `await wait(ms)`
- Test poziva komponentu po imenu, pa opis mora da ga navede.
- Zadatak ima i polje `preview`, na primer `<Counter />`: to se vidi uživo ispod editora.
- Podatke „sa servera“ komponenta dobija kroz prop `load`, funkciju koja vraća `Promise`.
- Vitest ne može da pokrene React zadatke, jer traže browser. Njih proverava `npm run test:react`, u Edge-u ili Chrome-u (putanja može da se zada sa `CHROME_PATH`).

## Sintaksa

Rešenja koriste noviji JavaScript (`toSorted`, `at`, `?.`, `??`, `async/await`) i aktuelne verzije alata. Testovi proveravaju ponašanje, pa prolazi i stariji način. Gde se on često sreće na poslu, postoji i drugo rešenje „Stariji način“ (klase, `props`, `.then`, `Provider`).

## Stanje

Početnik i srednji: po 50 zadataka u obe oblasti, redom iz `content/order/`. Expert još nema zadataka.

- Express srednji: 25 zadataka bez baze (`express`) i 25 sa bazom (`express-pg`). Kod ovih drugih se pored koda vidi `schema.sql`; tabele koje test sam pravi moraju da budu u opisu.
- React srednji: hookovi, forme, učitavanje i zakasneli odgovori, kontekst, pristupačnost, brzina prikaza.
