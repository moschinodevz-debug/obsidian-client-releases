package com.obsidian.social.schematic;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayList;
import java.util.List;

/**
 * High-visibility Litematica-style 3D hologram renderer (shader-safe & Vulkan-safe):
 * - Full 12-edge glowing blueprint wireframes + directional shaded translucent block faces
 * - Subtle violet ghost preview for the next layer (curY + 1) when in Layer mode
 * - Glowing schematic bounding box + emerald anchor beacon post at the origin corner
 * - Wrong blocks pulse crimson; correctly placed blocks disappear automatically
 */
public final class ObsidianSchematicRenderer {
    private static final Identifier TEX_WHITE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    private static final int MAX_GHOSTS_PER_FRAME = 1400;
    private static final double MAX_DIST_SQ = 56.0 * 56.0;
    private static final List<GhostDraw> REUSABLE_DRAWS = new ArrayList<>(512);

    private record GhostDraw(
            float x, float y, float z,
            int r, int g, int b, int fillAlpha,
            int edgeR, int edgeG, int edgeB, int edgeAlpha,
            boolean wrong, boolean previewOnly
    ) {}

    private ObsidianSchematicRenderer() {}

    public static void render(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        if (!ObsidianSchematicManager.isVisible() || !ObsidianSchematicManager.isAnchored()) return;
        ObsidianSchematicManager.ActiveSchematic s = ObsidianSchematicManager.getActive();
        if (s == null || s.blocks.isEmpty() || ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        boolean layerOnly = ObsidianSchematicManager.isLayerOnly();
        int curY = ObsidianSchematicManager.getCurrentLayerY();
        long now = System.currentTimeMillis();
        float pulse = 0.5f + 0.5f * (float) Math.sin(now * 0.0065);

        List<GhostDraw> draws = REUSABLE_DRAWS;
        draws.clear();
        BlockPos.MutableBlockPos mpos = new BlockPos.MutableBlockPos();

        for (ObsidianSchematicManager.SchematicBlock sb : s.blocks) {
            if (draws.size() >= MAX_GHOSTS_PER_FRAME) break;
            boolean isCurLayer = sb.ly() == curY;
            boolean isNextPreview = layerOnly && sb.ly() == curY + 1;
            if (layerOnly && !isCurLayer && !isNextPreview) continue;
            if (sb.paletteIndex() < 0 || sb.paletteIndex() >= s.palette.size()) continue;
            ObsidianSchematicManager.PaletteEntry pe = s.palette.get(sb.paletteIndex());
            if (pe.block() == Blocks.AIR) continue;

            int[] wp = ObsidianSchematicManager.toWorldPos(sb.lx(), sb.ly(), sb.lz());
            double dx = (wp[0] + 0.5) - cam.x;
            double dy = (wp[1] + 0.5) - cam.y;
            double dz = (wp[2] + 0.5) - cam.z;
            if (dx * dx + dy * dy + dz * dz > MAX_DIST_SQ) continue;

            mpos.set(wp[0], wp[1], wp[2]);
            BlockState ws = mc.level.getBlockState(mpos);
            if (ws.getBlock() == pe.block()) continue; // Correctly placed!

            boolean wrong = !ws.isAir() && !ws.canBeReplaced();
            float rx = (float) (wp[0] - cam.x);
            float ry = (float) (wp[1] - cam.y);
            float rz = (float) (wp[2] - cam.z);

            if (wrong && !isNextPreview) {
                int fa = Math.round(120 + pulse * 65);
                draws.add(new GhostDraw(rx, ry, rz, 239, 68, 68, fa, 255, 130, 130, 245, true, false));
            } else if (isNextPreview) {
                int pr = (pe.rgb() >> 16) & 0xFF;
                int pg = (pe.rgb() >> 8) & 0xFF;
                int pb = pe.rgb() & 0xFF;
                draws.add(new GhostDraw(rx, ry, rz, pr, pg, pb, 28, 168, 85, 247, 115, false, true));
            } else {
                int pr = (pe.rgb() >> 16) & 0xFF;
                int pg = (pe.rgb() >> 8) & 0xFF;
                int pb = pe.rgb() & 0xFF;
                int fa = isCurLayer ? 105 : 54;
                int er = isCurLayer ? 56 : 168;
                int eg = isCurLayer ? 225 : 85;
                int eb = isCurLayer ? 255 : 247;
                draws.add(new GhostDraw(rx, ry, rz, pr, pg, pb, fa, er, eg, eb, isCurLayer ? 235 : 155, false, false));
            }
        }

        // Compute world bounding box of the entire schematic
        int[] p0 = ObsidianSchematicManager.toWorldPos(0, 0, 0);
        int[] p1 = ObsidianSchematicManager.toWorldPos(Math.max(0, s.width - 1), Math.max(0, s.height - 1), Math.max(0, s.length - 1));
        float minX = (float) (Math.min(p0[0], p1[0]) - cam.x);
        float minY = (float) (Math.min(p0[1], p1[1]) - cam.y);
        float minZ = (float) (Math.min(p0[2], p1[2]) - cam.z);
        float maxX = (float) (Math.max(p0[0], p1[0]) + 1.0 - cam.x);
        float maxY = (float) (Math.max(p0[1], p1[1]) + 1.0 - cam.y);
        float maxZ = (float) (Math.max(p0[2], p1[2]) + 1.0 - cam.z);
        float anchorX = (float) (ObsidianSchematicManager.getOriginX() + 0.5 - cam.x);
        float anchorY = (float) (ObsidianSchematicManager.getOriginY() - cam.y);
        float anchorZ = (float) (ObsidianSchematicManager.getOriginZ() + 0.5 - cam.z);
        float beaconH = Math.max(2.5f, Math.min(8.0f, s.height + 1.2f));
        float layerYWorld = (float) (ObsidianSchematicManager.getOriginY() + curY - cam.y);

        col.submitCustomGeometry(ps, RenderTypes.entityTranslucentEmissive(TEX_WHITE), (pose, vc) -> {
            // 1. Subtle glowing bounding box around the entire schematic + active layer ring
            emitWireframeBox(pose, vc, minX, minY, minZ, maxX, maxY, maxZ, 0.022f, 56, 189, 248, 125);
            if (layerOnly) {
                emitHorizontalRing(pose, vc, minX - 0.02f, layerYWorld + 0.01f, minZ - 0.02f,
                        maxX + 0.02f, maxZ + 0.02f, 0.032f, 34, 211, 238, Math.round(160 + pulse * 70));
            }
            // Emerald anchor beacon post at origin corner
            emitShadedBox(pose, vc, anchorX - 0.055f, anchorY, anchorZ - 0.055f,
                    anchorX + 0.055f, anchorY + beaconH, anchorZ + 0.055f, 16, 185, 129, 175);

            // 2. Render every unplaced / preview / wrong schematic block
            for (GhostDraw d : draws) {
                float pad = d.wrong ? -0.01f : (d.previewOnly ? 0.09f : 0.035f);
                float x0 = d.x + pad, y0 = d.y + pad, z0 = d.z + pad;
                float x1 = d.x + 1.0f - pad, y1 = d.y + 1.0f - pad, z1 = d.z + 1.0f - pad;
                emitShadedBox(pose, vc, x0, y0, z0, x1, y1, z1, d.r, d.g, d.b, d.fillAlpha);
                if (!d.previewOnly) {
                    emitWireframeBox(pose, vc, d.x + 0.01f, d.y + 0.01f, d.z + 0.01f,
                            d.x + 0.99f, d.y + 0.99f, d.z + 0.99f,
                            d.wrong ? 0.028f : 0.020f,
                            d.edgeR, d.edgeG, d.edgeB, d.edgeAlpha);
                } else {
                    emitWireframeBox(pose, vc, d.x + 0.07f, d.y + 0.07f, d.z + 0.07f,
                            d.x + 0.93f, d.y + 0.93f, d.z + 0.93f,
                            0.014f, d.edgeR, d.edgeG, d.edgeB, d.edgeAlpha);
                }
            }
        });
    }

    /**
     * Directional shaded translucent box so blocks read clearly in 3D from every angle.
     */
    private static void emitShadedBox(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            int r, int g, int b, int a
    ) {
        int L = 0x00F000F0;
        int tr = Math.min(255, Math.round(r * 1.15f + 16));
        int tg = Math.min(255, Math.round(g * 1.15f + 16));
        int tb = Math.min(255, Math.round(b * 1.15f + 16));
        int sr = Math.round(r * 0.90f);
        int sg = Math.round(g * 0.90f);
        int sb = Math.round(b * 0.90f);
        int br = Math.round(r * 0.65f);
        int bg = Math.round(g * 0.65f);
        int bb = Math.round(b * 0.65f);

        // Front (+Z)
        quad(pose, vc, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b, a, L, 0, 0, 1);
        // Back (-Z)
        quad(pose, vc, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b, a, L, 0, 0, -1);
        // Top (+Y) brightest
        quad(pose, vc, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, tr, tg, tb, Math.min(255, a + 24), L, 0, 1, 0);
        // Bottom (-Y) darkest
        quad(pose, vc, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, br, bg, bb, Math.max(12, a - 14), L, 0, -1, 0);
        // Right (+X)
        quad(pose, vc, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, sr, sg, sb, a, L, 1, 0, 0);
        // Left (-X)
        quad(pose, vc, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, sr, sg, sb, a, L, -1, 0, 0);
    }

    /**
     * Full 12-edge glowing blueprint wireframe cube.
     */
    private static void emitWireframeBox(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            float t, int r, int g, int b, int a
    ) {
        // 4 vertical edges
        emitFlatBox(pose, vc, x0, y0, z0, x0 + t, y1, z0 + t, r, g, b, a);
        emitFlatBox(pose, vc, x1 - t, y0, z0, x1, y1, z0 + t, r, g, b, a);
        emitFlatBox(pose, vc, x0, y0, z1 - t, x0 + t, y1, z1, r, g, b, a);
        emitFlatBox(pose, vc, x1 - t, y0, z1 - t, x1, y1, z1, r, g, b, a);
        // 4 bottom horizontal edges
        emitFlatBox(pose, vc, x0, y0, z0, x1, y0 + t, z0 + t, r, g, b, a);
        emitFlatBox(pose, vc, x0, y0, z1 - t, x1, y0 + t, z1, r, g, b, a);
        emitFlatBox(pose, vc, x0, y0, z0, x0 + t, y0 + t, z1, r, g, b, a);
        emitFlatBox(pose, vc, x1 - t, y0, z0, x1, y0 + t, z1, r, g, b, a);
        // 4 top horizontal edges
        emitFlatBox(pose, vc, x0, y1 - t, z0, x1, y1, z0 + t, r, g, b, a);
        emitFlatBox(pose, vc, x0, y1 - t, z1 - t, x1, y1, z1, r, g, b, a);
        emitFlatBox(pose, vc, x0, y1 - t, z0, x0 + t, y1, z1, r, g, b, a);
        emitFlatBox(pose, vc, x1 - t, y1 - t, z0, x1, y1, z1, r, g, b, a);
    }

    private static void emitHorizontalRing(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y, float z0, float x1, float z1,
            float t, int r, int g, int b, int a
    ) {
        emitFlatBox(pose, vc, x0, y, z0, x1, y + t, z0 + t, r, g, b, a);
        emitFlatBox(pose, vc, x0, y, z1 - t, x1, y + t, z1, r, g, b, a);
        emitFlatBox(pose, vc, x0, y, z0, x0 + t, y + t, z1, r, g, b, a);
        emitFlatBox(pose, vc, x1 - t, y, z0, x1, y + t, z1, r, g, b, a);
    }

    private static void emitFlatBox(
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
