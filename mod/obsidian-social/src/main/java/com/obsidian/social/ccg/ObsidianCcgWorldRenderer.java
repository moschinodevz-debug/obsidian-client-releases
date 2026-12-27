package com.obsidian.social.ccg;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.ui.IrisBridge;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;

import java.util.List;

/**
 * Renders 3D floating glowing Trading Post emblems and compact HUD labels
 * above Survival Trading Posts created via Obsidian CCG ([Y]).
 */
public final class ObsidianCcgWorldRenderer {
    private static final Identifier TEX_WHITE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    private static final double MAX_SPOT_DIST_SQ = 96.0 * 96.0;

    private ObsidianCcgWorldRenderer() {}

    public static void renderWorldSpots(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        List<ObsidianCcgManager.TradingSpot> spots = ObsidianCcgManager.getCurrentWorldSpots();
        if (spots == null || spots.isEmpty()) return;
        if (ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        if (IrisBridge.isRenderingShadowPass()) return;

        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        double t = System.currentTimeMillis() / 1000.0;
        float bob = (float) Math.sin(t * 2.6) * 0.14f;
        float yaw = (float) ((t * 48.0) % 360.0);

        RenderType iconRt = RenderTypes.entityTranslucentEmissive(ObsidianCcgCatalog.TEX_TRADE_SPOT);
        RenderType ringRt = RenderTypes.entityTranslucentEmissive(TEX_WHITE);

        for (ObsidianCcgManager.TradingSpot spot : spots) {
            double rx = (spot.x + 0.5) - cam.x;
            double ry = (spot.y + 0.5) - cam.y;
            double rz = (spot.z + 0.5) - cam.z;
            double dSq = rx * rx + ry * ry + rz * rz;
            if (dSq > MAX_SPOT_DIST_SQ) continue;

            // Floating rotating Trading Post double-card emblem
            ps.pushPose();
            ps.translate((float) rx, (float) (ry + 1.55 + bob), (float) rz);
            ps.rotate(Axis.YP.rotationDegrees(yaw));
            col.submitCustomGeometry(ps, iconRt, (pose, vc) -> {
                float s = 0.52f;
                int L = 0x00F000F0;
                // Front face
                vc.addVertex(pose, -s, -s, 0f).setColor(255, 255, 255, 255).setUv(0f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, 1f);
                vc.addVertex(pose, s, -s, 0f).setColor(255, 255, 255, 255).setUv(1f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, 1f);
                vc.addVertex(pose, s, s, 0f).setColor(255, 255, 255, 255).setUv(1f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, 1f);
                vc.addVertex(pose, -s, s, 0f).setColor(255, 255, 255, 255).setUv(0f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, 1f);
                // Back face
                vc.addVertex(pose, s, -s, 0f).setColor(255, 255, 255, 255).setUv(0f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, -1f);
                vc.addVertex(pose, -s, -s, 0f).setColor(255, 255, 255, 255).setUv(1f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, -1f);
                vc.addVertex(pose, -s, s, 0f).setColor(255, 255, 255, 255).setUv(1f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, -1f);
                vc.addVertex(pose, s, s, 0f).setColor(255, 255, 255, 255).setUv(0f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 0f, -1f);
            });
            ps.popPose();

            // Subtle emerald/gold base halo ring hugging the selected Trading Post block
            ps.pushPose();
            ps.translate((float) rx, (float) (ry + 0.56), (float) rz);
            final int rr = spot.inRange ? 16 : 245;
            final int gg = spot.inRange ? 215 : 158;
            final int bb = spot.inRange ? 129 : 11;
            col.submitCustomGeometry(ps, ringRt, (pose, vc) -> {
                emitFlatEdge(pose, vc, -0.56f, 0.56f, 0.52f, 0.56f, rr, gg, bb, 190);
                emitFlatEdge(pose, vc, -0.56f, 0.56f, -0.56f, -0.52f, rr, gg, bb, 190);
                emitFlatEdge(pose, vc, -0.56f, -0.52f, -0.52f, 0.52f, rr, gg, bb, 190);
                emitFlatEdge(pose, vc, 0.52f, 0.56f, -0.52f, 0.52f, rr, gg, bb, 190);
            });
            ps.popPose();
        }
    }

    public static void renderHudLabels(GuiGraphicsExtractor g, Minecraft mc) {
        if (g == null || mc == null || mc.level == null || mc.player == null || mc.gui.screen() != null) return;
        List<ObsidianCcgManager.TradingSpot> spots = ObsidianCcgManager.getCurrentWorldSpots();
        if (spots == null || spots.isEmpty()) return;

        Font font = mc.font;
        int sw = g.guiWidth();
        int sh = g.guiHeight();
        Vec3 camPos = mc.gameRenderer.mainCamera().position();

        for (ObsidianCcgManager.TradingSpot spot : spots) {
            Vec3 target = new Vec3(spot.x + 0.5, spot.y + 2.45, spot.z + 0.5);
            double dist = camPos.distanceTo(target);
            if (dist < 1.2 || dist > 28.0) continue;
            float[] proj = ObsidianWaypointManager.projectWorldToScreen(target, mc, sw, sh);
            if (proj == null) continue;

            int sx = Math.round(proj[0]);
            int sy = Math.round(proj[1]);
            if (sx < -60 || sx > sw + 60 || sy < -20 || sy > sh + 20) continue;

            String label = spot.inRange
                    ? ("POSTO SCAMBI: " + spot.name + "  [Y] SCAMBIA")
                    : ("POSTO SCAMBI: " + spot.name + " (" + Math.round(dist) + "m)");
            int textW = font.width(label);
            int pillW = textW + 14;
            int pillH = 14;
            int px = Math.max(4, Math.min(sw - pillW - 4, sx - pillW / 2));
            int py = Math.max(20, Math.min(sh - 24, sy - 7));
            int border = spot.inRange ? 0xCC10B981 : 0xAAF59E0B;

            ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, pillW, pillH, 0xD40B0D14);
            g.outline(px, py, pillW, pillH, border);
            g.text(font, label, px + 7, py + 3, spot.inRange ? 0xFF6EE7B7 : 0xFFFDE68A, true);
        }
    }

    private static void emitFlatEdge(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float x1, float z0, float z1,
            int r, int g, int b, int a
    ) {
        int L = 0x00F000F0;
        vc.addVertex(pose, x0, 0f, z0).setColor(r, g, b, a).setUv(0f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 1f, 0f);
        vc.addVertex(pose, x0, 0f, z1).setColor(r, g, b, a).setUv(0f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 1f, 0f);
        vc.addVertex(pose, x1, 0f, z1).setColor(r, g, b, a).setUv(1f, 1f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 1f, 0f);
        vc.addVertex(pose, x1, 0f, z0).setColor(r, g, b, a).setUv(1f, 0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(L).setNormal(pose, 0f, 1f, 0f);
    }
}
