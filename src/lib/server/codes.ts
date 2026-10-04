import "server-only";
import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin letras/números confusos

/** Referencia corta para el cliente (HO-XXXX). Aleatoria (crypto). Si choca con otra, la base lo detecta y se reintenta. */
/** Referencia de cotización (HO-CXXX), igual que en demo. */
export function generateQuoteCode(): string {
  let c = "HO-C";
  for (let i = 0; i < 3; i++) c += ALPHABET[randomInt(ALPHABET.length)];
  return c;
}

export function generateAppointmentCode(): string {
  let c = "HO-";
  for (let i = 0; i < 4; i++) c += ALPHABET[randomInt(ALPHABET.length)];
  return c;
}
