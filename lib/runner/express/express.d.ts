/** Koristimo samo ono što treba da se Express pokrene; korisnikov kod nije tipiziran. */
declare module "express" {
  type App = ((req: unknown, res: unknown) => void) & { listen(port: number, callback?: () => void): unknown };
  const express: (() => App) & Record<string, unknown>;
  export default express;
}
