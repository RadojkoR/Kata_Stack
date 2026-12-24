# Plan: oblast SQL (PostgreSQL)

## Kako radi

- PostgreSQL radi u browseru preko paketa `@electric-sql/pglite`, u memoriji. Nema servera, naloga ni hostinga.
- Učitava se samo na SQL zadacima, odmah po otvaranju. Fajlovi baze su oko 16 MB; browser ih posle toga čuva.
- Okruženje je `runtime: "sql"`: `lib/runner/sql/` (izvršavanje i provere) i `lib/runner/adapters/sql.ts`.
- Baza za vežbanje je prodavnica iz `lib/sql/shop.ts`: `customers`, `products`, `orders`, `order_items`. Iste podatke koristi i ekran i testovi. Promena podataka menja očekivane rezultate u zadacima.
- Svako pokretanje dobija nov Worker, a svaka provera čistu bazu.

## Testovi u zadatku

Polja `tests` i `hiddenTests` su stringovi sa JSON nizom provera (šema: `lib/runner/sql/checks.ts`):

- `name`: ime testa (`sr`/`en`; kod skrivenih se ne prikazuje)
- `setup`: SQL pre korisnikovog koda, menja podatke. Bar jedan skriveni test mora da ga ima, da upisan gotov rezultat ne prođe
- `query`: SQL posle korisnikovog koda, za zadatke koji menjaju podatke; bez njega se poredi rezultat korisnikovog upita
- `columns`, `rows`: očekivani rezultat; imena i redosled kolona se uvek proveravaju
- `ordered`: `true` samo kad je redosled redova deo zadatka

Opis zato uvek navodi kolone redom i kaže da li je redosled redova bitan. Ostalo važi iz `pravila-za-opis-zadataka.md`.

## Stanje

Početnik: 50 zadataka, redom iz `content/order/sql.json`: SELECT i računanje, WHERE, NULL, ORDER BY i LIMIT, funkcije i CASE, agregacija, GROUP BY i HAVING, JOIN, podupit, INSERT/UPDATE/DELETE, CREATE TABLE. Srednji i expert još nemaju zadataka.

Sledeće: srednji nivo (složeniji podupiti, CTE, prozorske funkcije, UPSERT, transakcije, indeksi).
