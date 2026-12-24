# Na poslu: tiketi kao u firmi

> Plan i stanje. Napisano 2026-12-23.

## Ideja

Korisnik ne piše funkciju od nule, nego dobija tiket: ko ga je prijavio, šta ne radi ili šta se traži, i kada je gotov. Menja postojeći kod u malom projektu sa više fajlova. Sve je oko iste internet prodavnice i iste baze kao u SQL zadacima.

Tiketi imaju svoju stranu, `/[lang]/job`, iz gornjeg menija. To je tabla sa kolonama Za rad, U toku i Završeno; kolona zavisi od napretka i ne menja se ručno. U bočnom meniju i na pregledu oblasti ih nema (`LEARNING_AREAS`).

## Oblik zadatka

`content/exercises/job/<nivo>/shop-<broj>-<ime>.json`, `type: "ticket"`, `area: "job"`:

- `key` (`SHOP-101`), `kind` (`bug`, `feature`, `refactor`), `priority` (`low`, `medium`, `high`)
- `files`: početni projekat; `solutions[].files`: samo izmenjeni fajlovi, celi
- `solutions[].walkthrough`: objašnjenje sa imenom fajla; mora da pokrije svaku liniju koje nema u početnom fajlu
- `tests` i `hiddenTests` dolaze do koda preko `load('app.js')`; kod React tiketa postoji i `App` iz `App.jsx`

Okruženja:

| `runtime` | Šta radi | Šta testovi vide |
|---|---|---|
| `sql` | jedan `.sql` fajl | provere kao u SQL zadacima |
| `express-pg` | pravi Express i pravi PostgreSQL (PGlite) u Web Worker-u, uz zamenu za paket `pg` | `request(app)`, `db.query(sql)`, `db.queries` |
| `iframe-react` | React u izolovanom okviru | isto kao React zadaci |

Kod `express-pg` se sam dodaje fajl `schema.sql`, samo za čitanje, iz `lib/sql/shop.ts`. Baza se posle svakog testa vraća na početak.

## Pravila za opis

Važi `docs/pravila-za-opis-zadataka.md`, uz ovaj redosled: ko prijavljuje i citat, gde je kod, „Gotovo je kad“, primeri. Sve što skriveni testovi proveravaju mora da piše u opisu. Kod i komentari u fajlovima su na engleskom.

## Tiketi, nivo srednji

| Tiket | Vrsta | Deo | Šta se vežba |
|---|---|---|---|
| 101 revenue | greška | SQL | pogrešan uslov u izveštaju |
| 102 product-page | greška | Express | statusi 400 i 404 |
| 103 cart-quantity | greška | React | stanje izmenjeno na mestu |
| 104 campaign | nova funkcija | SQL | `LEFT JOIN`, `HAVING`, `NULL` |
| 105 search | greška | Express | SQL injection |
| 106 search-order | greška | React | zakasneli odgovor (race condition) |
| 107 error-details | greška | Express | jedno mesto za greške |
| 108 catalog-filters | nova funkcija | React | filteri, izračunato stanje |
| 109 customer-report | greška | SQL | duplirani redovi posle spajanja |
| 110 pagination | nova funkcija | Express | strane, dozvoljen redosled |
| 111 foreign-orders | greška | Express | pristup tuđim podacima |
| 112 order-total | sređivanje | React | jedno mesto za proračun, centi |
| 113 slow-orders | sređivanje | Express | N+1 upita |
| 114 checkout-form | nova funkcija | React | provera, slanje, greška servera |
| 115 create-order | nova funkcija | Express | transakcija, stanje u magacinu |
| 116 cancel-order | nova funkcija | Express | ponovljen zahtev |

## Za kasnije

- tiket koji prolazi kroz ceo sistem: React i Express zajedno
- pregled tuđeg koda (code review)
- lakši tiketi za početnike: nađi grešku u jednom fajlu
