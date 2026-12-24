package com.obsidian.social.ui;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.auth.ObsidianSpSessionManager;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Sleek Obsidian Liquid Glass screen shown automatically when a server rejects login with
 * "Failed to log in: Invalid session":
 * - Cracked users on hybrid servers (e.g. CoralMC) get a 1-click Mojang-free SP nick picker
 *   (hot-swapped in memory with zero restart and saved per-server).
 * - Microsoft users get a 1-click live OAuth2 token refresh button.
 */
public class ObsidianSpSessionScreen extends Screen {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .build();

    private final Screen parent;
    private final boolean crackedMode;
    private final String hostLabel;
    private final String originalName;

    private EditBox nickBox;
    private Button joinBtn;
    private volatile String statusText = "Verifica disponibilita su Mojang...";
    private volatile int statusColor = 0xFFFACC15;
    private volatile long lastEditCheckToken = 0L;
    private volatile boolean refreshingMs = false;

    public ObsidianSpSessionScreen(Screen parent) {
        super(Component.literal("Accesso Server SP / Sessione"));
        this.parent = parent;
        Minecraft mc = Minecraft.getInstance();
        this.crackedMode = ObsidianSpSessionManager.isCrackedOriginal(mc);
        String hk = ObsidianSpSessionManager.getLastHostKey();
        this.hostLabel = (hk != null && !hk.isBlank()) ? hk : "server";
        this.originalName = ObsidianSpSessionManager.getOriginalUsername(mc);
    }

    @Override
    protected void init() {
        super.init();
        int panelW = Math.min(430, this.width - 36);
        int px = (this.width - panelW) / 2;
        int py = Math.max(24, (this.height - 210) / 2);

        if (this.crackedMode) {
            String initialNick = ObsidianSpSessionManager.getSavedAlias(ObsidianSpSessionManager.getLastHostKey());
            if (!ObsidianSpSessionManager.isValidMcUsername(initialNick)) {
                String base = this.originalName.length() >= 16 ? this.originalName.substring(0, 15) : this.originalName;
                initialNick = base + "_";
            }

            this.nickBox = new EditBox(this.font, px + 24, py + 94, panelW - 48, 22, Component.literal("Nick SP"));
            this.nickBox.setMaxLength(16);
            this.nickBox.setValue(initialNick);
            this.nickBox.setResponder(this::onNickChanged);
            this.addRenderableWidget(this.nickBox);

            this.joinBtn = this.addRenderableWidget(Button.builder(
                    buildJoinLabel(initialNick),
                    b -> {
                        String chosen = this.nickBox != null ? this.nickBox.getValue().trim() : "";
                        if (!ObsidianSpSessionManager.isValidMcUsername(chosen)) {
                            this.statusText = "Usa 3-16 caratteri (lettere, numeri o _)";
                            this.statusColor = 0xFFF43F5E;
                            return;
                        }
                        ObsidianSpSessionManager.reconnectWithAlias(Minecraft.getInstance(), chosen);
                    }
            ).bounds(px + 24, py + 140, panelW - 48, 22).build());

            this.addRenderableWidget(Button.builder(
                    Component.literal("Torna alla Lista Server"),
                    b -> onBack()
            ).bounds(px + (panelW - 180) / 2, py + 174, 180, 20).build());

            // Auto-probe Mojang to suggest a guaranteed free SP nick immediately
            if (ObsidianSpSessionManager.getSavedAlias(ObsidianSpSessionManager.getLastHostKey()) == null) {
                ObsidianSpSessionManager.suggestFreeSpNickAsync(this.originalName, suggested -> {
                    if (this.nickBox != null && suggested != null && !suggested.isBlank()) {
                        this.nickBox.setValue(suggested);
                        verifyNick(suggested);
                    }
                });
            } else {
                verifyNick(initialNick);
            }
        } else {
            this.statusText = "Premi il pulsante per rinnovare automaticamente la sessione Microsoft.";
            this.statusColor = 0xFFCBD5E1;

            this.joinBtn = this.addRenderableWidget(Button.builder(
                    Component.literal("RINNOVA SESSIONE MICROSOFT E RICONNETTI").withColor(0x6EE7B7),
                    b -> refreshMsSessionAsync()
            ).bounds(px + 24, py + 114, panelW - 48, 24).build());

            this.addRenderableWidget(Button.builder(
                    Component.literal("Torna alla Lista Server"),
                    b -> onBack()
            ).bounds(px + (panelW - 180) / 2, py + 154, 180, 20).build());
        }
    }

    private Component buildJoinLabel(String nick) {
        String shown = (nick != null && !nick.isBlank()) ? nick : "...";
        return Component.literal("ENTRA SUBITO COME " + shown + " (SENZA RIAVVIARE)").withColor(0xE9D5FF);
    }

    private void onNickChanged(String val) {
        String clean = val != null ? val.trim() : "";
        if (this.joinBtn != null) {
            this.joinBtn.setMessage(buildJoinLabel(clean));
        }
        verifyNick(clean);
    }

    private void verifyNick(String clean) {
        final long token = ++this.lastEditCheckToken;
        if (!ObsidianSpSessionManager.isValidMcUsername(clean)) {
            this.statusText = "Usa 3-16 caratteri (lettere, numeri o _)";
            this.statusColor = 0xFFF43F5E;
            return;
        }
        this.statusText = "Verifica disponibilita su Mojang...";
        this.statusColor = 0xFFFACC15;
        ObsidianSpSessionManager.checkMojangFreeAsync(clean, free -> {
            if (token != this.lastEditCheckToken) return;
            if (free) {
                this.statusText = "NICK LIBERO SU MOJANG - COMPATIBILE CON CORALMC E SERVER SP";
                this.statusColor = 0xFF34D399;
            } else {
                this.statusText = "ANCHE QUESTO NICK E REGISTRATO PREMIUM - AGGIUNGI _ O CAMBIALO";
                this.statusColor = 0xFFF43F5E;
            }
        });
    }

    private void refreshMsSessionAsync() {
        if (this.refreshingMs) return;
        this.refreshingMs = true;
        this.statusText = "Rinnovo token Microsoft in corso...";
        this.statusColor = 0xFFFACC15;
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/refresh-ms-session"))
                        .timeout(Duration.ofSeconds(15))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("ok") && obj.get("ok").getAsBoolean()) {
                        String u = str(obj, "username");
                        String id = str(obj, "uuid");
                        String tok = str(obj, "accessToken");
                        String xuid = str(obj, "xuid");
                        Minecraft.getInstance().execute(() -> {
                            this.refreshingMs = false;
                            ObsidianSpSessionManager.applyRefreshedMicrosoftUser(Minecraft.getInstance(), u, id, tok, xuid);
                            ObsidianSpSessionManager.reconnectWithCurrentUser(Minecraft.getInstance());
                        });
                        return;
                    }
                    String err = obj != null ? str(obj, "error") : "";
                    Minecraft.getInstance().execute(() -> {
                        this.refreshingMs = false;
                        this.statusText = !err.isBlank() ? err : "Sessione scaduta: accedi di nuovo nel Launcher.";
                        this.statusColor = 0xFFF43F5E;
                    });
                    return;
                }
            } catch (Throwable ignored) {}
            Minecraft.getInstance().execute(() -> {
                this.refreshingMs = false;
                this.statusText = "Impossibile rinnovare ora: accedi di nuovo dal Launcher.";
                this.statusColor = 0xFFF43F5E;
            });
        });
    }

    private void onBack() {
        ObsidianSpSessionManager.restoreOriginalUser(Minecraft.getInstance());
        if (this.parent != null && this.minecraft != null) {
            this.minecraft.gui.setScreen(this.parent);
        } else {
            super.onClose();
        }
    }

    @Override
    public void onClose() {
        onBack();
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        ObsidianBlurController.requestFullScreenMenuBlur(g);
        ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);

        int panelW = Math.min(430, this.width - 36);
        int panelH = this.crackedMode ? 210 : 188;
        int px = (this.width - panelW) / 2;
        int py = Math.max(24, (this.height - panelH) / 2);

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, panelW, panelH, 0xEC0D081D);
        g.fill(px + 10, py, px + panelW - 10, py + 2, 0xCCA855F7);
        ObsidianThemeRenderer.renderLogoIcon(g, px + 14, py + 12, 14);

        if (this.crackedMode) {
            if (ObsidianSpSessionManager.isPremiumOnlyHost(this.hostLabel)) {
                g.text(this.font, "SERVER SOLO PREMIUM (" + this.hostLabel + ")", px + 34, py + 15, 0xFFFDE047, true);
                g.fill(px + 14, py + 32, px + panelW - 14, py + 33, 0x44A855F7);

                g.text(this.font,
                        "Questo network e SOLO PREMIUM e richiede un account Microsoft ufficiale",
                        px + 24, py + 42, 0xFFF8FAFC, false);
                g.text(this.font,
                        "collegato da Obsidian Launcher. Puoi giocare gratis in SP su:",
                        px + 24, py + 55, 0xFFCBD5E1, false);
                g.text(this.font,
                        "CoralMC, PikaNetwork, Jartex, BlocksMC, UniversoCraft.",
                        px + 24, py + 66, 0xFFC084FC, true);

                g.text(this.font, "Oppure prova un nickname SP per " + this.hostLabel + ":", px + 24, py + 82, 0xFF94A3B8, false);
                g.text(this.font, this.statusText, px + 24, py + 122, this.statusColor, true);

                g.text(this.font,
                        "Per entrare su " + this.hostLabel + " aggiungi il tuo account Microsoft nel Launcher.",
                        px + 18, py + 198, 0xFF94A3B8, false);
            } else {
                g.text(this.font, "ACCESSO SERVER SP / IBRIDO (" + this.hostLabel + ")", px + 34, py + 15, 0xFFF3E8FF, true);
                g.fill(px + 14, py + 32, px + panelW - 14, py + 33, 0x44A855F7);

                g.text(this.font,
                        "Il nickname \"" + this.originalName + "\" appartiene a un account Premium ufficiale.",
                        px + 24, py + 42, 0xFFE2E8F0, false);
                g.text(this.font,
                        "I server come CoralMC chiedono Microsoft sui nomi Premium, ma fanno",
                        px + 24, py + 55, 0xFFCBD5E1, false);
                g.text(this.font,
                        "entrare subito con un nickname SP libero (salvato solo per questo server):",
                        px + 24, py + 66, 0xFFCBD5E1, false);

                g.text(this.font, "Nickname SP per " + this.hostLabel + ":", px + 24, py + 82, 0xFFC084FC, true);
                g.text(this.font, this.statusText, px + 24, py + 122, this.statusColor, true);

                // Bottom reassuring note
                g.text(this.font,
                        "Skin Obsidian e cosmetici 3D restano attivi. Su Aternos e Host World resti \"" + this.originalName + "\".",
                        px + 18, py + 198, 0xFF94A3B8, false);
            }
        } else {
            g.text(this.font, "SESSIONE MICROSOFT SCADUTA", px + 34, py + 15, 0xFFF3E8FF, true);
            g.fill(px + 14, py + 32, px + panelW - 14, py + 33, 0x44A855F7);

            g.text(this.font,
                    "Il token di accesso per \"" + this.originalName + "\" deve essere rinnovato.",
                    px + 24, py + 50, 0xFFE2E8F0, false);
            g.text(this.font, this.statusText, px + 24, py + 78, this.statusColor, true);
        }

        super.extractRenderState(g);
    }

    private static String str(JsonObject o, String key) {
        return (o != null && o.has(key) && !o.get(key).isJsonNull()) ? o.get(key).getAsString() : "";
    }
}
