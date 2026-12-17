const { respondJson } = require("../http");
const { maskCpf, maskCnpj } = require("../mask");
const { isPlainObject, isAbsent, validateField } = require("../validate");
const { validateDocument, onlyDigits } = require("../document");

const SELLER_ID_SPECS = [
  { type: "integer" },
  { type: "string", min: 1, max: 64 }
];
const SELLER_NAME_SPEC = { type: "string", min: 1, max: 120 };

function parseSeller(body, logger) {
  const raw = body?.seller;
  if (!isPlainObject(raw)) return null;
  if (isAbsent(raw.id) && isAbsent(raw.name)) return null;

  const descartados = [];

  let id = null;
  if (!isAbsent(raw.id)) {
    const aceito = SELLER_ID_SPECS.some(
      (spec) => validateField("seller.id", raw.id, spec) === null
    );
    if (aceito) id = raw.id;
    else descartados.push("id");
  }

  let name = null;
  if (!isAbsent(raw.name)) {
    if (validateField("seller.name", raw.name, SELLER_NAME_SPEC) === null) name = raw.name;
    else descartados.push("name");
  }

  if (descartados.length > 0) {
    logger.warn(
      `API local: /identification — vendedor com campo(s) invalido(s) descartado(s): ${descartados.join(", ")}`
    );
  }

  if (id === null && name === null) return null;
  return { id, name };
}

function handleIdentification(body, res, { store, getMainWindow, logger }) {
  const rawCnpj = isPlainObject(body?.store) ? body.store.cnpj : undefined;
  const rawCpf = isPlainObject(body?.customer) ? body.customer.cpf : undefined;
  const cnpjResult = validateDocument("store.cnpj", rawCnpj, "cnpj");
  const cpfResult = validateDocument("customer.cpf", rawCpf, "cpf");

  const details = [cnpjResult, cpfResult].filter((r) => !r.ok).map((r) => r.error);
  if (details.length > 0) {
    respondJson(res, 422, { error: "invalid_payload", details });
    logger.warn(
      `API local: /identification recusada — ${details.map((d) => `${d.path}:${d.code}`).join(", ")}` +
        ` (cnpj=${maskCnpj(onlyDigits(rawCnpj))} cpf=${maskCpf(onlyDigits(rawCpf))})`
    );
    return;
  }

  const cnpj = cnpjResult.digits;
  const cpf = cpfResult.digits;

  const seller = parseSeller(body, logger);
  store.openSession({ cnpj, cpf, seller });
  respondJson(res, 200, { ok: true });

  const mainWindow = getMainWindow();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("pdv-identification", { cnpj, cpf, seller });
  }
}

module.exports = { handleIdentification };
