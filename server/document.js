"use strict";

// Validação de CPF e CNPJ (quantidade de dígitos e dígito verificador).
// Os erros seguem o formato de server/validate.js e nunca repetem o valor recebido.

const DOCUMENTS = {
  cpf: { length: 11, firstWeights: [10, 9, 8, 7, 6, 5, 4, 3, 2] },
  cnpj: { length: 14, firstWeights: [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] }
};

const onlyDigits = (value) => String(value ?? "").replace(/\D/g, "");

function checkDigit(digits, weights) {
  const sum = weights.reduce((acc, weight, i) => acc + weight * Number(digits[i]), 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function hasValidCheckDigits(digits, kind) {
  if (/^(\d)\1+$/.test(digits)) return false;

  const { length, firstWeights } = DOCUMENTS[kind];
  const secondWeights = kind === "cpf"
    ? [11, ...firstWeights]
    : [6, ...firstWeights];

  const first = checkDigit(digits, firstWeights);
  const second = checkDigit(digits.slice(0, length - 2) + first, secondWeights);
  return digits.slice(-2) === `${first}${second}`;
}

/**
 * @param {string} path  caminho do campo no corpo (ex.: "customer.cpf")
 * @param {unknown} value
 * @param {"cpf"|"cnpj"} kind
 * @returns {{ok:true, digits:string} | {ok:false, error:{path:string, code:string, expected?:string}}}
 */
function validateDocument(path, value, kind) {
  if (value === undefined || value === null || value === "") {
    return { ok: false, error: { path, code: "required" } };
  }
  if (typeof value !== "string" && typeof value !== "number") {
    return { ok: false, error: { path, code: "invalid_type", expected: "string" } };
  }

  const { length } = DOCUMENTS[kind];
  const digits = onlyDigits(value);

  if (digits.length !== length) {
    return { ok: false, error: { path, code: "invalid_length", expected: `${length} digits` } };
  }
  if (!hasValidCheckDigits(digits, kind)) {
    return { ok: false, error: { path, code: "invalid_check_digit" } };
  }
  return { ok: true, digits };
}

module.exports = { validateDocument, onlyDigits };
