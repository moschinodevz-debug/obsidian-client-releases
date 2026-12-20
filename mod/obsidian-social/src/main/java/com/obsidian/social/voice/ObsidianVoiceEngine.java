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
import javax.sound.sampled.Mixer;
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
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Pure-Java 3D Proximity & Party Voice Chat engine (3-thread pipeline, zero native DLLs):
 * - TX thread: non-blocking capture from selected/best Windows Mixer, VAD/PTT, G.711 mu-law, loopback self-test
 * - RX thread: adaptive HTTP polling, sequence reset recovery, telemetry push, settings hot-sync
 * - PLAY thread: dedicated smooth 80ms stereo mixer (3D distance + pan + Party Global Voice + loopback)
 */
public final class ObsidianVoiceEngine {
    private static final int SAMPLE_RATE = 16000;
    private static final int FRAME_MS = 80;
    private static final int FRAME_SAMPLES = (SAMPLE_RATE * FRAME_MS) / 1000; // 1280 samples
    private static final int MAX_QUEUE_PER_SPEAKER = 8;
    private static final long VAD_HANGOVER_MS = 300L;
    private static final long MIC_IDLE_CLOSE_MS = 4000L;
    private static final long LOOPBACK_MAX_MS = 20_000L;
    private static final String SELF_LOOPBACK_ID = "__self_test__";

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
    private static final ExecutorService TX_SENDER = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "Obsidian-Voice-TX-HTTP");
        t.setDaemon(true);
        return t;
    });
    private static final AtomicBoolean TX_IN_FLIGHT = new AtomicBoolean(false);
    private static final Object PLAY_LOCK = new Object();

    public record ProximitySpeaker(String username, boolean isSelf, double distance, float level, boolean speaking) {}

    private record QueuedFrame(String from, double x, double y, double z, String dim, byte[] ulaw, boolean loopback) {}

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
    private static volatile boolean partyGlobalVoice = true;
    private static volatile boolean loopbackEnabled = false;
    private static volatile long loopbackStartedAtMs = 0L;
    private static volatile float volume = 1.0f;
    private static volatile float maxRange = 48.0f;
    private static volatile float vadThreshold = 0.032f;
    private static volatile String preferredInputDevice = "default";
    private static volatile String activeMicName = "default";
    private static volatile List<String> availableMics = Collections.emptyList();
    private static volatile String micStatus = "idle";
    private static volatile String lastLoggedMicStatus = "";
    private static volatile boolean mqttConnected = false;
    private static volatile String activeChannel = "singleplayer";
    private static volatile boolean forceMicReopen = false;

    private static volatile boolean selfSpeaking = false;
    private static volatile float selfLevel = 0.0f;
    private static volatile long lastRxSeq = 0L;
    private static volatile long lastLocalControlMs = 0L;
    private static volatile long lastRemoteActivityMs = 0L;
    private static volatile long lastTelemetryMs = 0L;
    private static volatile List<String> lastSentMics = Collections.emptyList();
    private static long lastTickMs = 0L;

    private static final Map<String, SpeakerData> SPEAKERS = new ConcurrentHashMap<>();
    private static final Map<String, ArrayDeque<QueuedFrame>> PLAYBACK_QUEUES = new ConcurrentHashMap<>();

    private ObsidianVoiceEngine() {}

    public static synchronized void start() {
        if (started) return;
        started = true;
        refreshAvailableMics();

        Thread captureThread = new Thread(ObsidianVoiceEngine::runCaptureLoop, "Obsidian-Voice-TX");
        captureThread.setDaemon(true);
        captureThread.start();

        Thread rxThread = new Thread(ObsidianVoiceEngine::runReceiveLoop, "Obsidian-Voice-RX");
        rxThread.setDaemon(true);
        rxThread.start();

        Thread playThread = new Thread(ObsidianVoiceEngine::runPlaybackLoop, "Obsidian-Voice-PLAY");
        playThread.setDaemon(true);
        playThread.start();
    }

    public static boolean isVoiceEnabled() { return voiceEnabled; }
    public static void setVoiceEnabled(boolean enabled) {
        voiceEnabled = enabled;
        lastLocalControlMs = System.currentTimeMillis();
        sendVoiceAction("voiceEnabled&enabled=" + enabled);
    }

    public static boolean isMuted() { return muted; }
    public static String getMicStatus() { return micStatus; }
    public static String getActiveMicName() { return activeMicName; }
    public static List<String> getAvailableMics() { return availableMics; }
    public static boolean isPushToTalk() { return pushToTalk; }
    public static boolean isPartyGlobalVoice() { return partyGlobalVoice; }
    public static boolean isLoopbackEnabled() { return loopbackEnabled; }
    public static boolean isMqttConnected() { return mqttConnected; }
    public static String getActiveChannel() { return activeChannel; }
    public static float getSelfLevel() { return selfLevel; }
    public static float getMaxRange() { return maxRange; }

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

    public static void togglePartyGlobalVoice() {
        partyGlobalVoice = !partyGlobalVoice;
        lastLocalControlMs = System.currentTimeMillis();
        ObsidianDynamicIsland.showNotice(
                "Voce Party",
                partyGlobalVoice ? "Membri Party sempre udibili" : "Solo prossimita ravvicinata",
                0xA855F7
        );
        sendVoiceAction("voiceGlobal&enabled=" + partyGlobalVoice);
    }

    public static void toggleLoopback() {
        loopbackEnabled = !loopbackEnabled;
        loopbackStartedAtMs = loopbackEnabled ? System.currentTimeMillis() : 0L;
        lastLocalControlMs = System.currentTimeMillis();
        ObsidianDynamicIsland.showNotice(
                "Test Microfono",
                loopbackEnabled ? "Eco locale attivo per 20s" : "Test eco disattivato",
                loopbackEnabled ? 0x22D3EE : 0x9CA3AF
        );
        sendVoiceAction("voiceLoopback&enabled=" + loopbackEnabled);
    }

    public static void cycleInputDevice() {
        refreshAvailableMics();
        List<String> list = availableMics;
        if (list.isEmpty()) {
            ObsidianDynamicIsland.showNotice("Microfono", "Nessun dispositivo trovato", 0xFBBF24);
            return;
        }
        String next;
        if ("default".equalsIgnoreCase(preferredInputDevice)) {
            next = list.get(0);
        } else {
            int idx = -1;
            for (int i = 0; i < list.size(); i++) {
                if (list.get(i).equalsIgnoreCase(preferredInputDevice)) {
                    idx = i;
                    break;
                }
            }
            if (idx < 0 || idx + 1 >= list.size()) {
                next = "default";
            } else {
                next = list.get(idx + 1);
            }
        }
        preferredInputDevice = next;
        forceMicReopen = true;
        lastLocalControlMs = System.currentTimeMillis();
        String label = "default".equalsIgnoreCase(next) ? "Predefinito Windows" : next;
        if (label.length() > 28) label = label.substring(0, 26) + "..";
        ObsidianDynamicIsland.showNotice("Microfono", label, 0xA855F7);
        sendVoiceAction("voiceDevice&device=" + URLEncoder.encode(next, StandardCharsets.UTF_8));
    }

    public static void setPttHeld(boolean held) {
        pttHeld = held;
    }

    public static boolean isSpeakingSelf() {
        return voiceEnabled && !muted && selfSpeaking;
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

        if (loopbackEnabled && loopbackStartedAtMs > 0L && now - loopbackStartedAtMs > LOOPBACK_MAX_MS) {
            loopbackEnabled = false;
            loopbackStartedAtMs = 0L;
            sendVoiceAction("voiceLoopback&enabled=false");
        }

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
            boolean isParty = ObsidianPartyManager.isMember(sd.username);
            if (dist <= maxRange || (partyGlobalVoice && isParty)) {
                list.add(new ProximitySpeaker(sd.username, false, dist, Math.max(0.08f, sd.smoothLevel), sd.speaking));
            }
        }

        list.sort(Comparator.comparingDouble(ProximitySpeaker::distance));

        if (!muted && (selfSpeaking || loopbackEnabled || !list.isEmpty())) {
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
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.debug("[ObsidianVoice] action failed ({}): {}", query, t.getMessage());
            }
        });
    }

    private static void logMicStatusOnce(String status, String msg, boolean warn) {
        if (status.equals(lastLoggedMicStatus)) return;
        lastLoggedMicStatus = status;
        if (warn) {
            ObsidianSocialClient.LOGGER.warn("[ObsidianVoice] {}", msg);
        } else {
            ObsidianSocialClient.LOGGER.info("[ObsidianVoice] {}", msg);
        }
    }

    private static void refreshAvailableMics() {
        List<String> found = new ArrayList<>();
        try {
            for (Mixer.Info mi : AudioSystem.getMixerInfo()) {
                String name = mi.getName() != null ? mi.getName().trim() : "";
                if (name.isEmpty()) continue;
                if (name.toLowerCase(Locale.ROOT).startsWith("port ")) continue;
                try {
                    Mixer m = AudioSystem.getMixer(mi);
                    boolean supportsCapture = false;
                    for (AudioFormat fmt : MIC_CANDIDATES) {
                        if (m.isLineSupported(new DataLine.Info(TargetDataLine.class, fmt))) {
                            supportsCapture = true;
                            break;
                        }
                    }
                    if (supportsCapture && !found.contains(name)) {
                        found.add(name);
                    }
                } catch (Throwable ignored) {}
            }
        } catch (Throwable t) {
            ObsidianSocialClient.LOGGER.warn("[ObsidianVoice] Impossibile enumerare microfoni: {}", t.getMessage());
        }
        availableMics = Collections.unmodifiableList(found);
    }

    private record OpenMic(TargetDataLine line, AudioFormat format, int inFrames, String name) {}
    private record OpenSpeaker(SourceDataLine line, AudioFormat format) {}

    private static OpenMic tryOpenMicFromMixer(Mixer mixer, String name) {
        for (AudioFormat fmt : MIC_CANDIDATES) {
            try {
                DataLine.Info info = new DataLine.Info(TargetDataLine.class, fmt);
                if (!mixer.isLineSupported(info)) continue;
                TargetDataLine line = (TargetDataLine) mixer.getLine(info);
                int inFrames = Math.max(1, Math.round(fmt.getSampleRate() * (FRAME_MS / 1000.0f)));
                int bytesPerFrame = fmt.getChannels() * 2;
                line.open(fmt, inFrames * bytesPerFrame * 4);
                line.start();
                return new OpenMic(line, fmt, inFrames, name);
            } catch (Throwable ignored) {
                // try next candidate format
            }
        }
        return null;
    }

    private static OpenMic openBestMic(String preferred) {
        refreshAvailableMics();

        // 1. User-selected specific capture mixer
        if (preferred != null && !preferred.isBlank() && !"default".equalsIgnoreCase(preferred)) {
            for (Mixer.Info mi : AudioSystem.getMixerInfo()) {
                String name = mi.getName() != null ? mi.getName().trim() : "";
                if (name.toLowerCase(Locale.ROOT).startsWith("port ")) continue;
                if (name.equalsIgnoreCase(preferred) || name.toLowerCase(Locale.ROOT).contains(preferred.toLowerCase(Locale.ROOT))) {
                    try {
                        OpenMic om = tryOpenMicFromMixer(AudioSystem.getMixer(mi), name);
                        if (om != null) {
                            activeMicName = om.name;
                            micStatus = "ok";
                            logMicStatusOnce("ok:" + om.name, "Mic aperto (scelto): " + om.name + " (" + (int) om.format.getSampleRate() + "Hz " + om.format.getChannels() + "ch)", false);
                            return om;
                        }
                    } catch (Throwable ignored) {}
                }
            }
        }

        // 2. Try real hardware-named mixers first (avoids silent virtual capture drivers on Windows)
        List<Mixer.Info> mixers = new ArrayList<>();
        for (Mixer.Info mi : AudioSystem.getMixerInfo()) {
            String name = mi.getName() != null ? mi.getName().trim() : "";
            if (name.isEmpty() || name.toLowerCase(Locale.ROOT).startsWith("port ")) continue;
            mixers.add(mi);
        }
        mixers.sort((a, b) -> Integer.compare(micPriorityScore(b.getName()), micPriorityScore(a.getName())));

        for (Mixer.Info mi : mixers) {
            if (micPriorityScore(mi.getName()) <= 0) continue;
            try {
                OpenMic om = tryOpenMicFromMixer(AudioSystem.getMixer(mi), mi.getName().trim());
                if (om != null) {
                    activeMicName = om.name;
                    micStatus = "ok";
                    logMicStatusOnce("ok:" + om.name, "Mic aperto: " + om.name + " (" + (int) om.format.getSampleRate() + "Hz " + om.format.getChannels() + "ch)", false);
                    return om;
                }
            } catch (Throwable ignored) {}
        }

        // 3. Fallback to system default TargetDataLine
        for (AudioFormat fmt : MIC_CANDIDATES) {
            try {
                DataLine.Info info = new DataLine.Info(TargetDataLine.class, fmt);
                if (!AudioSystem.isLineSupported(info)) continue;
                TargetDataLine line = (TargetDataLine) AudioSystem.getLine(info);
                int inFrames = Math.max(1, Math.round(fmt.getSampleRate() * (FRAME_MS / 1000.0f)));
                int bytesPerFrame = fmt.getChannels() * 2;
                line.open(fmt, inFrames * bytesPerFrame * 4);
                line.start();
                activeMicName = "default";
                micStatus = "ok";
                logMicStatusOnce("ok:default", "Mic aperto (default): " + (int) fmt.getSampleRate() + "Hz " + fmt.getChannels() + "ch", false);
                return new OpenMic(line, fmt, inFrames, "default");
            } catch (Throwable ignored) {}
        }

        // 4. Last fallback: any remaining non-port mixer
        for (Mixer.Info mi : mixers) {
            try {
                OpenMic om = tryOpenMicFromMixer(AudioSystem.getMixer(mi), mi.getName().trim());
                if (om != null) {
                    activeMicName = om.name;
                    micStatus = "ok";
                    logMicStatusOnce("ok:" + om.name, "Mic aperto (fallback): " + om.name + " (" + (int) om.format.getSampleRate() + "Hz " + om.format.getChannels() + "ch)", false);
                    return om;
                }
            } catch (Throwable ignored) {}
        }

        micStatus = "no-mic";
        logMicStatusOnce("no-mic", "Nessun microfono compatibile trovato (mixer disponibili: " + availableMics.size() + ")", true);
        return null;
    }

    private static int micPriorityScore(String name) {
        if (name == null) return 0;
        String low = name.toLowerCase(Locale.ROOT);
        if (low.contains("primary sound capture") || low.contains("driver primario")) return 0;
        int score = 0;
        if (low.contains("headset") || low.contains("cuffie") || low.contains("usb")) score += 4;
        if (low.contains("micro") || low.contains("array") || low.contains("gruppo")) score += 3;
        if (low.contains("realtek") || low.contains("intel") || low.contains("input")) score += 1;
        return score;
    }

    private static OpenSpeaker openBestSpeaker() {
        for (AudioFormat fmt : SPK_CANDIDATES) {
            try {
                DataLine.Info info = new DataLine.Info(SourceDataLine.class, fmt);
                if (!AudioSystem.isLineSupported(info)) continue;
                SourceDataLine line = (SourceDataLine) AudioSystem.getLine(info);
                int outFrames = Math.max(1, Math.round(fmt.getSampleRate() * (FRAME_MS / 1000.0f)));
                line.open(fmt, outFrames * 4 * 8);
                line.start();
                ObsidianSocialClient.LOGGER.info("[ObsidianVoice] Speaker aperto: {}Hz stereo", (int) fmt.getSampleRate());
                return new OpenSpeaker(line, fmt);
            } catch (Throwable ignored) {}
        }
        ObsidianSocialClient.LOGGER.warn("[ObsidianVoice] Nessun dispositivo audio di uscita compatibile");
        return null;
    }

    private static void closeMicQuietly(OpenMic om) {
        if (om == null) return;
        try {
            om.line.stop();
            om.line.close();
        } catch (Throwable ignored) {}
    }

    private static void enqueueFrame(String key, QueuedFrame frame) {
        ArrayDeque<QueuedFrame> q = PLAYBACK_QUEUES.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (q) {
            while (q.size() >= MAX_QUEUE_PER_SPEAKER) {
                q.pollFirst();
            }
            q.addLast(frame);
        }
        synchronized (PLAY_LOCK) {
            PLAY_LOCK.notifyAll();
        }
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
                        && voiceEnabled && !muted && (!pushToTalk || pttHeld || loopbackEnabled);

                if (!shouldListen) {
                    selfSpeaking = false;
                    if (mic != null && (forceMicReopen || System.currentTimeMillis() - lastMicActiveMs > MIC_IDLE_CLOSE_MS)) {
                        closeMicQuietly(mic);
                        mic = null;
                        forceMicReopen = false;
                    }
                    Thread.sleep(pushToTalk ? 35L : 100L);
                    continue;
                }

                if (forceMicReopen && mic != null) {
                    closeMicQuietly(mic);
                    mic = null;
                    forceMicReopen = false;
                }

                if (mic == null || !mic.line.isOpen()) {
                    mic = openBestMic(preferredInputDevice);
                    if (mic == null) {
                        Thread.sleep(3500L);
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
                if (rms > vadThreshold) {
                    lastVoiceDetectedMs = now;
                }
                boolean speakingNow = loopbackEnabled || (pushToTalk && pttHeld) || (now - lastVoiceDetectedMs < VAD_HANGOVER_MS);
                selfSpeaking = speakingNow;
                selfLevel = selfLevel * 0.35f + rms * 0.65f;

                if (loopbackEnabled) {
                    byte[] copy = ulawBuf.clone();
                    enqueueFrame(SELF_LOOPBACK_ID, new QueuedFrame(SELF_LOOPBACK_ID, 0, 0, 0, resolveDim(mc), copy, true));
                    continue;
                }

                if (speakingNow && TX_IN_FLIGHT.compareAndSet(false, true)) {
                    String selfName = mc.player.getGameProfile() != null ? mc.player.getGameProfile().name() : "";
                    String serverKey = resolveServerKey(mc);
                    double px = mc.player.getX();
                    double py = mc.player.getY();
                    double pz = mc.player.getZ();
                    String dim = resolveDim(mc);
                    String b64 = Base64.getEncoder().encodeToString(ulawBuf);
                    TX_SENDER.execute(() -> {
                        try {
                            JsonObject body = new JsonObject();
                            if (!selfName.isBlank()) body.addProperty("from", selfName);
                            body.addProperty("server", serverKey);
                            body.addProperty("x", px);
                            body.addProperty("y", py);
                            body.addProperty("z", pz);
                            body.addProperty("dim", dim);
                            body.addProperty("rms", rms);
                            body.addProperty("speaking", true);
                            body.addProperty("b64", b64);

                            HttpRequest req = HttpRequest.newBuilder()
                                    .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/voice/tx"))
                                    .header("Content-Type", "application/json")
                                    .timeout(Duration.ofSeconds(2))
                                    .POST(HttpRequest.BodyPublishers.ofString(GSON.toJson(body)))
                                    .build();
                            HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                            if (resp.statusCode() == 200 && resp.body() != null) {
                                JsonObject o = GSON.fromJson(resp.body(), JsonObject.class);
                                if (o != null && o.has("connected")) {
                                    mqttConnected = o.get("connected").getAsBoolean();
                                }
                            }
                        } catch (Throwable t) {
                            ObsidianSocialClient.LOGGER.debug("[ObsidianVoice] TX HTTP error: {}", t.getMessage());
                        } finally {
                            TX_IN_FLIGHT.set(false);
                        }
                    });
                }
            } catch (Throwable t) {
                selfSpeaking = false;
                micStatus = "error";
                logMicStatusOnce("err:" + t.getClass().getSimpleName(), "Errore cattura microfono: " + t.getMessage(), true);
                closeMicQuietly(mic);
                mic = null;
                try { Thread.sleep(1500L); } catch (InterruptedException ie) { break; }
            }
        }
    }

    private static void pushTelemetryIfDue() {
        long now = System.currentTimeMillis();
        boolean micsChanged = !availableMics.equals(lastSentMics);
        if (!micsChanged && now - lastTelemetryMs < 1500L) return;
        lastTelemetryMs = now;
        lastSentMics = availableMics;

        try {
            JsonObject body = new JsonObject();
            body.addProperty("micStatus", micStatus);
            body.addProperty("micName", activeMicName);
            JsonArray arr = new JsonArray();
            for (String m : availableMics) arr.add(m);
            body.add("availableMics", arr);
            body.addProperty("micLevel", Math.round(selfLevel * 1000.0f) / 1000.0f);
            body.addProperty("loopback", loopbackEnabled);

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/voice/telemetry"))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(2))
                    .POST(HttpRequest.BodyPublishers.ofString(GSON.toJson(body)))
                    .build();
            HTTP.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Throwable ignored) {}
    }

    private static void runReceiveLoop() {
        while (true) {
            try {
                pushTelemetryIfDue();

                Minecraft mc = Minecraft.getInstance();
                if (mc == null || mc.player == null || mc.level == null) {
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
                    Thread.sleep(350L);
                    continue;
                }

                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) {
                    Thread.sleep(250L);
                    continue;
                }

                long now = System.currentTimeMillis();
                if (root.has("connected") && !root.get("connected").isJsonNull()) {
                    mqttConnected = root.get("connected").getAsBoolean();
                }
                if (root.has("channel") && !root.get("channel").isJsonNull()) {
                    activeChannel = root.get("channel").getAsString();
                }
                if (root.has("nextSeq") && !root.get("nextSeq").isJsonNull()) {
                    long nextSeq = root.get("nextSeq").getAsLong();
                    if (nextSeq < lastRxSeq) {
                        ObsidianSocialClient.LOGGER.info("[ObsidianVoice] RX sequence reset {} -> {} (Electron restart)", lastRxSeq, nextSeq);
                    }
                    lastRxSeq = nextSeq;
                }
                if (root.has("settings") && root.get("settings").isJsonObject()) {
                    JsonObject st = root.getAsJsonObject("settings");
                    if (now - lastLocalControlMs > 1800L) {
                        if (st.has("enabled")) voiceEnabled = st.get("enabled").getAsBoolean();
                        if (st.has("muted")) muted = st.get("muted").getAsBoolean();
                        if (st.has("pushToTalk")) pushToTalk = st.get("pushToTalk").getAsBoolean();
                        if (st.has("partyGlobalVoice")) partyGlobalVoice = st.get("partyGlobalVoice").getAsBoolean();
                        if (st.has("loopback")) {
                            boolean lb = st.get("loopback").getAsBoolean();
                            if (lb != loopbackEnabled) {
                                loopbackEnabled = lb;
                                loopbackStartedAtMs = lb ? now : 0L;
                            }
                        }
                        if (st.has("inputDevice") && !st.get("inputDevice").isJsonNull()) {
                            String dev = st.get("inputDevice").getAsString().trim();
                            if (!dev.isEmpty() && !dev.equalsIgnoreCase(preferredInputDevice)) {
                                preferredInputDevice = dev;
                                forceMicReopen = true;
                            }
                        }
                    }
                    if (st.has("volume")) volume = st.get("volume").getAsFloat();
                    if (st.has("maxRange")) maxRange = st.get("maxRange").getAsFloat();
                    if (st.has("vadThreshold")) vadThreshold = Math.max(0.008f, Math.min(0.25f, st.get("vadThreshold").getAsFloat()));
                }

                if (!voiceEnabled) {
                    PLAYBACK_QUEUES.clear();
                    Thread.sleep(450L);
                    continue;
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

                        enqueueFrame(from.toLowerCase(Locale.ROOT), new QueuedFrame(from, sx, sy, sz, dim, ulaw, false));
                        gotFrames = true;
                    }
                }

                if (gotFrames || hasActiveSpeakers) {
                    lastRemoteActivityMs = now;
                }

                boolean recentlyActive = (System.currentTimeMillis() - lastRemoteActivityMs < 4000L)
                        || !PLAYBACK_QUEUES.isEmpty();
                boolean multiplayerOrParty = !"singleplayer".equals(serverKey) || ObsidianPartyManager.isInParty();
                long sleepMs = recentlyActive ? 50L : (multiplayerOrParty ? 250L : 1200L);
                Thread.sleep(sleepMs);
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.debug("[ObsidianVoice] RX loop error: {}", t.getMessage());
                try { Thread.sleep(350L); } catch (InterruptedException ie) { break; }
            }
        }
    }

    private static void runPlaybackLoop() {
        OpenSpeaker speaker = null;
        float[] mixL = new float[FRAME_SAMPLES];
        float[] mixR = new float[FRAME_SAMPLES];
        byte[] outStereo = new byte[0];

        while (true) {
            try {
                if (PLAYBACK_QUEUES.isEmpty()) {
                    synchronized (PLAY_LOCK) {
                        PLAY_LOCK.wait(60L);
                    }
                    continue;
                }

                Minecraft mc = Minecraft.getInstance();
                if (mc == null || mc.player == null || mc.level == null || !voiceEnabled) {
                    PLAYBACK_QUEUES.clear();
                    Thread.sleep(200L);
                    continue;
                }

                if (speaker == null || !speaker.line.isOpen()) {
                    speaker = openBestSpeaker();
                    if (speaker == null) {
                        PLAYBACK_QUEUES.clear();
                        Thread.sleep(3000L);
                        continue;
                    }
                    int outFrames = Math.max(1, Math.round(speaker.format.getSampleRate() * (FRAME_MS / 1000.0f)));
                    outStereo = new byte[outFrames * 4];
                }

                double px = mc.player.getX();
                double py = mc.player.getY();
                double pz = mc.player.getZ();
                double yawRad = Math.toRadians(mc.player.getYRot());
                double rightX = Math.cos(yawRad);
                double rightZ = Math.sin(yawRad);
                String myDim = resolveDim(mc);

                int outFrames = outStereo.length / 4;
                double upRatio = (double) FRAME_SAMPLES / Math.max(1, outFrames);

                for (int i = 0; i < FRAME_SAMPLES; i++) {
                    mixL[i] = 0.0f;
                    mixR[i] = 0.0f;
                }
                boolean anyAudible = false;

                for (Map.Entry<String, ArrayDeque<QueuedFrame>> e : PLAYBACK_QUEUES.entrySet()) {
                    ArrayDeque<QueuedFrame> q = e.getValue();
                    QueuedFrame qf;
                    synchronized (q) {
                        qf = q.pollFirst();
                    }
                    if (qf == null) {
                        PLAYBACK_QUEUES.remove(e.getKey(), q);
                        continue;
                    }

                    float gainL;
                    float gainR;
                    if (qf.loopback) {
                        float lg = Math.min(1.0f, 0.80f * volume);
                        gainL = lg;
                        gainR = lg;
                    } else {
                        boolean isParty = ObsidianPartyManager.isMember(qf.from);
                        double sx = qf.x, sy = qf.y, sz = qf.z;
                        for (Player p : mc.level.players()) {
                            if (p.getGameProfile() != null && p.getGameProfile().name().equalsIgnoreCase(qf.from)) {
                                sx = p.getX();
                                sy = p.getY();
                                sz = p.getZ();
                                break;
                            }
                        }
                        boolean sameDim = qf.dim.equalsIgnoreCase(myDim);
                        double dx = sx - px;
                        double dy = sy - py;
                        double dz = sz - pz;
                        double dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

                        if (sameDim && dist <= maxRange) {
                            double att = Math.pow(Math.max(0.0, 1.0 - dist / maxRange), 1.35) * volume;
                            if (att < 0.01 && !(partyGlobalVoice && isParty)) continue;
                            if (partyGlobalVoice && isParty && att < 0.50 * volume) {
                                att = 0.50 * volume;
                            }
                            double horizLen = Math.max(0.001, Math.hypot(dx, dz));
                            double pan = Math.max(-1.0, Math.min(1.0, (dx * rightX + dz * rightZ) / horizLen));
                            gainL = (float) (att * Math.min(1.0, 1.0 - pan * 0.55));
                            gainR = (float) (att * Math.min(1.0, 1.0 + pan * 0.55));
                        } else if (partyGlobalVoice && isParty) {
                            float pg = 0.50f * volume;
                            gainL = pg;
                            gainR = pg;
                        } else {
                            continue;
                        }
                    }

                    int len = Math.min(FRAME_SAMPLES, qf.ulaw.length);
                    for (int i = 0; i < len; i++) {
                        float s = ulawToLinear(qf.ulaw[i]) / 32768.0f;
                        mixL[i] += s * gainL;
                        mixR[i] += s * gainR;
                    }
                    anyAudible = true;
                }

                if (!anyAudible) {
                    Thread.sleep(20L);
                    continue;
                }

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
            } catch (InterruptedException ie) {
                break;
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.debug("[ObsidianVoice] PLAY error: {}", t.getMessage());
                if (speaker != null) {
                    try { speaker.line.stop(); speaker.line.close(); } catch (Throwable ignored) {}
                    speaker = null;
                }
                try { Thread.sleep(250L); } catch (InterruptedException ie) { break; }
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
