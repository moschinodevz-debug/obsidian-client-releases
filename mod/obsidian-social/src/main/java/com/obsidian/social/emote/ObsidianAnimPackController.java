package com.obsidian.social.emote;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.world.entity.player.Player;

/**
 * Custom Player Animation Packs replacing Vanilla Minecraft idle, walk, sprint,
 * jump, and attack swing animations for Obsidian users (5 Packs: Mage, Ninja, Knight, Cyber, Phantom).
 */
public final class ObsidianAnimPackController {
    private ObsidianAnimPackController() {}

    public static String resolvePack(Player player) {
        if (player == null) return "default";
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
        if (peer != null && peer.animationPack != null && !peer.animationPack.isBlank()) {
            return peer.animationPack;
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && player == mc.player) {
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
        if (player == null || state == null) return;
        if (player.isPassenger() || player.isSleeping() || state.isFallFlying || state.swimAmount > 0.1f) {
            return;
        }
        String pack = resolvePack(player);
        if (pack == null || pack.isBlank() || "default".equalsIgnoreCase(pack)) {
            return;
        }

        float packWeight = Math.max(0.0f, Math.min(1.0f, 1.0f - emoteBlendOut));
        if (packWeight <= 0.02f) return;

        double t = System.currentTimeMillis() / 1000.0;
        float speed = Math.max(0.0f, Math.min(1.5f, state.walkAnimationSpeed));
        float walkPos = state.walkAnimationPos;
        float moveWeight = Math.min(1.0f, speed * 1.85f);
        boolean sprinting = player.isSprinting() || speed > 0.72f;
        boolean airborne = !player.onGround();
        float swing = Math.max(0.0f, state.swingAnimation);
        float swingCurve = swing > 0.001f ? (float) Math.sin(Math.sqrt(swing) * Math.PI) : 0.0f;

        float headOffX = 0f, headOffY = 0f, headOffZ = 0f;
        float bodyX = 0f, bodyY = 0f, bodyZ = 0f, offY = 0f;
        float rArmX = 0f, rArmY = 0f, rArmZ = 0f;
        float lArmX = 0f, lArmY = 0f, lArmZ = 0f;
        float rLegX = 0f, rLegZ = 0f, lLegX = 0f, lLegZ = 0f;

        switch (pack.toLowerCase()) {
            case "mage" -> {
                // Arcane floating posture: gentle levitation, gliding sprint, mystic dual-cast swing
                float floatBob = (float) Math.sin(t * 2.8) * 1.15f;
                float sway = (float) Math.sin(t * 1.8);
                offY = -2.2f + floatBob - (sprinting ? 1.1f : 0f);
                bodyX = moveWeight * (sprinting ? 0.34f : 0.16f);
                bodyZ = sway * 0.04f;
                rArmX = -0.45f - moveWeight * 0.35f + sway * 0.12f - swingCurve * 1.35f;
                lArmX = -0.45f - moveWeight * 0.35f - sway * 0.12f - swingCurve * 0.95f;
                rArmZ = 0.28f + moveWeight * 0.25f;
                lArmZ = -0.28f - moveWeight * 0.25f;
                rLegX = 0.28f * moveWeight + (float) Math.sin(t * 3.1) * 0.10f;
                lLegX = 0.42f * moveWeight - (float) Math.sin(t * 3.1) * 0.10f;
                if (airborne) {
                    rLegX = -0.35f;
                    lLegX = 0.48f;
                }
            }
            case "ninja" -> {
                // Shinobi stealth crouch idle, classic Naruto swept-arm sprint, sharp katana slash
                float breath = (float) Math.sin(t * 3.6);
                float cycle = (float) Math.sin(walkPos * 0.85f);
                offY = (1.0f - moveWeight) * 1.4f + (sprinting ? 1.8f : 0.4f * moveWeight);
                bodyX = 0.18f + (sprinting ? 0.46f : 0.16f * moveWeight);
                headOffX = -bodyX * 0.55f;
                if (sprinting) {
                    rArmX = 1.25f + cycle * 0.12f;
                    lArmX = 1.25f - cycle * 0.12f;
                    rArmZ = 0.32f;
                    lArmZ = -0.32f;
                } else {
                    rArmX = -0.78f + breath * 0.08f - cycle * 0.45f * moveWeight;
                    lArmX = 0.35f - breath * 0.08f + cycle * 0.45f * moveWeight;
                    rArmZ = 0.28f;
                    lArmZ = -0.36f;
                }
                if (swingCurve > 0.01f) {
                    rArmX = -2.1f + swingCurve * 2.4f;
                    rArmY = -0.45f + swingCurve * 0.95f;
                    bodyY = -0.32f * swingCurve;
                }
                rLegX = -0.22f * (1f - moveWeight) + cycle * 1.05f * speed;
                lLegX = 0.22f * (1f - moveWeight) - cycle * 1.05f * speed;
                rLegZ = 0.16f;
                lLegZ = -0.16f;
                if (airborne) {
                    rLegX = -0.85f;
                    lLegX = 0.52f;
                }
            }
            case "knight" -> {
                // Heroic broad-shouldered guard stance, heavy resolute march, diagonal overhead cleave
                float step = (float) Math.sin(walkPos * 0.72f);
                bodyX = moveWeight * 0.10f;
                bodyY = (1f - moveWeight) * 0.12f - swingCurve * 0.45f;
                rArmX = -0.68f + step * 0.48f * speed - swingCurve * 1.65f;
                rArmZ = 0.22f + (1f - moveWeight) * 0.10f;
                lArmX = -0.32f - step * 0.42f * speed;
                lArmZ = -0.28f;
                lArmY = 0.22f;
                rLegX = step * 0.85f * speed;
                lLegX = -step * 0.85f * speed;
                rLegZ = 0.10f;
                lLegZ = -0.10f;
                if (airborne) {
                    rLegX = -0.45f;
                    lLegX = 0.32f;
                    rArmX = -1.15f;
                }
            }
            case "cyber" -> {
                // Parkour velocity: energetic hip bounce, forward sprint lean, high-knee drive & vault leap
                float bounce = Math.abs((float) Math.sin(t * 5.2)) * (1f - moveWeight);
                float step = (float) Math.sin(walkPos * 0.92f);
                offY = -bounce * 0.7f + (moveWeight > 0.2f ? Math.abs(step) * -0.9f * moveWeight : 0f);
                bodyX = sprinting ? 0.32f : 0.12f * moveWeight;
                bodyZ = step * 0.08f * moveWeight;
                rArmX = -0.55f * (1f - moveWeight) - step * 1.25f * speed - swingCurve * 1.45f;
                lArmX = -0.42f * (1f - moveWeight) + step * 1.25f * speed;
                rArmZ = 0.22f;
                lArmZ = -0.22f;
                rLegX = step * 1.15f * speed;
                lLegX = -step * 1.15f * speed;
                if (airborne) {
                    rArmX = -1.65f;
                    lArmX = -1.15f;
                    rLegX = -0.95f;
                    lLegX = 0.55f;
                }
            }
            case "phantom" -> {
                // Eerie weightless wraith hover, trailing ghost legs, reaching spectral claws
                float drift = (float) Math.sin(t * 2.3);
                offY = -3.4f + drift * 1.45f;
                bodyX = 0.16f + moveWeight * 0.36f;
                bodyZ = (float) Math.cos(t * 1.9) * 0.09f;
                headOffZ = -bodyZ * 0.6f;
                rArmX = -0.82f + (float) Math.sin(t * 3.1) * 0.14f - swingCurve * 1.1f;
                lArmX = -0.82f + (float) Math.cos(t * 3.1) * 0.14f - swingCurve * 1.1f;
                rArmZ = 0.18f;
                lArmZ = -0.18f;
                rLegX = 0.36f + moveWeight * 0.42f + (float) Math.sin(t * 2.7) * 0.12f;
                lLegX = 0.44f + moveWeight * 0.42f - (float) Math.sin(t * 2.7) * 0.12f;
            }
            default -> {
                return;
            }
        }

        head.xRot += headOffX * packWeight;
        head.zRot += headOffZ * packWeight;
        head.y += offY * packWeight;

        body.xRot = lerp(body.xRot, bodyX, packWeight);
        body.yRot = lerp(body.yRot, bodyY, packWeight);
        body.zRot = lerp(body.zRot, bodyZ, packWeight);
        body.y += offY * packWeight;

        if (!state.isUsingItem) {
            rightArm.xRot = lerp(rightArm.xRot, rArmX, packWeight);
            rightArm.yRot = lerp(rightArm.yRot, rArmY, packWeight);
            rightArm.zRot = lerp(rightArm.zRot, rArmZ, packWeight);
            leftArm.xRot = lerp(leftArm.xRot, lArmX, packWeight);
            leftArm.yRot = lerp(leftArm.yRot, lArmY, packWeight);
            leftArm.zRot = lerp(leftArm.zRot, lArmZ, packWeight);
        }
        rightArm.y += offY * packWeight;
        leftArm.y += offY * packWeight;

        rightLeg.xRot = lerp(rightLeg.xRot, rLegX, packWeight);
        rightLeg.zRot = lerp(rightLeg.zRot, rLegZ, packWeight);
        rightLeg.y += offY * packWeight;

        leftLeg.xRot = lerp(leftLeg.xRot, lLegX, packWeight);
        leftLeg.zRot = lerp(leftLeg.zRot, lLegZ, packWeight);
        leftLeg.y += offY * packWeight;
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
