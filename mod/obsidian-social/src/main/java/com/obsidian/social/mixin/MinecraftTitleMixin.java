package com.obsidian.social.mixin;

import com.obsidian.social.ui.ObsidianHostWorldSaver;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(Minecraft.class)
public class MinecraftTitleMixin {

    @Inject(method = "createTitle", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$customWindowTitle(CallbackInfoReturnable<String> cir) {
        Minecraft mc = (Minecraft) (Object) this;
        String ver = mc.getLaunchedVersion();
        String clientVer = FabricLoader.getInstance()
                .getModContainer("obsidian_social")
                .map(c -> c.getMetadata().getVersion().getFriendlyString())
                .orElse("5.0.10");
        cir.setReturnValue("Obsidian Client v" + clientVer + "  |  Minecraft " + (ver != null ? ver : "26.4"));
    }

    @Inject(method = "stop", at = @At("HEAD"), remap = false)
    private void obsidian$flushHostWorldOnStop(CallbackInfo ci) {
        try {
            ObsidianHostWorldSaver.flushOnShutdown((Minecraft) (Object) this);
        } catch (Throwable ignored) {}
    }
}
