package com.obsidian.social.combat;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.IrisBridge;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.boss.enderdragon.EnderDragon;
import net.minecraft.world.entity.boss.enderdragon.EndCrystal;
import net.minecraft.world.entity.boss.wither.WitherBoss;
import net.minecraft.world.entity.item.PrimedTnt;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.monster.warden.Warden;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.hurtingprojectile.WitherSkull;
import net.minecraft.world.phys.EntityHitResult;

/**
 * Heavy PvP & Boss Combat Auto-Optimizer ("Combat Turbo Mode"):
 * Automatically suspends Iris Shaders, 3D Auras, and Kill Effects during Wither/Dragon/Warden
 * boss fights or intense PvP/explosion skirmishes, and cleanly restores them after combat ends.
 */
public final class ObsidianCombatOptimizer {
    private static final int HIT_RING_SIZE = 24;
    private static final long[] HIT_TIMESTAMPS = new long[HIT_RING_SIZE];
    private static int hitWriteCursor = 0;

    private static volatile boolean combatTurboActive = false;
    private static volatile boolean shadersDisabledByTurbo = false;
    private static volatile long lastHeavySignalMs = 0L;
    private static volatile long lastDamageTakenMs = 0L;
    private static volatile long lastDamageDealtMs = 0L;
    private static volatile String activeReason = "";
    private static volatile int tickCounter = 0;

    private ObsidianCombatOptimizer() {}

    public static boolean isActive() {
        return combatTurboActive;
    }

    public static boolean shouldSuppressAuras() {
        return combatTurboActive && ObsidianHudConfig.isCombatDisableAuras();
    }

    public static boolean shouldSuppressKillEffects() {
        return combatTurboActive && ObsidianHudConfig.isCombatDisableKillEffects();
    }

    public static void onDamageEvent(Minecraft mc, int entityId) {
        if (mc == null || mc.level == null || mc.player == null) return;
        if (!ObsidianHudConfig.isCombatOptimizerEnabled()) return;
        long now = System.currentTimeMillis();
        if (entityId == mc.player.getId()) {
            lastDamageTakenMs = now;
            recordHit(now);
            return;
        }
        Entity ent = mc.level.getEntity(entityId);
        if (ent != null && ent.distanceToSqr(mc.player) <= 18.0 * 18.0) {
            if (ent instanceof Player || ent instanceof WitherBoss || ent instanceof EnderDragon || ent instanceof Warden) {
                lastDamageDealtMs = now;
                recordHit(now);
            }
        }
    }

    private static void recordHit(long now) {
        HIT_TIMESTAMPS[hitWriteCursor] = now;
        hitWriteCursor = (hitWriteCursor + 1) % HIT_RING_SIZE;
    }

    private static int countRecentHits(long now, long windowMs) {
        int c = 0;
        for (int i = 0; i < HIT_RING_SIZE; i++) {
            long ts = HIT_TIMESTAMPS[i];
            if (ts > 0L && (now - ts) <= windowMs) c++;
        }
        return c;
    }

    public static void tick(Minecraft mc) {
        if (!ObsidianHudConfig.isCombatOptimizerEnabled()) {
            if (combatTurboActive || shadersDisabledByTurbo) {
                restoreNow(mc, false);
            }
            return;
        }

        if (mc == null || mc.level == null || mc.player == null) {
            if (shadersDisabledByTurbo) {
                IrisBridge.restoreConfigOnExit();
                shadersDisabledByTurbo = false;
            }
            combatTurboActive = false;
            activeReason = "";
            return;
        }

        // Check entity density every 5 ticks (4 Hz) for near-zero CPU overhead
        if ((++tickCounter % 5) != 0) return;

        long now = System.currentTimeMillis();
        if (mc.player.hurtTime > 0) {
            lastDamageTakenMs = now;
        }
        if (mc.player.isSwinging() && mc.hitResult instanceof EntityHitResult ehr) {
            if (ehr.getEntity() instanceof Player || ehr.getEntity() instanceof Monster) {
                lastDamageDealtMs = now;
            }
        }

        String detectedReason = null;
        boolean checkBoss = ObsidianHudConfig.isCombatTriggerOnBosses();
        boolean checkPvp = ObsidianHudConfig.isCombatTriggerOnHeavyPvp();

        int nearbyPlayers = 0;
        int fightingPlayers = 0;
        int nearbyHostiles = 0;
        int explosives = 0;

        double px = mc.player.getX();
        double py = mc.player.getY();
        double pz = mc.player.getZ();

        for (Entity ent : mc.level.entitiesForRendering()) {
            if (ent == null || ent == mc.player) continue;
            double dx = ent.getX() - px;
            double dy = ent.getY() - py;
            double dz = ent.getZ() - pz;
            double dSq = dx * dx + dy * dy + dz * dz;

            if (checkBoss && ent.isAlive()) {
                if (ent instanceof WitherBoss && dSq <= 72.0 * 72.0) {
                    detectedReason = "Boss Fight: Wither";
                    break;
                }
                if (ent instanceof EnderDragon && dSq <= 96.0 * 96.0) {
                    detectedReason = "Boss Fight: Ender Dragon";
                    break;
                }
                if (ent instanceof Warden && dSq <= 64.0 * 64.0) {
                    detectedReason = "Boss Fight: Warden";
                    break;
                }
                if (ent instanceof WitherSkull && dSq <= 48.0 * 48.0) {
                    detectedReason = "Boss Fight: Wither";
                    break;
                }
            }

            if (checkPvp) {
                if (ent instanceof Player p && dSq <= 24.0 * 24.0 && !p.isSpectator()) {
                    nearbyPlayers++;
                    if (p.hurtTime > 0 || p.isSwinging()) {
                        fightingPlayers++;
                    }
                } else if ((ent instanceof EndCrystal || ent instanceof PrimedTnt) && dSq <= 20.0 * 20.0) {
                    explosives++;
                } else if (ent instanceof Monster && dSq <= 20.0 * 20.0) {
                    nearbyHostiles++;
                }
            }
        }

        if (detectedReason == null && checkPvp) {
            boolean activelyFighting = (now - lastDamageTakenMs) <= 4000L || (now - lastDamageDealtMs) <= 4000L;
            int hits4s = countRecentHits(now, 4000L);
            if (activelyFighting && explosives >= 1) {
                detectedReason = "Crystal / TNT PvP";
            } else if (activelyFighting && fightingPlayers >= 1 && hits4s >= 4) {
                detectedReason = "PvP Intenso";
            } else if (activelyFighting && nearbyPlayers >= 2) {
                detectedReason = "Scontro Multi-Player";
            } else if (activelyFighting && nearbyHostiles >= 10) {
                detectedReason = "Orda Ostile";
            }
        }

        if (detectedReason != null) {
            lastHeavySignalMs = now;
            activeReason = detectedReason;
            if (!combatTurboActive) {
                activateNow(mc, detectedReason);
            }
        } else if (combatTurboActive) {
            long restoreMs = Math.max(5, ObsidianHudConfig.getCombatRestoreDelaySec()) * 1000L;
            if ((now - lastHeavySignalMs) >= restoreMs) {
                restoreNow(mc, true);
            }
        }
    }

    private static void activateNow(Minecraft mc, String reason) {
        combatTurboActive = true;
        if (ObsidianHudConfig.isCombatDisableShaders() && IrisBridge.isShaderPackInUse()) {
            boolean ok = IrisBridge.setShadersEnabled(mc, false);
            if (ok) shadersDisabledByTurbo = true;
        }
        ObsidianDynamicIsland.pushQuickNotice(
                "COMBAT TURBO ATTIVO",
                reason + " - Shader, aure ed FX sospesi",
                0xF43F5E,
                4200L
        );
    }

    private static void restoreNow(Minecraft mc, boolean showToast) {
        combatTurboActive = false;
        activeReason = "";
        if (shadersDisabledByTurbo) {
            shadersDisabledByTurbo = false;
            if (mc != null && mc.level != null) {
                IrisBridge.setShadersEnabled(mc, true);
            } else {
                IrisBridge.restoreConfigOnExit();
            }
        }
        if (showToast) {
            ObsidianDynamicIsland.pushQuickNotice(
                    "COMBAT TURBO TERMINATO",
                    "Shader, aure ed effetti ripristinati",
                    0x10B981,
                    3200L
            );
        }
    }
}
