package com.obsidian.social.mixin;

import com.obsidian.social.cosmetics.ObsidianSuitsCompanionsRenderer;
import com.obsidian.social.emote.ObsidianAnimPackController;
import com.obsidian.social.emote.ObsidianEmoteController;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.HumanoidModel;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = PlayerModel.class, remap = false)
public abstract class PlayerModelMixin extends HumanoidModel<AvatarRenderState> {

    @Shadow(remap = false)
    @Final
    public ModelPart leftSleeve;

    @Shadow(remap = false)
    @Final
    public ModelPart rightSleeve;

    @Shadow(remap = false)
    @Final
    public ModelPart leftPants;

    @Shadow(remap = false)
    @Final
    public ModelPart rightPants;

    @Shadow(remap = false)
    @Final
    public ModelPart jacket;

    protected PlayerModelMixin(ModelPart root) {
        super(root);
    }

    @Inject(
            method = "setupAnim(Lnet/minecraft/client/renderer/entity/state/AvatarRenderState;)V",
            at = @At("TAIL"),
            remap = false
    )
    private void obsidian$applySmoothEmoteAnimation(AvatarRenderState state, CallbackInfo ci) {
        if (state == null || state.isSpectator) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        Entity ent = mc.level.getEntity(state.id);
        if (!(ent instanceof Player player)) return;

        if (ObsidianHudConfig.isSuitHideArmorAndSkinLayers() && ObsidianSuitsCompanionsRenderer.hasActiveSuit(player)) {
            this.hat.visible = false;
            this.jacket.visible = false;
            this.leftSleeve.visible = false;
            this.rightSleeve.visible = false;
            this.leftPants.visible = false;
            this.rightPants.visible = false;
        }

        float emoteWeight = ObsidianEmoteController.getActiveEmoteWeight(player);
        ObsidianAnimPackController.applyPackToModel(
                player,
                state,
                this.head,
                this.body,
                this.rightArm,
                this.leftArm,
                this.rightLeg,
                this.leftLeg,
                emoteWeight
        );

        ObsidianEmoteController.applyEmoteToModel(
                player,
                this.head,
                this.body,
                this.rightArm,
                this.leftArm,
                this.rightLeg,
                this.leftLeg
        );
    }
}
