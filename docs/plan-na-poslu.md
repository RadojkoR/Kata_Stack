# Na poslu: tiketi kao u firmi

> Plan i stanje. Dopunjeno 2026-12-24.

## Ideja

Korisnik ne piše funkciju od nule, nego dobija tiket: ko ga je prijavio, šta ne radi ili šta se traži, i kada je gotov. Menja postojeći kod u malom projektu sa više fajlova. Sve je oko iste internet prodavnice i iste baze kao u SQL zadacima.

Tiketi imaju svoju stranu, `/[lang]/job`, iz gornjeg menija. To je tabla sa kolonama Za rad, U toku i Završeno; kolona zavisi od napretka i ne menja se ručno. U bočnom meniju i na pregledu oblasti ih nema (`LEARNING_AREAS`). Nivo se bira na tabli i pamti u adresi (`?level=`).

## Oblik zadatka

`content/exercises/job/<nivo>/shop-<broj>-<ime>.json`, `type: "ticket"`, `area: "job"`:

- `key` (`SHOP-101`), `kind` (`bug`, `feature`, `refactor`), `priority` (`low`, `medium`, `high`)
- `files`: početni projekat; `solutions[].files`: samo izmenjeni fajlovi, celi. Rešenje ne sme da uvodi nov fajl: korisnik ne može da ga napravi, pa mora da postoji (makar prazan) u `files`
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

## Tiketi, nivo početnik (junior)

Greška ili izmena je u jednom ili dva fajla, a opis kaže gde da se gleda („Gde da gledaš“) i podseća na pojam koji treba. Pravila za opis su kao za početničke zadatke: svako pravilo ima primer.

| Tiket | Vrsta | Deo | Šta se vežba |
|---|---|---|---|
| 11 reorder | greška | SQL | uslov koji izbacuje nulu |
| 12 show-stock | nova funkcija | Express | još jedno polje u odgovoru |
| 13 stray-zero | greška | React | `0 &&` u JSX-u |
| 14 missing-emails | greška | SQL | `= NULL` i `IS NULL` |
| 15 order-filter | greška | Express | `req.params` i `req.query` |
| 16 wish-list | greška | React | obrnut uslov u `filter` |
| 17 orders-by-status | nova funkcija | SQL | `GROUP BY` |
| 18 cheapest | greška | Express | redosled ruta |
| 19 show-details | nova funkcija | React | stanje za otvoreno i zatvoreno |
| 20 price-update | greška | SQL | `UPDATE` bez `WHERE` |
| 21 empty-customer | greška | Express | zaboravljen `return` |
| 22 quantity | greška | React | tekst iz polja nije broj |
| 23 customer-orders | nova funkcija | Express | nova ruta po uzoru na postojeću |
| 24 cart-badge | nova funkcija | React | podatak kroz prop |
| 25 sale-price | nova funkcija | React | dva izgleda iste komponente |
| 26 top-products | greška | SQL | smer u `ORDER BY` |
| 27 stock-value | greška | SQL | prvo množenje, pa zbir |
| 28 wrong-names | greška | SQL | pogrešna kolona u `JOIN` |
| 29 march-orders | greška | SQL | granice datuma |
| 30 available-goods | greška | SQL | `AND` i `OR` zajedno |
| 31 new-product | greška | SQL | `INSERT` sa imenima kolona |
| 32 delete-cancelled | greška | SQL | `DELETE` iz dve povezane tabele |
| 33 starts-with | greška | SQL | `%` u `LIKE` |
| 34 contact-list | nova funkcija | SQL | `coalesce` |
| 35 big-cities | nova funkcija | SQL | `HAVING` |
| 36 created-product | nova funkcija | Express | status 201 i `RETURNING` |
| 37 body-undefined | greška | Express | zaboravljen `express.json()` |
| 38 lost-router | greška | Express | ruter nije povezan u `app.js` |
| 39 empty-answer | greška | Express | zaboravljen `await` |
| 40 delete-customer | nova funkcija | Express | ruta `DELETE`, statusi 204 i 404 |
| 41 change-price | nova funkcija | Express | ruta `PATCH` sa proverom |
| 42 endless-loading | greška | Express | zaboravljen `next()` |
| 43 store-not-found | greška | Express | tekst iz adrese nije broj |
| 44 limit | nova funkcija | Express | broj proizvoda iz adrese |
| 45 average-price | greška | Express | `avg` stiže kao tekst |
| 46 by-category | nova funkcija | Express | filter koji ne mora da postoji |
| 47 private-emails | greška | Express | `SELECT *` otkriva podatke |
| 48 newsletter | greška | React | `preventDefault` u formi |
| 49 clear-note | nova funkcija | React | pražnjenje polja |
| 50 crash-on-open | greška | React | poziv umesto funkcije u `onClick` |
| 51 empty-cart | nova funkcija | React | poruka za prazan spisak |
| 52 wrong-message | greška | React | redni broj kao `key` |
| 53 active-category | nova funkcija | React | oznaka izabranog dugmeta |
| 54 accept-terms | nova funkcija | React | kućica i isključeno dugme |
| 55 missing-name | greška | React | pogrešno ime propa |
| 56 price-sort | greška | React | sortiranje brojeva |
| 57 money-format | sređivanje | React | jedna funkcija za cene |
| 58 stuck-details | greška | React | niz zavisnosti u `useEffect` |
| 59 loading-text | nova funkcija | React | učitavanje i prazan spisak |
| 60 order-row | sređivanje | React | izdvajanje komponente |

Brojevi 11–99 su za početnike, a od 101 za srednji nivo.

## Tiketi, nivo srednji (medior)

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
| 117 double-accounts | greška | SQL | grupisanje po sređenom tekstu |
| 118 restock | nova funkcija | SQL | uslov nad zbirom |
| 119 monthly-chart | greška | SQL | meseci bez podataka |
| 120 category-share | greška | SQL | celobrojno deljenje, udeo u ukupnom |
| 121 bought-together | nova funkcija | SQL | tabela spojena sama sa sobom |
| 122 second-order | nova funkcija | SQL | redni broj po kupcu, razlika datuma |
| 123 spring-sale | nova funkcija | SQL | `UPDATE` sa uslovima i granicama |
| 124 best-sellers | greška | SQL | prvi u grupi, sa izjednačenim |
| 125 add-item | greška | Express | transakcija, stanje i `ON CONFLICT` |
| 126 delete-product | greška | Express | šifra greške iz baze |
| 127 lost-email | greška | Express | izmena samo poslatih polja |
| 128 export-csv | nova funkcija | Express | CSV fajl, navodnici i formule |
| 129 open-admin | greška | Express | odgovor ne prekida funkciju |
| 130 sql-injection | greška | Express | parametri i dozvoljen spisak |
| 131 order-dates | greška | Express | datumi bez vremenske zone |
| 132 second-search | greška | Express | stanje deljeno između zahteva |
| 133 frozen-site | greška | Express | veza sa bazom koja se ne vrati |
| 134 erase-customer | nova funkcija | Express | brisanje ličnih podataka |
| 135 related-products | nova funkcija | Express | predlozi uz proizvod |
| 136 payment-webhook | nova funkcija | Express | poruka koja stigne dvaput |
| 137 stock-count | nova funkcija | Express | izmena mnogo redova odjednom |
| 138 health-check | nova funkcija | Express | vremensko ograničenje |
| 139 old-price | greška | React | prop kopiran u stanje |
| 140 lost-focus | greška | React | komponenta unutar komponente |
| 141 shortcut-adds-three | greška | React | efekat bez čišćenja |
| 142 broken-cart | greška | React | stari i pokvareni sačuvani podaci |
| 143 undo-remove | nova funkcija | React | vraćanje uz vremensko ograničenje |
| 144 coupon | nova funkcija | React | izračunat popust, provera na serveru |
| 145 product-gallery | nova funkcija | React | tastatura, slika koja se ne učita |
| 146 shared-loading | sređivanje | React | zajednički hook za učitavanje |
| 147 request-storm | greška | React | objekat u zavisnostima efekta |
| 148 lost-favorite | greška | React | vraćanje samo jedne izmene |
| 149 order-history | nova funkcija | React | grupisanje po mesecima |
| 150 compare-products | nova funkcija | React | tabela razlika |

## Za kasnije

- tiket koji prolazi kroz ceo sistem: React i Express zajedno
- pregled tuđeg koda (code review)
- tiketi za nivo expert (senior)
