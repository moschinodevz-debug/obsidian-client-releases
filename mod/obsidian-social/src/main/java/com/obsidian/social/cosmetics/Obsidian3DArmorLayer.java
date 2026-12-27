package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.IrisBridge;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.DyedItemColor;
import net.minecraft.world.item.equipment.trim.ArmorTrim;

import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.*;
import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Obsidian Epic 3D Armor (v4.1.2) — Model Foundry Blocky Pixel-Art Voxel Redesign.
 *
 * <p>All 7 vanilla armor sets (Gold, Diamond, Leather, Iron, Netherite, Chainmail, Copper)
 * feature custom layered Minecraft-pixel-grid voxel silhouettes built strictly with
 * crisp beveled cuboids mapped to 4-quadrant 32x32 pixel-art atlases.</p>
 */
public final class Obsidian3DArmorLayer extends RenderLayer<AvatarRenderState, PlayerModel> {

    private static final float PX = 1.0f / 16.0f;
    private static final int[] TINT_WHITE = {255, 255, 255};
    private static final int[] TINT_LEATHER_DEFAULT = {132, 82, 54};
    private static final int[] TRIM_AMETHYST = {192, 92, 252};
    private static final int[] TRIM_EMERALD = {52, 211, 153};
    private static final int[] TRIM_REDSTONE = {244, 63, 94};
    private static final int[] TRIM_DIAMOND = {56, 224, 244};
    private static final int[] TRIM_GOLD = {250, 204, 21};
    private static final int[] TRIM_LAPIS = {59, 130, 246};
    private static final int[] TRIM_COPPER = {249, 115, 22};
    private static final int[] TRIM_QUARTZ = {241, 245, 249};
    private static final int[] TRIM_RESIN = {251, 146, 60};
    private static final int[] TRIM_NETHERITE = {168, 85, 247};
    private static final int[] TRIM_DEFAULT = {216, 180, 254};

    public enum ArmorMat {
        GOLD,
        DIAMOND,
        LEATHER,
        IRON,
        NETHERITE,
        CHAINMAIL,
        COPPER
    }

    public Obsidian3DArmorLayer(RenderLayerParent<AvatarRenderState, PlayerModel> parent) {
        super(parent);
    }

    /**
     * Used by EquipmentLayerRendererMixin to suppress vanilla flat armor geometry
     * exclusively for the 7 materials rendered by this 3D voxel layer.
     */
    public static boolean isSupported3DArmor(ItemStack stack) {
        return resolveMaterial(stack) != null;
    }

    private static ArmorMat resolveMaterial(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return null;
        String path = BuiltInRegistries.ITEM.getKey(stack.getItem()).getPath();
        if (path.contains("golden") || path.startsWith("gold_")) return ArmorMat.GOLD;
        if (path.contains("diamond")) return ArmorMat.DIAMOND;
        if (path.contains("leather")) return ArmorMat.LEATHER;
        if (path.contains("chainmail")) return ArmorMat.CHAINMAIL;
        if (path.contains("netherite")) return ArmorMat.NETHERITE;
        if (path.contains("copper")) return ArmorMat.COPPER;
        if (path.contains("iron")) return ArmorMat.IRON;
        return null;
    }

    private static Identifier atlasFor(ArmorMat mat) {
        return switch (mat) {
            case GOLD -> TEX_ARMOR_MF_GOLD;
            case DIAMOND -> TEX_ARMOR_MF_DIAMOND;
            case LEATHER -> TEX_ARMOR_MF_LEATHER;
            case IRON -> TEX_ARMOR_MF_IRON;
            case NETHERITE -> TEX_ARMOR_MF_NETHERITE;
            case CHAINMAIL -> TEX_ARMOR_MF_CHAINMAIL;
            case COPPER -> TEX_ARMOR_MF_COPPER;
        };
    }

    private static RenderType renderTypeFor(ArmorMat mat, ItemStack stack) {
        Identifier tex = atlasFor(mat);
        boolean foil = stack != null && stack.hasFoil();
        return foil ? RenderTypes.armorCutoutNoCullGlint(tex) : RenderTypes.armorCutoutNoCull(tex);
    }

    /**
     * Resolves base vertex RGB: neutral white for dedicated colored atlases,
     * rich Model Foundry saddle-brown (or Bedwars DyedItemColor) for Leather.
     */
    private static int[] resolveBaseTint(ArmorMat mat, ItemStack stack) {
        if (mat != ArmorMat.LEATHER) {
            return TINT_WHITE;
        }
        DyedItemColor dyed = stack != null ? stack.get(DataComponents.DYED_COLOR) : null;
        if (dyed != null) {
            int rgb = dyed.rgb();
            int r = Math.min(255, Math.max(48, (rgb >>> 16) & 0xFF));
            int g = Math.min(255, Math.max(48, (rgb >>> 8) & 0xFF));
            int b = Math.min(255, Math.max(48, rgb & 0xFF));
            return new int[]{r, g, b};
        }
        // Rich Model Foundry undyed saddle-brown leather palette
        return TINT_LEATHER_DEFAULT;
    }

    private static int[] resolveTrimRgb(ItemStack stack) {
        if (stack == null || !ObsidianHudConfig.isEpicArmorGlowingTrimsEnabled()) return null;
        ArmorTrim trim = stack.get(DataComponents.TRIM);
        if (trim == null || trim.material() == null || trim.material().value() == null) return null;
        String pId = trim.material().value().paletteId().getPath();
        if (pId.contains("amethyst")) return TRIM_AMETHYST;
        if (pId.contains("emerald")) return TRIM_EMERALD;
        if (pId.contains("redstone")) return TRIM_REDSTONE;
        if (pId.contains("diamond")) return TRIM_DIAMOND;
        if (pId.contains("gold")) return TRIM_GOLD;
        if (pId.contains("lapis")) return TRIM_LAPIS;
        if (pId.contains("copper")) return TRIM_COPPER;
        if (pId.contains("quartz")) return TRIM_QUARTZ;
        if (pId.contains("resin")) return TRIM_RESIN;
        if (pId.contains("netherite")) return TRIM_NETHERITE;
        return TRIM_DEFAULT;
    }

    @Override
    public void submit(
            PoseStack ps,
            SubmitNodeCollector col,
            int lightCoords,
            AvatarRenderState state,
            float yRot,
            float xRot
    ) {
        if (!ObsidianHudConfig.isEpicArmorSculpted3D()) return;
        if (state == null || state.isSpectator || state.isInvisible) return;
        if (ObsidianHudConfig.isSuitHideArmorAndSkinLayers() && ObsidianSuitsCompanionsRenderer.hasActiveSuit(state)) return;
        if (state.distanceToCameraSq > 40.0 * 40.0) return;
        if (IrisBridge.isRenderingShadowPass()) return;

        PlayerModel model = this.getParentModel();
        RenderType trimGlowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        if (state.headEquipment != null && !state.headEquipment.isEmpty()) {
            ArmorMat mat = resolveMaterial(state.headEquipment);
            if (mat != null) {
                renderHelmet(ps, col, model, lightCoords, state.headEquipment, mat, trimGlowType);
            }
        }
        if (state.chestEquipment != null && !state.chestEquipment.isEmpty()) {
            ArmorMat mat = resolveMaterial(state.chestEquipment);
            if (mat != null) {
                renderChestplate(ps, col, model, lightCoords, state.chestEquipment, mat, trimGlowType);
            }
        }
        if (state.legsEquipment != null && !state.legsEquipment.isEmpty()) {
            ArmorMat mat = resolveMaterial(state.legsEquipment);
            if (mat != null) {
                renderLeggings(ps, col, model, lightCoords, state.legsEquipment, mat, trimGlowType);
            }
        }
        if (state.feetEquipment != null && !state.feetEquipment.isEmpty()) {
            ArmorMat mat = resolveMaterial(state.feetEquipment);
            if (mat != null) {
                renderBoots(ps, col, model, lightCoords, state.feetEquipment, mat, trimGlowType);
            }
        }
    }

    // =========================================================================
    // 1. HELMETS — Pixel-Art Voxel Helms (head spans [-4..4, -8..0, -4..4]px)
    // =========================================================================
    private static void renderHelmet(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, ArmorMat mat, RenderType trimGlowType
    ) {
        RenderType rt = renderTypeFor(mat, stack);
        int[] tint = resolveBaseTint(mat, stack);
        int[] trim = resolveTrimRgb(stack);

        ps.pushPose();
        model.head.translateAndRotate(ps);

        // Common fitted helmet shell framing the face cleanly (no head clipping)
        vox(ps, col, rt, light, 0, 0, tint, -4.65f, -8.65f, -4.1f, 4.65f, -7.85f, 4.65f);   // Crown cap
        vox(ps, col, rt, light, 0, 0, tint, -4.65f, -8.0f, 3.95f, 4.65f, 0.25f, 4.65f);     // Back shell
        vox(ps, col, rt, light, 0, 0, tint, -4.65f, -8.0f, -3.5f, -3.95f, -0.2f, 4.2f);    // Left side wall
        vox(ps, col, rt, light, 0, 0, tint, 3.95f, -8.0f, -3.5f, 4.65f, -0.2f, 4.2f);      // Right side wall
        // Forehead band
        vox(ps, col, rt, light, 1, 0, tint, -4.75f, -8.35f, -4.75f, 4.75f, -5.65f, -3.85f);

        switch (mat) {
            case GOLD -> {
                // Imperial Sun-Templar: stepped brow crest + twin tall stepped gold wing crests
                vox(ps, col, rt, light, 0, 1, tint, -1.5f, -9.8f, -4.95f, 1.5f, -6.2f, -3.7f);
                vox(ps, col, rt, light, 1, 1, tint, -0.8f, -8.6f, -5.15f, 0.8f, -7.0f, -4.4f);
                // Twin stepped crown wings
                for (int s = -1; s <= 1; s += 2) {
                    float sx = s < 0 ? -4.35f : 2.15f;
                    float ex = s < 0 ? -2.15f : 4.35f;
                    vox(ps, col, rt, light, 0, 0, tint, sx, -11.3f, -2.5f, ex, -8.3f, 2.2f);
                    vox(ps, col, rt, light, 1, 0, tint, s < 0 ? -4.95f : 3.25f, -10.5f, -1.2f, s < 0 ? -3.25f : 4.95f, -7.2f, 1.8f);
                    // Cheek guards
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -4.85f : 3.15f, -5.8f, -4.75f, s < 0 ? -3.15f : 4.85f, -0.25f, -2.1f);
                }
            }
            case DIAMOND -> {
                // Frost-Arcane Crystal Knight: etched brow + radiating V-shaped ice crystal crown + temple fins
                vox(ps, col, rt, light, 1, 1, tint, -1.1f, -10.5f, -4.6f, 1.1f, -7.2f, -2.8f);
                for (int s = -1; s <= 1; s += 2) {
                    // Angled crystal crown horns
                    ps.pushPose();
                    ps.translate(s * 2.1f * PX, -8.5f * PX, -1.2f * PX);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 22.0f));
                    ps.rotate(Axis.XP.rotationDegrees(-12.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -0.85f, -3.2f, -0.85f, 0.85f, 0.3f, 0.85f);
                    ps.popPose();

                    // Temple lateral crystal fins
                    ps.pushPose();
                    ps.translate(s * 4.55f * PX, -6.2f * PX, 0.0f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 42.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -0.7f, -2.4f, -0.9f, 0.7f, 0.6f, 0.9f);
                    ps.popPose();

                    // Jaw cheek plate
                    vox(ps, col, rt, light, 0, 1, tint, s < 0 ? -4.8f : 3.3f, -5.8f, -4.6f, s < 0 ? -3.3f : 4.8f, -0.4f, -2.0f);
                }
            }
            case LEATHER -> {
                // Ranger Pathfinder: raised central fin crest front-to-back + twin lateral temple wing-tabs
                vox(ps, col, rt, light, 1, 0, tint, -0.95f, -11.3f, -4.4f, 0.95f, -8.2f, 4.3f);
                vox(ps, col, rt, light, 0, 0, tint, -0.65f, -12.1f, -3.2f, 0.65f, -10.9f, 2.5f);
                vox(ps, col, rt, light, 0, 1, tint, -4.5f, -9.1f, -4.4f, 4.5f, -8.2f, 4.2f);
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 4.55f * PX, -7.2f * PX, -0.6f * PX);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 26.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -0.65f, -1.6f, -1.2f, 0.65f, 1.1f, 1.2f);
                    ps.popPose();
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -4.75f : 3.4f, -5.7f, -4.4f, s < 0 ? -3.4f : 4.75f, -0.6f, -2.2f);
                }
            }
            case IRON -> {
                // Medieval Great-Helm Knight: stepped rounded steel crown + horizontal slotted visor with 3 dark slits
                vox(ps, col, rt, light, 0, 0, tint, -4.1f, -9.85f, -3.7f, 4.1f, -8.4f, 3.8f);
                vox(ps, col, rt, light, 1, 1, tint, -3.2f, -10.65f, -2.9f, 3.2f, -9.6f, 2.9f);
                // Protruding 3-slit knight visor bar
                vox(ps, col, rt, light, 1, 0, tint, -5.0f, -7.2f, -5.45f, 5.0f, -4.15f, -4.25f);
                vox(ps, col, rt, light, 1, 1, tint, -4.95f, -8.15f, -5.05f, 4.95f, -6.95f, -4.2f);
                // Heavy steel cheek & chin guards
                for (int s = -1; s <= 1; s += 2) {
                    vox(ps, col, rt, light, 0, 1, tint, s < 0 ? -4.9f : 2.9f, -4.4f, -4.9f, s < 0 ? -2.9f : 4.9f, 0.25f, -1.4f);
                }
            }
            case NETHERITE -> {
                // Volcanic Basalt Warlord: furrowed brow + vertical nasal guard + stepped 3-segment voxel bull horns
                vox(ps, col, rt, light, 0, 1, tint, -4.2f, -9.6f, -4.2f, 4.2f, -8.3f, 4.1f);
                vox(ps, col, rt, light, 1, 1, tint, -4.75f, -8.15f, -5.0f, 4.75f, -7.15f, -4.4f);
                vox(ps, col, rt, light, 1, 0, tint, -0.8f, -7.8f, -5.2f, 0.8f, -2.8f, -4.35f);
                for (int s = -1; s <= 1; s += 2) {
                    // Blocky stepped voxel bull horns (base -> bend -> molten-gold tip)
                    vox(ps, col, rt, light, 1, 0, tint, s < 0 ? -6.3f : 4.3f, -7.6f, -1.4f, s < 0 ? -4.3f : 6.3f, -5.5f, 1.0f);
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -7.7f : 5.7f, -9.6f, -1.2f, s < 0 ? -5.7f : 7.7f, -6.8f, 0.9f);
                    vox(ps, col, rt, light, 1, 1, tint, s < 0 ? -7.1f : 5.5f, -11.4f, -0.95f, s < 0 ? -5.5f : 7.1f, -9.4f, 0.65f);
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -4.9f : 2.85f, -5.8f, -4.85f, s < 0 ? -2.85f : 4.9f, 0.2f, -1.5f);
                }
            }
            case CHAINMAIL -> {
                // Vanguard Mail & Brigandine: steel kettle rim + prominent nasal guard + chainmail aventail drapes
                vox(ps, col, rt, light, 1, 0, tint, -5.1f, -6.9f, -5.05f, 5.1f, -5.7f, 4.95f);
                vox(ps, col, rt, light, 1, 0, tint, -0.7f, -6.2f, -5.25f, 0.7f, -2.2f, -4.45f);
                for (int s = -1; s <= 1; s += 2) {
                    // Chainmail aventail sides hanging cleanly down below jaw
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -4.7f : 3.55f, -5.8f, -3.5f, s < 0 ? -3.55f : 4.7f, 0.95f, 4.4f);
                }
            }
            case COPPER -> {
                // Burnished Copper Artificer: bolted ridge + twin oxidized-verdigris forehead goggles + side vents
                vox(ps, col, rt, light, 0, 0, tint, -1.1f, -9.85f, -4.5f, 1.1f, -8.3f, 4.4f);
                for (int s = -1; s <= 1; s += 2) {
                    // Copper goggle frame + bright turquoise verdigris lens
                    float cx = s * 2.15f;
                    vox(ps, col, rt, light, 1, 0, tint, cx - 1.55f, -7.85f, -5.2f, cx + 1.55f, -5.35f, -4.4f);
                    vox(ps, col, rt, light, 1, 1, tint, cx - 1.0f, -7.35f, -5.45f, cx + 1.0f, -5.85f, -4.9f);
                    // Side patina ear caps
                    vox(ps, col, rt, light, 1, 1, tint, s < 0 ? -5.1f : 4.35f, -5.6f, -1.6f, s < 0 ? -4.35f : 5.1f, -2.4f, 1.6f);
                }
            }
        }

        if (trim != null) {
            vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -4.82f, -8.25f, -4.82f, 4.82f, -7.75f, -4.35f);
        }
        ps.popPose();
    }

    // =========================================================================
    // 2. CHESTPLATES + LAYERED 3D PAULDRONS & GAUNTLETS
    // =========================================================================
    private static void renderChestplate(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, ArmorMat mat, RenderType trimGlowType
    ) {
        RenderType rt = renderTypeFor(mat, stack);
        int[] tint = resolveBaseTint(mat, stack);
        int[] trim = resolveTrimRgb(stack);

        // --- TORSO CUIRASS (torso spans x:[-4..4], y:[0..12], z:[-2..2]px) ---
        ps.pushPose();
        model.body.translateAndRotate(ps);

        vox(ps, col, rt, light, 0, 1, tint, -4.55f, -0.25f, -2.55f, 4.55f, 10.6f, 2.55f); // Core fitted cuirass
        vox(ps, col, rt, light, 1, 0, tint, -3.7f, 7.6f, -2.75f, 3.7f, 10.9f, 2.75f);   // Mid-waist taper

        switch (mat) {
            case GOLD -> {
                // Imperial Sun Medallion + diagonal shoulder chest straps + crimson center core
                vox(ps, col, rt, light, 0, 0, tint, -3.5f, 1.1f, -3.25f, 3.5f, 6.9f, -2.2f);
                vox(ps, col, rt, light, 1, 1, tint, -1.6f, 2.4f, -3.65f, 1.6f, 5.6f, -2.9f);
                vox(ps, col, rt, light, 0, 0, tint, -0.75f, 3.25f, -3.85f, 0.75f, 4.75f, -3.4f);
                for (int s = -1; s <= 1; s += 2) {
                    vox(ps, col, rt, light, 1, 0, tint, s < 0 ? -4.7f : 2.3f, 0.0f, -3.1f, s < 0 ? -2.3f : 4.7f, 3.4f, 2.9f);
                }
            }
            case DIAMOND -> {
                // Etched horizontal frost bands & central geometric diamond core
                vox(ps, col, rt, light, 0, 1, tint, -4.25f, 1.4f, -3.25f, 4.25f, 4.9f, -2.25f);
                vox(ps, col, rt, light, 1, 1, tint, -3.25f, 2.2f, -3.55f, 3.25f, 3.85f, -2.95f);
                vox(ps, col, rt, light, 1, 0, tint, -2.95f, 5.2f, -3.15f, 2.95f, 8.9f, -2.25f);
            }
            case LEATHER -> {
                // Layered stitched ranger jerkin + pectoral panels
                for (int s = -1; s <= 1; s += 2) {
                    vox(ps, col, rt, light, 0, 0, tint, s < 0 ? -4.35f : 0.45f, 1.1f, -3.1f, s < 0 ? -0.45f : 4.35f, 5.8f, -2.2f);
                }
                vox(ps, col, rt, light, 1, 0, tint, -4.65f, 8.2f, -2.85f, 4.65f, 10.1f, 2.85f);
            }
            case IRON -> {
                // Signature Medieval Knight V-Chevron Layered Breastplate
                vox(ps, col, rt, light, 0, 0, tint, -4.2f, 0.9f, -3.15f, 4.2f, 4.2f, -2.3f);
                vox(ps, col, rt, light, 1, 1, tint, -3.2f, 2.6f, -3.45f, 3.2f, 5.4f, -2.9f);
                vox(ps, col, rt, light, 1, 1, tint, -1.85f, 4.6f, -3.65f, 1.85f, 6.8f, -3.1f);
                vox(ps, col, rt, light, 0, 0, tint, -0.9f, 5.8f, -3.75f, 0.9f, 7.8f, -3.2f);
                vox(ps, col, rt, light, 1, 0, tint, -4.6f, 0.1f, 2.1f, 4.6f, 8.5f, 2.85f);
            }
            case NETHERITE -> {
                // Volcanic Basalt Warlord double-bevel cuirass + molten-gold sternum crest
                vox(ps, col, rt, light, 0, 0, tint, -4.45f, 0.8f, -3.35f, 4.45f, 6.4f, -2.25f);
                vox(ps, col, rt, light, 1, 1, tint, -1.15f, 1.3f, -3.75f, 1.15f, 6.9f, -3.1f);
                vox(ps, col, rt, light, 1, 0, tint, -3.9f, 6.6f, -3.1f, 3.9f, 9.8f, -2.25f);
                vox(ps, col, rt, light, 1, 1, tint, -4.75f, 8.4f, -3.15f, 4.75f, 9.7f, 2.95f);
            }
            case CHAINMAIL -> {
                // Chainmail hauberk + crossed dark-leather baldric straps & iron clasp
                ps.pushPose();
                ps.translate(0f, 4.8f * PX, -2.75f * PX);
                ps.rotate(Axis.ZP.rotationDegrees(32.0f));
                vox(ps, col, rt, light, 1, 1, tint, -0.95f, -5.2f, -0.4f, 0.95f, 5.2f, 0.4f);
                ps.popPose();
                ps.pushPose();
                ps.translate(0f, 4.8f * PX, -2.85f * PX);
                ps.rotate(Axis.ZP.rotationDegrees(-32.0f));
                vox(ps, col, rt, light, 1, 1, tint, -0.95f, -5.2f, -0.4f, 0.95f, 5.2f, 0.4f);
                ps.popPose();
                vox(ps, col, rt, light, 1, 0, tint, -1.25f, 3.6f, -3.55f, 1.25f, 6.0f, -2.8f);
            }
            case COPPER -> {
                // Riveted copper boiler-plate cuirass + glowing oxidized-verdigris chest capacitor
                vox(ps, col, rt, light, 0, 0, tint, -4.25f, 1.1f, -3.2f, 4.25f, 6.8f, -2.25f);
                vox(ps, col, rt, light, 1, 0, tint, -1.8f, 2.1f, -3.55f, 1.8f, 5.6f, -2.9f);
                vox(ps, col, rt, light, 1, 1, tint, -1.1f, 2.75f, -3.8f, 1.1f, 4.95f, -3.35f);
                vox(ps, col, rt, light, 1, 0, tint, -4.7f, 7.8f, -2.8f, 4.7f, 9.9f, 2.8f);
            }
        }

        if (trim != null) {
            vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -4.35f, 2.1f, -3.45f, 4.35f, 2.8f, -3.1f);
            vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -4.68f, 8.7f, -2.95f, 4.68f, 9.35f, -2.5f);
        }
        ps.popPose();

        // --- PAULDRONS & GAUNTLETS (centered on arm box [-2..2, -2..10, -2..2]px) ---
        for (int armIdx = 0; armIdx < 2; armIdx++) {
            final int side = armIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (armIdx == 0) {
                model.leftArm.translateAndRotate(ps);
            } else {
                model.rightArm.translateAndRotate(ps);
            }
            // Shift 1px outward so both classic & slim arm pivots share exact symmetric center (0,0,0)
            ps.translate(side * 1.0f * PX, 0f, 0f);

            // Base fitted shoulder & armored forearm cuff/gauntlet
            vox(ps, col, rt, light, 0, 0, tint, -2.45f, -2.35f, -2.45f, 2.45f, 3.2f, 2.45f);
            vox(ps, col, rt, light, 0, 0, tint, -2.5f, 4.9f, -2.5f, 2.5f, 9.6f, 2.5f);
            vox(ps, col, rt, light, 1, 0, tint, -2.65f, 4.5f, -2.65f, 2.65f, 5.75f, 2.65f);

            switch (mat) {
                case GOLD -> {
                    // 3-tier cascading golden shoulder plates + signature upward outer spikes
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -14.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.8f, -2.95f, -2.95f, 2.8f, 0.35f, 2.95f);
                    vox(ps, col, rt, light, 0, 1, tint, side < 0 ? -4.25f : -2.2f, -1.2f, -2.75f, side < 0 ? 2.2f : 4.25f, 1.9f, 2.75f);
                    vox(ps, col, rt, light, 1, 0, tint, side < 0 ? -4.55f : -1.5f, 1.4f, -2.55f, side < 0 ? 1.5f : 4.55f, 3.1f, 2.55f);
                    // Upward outer pixel spikes
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -3.8f : 2.3f, -4.65f, -0.7f, side < 0 ? -2.3f : 3.8f, -2.4f, 0.7f);
                    vox(ps, col, rt, light, 1, 1, tint, side < 0 ? -5.1f : 3.9f, 0.6f, -0.6f, side < 0 ? -3.9f : 5.1f, 2.5f, 0.6f);
                    ps.popPose();
                }
                case DIAMOND -> {
                    // Massive jagged frost-crystal shoulder cluster jutting upward/outward
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -16.0f));
                    vox(ps, col, rt, light, 0, 1, tint, -2.85f, -2.95f, -2.95f, 2.85f, 1.35f, 2.95f);
                    ps.popPose();
                    // Angular pale-ice crystal prisms
                    ps.pushPose();
                    ps.translate(side * 2.5f * PX, -1.6f * PX, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * 34.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -1.1f, -3.6f, -1.35f, 1.1f, 0.8f, 1.35f);
                    ps.popPose();
                    ps.pushPose();
                    ps.translate(side * 3.1f * PX, 0.6f * PX, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * 56.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -0.95f, -2.9f, -1.1f, 0.95f, 0.8f, 1.1f);
                    ps.popPose();
                }
                case LEATHER -> {
                    // Angled rectangular ranger dark-leather shoulder pad
                    ps.pushPose();
                    ps.translate(side * 0.6f * PX, -1.1f * PX, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * 20.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.95f, -1.55f, -2.95f, 2.95f, 1.55f, 2.95f);
                    vox(ps, col, rt, light, 1, 0, tint, -3.15f, 0.85f, -3.05f, 3.15f, 1.75f, 3.05f);
                    ps.popPose();
                }
                case IRON -> {
                    // 3-tier layered stepped medieval knight pauldrons
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -15.0f));
                    vox(ps, col, rt, light, 1, 1, tint, side < 0 ? -3.6f : -2.6f, -3.05f, -2.95f, side < 0 ? 2.6f : 3.6f, -1.0f, 2.95f);
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -4.35f : -2.2f, -1.2f, -2.85f, side < 0 ? 2.2f : 4.35f, 0.9f, 2.85f);
                    vox(ps, col, rt, light, 1, 0, tint, side < 0 ? -4.85f : -1.8f, 0.7f, -2.7f, side < 0 ? 1.8f : 4.85f, 2.55f, 2.7f);
                    ps.popPose();
                }
                case NETHERITE -> {
                    // Heavy overhanging basalt double-pauldron + stepped upward war spike + gold lip
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -14.0f));
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -4.35f : -2.75f, -3.15f, -3.1f, side < 0 ? 2.75f : 4.35f, 0.6f, 3.1f);
                    vox(ps, col, rt, light, 1, 1, tint, side < 0 ? -4.5f : -2.5f, 0.55f, -3.0f, side < 0 ? 2.5f : 4.5f, 1.45f, 3.0f);
                    // Upward stepped warlord spike
                    vox(ps, col, rt, light, 1, 0, tint, side < 0 ? -4.1f : 2.5f, -5.05f, -0.85f, side < 0 ? -2.5f : 4.1f, -2.8f, 0.85f);
                    ps.popPose();
                }
                case CHAINMAIL -> {
                    // Compact riveted steel shoulder cop + leather wrist strap
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -12.0f));
                    vox(ps, col, rt, light, 1, 0, tint, side < 0 ? -3.5f : -2.5f, -2.75f, -2.85f, side < 0 ? 2.5f : 3.5f, 0.65f, 2.85f);
                    ps.popPose();
                    vox(ps, col, rt, light, 1, 1, tint, -2.7f, 6.2f, -2.7f, 2.7f, 7.6f, 2.7f);
                }
                case COPPER -> {
                    // Hammered copper pauldron + oxidized verdigris patina upper band + corner bolt
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * -14.0f));
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -4.05f : -2.65f, -2.9f, -2.95f, side < 0 ? 2.65f : 4.05f, 1.35f, 2.95f);
                    vox(ps, col, rt, light, 1, 1, tint, side < 0 ? -4.15f : -2.55f, -3.15f, -3.05f, side < 0 ? 2.55f : 4.15f, -1.75f, 3.05f);
                    vox(ps, col, rt, light, 1, 0, tint, side < 0 ? -4.65f : 3.65f, -0.9f, -0.7f, side < 0 ? -3.65f : 4.65f, 0.7f, 0.7f);
                    ps.popPose();
                }
            }

            if (trim != null) {
                vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -2.75f, 4.95f, -2.75f, 2.75f, 5.55f, 2.75f);
            }
            ps.popPose();
        }
    }

    // =========================================================================
    // 3. LEGGINGS — Waist Belt, Buckle, Hip Skirts/Tassets & Thigh/Knee Plates
    // =========================================================================
    private static void renderLeggings(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, ArmorMat mat, RenderType trimGlowType
    ) {
        RenderType rt = renderTypeFor(mat, stack);
        int[] tint = resolveBaseTint(mat, stack);
        int[] trim = resolveTrimRgb(stack);

        // --- PELVIC WAISTBAND & BUCKLE (model.body y:[9.8..12.45]px) ---
        ps.pushPose();
        model.body.translateAndRotate(ps);
        int beltQx = (mat == ArmorMat.CHAINMAIL) ? 1 : (mat == ArmorMat.GOLD ? 0 : 1);
        int beltQy = (mat == ArmorMat.CHAINMAIL) ? 1 : 0;
        vox(ps, col, rt, light, beltQx, beltQy, tint, -4.75f, 9.9f, -2.82f, 4.75f, 12.45f, 2.82f);

        if (mat == ArmorMat.LEATHER) {
            // Signature bright Silver/Steel Square Belt Buckle (ALWAYS un-tinted crisp silver)
            int[] buckleWhite = new int[]{255, 255, 255};
            vox(ps, col, rt, light, 1, 1, buckleWhite, -1.3f, 9.75f, -3.55f, 1.3f, 12.35f, -2.65f);
        } else if (mat == ArmorMat.GOLD || mat == ArmorMat.NETHERITE || mat == ArmorMat.COPPER) {
            vox(ps, col, rt, light, 1, 1, tint, -1.25f, 9.8f, -3.45f, 1.25f, 12.3f, -2.65f);
        } else {
            vox(ps, col, rt, light, 1, 1, tint, -1.0f, 10.1f, -3.35f, 1.0f, 12.0f, -2.65f);
        }
        ps.popPose();

        // --- LEFT & RIGHT THIGH / TASSET PLATES (leg spans [-2..2, 0..12, -2..2]px) ---
        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }

            // Fitted armored leg wrap down to shin cuff
            vox(ps, col, rt, light, 0, 1, tint, -2.42f, -0.15f, -2.42f, 2.42f, 8.2f, 2.42f);

            switch (mat) {
                case GOLD -> {
                    // Signature Royal Crimson Side Skirt Tassets w/ gold borders flaring gently outward
                    ps.pushPose();
                    ps.translate(side * 0.45f * PX, 0.2f * PX, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * 6.5f));
                    vox(ps, col, rt, light, 1, 1, tint, -1.95f, 0.0f, -2.95f, 2.45f, 6.95f, 2.65f);
                    ps.popPose();
                    vox(ps, col, rt, light, 0, 0, tint, -2.55f, 6.1f, -2.65f, 2.55f, 7.65f, 2.65f);
                }
                case DIAMOND -> {
                    // Geometric banded frost armor + crisp angular diamond knee cap
                    vox(ps, col, rt, light, 1, 0, tint, -2.6f, 0.8f, -2.75f, 2.6f, 2.6f, 2.55f);
                    vox(ps, col, rt, light, 1, 1, tint, -1.45f, 4.1f, -3.15f, 1.45f, 6.4f, -2.2f);
                }
                case LEATHER -> {
                    // Layered square dark-leather side thigh flaps
                    ps.pushPose();
                    ps.translate(side * 0.25f * PX, 0f, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * 5.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.45f, 0.35f, -2.85f, 2.45f, 5.25f, 2.55f);
                    vox(ps, col, rt, light, 1, 0, tint, -2.55f, 4.35f, -2.95f, 2.55f, 5.35f, 2.6f);
                    ps.popPose();
                }
                case IRON -> {
                    // Angled steel hip plates with bright scrolled corner trim + segmented knee guard
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * 7.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -2.35f, 0.0f, -2.95f, 2.35f, 3.65f, 2.65f);
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -2.85f : 1.0f, 1.9f, -3.15f, side < 0 ? -1.0f : 2.85f, 4.1f, -1.9f);
                    ps.popPose();
                    vox(ps, col, rt, light, 1, 0, tint, -2.2f, 4.4f, -2.95f, 2.2f, 6.5f, -2.1f);
                }
                case NETHERITE -> {
                    // Heavy notched basalt hip faulds with molten-gold trim + angular knee plate
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * 6.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.6f, 0.0f, -2.9f, 2.6f, 4.5f, 2.65f);
                    vox(ps, col, rt, light, 1, 1, tint, -2.65f, 3.6f, -3.05f, 2.65f, 4.7f, -2.2f);
                    ps.popPose();
                    vox(ps, col, rt, light, 1, 0, tint, -2.0f, 4.9f, -3.1f, 2.0f, 7.1f, -2.15f);
                }
                case CHAINMAIL -> {
                    // Layered flared chainmail skirt + riveted steel knee cop
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * 5.0f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.6f, 0.1f, -2.75f, 2.6f, 4.6f, 2.65f);
                    ps.popPose();
                    vox(ps, col, rt, light, 1, 0, tint, -1.85f, 4.6f, -3.0f, 1.85f, 6.6f, -2.15f);
                }
                case COPPER -> {
                    // Riveted copper thigh tasset + verdigris patina corner trim + bolted knee plate
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(side * 5.5f));
                    vox(ps, col, rt, light, 0, 0, tint, -2.55f, 0.1f, -2.85f, 2.55f, 4.3f, 2.6f);
                    vox(ps, col, rt, light, 1, 1, tint, -2.6f, 3.5f, -2.95f, 2.6f, 4.45f, -2.2f);
                    ps.popPose();
                    vox(ps, col, rt, light, 1, 0, tint, -1.95f, 4.7f, -3.05f, 1.95f, 6.8f, -2.15f);
                }
            }

            if (trim != null) {
                vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -2.55f, 4.8f, -2.8f, 2.55f, 5.4f, -2.35f);
            }
            ps.popPose();
        }
    }

    // =========================================================================
    // 4. BOOTS — Layered Sabatons, Cuffs & Diamond Flared Boot Wings
    // =========================================================================
    private static void renderBoots(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, ArmorMat mat, RenderType trimGlowType
    ) {
        RenderType rt = renderTypeFor(mat, stack);
        int[] tint = resolveBaseTint(mat, stack);
        int[] trim = resolveTrimRgb(stack);

        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }

            // Core armored boot shell & toe box
            vox(ps, col, rt, light, 0, 0, tint, -2.6f, 6.8f, -2.6f, 2.6f, 12.25f, 2.6f);
            vox(ps, col, rt, light, 1, 0, tint, -2.68f, 10.6f, -3.25f, 2.68f, 12.35f, 2.65f);

            switch (mat) {
                case GOLD -> {
                    vox(ps, col, rt, light, 0, 1, tint, -2.72f, 6.9f, -2.72f, 2.72f, 8.3f, 2.72f);
                    vox(ps, col, rt, light, 1, 0, tint, -2.72f, 8.6f, -2.72f, 2.72f, 10.1f, 2.72f);
                }
                case DIAMOND -> {
                    // Signature Model Foundry Flared Pale-Ice Boot Wings on outer ankles!
                    vox(ps, col, rt, light, 0, 1, tint, -2.72f, 7.2f, -2.75f, 2.72f, 8.8f, 2.72f);
                    ps.pushPose();
                    ps.translate(side * 2.55f * PX, 9.4f * PX, 0.25f * PX);
                    ps.rotate(Axis.ZP.rotationDegrees(side * -38.0f));
                    vox(ps, col, rt, light, 1, 1, tint, -0.75f, -2.7f, -1.35f, 0.75f, 1.3f, 1.35f);
                    ps.popPose();
                }
                case LEATHER -> {
                    // Folded dark-leather boot collar cuff
                    vox(ps, col, rt, light, 1, 0, tint, -2.78f, 6.75f, -2.78f, 2.78f, 8.45f, 2.78f);
                }
                case IRON -> {
                    // Stepped steel cuff + beveled sabaton toe ridge
                    vox(ps, col, rt, light, 1, 1, tint, -2.72f, 6.9f, -2.82f, 2.72f, 8.2f, 2.7f);
                    vox(ps, col, rt, light, 0, 0, tint, -2.2f, 9.6f, -3.35f, 2.2f, 11.4f, -2.4f);
                }
                case NETHERITE -> {
                    // Heavy basalt sabaton cuff + molten-gold trim + blocky rear heel spur
                    vox(ps, col, rt, light, 1, 1, tint, -2.78f, 6.85f, -2.78f, 2.78f, 7.95f, 2.78f);
                    vox(ps, col, rt, light, 0, 0, tint, side < 0 ? -1.4f : -0.4f, 9.0f, 2.5f, side < 0 ? 0.4f : 1.4f, 10.9f, 3.65f);
                }
                case CHAINMAIL -> {
                    // Dark leather cross-laced boot collar over mail greaves
                    vox(ps, col, rt, light, 1, 1, tint, -2.75f, 7.0f, -2.75f, 2.75f, 8.9f, 2.75f);
                }
                case COPPER -> {
                    // Oxidized verdigris patina ankle cuff + riveted copper toe cap
                    vox(ps, col, rt, light, 1, 1, tint, -2.78f, 6.95f, -2.78f, 2.78f, 8.4f, 2.78f);
                    vox(ps, col, rt, light, 0, 0, tint, -2.1f, 9.4f, -3.3f, 2.1f, 11.1f, -2.4f);
                }
            }

            if (trim != null) {
                vox(ps, col, trimGlowType, FULL_BRIGHT, 0, 0, trim, -2.8f, 8.1f, -2.82f, 2.8f, 8.65f, 2.8f);
            }
            ps.popPose();
        }
    }

    // =========================================================================
    // VOXEL HELPER (pixel coords -> world blocks via PX = 1/16)
    // =========================================================================
    private static void vox(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType type,
            int light,
            int qx,
            int qy,
            int[] tint,
            float x1Px, float y1Px, float z1Px,
            float x2Px, float y2Px, float z2Px
    ) {
        final float x1 = x1Px * PX, y1 = y1Px * PX, z1 = z1Px * PX;
        final float x2 = x2Px * PX, y2 = y2Px * PX, z2 = z2Px * PX;
        final int r = tint[0], g = tint[1], b = tint[2];
        col.submitCustomGeometry(ps, type, (pose, vc) ->
                drawVoxelBox(pose, vc, x1, y1, z1, x2, y2, z2, qx, qy, r, g, b, 255, light)
        );
    }
}
