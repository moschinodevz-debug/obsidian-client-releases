package com.obsidian.social.mixin;

import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Minecraft.class)
public class MinecraftTitleMixin {

    @Inject(method = "createTitle", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$customWindowTitle(CallbackInfoReturnable<String> cir) {
        Minecraft mc = (Minecraft) (Object) this;
        String ver = mc.getLaunchedVersion();
        cir.setReturnValue("Obsidian Client v2.7.5  |  Minecraft " + (ver != null ? ver : "26.4"));
    }
}
