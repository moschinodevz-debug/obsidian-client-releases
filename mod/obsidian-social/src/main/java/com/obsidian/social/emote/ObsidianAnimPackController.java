package com.obsidian.social.emote;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.world.entity.player.Player;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Custom Player Animation Packs replacing Vanilla Minecraft idle, walk, sprint,
 * jump, and attack swing animations for Obsidian users (5 Packs: Mage, Ninja, Knight, Cyber, Phantom).
 * Uses hip-locked torso kinematics and exponential temporal smoothing so legs never detach and strides curve smoothly.
 */
public final class ObsidianAnimPackController {
    private static final class SmoothPose {
        float moveWeight;
        float sprintWeight;
        float airWeight;
        long lastMs;
    }

    private static final Map<Integer, SmoothPose> SMOOTH_STATE = new ConcurrentHashMap<>();

    private ObsidianAnimPackController() {}

    public static String resolvePack(Player player) {
        if (player == null) return "default";
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
        if (peer != null && peer.animationPack != null && !peer.animationPack.isBlank()) {
            return peer.animationPack;
        }
        Minecraft mcAnim = Minecraft.getInstance();
        if (mcAnim != null && player == mcAnim.player) {
            return ObsidianSocialClient.getLocalAnimationPack();
        }
        return "default";
    }

    public static void applyPackToModel(
            Player player,
            AvatarRenderState state,
            ModelPart head,
            ModelPart body,
            ModelPart rightArm,
            ModelPart leftArm,
            ModelPart rightLeg,
            ModelPart leftLeg,
            float emoteBlendOut
    ) {
        Minecraft mc = Minecraft.getInstance();
        if (player == null || state == null || ObsidianEmoteController.renderingGuiPreview
                || (mc != null && mc.gui != null && mc.gui.screen() instanceof ObsidianEmoteWheelScreen)) return;
        if (player.isPassenger() || player.isSleeping() || state.isFallFlying || state.swimAmount > 0.1f) {
            return;
        }
        String pack = resolvePack(player);
        if (pack == null || pack.isBlank() || "default".equalsIgnoreCase(pack)) {
            return;
        }

        float packWeight = Math.max(0.0f, Math.min(1.0f, 1.0f - emoteBlendOut));
        if (packWeight <= 0.02f) return;

        long now = System.currentTimeMillis();
        if (SMOOTH_STATE.size() > 128) SMOOTH_STATE.clear();
        SmoothPose sp = SMOOTH_STATE.computeIfAbsent(player.getId(), id -> {
            SmoothPose n = new SmoothPose();
            n.lastMs = now;
            return n;
        });
        float dt = Math.max(0.001f, Math.min(0.08f, (now - sp.lastMs) / 1000.0f));
        sp.lastMs = now;
        float blendRate = 1.0f - (float) Math.exp(-dt * 14.0f);

        float speed = Math.max(0.0f, Math.min(1.5f, state.walkAnimationSpeed));
        float walkPos = state.walkAnimationPos;
        float targetMove = Math.min(1.0f, speed * 1.75f);
        float targetSprint = (player.isSprinting() || speed > 0.72f) ? targetMove : 0.0f;
        float targetAir = !player.onGround() ? 1.0f : 0.0f;

        sp.moveWeight += (targetMove - sp.moveWeight) * blendRate;
        sp.sprintWeight += (targetSprint - sp.sprintWeight) * blendRate;
        sp.airWeight += (targetAir - sp.airWeight) * blendRate;

        float moveW = sp.moveWeight;
        float sprintW = sp.sprintWeight;
        float airW = sp.airWeight;
        double t = now / 1000.0;
        float swing = Math.max(0.0f, state.swingAnimation);
        float swingCurve = swing > 0.001f ? (float) Math.sin(Math.sqrt(swing) * Math.PI) : 0.0f;

        // Smooth curved gait oscillators (matches vanilla leg cadence while adding natural knee/hip arch)
        float gaitPhase = walkPos * 0.6662f;
        float stride = (float) Math.sin(gaitPhase);
        float strideOpp = -stride;
        float stepLiftR = Math.max(0.0f, (float) Math.cos(gaitPhase));
        float stepLiftL = Math.max(0.0f, -(float) Math.cos(gaitPhase));

        float headX = head.xRot, headY = head.yRot, headZ = head.zRot;
        float bodyX = 0f, bodyY = 0f, bodyZ = 0f, hipShiftX = 0f, offY = 0f;
        float rArmX = 0f, rArmY = 0f, rArmZ = 0f;
        float lArmX = 0f, lArmY = 0f, lArmZ = 0f;
        float rLegX = 0f, rLegY = 0f, rLegZ = 0f;
        float lLegX = 0f, lLegY = 0f, lLegZ = 0f;

        switch (pack.toLowerCase()) {
            case "mage" -> {
                float floatBob = (float) Math.sin(t * 2.8) * 1.1f;
                float sway = (float) Math.sin(t * 1.8);
                offY = -2.1f + floatBob - sprintW * 1.15f;
                bodyX = 0.16f * moveW + 0.18f * sprintW;
                bodyY = stride * 0.08f * moveW;
                bodyZ = sway * 0.05f;
                rArmX = -0.46f - moveW * 0.34f + sway * 0.12f - swingCurve * 1.35f;
                lArmX = -0.46f - moveW * 0.34f - sway * 0.12f - swingCurve * 0.95f;
                rArmZ = 0.28f + moveW * 0.22f;
                lArmZ = -0.28f - moveW * 0.22f;
                float legGlideR = 0.24f * moveW + (float) Math.sin(t * 3.1) * 0.12f;
                float legGlideL = 0.38f * moveW - (float) Math.sin(t * 3.1) * 0.12f;
                rLegX = lerp(legGlideR, -0.36f, airW);
                lLegX = lerp(legGlideL, 0.46f, airW);
                rLegZ = 0.08f;
                lLegZ = -0.08f;
            }
            case "ninja" -> {
                float breath = (float) Math.sin(t * 3.6);
                offY = (1.0f - sprintW) * 1.1f + sprintW * 1.85f;
                bodyX = 0.15f + 0.30f * sprintW + 0.06f * (moveW - sprintW);
                bodyY = stride * 0.12f * moveW - 0.34f * swingCurve;
                // Smoothly keep head level as torso leans forward
                headX = head.xRot;
                float sprintArmR = 1.24f + stride * 0.12f;
                float sprintArmL = 1.24f - stride * 0.12f;
                float walkArmR = -0.74f + breath * 0.07f - stride * 0.58f * moveW;
                float walkArmL = 0.32f - breath * 0.07f + stride * 0.58f * moveW;
                rArmX = lerp(walkArmR, sprintArmR, sprintW);
                lArmX = lerp(walkArmL, sprintArmL, sprintW);
                rArmZ = lerp(0.24f, 0.32f, sprintW);
                lArmZ = lerp(-0.32f, -0.32f, sprintW);
                if (swingCurve > 0.01f) {
                    rArmX = lerp(rArmX, -2.05f + swingCurve * 2.35f, Math.min(1f, swingCurve * 1.4f));
                    rArmY = -0.45f + swingCurve * 0.95f;
                }
                float stanceR = -0.18f * (1f - moveW) + (stride * 0.88f * moveW) - stepLiftR * 0.18f * moveW;
                float stanceL = 0.18f * (1f - moveW) + (strideOpp * 0.88f * moveW) - stepLiftL * 0.18f * moveW;
                rLegX = lerp(stanceR, -0.72f, airW);
                lLegX = lerp(stanceL, 0.48f, airW);
                rLegZ = 0.14f;
                lLegZ = -0.14f;
            }
            case "knight" -> {
                bodyX = moveW * 0.09f;
                bodyY = (1f - moveW) * 0.10f + stride * 0.07f * moveW - swingCurve * 0.42f;
                rArmX = -0.66f + stride * 0.54f * moveW - swingCurve * 1.65f;
                rArmZ = 0.22f + (1f - moveW) * 0.08f;
                lArmX = -0.30f + strideOpp * 0.46f * moveW;
                lArmZ = -0.26f;
                lArmY = 0.18f;
                float kLegR = stride * 0.78f * moveW - stepLiftR * 0.12f * moveW;
                float kLegL = strideOpp * 0.78f * moveW - stepLiftL * 0.12f * moveW;
                rLegX = lerp(kLegR, -0.42f, airW);
                lLegX = lerp(kLegL, 0.30f, airW);
                rLegZ = 0.09f;
                lLegZ = -0.09f;
            }
            case "cyber" -> {
                float idleBounce = Math.abs((float) Math.sin(t * 5.2)) * (1f - moveW);
                float runBounce = (stepLiftR + stepLiftL) * 0.55f * moveW;
                offY = -idleBounce * 0.65f - runBounce * 0.85f;
                bodyX = 0.10f * moveW + 0.22f * sprintW;
                bodyY = stride * 0.12f * moveW;
                bodyZ = stride * 0.06f * moveW;
                rArmX = -0.50f * (1f - moveW) - stride * 1.05f * moveW - swingCurve * 1.45f;
                lArmX = -0.40f * (1f - moveW) + stride * 1.05f * moveW;
                rArmZ = 0.22f;
                lArmZ = -0.22f;
                float cLegR = stride * 0.96f * moveW - stepLiftR * 0.24f * moveW;
                float cLegL = strideOpp * 0.96f * moveW - stepLiftL * 0.24f * moveW;
                rLegX = lerp(cLegR, -0.85f, airW);
                lLegX = lerp(cLegL, 0.52f, airW);
                rLegZ = 0.10f;
                lLegZ = -0.10f;
            }
            case "phantom" -> {
                float drift = (float) Math.sin(t * 2.3);
                offY = -3.2f + drift * 1.35f;
                bodyX = 0.14f + 0.28f * sprintW + 0.14f * (moveW - sprintW);
                bodyY = stride * 0.07f * moveW;
                bodyZ = (float) Math.cos(t * 1.9) * 0.08f;
                rArmX = -0.80f + (float) Math.sin(t * 3.1) * 0.14f - swingCurve * 1.1f;
                lArmX = -0.80f + (float) Math.cos(t * 3.1) * 0.14f - swingCurve * 1.1f;
                rArmZ = 0.18f;
                lArmZ = -0.18f;
                rLegX = 0.34f + moveW * 0.38f + (float) Math.sin(t * 2.7) * 0.12f;
                lLegX = 0.42f + moveW * 0.38f - (float) Math.sin(t * 2.7) * 0.12f;
                rLegZ = 0.08f;
                lLegZ = -0.08f;
            }
            default -> {
                return;
            }
        }

        // Preserve sneak crouch height smoothly if crouching
        if (state.isCrouching) {
            offY += 1.0f;
        }

        ObsidianEmoteController.applyConnectedHumanoidRig(
                head, body, rightArm, leftArm, rightLeg, leftLeg,
                headX, headY, headZ,
                bodyX, bodyY, bodyZ,
                hipShiftX, offY,
                rArmX, rArmY, rArmZ,
                lArmX, lArmY, lArmZ,
                rLegX, rLegY, rLegZ,
                lLegX, lLegY, lLegZ,
                packWeight,
                state.isUsingItem
        );
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
