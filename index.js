/**
 * Telegram Forwarder Userbot — entry point
 *
 * Sequenza di avvio:
 *   1. Carica config.json
 *   2. Autentica il client (primo avvio = login interattivo)
 *   3. Avvia la routine di ascolto con il motore regole
 */

import { caricaConfig } from "./src/config.js";
import { creaClient } from "./src/auth.js";
import { avviaAscolto } from "./src/listener.js";

// ── Gestione errori non catturati ─────────────────────────────────────────────
process.on("unhandledRejection", (err) => {
  // GramJS gestisce la riconnessione internamente; logghiamo ma non usciamo
  console.error("⚠️  Errore non gestito:", err?.message ?? err);
});

process.on("SIGINT", () => {
  console.log("\n\n👋 Arresto in corso...");
  process.exit(0);
});

// ── Avvio ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log("╔═══════════════════════════════════╗");
  console.log("║     Telegram Forwarder Userbot    ║");
  console.log("╚═══════════════════════════════════╝\n");

  const { apiId, apiHash, canaleTarget, regole } = caricaConfig();

  const client = await creaClient(apiId, apiHash);

  await avviaAscolto(client, canaleTarget, regole);
}

main();
