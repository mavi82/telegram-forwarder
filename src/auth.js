/**
 * Gestione autenticazione e sessione persistente.
 *
 * Al primo avvio guida l'utente nel login interattivo (telefono → OTP → 2FA).
 * Ai riavvii successivi ricarica silenziosamente la sessione da session.txt.
 */

import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import input from "input";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SESSION_PATH = path.join(__dirname, "..", "session.txt");

// ── Lettura sessione da disco ─────────────────────────────────────────────────
function leggiSessione() {
  if (fs.existsSync(SESSION_PATH)) {
    const s = fs.readFileSync(SESSION_PATH, "utf8").trim();
    if (s) return s;
  }
  return "";
}

// ── Scrittura sessione su disco ───────────────────────────────────────────────
function scriviSessione(sessionString) {
  fs.writeFileSync(SESSION_PATH, sessionString, "utf8");
  console.log("💾 Sessione salvata in session.txt");
}

/**
 * Crea, autentica e restituisce un TelegramClient pronto all'uso.
 * Se session.txt esiste ed è valida, non viene chiesto nulla all'utente.
 *
 * @param {number} apiId
 * @param {string} apiHash
 * @returns {Promise<TelegramClient>}
 */
export async function creaClient(apiId, apiHash) {
  const sessioneSalvata = leggiSessione();
  const stringSession = new StringSession(sessioneSalvata);
  const primoAvvio = sessioneSalvata === "";

  const client = new TelegramClient(stringSession, apiId, apiHash, {
    connectionRetries: 5,
    retryDelay: 3000,
    autoReconnect: true,
  });

  if (primoAvvio) {
    console.log("\n╔══════════════════════════════════════════════╗");
    console.log("║        PRIMO AVVIO — LOGIN TELEGRAM          ║");
    console.log("╚══════════════════════════════════════════════╝");
    console.log("Nessuna sessione trovata. Effettua il login.\n");
  }

  await client.start({
    phoneNumber: async () => {
      if (!primoAvvio) return ""; // non viene mai chiamato se la sessione è valida
      return input.text("📱 Numero di telefono (es. +393331234567): ");
    },
    password: async () =>
      input.text("🔐 Password 2FA (Invio per saltare se non attiva): "),
    phoneCode: async () =>
      input.text("🔑 Codice OTP ricevuto su Telegram: "),
    onError: (err) => {
      console.error("❌ Errore autenticazione:", err.message);
    },
  });

  console.log("✅ Autenticazione riuscita");

  // Persiste la sessione se è nuova o aggiornata
  const sessioneAttuale = client.session.save();
  if (sessioneAttuale !== sessioneSalvata) {
    console.log("\n🔑 Stringa di sessione generata (conservala in luogo sicuro):");
    console.log(sessioneAttuale);
    scriviSessione(sessioneAttuale);
  }

  return client;
}
