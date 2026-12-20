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
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Pure-Java 3D Proximity Voice Chat engine (zero native DLLs, zero port forwarding):
 * - Probes multiple mic/speaker formats (16/48/44.1 kHz, mono/stereo) for Windows compatibility
 * - 80ms frames at 16kHz mono G.711 mu-law (1280 samples) with VAD hangover & PTT support
 * - Per-speaker FIFO jitter queue (prevents overlapping/distorted frames) + 3D stereo panning
 * - Adaptive RX polling (75ms active / 350ms multiplayer idle / 1500ms solo idle) for low CPU overhead
 */
public final class ObsidianVoiceEngine {
    private static final int SAMPLE_RATE = 16000;
    private static final int FRAME_MS = 80;
    private static final int FRAME_SAMPLES = (SAMPLE_RATE * FRAME_MS) / 1000; // 1280 samples
    private static final int MAX_QUEUE_PER_SPEAKER = 6;
    private static final long VAD_HANGOVER_MS = 280L;
    private static final long MIC_IDLE_CLOSE_MS = 3000L;

    private static final AudioFormat[] MIC_CANDIDATES = {
            new AudioFormat(16000, 16, 1, true, false),
            new AudioFormat(48000, 16, 1, true, false),
            new AudioFormat(44100, 16, 1, true, false),
            new AudioFormat(48000, 16, 2, true, false),
            new AudioFormat(44100, 16, 2, true, false)
    };
    private static final AudioFormat[] SPK_CANDIDATES = {
            new AudioFormat(16000, 16, 2, true, false),
            new AudioFormat(48000, 16, 2, true, false),
            new AudioFormat(44100, 16, 2, true, false)
    };

    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    public record ProximitySpeaker(String username, boolean isSelf, double distance, float level, boolean speaking) {}

    private record QueuedFrame(String from, double x, double y, double z, String dim, byte[] ulaw) {}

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
    private static volatile String micStatus = "ok";

    private static volatile boolean selfSpeaking = false;
    private static volatile float selfLevel = 0.0f;
    private static volatile long lastRxSeq = 0L;
    private static volatile long lastLocalControlMs = 0L;
    private static volatile long lastRemoteActivityMs = 0L;
    private static long lastTickMs = 0L;

    private static final Map<String, SpeakerData> SPEAKERS = new ConcurrentHashMap<>();
    private static final Map<String, ArrayDeque<QueuedFrame>> PLAYBACK_QUEUES = new ConcurrentHashMap<>();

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

    public static String getMicStatus() {
        return micStatus;
    }

    public static void toggleMute() {
        muted = !muted;
        lastLocalControlMs = System.currentTimeMillis();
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
        if (!pushToTalk) pttHeld = false;
        lastLocalControlMs = System.currentTimeMillis();
        ObsidianDynamicIsland.showNotice(
                "Proximity Voice",
                pushToTalk ? "Modalita Push-to-Talk [Tieni V]" : "Attivazione vocale automatica",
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
        if (now - lastTickMs < 50L) return;
        lastTickMs = now;

        for (Map.Entry<String, SpeakerData> e : SPEAKERS.entrySet()) {
            SpeakerData sd = e.getValue();
            if (now - sd.lastSeenMs > 4500L) {
                SPEAKERS.remove(e.getKey());
            } else {
                sd.smoothLevel += (sd.rawLevel - sd.smoothLevel) * 0.28f;
                if (now - sd.lastSeenMs > 360L) {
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
            String clean = data.ip.trim().toLowerCase(Locale.ROOT);
            while (clean.endsWith(".")) {
                clean = clean.substring(0, clean.length() - 1);
            }
            if (clean.endsWith(":25565")) {
                clean = clean.substring(0, clean.length() - 6);
            }
            if (!clean.isBlank()) return clean;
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

    private record OpenMic(TargetDataLine line, AudioFormat format, int inFrames) {}
    private record OpenSpeaker(SourceDataLine line, AudioFormat format) {}

    private static OpenMic openBestMic() {
        for (AudioFormat fmt : MIC_CANDIDATES) {
            try {
                DataLine.Info info = new DataLine.Info(TargetDataLine.class, fmt);
                if (!AudioSystem.isLineSupported(info)) continue;
                TargetDataLine line = (TargetDataLine) AudioSystem.getLine(info);
                int inFrames = Math.max(1, Math.round(fmt.getSampleRate() * (FRAME_MS / 1000.0f)));
                int bytesPerFrame = fmt.getChannels() * 2;
                line.open(fmt, inFrames * bytesPerFrame * 4);
                line.start();
                micStatus = "ok";
                return new OpenMic(line, fmt, inFrames);
            } catch (Throwable ignored) {
                // try next candidate format
            }
        }
        micStatus = "no-mic";
        return null;
    }

    private static OpenSpeaker openBestSpeaker() {
        for (AudioFormat fmt : SPK_CANDIDATES) {
            try {
                DataLine.Info info = new DataLine.Info(SourceDataLine.class, fmt);
                if (!AudioSystem.isLineSupported(info)) continue;
                SourceDataLine line = (SourceDataLine) AudioSystem.getLine(info);
                int outFrames = Math.max(1, Math.round(fmt.getSampleRate() * (FRAME_MS / 1000.0f)));
                line.open(fmt, outFrames * 4 * 6);
                line.start();
                return new OpenSpeaker(line, fmt);
            } catch (Throwable ignored) {
                // try next candidate format
            }
        }
        return null;
    }

    private static void closeMicQuietly(OpenMic om) {
        if (om == null) return;
        try {
            om.line.stop();
            om.line.close();
        } catch (Throwable ignored) {}
    }

    private static void runCaptureLoop() {
        OpenMic mic = null;
        byte[] rawBuf = new byte[0];
        float[] monoIn = new float[0];
        byte[] ulawBuf = new byte[FRAME_SAMPLES];
        long lastVoiceDetectedMs = 0L;
        long lastMicActiveMs = 0L;

        while (true) {
            try {
                Minecraft mc = Minecraft.getInstance();
                boolean shouldListen = mc != null && mc.player != null && mc.level != null
                        && voiceEnabled && !muted && (!pushToTalk || pttHeld);

                if (!shouldListen) {
                    selfSpeaking = false;
                    if (mic != null && System.currentTimeMillis() - lastMicActiveMs > MIC_IDLE_CLOSE_MS) {
                        closeMicQuietly(mic);
                        mic = null;
                    }
                    Thread.sleep(pushToTalk ? 40L : 110L);
                    continue;
                }

                if (mic == null || !mic.line.isOpen()) {
                    mic = openBestMic();
                    if (mic == null) {
                        Thread.sleep(5000L);
                        continue;
                    }
                    int bytesPerFrame = mic.format.getChannels() * 2;
                    rawBuf = new byte[mic.inFrames * bytesPerFrame];
                    monoIn = new float[mic.inFrames];
                    lastMicActiveMs = System.currentTimeMillis();
                }

                int readTotal = 0;
                while (readTotal < rawBuf.length) {
                    int n = mic.line.read(rawBuf, readTotal, rawBuf.length - readTotal);
                    if (n <= 0) break;
                    readTotal += n;
                }
                if (readTotal < rawBuf.length) {
                    Thread.sleep(15L);
                    continue;
                }

                lastMicActiveMs = System.currentTimeMillis();
                int channels = mic.format.getChannels();
                int inFrames = mic.inFrames;
                for (int i = 0; i < inFrames; i++) {
                    int byteIdx = i * channels * 2;
                    short sL = (short) ((rawBuf[byteIdx] & 0xFF) | (rawBuf[byteIdx + 1] << 8));
                    if (channels == 2) {
                        short sR = (short) ((rawBuf[byteIdx + 2] & 0xFF) | (rawBuf[byteIdx + 3] << 8));
                        monoIn[i] = (sL + sR) * 0.5f;
                    } else {
                        monoIn[i] = sL;
                    }
                }

                // Linear resample to 16kHz mono FRAME_SAMPLES and encode G.711 mu-law
                double sumSq = 0.0;
                double ratio = (double) inFrames / FRAME_SAMPLES;
                for (int i = 0; i < FRAME_SAMPLES; i++) {
                    double srcPos = i * ratio;
                    int idx0 = (int) srcPos;
                    int idx1 = Math.min(inFrames - 1, idx0 + 1);
                    float frac = (float) (srcPos - idx0);
                    float val = monoIn[idx0] + (monoIn[idx1] - monoIn[idx0]) * frac;
                    short s = (short) Math.max(-32768, Math.min(32767, Math.round(val)));
                    double norm = s / 32768.0;
                    sumSq += norm * norm;
                    ulawBuf[i] = linearToUlaw(s);
                }

                float rms = (float) Math.min(1.0, Math.sqrt(sumSq / FRAME_SAMPLES) * 4.2);
                long now = System.currentTimeMillis();
                if (rms > 0.020f) {
                    lastVoiceDetectedMs = now;
                }
                boolean speakingNow = (pushToTalk && pttHeld) || (now - lastVoiceDetectedMs < VAD_HANGOVER_MS);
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
                micStatus = "error";
                closeMicQuietly(mic);
                mic = null;
                try { Thread.sleep(1500L); } catch (InterruptedException ie) { break; }
            }
        }
    }

    private static void runReceiveLoop() {
        OpenSpeaker speaker = null;
        float[] mixL = new float[FRAME_SAMPLES];
        float[] mixR = new float[FRAME_SAMPLES];
        byte[] outStereo = new byte[0];

        while (true) {
            try {
                Minecraft mc = Minecraft.getInstance();
                if (mc == null || mc.player == null || mc.level == null || !voiceEnabled) {
                    PLAYBACK_QUEUES.clear();
                    Thread.sleep(500L);
                    continue;
                }

                String serverKey = resolveServerKey(mc);
                String encodedKey = URLEncoder.encode(serverKey, StandardCharsets.UTF_8);
                String url = ObsidianSocialClient.getServerBaseUrl()
                        + "/obsidian/voice/rx?since=" + lastRxSeq + "&server=" + encodedKey;
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200 || resp.body() == null) {
                    Thread.sleep(400L);
                    continue;
                }

                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) {
                    Thread.sleep(250L);
                    continue;
                }

                long now = System.currentTimeMillis();
                if (root.has("nextSeq") && !root.get("nextSeq").isJsonNull()) {
                    lastRxSeq = Math.max(lastRxSeq, root.get("nextSeq").getAsLong());
                }
                if (root.has("settings") && root.get("settings").isJsonObject()) {
                    JsonObject st = root.getAsJsonObject("settings");
                    if (st.has("enabled")) voiceEnabled = st.get("enabled").getAsBoolean();
                    if (now - lastLocalControlMs > 1800L) {
                        if (st.has("muted")) muted = st.get("muted").getAsBoolean();
                        if (st.has("pushToTalk")) pushToTalk = st.get("pushToTalk").getAsBoolean();
                    }
                    if (st.has("volume")) volume = st.get("volume").getAsFloat();
                    if (st.has("maxRange")) maxRange = st.get("maxRange").getAsFloat();
                }

                boolean hasActiveSpeakers = false;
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
                        hasActiveSpeakers = true;
                    }
                }

                boolean gotFrames = false;
                if (root.has("frames") && root.get("frames").isJsonArray()) {
                    JsonArray frames = root.getAsJsonArray("frames");
                    for (JsonElement el : frames) {
                        if (!el.isJsonObject()) continue;
                        JsonObject fo = el.getAsJsonObject();
                        String from = fo.has("from") ? fo.get("from").getAsString() : "";
                        String b64 = fo.has("b64") ? fo.get("b64").getAsString() : "";
                        if (from.isBlank() || b64.isBlank()) continue;
                        byte[] ulaw = Base64.getDecoder().decode(b64);
                        if (ulaw.length == 0) continue;

                        double sx = fo.has("x") ? fo.get("x").getAsDouble() : mc.player.getX();
                        double sy = fo.has("y") ? fo.get("y").getAsDouble() : mc.player.getY();
                        double sz = fo.has("z") ? fo.get("z").getAsDouble() : mc.player.getZ();
                        String dim = fo.has("dim") ? fo.get("dim").getAsString() : resolveDim(mc);

                        String key = from.toLowerCase(Locale.ROOT);
                        ArrayDeque<QueuedFrame> q = PLAYBACK_QUEUES.computeIfAbsent(key, k -> new ArrayDeque<>());
                        while (q.size() >= MAX_QUEUE_PER_SPEAKER) {
                            q.pollFirst();
                        }
                        q.addLast(new QueuedFrame(from, sx, sy, sz, dim, ulaw));
                        gotFrames = true;
                    }
                }

                if (gotFrames || hasActiveSpeakers) {
                    lastRemoteActivityMs = now;
                }

                // Drain 1 frame per speaker per cycle so consecutive frames play sequentially without overlapping
                if (!PLAYBACK_QUEUES.isEmpty()) {
                    if (speaker == null || !speaker.line.isOpen()) {
                        speaker = openBestSpeaker();
                        if (speaker != null) {
                            int outFrames = Math.max(1, Math.round(speaker.format.getSampleRate() * (FRAME_MS / 1000.0f)));
                            outStereo = new byte[outFrames * 4];
                        }
                    }

                    if (speaker != null && speaker.line.isOpen()) {
                        double px = mc.player.getX();
                        double py = mc.player.getY();
                        double pz = mc.player.getZ();
                        double yawRad = Math.toRadians(mc.player.getYRot());
                        double rightX = Math.cos(yawRad);
                        double rightZ = Math.sin(yawRad);
                        String myDim = resolveDim(mc);

                        int outFrames = outStereo.length / 4;
                        double upRatio = (double) FRAME_SAMPLES / Math.max(1, outFrames);

                        // Drain up to 2 queued slices if backlog grew, otherwise 1 clean 80ms slice
                        int maxSlices = gotFrames ? 2 : 1;
                        for (int slice = 0; slice < maxSlices; slice++) {
                            boolean anyAudible = false;
                            int maxSamplesThisSlice = 0;
                            for (int i = 0; i < FRAME_SAMPLES; i++) {
                                mixL[i] = 0.0f;
                                mixR[i] = 0.0f;
                            }

                            for (Map.Entry<String, ArrayDeque<QueuedFrame>> e : PLAYBACK_QUEUES.entrySet()) {
                                ArrayDeque<QueuedFrame> q = e.getValue();
                                QueuedFrame qf = q.pollFirst();
                                if (qf == null) {
                                    PLAYBACK_QUEUES.remove(e.getKey(), q);
                                    continue;
                                }
                                if (!qf.dim.equalsIgnoreCase(myDim)) continue;

                                double dx = qf.x - px;
                                double dy = qf.y - py;
                                double dz = qf.z - pz;
                                double dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
                                if (dist > maxRange) continue;

                                double att = Math.pow(Math.max(0.0, 1.0 - dist / maxRange), 1.35) * volume;
                                if (att < 0.01) continue;

                                double horizLen = Math.max(0.001, Math.hypot(dx, dz));
                                double pan = Math.max(-1.0, Math.min(1.0, (dx * rightX + dz * rightZ) / horizLen));
                                float gainL = (float) (att * Math.min(1.0, 1.0 - pan * 0.55));
                                float gainR = (float) (att * Math.min(1.0, 1.0 + pan * 0.55));

                                int len = Math.min(FRAME_SAMPLES, qf.ulaw.length);
                                if (len > maxSamplesThisSlice) maxSamplesThisSlice = len;
                                for (int i = 0; i < len; i++) {
                                    float s = ulawToLinear(qf.ulaw[i]) / 32768.0f;
                                    mixL[i] += s * gainL;
                                    mixR[i] += s * gainR;
                                }
                                anyAudible = true;
                            }

                            if (!anyAudible) break;

                            for (int i = 0; i < outFrames; i++) {
                                double srcPos = i * upRatio;
                                int i0 = Math.min(FRAME_SAMPLES - 1, (int) srcPos);
                                int i1 = Math.min(FRAME_SAMPLES - 1, i0 + 1);
                                float frac = (float) (srcPos - i0);
                                float lVal = mixL[i0] + (mixL[i1] - mixL[i0]) * frac;
                                float rVal = mixR[i0] + (mixR[i1] - mixR[i0]) * frac;
                                short sl = (short) Math.max(-32767, Math.min(32767, Math.round(Math.tanh(lVal) * 32767.0)));
                                short sr = (short) Math.max(-32767, Math.min(32767, Math.round(Math.tanh(rVal) * 32767.0)));
                                int o = i * 4;
                                outStereo[o] = (byte) (sl & 0xFF);
                                outStereo[o + 1] = (byte) ((sl >> 8) & 0xFF);
                                outStereo[o + 2] = (byte) (sr & 0xFF);
                                outStereo[o + 3] = (byte) ((sr >> 8) & 0xFF);
                            }
                            speaker.line.write(outStereo, 0, outStereo.length);
                        }
                    }
                }

                // Adaptive sleep interval to eliminate unnecessary CPU/HTTP load on low-end PCs
                boolean recentlyActive = (System.currentTimeMillis() - lastRemoteActivityMs < 4000L)
                        || !PLAYBACK_QUEUES.isEmpty();
                boolean multiplayerOrParty = !"singleplayer".equals(serverKey) || ObsidianPartyManager.isInParty();
                long sleepMs = recentlyActive ? 75L : (multiplayerOrParty ? 350L : 1500L);
                Thread.sleep(sleepMs);
            } catch (Throwable ignored) {
                try { Thread.sleep(400L); } catch (InterruptedException ie) { break; }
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
