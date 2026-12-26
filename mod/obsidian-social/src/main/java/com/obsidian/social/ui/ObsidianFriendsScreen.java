package com.obsidian.social.ui;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.voice.ObsidianPartyManager;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.SharedConstants;
import net.minecraft.server.MinecraftServer;
import net.minecraft.util.HttpUtil;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * In-game Liquid Glass Friends & Self-Host World Hub (hotkey O, Title Screen Social icon, Pause Menu).
 */
public class ObsidianFriendsScreen extends Screen {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    private static volatile String activeRoomCode = null;
    private static volatile String activeWorldLabel = null;
    private static volatile String lastChatAnnouncedCode = null;
    private static volatile boolean autoHostInFlight = false;

    private final Screen parent;
    private volatile String statusBanner = "Caricamento amici e mondi Obsidian...";
    private volatile boolean loading = true;
    private volatile String activeHostCode = null;
    private volatile String activeHostName = null;
    private volatile int onlineTotal = 0;

    private final List<FriendRow> friends = new ArrayList<>();
    private final List<String> incomingRequests = new ArrayList<>();
    private final List<HostedRow> hostedWorlds = new ArrayList<>();

    private record FriendRow(String username, boolean online, String activity, String hostRoom, String hostDirect, String hostWorld) {}
    private record HostedRow(String hostUsername, String worldName, String roomCode, String directAddress, String mcVersion) {}

    public ObsidianFriendsScreen(Screen parent) {
        super(Component.literal("Obsidian Amici & Host World"));
        this.parent = parent;
    }

    public static String getActiveRoomCode() {
        return activeRoomCode;
    }

    /**
     * Writes the active Obsidian Host World Room Code directly into Minecraft's in-game chat
     * with 1-click CopyToClipboard and hover tooltip (deduplicated per active session).
     */
    public static void announceHostRoomCodeInChat(Minecraft mc, String roomCode, String worldName) {
        if (mc == null || roomCode == null || roomCode.isBlank()) return;
        final String cleanCode = roomCode.trim().toUpperCase();
        if (cleanCode.equals(lastChatAnnouncedCode)) return;
        lastChatAnnouncedCode = cleanCode;
        activeRoomCode = cleanCode;
        if (worldName != null && !worldName.isBlank()) {
            activeWorldLabel = worldName;
        }
        final String label = (worldName != null && !worldName.isBlank()) ? worldName : "Mondo Singleplayer";
        mc.execute(() -> {
            try {
                if (mc.gui == null || mc.gui.hud == null || mc.gui.hud.getChat() == null) return;
                Component copyClick = Component.literal(cleanCode)
                        .withStyle(s -> s
                                .withColor(0xE879F9)
                                .withBold(true)
                                .withClickEvent(new ClickEvent.CopyToClipboard(cleanCode))
                                .withHoverEvent(new HoverEvent.ShowText(
                                        Component.literal("Clicca per copiare il Codice Stanza: " + cleanCode).withColor(0xE9D5FF)
                                )));
                Component copyBadge = Component.literal(" [COPIA]")
                        .withStyle(s -> s
                                .withColor(0x34D399)
                                .withBold(true)
                                .withClickEvent(new ClickEvent.CopyToClipboard(cleanCode))
                                .withHoverEvent(new HoverEvent.ShowText(
                                        Component.literal("Copia " + cleanCode + " negli appunti").withColor(0x6EE7B7)
                                )));
                Component line = Component.empty()
                        .append(Component.literal("[Obsidian Host] ").withStyle(s -> s.withColor(0xA855F7).withBold(true)))
                        .append(Component.literal("Mondo \"" + label + "\" condiviso! Codice Stanza: ").withColor(0xF1F5F9))
                        .append(copyClick)
                        .append(copyBadge);
                mc.gui.hud.getChat().addClientSystemMessage(line);
            } catch (Throwable ignored) {}
        });
    }

    public static void clearChatAnnouncedCode() {
        lastChatAnnouncedCode = null;
    }

    /**
     * Automatically provisions an Obsidian Room Code and announces it in chat when the user
     * publishes a Singleplayer world via vanilla "Apri alla LAN" without opening Obsidian Friends first.
     */
    public static void ensureAutoHostForPublishedLan(Minecraft mc, IntegratedServer srv) {
        if (mc == null || srv == null || !srv.isPublished() || srv.getPort() <= 0) return;
        if (activeRoomCode != null || autoHostInFlight) return;
        autoHostInFlight = true;
        try { srv.setUsesAuthentication(false); } catch (Throwable ignored) {}
        final int port = srv.getPort();
        String wName = "Mondo Singleplayer";
        try {
            if (srv.getWorldData() != null && srv.getWorldData().getLevelName() != null) {
                wName = srv.getWorldData().getLevelName();
            }
        } catch (Throwable ignored) {}
        final String finalWorld = wName;
        String mcVer = "26.4";
        try {
            if (SharedConstants.getCurrentVersion() != null && SharedConstants.getCurrentVersion().name() != null) {
                mcVer = SharedConstants.getCurrentVersion().name();
            }
        } catch (Throwable ignored) {}
        final String finalMcVer = mcVer;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "port=" + port
                        + "&world=" + URLEncoder.encode(finalWorld, StandardCharsets.UTF_8)
                        + "&visibility=friends&version=" + URLEncoder.encode(finalMcVer, StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/host/start?" + q))
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("ok") && obj.get("ok").getAsBoolean() && obj.has("host")) {
                        JsonObject h = obj.getAsJsonObject("host");
                        String code = h.has("roomCode") ? h.get("roomCode").getAsString() : "";
                        if (!code.isBlank()) {
                            activeRoomCode = code;
                            activeWorldLabel = finalWorld;
                            announceHostRoomCodeInChat(mc, code, finalWorld);
                            mc.execute(() -> {
                                try {
                                    mc.keyboardHandler.setClipboard(code);
                                } catch (Throwable ignored) {}
                                ObsidianDynamicIsland.pushQuickNotice(
                                        "Host Attivo • " + code,
                                        "Codice stanza copiato • Salvataggio auto attivo",
                                        0x30D158,
                                        5200L
                                );
                            });
                        }
                    }
                }
            } catch (Throwable ignored) {
            } finally {
                autoHostInFlight = false;
            }
        });
    }

    /**
     * 1-click Singleplayer World Host: opens MC LAN port + launches Obsidian World Host tunnel + notifies friends.
     */
    public static void startOrStopWorldHost(Minecraft mc, Runnable onDone) {
        if (mc == null) return;
        IntegratedServer srv = mc.getSingleplayerServer();
        if (srv == null) {
            ObsidianDynamicIsland.pushQuickNotice("OBSIDIAN HOST", "Entra in un mondo Singleplayer per fare Host", 0xF59E0B, 3800L);
            if (onDone != null) onDone.run();
            return;
        }

        if (activeRoomCode != null) {
            activeRoomCode = null;
            activeWorldLabel = null;
            clearChatAnnouncedCode();
            ObsidianHostWorldSaver.flushAsync(srv, true);
            try {
                srv.unpublishServer();
            } catch (Throwable ignored) {}
            ObsidianSocialClient.IO_POOL.execute(() -> {
                try {
                    HttpRequest req = HttpRequest.newBuilder()
                            .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/host/stop"))
                            .timeout(Duration.ofSeconds(3))
                            .GET()
                            .build();
                    HTTP.send(req, HttpResponse.BodyHandlers.discarding());
                } catch (Throwable ignored) {}
                mc.execute(() -> {
                    ObsidianDynamicIsland.pushQuickNotice("HOST WORLD FERMATO", "Mondo e progressi salvati correttamente", 0xF43F5E, 3500L);
                    if (onDone != null) onDone.run();
                });
            });
            return;
        }

        int port;
        if (srv.isPublished() && srv.getPort() > 0) {
            try { srv.setUsesAuthentication(false); } catch (Throwable ignored) {}
            port = srv.getPort();
        } else {
            try { srv.setUsesAuthentication(false); } catch (Throwable ignored) {}
            port = HttpUtil.getAvailablePort();
            boolean ok = srv.publishServer(MinecraftServer.MultiplayerScope.LAN, false, port);
            if (!ok) {
                ObsidianDynamicIsland.pushQuickNotice("HOST WORLD", "Impossibile aprire la porta LAN locale", 0xF43F5E, 4000L);
                if (onDone != null) onDone.run();
                return;
            }
        }

        String worldName = "Mondo Singleplayer";
        try {
            if (srv.getWorldData() != null && srv.getWorldData().getLevelName() != null) {
                worldName = srv.getWorldData().getLevelName();
            }
        } catch (Throwable ignored) {}

        final String finalWorld = worldName;
        final int finalPort = port;
        ObsidianDynamicIsland.pushQuickNotice("AVVIO HOST WORLD", "Creazione tunnel Obsidian per " + finalWorld + "...", 0xA855F7, 3500L);

        String mcVer = "26.4";
        try {
            if (SharedConstants.getCurrentVersion() != null && SharedConstants.getCurrentVersion().name() != null) {
                mcVer = SharedConstants.getCurrentVersion().name();
            }
        } catch (Throwable ignored) {}
        final String finalMcVer = mcVer;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "port=" + finalPort
                        + "&world=" + URLEncoder.encode(finalWorld, StandardCharsets.UTF_8)
                        + "&visibility=friends&version=" + URLEncoder.encode(finalMcVer, StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/host/start?" + q))
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("ok") && obj.get("ok").getAsBoolean() && obj.has("host")) {
                        JsonObject h = obj.getAsJsonObject("host");
                        String code = h.has("roomCode") ? h.get("roomCode").getAsString() : "";
                        activeRoomCode = code;
                        activeWorldLabel = finalWorld;
                        ObsidianHostWorldSaver.flushAsync(srv, false);
                        announceHostRoomCodeInChat(mc, code, finalWorld);
                        mc.execute(() -> {
                            try {
                                mc.keyboardHandler.setClipboard(code);
                            } catch (Throwable ignored) {}
                            ObsidianDynamicIsland.pushQuickNotice(
                                    "Host Attivo • " + code,
                                    "Codice copiato • Salvataggio auto attivo",
                                    0x30D158,
                                    5500L
                            );
                            if (onDone != null) onDone.run();
                        });
                        return;
                    }
                }
            } catch (Throwable ignored) {}
            mc.execute(() -> {
                ObsidianDynamicIsland.pushQuickNotice("ERRORE HOST WORLD", "Impossibile creare il tunnel", 0xF43F5E, 4000L);
                if (onDone != null) onDone.run();
            });
        });
    }

    /**
     * Resolves a friend's Obsidian Room Code into a local relay or direct address and connects immediately.
     */
    public static void joinHostedWorldAsync(Minecraft mc, String roomCode, String directAddr, String worldLabel) {
        if (mc == null || roomCode == null || roomCode.isBlank()) return;
        ObsidianDynamicIsland.pushQuickNotice("CONNESSIONE MONDO", "Preparazione tunnel per " + roomCode + "...", 0x22D3EE, 4000L);
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "room=" + URLEncoder.encode(roomCode.trim(), StandardCharsets.UTF_8);
                if (directAddr != null && !directAddr.isBlank()) {
                    q += "&direct=" + URLEncoder.encode(directAddr.trim(), StandardCharsets.UTF_8);
                }
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/host/join?" + q))
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("ok") && obj.get("ok").getAsBoolean() && obj.has("connectAddress")) {
                        String addr = obj.get("connectAddress").getAsString();
                        String label = (worldLabel != null && !worldLabel.isBlank()) ? worldLabel : ("Mondo " + roomCode);
                        mc.execute(() -> {
                            try {
                                if (mc.level != null) {
                                    mc.disconnectWithProgressScreen();
                                }
                                ServerAddress parsed = ServerAddress.parseString(addr);
                                ServerData data = new ServerData(label, addr, ServerData.Type.OTHER);
                                ConnectScreen.startConnecting(new ObsidianTitleScreen(), mc, parsed, data, false, null);
                            } catch (Throwable ignored) {}
                        });
                        return;
                    }
                }
            } catch (Throwable ignored) {}
            mc.execute(() -> ObsidianDynamicIsland.pushQuickNotice(
                    "CONNESSIONE FALLITA",
                    "Impossibile raggiungere " + roomCode,
                    0xF43F5E,
                    4000L
            ));
        });
    }

    @Override
    protected void init() {
        super.init();
        refreshButtons();
        fetchSnapshotAsync();
    }

    private void fetchSnapshotAsync() {
        loading = true;
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/social/state"))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200 || resp.body() == null) return;
                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) return;

                List<FriendRow> nextFriends = new ArrayList<>();
                if (root.has("friends") && root.get("friends").isJsonArray()) {
                    for (JsonElement el : root.getAsJsonArray("friends")) {
                        if (!el.isJsonObject()) continue;
                        JsonObject f = el.getAsJsonObject();
                        String u = str(f, "username");
                        boolean on = f.has("online") && f.get("online").getAsBoolean();
                        String act = str(f, "activity");
                        String hRoom = null, hDirect = null, hWorld = null;
                        if (f.has("hostingWorld") && f.get("hostingWorld").isJsonObject()) {
                            JsonObject hw = f.getAsJsonObject("hostingWorld");
                            hRoom = str(hw, "roomCode");
                            hDirect = str(hw, "directAddress");
                            hWorld = str(hw, "worldName");
                        }
                        if (!u.isBlank()) nextFriends.add(new FriendRow(u, on, act, hRoom, hDirect, hWorld));
                    }
                }

                List<String> nextReqs = new ArrayList<>();
                if (root.has("incomingRequests") && root.get("incomingRequests").isJsonArray()) {
                    for (JsonElement el : root.getAsJsonArray("incomingRequests")) {
                        if (!el.isJsonObject()) continue;
                        String u = str(el.getAsJsonObject(), "username");
                        if (!u.isBlank()) nextReqs.add(u);
                    }
                }

                List<HostedRow> nextWorlds = new ArrayList<>();
                if (root.has("hostedWorlds") && root.get("hostedWorlds").isJsonArray()) {
                    for (JsonElement el : root.getAsJsonArray("hostedWorlds")) {
                        if (!el.isJsonObject()) continue;
                        JsonObject hw = el.getAsJsonObject();
                        String code = str(hw, "roomCode");
                        if (!code.isBlank()) {
                            nextWorlds.add(new HostedRow(
                                    str(hw, "hostUsername"),
                                    str(hw, "worldName"),
                                    code,
                                    str(hw, "directAddress"),
                                    str(hw, "mcVersion")
                            ));
                        }
                    }
                }

                String hCode = null, hName = null;
                if (root.has("activeHost") && root.get("activeHost").isJsonObject()) {
                    JsonObject ah = root.getAsJsonObject("activeHost");
                    hCode = str(ah, "roomCode");
                    hName = str(ah, "worldName");
                    if (!hCode.isBlank()) activeRoomCode = hCode;
                }
                int total = root.has("onlineTotal") ? root.get("onlineTotal").getAsInt() : 0;

                Minecraft mc = Minecraft.getInstance();
                final String finalCode = hCode;
                final String finalName = hName;
                mc.execute(() -> {
                    friends.clear();
                    friends.addAll(nextFriends);
                    incomingRequests.clear();
                    incomingRequests.addAll(nextReqs);
                    hostedWorlds.clear();
                    hostedWorlds.addAll(nextWorlds);
                    activeHostCode = finalCode;
                    activeHostName = finalName;
                    onlineTotal = total;
                    loading = false;
                    statusBanner = "Rete Obsidian attiva (" + total + " online) • Aggiungi amici dal Launcher";
                    refreshButtons();
                });
            } catch (Throwable ignored) {
                Minecraft.getInstance().execute(() -> {
                    loading = false;
                    statusBanner = "Apri il Launcher Obsidian per gestire la lista amici";
                });
            }
        });
    }

    private void refreshButtons() {
        this.clearWidgets();
        Minecraft mc = Minecraft.getInstance();
        int panelW = Math.min(440, this.width - 36);
        int px = (this.width - panelW) / 2;
        int topY = 48;

        // Top action row: Host World / Stop Host, Invite All, Refresh, Close
        boolean inSp = mc.getSingleplayerServer() != null;
        boolean hosting = activeHostCode != null && !activeHostCode.isBlank();

        if (inSp || hosting) {
            this.addRenderableWidget(Button.builder(
                    Component.literal(hosting ? "FERMA HOST (" + activeHostCode + ")" : "HOST MONDO GRATIS")
                            .withColor(hosting ? 0xFDA4AF : 0x6EE7B7),
                    b -> startOrStopWorldHost(mc, this::fetchSnapshotAsync)
            ).bounds(px + 12, topY, 178, 20).build());

            if (hosting) {
                this.addRenderableWidget(Button.builder(
                        Component.literal("COPIA CODICE").withColor(0xE9D5FF),
                        b -> {
                            mc.keyboardHandler.setClipboard(activeHostCode);
                            ObsidianDynamicIsland.pushQuickNotice("CODICE COPIATO", activeHostCode, 0xA855F7, 3000L);
                        }
                ).bounds(px + 196, topY, 94, 20).build());

                this.addRenderableWidget(Button.builder(
                        Component.literal("INVITA AMICI").withColor(0xC084FC),
                        b -> sendActionAsync("invite", "")
                ).bounds(px + 296, topY, 84, 20).build());
            }
        }

        this.addRenderableWidget(Button.builder(
                Component.literal("AGGIORNA"),
                b -> fetchSnapshotAsync()
        ).bounds(px + panelW - 72, topY, 60, 20).build());

        // Interactive action buttons for incoming requests & hosted worlds
        int y = topY + 34;
        int maxReqs = Math.min(2, incomingRequests.size());
        for (int i = 0; i < maxReqs; i++) {
            final String reqUser = incomingRequests.get(i);
            this.addRenderableWidget(Button.builder(
                    Component.literal("ACCETTA").withColor(0x6EE7B7),
                    b -> sendActionAsync("accept", reqUser)
            ).bounds(px + panelW - 122, y + 14 + i * 24, 58, 18).build());
            this.addRenderableWidget(Button.builder(
                    Component.literal("NO").withColor(0xFDA4AF),
                    b -> sendActionAsync("decline", reqUser)
            ).bounds(px + panelW - 60, y + 14 + i * 24, 46, 18).build());
        }
        if (maxReqs > 0) y += 22 + maxReqs * 24;

        int maxWorlds = Math.min(3, hostedWorlds.size());
        for (int i = 0; i < maxWorlds; i++) {
            final HostedRow hw = hostedWorlds.get(i);
            this.addRenderableWidget(Button.builder(
                    Component.literal("ENTRA").withColor(0x6EE7B7),
                    b -> joinHostedWorldAsync(mc, hw.roomCode, hw.directAddress, hw.worldName)
            ).bounds(px + panelW - 72, y + 14 + i * 24, 58, 18).build());
        }
        if (maxWorlds > 0) y += 22 + maxWorlds * 24;

        int maxFriends = Math.min(6, friends.size());
        for (int i = 0; i < maxFriends; i++) {
            final FriendRow f = friends.get(i);
            int rowBtnY = y + 14 + i * 24;
            if (f.hostRoom != null && !f.hostRoom.isBlank()) {
                this.addRenderableWidget(Button.builder(
                        Component.literal("ENTRA").withColor(0x6EE7B7),
                        b -> joinHostedWorldAsync(mc, f.hostRoom, f.hostDirect, f.hostWorld)
                ).bounds(px + panelW - 72, rowBtnY, 58, 18).build());
                this.addRenderableWidget(Button.builder(
                        Component.literal("PARTY").withColor(0xC084FC),
                        b -> {
                            ObsidianPartyManager.invitePlayerAsync(f.username);
                            ObsidianDynamicIsland.pushQuickNotice("INVITO PARTY", "Invito inviato a " + f.username, 0xA855F7, 3000L);
                        }
                ).bounds(px + panelW - 122, rowBtnY, 46, 18).build());
            } else if (hosting && f.online) {
                this.addRenderableWidget(Button.builder(
                        Component.literal("INVITA").withColor(0xE9D5FF),
                        b -> sendActionAsync("invite", f.username)
                ).bounds(px + panelW - 72, rowBtnY, 58, 18).build());
                this.addRenderableWidget(Button.builder(
                        Component.literal("PARTY").withColor(0xC084FC),
                        b -> {
                            ObsidianPartyManager.invitePlayerAsync(f.username);
                            ObsidianDynamicIsland.pushQuickNotice("INVITO PARTY", "Invito inviato a " + f.username, 0xA855F7, 3000L);
                        }
                ).bounds(px + panelW - 122, rowBtnY, 46, 18).build());
            } else {
                this.addRenderableWidget(Button.builder(
                        Component.literal("PARTY").withColor(0xC084FC),
                        b -> {
                            ObsidianPartyManager.invitePlayerAsync(f.username);
                            ObsidianDynamicIsland.pushQuickNotice("INVITO PARTY", "Invito inviato a " + f.username, 0xA855F7, 3000L);
                        }
                ).bounds(px + panelW - 60, rowBtnY, 46, 18).build());
            }
        }

        // Bottom Close button
        this.addRenderableWidget(Button.builder(
                Component.literal("Chiudi"),
                b -> this.onClose()
        ).bounds((this.width - 120) / 2, this.height - 32, 120, 20).build());
    }

    private void sendActionAsync(String op, String user) {
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "op=" + URLEncoder.encode(op, StandardCharsets.UTF_8)
                        + "&user=" + URLEncoder.encode(user, StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/friends/action?" + q))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
            Minecraft.getInstance().execute(() -> {
                if ("invite".equals(op)) {
                    ObsidianDynamicIsland.pushQuickNotice("INVITO INVIATO", user.isBlank() ? "Inviato a tutti gli amici online" : "Inviato a " + user, 0xA855F7, 3200L);
                }
                fetchSnapshotAsync();
            });
        });
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        ObsidianBlurController.requestFullScreenMenuBlur(g);
        ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);

        int panelW = Math.min(440, this.width - 36);
        int panelH = Math.max(220, this.height - 62);
        int px = (this.width - panelW) / 2;
        int py = 18;

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, panelW, panelH, 0xEC101218);
        g.fill(px + 10, py, px + panelW - 10, py + 1, 0xAA8B5CF6);
        ObsidianThemeRenderer.renderLogoIcon(g, px + 12, py + 9, 14);
        g.text(this.font, "OBSIDIAN AMICI & HOST WORLD", px + 32, py + 12, 0xFFF3F4F6, true);
        g.text(this.font, statusBanner, px + 12, py + panelH - 16, 0xFF9CA3AF, false);

        int y = 48 + 34;

        // Incoming requests section
        int maxReqs = Math.min(2, incomingRequests.size());
        if (maxReqs > 0) {
            g.text(this.font, "RICHIESTE AMICIZIA (" + incomingRequests.size() + ")", px + 14, y, 0xFFE879F9, true);
            for (int i = 0; i < maxReqs; i++) {
                int ry = y + 14 + i * 24;
                g.fill(px + 12, ry, px + panelW - 12, ry + 20, 0x33A855F7);
                g.text(this.font, incomingRequests.get(i) + " vuole aggiungerti", px + 18, ry + 6, 0xFFFFFFFF, false);
            }
            y += 22 + maxReqs * 24;
        }

        // Hosted worlds section
        int maxWorlds = Math.min(3, hostedWorlds.size());
        if (maxWorlds > 0) {
            g.text(this.font, "MONDI HOSTATI ORA (" + hostedWorlds.size() + ")", px + 14, y, 0xFF34D399, true);
            for (int i = 0; i < maxWorlds; i++) {
                HostedRow hw = hostedWorlds.get(i);
                int ry = y + 14 + i * 24;
                g.fill(px + 12, ry, px + panelW - 12, ry + 20, 0x2A10B981);
                g.text(this.font, hw.worldName + " (" + hw.hostUsername + ") • " + hw.roomCode, px + 18, ry + 6, 0xFFECFDF5, false);
            }
            y += 22 + maxWorlds * 24;
        }

        // Friends list
        g.text(this.font, "AMICI OBSIDIAN (" + friends.size() + ")", px + 14, y, 0xFFC084FC, true);
        if (loading) {
            g.text(this.font, "Caricamento lista amici...", px + 18, y + 18, 0xFF94A3B8, false);
        } else if (friends.isEmpty()) {
            g.text(this.font, "Nessun amico ancora — aggiungili dalla tab Amici nel Launcher!", px + 18, y + 18, 0xFF94A3B8, false);
        } else {
            int maxFriends = Math.min(6, friends.size());
            for (int i = 0; i < maxFriends; i++) {
                FriendRow f = friends.get(i);
                int ry = y + 14 + i * 24;
                g.fill(px + 12, ry, px + panelW - 12, ry + 20, 0x22FFFFFF);
                int dotColor = f.online ? 0xFF10B981 : 0xFF64748B;
                g.fill(px + 18, ry + 7, px + 24, ry + 13, dotColor);
                g.text(this.font, f.username, px + 30, ry + 6, 0xFFFFFFFF, true);
                int nameW = this.font.width(f.username);
                String act = (f.activity != null && !f.activity.isBlank()) ? f.activity : (f.online ? "Online" : "Offline");
                g.text(this.font, " • " + act, px + 30 + nameW, ry + 6, f.online ? 0xFFC4B5FD : 0xFF64748B, false);
            }
        }

        super.extractRenderState(g);
    }

    @Override
    public void onClose() {
        Minecraft.getInstance().gui.setScreen(this.parent);
    }

    private static String str(JsonObject o, String key) {
        return (o != null && o.has(key) && !o.get(key).isJsonNull()) ? o.get(key).getAsString() : "";
    }
}
