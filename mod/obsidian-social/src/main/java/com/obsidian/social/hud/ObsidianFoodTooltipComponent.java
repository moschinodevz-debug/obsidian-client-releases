package com.obsidian.social.hud;

import net.minecraft.world.inventory.tooltip.TooltipComponent;

/**
 * Data payload carrying food nutrition and saturation for native graphical tooltip rendering.
 */
public record ObsidianFoodTooltipComponent(int nutrition, float saturation) implements TooltipComponent {}
