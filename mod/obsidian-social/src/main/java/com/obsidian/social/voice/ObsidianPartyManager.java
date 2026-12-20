package com.obsidian.social.voice;

import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ServerData;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Syncs live Party Mode state (leader, members, HP, server, invites & warps)
 * between the Minecraft client and the Electron PartyVoiceService.
 */
public final class ObsidianPartyManager {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    public record PartyMemberState(String username, String role, int hp, int maxHp, String server, boolean speaking, boolean muted) {}
    public record PartyInviteState(String id, String partyId, String from, long timestamp) {}

    private static volatile boolean inParty = false;
    private static volatile String partyLeader = "";
    private static volatile int maxSize = 4;
    private static volatile List<PartyMemberState> members = Collections.emptyList();
    private static volatile List<PartyInviteState> pendingInvites = Collections.emptyList();

    private static volatile long lastSyncMs = 0L;
    private static volatile boolean syncInFlight = false;
    private static final Set<String> SEEN_PARTY_INVITES = new HashSet<>();

    private ObsidianPartyManager() {}

    public static boolean isInParty() {
        return inParty;
    }

    public static String getPartyLeader() {
        return partyLeader;
    }

    public static int getMaxMembers() {
        return maxSize;
    }

    public static List<PartyMemberState> getPartyMembers() {
        return members;
    }

    public static List<PartyInviteState> getPendingInvites() {
        return pendingInvites;
    }

    public static boolean isMember(String username) {
        if (!inParty || username == null || username.isBlank()) return false;
        for (PartyMemberState m : members) {
            if (m.username() != null && m.username().equalsIgnoreCase(username)) {
                return true;
            }
        }
        return false;
    }

    public static boolean tryAcceptLatestPartyInvite() {
        List<PartyInviteState> list = pendingInvites;
        if (list == null || list.isEmpty()) return false;
        PartyInviteState inv = list.get(0);
        acceptInviteAsync(inv.partyId(), inv.from());
        ObsidianDynamicIsland.showNotice("Party Accettato", "Entrato nel party di " + inv.from(), 0x34D399);
        return true;
    }

    public static void tick(Minecraft mc) {
        if (mc == null) return;
        long now = System.currentTimeMillis();
        boolean hasPlayer = mc.player != null && mc.level != null;
        long interval = hasPlayer ? (inParty ? 700L : 2500L) : 3000L;
        if (syncInFlight || now - lastSyncMs < interval) return;
        lastSyncMs = now;
        syncInFlight = true;

        final boolean currentlyInParty = inParty && hasPlayer;
        final String selfName = hasPlayer && mc.player.getGameProfile() != null ? mc.player.getGameProfile().name() : "";
        final int hp = hasPlayer ? Math.max(0, Math.round(mc.player.getHealth())) : 20;
        final int maxHp = hasPlayer ? Math.max(1, Math.round(mc.player.getMaxHealth())) : 20;
        ServerData srv = mc.getCurrentServer();
        final String serverIp = srv != null && srv.ip != null ? srv.ip : "";
        final boolean speaking = hasPlayer && ObsidianVoiceEngine.isSpeakingSelf();
        final boolean muted = ObsidianVoiceEngine.isMuted();

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                // 1. Push local HP / speaking state when inside a party & world
                if (currentlyInParty) {
                    JsonObject body = new JsonObject();
                    if (!selfName.isBlank()) body.addProperty("from", selfName);
                    body.addProperty("hp", hp);
                    body.addProperty("maxHp", maxHp);
                    body.addProperty("server", serverIp);
                    body.addProperty("speaking", speaking);
                    body.addProperty("muted", muted);

                    HttpRequest post = HttpRequest.newBuilder()
                            .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/party/state"))
                            .header("Content-Type", "application/json")
                            .timeout(Duration.ofSeconds(2))
                            .POST(HttpRequest.BodyPublishers.ofString(GSON.toJson(body)))
                            .build();
                    HTTP.send(post, HttpResponse.BodyHandlers.discarding());
                }

                // 2. Pull party snapshot
                HttpRequest get = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/party/snapshot"))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(get, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    applySnapshot(GSON.fromJson(resp.body(), JsonObject.class));
                }
            } catch (Throwable ignored) {
                // non-fatal
            } finally {
                syncInFlight = false;
            }
        });
    }

    private static void applySnapshot(JsonObject root) {
        if (root == null) return;
        inParty = root.has("inParty") && root.get("inParty").getAsBoolean();
        partyLeader = root.has("leader") && !root.get("leader").isJsonNull() ? root.get("leader").getAsString() : "";
        if (root.has("maxSize") && !root.get("maxSize").isJsonNull()) {
            maxSize = Math.max(2, root.get("maxSize").getAsInt());
        }

        List<PartyMemberState> nextMembers = new ArrayList<>();
        if (root.has("members") && root.get("members").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("members")) {
                if (!el.isJsonObject()) continue;
                JsonObject o = el.getAsJsonObject();
                String u = o.has("username") ? o.get("username").getAsString() : "";
                if (u.isBlank()) continue;
                nextMembers.add(new PartyMemberState(
                        u,
                        o.has("role") ? o.get("role").getAsString() : "member",
                        o.has("hp") ? o.get("hp").getAsInt() : 20,
                        o.has("maxHp") ? o.get("maxHp").getAsInt() : 20,
                        o.has("server") && !o.get("server").isJsonNull() ? o.get("server").getAsString() : "",
                        o.has("speaking") && o.get("speaking").getAsBoolean(),
                        o.has("muted") && o.get("muted").getAsBoolean()
                ));
            }
        }
        members = Collections.unmodifiableList(nextMembers);

        List<PartyInviteState> nextInvs = new ArrayList<>();
        if (root.has("pendingInvites") && root.get("pendingInvites").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("pendingInvites")) {
                if (!el.isJsonObject()) continue;
                JsonObject o = el.getAsJsonObject();
                String id = o.has("id") ? o.get("id").getAsString() : "";
                String pid = o.has("partyId") ? o.get("partyId").getAsString() : "";
                String from = o.has("from") ? o.get("from").getAsString() : "";
                long ts = o.has("timestamp") ? o.get("timestamp").getAsLong() : 0L;
                if (pid.isBlank() || from.isBlank()) continue;
                nextInvs.add(new PartyInviteState(id, pid, from, ts));
                if (SEEN_PARTY_INVITES.add(pid)) {
                    ObsidianDynamicIsland.showNotice("Invito Party", from + " ti invita [P]", 0xA855F7);
                }
            }
        }
        pendingInvites = Collections.unmodifiableList(nextInvs);

        if (root.has("warpEvent") && root.get("warpEvent").isJsonObject()) {
            JsonObject we = root.getAsJsonObject("warpEvent");
            String from = we.has("from") ? we.get("from").getAsString() : "Leader";
            String srv = we.has("server") && !we.get("server").isJsonNull() ? we.get("server").getAsString() : "";
            String code = we.has("roomCode") && !we.get("roomCode").isJsonNull() ? we.get("roomCode").getAsString() : "";
            String dest = !srv.isBlank() ? srv : ("Mondo " + code);
            ObsidianDynamicIsland.showNotice("Party Warp", from + " -> " + dest, 0xA855F7);
        }
    }

    public static void createPartyAsync() {
        callAction("op=create");
    }

    public static void invitePlayerAsync(String username) {
        if (username == null || username.isBlank()) return;
        callAction("op=invite&user=" + URLEncoder.encode(username.trim(), StandardCharsets.UTF_8));
    }

    public static void acceptInviteAsync(String partyId, String from) {
        if (partyId == null || partyId.isBlank()) return;
        callAction("op=accept&partyId=" + URLEncoder.encode(partyId, StandardCharsets.UTF_8)
                + "&user=" + URLEncoder.encode(from != null ? from : "", StandardCharsets.UTF_8));
    }

    public static void declineInviteAsync(String partyId) {
        if (partyId == null || partyId.isBlank()) return;
        callAction("op=decline&partyId=" + URLEncoder.encode(partyId, StandardCharsets.UTF_8));
    }

    public static void leavePartyAsync() {
        callAction("op=leave");
    }

    public static void warpPartyAsync() {
        callAction("op=warp");
    }

    private static void callAction(String query) {
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/party/action?" + query))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("ok") && !obj.get("ok").getAsBoolean() && obj.has("error") && !obj.get("error").isJsonNull()) {
                        String err = obj.get("error").getAsString();
                        if (!err.isBlank()) {
                            ObsidianDynamicIsland.showNotice("Party", err, 0xF87171);
                        }
                    }
                }
                lastSyncMs = 0L;
            } catch (Throwable ignored) {}
        });
    }
}
