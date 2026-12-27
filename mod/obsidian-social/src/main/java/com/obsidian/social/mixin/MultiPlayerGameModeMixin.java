package com.obsidian.social.mixin;

import com.obsidian.social.ccg.ObsidianCcgManager;
import com.obsidian.social.chest.ObsidianChestSearchManager;
import com.obsidian.social.hud.ObsidianInputTracker;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.MultiPlayerGameMode;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.phys.BlockHitResult;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = MultiPlayerGameMode.class, remap = false)
public class MultiPlayerGameModeMixin {

    @Inject(method = "useItemOn", at = @At("HEAD"), remap = false)
    private void obsidian$trackContainerInteract(
            LocalPlayer player,
            InteractionHand hand,
            BlockHitResult hitResult,
            CallbackInfoReturnable<InteractionResult> cir
    ) {
        if (hitResult != null && hitResult.getBlockPos() != null) {
            ObsidianChestSearchManager.onInteractBlock(Minecraft.getInstance(), hitResult.getBlockPos());
        }
    }

    @Inject(method = "useItemOn", at = @At("RETURN"), remap = false)
    private void obsidian$trackBlockPlacedForCcg(
            LocalPlayer player,
            InteractionHand hand,
            BlockHitResult hitResult,
            CallbackInfoReturnable<InteractionResult> cir
    ) {
        if (player != null && hand != null && cir.getReturnValue() != null && cir.getReturnValue().consumesAction()) {
            if (player.getItemInHand(hand).getItem() instanceof BlockItem) {
                ObsidianCcgManager.onBlockPlaced();
            }
        }
    }

    @Inject(method = "destroyBlock", at = @At("RETURN"), remap = false)
    private void obsidian$trackBlockMinedForCcg(BlockPos pos, CallbackInfoReturnable<Boolean> cir) {
        if (cir.getReturnValueZ()) {
            ObsidianCcgManager.onBlockMined();
        }
    }

    @Inject(method = "attack", at = @At("HEAD"), remap = false)
    private void obsidian$trackReachAndCombo(Player player, Entity target, CallbackInfo ci) {
        ObsidianInputTracker.onAttackEntity(player, target);
        ObsidianCcgManager.onCombatHit(target);
    }
}
