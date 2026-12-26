package com.obsidian.social.mixin;

import com.obsidian.social.light.ObsidianDynamicLights;
import net.minecraft.core.BlockPos;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.world.level.BlockAndLightGetter;
import net.minecraft.world.level.block.state.BlockState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Native dynamic lighting fallback (covers VulkanMod, Potato PC, or environments
 * where LambDynamicLights is not installed). Completely O(1) no-op when inactive.
 */
@Mixin(value = LightCoordsUtil.class, remap = false)
public class LightCoordsUtilMixin {

    @Inject(
            method = "getLightCoords(Lnet/minecraft/util/LightCoordsUtil$BrightnessGetter;Lnet/minecraft/world/level/BlockAndLightGetter;Lnet/minecraft/world/level/block/state/BlockState;Lnet/minecraft/core/BlockPos;)I",
            at = @At("RETURN"),
            cancellable = true,
            remap = false
    )
    private static void obsidian$applyDynamicHeldLight(
            LightCoordsUtil.BrightnessGetter getter,
            BlockAndLightGetter level,
            BlockState state,
            BlockPos pos,
            CallbackInfoReturnable<Integer> cir
    ) {
        if (!ObsidianDynamicLights.isFallbackActive() || pos == null) return;
        int dyn = ObsidianDynamicLights.computeDynamicBlockLight(pos);
        if (dyn <= 0) return;
        int packed = cir.getReturnValueI();
        int curBlock = LightCoordsUtil.block(packed);
        if (dyn > curBlock) {
            cir.setReturnValue(LightCoordsUtil.withBlock(packed, dyn));
        }
    }
}
