package com.obsidian.social.mixin;

import net.minecraft.client.Minecraft;
import net.minecraft.client.User;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Mutable;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(value = Minecraft.class, remap = false)
public interface MinecraftUserAccessor {
    @Accessor("user")
    @Mutable
    void obsidian$setUser(User user);
}
