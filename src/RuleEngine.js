/**
 * RuleEngine — motore di valutazione regole e azioni.
 *
 * Ogni regola in config.json ha la forma:
 * {
 *   "nome": "Label descrittiva",
 *   "condizioni": {
 *     "operatore": "AND" | "OR",          // come combinare i check (default AND)
 *     "checks": [ <Check>, ... ]
 *   },
 *   "azioni": [ <Azione>, ... ]
 * }
 *
 * ── TIPI DI CHECK ─────────────────────────────────────────────────────────────
 *
 * { "tipo": "text_contains",
 *   "valori": ["parola1", "parola2"],
 *   "tutti": true }          // true = AND tra le parole, false = OR (default false)
 *
 * { "tipo": "has_link" }     // il testo contiene http:// o https://
 *
 * { "tipo": "has_attachment" } // il messaggio ha un allegato (qualsiasi media)
 *
 * { "tipo": "attachment_name_contains",
 *   "valori": ["report", "bollettino"],
 *   "tutti": false }         // cerca nel nome del file allegato
 *
 * ── TIPI DI AZIONE ────────────────────────────────────────────────────────────
 *
 * { "tipo": "forward_to",
 *   "destinatario": "me" }   // "me" = Messaggi Salvati, oppure @username / ID numerico
 *
 * { "tipo": "reaction",
 *   "emoji": "👍" }          // aggiunge una reazione al messaggio originale
 */

import { Api } from "telegram";

export class RuleEngine {
  /**
   * @param {TelegramClient} client  Client GramJS già autenticato
   * @param {object[]}       regole  Array di regole da config.json
   */
  constructor(client, regole) {
    this.client = client;
    this.regole = regole;
  }

  // ── API pubblica ─────────────────────────────────────────────────────────────

  /**
   * Valuta tutte le regole sul messaggio ed esegue le azioni di quelle che scattano.
   * @param {Message} messaggio  Oggetto Message di GramJS
   */
  async elabora(messaggio) {
    for (const regola of this.regole) {
      const scattata = this.#valutaCondizioni(messaggio, regola.condizioni);
      if (!scattata) continue;

      console.log(`\n✅ Regola scattata: "${regola.nome}"`);
      this.#logMessaggio(messaggio);

      for (const azione of regola.azioni ?? []) {
        await this.#eseguiAzione(messaggio, azione, regola.nome);
      }
    }
  }

  // ── Valutazione condizioni ───────────────────────────────────────────────────

  #valutaCondizioni(messaggio, condizioni) {
    if (!condizioni || !Array.isArray(condizioni.checks) || condizioni.checks.length === 0) {
      return false;
    }

    const operatore = (condizioni.operatore ?? "AND").toUpperCase();
    const risultati = condizioni.checks.map((check) => this.#valutaCheck(messaggio, check));

    return operatore === "OR"
      ? risultati.some(Boolean)
      : risultati.every(Boolean);
  }

  #valutaCheck(messaggio, check) {
    switch (check.tipo) {
      case "text_contains":
        return this.#checkTestoContiene(messaggio.text ?? "", check);

      case "has_link":
        return this.#checkHaLink(messaggio.text ?? "");

      case "has_attachment":
        return this.#checkHaAllegato(messaggio);

      case "attachment_name_contains":
        return this.#checkAllegatoNomeContiene(messaggio, check);

      default:
        console.warn(`⚠️  Tipo di check sconosciuto: "${check.tipo}" — ignorato`);
        return false;
    }
  }

  // ── Check specifici ──────────────────────────────────────────────────────────

  #checkTestoContiene(testo, check) {
    if (!testo) return false;
    const testoLow = testo.toLowerCase();
    const valori = check.valori ?? [];
    if (valori.length === 0) return false;

    return check.tutti
      ? valori.every((v) => testoLow.includes(v.toLowerCase()))
      : valori.some((v) => testoLow.includes(v.toLowerCase()));
  }

  #checkHaLink(testo) {
    return testo.includes("http://") || testo.includes("https://");
  }

  #checkHaAllegato(messaggio) {
    return !!(messaggio.document || messaggio.photo || messaggio.video ||
              messaggio.audio || messaggio.voice || messaggio.sticker);
  }

  #checkAllegatoNomeContiene(messaggio, check) {
    const nomeFile = this.#estraiNomeAllegato(messaggio);
    if (!nomeFile) return false;

    const nomeLow = nomeFile.toLowerCase();
    const valori = check.valori ?? [];
    if (valori.length === 0) return false;

    return check.tutti
      ? valori.every((v) => nomeLow.includes(v.toLowerCase()))
      : valori.some((v) => nomeLow.includes(v.toLowerCase()));
  }

  // ── Esecuzione azioni ────────────────────────────────────────────────────────

  async #eseguiAzione(messaggio, azione, nomeRegola) {
    try {
      switch (azione.tipo) {
        case "forward_to":
          await this.#azioneInoltra(messaggio, azione);
          break;

        case "reaction":
          await this.#azioneReazione(messaggio, azione);
          break;

        default:
          console.warn(`⚠️  Azione sconosciuta: "${azione.tipo}" in regola "${nomeRegola}"`);
      }
    } catch (err) {
      console.error(`❌ Errore eseguendo azione "${azione.tipo}" (regola "${nomeRegola}"):`, err.message);
    }
  }

  async #azioneInoltra(messaggio, azione) {
    const dest = azione.destinatario ?? "me";

    // Prova prima il forward nativo (mantiene media + testo intatti)
    try {
      await this.client.forwardMessages(dest, {
        messages: [messaggio.id],
        fromPeer: messaggio.peerId,
      });
      console.log(`   📨 Messaggio inoltrato a "${dest}"`);
      return;
    } catch {
      // Il forward può fallire se il canale ha "no-forward" attivo: fallback a sendMessage
    }

    // Fallback: invia il testo come nuovo messaggio
    const testo = messaggio.text ?? "";
    if (testo) {
      await this.client.sendMessage(dest, { message: testo });
      console.log(`   📨 Testo inviato a "${dest}" (forward non permesso, usato fallback)`);
    } else {
      console.warn(`   ⚠️  Messaggio senza testo e forward bloccato — niente inviato a "${dest}"`);
    }
  }

  async #azioneReazione(messaggio, azione) {
    const emoji = azione.emoji ?? "👍";

    await this.client.invoke(
      new Api.messages.SendReaction({
        peer: messaggio.peerId,
        msgId: messaggio.id,
        reaction: [new Api.ReactionEmoji({ emoticon: emoji })],
      })
    );
    console.log(`   ${emoji} Reazione aggiunta al messaggio`);
  }

  // ── Utility ──────────────────────────────────────────────────────────────────

  #estraiNomeAllegato(messaggio) {
    const doc = messaggio.document;
    if (!doc || !Array.isArray(doc.attributes)) return null;

    for (const attr of doc.attributes) {
      // DocumentAttributeFilename
      if (attr.fileName) return attr.fileName;
    }
    return null;
  }

  #logMessaggio(messaggio) {
    const ora = new Date().toLocaleString("it-IT");
    const anteprima = (messaggio.text ?? "[nessun testo]").substring(0, 120);
    const nomeAllegato = this.#estraiNomeAllegato(messaggio);
    console.log(`   ⏰ ${ora}`);
    if (nomeAllegato) console.log(`   📎 Allegato: ${nomeAllegato}`);
    console.log(`   💬 ${anteprima}${(messaggio.text?.length ?? 0) > 120 ? "…" : ""}`);
  }
}
