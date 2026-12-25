# Stanje projekta i šta dalje

> Zapisano 2026-12-24, dopunjeno 2026-12-25. Ovo je mesto odakle se nastavlja rad.

## Šta je gotovo

| Oblast | Početnik | Srednji | Expert |
|---|---|---|---|
| JavaScript | 50 | 50 | 1 |
| TypeScript | 50 | 50 | – |
| Node.js | 50 | 50 | – |
| SQL (PostgreSQL) | 50 | 50 | – |
| Express | 50 | 50 | – |
| React | 50 | 50 | – |
| Na poslu (tiketi) | 50 | 50 | – |

Ukupno 701 zadatak. Potpuni spiskovi su u `content/order/`.

- Strana „Na poslu“ (`/[lang]/job`): tabla sa tiketima, izbor iskustva (junior, medior) i dela sistema. Detalji i spisak tiketa: [plan-na-poslu.md](plan-na-poslu.md).
- Express zadaci sa bazom (srednji) imaju karticu `schema.sql` sa opisom tabela, kao i tiketi.
- React okvir: fokus radi i kad korisnik nije kliknuo u okvir (`allow="focus-without-user-activation"`), a posle testova se vraća u editor.
- `npm run test:react`: ako se jedan browser odmah ugasi (novi Edge bez prozora), proba se sledeći.

## Provereno 2026-12-24

- `npx vitest run`: 1398 od 1398; `npx tsc --noEmit` i eslint bez grešaka; React provere 278 od 278.
- U izgrađenoj aplikaciji (`npm run build` pa `next start`) je u browseru rešen srednji nivo svih oblasti, bez grešaka u konzoli.
- **Nije provereno:** live sajt na Netlify-ju.

## Provera svih zadataka: gotova, 2026-12-25

Rađena je u dva kruga, jer su posle prvog ostale sitne netačnosti u objašnjenjima. Ukupno je menjan 231 fajl u `content/exercises`. Završna verzija prolazi sve testove: vitest 1398 od 1398, React provere 278 od 278, `tsc`, eslint i `npm run build` bez grešaka. Sve je na GitHub-u, na grani `main` (`654af53`).

Urađeno:

- Pročitani su opisi, rešenja, testovi i objašnjenja za sve zadatke (701).
- Ispravljeno je devet rešenja koja su imala grešku:
  - `static-files-01`: na `HEAD` za fajl koji ne postoji odgovor je imao telo.
  - `safe-redirect-01`: adresa `/.//evil.test` je propuštala preusmeravanje na tuđi sajt.
  - `request-user-01`: token `constructor` je prolazio kao prijavljen korisnik.
  - `parse-ini-01`: sekcija `[__proto__]` je upisivala polja u zajedničku osnovu svih objekata.
  - `count-words-01`, `template-01`, `parse-query-01`, `role-permissions-01` i `group-by-01` (TypeScript): ključ `constructor` je davao pogrešan rezultat ili grešku, jer običan objekat nasleđuje ugrađena polja.
- Dopunjena su četiri opisa: `merge-types-01`, `accept-language-01`, `event-name-01` i `safe-redirect-01`.
- Skriveni testovi su dopunjeni u 99 zadataka i izmenjeni u još 3.
- Objašnjenja su menjana u 163 zadatka: ispravljene su netačne rečenice, a svako objašnjenje sada stoji uz svoje redove koda. Ukupno ih ima 3053.

Za nove zadatke: kad ključevi objekta dolaze iz ulaza, koristiti `Object.create(null)`, `Map` ili proveru `Object.hasOwn`.

Testove puštati jedan za drugim, jer zajedno daju lažne prekoračene rokove:

1. `npx vitest run lib/content.test.ts`
2. `npx vitest run --exclude lib/content.test.ts --maxWorkers=4`
3. `npm run test:react`

## Poznat problem: „Greška u Worker-u: load timeout“

Javlja se lokalno (`npm run dev`) na tiketu `shop-12-show-stock`, posle 60 sekundi čekanja.

- Uzrok greške: Worker ne može da učita `node:diagnostics_channel` (koristi ga paket `router`), pa se Express ne pokrene.
- Zamenu za taj modul pravi `lib/runner/express/shims/loader.cjs`. Razvojni server je bio pokrenut pre izmene tog fajla, pa najverovatnije koristi staru verziju.
- Rešenje koje treba probati: ugasiti server i ponovo pokrenuti `npm run dev`. Ako ne pomogne, obrisati folder `.next`. **Još nije potvrđeno da ovo pomaže.**
- U izgrađenoj verziji greške nema.
- Moguće poboljšanje: kad Worker ne može da se učita, odmah prikazati pravu grešku umesto čekanja od 60 sekundi.

## Šta je ostalo

Prvo sledeći put:

1. Ponovo pokrenuti razvojni server i proveriti `shop-12-show-stock`.
2. Proveriti isti tiket na live sajtu.
3. Napisati README: sada je u njemu početni tekst koji pravi Next.js.

Iz [plana platforme](plan-js-platforma.md) (odeljak 11):

- **Gotovo:** faza 1 cela. Iz faze 0 nedostaju samo podešavanja za AI, a iz faze 3 expert React i Next.js zadaci.
- **Nije početo:** AI mentor i pregled rešenja (faza 2), zadaci „Nađi bag“ i ostali uz AI (faza 4), ponavljanje sa razmakom, staze i statistika (faza 5).
- **Opciono:** pravi Node.js u browseru (faza 6; Express i baza već rade bez njega) i nalozi za više korisnika (faza 7).

## Ideje za posle (ništa još nije dogovoreno)

- Expert nivo za sve oblasti (teme su u planovima); senior tiketi; tiket koji prolazi kroz React i Express zajedno; pregled tuđeg koda.
- Mali browser pored editora: polje za adresu, osvežavanje, širina telefona, tableta i računara; kod Express-a odgovor za upisanu adresu.
- Oblast „Kako se gradi aplikacija“: struktura, baza, sigurnost i šta je važno pre pisanja koda. Cilj je učenje umesto plaćenih kurseva, bez AI pomoći.
- Next.js zadaci, kasnije.

## Dogovorena pravila

- Početnički i srednji nivo imaju tačno 50 zadataka po oblasti. Broj se proverava i po fajlovima i po `content/order/`.
- Rešenja koriste najnoviju sintaksu, a testovi proveravaju ponašanje, pa prolaze i stariji načini.
- Sve postoji na srpskom i na engleskom.
- Pravila za opise: [pravila-za-opis-zadataka.md](pravila-za-opis-zadataka.md).
