package com.obsidian.social.ui;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.multiplayer.JoinMultiplayerScreen;
import net.minecraft.client.gui.screens.options.LanguageSelectScreen;
import net.minecraft.client.gui.screens.options.OptionsScreen;
import net.minecraft.client.gui.screens.worldselection.SelectWorldScreen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.chat.Component;

public class ObsidianTitleScreen extends Screen {
    private static final String FEATURED_SERVER_NAME = "CoralMC Italia";
    private static final String FEATURED_SERVER_ADDR = "play.coralmc.it";

    private int cardX;
    private int cardY;
    private int cardW;
    private int cardH;

    public ObsidianTitleScreen() {
        super(Component.literal("Obsidian Client"));
    }

    @Override
    protected void init() {
        super.init();

        Minecraft mc = Minecraft.getInstance();

        // Top-right sleek utility controls (zero emojis/dingbats)
        int topY = 12;
        int rightX = this.width - 12;

        this.addRenderableWidget(
                Button.builder(Component.literal("Esci").withColor(0xFCA5A5), btn -> mc.stop())
                        .bounds(rightX - 48, topY, 48, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("Lingua"), btn ->
                                mc.gui.setScreen(new LanguageSelectScreen(this, mc.options, mc.getLanguageManager())))
                        .bounds(rightX - 106, topY, 54, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("Opzioni"), btn ->
                                mc.gui.setScreen(new OptionsScreen(this, mc.options)))
                        .bounds(rightX - 172, topY, 62, 20)
                        .build()
        );

        // Center Semi-Liquid Glass Menu Container (responsive across all MC GUI scales)
        int logoH = ObsidianThemeRenderer.getObsidianLogoHeight(this.width, this.height);
        this.cardW = 248;
        this.cardH = 126;
        this.cardX = (this.width - this.cardW) / 2;
        int minTopForLogoAndBadge = 36 + logoH + 22;
        int maxCardY = Math.max(82, this.height - this.cardH - 28);
        int preferredY = Math.max(minTopForLogoAndBadge, this.height / 2 + 8);
        this.cardY = Math.min(preferredY, maxCardY);

        int btnW = this.cardW - 24;
        int btnX = this.cardX + 12;

        // Primary CTA: Singleplayer
        this.addRenderableWidget(
                Button.builder(Component.literal("GIOCATORE SINGOLO").withColor(0xFFFFFF), btn ->
                                mc.gui.setScreen(new SelectWorldScreen(this)))
                        .bounds(btnX, this.cardY + 14, btnW, 26)
                        .build()
        );

        // Secondary CTA: Multiplayer
        this.addRenderableWidget(
                Button.builder(Component.literal("MULTIGIOCATORE").withColor(0xF3E8FF), btn ->
                                mc.gui.setScreen(new JoinMultiplayerScreen(this)))
                        .bounds(btnX, this.cardY + 46, btnW, 26)
                        .build()
        );

        // Bottom split action buttons: HUD Editor & Quick Join Featured Server
        int halfW = (btnW - 8) / 2;
        this.addRenderableWidget(
                Button.builder(Component.literal("HUD & MODS").withColor(0xE9D5FF), btn ->
                                mc.gui.setScreen(new ObsidianHudEditorScreen(this)))
                        .bounds(btnX, this.cardY + 80, halfW, 24)
                        .build()
        );

        this.addRenderableWidget(
                Button.builder(Component.literal("CORALMC").withColor(0xD8B4FE), btn -> {
                            ServerData data = new ServerData(FEATURED_SERVER_NAME, FEATURED_SERVER_ADDR, ServerData.Type.OTHER);
                            ConnectScreen.startConnecting(this, mc, ServerAddress.parseString(FEATURED_SERVER_ADDR), data, false, null);
                        })
                        .bounds(btnX + halfW + 8, this.cardY + 80, halfW, 24)
                        .build()
        );
    }

    // Minecraft 26.4 signature
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderObsidianBackdropAndChrome(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 fallback signature (compiles cleanly against 26.4 jar)
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderObsidianBackdropAndChrome(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianTitleScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderObsidianBackdropAndChrome(GuiGraphicsExtractor g) {
        Minecraft mc = Minecraft.getInstance();

        // 1. Blurred rotating background_obs + purple semi-liquid glass veil
        ObsidianThemeRenderer.renderAnimatedBackground(g, this.width, this.height, true);

        // 2. Top-left Account & Network Status Pill with real logo_block icon
        String username = (mc != null && mc.getUser() != null) ? mc.getUser().getName() : "Player";
        int onlinePeers = Math.max(1, ObsidianSocialClient.getPeerCount());
        String accountText = username + "  •  " + onlinePeers + " Obsidian Online";
        int pillW = this.font.width(accountText) + 36;
        ObsidianThemeRenderer.renderGlassCard(g, 12, 12, pillW, 22, 0x88A855F7);
        ObsidianThemeRenderer.renderLogoIcon(g, 17, 16, 14);
        g.fill(34, 21, 38, 25, 0xFF10B981); // crisp emerald active status dot
        g.text(this.font, accountText, 42, 19, 0xFFF8FAFC, true);

        // 3. Center Official Wordmark (`scritta.png`) + Version Pill
        int logoH = ObsidianThemeRenderer.getObsidianLogoHeight(this.width, this.height);
        int badgeY = this.cardY - 22;
        int logoTopY = Math.max(14, badgeY - logoH - 6);
        ObsidianThemeRenderer.renderObsidianLogo(g, this.font, this.width / 2, logoTopY);

        String mcVer = (mc != null) ? mc.getLaunchedVersion() : "26.4";
        String badgeLine = "v3.0.0  •  MC " + mcVer + "  •  LIQUID GLASS & 64 MOD";
        int badgeW = this.font.width(badgeLine) + 20;
        int badgeX = (this.width - badgeW) / 2;
        if (badgeY >= logoTopY + logoH + 2) {
            ObsidianThemeRenderer.renderGlassCard(g, badgeX, badgeY, badgeW, 16, 0x66C084FC);
            g.centeredText(this.font, badgeLine, this.width / 2, badgeY + 4, 0xFFE9D5FF);
        }

        // 4. Center Semi-Liquid Glass Menu Panel behind CTA buttons
        ObsidianThemeRenderer.renderGlassCard(g, this.cardX, this.cardY, this.cardW, this.cardH, 0x889333EA);
        g.centeredText(this.font, "Skin HD, Cosmetici 3D & Minimappa Pronti", this.width / 2, this.cardY + 111, 0xFFD8B4FE);

        // 5. Sleek Frosted Bottom Footer Bar
        int footerY = this.height - 20;
        g.fill(0, footerY, this.width, this.height, 0xAA0A0518);
        g.fill(0, footerY, this.width, footerY + 1, 0x44C084FC);
        ObsidianThemeRenderer.renderLogoIcon(g, 8, footerY + 4, 12);
        g.text(this.font, "Obsidian Client v3.0.0  •  Liquid Glass UI & Ultra-FPS", 24, footerY + 6, 0xFFCBD5E1, false);
        String rightHint = "RIGHT SHIFT in gioco -> Editor HUD";
        g.text(this.font, rightHint, this.width - this.font.width(rightHint) - 10, footerY + 6, 0xFFC084FC, false);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}
