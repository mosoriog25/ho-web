import { randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

// Hash y verificación del PIN de 8 dígitos. Módulo puro (sin "server-only") para que lo use también scripts/ops/staff-pin.mts.
// Formato guardado: scrypt$N$r$p$sal$hash (base64url). Cada PIN lleva su propia sal aleatoria.

export const PIN_RE = /^\d{8}$/;
const N = 2 ** 14;
const R = 8;
const P = 1;
const KEYLEN = 32;
const MAXMEM = 64 * 1024 * 1024;

const scrypt = (pin: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> =>
  new Promise((resolve, reject) => scryptCb(pin, salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (e, k) => (e ? reject(e) : resolve(k))));

export async function hashPin(pin: string): Promise<string> {
  if (!PIN_RE.test(pin)) throw new Error("El PIN debe tener 8 dígitos.");
  const salt = randomBytes(16);
  const key = await scrypt(pin, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

/** Tiempo constante respecto del contenido; un hash mal formado devuelve false (haciendo igualmente el trabajo del hash). */
export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const m = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([\w-]+)\$([\w-]+)$/.exec(stored);
  if (!m) {
    await scrypt(pin, Buffer.alloc(16), N, R, P);
    return false;
  }
  const [n, r, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (n !== N || r !== R || p !== P) return false; // parámetros inesperados: no se acepta (evita costos arbitrarios)
  const expected = Buffer.from(m[5], "base64url");
  const actual = await scrypt(pin, Buffer.from(m[4], "base64url"), n, r, p);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Hash válido de un PIN inexistente: se verifica contra él cuando no hay PIN activos, para que el tiempo no delate nada. */
export const DUMMY_HASH = `scrypt$${N}$${R}$${P}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;

/** PIN fáciles de adivinar: pocos dígitos distintos, secuencias, mitades repetidas. */
export function isWeakPin(pin: string): boolean {
  if (!PIN_RE.test(pin)) return true;
  const d = [...pin].map(Number);
  if (new Set(d).size <= 3) return true;
  const step = (d[1] - d[0] + 10) % 10;
  if (d.every((x, i) => i === 0 || (x - d[i - 1] + 10) % 10 === step)) return true; // 12345678, 98765432, 13579135…
  if (pin.slice(0, 4) === pin.slice(4)) return true; // 48274827
  return false;
}

/** PIN aleatorio criptográficamente seguro y no trivial. */
export function generatePin(): string {
  for (;;) {
    const pin = String(randomInt(0, 100_000_000)).padStart(8, "0");
    if (!isWeakPin(pin)) return pin;
  }
}
