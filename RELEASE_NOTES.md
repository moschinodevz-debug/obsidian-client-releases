# Obsidian Client v5.0.12

Aggiornamento dedicato alla pulizia visiva in-game, alla nuova Dynamic Island stile Discord/iPhone, alla reattivita di Spotify, al fissaggio dei cosmetici 3D nell'armadietto e alle emote migliorate.

## Novita principali
- **Nametag e TAB puliti**: rimossi il carattere mancante `□`, il box `ZWSP` (`\u200B`) e il badge extra a destra del nome. Ora vicino al nome compare solo l'icona nitida del blocco Obsidian.
- **Indicatore "Mutato" solo sulla Dynamic Island**: rimosso il banner ingombrante `PROSSIMITA • MUTATO` in alto a sinistra; lo stato microfono mutato e mostrato in modo compatto ed elegante esclusivamente sulla Dynamic Island.
- **21 nuove icone SDF anti-aliased**: microfono, cuffie, AEC, PTT, switch microfono, globo, warp, uscita party, play/pausa/prev/next, DM, party, notifiche, chiudi, invia, piu e cerchio ultra-liscio.
- **Dynamic Island espansa (`P`) stile Discord**: animazione elastica piu fluida con ingresso sfalsato delle sezioni, pulsanti circolari a icona con tooltip flottanti al passaggio del mouse e testo nitido a scala nativa `1.0f` senza effetto pixelato.
- **Spotify istantaneo e timeline live**: worker SMTC PowerShell persistente con comandi via `stdin` (nessun ritardo da cold-start), aggiornamento rapido della traccia e barra di avanzamento reale.
- **Armadietto 3D allineato**: corretto l'offset `skin.position.y = 8` di `skinview3d` e agganciati ali/accessori schiena al busto e halo/corna/bandane alla testa con coordinate locali esatte.
- **Emote "Take the L" e "Floss" migliorate**: calci e mano L piu realistici su `Take the L`, loop continuo senza stacchi su `Floss` (anche per i player remoti).
- **Menu TAB espanso verso il basso**: la lista giocatori si apre direttamente dalla Dynamic Island ancorata a `y = 0` con espansione e richiusura continue.
