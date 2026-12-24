/**
 * Baza za vežbanje: mala internet prodavnica. Isti podaci se prikazuju na ekranu i upisuju u bazu
 * pre svakog testa, pa se menjaju samo ovde.
 */

export type SqlCell = string | number | boolean | null;

export type ShopTable = {
  name: string;
  columns: { name: string; type: string }[];
  /** Ograničenja cele tabele (npr. složeni ključ). */
  constraints?: string[];
  rows: SqlCell[][];
};

// Redosled je bitan: tabela na koju se druga poziva (REFERENCES) mora da postoji pre nje.
export const SHOP_TABLES: readonly ShopTable[] = [
  {
    name: "customers",
    columns: [
      { name: "id", type: "integer PRIMARY KEY" },
      { name: "name", type: "text NOT NULL" },
      { name: "city", type: "text NOT NULL" },
      { name: "email", type: "text" },
    ],
    rows: [
      [1, "Ana", "Belgrade", "ana@example.com"],
      [2, "Marko", "Novi Sad", "marko@example.com"],
      [3, "Jelena", "Belgrade", null],
      [4, "Ivan", "Nis", "ivan@example.com"],
      [5, "Sara", "Novi Sad", null],
      [6, "Petar", "Belgrade", "petar@example.com"],
    ],
  },
  {
    name: "products",
    columns: [
      { name: "id", type: "integer PRIMARY KEY" },
      { name: "name", type: "text NOT NULL" },
      { name: "category", type: "text NOT NULL" },
      { name: "price", type: "integer NOT NULL" },
      { name: "stock", type: "integer NOT NULL" },
    ],
    rows: [
      [1, "Laptop", "computers", 900, 5],
      [2, "Monitor", "computers", 200, 12],
      [3, "Keyboard", "accessories", 50, 30],
      [4, "Mouse", "accessories", 20, 0],
      [5, "Headphones", "audio", 80, 15],
      [6, "Speaker", "audio", 120, 0],
      [7, "USB cable", "accessories", 10, 100],
      [8, "Tablet", "computers", 300, 7],
    ],
  },
  {
    name: "orders",
    columns: [
      { name: "id", type: "integer PRIMARY KEY" },
      { name: "customer_id", type: "integer NOT NULL REFERENCES customers (id)" },
      { name: "order_date", type: "date NOT NULL" },
      { name: "status", type: "text NOT NULL" },
    ],
    rows: [
      [1, 1, "2025-01-10", "paid"],
      [2, 2, "2025-01-15", "paid"],
      [3, 1, "2025-02-03", "cancelled"],
      [4, 3, "2025-02-20", "paid"],
      [5, 4, "2025-03-05", "new"],
      [6, 1, "2025-03-12", "new"],
      [7, 2, "2025-03-12", "cancelled"],
    ],
  },
  {
    name: "order_items",
    columns: [
      { name: "order_id", type: "integer NOT NULL REFERENCES orders (id)" },
      { name: "product_id", type: "integer NOT NULL REFERENCES products (id)" },
      { name: "quantity", type: "integer NOT NULL" },
    ],
    constraints: ["PRIMARY KEY (order_id, product_id)"],
    rows: [
      [1, 1, 1],
      [1, 4, 2],
      [2, 3, 1],
      [2, 7, 3],
      [3, 2, 1],
      [4, 5, 1],
      [4, 7, 2],
      [5, 8, 1],
      [6, 3, 2],
      [7, 1, 1],
    ],
  },
];

function literal(value: SqlCell): string {
  if (value === null) return "NULL";
  return typeof value === "string" ? `'${value.replaceAll("'", "''")}'` : String(value);
}

/** SQL koji pravi tabele i upisuje početne podatke. */
export function shopSql(): string {
  return SHOP_TABLES.map((t) => {
    const definitions = [...t.columns.map((c) => `${c.name} ${c.type}`), ...(t.constraints ?? [])];
    const rows = t.rows.map((r) => `(${r.map(literal).join(", ")})`);
    return `CREATE TABLE ${t.name} (${definitions.join(", ")});\nINSERT INTO ${t.name} VALUES ${rows.join(", ")};`;
  }).join("\n");
}

/** Čitljiv opis baze (tabele i primer reda) za zadatke u kojima korisnik nema prikaz tabela. */
export function shopSchema(): string {
  return SHOP_TABLES.map((t) => {
    const definitions = [...t.columns.map((c) => `${c.name} ${c.type}`), ...(t.constraints ?? [])];
    const rows = t.rows.map((r) => `-- ${r.map((v) => (v === null ? "NULL" : String(v))).join(" | ")}`);
    return `CREATE TABLE ${t.name} (\n${definitions.map((d) => `  ${d}`).join(",\n")}\n);\n${rows.join("\n")}`;
  }).join("\n\n");
}
