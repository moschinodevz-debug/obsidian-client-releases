package com.obsidian.social.ccg;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianHostWorldSaver;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.core.Holder;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.permissions.Permissions;
import net.minecraft.util.Prediction;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.alchemy.Potion;
import net.minecraft.world.item.alchemy.PotionContents;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Queue;
import java.util.UUID;

/**
 * Builds genuine MC 26.4 ItemStacks and handles server-authoritative delivery:
 * - Singleplayer & Host World (Host): IntegratedServer directly adds/drops items + flushes save.
 * - Host World (Guest): relays claim over Obsidian MQTT to Host's IntegratedServer (verified online player).
 * - Remote OP / Aternos Server: queues `/give` commands using MC 26.4 Data Component SNBT syntax.
 * - Public non-OP Server: never fakes client ghost items; keeps rewards safe in Deposito Premi.
 */
public final class ObsidianCcgItemGrant {
    public enum DeliveryMode {
        SINGLEPLAYER,
        HOST_WORLD_HOST,
        HOST_WORLD_GUEST,
        SERVER_OP,
        DEPOSIT_ONLY
    }

    private static final class PendingGiveBatch {
        final List<String> rewardIds;
        final Queue<String> commands;
        boolean failed = false;
        long lastCommandSentAtMs = 0L;
        int tickCooldown = 0;

        PendingGiveBatch(List<String> rewardIds, Queue<String> commands) {
            this.rewardIds = rewardIds;
            this.commands = commands;
        }
    }

    private static volatile PendingGiveBatch activeGiveBatch = null;
    private static volatile long lastGiveDispatchAtMs = 0L;

    private ObsidianCcgItemGrant() {}

    public static DeliveryMode detectDeliveryMode(Minecraft mc, ObsidianCcgManager.Snapshot snap) {
        if (mc == null || mc.level == null || mc.player == null) {
            return DeliveryMode.DEPOSIT_ONLY;
        }
        IntegratedServer srv = mc.getSingleplayerServer();
        if (srv != null) {
            return srv.isPublished() ? DeliveryMode.HOST_WORLD_HOST : DeliveryMode.SINGLEPLAYER;
        }
        if (snap != null && snap.joinedHostRoomCode != null && !snap.joinedHostRoomCode.isBlank()) {
            return DeliveryMode.HOST_WORLD_GUEST;
        }
        if (canUseGiveCommand(mc)) {
            return DeliveryMode.SERVER_OP;
        }
        return DeliveryMode.DEPOSIT_ONLY;
    }

    public static String deliveryModeHeadline(DeliveryMode mode) {
        return switch (mode) {
            case SINGLEPLAYER -> "Consegna immediata attiva (Singleplayer)";
            case HOST_WORLD_HOST -> "Consegna immediata attiva (Host World)";
            case HOST_WORLD_GUEST -> "Consegna diretta attiva tramite Host del Mondo";
            case SERVER_OP -> "Consegna /give attiva (Server OP / Aternos)";
            case DEPOSIT_ONLY -> "Server pubblico senza OP: premi salvati nel Deposito per SP / Host World / OP";
        };
    }

    public static int deliveryModeColor(DeliveryMode mode) {
        return switch (mode) {
            case SINGLEPLAYER, HOST_WORLD_HOST, HOST_WORLD_GUEST -> 0x34D399;
            case SERVER_OP -> 0x38BDF8;
            case DEPOSIT_ONLY -> 0xFBBF24;
        };
    }

    public static boolean canUseGiveCommand(Minecraft mc) {
        if (mc == null || mc.player == null || mc.getConnection() == null) return false;
        try {
            if (ObsidianSocialClient.hasServerCommand("minecraft:give", "give")) {
                return true;
            }
            if (mc.player.permissions() != null
                    && mc.player.permissions().hasPermission(Permissions.COMMANDS_GAMEMASTER)) {
                return true;
            }
        } catch (Throwable ignored) {}
        return false;
    }

    public static ItemStack buildItemStack(ObsidianCcgManager.WheelItemDrop drop, RegistryAccess ra) {
        if (drop == null || drop.itemId == null || drop.itemId.isBlank()) {
            return new ItemStack(Items.DIAMOND, 1);
        }
        Identifier id = Identifier.tryParse(drop.itemId.contains(":") ? drop.itemId : ("minecraft:" + drop.itemId));
        Item item = id != null ? BuiltInRegistries.ITEM.getOptional(id).orElse(Items.DIAMOND) : Items.DIAMOND;
        int qty = Math.max(1, Math.min(64, drop.count));

        ItemStack stack;
        if (drop.potionId != null && !drop.potionId.isBlank()) {
            Identifier pid = Identifier.tryParse(drop.potionId.contains(":") ? drop.potionId : ("minecraft:" + drop.potionId));
            Optional<Holder.Reference<Potion>> potionOpt = pid != null ? BuiltInRegistries.POTION.get(pid) : Optional.empty();
            if (potionOpt.isPresent()) {
                stack = PotionContents.createItemStack(item, potionOpt.get());
                stack.setCount(qty);
            } else {
                stack = new ItemStack(item, qty);
            }
        } else {
            stack = new ItemStack(item, qty);
        }

        if (drop.enchantments != null && !drop.enchantments.isEmpty() && ra != null) {
            try {
                Optional<Registry<Enchantment>> enchRegOpt = ra.lookup(Registries.ENCHANTMENT);
                if (enchRegOpt.isPresent()) {
                    Registry<Enchantment> enchReg = enchRegOpt.get();
                    EnchantmentHelper.updateEnchantments(stack, mutable -> {
                        for (Map.Entry<String, Integer> e : drop.enchantments.entrySet()) {
                            Identifier eid = Identifier.tryParse(e.getKey().contains(":") ? e.getKey() : ("minecraft:" + e.getKey()));
                            if (eid == null) continue;
                            enchReg.get(eid).ifPresent(holder -> mutable.set(holder, Math.max(1, e.getValue())));
                        }
                    });
                }
            } catch (Throwable ignored) {}
        }
        return stack;
    }

    public static void deliverRewards(Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                      List<ObsidianCcgManager.PendingItemReward> rewards) {
        if (mc == null || rewards == null || rewards.isEmpty()) return;
        DeliveryMode mode = detectDeliveryMode(mc, snap);

        if (mode == DeliveryMode.SINGLEPLAYER || mode == DeliveryMode.HOST_WORLD_HOST) {
            IntegratedServer srv = mc.getSingleplayerServer();
            if (srv == null || mc.player == null) {
                ObsidianCcgManager.showToast("Salvato nel Deposito Premi!", 3200L);
                return;
            }
            UUID playerUuid = mc.player.getUUID();
            String playerName = mc.player.getScoreboardName();
            List<ObsidianCcgManager.WheelItemDrop> drops = new ArrayList<>();
            List<String> ids = new ArrayList<>();
            for (ObsidianCcgManager.PendingItemReward r : rewards) {
                ids.add(r.rewardId);
                drops.addAll(r.items);
            }
            srv.execute(() -> {
                try {
                    ServerPlayer sp = srv.getPlayerList().getPlayer(playerUuid);
                    if (sp == null && playerName != null) {
                        sp = srv.getPlayerList().getPlayerByName(playerName);
                    }
                    if (sp == null) return;
                    RegistryAccess ra = srv.registryAccess();
                    int totalStacks = 0;
                    for (ObsidianCcgManager.WheelItemDrop d : drops) {
                        ItemStack stack = buildItemStack(d, ra);
                        if (!stack.isEmpty()) {
                            if (!sp.getInventory().add(stack) || !stack.isEmpty()) {
                                sp.drop(stack, false, Prediction.SERVER_ONLY);
                            }
                            totalStacks++;
                        }
                    }
                    ObsidianHostWorldSaver.flushAsync(srv, false);
                    final int deliveredCount = totalStacks;
                    ObsidianCcgManager.ackRewardsAsync(ids);
                    mc.execute(() -> {
                        ObsidianCcgManager.showToast("Consegnati " + deliveredCount + " premi nell inventario!", 3400L);
                        ObsidianDynamicIsland.pushQuickNotice(
                                "RUOTA PREMI",
                                "Consegnati " + deliveredCount + " item reali nel mondo!",
                                0x10B981,
                                3600L
                        );
                    });
                } catch (Throwable ignored) {}
            });
            return;
        }

        if (mode == DeliveryMode.HOST_WORLD_GUEST) {
            List<String> ids = new ArrayList<>();
            for (ObsidianCcgManager.PendingItemReward r : rewards) ids.add(r.rewardId);
            ObsidianCcgManager.requestHostGrantAsync(ids);
            ObsidianCcgManager.showToast("Consegna in corso tramite Host...", 3000L);
            return;
        }

        if (mode == DeliveryMode.SERVER_OP) {
            if (activeGiveBatch != null) {
                ObsidianCcgManager.showToast("Attendi la fine della consegna precedente...", 2600L);
                return;
            }
            String playerName = mc.player.getScoreboardName();
            String givePrefix = ObsidianSocialClient.hasServerCommand("minecraft:give") ? "minecraft:give" : "give";
            Queue<String> cmds = new ArrayDeque<>();
            List<String> ids = new ArrayList<>();
            for (ObsidianCcgManager.PendingItemReward r : rewards) {
                ids.add(r.rewardId);
                for (ObsidianCcgManager.WheelItemDrop d : r.items) {
                    cmds.add(buildGiveCommand(givePrefix, playerName, d));
                }
            }
            if (cmds.isEmpty()) return;
            activeGiveBatch = new PendingGiveBatch(ids, cmds);
            lastGiveDispatchAtMs = System.currentTimeMillis();
            ObsidianCcgManager.showToast("Invio " + cmds.size() + " item via /give...", 3200L);
            return;
        }

        ObsidianCcgManager.showToast("Salvato nel Deposito: riscattabile in SP, Host World o Server OP", 3600L);
    }

    public static void grantFromHostWorldRequest(Minecraft mc, ObsidianCcgManager.HostGrantRequest req) {
        if (mc == null || req == null || req.items == null || req.items.isEmpty()) return;
        IntegratedServer srv = mc.getSingleplayerServer();
        if (srv == null || !srv.isPublished()) return;

        srv.execute(() -> {
            try {
                ServerPlayer guest = srv.getPlayerList().getPlayerByName(req.fromGuest);
                if (guest == null) return;
                RegistryAccess ra = srv.registryAccess();
                for (ObsidianCcgManager.WheelItemDrop d : req.items) {
                    ItemStack stack = buildItemStack(d, ra);
                    if (!stack.isEmpty()) {
                        if (!guest.getInventory().add(stack) || !stack.isEmpty()) {
                            guest.drop(stack, false, Prediction.SERVER_ONLY);
                        }
                    }
                }
                guest.sendSystemMessage(Component.literal("[Obsidian CCG] Premi della Ruota consegnati nel Mondo Hostato!"));
                ObsidianHostWorldSaver.flushAsync(srv, false);
                ObsidianCcgManager.confirmHostGrantDoneAsync(req.reqId, req.fromGuest, req.rewardIds);
            } catch (Throwable ignored) {}
        });
    }

    public static void tick(Minecraft mc) {
        PendingGiveBatch batch = activeGiveBatch;
        if (batch == null) return;
        if (mc == null || mc.player == null || mc.getConnection() == null) {
            activeGiveBatch = null;
            return;
        }
        if (batch.failed) {
            activeGiveBatch = null;
            ObsidianCcgManager.showToast("Il server ha bloccato /give: premi mantenuti nel Deposito!", 3800L);
            return;
        }
        long now = System.currentTimeMillis();
        if (!batch.commands.isEmpty()) {
            if (batch.tickCooldown > 0) {
                batch.tickCooldown--;
                return;
            }
            String cmd = batch.commands.poll();
            if (cmd != null) {
                ClientPacketListener conn = mc.getConnection();
                conn.sendCommand(cmd);
                batch.lastCommandSentAtMs = now;
                lastGiveDispatchAtMs = now;
                batch.tickCooldown = 4; // ~200ms spacing avoids anti-spam kicks
            }
            return;
        }

        // Wait 1.2s after final command to catch any delayed server permission error
        if (now - batch.lastCommandSentAtMs >= 1200L) {
            List<String> ids = new ArrayList<>(batch.rewardIds);
            activeGiveBatch = null;
            ObsidianCcgManager.ackRewardsAsync(ids);
            ObsidianCcgManager.showToast("Premi consegnati nel server via /give!", 3200L);
            ObsidianDynamicIsland.pushQuickNotice("RUOTA PREMI", "Item consegnati sul server!", 0x38BDF8, 3400L);
        }
    }

    public static void onPotentialCommandError(String serverMsg) {
        if (activeGiveBatch != null && (System.currentTimeMillis() - lastGiveDispatchAtMs) < 4000L) {
            activeGiveBatch.failed = true;
        }
    }

    public static String buildGiveCommand(String commandPrefix, String targetPlayer, ObsidianCcgManager.WheelItemDrop drop) {
        String id = drop.itemId.contains(":") ? drop.itemId : ("minecraft:" + drop.itemId);
        int qty = Math.max(1, Math.min(64, drop.count));
        StringBuilder comps = new StringBuilder();

        if (drop.potionId != null && !drop.potionId.isBlank()) {
            String pid = drop.potionId.contains(":") ? drop.potionId : ("minecraft:" + drop.potionId);
            comps.append("minecraft:potion_contents={potion:\"").append(pid).append("\"}");
        }

        if (drop.enchantments != null && !drop.enchantments.isEmpty()) {
            if (comps.length() > 0) comps.append(',');
            String compKey = "minecraft:enchanted_book".equals(id)
                    ? "minecraft:stored_enchantments"
                    : "minecraft:enchantments";
            comps.append(compKey).append("={");
            boolean first = true;
            for (Map.Entry<String, Integer> e : drop.enchantments.entrySet()) {
                if (!first) comps.append(',');
                first = false;
                String eid = e.getKey().contains(":") ? e.getKey() : ("minecraft:" + e.getKey());
                comps.append('"').append(eid).append("\":").append(Math.max(1, e.getValue()));
            }
            comps.append('}');
        }

        StringBuilder full = new StringBuilder();
        full.append(commandPrefix).append(' ').append(targetPlayer).append(' ').append(id);
        if (comps.length() > 0) {
            full.append('[').append(comps).append(']');
        }
        full.append(' ').append(qty);
        return full.toString();
    }
}
