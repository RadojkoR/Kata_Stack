/** Zamena za Node modul `net` u browseru: Express koristi samo `isIP`. */
export const isIP = (value: string) => (/^\d{1,3}(\.\d{1,3}){3}$/.test(value) ? 4 : value.includes(":") ? 6 : 0);
const net = { isIP };
export default net;
