## Obsidian Client v4.2.2

### Musica nella Dynamic Island Ripristinata
- **Rilevamento SMTC Windows istantaneo**: risolto il blocco dello script SMTC che impediva al watcher di leggere brano, artista, copertina e stato Play/Pausa da Spotify/Browser/Player Windows. Ora i controlli `|<`, `||` / `>`, `>|` lavorano tramite processi dedicati non bloccanti.

### Dynamic Island Animata stile iPhone (Tasto `I`)
- **Curve OLED 9-Slice reali senza distorsioni**: nuovo bordo OLED nero assoluto con raccordi concavi fissi sulla cornice alta dello schermo, angoli inferiori arrotondati 16x-supersampled e pillole arrotondate fluide.
- **Animazioni Spring complete (Apertura, Chiusura & Micro-interazioni)**:
  - Espansione e **retrazione elastica** back-to-notch alla chiusura (con hand-off continuo della posizione).
  - Comparsa scaglionata di testata musicale, barra tab e contenuti.
  - **Indicatore tab scorrevole** fluido tra `DM & CHAT` e `INVITI & AMICI`, scia luminosa di riproduzione e pulse sulla copertina album, hover luminoso e rimbalzo tattile su tutti i pulsanti e bolle DM arrotondate.

### Incluso dalla v4.2.1
- Richieste amicizia retained + auto-promozione da DM, vault condiviso tra versioni (server, shader, pack, impostazioni), Xaero's Minimap HD di default senza conflitto su `B`.

### Download
`ObsidianClient-Setup-4.2.2.exe` (Windows x64)
