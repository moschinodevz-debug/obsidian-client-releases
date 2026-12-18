## Obsidian Client v4.2.3 — Discord Rich Presence

### Discord Rich Presence (funzionante e visibile a tutti)
- Discord mostra **"Gioca a Obsidian Client"** (Playing Obsidian Client) come attività del profilo.
- Dettagli live: versione Minecraft + loader (`Fabric FPS+` / `Vanilla`), stato (`Nel menu principale`, `In gioco`, `Su <server>`) e tempo trascorso.
- Risolto il problema che impediva la comparsa: il vecchio Application ID non esisteva più su Discord (404) e la presence non veniva mai registrata.
- Nuovo Application ID ufficiale **Obsidian Client** verificato contro l'API Discord.
- Toggle **Impostazioni → Discord Rich Presence (mostra "Obsidian Client" a tutti)** ora collegato davvero (prima era solo grafico).
- Riconnessione automatica ogni 15s se Discord viene avviato dopo il launcher o si riavvia; fallback sicuro se gli asset Rich Presence non sono ancora caricati.

### Note
- Per l'immagine grande personalizzata: Developer Portal → app Obsidian Client → Rich Presence → Art Assets → aggiungi `obsidian_logo` (e opzionalmente `minecraft`); senza asset Discord mostra l'icona dell'app (o il placeholder standard).
- La visibilità dell'attività dipende dalle impostazioni Discord dell'utente (*Impostazioni utente → Attività*): con lo stato attività attivo è visibile a tutti.

### Download
`ObsidianClient-Setup-4.2.3.exe` (Windows x64)
