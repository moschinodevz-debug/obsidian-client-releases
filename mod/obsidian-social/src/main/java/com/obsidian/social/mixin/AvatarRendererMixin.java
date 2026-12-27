package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.cosmetics.Obsidian3DArmorLayer;
import com.obsidian.social.cosmetics.ObsidianCosmeticsLayer;
import com.obsidian.social.cosmetics.ObsidianSuitsCompanionsRenderer;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.LivingEntityRenderer;
import net.minecraft.client.renderer.entity.player.AvatarRenderer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.world.entity.Avatar;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = AvatarRenderer.class, remap = false)
public abstract class AvatarRendererMixin extends LivingEntityRenderer<Avatar, AvatarRenderState, PlayerModel> {

    protected AvatarRendererMixin(EntityRendererProvider.Context context, PlayerModel model, float shadowRadius) {
        super(context, model, shadowRadius);
    }

    @Inject(method = "<init>", at = @At("TAIL"), remap = false)
    private void obsidian$register3DCosmeticsLayer(EntityRendererProvider.Context context, boolean slim, CallbackInfo ci) {
        this.addLayer(new Obsidian3DArmorLayer(this));
        this.addLayer(new ObsidianCosmeticsLayer(this));
    }

    @Inject(method = "shouldShowName(Lnet/minecraft/world/entity/Avatar;D)Z", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$showOwnNameTagInThirdPerson(Avatar entity, double distanceSq, CallbackInfoReturnable<Boolean> cir) {
        if (cir.getReturnValueZ() || entity == null || entity.isInvisible() || entity.isDiscrete()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player == null || entity != mc.player) return;
        if (mc.options == null || mc.options.getCameraType() == CameraType.FIRST_PERSON) return;
        if (ObsidianSocialClient.getPeer(entity.getScoreboardName()) != null) {
            cir.setReturnValue(true);
        }
    }

    @Inject(
            method = "extractRenderState(Lnet/minecraft/world/entity/Avatar;Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;F)V",
            at = @At("TAIL"),
            remap = false
    )
    private void obsidian$hideOuterSkinLayersWhenSuitActive(Avatar entity, AvatarRenderState state, float partialTick, CallbackInfo ci) {
        if (state == null || entity == null) return;
        if (ObsidianHudConfig.isSuitHideArmorAndSkinLayers() && ObsidianSuitsCompanionsRenderer.hasActiveSuit(entity)) {
            state.showHat = false;
            state.showJacket = false;
            state.showLeftPants = false;
            state.showRightPants = false;
            state.showLeftSleeve = false;
            state.showRightSleeve = false;
        }
    }
}
