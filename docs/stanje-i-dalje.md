# Stanje projekta i šta dalje

> Zapisano 2026-12-23. Ovo je mesto odakle se nastavlja rad.

## Šta je gotovo

| Oblast | Početnik | Srednji | Expert |
|---|---|---|---|
| JavaScript | 50 | 9 | 1 |
| TypeScript | 50 | 2 | – |
| Node.js | 50 | 1 | – |
| SQL (PostgreSQL) | 50 | – | – |
| Express | 50 | – | – |
| React | 50 | – | – |
| Na poslu (tiketi) | 50 | 16 | – |

Ukupno 379 zadataka.

- Strana „Na poslu“ (`/[lang]/job`): tabla sa tiketima, izbor iskustva (junior, medior) i dela sistema. Detalji i spisak tiketa: [plan-na-poslu.md](plan-na-poslu.md).
- Sve je u commitu `61844f4` na grani `main`.

## Provereno 2026-12-23

- `npx vitest run`: 856 od 856; `npx tsc --noEmit` i eslint bez grešaka; React provere 153 od 153.
- U izgrađenoj aplikaciji (`npm run build` pa `next start`) je u browseru rešeno svih 50 junior tiketa, bez grešaka u konzoli.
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

- Senior tiketi; tiket koji prolazi kroz React i Express zajedno; pregled tuđeg koda.
- Mali browser pored editora: polje za adresu, osvežavanje, širina telefona, tableta i računara; kod Express-a odgovor za upisanu adresu.
- Oblast „Kako se gradi aplikacija“: struktura, baza, sigurnost i šta je važno pre pisanja koda. Cilj je učenje umesto plaćenih kurseva, bez AI pomoći.
- Srednji nivo za SQL, Express i React.
- Next.js zadaci, kasnije.

## Dogovorena pravila

- Početnički nivo ima tačno 50 zadataka po oblasti.
- Rešenja koriste najnoviju sintaksu, a testovi proveravaju ponašanje, pa prolaze i stariji načini.
- Sve postoji na srpskom i na engleskom.
- Pravila za opise: [pravila-za-opis-zadataka.md](pravila-za-opis-zadataka.md).
