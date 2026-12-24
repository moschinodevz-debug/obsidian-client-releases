package com.obsidian.social.net;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.reflect.TypeToken;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.auth.ObsidianSpSessionManager;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianTitleScreen;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.DisconnectionDetails;
import net.minecraft.network.chat.contents.TranslatableContents;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure reflection bridge to ViaFabricPlus (zero compile-time dependency).
 * Automatically detects outdated_client / outdated_server disconnects on major public networks
 * (PikaNetwork, Jartex, BlocksMC, UniversoCraft, 2b2t, MCC Island, etc.), picks the highest
 * compatible protocol version, persists it per server in config/obsidian/server-protocols.json,
 * and reconnects smoothly after a 1500ms anti-ratelimit delay.
 */
public final class ObsidianAutoProtocolManager {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Type MAP_TYPE = new TypeToken<LinkedHashMap<String, String>>() {}.getType();
    private static final Pattern VERSION_TOKEN_PATTERN = Pattern.compile("\\b(26\\.\\d+(?:\\.\\d+)?|1\\.\\d+(?:\\.\\d+)?)\\b");
    private static final String[] FALLBACK_LADDER = {
            "26.4", "26.3", "1.21.11", "1.21.4", "1.20.4", "1.8.x"
    };
    private static final int MAX_RETRIES = 4;
    private static final long RECONNECT_DELAY_MS = 1500L;

    private static volatile boolean viaChecked = false;
    private static volatile boolean viaAvailable = false;
    private static volatile Object protocolTranslationObj = null;
    private static volatile Object nativeVersionObj = null;
    private static volatile Method mTargetVersion = null;
    private static volatile Method mSetTargetVersion = null;
    private static volatile Method mServerVersion = null;
    private static volatile Method mSetServerVersion = null;
    private static volatile Method mPvGetClosest = null;
    private static volatile Method mPvGetProtocol = null;
    private static volatile Method mPvIsRegistered = null;
    private static volatile Method mPvGetName = null;
    private static volatile Method mPvGetVersion = null;

    private static volatile Screen lastParent = null;
    private static volatile ServerAddress lastAddress = null;
    private static volatile ServerData lastServerData = null;
    private static volatile String lastHostKey = "";
    private static volatile String activeRetryHost = "";
    private static volatile int retryCount = 0;
    private static volatile Object lastAppliedByObsidian = null;
    private static final Set<String> triedVersionsForHost = new HashSet<>();
    private static Map<String, String> savedProtocols = null;

    private ObsidianAutoProtocolManager() {}

    public static boolean isViaAvailable() {
        ensureViaResolved();
        return viaAvailable;
    }

    private static void ensureViaResolved() {
        if (viaChecked) return;
        synchronized (ObsidianAutoProtocolManager.class) {
            if (viaChecked) return;
            viaChecked = true;
            try {
                Class<?> vfpClass = Class.forName("com.viaversion.viafabricplus.ViaFabricPlus");
                Method apiMethod = vfpClass.getMethod("api");
                Object api = apiMethod.invoke(null);
                if (api == null) return;

                Method ptMethod = api.getClass().getMethod("protocolTranslation");
                Object pt = ptMethod.invoke(api);
                if (pt == null) return;

                Class<?> pvClass = Class.forName("com.viaversion.viaversion.api.protocol.version.ProtocolVersion");
                Class<?> ptIface = Class.forName("com.viaversion.viafabricplus.api.protocoltranslator.ProtocolTranslation");

                Method targetVer = ptIface.getMethod("targetVersion");
                Method setTargetVer = ptIface.getMethod("setTargetVersion", pvClass, boolean.class);
                Method serverVer = ptIface.getMethod("serverVersion", ServerData.class);
                Method setServerVer = ptIface.getMethod("setServerVersion", ServerData.class, pvClass);

                Method getClosest = pvClass.getMethod("getClosest", String.class);
                Method getProtocol = pvClass.getMethod("getProtocol", int.class);
                Method isRegistered = pvClass.getMethod("isRegistered", int.class);
                Method getName = pvClass.getMethod("getName");
                Method getVersion = pvClass.getMethod("getVersion");

                Object nativePv = null;
                try {
                    Class<?> implClass = Class.forName("com.viaversion.viafabricplus.protocoltranslator.ProtocolTranslationImpl");
                    Field nf = implClass.getField("NATIVE_VERSION");
                    nativePv = nf.get(null);
                } catch (Throwable ignored) {}
                if (nativePv == null) {
                    nativePv = getClosest.invoke(null, "26.4.1");
                }

                protocolTranslationObj = pt;
                nativeVersionObj = nativePv;
                mTargetVersion = targetVer;
                mSetTargetVersion = setTargetVer;
                mServerVersion = serverVer;
                mSetServerVersion = setServerVer;
                mPvGetClosest = getClosest;
                mPvGetProtocol = getProtocol;
                mPvIsRegistered = isRegistered;
                mPvGetName = getName;
                mPvGetVersion = getVersion;
                viaAvailable = true;
                ObsidianSocialClient.LOGGER.info(
                        "[ObsidianSocial] ViaFabricPlus auto-protocol bridge ready (native={})",
                        pvName(nativePv)
                );
            } catch (Throwable t) {
                viaAvailable = false;
                ObsidianSocialClient.LOGGER.info("[ObsidianSocial] ViaFabricPlus not present or unavailable: {}", t.getMessage());
            }
        }
    }

    public static void onBeforeServerConnect(Minecraft mc, Screen parent, ServerAddress addr, ServerData data) {
        lastParent = parent;
        lastAddress = addr;
        lastServerData = data;
        lastHostKey = ObsidianSpSessionManager.normalizeHostKey(addr, data);

        if (!isViaAvailable()) return;

        try {
            if (lastHostKey.isEmpty()) {
                // Local / LAN / Host World always uses native protocol
                setServerVersionSafe(data, null);
                setTargetVersionSafe(nativeVersionObj, false);
                lastAppliedByObsidian = nativeVersionObj;
                return;
            }

            if (!lastHostKey.equals(activeRetryHost)) {
                synchronized (triedVersionsForHost) {
                    triedVersionsForHost.clear();
                }
                retryCount = 0;
                activeRetryHost = lastHostKey;
            }

            Object currentServerVer = serverVersionSafe(data);
            if (currentServerVer != null && !samePv(currentServerVer, lastAppliedByObsidian)) {
                // Respect manual per-server override configured by user inside ViaFabricPlus UI
                return;
            }

            String savedName = getSavedProtocol(lastHostKey);
            if (savedName != null && !savedName.isBlank()) {
                Object savedPv = resolveClosestSafe(savedName);
                if (savedPv != null) {
                    setServerVersionSafe(data, savedPv);
                    setTargetVersionSafe(savedPv, true);
                    lastAppliedByObsidian = savedPv;
                    ObsidianSocialClient.LOGGER.info(
                            "[ObsidianSocial] Applying saved protocol {} for {}",
                            pvName(savedPv),
                            lastHostKey
                    );
                    return;
                }
            }

            setServerVersionSafe(data, null);
            setTargetVersionSafe(nativeVersionObj, false);
            lastAppliedByObsidian = nativeVersionObj;
        } catch (Throwable t) {
            ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Auto-protocol prepare failed: {}", t.getMessage());
        }
    }

    public static void onJoinedSuccessfully() {
        retryCount = 0;
        synchronized (triedVersionsForHost) {
            triedVersionsForHost.clear();
        }
    }

    public static boolean isVersionMismatchDisconnect(DisconnectionDetails details) {
        if (details == null || details.reason() == null) return false;
        if (details.reason().getContents() instanceof TranslatableContents tc) {
            String key = tc.getKey();
            if (key != null) {
                String kLow = key.toLowerCase(Locale.ROOT);
                if (kLow.contains("outdated_client") || kLow.contains("outdated_server") || kLow.contains("outdated")) {
                    return true;
                }
            }
        }
        String msg = details.reason().getString();
        if (msg == null || msg.isBlank()) return false;
        String low = msg.toLowerCase(Locale.ROOT);
        return low.contains("outdated server")
                || low.contains("outdated client")
                || low.contains("unsupported version")
                || low.contains("incompatible version")
                || low.contains("versione non supportata")
                || low.contains("server obsoleto")
                || low.contains("client obsoleto")
                || low.contains("i'm still on")
                || low.contains("im still on")
                || low.contains("versiones")
                || low.contains("only supports")
                || low.contains("please use minecraft")
                || low.contains("use minecraft 1.")
                || low.contains("1.7.2-26.")
                || low.contains("1.8-26.");
    }

    public static boolean tryAutoReconnectWithCompatibleVersion(
            Minecraft mc,
            Screen parent,
            DisconnectionDetails details
    ) {
        if (mc == null || !isViaAvailable() || lastAddress == null || lastServerData == null) return false;
        if (lastHostKey.isEmpty() || retryCount >= MAX_RETRIES) return false;
        if (!isVersionMismatchDisconnect(details)) return false;

        int nativeNum = pvVersion(nativeVersionObj);
        Object currentPv = targetVersionSafe();
        String currentName = pvName(currentPv);
        synchronized (triedVersionsForHost) {
            if (!currentName.isEmpty()) triedVersionsForHost.add(currentName);
            String nativeName = pvName(nativeVersionObj);
            if (!nativeName.isEmpty()) triedVersionsForHost.add(nativeName);
        }

        String disconnectMsg = details != null && details.reason() != null ? details.reason().getString() : "";
        int serverAdvertisedProto = lastServerData.protocol;
        Object candidate = pickNextCompatibleVersion(disconnectMsg, serverAdvertisedProto, nativeNum);
        if (candidate == null) return false;

        String candidateName = pvName(candidate);
        if (candidateName.isEmpty()) return false;

        synchronized (triedVersionsForHost) {
            triedVersionsForHost.add(candidateName);
        }
        retryCount++;
        saveServerProtocol(lastHostKey, candidateName);
        setServerVersionSafe(lastServerData, candidate);
        setTargetVersionSafe(candidate, true);
        lastAppliedByObsidian = candidate;

        ObsidianSocialClient.LOGGER.info(
                "[ObsidianSocial] Auto-protocol switching {} -> {} (attempt #{}/{})",
                lastHostKey, candidateName, retryCount, MAX_RETRIES
        );
        ObsidianDynamicIsland.pushQuickNotice(
                "Compatibilita Server",
                lastHostKey + " -> " + candidateName + " (riconnessione...)",
                0xA855F7,
                4000L
        );

        final Screen targetParent = parent != null ? parent : (lastParent != null ? lastParent : new ObsidianTitleScreen());
        final ServerAddress addr = lastAddress;
        final ServerData data = lastServerData;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                Thread.sleep(RECONNECT_DELAY_MS);
            } catch (InterruptedException ignored) {
                return;
            }
            mc.execute(() -> {
                try {
                    ConnectScreen.startConnecting(targetParent, mc, addr, data, false, null);
                } catch (Throwable t) {
                    ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Auto-protocol reconnect failed: {}", t.getMessage());
                }
            });
        });
        return true;
    }

    /**
     * Exposed package/publicly for automated verification tests.
     */
    public static Object pickNextCompatibleVersion(String disconnectMsg, int serverAdvertisedProto, int nativeNum) {
        if (!isViaAvailable()) return null;

        // 1) Parse explicit version tokens from server disconnect message; pick highest strictly older than nativeNum
        if (disconnectMsg != null && !disconnectMsg.isBlank()) {
            Matcher m = VERSION_TOKEN_PATTERN.matcher(disconnectMsg);
            List<Object> parsed = new ArrayList<>();
            while (m.find()) {
                String tok = m.group(1);
                Object pv = resolveClosestSafe(tok);
                if (pv != null) {
                    int num = pvVersion(pv);
                    if (num > 0 && num < nativeNum) {
                        parsed.add(pv);
                    }
                }
            }
            parsed.sort(Comparator.comparingInt(ObsidianAutoProtocolManager::pvVersion).reversed());
            for (Object pv : parsed) {
                if (!isAlreadyTried(pvName(pv))) {
                    return pv;
                }
            }
        }

        // 2) Server SLP advertised protocol number strictly lower than nativeNum (catches BlocksMC 778, UniversoCraft 778, MCCI 774)
        if (serverAdvertisedProto > 0 && serverAdvertisedProto < nativeNum && isRegisteredSafe(serverAdvertisedProto)) {
            Object pv = getProtocolSafe(serverAdvertisedProto);
            if (pv != null && !isAlreadyTried(pvName(pv))) {
                return pv;
            }
        }

        // 3) Fallback ladder
        for (String name : FALLBACK_LADDER) {
            Object pv = resolveClosestSafe(name);
            if (pv != null) {
                int num = pvVersion(pv);
                if (num > 0 && num < nativeNum && !isAlreadyTried(pvName(pv))) {
                    return pv;
                }
            }
        }
        return null;
    }

    private static boolean isAlreadyTried(String name) {
        if (name == null || name.isBlank()) return true;
        synchronized (triedVersionsForHost) {
            return triedVersionsForHost.contains(name);
        }
    }

    private static Object resolveClosestSafe(String versionName) {
        try {
            Object pv = mPvGetClosest != null ? mPvGetClosest.invoke(null, versionName) : null;
            if (pv != null && pvVersion(pv) > 0) return pv;
        } catch (Throwable ignored) {}
        return null;
    }

    private static boolean isRegisteredSafe(int proto) {
        try {
            return mPvIsRegistered != null && Boolean.TRUE.equals(mPvIsRegistered.invoke(null, proto));
        } catch (Throwable ignored) {
            return false;
        }
    }

    private static Object getProtocolSafe(int proto) {
        try {
            return mPvGetProtocol != null ? mPvGetProtocol.invoke(null, proto) : null;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static Object targetVersionSafe() {
        try {
            return mTargetVersion != null ? mTargetVersion.invoke(protocolTranslationObj) : null;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static void setTargetVersionSafe(Object pv, boolean revertOnDisconnect) {
        try {
            if (mSetTargetVersion != null && pv != null) {
                mSetTargetVersion.invoke(protocolTranslationObj, pv, revertOnDisconnect);
            }
        } catch (Throwable ignored) {}
    }

    private static Object serverVersionSafe(ServerData data) {
        try {
            return (mServerVersion != null && data != null) ? mServerVersion.invoke(protocolTranslationObj, data) : null;
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static void setServerVersionSafe(ServerData data, Object pv) {
        try {
            if (mSetServerVersion != null && data != null) {
                mSetServerVersion.invoke(protocolTranslationObj, data, pv);
            }
        } catch (Throwable ignored) {}
    }

    public static String pvName(Object pv) {
        try {
            if (pv != null && mPvGetName != null) {
                Object res = mPvGetName.invoke(pv);
                return res != null ? res.toString() : "";
            }
        } catch (Throwable ignored) {}
        return "";
    }

    public static int pvVersion(Object pv) {
        try {
            if (pv != null && mPvGetVersion != null) {
                Object res = mPvGetVersion.invoke(pv);
                if (res instanceof Integer i) return i;
            }
        } catch (Throwable ignored) {}
        return -1;
    }

    private static boolean samePv(Object a, Object b) {
        if (a == b) return true;
        if (a == null || b == null) return false;
        return pvVersion(a) == pvVersion(b) && pvName(a).equals(pvName(b));
    }

    private static Path getProtocolsFile() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("server-protocols.json");
    }

    private static synchronized void ensureLoaded() {
        if (savedProtocols != null) return;
        savedProtocols = new LinkedHashMap<>();
        try {
            Path p = getProtocolsFile();
            if (Files.exists(p)) {
                Map<String, String> loaded = GSON.fromJson(Files.readString(p, StandardCharsets.UTF_8), MAP_TYPE);
                if (loaded != null) {
                    savedProtocols.putAll(loaded);
                }
            }
        } catch (Throwable ignored) {}
    }

    public static synchronized String getSavedProtocol(String hostKey) {
        if (hostKey == null || hostKey.isBlank()) return null;
        ensureLoaded();
        return savedProtocols.get(hostKey.toLowerCase(Locale.ROOT));
    }

    public static synchronized void saveServerProtocol(String hostKey, String versionName) {
        if (hostKey == null || hostKey.isBlank() || versionName == null || versionName.isBlank()) return;
        ensureLoaded();
        savedProtocols.put(hostKey.toLowerCase(Locale.ROOT), versionName.trim());
        persistProtocols();
    }

    private static void persistProtocols() {
        try {
            Path p = getProtocolsFile();
            Files.createDirectories(p.getParent());
            Files.writeString(p, GSON.toJson(savedProtocols), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {}
    }
}
