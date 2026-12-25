package com.obsidian.lebas.mixin;

import com.obsidian.lebas.LeBasiPack;
import net.minecraft.client.Options;
import net.minecraft.server.packs.repository.PackRepository;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Auto-selects the generated Le Basi resource pack on startup without touching options.txt. */
@Mixin(Options.class)
public class OptionsMixin {
    @Inject(method = "loadSelectedResourcePacks", at = @At("TAIL"), remap = false)
    private void obsidianLeBasi$selectPack(PackRepository repository, CallbackInfo ci) {
        if (LeBasiPack.getOverrideCount() <= 0) return;
        if (repository.isAvailable(LeBasiPack.PACK_ID)) {
            repository.addPack(LeBasiPack.PACK_ID);
        } else {
            repository.reload();
            repository.addPack(LeBasiPack.PACK_ID);
        }
    }
}
