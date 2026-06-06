/**
 * Routine di ascolto.
 * Risolve l'entità del canale target e registra l'event handler
 * che passa ogni nuovo messaggio al RuleEngine.
 */

import { NewMessage } from "telegram/events/index.js";
import { RuleEngine } from "./RuleEngine.js";

/**
 * Avvia il monitoraggio del canale.
 *
 * @param {TelegramClient} client
 * @param {string}         canaleTarget  Username senza @ (es. "canal_notizie")
 * @param {object[]}       regole        Array di regole da config.json
 */
export async function avviaAscolto(client, canaleTarget, regole) {
  // ── Risoluzione entità canale ───────────────────────────────────────────────
  let entitaCanale;
  try {
    entitaCanale = await client.getEntity(canaleTarget);
    console.log(`\n📡 Canale trovato: "${entitaCanale.title}" (ID: ${entitaCanale.id})`);
  } catch (err) {
    console.error(`\n❌ Impossibile trovare il canale "@${canaleTarget}": ${err.message}`);
    console.error("   • Verifica che canaleTarget in config.json sia corretto (senza @).");
    console.error("   • Assicurati che il tuo account sia membro del canale.");
    process.exit(1);
  }

  const engine = new RuleEngine(client, regole);

  // ── Stampa riepilogo regole attive ─────────────────────────────────────────
  console.log(`\n📋 ${regole.length} regola/e attiva/e:`);
  for (const r of regole) {
    const nCheck = r.condizioni?.checks?.length ?? 0;
    const nAzioni = r.azioni?.length ?? 0;
    console.log(`   • "${r.nome}"  (${nCheck} condizioni → ${nAzioni} azioni)`);
  }

  // ── Event handler ──────────────────────────────────────────────────────────
  client.addEventHandler(
    async (event) => {
      const messaggio = event.message;
      if (!messaggio) return;

      try {
        await engine.elabora(messaggio);
      } catch (err) {
        // Errore singolo non deve abbattere il listener
        console.error("⚠️  Errore durante l'elaborazione del messaggio:", err.message);
      }
    },
    new NewMessage({ chats: [entitaCanale] })
  );

  console.log("\n👂 In ascolto di nuovi messaggi... (Ctrl+C per fermare)\n");

  // Mantiene il processo attivo indefinitamente
  await new Promise(() => {});
}
