package com.obsidian.lebas;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

import org.slf4j.Logger;

/**
 * Optional local-only MP3 -> OGG Vorbis conversion for user-supplied "Le Basi" tracks.
 * Uses the portable ffmpeg.exe cached by the launcher (or ffmpeg on PATH); never bundles audio.
 */
public final class LeBasiMp3Converter {
    private LeBasiMp3Converter() {}

    public static boolean hasMp3Files(Path configDir) {
        try (Stream<Path> stream = Files.list(configDir)) {
            return stream.anyMatch(p -> Files.isRegularFile(p)
                    && p.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".mp3"));
        } catch (IOException e) {
            return false;
        }
    }

    /** Converts any .mp3 that has no fresh valid .ogg counterpart. Returns the number converted. */
    public static int convertPending(Path configDir, Logger logger) {
        List<Path> mp3s = new ArrayList<>();
        try (Stream<Path> stream = Files.list(configDir)) {
            for (Path file : stream.toList()) {
                if (!Files.isRegularFile(file)) continue;
                String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
                if (name.endsWith(".mp3")) mp3s.add(file);
            }
        } catch (IOException e) {
            logger.warn("[ObsidianLeBasi] Impossibile elencare i file MP3: {}", e.toString());
            return 0;
        }
        if (mp3s.isEmpty()) return 0;

        List<Path> pending = new ArrayList<>();
        for (Path mp3 : mp3s) {
            Path ogg = oggFor(mp3);
            if (!LeBasiPack.isValidOgg(ogg) || isNewer(mp3, ogg)) pending.add(mp3);
        }
        if (pending.isEmpty()) return 0;

        String ffmpeg = findFfmpeg();
        if (ffmpeg == null) {
            logger.warn(
                "[ObsidianLeBasi] Trovati {} file .mp3 ma ffmpeg non e' disponibile: " +
                "avvia il gioco dal Launcher Obsidian (scarica ffmpeg portatile una sola volta) " +
                "oppure installa ffmpeg nel PATH.", pending.size());
            return 0;
        }

        int converted = 0;
        for (Path mp3 : pending) {
            if (convertOne(ffmpeg, mp3, oggFor(mp3), logger)) converted++;
        }
        if (converted > 0) {
            logger.info("[ObsidianLeBasi] Convertiti {} file MP3 in OGG Vorbis in {}", converted, configDir);
        }
        return converted;
    }

    private static Path oggFor(Path mp3) {
        String name = mp3.getFileName().toString();
        return mp3.resolveSibling(name.substring(0, name.length() - 4) + ".ogg");
    }

    private static boolean isNewer(Path mp3, Path ogg) {
        try {
            return Files.getLastModifiedTime(mp3).toMillis() > Files.getLastModifiedTime(ogg).toMillis() + 1000;
        } catch (IOException e) {
            return false;
        }
    }

    private static String findFfmpeg() {
        String local = System.getenv("LOCALAPPDATA");
        if (local != null && !local.isBlank()) {
            Path cached = Path.of(local, "obsidian-client", "ffmpeg", "ffmpeg.exe");
            if (Files.isRegularFile(cached)) return cached.toString();
        }
        String appData = System.getenv("APPDATA");
        if (appData != null && !appData.isBlank()) {
            Path cached = Path.of(appData, "obsidian-client", "ffmpeg", "ffmpeg.exe");
            if (Files.isRegularFile(cached)) return cached.toString();
        }
        try {
            Process probe = new ProcessBuilder("ffmpeg", "-version")
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            if (probe.waitFor(5, TimeUnit.SECONDS) && probe.exitValue() == 0) return "ffmpeg";
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
        }
        return null;
    }

    private static boolean convertOne(String ffmpeg, Path mp3, Path ogg, Logger logger) {
        Path tmp = mp3.resolveSibling(mp3.getFileName() + ".tmp-" + ProcessHandle.current().pid() + ".ogg");
        try {
            ProcessBuilder pb = new ProcessBuilder(
                    ffmpeg,
                    "-y", "-hide_banner", "-loglevel", "error",
                    "-i", mp3.toString(),
                    "-vn", "-c:a", "libvorbis", "-q:a", "4", "-ar", "44100", "-ac", "2",
                    tmp.toString());
            pb.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            pb.redirectError(ProcessBuilder.Redirect.DISCARD);
            Process p = pb.start();
            if (!p.waitFor(180, TimeUnit.SECONDS)) {
                p.destroyForcibly();
                logger.warn("[ObsidianLeBasi] Timeout conversione MP3: {}", mp3.getFileName());
                return false;
            }
            if (p.exitValue() != 0 || !LeBasiPack.isValidOgg(tmp)) {
                logger.warn("[ObsidianLeBasi] Conversione MP3 fallita: {} (exit {})", mp3.getFileName(), p.exitValue());
                return false;
            }
            Files.deleteIfExists(ogg);
            Files.move(tmp, ogg, StandardCopyOption.REPLACE_EXISTING);
            return true;
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            logger.warn("[ObsidianLeBasi] Errore conversione MP3 {}: {}", mp3.getFileName(), e.toString());
            return false;
        } finally {
            try {
                Files.deleteIfExists(tmp);
            } catch (IOException ignored) {
                // ignore
            }
        }
    }
}
