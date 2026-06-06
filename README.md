# Telegram Forwarder Userbot

Un userbot Node.js che monitora un canale Telegram (anche senza essere amministratore) e, per ogni messaggio che soddisfa le **regole configurabili**, esegue azioni automatiche: inoltrare il messaggio a una chat, aggiungere una reazione, o entrambe le cose.

Utilizza la libreria [GramJS](https://gram.js.org/) (protocollo MTProto nativo) — non richiede un bot token ma funziona con il tuo **account personale Telegram**.

---

## Indice

1. [Prerequisiti](#1-prerequisiti)
2. [Ottenere le credenziali API Telegram](#2-ottenere-le-credenziali-api-telegram)
3. [Installazione](#3-installazione)
4. [Configurazione](#4-configurazione)
5. [Formato regole](#5-formato-regole)
6. [Primo avvio e login](#6-primo-avvio-e-login)
7. [Esecuzione continua su server Linux (systemd)](#7-esecuzione-continua-su-server-linux-systemd)
8. [Struttura del progetto](#8-struttura-del-progetto)
9. [Sicurezza](#9-sicurezza)

---

## 1. Prerequisiti

| Requisito | Versione minima |
|-----------|----------------|
| Node.js   | 18.x            |
| npm       | 9.x             |
| Account Telegram attivo | — |

Per verificare la versione di Node.js:

```bash
node -v
```

---

## 2. Ottenere le credenziali API Telegram

Per usare GramJS (MTProto) hai bisogno di **API ID** e **API Hash** del tuo account Telegram. Ecco come ottenerli, passo per passo.

### 2.1 · Accedi al portale sviluppatori Telegram

1. Apri il browser e vai su **[https://my.telegram.org](https://my.telegram.org)**.
2. Inserisci il tuo numero di telefono (con prefisso internazionale, es. `+39 333 1234567`).
3. Telegram ti invia un **codice OTP** via app: inseriscilo nella pagina web.

> ⚠️ Usa il numero di telefono dell'account che vuoi usare come userbot.

### 2.2 · Crea un'applicazione API

1. Una volta loggato, clicca su **"API development tools"**.
2. Compila il form con dati liberi (non influenzano il funzionamento):
   - **App title**: es. `MyForwarder`
   - **Short name**: es. `myforwarder`
   - **Platform**: `Desktop` o `Other`
   - **Description**: lascia pure vuoto
3. Clicca **"Create application"**.

### 2.3 · Copia le credenziali

Dopo la creazione vedrai:

```
App api_id:    12345678
App api_hash:  a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6
```

Copia entrambi i valori — ti serviranno in `config.json`.

> ℹ️ Le credenziali API sono legate al tuo account, non all'applicazione. Puoi creare una sola app per account (puoi riciclarla per più progetti).

---

## 3. Installazione

### 3.1 · Clona il repository

```bash
git clone https://github.com/TUO_USERNAME/telegram-forwarder.git
cd telegram-forwarder
```

### 3.2 · Installa le dipendenze

```bash
npm install telegram input
```

---

## 4. Configurazione

### 4.1 · Crea il file di configurazione

```bash
cp config.example.json config.json
```

> `config.json` è nel `.gitignore` e non viene mai committato — contiene dati sensibili.

### 4.2 · Compila config.json

```json
{
  "apiId": 12345678,
  "apiHash": "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6",
  "canaleTarget": "nome_canale_senza_chiocciola",
  "regole": [ ... ]
}
```

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `apiId` | `number` | Il numero ottenuto da my.telegram.org |
| `apiHash` | `string` | L'hash ottenuto da my.telegram.org |
| `canaleTarget` | `string` | Username del canale **senza `@`** (es. `canale_notizie`) |
| `regole` | `array` | Lista delle regole di filtraggio e azione (vedi § 5) |

### 4.3 · Come trovare lo username del canale

- Apri il canale su Telegram (desktop o web).
- Guarda l'URL: `https://t.me/nome_canale` → il canaleTarget è `nome_canale`.
- Se il canale è privato e non ha username, usa il suo **ID numerico** (vedi [§ 9 Sicurezza](#9-sicurezza) per come ottenerlo).

---

## 5. Formato regole

Le regole si definiscono nell'array `regole` di `config.json`. Ogni regola ha:

```json
{
  "nome": "Descrizione leggibile della regola",
  "condizioni": {
    "operatore": "AND",
    "checks": [ <check1>, <check2>, ... ]
  },
  "azioni": [ <azione1>, <azione2>, ... ]
}
```

### 5.1 · Operatori

| `operatore` | Significato |
|-------------|-------------|
| `"AND"` (default) | **Tutti** i check devono essere veri |
| `"OR"` | **Almeno uno** dei check deve essere vero |

### 5.2 · Tipi di check

#### `text_contains`
Verifica che il testo del messaggio contenga le parole indicate.

```json
{
  "tipo": "text_contains",
  "valori": ["Venezia", "concerto"],
  "tutti": false
}
```

| Parametro | Tipo | Default | Descrizione |
|-----------|------|---------|-------------|
| `valori` | `string[]` | — | Parole da cercare (case-insensitive) |
| `tutti` | `boolean` | `false` | `true` = **tutte** le parole devono esserci (AND); `false` = ne basta una (OR) |

#### `has_link`
Verifica che il messaggio contenga almeno un URL (`http://` o `https://`).

```json
{ "tipo": "has_link" }
```

#### `has_attachment`
Verifica che il messaggio abbia un allegato (documento, foto, video, audio, voice, sticker).

```json
{ "tipo": "has_attachment" }
```

#### `attachment_name_contains`
Verifica che il **nome del file** allegato contenga le parole indicate (funziona solo per documenti con nome file, non per foto/video).

```json
{
  "tipo": "attachment_name_contains",
  "valori": ["report", "bollettino"],
  "tutti": false
}
```

| Parametro | Tipo | Default | Descrizione |
|-----------|------|---------|-------------|
| `valori` | `string[]` | — | Parole da cercare nel nome file (case-insensitive) |
| `tutti` | `boolean` | `false` | `true` = tutte presenti; `false` = ne basta una |

### 5.3 · Tipi di azione

#### `forward_to`
Inoltra il messaggio a una destinazione Telegram. Se il canale blocca i forward nativi, invia il testo come nuovo messaggio (fallback automatico).

```json
{
  "tipo": "forward_to",
  "destinatario": "me"
}
```

| Valore `destinatario` | Significato |
|-----------------------|-------------|
| `"me"` | I tuoi Messaggi Salvati |
| `"username"` | Chat personale o gruppo con quell'username (senza `@`) |
| `123456789` | ID numerico di una chat o utente |

#### `reaction`
Aggiunge una reazione emoji al messaggio originale nel canale.

```json
{
  "tipo": "reaction",
  "emoji": "👍"
}
```

> ℹ️ Il canale deve permettere le reazioni e il tuo account deve poterle usare.

### 5.4 · Esempi completi di regole

```json
{
  "regole": [
    {
      "nome": "Venezia con link → Messaggi Salvati",
      "condizioni": {
        "operatore": "AND",
        "checks": [
          { "tipo": "text_contains", "valori": ["Venezia"], "tutti": false },
          { "tipo": "ha_link" }
        ]
      },
      "azioni": [
        { "tipo": "forward_to", "destinatario": "me" }
      ]
    },
    {
      "nome": "Allegato PDF con 'report' → manda a @collega + reazione",
      "condizioni": {
        "operatore": "AND",
        "checks": [
          { "tipo": "has_attachment" },
          { "tipo": "attachment_name_contains", "valori": ["report"], "tutti": false }
        ]
      },
      "azioni": [
        { "tipo": "forward_to", "destinatario": "collega_username" },
        { "tipo": "reaction", "emoji": "📎" }
      ]
    },
    {
      "nome": "Offerta O sconto → like automatico",
      "condizioni": {
        "operatore": "OR",
        "checks": [
          { "tipo": "text_contains", "valori": ["offerta"], "tutti": false },
          { "tipo": "text_contains", "valori": ["sconto"], "tutti": false }
        ]
      },
      "azioni": [
        { "tipo": "reaction", "emoji": "🔥" }
      ]
    }
  ]
}
```

---

## 6. Primo avvio e login

```bash
node index.js
```

Al **primo avvio** (nessun `session.txt` presente) lo script chiede:

```
📱 Numero di telefono (es. +393331234567):
🔑 Codice OTP ricevuto su Telegram:
🔐 Password 2FA (Invio per saltare se non attiva):
```

Dopo il login:
- Viene stampata la **stringa di sessione** (conservala).
- Viene creato il file `session.txt` nella cartella del progetto.
- Ai riavvii successivi il login è **automatico**, senza chiedere nulla.

> ⚠️ **`session.txt` equivale alle credenziali del tuo account.** Non condividerlo mai.

---

## 7. Esecuzione continua su server Linux (systemd)

### 7.1 · Esegui prima il login manuale

Il primo avvio richiede l'interazione da terminale: collegati via SSH al server ed esegui `node index.js` manualmente per generare `session.txt`. Poi fermalo con `Ctrl+C`.

### 7.2 · Verifica il percorso di Node.js

```bash
which node
# Esempio: /usr/bin/node  oppure  /usr/local/bin/node
```

### 7.3 · Personalizza il file di servizio

```bash
sudo cp telegram-forwarder.service /etc/systemd/system/
sudo nano /etc/systemd/system/telegram-forwarder.service
```

Sostituisci `YOUR_LINUX_USER` e i percorsi con i valori corretti.

### 7.4 · Abilita e avvia il servizio

```bash
sudo systemctl daemon-reload
sudo systemctl enable telegram-forwarder    # avvio automatico al boot
sudo systemctl start telegram-forwarder
```

### 7.5 · Comandi utili

```bash
# Stato del servizio
sudo systemctl status telegram-forwarder

# Log in tempo reale
sudo journalctl -u telegram-forwarder -f

# Riavvia dopo modifiche a config.json
sudo systemctl restart telegram-forwarder

# Ferma il servizio
sudo systemctl stop telegram-forwarder
```

---

## 8. Struttura del progetto

```
telegram-forwarder/
├── index.js                     ← Entry point (avvio)
├── src/
│   ├── config.js                ← Caricamento e validazione config.json
│   ├── auth.js                  ← Autenticazione e sessione persistente
│   ├── listener.js              ← Routine di ascolto messaggi
│   └── RuleEngine.js            ← Motore valutazione regole e azioni
├── config.json                  ← Configurazione locale (escluso da git)
├── config.example.json          ← Template di configurazione (committato)
├── session.txt                  ← Sessione Telegram (escluso da git, generato)
├── package.json
├── .gitignore
├── telegram-forwarder.service   ← Unit file systemd
└── README.md
```

---

## 9. Sicurezza

### File da NON committare mai
- `config.json` — contiene API ID e Hash
- `session.txt` — equivale alla password del tuo account Telegram

Entrambi sono nel `.gitignore` di default. Verifica sempre prima di un `git push`:

```bash
git status
```

### Permessi file su Linux

```bash
chmod 600 config.json session.txt
```

### Revocare una sessione compromessa

Vai su Telegram → **Impostazioni → Privacy e sicurezza → Sessioni attive** e termina la sessione sospetta.

### Trovare l'ID numerico di una chat privata

Alcuni canali privati non hanno username. Per ottenere l'ID:
1. Aggiungi il bot [@userinfobot](https://t.me/userinfobot) a un gruppo oppure forwarda un messaggio del canale.
2. L'ID restituito (es. `-1001234567890`) può essere usato come `canaleTarget` o come `destinatario` in una regola.

---

## Licenza

MIT
