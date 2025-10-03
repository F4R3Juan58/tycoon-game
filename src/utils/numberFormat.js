const LETTERS = 26;

const toLetterSuffix = (index) => {
  // shift para que index 0 => "AA"
  let number = index + 27;
  let result = "";

  while (number > 0) {
    number -= 1;
    const remainder = number % LETTERS;
    result = String.fromCharCode(65 + remainder) + result;
    number = Math.floor(number / LETTERS);
  }

  // siempre mínimo 2 caracteres
  if (result.length < 2) {
    result = result.padStart(2, "A");
  }

  return result;
};

const trimTrailingZeros = (value) =>
  value
    .replace(/\.0+$|(?<=\.[0-9]*[1-9])0+$/g, "")
    .replace(/\.$/, "");

export const formatNumber = (value, options = {}) => {
  const { decimals = 2, useFloor = false } = options;

  if (value === null || value === undefined || Number.isNaN(value)) {
    return "0";
  }

  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  // valores pequeños: hasta 999 millones
  if (abs < 1_000_000_000) {
    const numeric = useFloor
      ? Math.floor(abs)
      : parseFloat(abs.toFixed(decimals));

    const formatted = numeric.toLocaleString(undefined, {
      maximumFractionDigits: useFloor ? 0 : decimals,
    });

    return `${sign}${formatted}`;
  }

  // valores grandes: usar sufijo AA, AB, AC...
  const exponent = Math.floor(Math.log10(abs));
  const suffixIndex = exponent - 9;
  const suffix = toLetterSuffix(suffixIndex);

  const scaled = abs / Math.pow(10, exponent);
  let digits;

  if (scaled >= 100) {
    digits = scaled.toFixed(0);
  } else if (scaled >= 10) {
    digits = scaled.toFixed(1);
  } else {
    digits = scaled.toFixed(decimals);
  }

  const cleaned = trimTrailingZeros(digits);
  return `${sign}${cleaned}${suffix}`;
};
