package com.obsidian.social.emote;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianFreelookController;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.world.entity.player.Player;

import java.util.List;

/**
 * Smooth multi-joint Emote Engine with 200ms cubic ease-in/out blending,
 * automatic 3rd-person camera showcase, movement cancellation, and MQTT peer sync.
 */
public final class ObsidianEmoteController {
    public static final class EmoteDef {
        public final String id;
        public final String label;
        public final String subtitle;
        public final int accentColor;
        public final boolean looping;
        public final long durationMs;

        public EmoteDef(String id, String label, String subtitle, int accentColor, boolean looping, long durationMs) {
            this.id = id;
            this.label = label;
            this.subtitle = subtitle;
            this.accentColor = accentColor;
            this.looping = looping;
            this.durationMs = durationMs;
        }
    }

    public static final List<EmoteDef> EMOTES = List.of(
            new EmoteDef("wave", "Saluto", "Braccio alzato & cenno amichevole", 0xA855F7, false, 2600L),
            new EmoteDef("victory_dance", "Ballo Vittoria", "Ritmo groovy con braccia & ginocchia", 0x22D3EE, true, 60000L),
            new EmoteDef("backflip", "Salto Indietro", "Capriola aerea 360 gradi", 0xF472B6, false, 1400L),
            new EmoteDef("dab", "Dab", "Posa iconica rapida e pulita", 0xFACC15, false, 2100L),
            new EmoteDef("meditate", "Levitazione", "Fluttuazione zen & preghiera", 0xC084FC, true, 60000L),
            new EmoteDef("bow", "Inchino", "Saluto nobile elegante", 0x34D399, false, 2300L),
            new EmoteDef("hype_clap", "Applauso Hype", "Applausi energici a ritmo", 0xFB923C, true, 60000L),
            new EmoteDef("breakdance", "Windmill", "Rotazione busto & braccia dinamiche", 0x38BDF8, true, 60000L)
    );

    private static volatile EmoteDef activeLocalEmote = null;
    private static volatile long localStartedAtMs = 0L;
    private static volatile long localFadeOutStartMs = 0L;
    private static volatile boolean cameraSwitched = false;
    private static CameraType savedCameraType = CameraType.FIRST_PERSON;
    private static double startX = 0.0;
    private static double startZ = 0.0;

    private ObsidianEmoteController() {}

    public static EmoteDef findById(String id) {
        if (id == null || id.isBlank()) return null;
        for (EmoteDef def : EMOTES) {
            if (def.id.equalsIgnoreCase(id.trim())) return def;
        }
        return null;
    }

    public static EmoteDef getActiveLocalEmote() {
        return (activeLocalEmote != null && localFadeOutStartMs == 0L) ? activeLocalEmote : null;
    }

    public static void startEmote(String emoteId) {
        EmoteDef def = findById(emoteId);
        if (def == null) return;

        Minecraft mc = Minecraft.getInstance();
        long now = System.currentTimeMillis();
        activeLocalEmote = def;
        localStartedAtMs = now;
        localFadeOutStartMs = 0L;

        if (mc != null && mc.player != null) {
            startX = mc.player.getX();
            startZ = mc.player.getZ();
        }
        if (mc != null && mc.options != null && !ObsidianFreelookController.isActive()) {
            if (!cameraSwitched) {
                savedCameraType = mc.options.getCameraType() != null ? mc.options.getCameraType() : CameraType.FIRST_PERSON;
                if (savedCameraType == CameraType.FIRST_PERSON) {
                    mc.options.setCameraType(CameraType.THIRD_PERSON_BACK);
                    cameraSwitched = true;
                }
            }
        }
        ObsidianSocialClient.sendTriggerEmoteAsync(def.id);
    }

    public static void stopLocalEmote(boolean smooth) {
        if (activeLocalEmote == null) {
            restoreCamera();
            return;
        }
        if (smooth && localFadeOutStartMs == 0L) {
            localFadeOutStartMs = System.currentTimeMillis();
            ObsidianSocialClient.sendTriggerEmoteAsync("");
            restoreCamera();
        } else if (!smooth) {
            activeLocalEmote = null;
            localFadeOutStartMs = 0L;
            ObsidianSocialClient.sendTriggerEmoteAsync("");
            restoreCamera();
        }
    }

    private static void restoreCamera() {
        if (!cameraSwitched) return;
        cameraSwitched = false;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.options != null && !ObsidianFreelookController.isActive()) {
            mc.options.setCameraType(savedCameraType != null ? savedCameraType : CameraType.FIRST_PERSON);
        }
    }

    public static void tick() {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player == null || mc.level == null) {
            activeLocalEmote = null;
            localFadeOutStartMs = 0L;
            cameraSwitched = false;
            return;
        }
        if (activeLocalEmote == null) return;

        long now = System.currentTimeMillis();
        if (localFadeOutStartMs > 0L) {
            if (now - localFadeOutStartMs >= 240L) {
                activeLocalEmote = null;
                localFadeOutStartMs = 0L;
            }
            return;
        }

        long elapsed = now - localStartedAtMs;
        if (!activeLocalEmote.looping && elapsed >= activeLocalEmote.durationMs) {
            stopLocalEmote(true);
            return;
        }

        // Auto-cancel smoothly if player walks away, attacks, or crouches
        double moved = Math.hypot(mc.player.getX() - startX, mc.player.getZ() - startZ);
        boolean attacking = mc.options != null && mc.options.keyAttack != null && mc.options.keyAttack.isDown();
        if (moved > 0.22 || attacking || mc.player.isShiftKeyDown()) {
            stopLocalEmote(true);
        }
    }

    private static float smoothstep(float t) {
        float c = Math.max(0.0f, Math.min(1.0f, t));
        return c * c * (3.0f - 2.0f * c);
    }

    public static void applyEmoteToModel(
            Player player,
            ModelPart head,
            ModelPart body,
            ModelPart rightArm,
            ModelPart leftArm,
            ModelPart rightLeg,
            ModelPart leftLeg
    ) {
        if (player == null) return;
        Minecraft mc = Minecraft.getInstance();
        long now = System.currentTimeMillis();

        EmoteDef emote = null;
        long elapsedMs = 0L;
        float weight = 0.0f;

        if (mc != null && player == mc.player) {
            emote = activeLocalEmote;
            if (emote == null) return;
            elapsedMs = Math.max(0L, now - localStartedAtMs);
            float inW = smoothstep(elapsedMs / 200.0f);
            float outW = 1.0f;
            if (localFadeOutStartMs > 0L) {
                outW = 1.0f - smoothstep((now - localFadeOutStartMs) / 230.0f);
            } else if (!emote.looping && elapsedMs > emote.durationMs - 240L) {
                outW = 1.0f - smoothstep((elapsedMs - (emote.durationMs - 240L)) / 240.0f);
            }
            weight = inW * outW;
        } else {
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
            if (peer == null || peer.emoteId == null || peer.emoteId.isBlank() || peer.emoteStartedAt <= 0L) return;
            emote = findById(peer.emoteId);
            if (emote == null) return;
            elapsedMs = Math.max(0L, now - peer.emoteStartedAt);
            if (elapsedMs > emote.durationMs) return;
            float inW = smoothstep(elapsedMs / 200.0f);
            float outW = (!emote.looping && elapsedMs > emote.durationMs - 240L)
                    ? 1.0f - smoothstep((elapsedMs - (emote.durationMs - 240L)) / 240.0f)
                    : 1.0f;
            weight = inW * outW;
        }

        if (weight <= 0.01f) return;
        float sec = elapsedMs / 1000.0f;

        // Target deltas interpolated smoothly with weight
        float headX = 0f, headY = 0f, headZ = 0f;
        float bodyX = 0f, bodyY = 0f, bodyZ = 0f, bodyOffY = 0f;
        float rArmX = 0f, rArmY = 0f, rArmZ = 0f;
        float lArmX = 0f, lArmY = 0f, lArmZ = 0f;
        float rLegX = 0f, rLegZ = 0f, lLegX = 0f, lLegZ = 0f;

        switch (emote.id) {
            case "wave" -> {
                float wv = (float) Math.sin(sec * 8.5f);
                rArmX = -2.45f;
                rArmZ = 0.25f + wv * 0.38f;
                lArmX = 0.08f;
                lArmZ = -0.14f;
                headZ = -0.14f + wv * 0.06f;
                headY = 0.12f;
                bodyZ = -0.06f;
            }
            case "victory_dance" -> {
                float beat = (float) Math.sin(sec * 7.2f);
                float bounce = Math.abs(beat);
                bodyOffY = -bounce * 1.4f;
                bodyZ = (float) Math.sin(sec * 3.6f) * 0.14f;
                headX = -0.15f + beat * 0.12f;
                headZ = bodyZ * 0.8f;
                rArmX = -1.9f + beat * 0.65f;
                rArmZ = 0.55f + (float) Math.cos(sec * 7.2f) * 0.25f;
                lArmX = -1.9f - beat * 0.65f;
                lArmZ = -0.55f - (float) Math.cos(sec * 7.2f) * 0.25f;
                rLegX = beat * 0.35f;
                lLegX = -beat * 0.35f;
                rLegZ = 0.12f;
                lLegZ = -0.12f;
            }
            case "backflip" -> {
                float p = Math.min(1.0f, sec / 1.4f);
                if (p < 0.18f) {
                    float crouch = smoothstep(p / 0.18f);
                    bodyX = 0.35f * crouch;
                    bodyOffY = 2.2f * crouch;
                    rArmX = 0.8f * crouch;
                    lArmX = 0.8f * crouch;
                    rLegX = -0.45f * crouch;
                    lLegX = -0.45f * crouch;
                } else if (p < 0.85f) {
                    float airP = (p - 0.18f) / 0.67f;
                    float arc = (float) Math.sin(airP * Math.PI);
                    float spin = -airP * (float) (Math.PI * 2.0);
                    bodyOffY = -arc * 8.5f;
                    bodyX = spin;
                    headX = spin;
                    rArmX = -1.15f + spin;
                    lArmX = -1.15f + spin;
                    rLegX = -0.85f + spin;
                    lLegX = -0.85f + spin;
                } else {
                    float land = 1.0f - smoothstep((p - 0.85f) / 0.15f);
                    bodyX = 0.22f * land;
                    bodyOffY = 1.4f * land;
                }
            }
            case "dab" -> {
                headX = 0.45f;
                headY = 0.42f;
                headZ = -0.25f;
                bodyY = 0.25f;
                bodyZ = -0.12f;
                rArmX = -1.25f;
                rArmY = 0.85f;
                rArmZ = -0.35f;
                lArmX = -1.95f;
                lArmY = -0.35f;
                lArmZ = -1.25f;
                rLegX = 0.15f;
                lLegX = -0.18f;
            }
            case "meditate" -> {
                float hover = (float) Math.sin(sec * 2.4f) * 1.4f;
                bodyOffY = -4.2f + hover;
                headX = -0.18f + (float) Math.sin(sec * 1.2f) * 0.06f;
                rArmX = -1.05f;
                rArmY = -0.52f;
                rArmZ = -0.18f;
                lArmX = -1.05f;
                lArmY = 0.52f;
                lArmZ = 0.18f;
                rLegX = -1.05f;
                rLegZ = 0.65f;
                lLegX = -1.05f;
                lLegZ = -0.65f;
            }
            case "bow" -> {
                float p = (float) Math.sin(Math.min(1.0f, sec / 2.2f) * Math.PI);
                bodyX = 0.58f * p;
                headX = 0.42f * p;
                rArmX = -0.95f * p;
                rArmY = -0.75f * p;
                lArmX = 0.38f * p;
                lArmZ = -0.25f * p;
            }
            case "hype_clap" -> {
                float clap = (float) Math.abs(Math.sin(sec * 9.5f));
                float bounce = (float) Math.sin(sec * 4.75f);
                bodyZ = bounce * 0.09f;
                bodyOffY = -clap * 0.85f;
                headX = -0.12f + clap * 0.14f;
                rArmX = -1.18f;
                rArmY = -0.58f + clap * 0.34f;
                lArmX = -1.18f;
                lArmY = 0.58f - clap * 0.34f;
            }
            case "breakdance" -> {
                float spin = sec * 5.2f;
                bodyY = spin;
                bodyX = 0.35f;
                headY = spin;
                rArmX = -1.55f + (float) Math.sin(spin) * 0.6f;
                rArmZ = 0.95f;
                lArmX = -1.55f - (float) Math.sin(spin) * 0.6f;
                lArmZ = -0.95f;
                rLegX = (float) Math.sin(sec * 8.0f) * 0.65f;
                lLegX = -(float) Math.sin(sec * 8.0f) * 0.65f;
                rLegZ = 0.25f;
                lLegZ = -0.25f;
            }
        }

        head.xRot = lerp(head.xRot, headX, weight);
        head.yRot = lerp(head.yRot, headY, weight);
        head.zRot = lerp(head.zRot, headZ, weight);
        head.y += bodyOffY * weight;

        body.xRot = lerp(body.xRot, bodyX, weight);
        body.yRot = lerp(body.yRot, bodyY, weight);
        body.zRot = lerp(body.zRot, bodyZ, weight);
        body.y += bodyOffY * weight;

        rightArm.xRot = lerp(rightArm.xRot, rArmX, weight);
        rightArm.yRot = lerp(rightArm.yRot, rArmY, weight);
        rightArm.zRot = lerp(rightArm.zRot, rArmZ, weight);
        rightArm.y += bodyOffY * weight;

        leftArm.xRot = lerp(leftArm.xRot, lArmX, weight);
        leftArm.yRot = lerp(leftArm.yRot, lArmY, weight);
        leftArm.zRot = lerp(leftArm.zRot, lArmZ, weight);
        leftArm.y += bodyOffY * weight;

        rightLeg.xRot = lerp(rightLeg.xRot, rLegX, weight);
        rightLeg.zRot = lerp(rightLeg.zRot, rLegZ, weight);
        rightLeg.y += bodyOffY * weight;

        leftLeg.xRot = lerp(leftLeg.xRot, lLegX, weight);
        leftLeg.zRot = lerp(leftLeg.zRot, lLegZ, weight);
        leftLeg.y += bodyOffY * weight;
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
