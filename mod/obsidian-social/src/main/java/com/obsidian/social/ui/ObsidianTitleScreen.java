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

        // Top-right compact Lunar-style utility controls
        int topY = 12;
        int rightX = this.width - 12;

        this.addRenderableWidget(
                Button.builder(Component.literal("✕ Esci").withColor(0xFCA5A5), btn -> mc.stop())
                        .bounds(rightX - 54, topY, 54, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("Lingua"), btn ->
                                mc.gui.setScreen(new LanguageSelectScreen(this, mc.options, mc.getLanguageManager())))
                        .bounds(rightX - 114, topY, 56, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("⚙ Opzioni"), btn ->
                                mc.gui.setScreen(new OptionsScreen(this, mc.options)))
                        .bounds(rightX - 186, topY, 68, 20)
                        .build()
        );

        // Center Glassmorphic Menu Panel
        this.cardW = 246;
        this.cardH = 124;
        this.cardX = (this.width - this.cardW) / 2;
        int preferredY = Math.max(122, this.height / 2 - 14);
        this.cardY = Math.min(preferredY, Math.max(104, this.height - this.cardH - 36));

        int btnW = this.cardW - 24;
        int btnX = this.cardX + 12;

        // Primary CTA: Singleplayer
        this.addRenderableWidget(
                Button.builder(Component.literal("▶  GIOCATORE SINGOLO").withColor(0xFFFFFF), btn ->
                                mc.gui.setScreen(new SelectWorldScreen(this)))
                        .bounds(btnX, this.cardY + 14, btnW, 26)
                        .build()
        );

        // Secondary CTA: Multiplayer
        this.addRenderableWidget(
                Button.builder(Component.literal("⚡  MULTIGIOCATORE").withColor(0xE0F2FE), btn ->
                                mc.gui.setScreen(new JoinMultiplayerScreen(this)))
                        .bounds(btnX, this.cardY + 46, btnW, 26)
                        .build()
        );

        // Bottom split action buttons: HUD Editor & Quick Join Featured Server
        int halfW = (btnW - 8) / 2;
        this.addRenderableWidget(
                Button.builder(Component.literal("◆ HUD & MODS").withColor(0xDDD6FE), btn ->
                                mc.gui.setScreen(new ObsidianHudEditorScreen(this)))
                        .bounds(btnX, this.cardY + 80, halfW, 24)
                        .build()
        );

        this.addRenderableWidget(
                Button.builder(Component.literal("★ CORALMC").withColor(0x6EE7B7), btn -> {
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

        // 1. Animated dark Obsidian nebula + grid + floating particles
        ObsidianThemeRenderer.renderAnimatedBackground(g, this.width, this.height, true);

        // 2. Top-left Account & Network Status Pill
        String username = (mc != null && mc.getUser() != null) ? mc.getUser().getName() : "Player";
        int onlinePeers = Math.max(1, ObsidianSocialClient.getPeerCount());
        String accountText = "◆ " + username + "  •  " + onlinePeers + " Obsidian Online";
        int pillW = this.font.width(accountText) + 22;
        ObsidianThemeRenderer.renderGlassCard(g, 12, 12, pillW, 20, 0x667C3AED);
        g.fill(19, 19, 24, 24, 0xFF10B981); // emerald online dot
        g.text(this.font, accountText, 29, 18, 0xFFF8FAFC, true);

        // 3. Center Logo + Version & Turbo FPS Status Pill
        int logoTopY = Math.max(36, this.cardY - 96);
        ObsidianThemeRenderer.renderObsidianLogo(g, this.font, this.width / 2, logoTopY);

        String mcVer = (mc != null) ? mc.getLaunchedVersion() : "26.4";
        String badgeLine = "v2.8.3  •  MC " + mcVer + "  •  3D COSMETICS & TURBO FPS";
        int badgeW = this.font.width(badgeLine) + 18;
        int badgeX = (this.width - badgeW) / 2;
        int badgeY = this.cardY - 22;
        if (badgeY > logoTopY + 68) {
            ObsidianThemeRenderer.renderGlassCard(g, badgeX, badgeY, badgeW, 16, 0x5506B6D4);
            g.centeredText(this.font, badgeLine, this.width / 2, badgeY + 4, 0xFF6EE7B7);
        }

        // 4. Center Glass Menu Container behind buttons
        ObsidianThemeRenderer.renderGlassCard(g, this.cardX, this.cardY, this.cardW, this.cardH, 0x667C3AED);
        // Subtle glow accent strip along the top edge of the card
        int cardMid = this.cardX + this.cardW / 2;
        g.fill(this.cardX + 1, this.cardY + 1, cardMid, this.cardY + 3, 0xCC7C3AED);
        g.fill(cardMid, this.cardY + 1, this.cardX + this.cardW - 1, this.cardY + 3, 0xCC06B6D4);

        // Quick hint inside bottom of menu card
        g.centeredText(this.font, "Skin HD, Badge Obsidian & Minimappa Xaero Pronti", this.width / 2, this.cardY + 110, 0xFF94A3B8);

        // 5. Sleek Bottom Footer Bar
        int footerY = this.height - 20;
        g.fill(0, footerY, this.width, this.height, 0xAA06070E);
        g.fill(0, footerY, this.width, footerY + 1, 0x28FFFFFF);
        g.text(this.font, "Obsidian Client v2.8.3  •  3D Cosmetics, Pets, Smooth Zoom & Ultra-FPS", 10, footerY + 6, 0xFF94A3B8, false);
        String rightHint = "Premi RIGHT SHIFT in gioco per l'Editor HUD";
        g.text(this.font, rightHint, this.width - this.font.width(rightHint) - 10, footerY + 6, 0xFF22D3EE, false);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}
