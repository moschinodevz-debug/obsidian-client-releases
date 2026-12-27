package com.obsidian.social.ui;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.cosmetics.ObsidianLockerScreen;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.narration.NarrationElementOutput;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.input.InputWithModifiers;
import net.minecraft.client.resources.DefaultPlayerSkin;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.PlayerSkin;

import java.util.function.Supplier;

public class ObsidianTitleScreen extends Screen {
    public interface ObsidianCustomButton {}

    private Supplier<PlayerSkin> selfSkinLookup;

    public ObsidianTitleScreen() {
        super(Component.literal("Obsidian Client"));
    }

    @Override
    protected void init() {
        super.init();
        Minecraft mc = Minecraft.getInstance();
        com.obsidian.social.auth.ObsidianSpSessionManager.restoreOriginalUser(mc);

        if (mc != null && mc.getSkinManager() != null && mc.getGameProfile() != null) {
            this.selfSkinLookup = mc.getSkinManager().createLookup(mc.getGameProfile(), false);
        }

        // Top-right 3 glass icon square buttons [Social, Settings, Power]
        int topY = 14;
        int right = this.width - 14;
        int iconSize = 24;
        int iconGap = 6;

        this.addRenderableWidget(new GlassIconButton(
                right - iconSize * 3 - iconGap * 2, topY, iconSize,
                ObsidianThemeRenderer.TEX_ICON_SOCIAL, Component.literal("Amici & Host World"),
                () -> mc.gui.setScreen(new ObsidianFriendsScreen(this))
        ));
        this.addRenderableWidget(new GlassIconButton(
                right - iconSize * 2 - iconGap, topY, iconSize,
                ObsidianThemeRenderer.TEX_ICON_SETTINGS, Component.literal("Options"),
                () -> mc.gui.setScreen(new OptionsScreen(this, mc.options))
        ));
        this.addRenderableWidget(new GlassIconButton(
                right - iconSize, topY, iconSize,
                ObsidianThemeRenderer.TEX_ICON_POWER, Component.literal("Quit"),
                mc::stop
        ));

        // Quick top-left LOCKER 3D capsule button directly below the account pill
        this.addRenderableWidget(new StadiumCapsuleButton(
                24, 46, 106, 20,
                "LOCKER 3D (L)", null, false, false,
                () -> mc.gui.setScreen(new ObsidianLockerScreen(this))
        ));

        // Center 4-row Stadium Capsule Stack matching reference mockup
        int fullW = Math.min(204, Math.max(150, this.width - 40));
        int row1H = 26;
        int rowH = 24;
        int gapY = 6;
        int gapX = 7;
        int halfW = (fullW - gapX) / 2;
        int leftX = (this.width - fullW) / 2;
        int stackH = row1H + rowH * 3 + gapY * 3;
        int startY = Math.min(
                Math.max((int) Math.round(this.height * 0.44), 76),
                Math.max(76, this.height - stackH - 20)
        );

        // Row 1: Primary Purple Glow "SINGLE PLAYER"
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX, startY, fullW, row1H,
                "SINGLE PLAYER", null, true, true,
                () -> mc.gui.setScreen(new SelectWorldScreen(this))
        ));

        // Row 2: Smoked Frosted Glass "MULTIPLAYER"
        int y2 = startY + row1H + gapY;
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX, y2, fullW, rowH,
                "MULTIPLAYER", null, false, false,
                () -> mc.gui.setScreen(new JoinMultiplayerScreen(this))
        ));

        // Row 3: Split "MODS" | "OBSIDIAN OPTIONS"
        int y3 = y2 + rowH + gapY;
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX, y3, halfW, rowH,
                "MODS", null, false, false,
                () -> openModsScreen(mc)
        ));
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX + halfW + gapX, y3, halfW, rowH,
                "OBSIDIAN", "OPTIONS", false, false,
                () -> mc.gui.setScreen(new com.obsidian.social.hud.ObsidianOptionsScreen(this))
        ));

        // Row 4: Split "OPTIONS" | "QUIT"
        int y4 = y3 + rowH + gapY;
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX, y4, halfW, rowH,
                "OPTIONS", null, false, false,
                () -> mc.gui.setScreen(new OptionsScreen(this, mc.options))
        ));
        this.addRenderableWidget(new StadiumCapsuleButton(
                leftX + halfW + gapX, y4, halfW, rowH,
                "QUIT", null, false, false,
                mc::stop
        ));
    }

    private void openModsScreen(Minecraft mc) {
        try {
            Class<?> cls = Class.forName("com.terraformersmc.modmenu.gui.ModsScreen");
            Object scr = cls.getConstructor(Screen.class).newInstance(this);
            if (scr instanceof Screen s) {
                mc.gui.setScreen(s);
                return;
            }
        } catch (Throwable ignored) {
        }
        mc.gui.setScreen(new ObsidianHudEditorScreen(this));
    }

    // Minecraft 26.4 signature
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderMockupChrome(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 fallback signature
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderMockupChrome(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianTitleScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderMockupChrome(GuiGraphicsExtractor g) {
        Minecraft mc = Minecraft.getInstance();

        // 1. Crisp scenic twilight village artwork with integrated OBSIDIAN CLIENT header
        ObsidianThemeRenderer.renderCrispTitleBackground(g, this.width, this.height);

        // 2. Top-left Account Pill: protruding 3D obsidian block + live 2D head + Name + green ONLINE
        String username = (mc != null && mc.getUser() != null) ? mc.getUser().getName() : "Player";
        int onlinePeers = Math.max(1, ObsidianSocialClient.getPeerCount());
        int nameW = ObsidianUiFont.width(this.font, username);
        int pillX = 24;
        int pillY = 14;
        int pillH = 26;
        int statusW = ObsidianUiFont.width(this.font, "ONLINE (" + onlinePeers + ")");
        int pillW = Math.max(96, 42 + Math.max(nameW, statusW + 6) + 16);

        ObsidianThemeRenderer.drawStadiumCapsule(
                g, pillX, pillY, pillW, pillH,
                0xA41B142E, 0xB8100B1D,
                0x5EE2E8F0, 0
        );

        // Protruding crying obsidian block on left side of account capsule
        ObsidianThemeRenderer.renderLogoIcon(g, 11, 10, 32);

        // Live 2D skin head face + hat overlay
        Identifier skinTex = DefaultPlayerSkin.getDefaultTexture();
        if (this.selfSkinLookup != null) {
            try {
                PlayerSkin skin = this.selfSkinLookup.get();
                if (skin != null && skin.body() != null && skin.body().texturePath() != null) {
                    skinTex = skin.body().texturePath();
                }
            } catch (Throwable ignored) {
            }
        }
        int headX = pillX + 20;
        int headY = pillY + 5;
        g.fill(headX - 1, headY - 1, headX + 17, headY + 17, 0x66090514);
        g.blit(GuiPipeline.TEXTURED, skinTex, headX, headY, 8.0f, 8.0f, 16, 16, 8, 8, 64, 64, 0xFFFFFFFF);
        g.blit(GuiPipeline.TEXTURED, skinTex, headX, headY, 40.0f, 8.0f, 16, 16, 8, 8, 64, 64, 0xFFFFFFFF);

        int textX = headX + 21;
        ObsidianUiFont.text(g, this.font, username, textX, pillY + 4, 0xFFF8FAFC, true);
        // Green dot + crisp native-scale ONLINE indicator (zero fractional scaling blur)
        g.fill(textX, pillY + 17, textX + 3, pillY + 20, 0xFF34D399);
        ObsidianUiFont.text(g, this.font, "ONLINE (" + onlinePeers + ")", textX + 6, pillY + 14, 0xFF6EE7B7, false);

        // 3. Bottom-left subtle version label matching mockup
        String mcVer = (mc != null) ? mc.getLaunchedVersion() : "26.4";
        ObsidianUiFont.text(g, this.font, "Obsidian Client  •  " + mcVer, 12, this.height - 15, 0xCCFFFFFF, true);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }

    private static final class StadiumCapsuleButton extends AbstractButton implements ObsidianCustomButton {
        private final String line1;
        private final String line2;
        private final boolean primary;
        private final boolean showPlayIcon;
        private final Runnable action;

        StadiumCapsuleButton(
                int x, int y, int w, int h,
                String line1, String line2,
                boolean primary, boolean showPlayIcon,
                Runnable action
        ) {
            super(x, y, w, h, Component.literal(line2 != null ? line1 + " " + line2 : line1));
            this.line1 = line1;
            this.line2 = line2;
            this.primary = primary;
            this.showPlayIcon = showPlayIcon;
            this.action = action;
        }

        @Override
        public void onPress(InputWithModifiers input) {
            this.action.run();
        }

        @Override
        protected void extractContents(GuiGraphicsExtractor g) {
            int x = this.getX();
            int y = this.getY();
            int w = this.getWidth();
            int h = this.getHeight();
            boolean hovered = this.isHovered() || this.isFocused();

            if (this.primary) {
                int topCol = hovered ? 0xF0A855F7 : 0xE29333EA;
                int botCol = hovered ? 0xF07C3AED : 0xE26D28D9;
                int borderCol = hovered ? 0xFFFDF4FF : 0xD8E9D5FF;
                int glowCol = hovered ? 0x58A855F7 : 0x389333EA;
                ObsidianThemeRenderer.drawStadiumCapsule(g, x, y, w, h, topCol, botCol, borderCol, glowCol);
            } else {
                int topCol = hovered ? 0xD03B2364 : 0x9E19132B;
                int botCol = hovered ? 0xD6241345 : 0xAC100B1E;
                int borderCol = hovered ? 0xEEE9D5FF : 0x6EE2E8F0;
                int glowCol = hovered ? 0x2E9333EA : 0;
                ObsidianThemeRenderer.drawStadiumCapsule(g, x, y, w, h, topCol, botCol, borderCol, glowCol);
            }

            Minecraft mc = Minecraft.getInstance();
            Font font = mc != null ? mc.font : null;
            if (font == null) return;

            int textColor = hovered ? 0xFFFFFFFF : (this.primary ? 0xFFFDF8FF : 0xFFF1F5F9);
            if (this.line2 == null) {
                int textW = ObsidianUiFont.width(font, this.line1);
                if (this.showPlayIcon) {
                    int iconSize = 9;
                    int totalW = iconSize + 6 + textW;
                    int drawX = x + (w - totalW) / 2;
                    g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_ICON_PLAY,
                            drawX, y + (h - iconSize) / 2,
                            0.0f, 0.0f, iconSize, iconSize, 64, 64, 64, 64, 0xFFFFFFFF);
                    ObsidianUiFont.text(g, font, this.line1, drawX + iconSize + 6, y + (h - 9) / 2, textColor, true);
                } else {
                    ObsidianUiFont.centeredShadow(g, font, this.line1, x + w / 2, y + (h - 9) / 2, textColor);
                }
            } else {
                ObsidianUiFont.centeredShadow(g, font, this.line1, x + w / 2, y + 3, textColor);
                ObsidianUiFont.centered(g, font, this.line2, x + w / 2, y + 12, 0xFFE9D5FF);
            }
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            this.defaultButtonNarrationText(output);
        }
    }

    private static final class GlassIconButton extends AbstractButton implements ObsidianCustomButton {
        private final Identifier iconTex;
        private final Runnable action;

        GlassIconButton(int x, int y, int size, Identifier iconTex, Component narration, Runnable action) {
            super(x, y, size, size, narration);
            this.iconTex = iconTex;
            this.action = action;
        }

        @Override
        public void onPress(InputWithModifiers input) {
            this.action.run();
        }

        @Override
        protected void extractContents(GuiGraphicsExtractor g) {
            boolean hovered = this.isHovered() || this.isFocused();
            ObsidianThemeRenderer.drawRoundedGlassSquare(g, this.getX(), this.getY(), this.getWidth(), hovered);
            int iconSize = 14;
            int ix = this.getX() + (this.getWidth() - iconSize) / 2;
            int iy = this.getY() + (this.getHeight() - iconSize) / 2;
            g.blit(GuiPipeline.TEXTURED, this.iconTex, ix, iy, 0.0f, 0.0f, iconSize, iconSize, 64, 64, 64, 64,
                    hovered ? 0xFFFFFFFF : 0xE6E2E8F0);
        }

        @Override
        protected void updateWidgetNarration(NarrationElementOutput output) {
            this.defaultButtonNarrationText(output);
        }
    }
}
