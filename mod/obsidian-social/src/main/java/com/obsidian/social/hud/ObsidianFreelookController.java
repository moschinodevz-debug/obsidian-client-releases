package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;

/**
 * Hold-ALT 360-degree Freelook controller for MC 26.x (SDL3 InputConstants).
 * Holding Left ALT switches the camera to 3rd person and lets the player orbit freely
 * while keeping their player yaw/pitch completely frozen so movement, mining, placing,
 * and combat continue in the locked direction. Releasing ALT restores the original view.
 */
public final class ObsidianFreelookController {
    private static volatile boolean active = false;
    private static CameraType savedCameraType = CameraType.FIRST_PERSON;
    private static volatile float cameraYaw = 0.0f;
    private static volatile float cameraPitch = 0.0f;

    private ObsidianFreelookController() {}

    public static void poll() {
        Minecraft mc = Minecraft.getInstance();
        boolean canRun = ObsidianHudConfig.isFreelookEnabled()
                && !ObsidianFreecamController.isActive()
                && mc != null
                && mc.player != null
                && mc.level != null
                && mc.gui.screen() == null
                && mc.isWindowActive();

        boolean altPressed = canRun && InputConstants.isKeyDown(InputConstants.KEY_LALT);

        if (altPressed && !active) {
            savedCameraType = mc.options != null ? mc.options.getCameraType() : CameraType.FIRST_PERSON;
            if (savedCameraType == null) savedCameraType = CameraType.FIRST_PERSON;
            cameraYaw = mc.player.getYRot();
            cameraPitch = mc.player.getXRot();
            active = true;
            if (mc.options != null) {
                mc.options.setCameraType(
                        ObsidianHudConfig.isFreelookThirdPersonBack()
                                ? CameraType.THIRD_PERSON_BACK
                                : CameraType.THIRD_PERSON_FRONT
                );
            }
        } else if (!altPressed && active) {
            active = false;
            if (mc != null && mc.options != null) {
                mc.options.setCameraType(savedCameraType != null ? savedCameraType : CameraType.FIRST_PERSON);
            }
        }
    }

    public static boolean isActive() {
        return active;
    }

    public static float getCameraYaw() {
        return cameraYaw;
    }

    public static float getCameraPitch() {
        return cameraPitch;
    }

    public static boolean handleMouseTurn(double yawDelta, double pitchDelta) {
        poll();
        if (!active) {
            return false;
        }
        cameraYaw += (float) (yawDelta * 0.15);
        float pitchStep = (float) (pitchDelta * 0.15);
        if (ObsidianHudConfig.isFreelookInvertPitch()) {
            pitchStep = -pitchStep;
        }
        cameraPitch = Math.max(-90.0f, Math.min(90.0f, cameraPitch + pitchStep));
        return true;
    }
}
