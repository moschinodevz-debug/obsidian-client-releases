# Obsidian Client v5.0.13

Aggiornamento dedicato alla compatibilita universale con i grandi server pubblici multiplayer (CoralMC, PikaNetwork, Jartex, BlocksMC, UniversoCraft, 2b2t, MCC Island e network internazionali).

## Novita principali
- **Fix definitivo `Network Protocol Error` su CoralMC e proxy ViaVersion**: oltre agli elementi dei registry dinamici mancanti, Obsidian ora ripristina automaticamente anche tutti i tag statici (`minecraft:block` tra cui `infiniburn_overworld`, `minecraft:item`, ecc.) e i tag dei registry dinamici (`damage_type`, `enchantment`, `timeline`, `dialog`), preservando eventuali override del server ed evitando qualsiasi errore `Unbound tags` o `Missing tag` in ingresso.
- **Recupero automatico elementi registry malformati**: se un proxy invia un elemento JSON/NBT non compatibile con Minecraft 26.4.1, il client lo recupera in modo trasparente dal pacchetto vanilla locale senza interrompere la connessione.
- **ViaFabricPlus integrato automaticamente (0 impatto FPS)**: installato e gestito automaticamente su tutte le configurazioni (incluso Potato PC e Vulkan) per connettersi senza errori anche a server su versioni precedenti.
- **Auto-negoziazione intelligente del protocollo server**: quando un grande server rifiuta Minecraft 26.4.1 (`outdated_client` / `outdated_server`), Obsidian rileva automaticamente la versione massima compatibile (es. `26.4`, `26.3`, `1.21.11`, `1.21.4`), la salva per quel server e si riconnette da solo dopo 1.5 secondi per evitare blocchi anti-rate-limit.
- **Rilevamento server Solo Premium e protezione lobby AuthMe**: schermata dedicata chiara sui network solo Microsoft (`Hypixel`, `CubeCraft`, `DonutSMP`, `MCC Island`, `Minemen`, `2b2t`) e blocco dell'invio automatico di `/skin set` finche il login in lobby non e completato o il giocatore non si e mosso.
