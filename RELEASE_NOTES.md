# Obsidian Client v5.0.14

Aggiornamento mirato ai controlli istantanei di Spotify / media nella Dynamic Island, alla sincronizzazione precisa della timeline e al ripristino completo delle 36 icone badge sulle nametag e nel menu TAB.

## Novita principali
- **Controlli Spotify istantanei (~50ms) e nell'ordine corretto**: riscritto il canale di comunicazione del worker PowerShell/SMTC con `-InputFormat None`, thread `StreamReader` non bloccante (`ObsMediaHost`), comandi sequenziati (`seq:action` / `ackSeq`) e sessione sticky su Spotify (non salta piu ad altri tab del browser quando Spotify e in pausa). Risolto definitivamente il bug per cui il cambio traccia metteva in pausa e il tasto pausa cambiava canzone.
- **Timeline bar sincronizzata al millisecondo**: calcolo reale del progresso usando `Position - StartTime + (UtcNow - LastUpdatedTime)` con ancore live lato Node e Java, aggiornato anche sui seek manuali dentro Spotify.
- **Stop immediato delle barrette musicali in pausa**: quando si mette in pausa, la Dynamic Island chiude istantaneamente il banner `MEDIA`, ferma l'equalizzatore animato e impedisce ai poll in volo di riattivare lo stato `playing`.
- **Ripristinate tutte le 36 icone badge (Fantasma, Corona, Spada, ecc.)**: registrati tutti i 36 PNG da `\uE910` a `\uE933` in `icons.json`, aggiunti i resolver `resolveBadgeGlyph` / `resolveBadgeTexture` e collegati a `EntityRendererMixin`, `NameTagSubmitMixin` e `PlayerTabOverlayMixin` sia sopra la testa dei player che nel menu TAB (Liquid Glass e vanilla).
