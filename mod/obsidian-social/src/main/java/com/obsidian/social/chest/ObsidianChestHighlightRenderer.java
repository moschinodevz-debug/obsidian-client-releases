package com.obsidian.social.chest;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.ui.IrisBridge;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.phys.Vec3;

import java.util.List;

/**
 * Dual-layer chest highlight renderer (100% OpenGL / Sodium / Iris / Vulkan safe):
 * 1) 3D pulsing golden-violet wireframe box + translucent glow + thin vertical marker beam
 * 2) Through-walls 2D screen-space pill marker displaying item icon, count, and distance
 */
public final class ObsidianChestHighlightRenderer {
    private static final Identifier TEX_WHITE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");

    private ObsidianChestHighlightRenderer() {}

    public static void render(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        if (!ObsidianChestSearchManager.hasActiveHighlights()) return;
        if (ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        if (IrisBridge.isRenderingShadowPass()) return;
        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        List<ObsidianChestSearchManager.HighlightedChest> list = ObsidianChestSearchManager.getActiveHighlights();
        if (list.isEmpty()) return;

        double pulse = 0.5 + 0.5 * Math.sin(System.currentTimeMillis() * 0.008);
        int fillA = (int) Math.round(70 + pulse * 48);
        int edgeA = (int) Math.round(200 + pulse * 55);

        col.submitCustomGeometry(ps, RenderTypes.entityTranslucentEmissive(TEX_WHITE), (pose, vc) -> {
            for (ObsidianChestSearchManager.HighlightedChest h : list) {
                int minX = h.pos().getX();
                int minY = h.pos().getY();
                int minZ = h.pos().getZ();
                int maxX = minX + 1;
                int maxY = minY + 1;
                int maxZ = minZ + 1;
                if (h.partnerPos() != null) {
                    minX = Math.min(minX, h.partnerPos().getX());
                    minY = Math.min(minY, h.partnerPos().getY());
                    minZ = Math.min(minZ, h.partnerPos().getZ());
                    maxX = Math.max(maxX, h.partnerPos().getX() + 1);
                    maxY = Math.max(maxY, h.partnerPos().getY() + 1);
                    maxZ = Math.max(maxZ, h.partnerPos().getZ() + 1);
                }

                float x0 = (float) (minX - 0.02 - cam.x);
                float y0 = (float) (minY - 0.02 - cam.y);
                float z0 = (float) (minZ - 0.02 - cam.z);
                float x1 = (float) (maxX + 0.02 - cam.x);
                float y1 = (float) (maxY + 0.02 - cam.y);
                float z1 = (float) (maxZ + 0.02 - cam.z);

                // Pulsing golden translucent shell + bright wireframe edges
                emitBox(pose, vc, x0, y0, z0, x1, y1, z1, 245, 158, 11, fillA);
                emitWireframe(pose, vc, x0, y0, z0, x1, y1, z1, 0.032f, 253, 224, 71, edgeA);

                // Slim vertical beacon above chest so you spot it over terrain/fences
                float cx = (x0 + x1) * 0.5f;
                float cz = (z0 + z1) * 0.5f;
                emitBox(pose, vc, cx - 0.05f, y1, cz - 0.05f, cx + 0.05f, y1 + 3.2f, cz + 0.05f, 168, 85, 247, 130);
            }
        });
    }

    public static void renderHudMarkers(GuiGraphicsExtractor g, Minecraft mc) {
        if (!ObsidianHudConfig.isChestSearchThroughWalls()) return;
        if (!ObsidianChestSearchManager.hasActiveHighlights()) return;
        if (g == null || mc == null || mc.level == null || mc.player == null || mc.gui.screen() != null) return;

        List<ObsidianChestSearchManager.HighlightedChest> list = ObsidianChestSearchManager.getActiveHighlights();
        if (list.isEmpty()) return;

        Font font = mc.font;
        int sw = g.guiWidth();
        int sh = g.guiHeight();
        Vec3 camPos = mc.gameRenderer.mainCamera().position();
        double pulse = 0.5 + 0.5 * Math.sin(System.currentTimeMillis() * 0.008);
        int borderRgb = pulse > 0.5 ? 0xFBBF24 : 0xC084FC;

        for (ObsidianChestSearchManager.HighlightedChest h : list) {
            double cx = h.pos().getX() + 0.5;
            double cy = h.pos().getY() + 0.55;
            double cz = h.pos().getZ() + 0.5;
            if (h.partnerPos() != null) {
                cx = (cx + h.partnerPos().getX() + 0.5) * 0.5;
                cy = (cy + h.partnerPos().getY() + 0.55) * 0.5;
                cz = (cz + h.partnerPos().getZ() + 0.5) * 0.5;
            }
            Vec3 center = new Vec3(cx, cy, cz);
            double dist = camPos.distanceTo(center);
            float[] proj = ObsidianWaypointManager.projectWorldToScreen(center, mc, sw, sh);
            if (proj == null) continue;

            int sx = Math.max(24, Math.min(sw - 24, Math.round(proj[0])));
            int sy = Math.max(28, Math.min(sh - 28, Math.round(proj[1])));
            String text = "x" + h.count() + "  " + Math.round(dist) + "m";
            int tw = font.width(text);
            int pillW = tw + 24;
            int pillH = 16;
            int px = Math.max(4, Math.min(sw - pillW - 4, sx - pillW / 2));
            int py = Math.max(18, Math.min(sh - pillH - 4, sy - pillH / 2));

            g.fill(px, py, px + pillW, py + pillH, 0xD80A0C14);
            g.outline(px, py, pillW, pillH, 0xFF000000 | borderRgb);
            ItemStack icon = ObsidianChestSearchManager.resolveIconStack(h.itemId());
            g.pose().pushMatrix();
            g.pose().translate(px + 2.0f, py + 2.0f);
            g.pose().scale(0.75f, 0.75f);
            g.fakeItem(icon, 0, 0);
            g.pose().popMatrix();
            g.text(font, text, px + 18, py + 4, 0xFFFDE68A, true);
        }
    }

    private static void emitWireframe(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            float t, int r, int g, int b, int a
    ) {
        emitBox(pose, vc, x0, y0, z0, x0 + t, y1, z0 + t, r, g, b, a);
        emitBox(pose, vc, x1 - t, y0, z0, x1, y1, z0 + t, r, g, b, a);
        emitBox(pose, vc, x0, y0, z1 - t, x0 + t, y1, z1, r, g, b, a);
        emitBox(pose, vc, x1 - t, y0, z1 - t, x1, y1, z1, r, g, b, a);
        emitBox(pose, vc, x0, y0, z0, x1, y0 + t, z0 + t, r, g, b, a);
        emitBox(pose, vc, x0, y0, z1 - t, x1, y0 + t, z1, r, g, b, a);
        emitBox(pose, vc, x0, y0, z0, x0 + t, y0 + t, z1, r, g, b, a);
        emitBox(pose, vc, x1 - t, y0, z0, x1, y0 + t, z1, r, g, b, a);
        emitBox(pose, vc, x0, y1 - t, z0, x1, y1, z0 + t, r, g, b, a);
        emitBox(pose, vc, x0, y1 - t, z1 - t, x1, y1, z1, r, g, b, a);
        emitBox(pose, vc, x0, y1 - t, z0, x0 + t, y1, z1, r, g, b, a);
        emitBox(pose, vc, x1 - t, y1 - t, z0, x1, y1, z1, r, g, b, a);
    }

    private static void emitBox(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            int r, int g, int b, int a
    ) {
        int L = 0x00F000F0;
        quad(pose, vc, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b, a, L, 0, 0, 1);
        quad(pose, vc, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b, a, L, 0, 0, -1);
        quad(pose, vc, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b, a, L, 0, 1, 0);
        quad(pose, vc, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b, a, L, 0, -1, 0);
        quad(pose, vc, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b, a, L, 1, 0, 0);
        quad(pose, vc, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b, a, L, -1, 0, 0);
    }

    private static void quad(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            float x2, float y2, float z2, float x3, float y3, float z3,
            int r, int g, int b, int a, int light, float nx, float ny, float nz
    ) {
        vc.addVertex(pose, x0, y0, z0).setColor(r, g, b, a).setUv(0, 0).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x1, y1, z1).setColor(r, g, b, a).setUv(1, 0).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x2, y2, z2).setColor(r, g, b, a).setUv(1, 1).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x3, y3, z3).setColor(r, g, b, a).setUv(0, 1).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
    }
}
