const ONES = [
  "",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
] as const;

const TENS = [
  "",
  "",
  "veinte",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
] as const;

const HUNDREDS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
] as const;

/**
 * Convert 1–999 to Spanish words.
 */
function underThousand(n: number, feminine = false): string {
  if (n <= 0) return "";
  if (n === 100) return "cien";
  if (n < 20) {
    if (n === 1 && feminine) return "una";
    return ONES[n];
  }

  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  const parts: string[] = [];

  if (hundreds > 0) {
    parts.push(HUNDREDS[hundreds]);
  }

  if (rem > 0) {
    if (rem < 20) {
      parts.push(rem === 1 && feminine ? "una" : ONES[rem]);
    } else {
      const ten = Math.floor(rem / 10);
      const one = rem % 10;
      if (ten === 2 && one > 0) {
        // veintiuno → veintiún before masculine noun handled by caller
        parts.push(
          one === 1
            ? feminine
              ? "veintiuna"
              : "veintiuno"
            : `veinti${ONES[one]}`,
        );
      } else if (one === 0) {
        parts.push(TENS[ten]);
      } else if (one === 1) {
        parts.push(`${TENS[ten]} y ${feminine ? "una" : "uno"}`);
      } else {
        parts.push(`${TENS[ten]} y ${ONES[one]}`);
      }
    }
  }

  return parts.join(" ");
}

/**
 * Convert a non-negative integer to Spanish words (up to 999,999,999).
 */
export function integerToSpanishWords(value: number): string {
  const n = Math.trunc(Math.abs(value));
  if (n === 0) return "cero";
  if (n > 999_999_999) {
    throw new RangeError("amount too large for receipt words");
  }

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];

  if (millions === 1) {
    parts.push("un millón");
  } else if (millions > 1) {
    parts.push(`${forScale(underThousand(millions))} millones`);
  }

  if (thousands === 1) {
    parts.push("mil");
  } else if (thousands > 1) {
    parts.push(`${forScale(underThousand(thousands))} mil`);
  }

  if (rest > 0) {
    parts.push(underThousand(rest));
  }

  return parts.join(" ");
}

/** Apocope before mil / millones: uno→un, veintiuno→veintiún. */
function forScale(words: string): string {
  return words
    .replace(/\bveintiuno\b/g, "veintiún")
    .replace(/\buno\b/g, "un");
}

/**
 * Apocope before masculine "pesos": uno→un, veintiuno→veintiún.
 */
function forPesos(words: string): string {
  return words
    .replace(/\bveintiuno\b/g, "veintiún")
    .replace(/\buno\b/g, "un");
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Dominican receipt style:
 * "Diez mil quinientos pesos dominicanos con 00/100"
 */
export function amountToDominicanPesosWords(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const totalCents = Math.round(safe * 100);
  const pesos = Math.floor(totalCents / 100);
  const cents = totalCents % 100;
  const centsLabel = String(cents).padStart(2, "0");

  if (pesos === 0) {
    return `Cero pesos dominicanos con ${centsLabel}/100`;
  }

  if (pesos === 1) {
    return `Un peso dominicano con ${centsLabel}/100`;
  }

  const words = capitalizeFirst(forPesos(integerToSpanishWords(pesos)));
  return `${words} pesos dominicanos con ${centsLabel}/100`;
}
