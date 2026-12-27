package com.obsidian.lebas;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Builds a client resource pack that redirects the vanilla jukebox sound events
 * (minecraft:music_disc.*) to .ogg files supplied by the user in
 * config/obsidian/le-basi-discs/. No copyrighted audio is bundled with the mod.
 */
public final class LeBasiPack {
    private static final Logger LOGGER = LoggerFactory.getLogger("ObsidianLeBasi");

    public static final String PACK_ID = "file/obsidian-le-basi";
    public static final String PACK_FOLDER = "obsidian-le-basi";
    public static final String SOUND_FOLDER = "obsidian_le_basi";
    public static final String CONFIG_REL = "config/obsidian/le-basi-discs";

    /** Default 13 vanilla music discs, in slot order (01.ogg .. 13.ogg). */
    public static final List<String> DEFAULT_DISC_IDS = Collections.unmodifiableList(Arrays.asList(
        "13", "cat", "blocks", "chirp", "far", "mall", "mellohi",
        "stal", "strad", "ward", "11", "pigstep", "otherside"
    ));

    /** All vanilla jukebox songs available in Minecraft 26.4.x. */
    public static final Set<String> ALL_DISC_IDS = Collections.unmodifiableSet(new LinkedHashSet<>(Arrays.asList(
        "11", "13", "5", "blocks", "bounce", "cat", "chirp", "creator",
        "creator_music_box", "far", "flurry", "lava_chicken", "mall", "mellohi",
        "otherside", "pigstep", "precipice", "relic", "stal", "strad",
        "tears", "wait", "ward"
    )));

    private static int lastOverrideCount = 0;

    private LeBasiPack() {}

    public static synchronized int sync(Path gameDir) {
        Path configDir = gameDir.resolve(CONFIG_REL);
        Path packDir = gameDir.resolve("resourcepacks").resolve(PACK_FOLDER);
        Path soundsOut = packDir.resolve("assets/minecraft/sounds").resolve(SOUND_FOLDER);
        Path soundsJson = packDir.resolve("assets/minecraft/sounds.json");
        Path packMeta = packDir.resolve("pack.mcmeta");

        try {
            ensureConfigFiles(configDir);
            LeBasiMp3Converter.convertPending(configDir, LOGGER);

            Map<String, Path> mapping = collectMapping(configDir);
            if (mapping.isEmpty()) {
                deleteIfExists(soundsJson);
                deleteIfExists(packMeta);
                deleteDirectoryContents(soundsOut);
                lastOverrideCount = 0;
                LOGGER.info("[ObsidianLeBasi] Nessun file .ogg o .mp3 trovato in {} — dischi vanilla invariati.", configDir);
                return 0;
            }

            Files.createDirectories(soundsOut);
            deleteStaleOggs(soundsOut, mapping.keySet());

            StringBuilder json = new StringBuilder("{\n");
            int i = 0;
            for (Map.Entry<String, Path> entry : mapping.entrySet()) {
                String disc = entry.getKey();
                Path dest = soundsOut.resolve(disc + ".ogg");
                Files.copy(entry.getValue(), dest, StandardCopyOption.REPLACE_EXISTING);
                if (i++ > 0) json.append(",\n");
                json.append("  \"music_disc.").append(disc).append("\": {\"sounds\": [{\"name\": \"")
                    .append(SOUND_FOLDER).append('/').append(disc).append("\", \"stream\": true}]}");
            }
            json.append("\n}\n");
            Files.writeString(soundsJson, json.toString(), StandardCharsets.UTF_8);

            String meta = "{\n"
                + "  \"pack\": {\n"
                + "    \"pack_format\": 97,\n"
                + "    \"min_format\": 1,\n"
                + "    \"max_format\": 2147483647,\n"
                + "    \"description\": \"Obsidian — Tha Supreme: Le Basi (dischi)\"\n"
                + "  }\n"
                + "}\n";
            Files.writeString(packMeta, meta, StandardCharsets.UTF_8);

            lastOverrideCount = mapping.size();
            LOGGER.info("[ObsidianLeBasi] Attivi {} dischi sostituiti da {} ({})",
                mapping.size(), configDir, String.join(", ", mapping.keySet()));
            return mapping.size();
        } catch (IOException | RuntimeException e) {
            LOGGER.warn("[ObsidianLeBasi] Impossibile generare il pack dischi: {}", e.toString());
            return lastOverrideCount;
        }
    }

    public static synchronized int getOverrideCount() {
        return lastOverrideCount;
    }

    private static Map<String, Path> collectMapping(Path configDir) throws IOException {
        List<String> slots = readSlots(configDir.resolve("slots.txt"));
        Map<String, Path> result = new LinkedHashMap<>();

        for (int i = 0; i < slots.size(); i++) {
            Path ogg = configDir.resolve(String.format(Locale.ROOT, "%02d.ogg", i + 1));
            String disc = slots.get(i);
            if (isValidOgg(ogg) && ALL_DISC_IDS.contains(disc)) {
                result.put(disc, ogg);
            }
        }

        try (var stream = Files.list(configDir)) {
            for (Path file : stream.toList()) {
                String name = file.getFileName().toString();
                if (!name.endsWith(".ogg") || name.length() <= 4) continue;
                String disc = name.substring(0, name.length() - 4).toLowerCase(Locale.ROOT);
                if (!ALL_DISC_IDS.contains(disc) || !isValidOgg(file)) continue;
                result.put(disc, file);
            }
        }
        return result;
    }

    private static List<String> readSlots(Path slotsFile) throws IOException {
        if (!Files.isRegularFile(slotsFile)) return DEFAULT_DISC_IDS;
        List<String> slots = new ArrayList<>();
        for (String line : Files.readAllLines(slotsFile, StandardCharsets.UTF_8)) {
            String trimmed = line.trim();
            if (trimmed.isEmpty() || trimmed.startsWith("#")) continue;
            int eq = trimmed.indexOf('=');
            String disc = (eq >= 0 ? trimmed.substring(eq + 1) : trimmed).trim().toLowerCase(Locale.ROOT);
            if (ALL_DISC_IDS.contains(disc)) slots.add(disc);
        }
        return slots.isEmpty() ? DEFAULT_DISC_IDS : slots;
    }

    static boolean isValidOgg(Path file) {
        try {
            if (!Files.isRegularFile(file) || Files.size(file) < 256) return false;
            byte[] head = new byte[4];
            try (var in = Files.newInputStream(file)) {
                if (in.read(head) != 4) return false;
            }
            return head[0] == 'O' && head[1] == 'g' && head[2] == 'g' && head[3] == 'S';
        } catch (IOException e) {
            return false;
        }
    }

    private static void ensureConfigFiles(Path configDir) throws IOException {
        Files.createDirectories(configDir);
        Path readme = configDir.resolve("README.txt");
        String readmeText = buildReadme();
        if (!Files.exists(readme) || !readmeText.equals(Files.readString(readme, StandardCharsets.UTF_8))) {
            Files.writeString(readme, readmeText, StandardCharsets.UTF_8);
        }
        Path slots = configDir.resolve("slots.txt");
        if (!Files.exists(slots)) {
            StringBuilder sb = new StringBuilder();
            sb.append("# Mappa gli slot 01..13 ai dischi vanilla (modifica l'ordine se vuoi)\n");
            for (int i = 0; i < DEFAULT_DISC_IDS.size(); i++) {
                sb.append(String.format(Locale.ROOT, "%02d=%s%n", i + 1, DEFAULT_DISC_IDS.get(i)));
            }
            Files.writeString(slots, sb.toString(), StandardCharsets.UTF_8);
        }
    }

    private static void deleteStaleOggs(Path soundsOut, Set<String> keep) throws IOException {
        if (!Files.isDirectory(soundsOut)) return;
        Set<String> keepFiles = new HashSet<>();
        for (String disc : keep) keepFiles.add(disc + ".ogg");
        try (var stream = Files.list(soundsOut)) {
            for (Path file : stream.toList()) {
                String name = file.getFileName().toString();
                if (name.endsWith(".ogg") && !keepFiles.contains(name)) Files.deleteIfExists(file);
            }
        }
    }

    private static void deleteDirectoryContents(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return;
        try (var stream = Files.list(dir)) {
            for (Path file : stream.toList()) {
                if (Files.isDirectory(file)) deleteDirectoryContents(file);
                Files.deleteIfExists(file);
            }
        }
        Files.deleteIfExists(dir);
    }

    private static void deleteIfExists(Path file) throws IOException {
        Files.deleteIfExists(file);
    }

    private static String buildReadme() {
        StringBuilder sb = new StringBuilder();
        sb.append("OBSIDIAN — THA SUPREME: LE BASI (DISCHI MUSICALI)\n");
        sb.append("==================================================\n\n");
        sb.append("Metti qui i file .ogg OPPURE .mp3 delle tracce che vuoi ascoltare sui dischi musicali.\n");
        sb.append("I .mp3 vengono convertiti automaticamente in OGG Vorbis dal Launcher Obsidian\n");
        sb.append("(ffmpeg portatile scaricato una sola volta, solo se usi MP3) o premendo F9 in gioco.\n");
        sb.append("La mod crea automaticamente un resource pack in resourcepacks/obsidian-le-basi\n");
        sb.append("e lo attiva all'avvio; i dischi senza file restano originali.\n\n");
        sb.append("OPZIONE 1 — In ordine (13 slot di default):\n");
        sb.append("  01.ogg / 01.mp3, 02.ogg / 02.mp3, ... 13.ogg / 13.mp3\n\n");
        sb.append("OPZIONE 2 — Per nome disco (vale anche per gli altri 10 dischi 26.x):\n");
        for (String disc : ALL_DISC_IDS) sb.append("  ").append(disc).append(".ogg oppure ").append(disc).append(".mp3\n");
        sb.append("\nPuoi cambiare l'ordine degli slot nel file slots.txt (formato: 01=cat).\n");
        sb.append("Un file <nome_disco>.ogg/.mp3 ha priorita' sul corrispondente slot numerato.\n\n");
        sb.append("AGGIORNAMENTO A GIOCO IN CORSO:\n");
        sb.append("  Dopo aver aggiunto o sostituito degli .ogg/.mp3, premi F9 per convertire\n");
        sb.append("  gli MP3 e ricaricare i suoni (oppure riavvia il gioco).\n\n");
        sb.append("Formato audio finale: OGG Vorbis, stereo, 44100 Hz.\n");
        sb.append("I file audio non sono inclusi nella mod: aggiungi solo file che possiedi.\n");
        return sb.toString();
    }
}
