package com.obsidian.social.schematic;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.Vec3;

import net.minecraft.resources.Identifier;
import java.util.ArrayList;
import java.util.List;

/**
 * Renders shader-safe & Vulkan-safe 3D ghost holograms for the active Obsidian Schematic.
 * - Unplaced blocks on active layer: translucent palette-colored cube + crisp cyan/violet edges
 * - Wrong blocks placed: pulsing red highlight box
 * - Correctly placed blocks: disappear automatically!
 */
public final class ObsidianSchematicRenderer {
    private static final Identifier TEX_WHITE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    private static final int MAX_GHOSTS_PER_FRAME = 1200;
    private static final double MAX_DIST_SQ = 42.0 * 42.0;

    private record GhostDraw(float x, float y, float z, int r, int g, int b, int fillAlpha, int edgeR, int edgeG, int edgeB, boolean wrong) {}

    private ObsidianSchematicRenderer() {}

    public static void render(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        if (!ObsidianSchematicManager.isVisible() || !ObsidianSchematicManager.isAnchored()) return;
        ObsidianSchematicManager.ActiveSchematic s = ObsidianSchematicManager.getActive();
        if (s == null || ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        boolean layerOnly = ObsidianSchematicManager.isLayerOnly();
        int curY = ObsidianSchematicManager.getCurrentLayerY();
        long now = System.currentTimeMillis();
        float pulse = 0.5f + 0.5f * (float) Math.sin(now * 0.006);

        List<GhostDraw> draws = new ArrayList<>();
        BlockPos.MutableBlockPos mpos = new BlockPos.MutableBlockPos();

        for (ObsidianSchematicManager.SchematicBlock sb : s.blocks) {
            if (draws.size() >= MAX_GHOSTS_PER_FRAME) break;
            if (layerOnly && sb.ly() != curY) continue;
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
            if (ws.getBlock() == pe.block()) continue; // Done!

            boolean wrong = !ws.isAir() && !ws.canBeReplaced();
            float rx = (float) (wp[0] - cam.x);
            float ry = (float) (wp[1] - cam.y);
            float rz = (float) (wp[2] - cam.z);

            if (wrong) {
                int fa = Math.round(90 + pulse * 55);
                draws.add(new GhostDraw(rx, ry, rz, 239, 68, 68, fa, 255, 110, 110, true));
            } else {
                int pr = (pe.rgb() >> 16) & 0xFF;
                int pg = (pe.rgb() >> 8) & 0xFF;
                int pb = pe.rgb() & 0xFF;
                boolean isCurLayer = sb.ly() == curY;
                int fa = isCurLayer ? 88 : 42;
                int er = isCurLayer ? 56 : 168;
                int eg = isCurLayer ? 215 : 85;
                int eb = isCurLayer ? 255 : 247;
                draws.add(new GhostDraw(rx, ry, rz, pr, pg, pb, fa, er, eg, eb, false));
            }
        }

        if (draws.isEmpty()) return;

        col.submitCustomGeometry(ps, RenderTypes.entityTranslucentEmissive(TEX_WHITE), (pose, vc) -> {
            for (GhostDraw d : draws) {
                float pad = d.wrong ? -0.008f : 0.04f;
                float x0 = d.x + pad, y0 = d.y + pad, z0 = d.z + pad;
                float x1 = d.x + 1.0f - pad, y1 = d.y + 1.0f - pad, z1 = d.z + 1.0f - pad;
                emitBox(pose, vc, x0, y0, z0, x1, y1, z1, d.r, d.g, d.b, d.fillAlpha);
                if (!d.wrong) {
                    emitThinEdges(pose, vc, d.x + 0.015f, d.y + 0.015f, d.z + 0.015f,
                            d.x + 0.985f, d.y + 0.985f, d.z + 0.985f, d.edgeR, d.edgeG, d.edgeB, 210);
                }
            }
        });
    }

    private static void emitBox(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            int r, int g, int b, int a
    ) {
        int L = 0x00F000F0;
        // Front (+Z)
        quad(pose, vc, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b, a, L, 0, 0, 1);
        // Back (-Z)
        quad(pose, vc, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b, a, L, 0, 0, -1);
        // Top (+Y)
        quad(pose, vc, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b, Math.min(255, a + 18), L, 0, 1, 0);
        // Bottom (-Y)
        quad(pose, vc, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b, a, L, 0, -1, 0);
        // Right (+X)
        quad(pose, vc, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b, a, L, 1, 0, 0);
        // Left (-X)
        quad(pose, vc, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b, a, L, -1, 0, 0);
    }

    private static void emitThinEdges(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            int r, int g, int b, int a
    ) {
        float t = 0.025f;
        // 4 vertical corner bars (clean, ultra-fast, unmistakable blueprint look)
        emitBox(pose, vc, x0, y0, z0, x0 + t, y1, z0 + t, r, g, b, a);
        emitBox(pose, vc, x1 - t, y0, z0, x1, y1, z0 + t, r, g, b, a);
        emitBox(pose, vc, x0, y0, z1 - t, x0 + t, y1, z1, r, g, b, a);
        emitBox(pose, vc, x1 - t, y0, z1 - t, x1, y1, z1, r, g, b, a);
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
