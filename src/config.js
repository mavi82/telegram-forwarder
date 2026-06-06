/**
 * Caricamento e validazione della configurazione da config.json.
 * Unico punto in cui viene letto il file — tutti gli altri moduli
 * importano da qui.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, "..", "config.json");

export function caricaConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    console.error(
      "❌  File config.json non trovato.\n" +
      "    Copia config.example.json → config.json e compilalo."
    );
    process.exit(1);
  }

  let cfg;
  try {
    cfg = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  } catch (e) {
    console.error("❌  config.json non è un JSON valido:", e.message);
    process.exit(1);
  }

  // ── Validazione campi obbligatori ─────────────────────────────────────────
  if (!cfg.apiId || cfg.apiId === 0) {
    console.error("❌  apiId mancante in config.json. Vedi README § Credenziali API.");
    process.exit(1);
  }
  if (!cfg.apiHash || cfg.apiHash.trim() === "") {
    console.error("❌  apiHash mancante in config.json. Vedi README § Credenziali API.");
    process.exit(1);
  }
  if (!cfg.canaleTarget || cfg.canaleTarget.trim() === "") {
    console.error("❌  canaleTarget mancante in config.json.");
    process.exit(1);
  }
  if (!Array.isArray(cfg.regole) || cfg.regole.length === 0) {
    console.error("❌  Nessuna regola definita in config.json (campo 'regole' deve essere un array non vuoto).");
    process.exit(1);
  }

  return cfg;
}
