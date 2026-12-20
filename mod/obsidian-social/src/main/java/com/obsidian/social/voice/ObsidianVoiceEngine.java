package com.obsidian.social.voice;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.world.entity.player.Player;

import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.DataLine;
import javax.sound.sampled.SourceDataLine;
import javax.sound.sampled.TargetDataLine;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pure-Java 3D Proximity Voice Chat engine (zero native DLLs, zero port forwarding):
 * - Captures 16kHz 16-bit mono PCM via TargetDataLine -> G.711 mu-law (960B / 60ms)
 * - Transmits only when speaking (noise gate) or PTT held via Electron MQTT relay
 * - Plays incoming frames through stereo 16kHz SourceDataLine with real 3D distance
 *   attenuation and stereo L/R panning based on player look yaw.
 */
public final class ObsidianVoiceEngine {
    private static final int SAMPLE_RATE = 16000;
    private static final int FRAME_SAMPLES = 960; // 60ms
    private static final AudioFormat MIC_FORMAT = new AudioFormat(SAMPLE_RATE, 16, 1, true, false);
    private static final AudioFormat SPK_FORMAT = new AudioFormat(SAMPLE_RATE, 16, 2, true, false);

    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    public record ProximitySpeaker(String username, boolean isSelf, double distance, float level, boolean speaking) {}

    private static final class SpeakerData {
        final String username;
        volatile double x, y, z;
        volatile String dim = "overworld";
        volatile float rawLevel = 0.0f;
        volatile float smoothLevel = 0.0f;
        volatile boolean speaking = false;
        volatile long lastSeenMs = 0L;

        SpeakerData(String username) {
            this.username = username;
        }
    }

    private static volatile boolean started = false;
    private static volatile boolean voiceEnabled = true;
    private static volatile boolean muted = false;
    private static volatile boolean pushToTalk = false;
    private static volatile boolean pttHeld = false;
    private static volatile float volume = 1.0f;
    private static volatile float maxRange = 32.0f;

    private static volatile boolean selfSpeaking = false;
    private static volatile float selfLevel = 0.0f;
    private static volatile long lastRxSeq = 0L;

    private static final Map<String, SpeakerData> SPEAKERS = new ConcurrentHashMap<>();

    private ObsidianVoiceEngine() {}

    public static synchronized void start() {
        if (started) return;
        started = true;

        Thread captureThread = new Thread(ObsidianVoiceEngine::runCaptureLoop, "Obsidian-Voice-TX");
        captureThread.setDaemon(true);
        captureThread.start();

        Thread playbackThread = new Thread(ObsidianVoiceEngine::runReceiveLoop, "Obsidian-Voice-RX");
        playbackThread.setDaemon(true);
        playbackThread.start();
    }

    public static boolean isVoiceEnabled() {
        return voiceEnabled;
    }

    public static void setVoiceEnabled(boolean enabled) {
        voiceEnabled = enabled;
    }

    public static boolean isMuted() {
        return muted;
    }

    public static void toggleMute() {
        muted = !muted;
        ObsidianDynamicIsland.showNotice(
                "Proximity Voice",
                muted ? "Microfono disattivato [V]" : "Microfono attivo [V]",
                muted ? 0xF87171 : 0x34D399
        );
        sendVoiceAction("voiceMute&muted=" + muted);
    }

    public static boolean isPushToTalk() {
        return pushToTalk;
    }

    public static void togglePushToTalk() {
        pushToTalk = !pushToTalk;
        ObsidianDynamicIsland.showNotice(
                "Proximity Voice",
                pushToTalk ? "Modalita Push-to-Talk [V]" : "Attivazione vocale automatica",
                0xA855F7
        );
        sendVoiceAction("voicePtt&ptt=" + pushToTalk);
    }

    public static void setPttHeld(boolean held) {
        pttHeld = held;
    }

    public static boolean isSpeakingSelf() {
        return voiceEnabled && !muted && selfSpeaking;
    }

    public static float getMaxRange() {
        return maxRange;
    }

    public static float getSpeakerLevel(String username) {
        if (username == null || username.isBlank()) return 0.0f;
        SpeakerData sd = SPEAKERS.get(username.toLowerCase(Locale.ROOT));
        if (sd == null || System.currentTimeMillis() - sd.lastSeenMs > 4000L) return 0.0f;
        return sd.smoothLevel;
    }

    public static boolean isInProximity(String username, double distance) {
        if (!voiceEnabled || username == null || username.isBlank()) return false;
        if (distance > maxRange) return false;
        SpeakerData sd = SPEAKERS.get(username.toLowerCase(Locale.ROOT));
        return sd != null && System.currentTimeMillis() - sd.lastSeenMs < 4500L;
    }

    public static void tick() {
        if (!started) start();
        long now = System.currentTimeMillis();
        for (Map.Entry<String, SpeakerData> e : SPEAKERS.entrySet()) {
            SpeakerData sd = e.getValue();
            if (now - sd.lastSeenMs > 4500L) {
                SPEAKERS.remove(e.getKey());
            } else {
                sd.smoothLevel += (sd.rawLevel - sd.smoothLevel) * 0.25f;
                if (now - sd.lastSeenMs > 320L) {
                    sd.rawLevel *= 0.85f;
                    sd.speaking = sd.rawLevel > 0.03f;
                }
            }
        }
        if (!selfSpeaking) {
            selfLevel *= 0.82f;
        }
    }

    public static List<ProximitySpeaker> getActiveProximitySpeakers(Minecraft mc) {
        List<ProximitySpeaker> list = new ArrayList<>();
        if (mc == null || mc.player == null || mc.level == null || !voiceEnabled) return list;
        long now = System.currentTimeMillis();

        for (SpeakerData sd : SPEAKERS.values()) {
            if (now - sd.lastSeenMs > 4500L) continue;
            double sx = sd.x, sy = sd.y, sz = sd.z;
            for (Player p : mc.level.players()) {
                if (p.getGameProfile() != null && p.getGameProfile().name().equalsIgnoreCase(sd.username)) {
                    sx = p.getX();
                    sy = p.getY();
                    sz = p.getZ();
                    break;
                }
            }
            double dist = Math.sqrt(mc.player.distanceToSqr(sx, sy, sz));
            if (dist <= maxRange) {
                list.add(new ProximitySpeaker(sd.username, false, dist, Math.max(0.08f, sd.smoothLevel), sd.speaking));
            }
        }

        list.sort(Comparator.comparingDouble(ProximitySpeaker::distance));

        // Always show self row when active in a proximity conversation or actively speaking
        if (!muted && (selfSpeaking || !list.isEmpty())) {
            String selfName = mc.player.getGameProfile() != null ? mc.player.getGameProfile().name() : "Tu";
            list.add(new ProximitySpeaker(selfName, true, 0.0, selfSpeaking ? Math.max(0.25f, selfLevel) : 0.08f, selfSpeaking));
        }

        return list;
    }

    private static String resolveServerKey(Minecraft mc) {
        if (mc == null) return "singleplayer";
        ServerData data = mc.getCurrentServer();
        if (data != null && data.ip != null && !data.ip.isBlank()) {
            return data.ip.trim().toLowerCase(Locale.ROOT);
        }
        return "singleplayer";
    }

    private static String resolveDim(Minecraft mc) {
        try {
            if (mc != null && mc.level != null && mc.level.dimension() != null) {
                return mc.level.dimension().identifier().getPath();
            }
        } catch (Throwable ignored) {}
        return "overworld";
    }

    private static void sendVoiceAction(String query) {
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/party/action?op=" + query))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
        });
    }

    private static void runCaptureLoop() {
        TargetDataLine mic = null;
        byte[] pcmBuf = new byte[FRAME_SAMPLES * 2];
        byte[] ulawBuf = new byte[FRAME_SAMPLES];

        while (true) {
            try {
                Minecraft mc = Minecraft.getInstance();
                if (mc == null || mc.player == null || mc.level == null || !voiceEnabled || muted || (pushToTalk && !pttHeld)) {
                    selfSpeaking = false;
                    Thread.sleep(90L);
                    continue;
                }

                if (mic == null || !mic.isOpen()) {
                    DataLine.Info info = new DataLine.Info(TargetDataLine.class, MIC_FORMAT);
                    if (!AudioSystem.isLineSupported(info)) {
                        // No microphone available -> listen-only mode
                        Thread.sleep(5000L);
                        continue;
                    }
                    mic = (TargetDataLine) AudioSystem.getLine(info);
                    mic.open(MIC_FORMAT, FRAME_SAMPLES * 4);
                    mic.start();
                }

                int read = mic.read(pcmBuf, 0, pcmBuf.length);
                if (read <= 0) {
                    Thread.sleep(15L);
                    continue;
                }

                int samples = read / 2;
                double sumSq = 0.0;
                for (int i = 0; i < samples; i++) {
                    short s = (short) ((pcmBuf[i * 2] & 0xFF) | (pcmBuf[i * 2 + 1] << 8));
                    double norm = s / 32768.0;
                    sumSq += norm * norm;
                    ulawBuf[i] = linearToUlaw(s);
                }
                float rms = (float) Math.min(1.0, Math.sqrt(sumSq / Math.max(1, samples)) * 3.8);
                boolean speakingNow = rms > 0.045f || (pushToTalk && pttHeld);
                selfSpeaking = speakingNow;
                selfLevel = selfLevel * 0.4f + rms * 0.6f;

                if (speakingNow) {
                    JsonObject body = new JsonObject();
                    body.addProperty("server", resolveServerKey(mc));
                    body.addProperty("x", mc.player.getX());
                    body.addProperty("y", mc.player.getY());
                    body.addProperty("z", mc.player.getZ());
                    body.addProperty("dim", resolveDim(mc));
                    body.addProperty("rms", rms);
                    body.addProperty("speaking", true);
                    body.addProperty("b64", Base64.getEncoder().encodeToString(ulawBuf));

                    HttpRequest req = HttpRequest.newBuilder()
                            .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/voice/tx"))
                            .header("Content-Type", "application/json")
                            .timeout(Duration.ofSeconds(2))
                            .POST(HttpRequest.BodyPublishers.ofString(GSON.toJson(body)))
                            .build();
                    HTTP.send(req, HttpResponse.BodyHandlers.discarding());
                }
            } catch (Throwable ignored) {
                selfSpeaking = false;
                if (mic != null) {
                    try { mic.close(); } catch (Throwable ignore2) {}
                    mic = null;
                }
                try { Thread.sleep(1500L); } catch (InterruptedException ie) { break; }
            }
        }
    }

    private static void runReceiveLoop() {
        SourceDataLine speaker = null;
        byte[] outStereo = new byte[FRAME_SAMPLES * 4];

        while (true) {
            try {
                Minecraft mc = Minecraft.getInstance();
                if (mc == null || mc.player == null || mc.level == null || !voiceEnabled) {
                    Thread.sleep(250L);
                    continue;
                }

                String serverKey = URLEncoder.encode(resolveServerKey(mc), StandardCharsets.UTF_8);
                String url = ObsidianSocialClient.getServerBaseUrl()
                        + "/obsidian/voice/rx?since=" + lastRxSeq + "&server=" + serverKey;
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200 || resp.body() == null) {
                    Thread.sleep(150L);
                    continue;
                }

                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) {
                    Thread.sleep(100L);
                    continue;
                }

                if (root.has("nextSeq") && !root.get("nextSeq").isJsonNull()) {
                    lastRxSeq = Math.max(lastRxSeq, root.get("nextSeq").getAsLong());
                }
                if (root.has("settings") && root.get("settings").isJsonObject()) {
                    JsonObject st = root.getAsJsonObject("settings");
                    if (st.has("enabled")) voiceEnabled = st.get("enabled").getAsBoolean();
                    if (st.has("muted")) muted = st.get("muted").getAsBoolean();
                    if (st.has("pushToTalk")) pushToTalk = st.get("pushToTalk").getAsBoolean();
                    if (st.has("volume")) volume = st.get("volume").getAsFloat();
                    if (st.has("maxRange")) maxRange = st.get("maxRange").getAsFloat();
                }

                long now = System.currentTimeMillis();
                if (root.has("speakers") && root.get("speakers").isJsonArray()) {
                    for (JsonElement el : root.getAsJsonArray("speakers")) {
                        if (!el.isJsonObject()) continue;
                        JsonObject o = el.getAsJsonObject();
                        String u = o.has("username") ? o.get("username").getAsString() : "";
                        if (u.isBlank()) continue;
                        SpeakerData sd = SPEAKERS.computeIfAbsent(u.toLowerCase(Locale.ROOT), k -> new SpeakerData(u));
                        sd.x = o.has("x") ? o.get("x").getAsDouble() : sd.x;
                        sd.y = o.has("y") ? o.get("y").getAsDouble() : sd.y;
                        sd.z = o.has("z") ? o.get("z").getAsDouble() : sd.z;
                        sd.dim = o.has("dim") ? o.get("dim").getAsString() : sd.dim;
                        sd.rawLevel = o.has("rms") ? o.get("rms").getAsFloat() : 0.0f;
                        sd.speaking = o.has("speaking") && o.get("speaking").getAsBoolean();
                        sd.lastSeenMs = now;
                    }
                }

                if (root.has("frames") && root.get("frames").isJsonArray()) {
                    JsonArray frames = root.getAsJsonArray("frames");
                    if (frames.size() > 0) {
                        if (speaker == null || !speaker.isOpen()) {
                            DataLine.Info info = new DataLine.Info(SourceDataLine.class, SPK_FORMAT);
                            if (AudioSystem.isLineSupported(info)) {
                                speaker = (SourceDataLine) AudioSystem.getLine(info);
                                speaker.open(SPK_FORMAT, FRAME_SAMPLES * 8);
                                speaker.start();
                            }
                        }

                        if (speaker != null && speaker.isOpen()) {
                            float[] mixL = new float[FRAME_SAMPLES];
                            float[] mixR = new float[FRAME_SAMPLES];
                            boolean anyAudible = false;

                            double px = mc.player.getX();
                            double py = mc.player.getY();
                            double pz = mc.player.getZ();
                            double yawRad = Math.toRadians(mc.player.getYRot());
                            String myDim = resolveDim(mc);

                            for (JsonElement el : frames) {
                                if (!el.isJsonObject()) continue;
                                JsonObject fo = el.getAsJsonObject();
                                String dim = fo.has("dim") ? fo.get("dim").getAsString() : myDim;
                                if (!dim.equalsIgnoreCase(myDim)) continue;
                                double sx = fo.has("x") ? fo.get("x").getAsDouble() : px;
                                double sy = fo.has("y") ? fo.get("y").getAsDouble() : py;
                                double sz = fo.has("z") ? fo.get("z").getAsDouble() : pz;

                                double dx = sx - px;
                                double dy = sy - py;
                                double dz = sz - pz;
                                double dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
                                if (dist > maxRange) continue;

                                double att = Math.pow(Math.max(0.0, 1.0 - dist / maxRange), 1.35) * volume;
                                if (att < 0.01) continue;

                                // Stereo panning relative to player's facing yaw
                                double rightX = Math.cos(yawRad);
                                double rightZ = Math.sin(yawRad);
                                double horizLen = Math.max(0.001, Math.hypot(dx, dz));
                                double pan = Math.max(-1.0, Math.min(1.0, (dx * rightX + dz * rightZ) / horizLen));
                                float gainL = (float) (att * Math.min(1.0, 1.0 - pan * 0.55));
                                float gainR = (float) (att * Math.min(1.0, 1.0 + pan * 0.55));

                                String b64 = fo.has("b64") ? fo.get("b64").getAsString() : "";
                                if (b64.isBlank()) continue;
                                byte[] ulaw = Base64.getDecoder().decode(b64);
                                int len = Math.min(FRAME_SAMPLES, ulaw.length);
                                for (int i = 0; i < len; i++) {
                                    float s = ulawToLinear(ulaw[i]) / 32768.0f;
                                    mixL[i] += s * gainL;
                                    mixR[i] += s * gainR;
                                }
                                anyAudible = true;
                            }

                            if (anyAudible) {
                                for (int i = 0; i < FRAME_SAMPLES; i++) {
                                    short sl = (short) Math.max(-32767, Math.min(32767, Math.round(mixL[i] * 32767.0f)));
                                    short sr = (short) Math.max(-32767, Math.min(32767, Math.round(mixR[i] * 32767.0f)));
                                    int o = i * 4;
                                    outStereo[o] = (byte) (sl & 0xFF);
                                    outStereo[o + 1] = (byte) ((sl >> 8) & 0xFF);
                                    outStereo[o + 2] = (byte) (sr & 0xFF);
                                    outStereo[o + 3] = (byte) ((sr >> 8) & 0xFF);
                                }
                                speaker.write(outStereo, 0, outStereo.length);
                            }
                        }
                    }
                }
                Thread.sleep(55L);
            } catch (Throwable ignored) {
                try { Thread.sleep(300L); } catch (InterruptedException ie) { break; }
            }
        }
    }

    // Standard ITU-T G.711 mu-law codec
    private static byte linearToUlaw(short sample) {
        int s = sample;
        int sign = (s >> 8) & 0x80;
        if (sign != 0) s = -s;
        if (s > 32635) s = 32635;
        s += 132;
        int exp = 7;
        for (int mask = 0x4000; (s & mask) == 0 && exp > 0; exp--, mask >>= 1) {}
        int mant = (s >> (exp + 3)) & 0x0F;
        return (byte) ~(sign | (exp << 4) | mant);
    }

    private static short ulawToLinear(byte ulaw) {
        int u = ~ulaw & 0xFF;
        int sign = u & 0x80;
        int exp = (u >> 4) & 0x07;
        int mant = u & 0x0F;
        int sample = ((mant << 3) + 132) << exp;
        sample -= 132;
        return (short) (sign != 0 ? -sample : sample);
    }
}
