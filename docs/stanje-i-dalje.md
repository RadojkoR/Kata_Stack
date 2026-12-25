# Stanje projekta i šta dalje

> Zapisano 2026-12-24. Ovo je mesto odakle se nastavlja rad.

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

## Poznat problem: „Greška u Worker-u: load timeout“

Javlja se lokalno (`npm run dev`) na tiketu `shop-12-show-stock`, posle 60 sekundi čekanja.

- Uzrok greške: Worker ne može da učita `node:diagnostics_channel` (koristi ga paket `router`), pa se Express ne pokrene.
- Zamenu za taj modul pravi `lib/runner/express/shims/loader.cjs`. Razvojni server je bio pokrenut pre izmene tog fajla, pa najverovatnije koristi staru verziju.
- Rešenje koje treba probati: ugasiti server i ponovo pokrenuti `npm run dev`. Ako ne pomogne, obrisati folder `.next`. **Još nije potvrđeno da ovo pomaže.**
- U izgrađenoj verziji greške nema.
- Moguće poboljšanje: kad Worker ne može da se učita, odmah prikazati pravu grešku umesto čekanja od 60 sekundi.

## Prvo sledeći put

1. Ponovo pokrenuti razvojni server i proveriti `shop-12-show-stock`.
2. Proveriti isti tiket na live sajtu.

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
