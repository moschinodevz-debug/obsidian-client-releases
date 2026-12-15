## Obsidian Client v4.1.1

### Obsidian Options in-game
- Nuovo pannello **Obsidian Options**: si apre dal menu iniziale e dal menu di pausa (`Esc`).
- Configura dal vivo ogni mod Obsidian: Dynamic Island, Chat Compatta, Tab List, Armature 3D, piastre scultoree, trim luminescenti, blur, tooltip olografici, sword slash, glint, aure, freelook e smooth zoom.
- Le modifiche vengono scritte subito in `config/obsidian/lunar-client-config.json` e restano salvate anche dopo il riavvio; se cambi le mod dal launcher, il launcher torna ad avere la precedenza.
- Pulsante **HUD Editor** integrato per trascinare i widget.

### Fix
- **BadOptimizations**: il launcher ora genera il file completo con `config_version: 6` e tutte le chiavi richieste; niente più messaggio "Your badoptimizations.txt has errors".
- **Shaders**: il launcher non forza più `enableShaders=false` sui preset FPS — rispetta il toggle di Iris e limita solo la distanza delle ombre.

### Dynamic Island Tab List
- `Tab` espande la Dynamic Island nella lista player completa e la ritrae nel notch al rilascio.
- Righe slim in vetro, teste smussate, ping numerico colorato, badge Obsidian e colonne adattive.

### Armature 3D Epiche — Model Foundry
- Piastre stratificate per Netherite, Diamante, Oro, Ferro, Rame, Chainmail, Cuoio e Turtle.
- Trim e gemme luminescenti con intensità configurabile e toggle per tornare alla vanilla.

### Chat Compatta Minimal
- Trasparente da chiusa, pannello sottile solo mentre scrivi, menzioni con barra viola, orario e copia al click.

### Download
`ObsidianClient-Setup-4.1.1.exe` (Windows x64)
