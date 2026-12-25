package com.obsidian.lebas;

import java.nio.file.Path;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.repository.PackRepository;

public final class LeBasiDiscsMod implements ClientModInitializer {
    public static Path gameDir;

    @Override
    public void onInitializeClient() {
        gameDir = FabricLoader.getInstance().getGameDir();
        LeBasiPack.sync(gameDir);
    }

    /** Rescans config/obsidian/le-basi-discs and applies changes without restarting. */
    public static void reloadInGame(Minecraft mc) {
        if (gameDir == null) return;
        try {
            int count = LeBasiPack.sync(gameDir);
            PackRepository repo = mc.getResourcePackRepository();
            repo.reload();
            if (count > 0) repo.addPack(LeBasiPack.PACK_ID);
            mc.reloadResourcePacks();
            if (mc.player != null) {
                String msg = count > 0
                    ? "§b[Obsidian Le Basi] §7" + count + " dischi aggiornati (F9 per ricaricare)."
                    : "§b[Obsidian Le Basi] §7Nessun .ogg trovato in config/obsidian/le-basi-discs/.";
                mc.player.sendSystemMessage(Component.literal(msg));
            }
        } catch (Throwable t) {
            if (mc.player != null) {
                mc.player.sendSystemMessage(Component.literal("§c[Obsidian Le Basi] Errore ricaricamento: " + t));
            }
        }
    }
}
