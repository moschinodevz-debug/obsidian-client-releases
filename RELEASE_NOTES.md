## Obsidian Client v4.2.1

### Sincronizzazione Amici & Richieste Accettate
- **Fine richieste bloccate in "in attesa di risposta"**: l'accettazione dell'amicizia usa ora anche un messaggio retained dedicato su rete Obsidian (`acc/`), cosi chi aveva inviato la richiesta riceve la conferma appena si connette.
- **Auto-promozione automatica**: se un utente con cui hai una richiesta in uscita ti invia un DM o un invito mondo (inclusi i DM gia' presenti in cronologia), viene promosso automaticamente nella tua lista Amici.

### Cambio Versione senza Perdere Nulla (Vault Condiviso)
- **Server, Shader, Resource Pack, Screenshot e Impostazioni condivisi**: introdotta la sincronizzazione automatica tra tutte le versioni di Minecraft (`shared/`). Cambiando versione nel Launcher non perdi piu' la lista server (`servers.dat`), i pacchetti `shaderpacks/` e `resourcepacks/`, gli screenshot, i tasti, la sensibilita', il FOV, le impostazioni audio/video di `options.txt`, le scelte Iris (`iris.properties`) o Xaero (`xaerominimap.txt`), mantenendo comunque le mod `.jar` isolate per singola versione.

### Xaero's Minimap HD di Default & Tasto B solo Emote
- **Minimappa Xaero's Minimap HD** (con World Map) ripristinata e scaricata automaticamente come minimappa principale di default.
- **Conflitto tasto `B` eliminato**: il bind `New Waypoint` (`B`) di Xaero viene disabilitato sia in `options.txt` sia a runtime, e `KeyboardHandlerMixin` intercetta e consuma `B` cosi apre esclusivamente la **Ruota Emote Obsidian**.

### Download
`ObsidianClient-Setup-4.2.1.exe` (Windows x64)
