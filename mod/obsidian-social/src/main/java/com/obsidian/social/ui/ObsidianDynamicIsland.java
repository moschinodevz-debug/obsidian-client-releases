package com.obsidian.social.ui;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.renderer.texture.Base64TextureProvider2d;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Bezel-Merged iPhone / MacBook-Notch Dynamic Island (v4.1.0):
 * - Flush at y = 0 against the top edge of the PC monitor with C1 concave bezel fillet ears
 *   so it conjugates organically into the top screen border.
 * - Pure solid OLED pitch-black (#000000) 16x-supersampled SDF notch (NO Liquid Glass, NO blur, NO FPS).
 * - Automatically hides completely whenever ESC / Pause Menu / Inventory / Chat / any Screen is open.
 * - Sleek, compact dimensions & sub-pixel floating-point Matrix3x2fStack spring morphs for 144/240Hz fluidity.
 */
public final class ObsidianDynamicIsland {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();
    private static final Identifier COVER_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "dynamic/media_cover");
    private static final Identifier NOTCH_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/dynamic_notch_black.png");

    // Lazily created AFTER Minecraft binds item DataComponent holders (never in <clinit>)
    private static ItemStack pearlStackCache = null;
    private static ItemStack totemStackCache = null;
    private static ItemStack starStackCache = null;

    private static ItemStack getPearlStack() {
        if (pearlStackCache == null) {
            try {
                pearlStackCache = new ItemStack(Items.ENDER_PEARL);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return pearlStackCache;
    }

    private static ItemStack getTotemStack() {
        if (totemStackCache == null) {
            try {
                totemStackCache = new ItemStack(Items.TOTEM_OF_UNDYING);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return totemStackCache;
    }

    private static ItemStack getStarStack() {
        if (starStackCache == null) {
            try {
                starStackCache = new ItemStack(Items.NETHER_STAR);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return starStackCache;
    }

    private enum Mode { IDLE, MEDIA, FRIEND, INVITE, ADVANCEMENT, TOTEM, PEARL, NOTICE }

    private static final class BannerEvent {
        final Mode mode;
        final String title;
        final String subtitle;
        final int accentRgb;
        final ItemStack itemIcon;
        final boolean useMediaCover;
        final long startMs;
        final long durationMs;

        BannerEvent(Mode mode, String title, String subtitle, int accentRgb, ItemStack itemIcon, boolean useMediaCover, long durationMs) {
            this.mode = mode;
            this.title = title != null ? title : "";
            this.subtitle = subtitle != null ? subtitle : "";
            this.accentRgb = accentRgb;
            this.itemIcon = itemIcon;
            this.useMediaCover = useMediaCover;
            this.startMs = System.currentTimeMillis();
            this.durationMs = Math.max(1200L, durationMs);
        }
    }

    private static volatile BannerEvent activeEvent = null;
    private static volatile long lastPollMs = 0L;
    private static volatile boolean pollInFlight = false;
    private static volatile String lastTrackKey = "";
    private static volatile boolean mediaPlayingNow = false;
    private static volatile boolean hasMediaCover = false;
    private static volatile boolean wasLanPublished = false;
    private static final Set<String> SEEN_INVITES = new HashSet<>();
    private static volatile String pendingInviteRoomCode = null;
    private static volatile String pendingInviteDirect = null;
    private static volatile String pendingInviteWorld = null;
    private static volatile long pendingInviteExpiresMs = 0L;
    private static volatile long lastActivityReportMs = 0L;

    public static boolean tryAcceptPendingInvite(Minecraft mc) {
        String code = pendingInviteRoomCode;
        if (code == null || code.isBlank() || System.currentTimeMillis() > pendingInviteExpiresMs) {
            return false;
        }
        String direct = pendingInviteDirect;
        String world = pendingInviteWorld;
        pendingInviteRoomCode = null;
        pendingInviteExpiresMs = 0L;
        ObsidianFriendsScreen.joinHostedWorldAsync(mc, code, direct, world);
        return true;
    }

    // Ender Pearl live cooldown tracking
    private static float pearlMaxObservedSec = 1.0f;
    private static long pearlStartMs = 0L;
    private static boolean pearlWasActive = false;

    // Sub-pixel harmonic spring physics (critically damped smooth glide, zero pixel stair-stepping)
    private static float curW = 54.0f;
    private static float velW = 0.0f;
    private static float curH = 10.5f;
    private static float velH = 0.0f;
    private static float contentAlpha = 1.0f;
    private static int lastRenderStateKey = 0;
    private static long lastFrameNs = 0L;

    // Tab List -> Dynamic Island morph hand-off (the tab renderer owns the expanded panel).
    private static volatile long tabPanelSeenMs = 0L;
    private static volatile boolean tabPanelWasVisible = false;
    private static volatile int tabPanelX = 0;
    private static volatile int tabPanelY = 0;
    private static volatile int tabPanelW = 0;
    private static volatile int tabPanelH = 0;

    private ObsidianDynamicIsland() {}

    /** Live notch width (GUI pixels) so the Tab List can morph out of the exact island silhouette. */
    public static float getIslandWidth() {
        return curW;
    }

    /** Live notch height (GUI pixels). */
    public static float getIslandHeight() {
        return curH;
    }

    /**
     * Called every frame by the Tab List renderer while the Tab overlay is open.
     * Suppresses the island (the Tab panel itself is the visual continuation) and
     * remembers the last expanded panel so it can retract into the notch on close.
     */
    public static void captureTabPanel(int x, int y, int w, int h) {
        tabPanelX = x;
        tabPanelY = y;
        tabPanelW = w;
        tabPanelH = h;
        tabPanelSeenMs = System.currentTimeMillis();
        tabPanelWasVisible = true;
    }

    /** Draws the pitch-black notch silhouette (used behind the expanding Tab List panel). */
    public static void renderNotchSilhouette(GuiGraphicsExtractor g) {
        if (g == null) return;
        if (!ObsidianHudConfig.isDynamicIslandEnabled()) return;
        float bodyLeftX = g.guiWidth() * 0.5f - curW * 0.5f;
        drawBezelMergedNotchSubpixel(g, bodyLeftX, curW, curH);
    }

    private static void drawTabCollapse(GuiGraphicsExtractor g, long sinceMs) {
        if (tabPanelW < 6 || tabPanelH < 6) return;
        // Keep the notch present underneath, so the panel visibly retracts into it.
        renderNotchSilhouette(g);
        float p = Math.max(0.0f, Math.min(1.0f, (sinceMs - 90.0f) / 250.0f));
        float ease = 1.0f - (float) Math.pow(1.0f - p, 3.0);
        float targetW = 54.0f;
        float targetH = 10.5f;
        float startCx = tabPanelX + tabPanelW * 0.5f;
        float endCx = g.guiWidth() * 0.5f;
        float cx = startCx + (endCx - startCx) * ease;
        float w = tabPanelW + (targetW - tabPanelW) * ease;
        float h = tabPanelH + (targetH - tabPanelH) * ease;
        float y = tabPanelY * (1.0f - ease);
        int alpha = Math.max(0, Math.min(255, Math.round((1.0f - p) * 205.0f)));
        if (alpha <= 3 || w < 4.0f || h < 4.0f) return;
        int x = Math.round(cx - w * 0.5f);
        int iy = Math.round(y);
        int iw = Math.max(4, Math.round(w));
        int ih = Math.max(4, Math.round(h));
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, iy, iw, ih, (alpha << 24) | 0x0B071A);
        if (iw > 20) {
            g.fill(x + 8, iy, x + iw - 8, iy + 1, (Math.min(255, alpha + 25) << 24) | 0xA855F7);
        }
    }

    public static void onTotemPop() {
        if (!ObsidianHudConfig.isIslandShowCooldowns()) return;
        activeEvent = new BannerEvent(
                Mode.TOTEM,
                "Totem Attivato",
                "Protezione attiva",
                0xFFD60A,
                getTotemStack(),
                false,
                4000L
        );
    }

    public static void onAdvancementUnlocked(String advTitle, ItemStack icon) {
        if (!ObsidianHudConfig.isIslandShowAdvancements()) return;
        String clean = (advTitle != null && !advTitle.isBlank()) ? advTitle : "Nuovo Progresso";
        activeEvent = new BannerEvent(
                Mode.ADVANCEMENT,
                clean,
                "Progresso sbloccato",
                0xFFD60A,
                icon != null && !icon.isEmpty() ? icon : getStarStack(),
                false,
                4500L
        );
    }

    public static void onFriendOnline(String username) {
        if (!ObsidianHudConfig.isIslandShowFriends()) return;
        if (username == null || username.isBlank()) return;
        activeEvent = new BannerEvent(
                Mode.FRIEND,
                username,
                "Online su Obsidian",
                0x30D158,
                null,
                false,
                3800L
        );
    }

    public static void pushQuickNotice(String title, String subtitle, int accentRgb, long durationMs) {
        if (!ObsidianHudConfig.isDynamicIslandEnabled()) return;
        activeEvent = new BannerEvent(
                Mode.NOTICE,
                title,
                subtitle,
                accentRgb,
                null,
                false,
                durationMs
        );
    }

    public static void render(GuiGraphicsExtractor g) {
        if (g == null || !ObsidianHudConfig.isDynamicIslandEnabled()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null || mc.options == null) return;
        if (mc.level == null || mc.player == null) return;

        // Hide completely whenever ESC (Pause Menu), Inventory, Chat, or ANY Screen is open
        if (mc.gui == null || mc.gui.screen() != null || mc.isPaused()) {
            lastFrameNs = 0L;
            return;
        }

        long now = System.currentTimeMillis();

        // Tab List hand-off: while Tab is held the expanded glass panel replaces the island.
        // When it closes, retract the panel back into the notch silhouette.
        if (tabPanelWasVisible) {
            long since = now - tabPanelSeenMs;
            if (since < 90L) {
                lastFrameNs = 0L;
                return;
            }
            if (since < 340L) {
                lastFrameNs = 0L;
                drawTabCollapse(g, since);
                return;
            }
            tabPanelWasVisible = false;
        }

        tickAsyncPollAndLan(mc, now);

        // Expire finished banner event
        BannerEvent ev = activeEvent;
        if (ev != null && now - ev.startMs >= ev.durationMs) {
            activeEvent = null;
            ev = null;
        }

        // Check Ender Pearl cooldown when no higher-priority banner is active
        float pearlPct = 0.0f;
        ItemStack pearlStack = getPearlStack();
        if (ObsidianHudConfig.isIslandShowCooldowns() && pearlStack != null) {
            try {
                pearlPct = mc.player.getCooldowns().getCooldownPercent(pearlStack, 0.0f);
            } catch (Throwable ignored) {}
            if (pearlPct > 0.01f) {
                if (!pearlWasActive) {
                    pearlWasActive = true;
                    pearlStartMs = now;
                    pearlMaxObservedSec = 1.0f;
                } else {
                    float elapsed = Math.max(0.05f, (now - pearlStartMs) / 1000.0f);
                    if (pearlPct < 0.92f) {
                        float estTotal = elapsed / Math.max(0.05f, 1.0f - pearlPct);
                        if (estTotal > 0.5f && estTotal < 60.0f) {
                            pearlMaxObservedSec = pearlMaxObservedSec * 0.85f + estTotal * 0.15f;
                        }
                    }
                }
            } else {
                pearlWasActive = false;
            }
        }

        boolean showPearl = (ev == null && pearlPct > 0.01f);
        boolean showCompactMusic = (ev == null && !showPearl && mediaPlayingNow && ObsidianHudConfig.isIslandShowMedia());
        Font font = mc.font;

        // Sleek, unobtrusive bezel-merged target dimensions (flush at y = 0)
        float targetW;
        float targetH;
        int stateKey;
        if (ev != null) {
            final float textScale = 0.80f;
            int titleW = Math.round(font.width(truncate(font, ev.title, 180)) * textScale);
            int subW = Math.round(font.width(truncate(font, ev.subtitle, 180)) * textScale);
            int contentW = Math.max(titleW, subW);
            targetW = Math.max(154.0f, Math.min(218.0f, contentW + (ev.mode == Mode.MEDIA ? 62.0f : 44.0f)));
            targetH = 27.0f;
            stateKey = 100 + ev.mode.ordinal() + (ev.title.hashCode() & 0xFF);
        } else if (showPearl) {
            targetW = 138.0f;
            targetH = 19.5f;
            stateKey = 3;
        } else if (showCompactMusic) {
            targetW = 86.0f;
            targetH = 14.5f;
            stateKey = 2;
        } else {
            // Minimal bezel-merged camera notch resting at top edge (NO FPS, NO text)
            targetW = 54.0f;
            targetH = 10.5f;
            stateKey = 1;
        }

        if (stateKey != lastRenderStateKey) {
            lastRenderStateKey = stateKey;
            contentAlpha = 0.15f;
        }

        // 4x sub-stepped critically-damped smooth spring (stiffness=340, damping=35 -> fluid glide, zero jitter)
        long nowNs = System.nanoTime();
        float dt = lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.0005f, Math.min(0.05f, (nowNs - lastFrameNs) / 1_000_000_000.0f));
        lastFrameNs = nowNs;

        float subDt = dt * 0.25f;
        for (int step = 0; step < 4; step++) {
            float accW = 340.0f * (targetW - curW) - 35.0f * velW;
            velW += accW * subDt;
            curW += velW * subDt;

            float accH = 340.0f * (targetH - curH) - 35.0f * velH;
            velH += accH * subDt;
            curH += velH * subDt;
        }
        curW = Math.max(46.0f, curW);
        curH = Math.max(9.5f, curH);
        contentAlpha = Math.min(1.0f, contentAlpha + dt * 6.5f);

        float screenCenterX = g.guiWidth() * 0.5f;
        float bodyLeftX = screenCenterX - curW * 0.5f;

        // Draw pure OLED #000000 Bezel-Merged Notch flush at y = 0 using sub-pixel floating-point matrix transforms
        drawBezelMergedNotchSubpixel(g, bodyLeftX, curW, curH);

        int scLeft = Math.max(0, (int) Math.floor(bodyLeftX + 3.0f));
        int scRight = Math.min(g.guiWidth(), (int) Math.ceil(bodyLeftX + curW - 3.0f));
        int scBot = Math.max(2, (int) Math.floor(curH - 1.5f));
        if (scRight <= scLeft) return;

        int alphaByte = Math.max(24, Math.min(255, Math.round(contentAlpha * 255.0f)));
        int whiteCol = (alphaByte << 24) | 0xFFFFFF;
        int grayCol = (alphaByte << 24) | 0x8E8E93;

        g.enableScissor(scLeft, 0, scRight, scBot);
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX, 0.0f);
        try {
            if (ev != null && curH >= 21.5f) {
                int iconSize = 17;
                float iconLeft = 7.5f;
                float iconTop = (curH - iconSize) * 0.5f - 0.5f;

                if (ev.useMediaCover && hasMediaCover) {
                    g.pose().pushMatrix();
                    g.pose().translate(iconLeft, iconTop);
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, 0, 0, 0f, 0f, iconSize, iconSize, iconSize, iconSize, iconSize, iconSize, whiteCol);
                    maskRoundedCornersBlack(g, 0, 0, iconSize, iconSize);
                    g.pose().popMatrix();
                } else if (ev.itemIcon != null && !ev.itemIcon.isEmpty()) {
                    g.pose().pushMatrix();
                    g.pose().translate(iconLeft, (curH - 13.5f) * 0.5f - 0.5f);
                    g.pose().scale(0.84f, 0.84f);
                    g.fakeItem(ev.itemIcon, 0, 0);
                    g.pose().popMatrix();
                } else {
                    int dotCx = Math.round(iconLeft + 7.5f);
                    int dotCy = Math.round(curH * 0.5f - 0.5f);
                    drawFilledCircle(g, dotCx, dotCy, 5, (Math.min(72, alphaByte / 3) << 24) | (ev.accentRgb & 0xFFFFFF));
                    drawFilledCircle(g, dotCx, dotCy, 2, (alphaByte << 24) | (ev.accentRgb & 0xFFFFFF));
                }

                float textX = (ev.itemIcon == null && !(ev.useMediaCover && hasMediaCover)) ? 23.0f : (iconLeft + iconSize + 5.5f);
                float rightReserve = (ev.mode == Mode.MEDIA) ? 25.0f : 9.0f;
                float textScale = 0.80f;
                int maxUnscaledW = Math.max(36, Math.round(((curW - rightReserve) - textX) / textScale));

                g.pose().pushMatrix();
                g.pose().translate(textX, (curH - 15.5f) * 0.5f - 0.5f);
                g.pose().scale(textScale, textScale);
                g.text(font, truncate(font, ev.title, maxUnscaledW), 0, 0, whiteCol, false);
                g.text(font, truncate(font, ev.subtitle, maxUnscaledW), 0, 11, grayCol, false);
                g.pose().popMatrix();

                if (ev.mode == Mode.MEDIA) {
                    drawIosWaveform(g, Math.round(curW - 20.0f), Math.round(curH * 0.5f - 0.5f), 4, 10, now,
                            (alphaByte << 24) | 0xFA2D48, whiteCol);
                }
            } else if (showPearl && curH >= 16.0f) {
                if (pearlStack != null && !pearlStack.isEmpty()) {
                    g.pose().pushMatrix();
                    g.pose().translate(6.0f, (curH - 12.5f) * 0.5f - 0.5f);
                    g.pose().scale(0.76f, 0.76f);
                    g.fakeItem(pearlStack, 0, 0);
                    g.pose().popMatrix();
                }
                float remSec = Math.max(0.1f, pearlPct * pearlMaxObservedSec);
                String leftLbl = "Ender Pearl";
                String rightLbl = String.format(Locale.ROOT, "%.1fs", remSec);

                g.pose().pushMatrix();
                g.pose().translate(21.5f, 3.5f);
                g.pose().scale(0.76f, 0.76f);
                g.text(font, leftLbl, 0, 0, whiteCol, false);
                int rw = font.width(rightLbl);
                int scaledSpan = Math.round((curW - 29.0f) / 0.76f);
                g.text(font, rightLbl, Math.max(48, scaledSpan - rw), 0, grayCol, false);
                g.pose().popMatrix();

                int trackX = 22;
                int trackW = Math.max(20, Math.round(curW) - 30);
                int fillW = Math.max(1, Math.round(trackW * pearlPct));
                int barY = Math.round(curH) - 5;
                g.fill(trackX, barY, trackX + trackW, barY + 2, (alphaByte << 24) | 0x2C2C2E);
                g.fill(trackX, barY, trackX + fillW, barY + 2, (alphaByte << 24) | 0x30D158);
            } else if (showCompactMusic && curH >= 12.5f) {
                int mini = 10;
                int mLeft = 6;
                int mTop = Math.max(1, Math.round((curH - mini) * 0.5f - 0.3f));
                if (hasMediaCover) {
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, mLeft, mTop, 0f, 0f, mini, mini, mini, mini, mini, mini, whiteCol);
                    maskRoundedCornersBlack(g, mLeft, mTop, mini, mini);
                } else {
                    drawFilledCircle(g, mLeft + 5, Math.round(curH * 0.5f), 3, (alphaByte << 24) | 0xFA2D48);
                }
                drawIosWaveform(g, Math.round(curW - 18.0f), Math.round(curH * 0.5f - 0.3f), 4, 7, now,
                        (alphaByte << 24) | 0xFA2D48, (alphaByte << 24) | 0x30D158);
            } else {
                // Sleek idle bezel-merged notch: discrete TrueDepth optical lens on right
                int camCx = Math.round(curW - 10.0f);
                int camCy = Math.max(4, Math.round(curH * 0.5f - 0.4f));
                drawFilledCircle(g, camCx, camCy, 2, 0xFF0E1320);
                g.fill(camCx - 1, camCy - 1, camCx + 1, camCy + 1, 0xFF162442);
                g.fill(camCx - 1, camCy - 1, camCx, camCy, 0x727CA4FF);
            }
        } finally {
            g.pose().popMatrix();
            g.disableScissor();
        }
    }

    /**
     * Renders the 16x-supersampled pure-OLED #000000 Bezel-Merged Notch flush at y = 0
     * using exact floating-point Matrix3x2fStack translation & scale (zero pixel stair-stepping).
     * Texture layout (256x64): body spans y=0..58, outward bezel ear spans x=0..24 and x=232..256.
     */
    private static void drawBezelMergedNotchSubpixel(GuiGraphicsExtractor g, float bodyLeftX, float bodyW, float bodyH) {
        float capScale = bodyH / 58.0f;
        float earOutW = 24.0f * capScale;
        float capBodyW = 40.0f * capScale;
        float midW = Math.max(0.5f, bodyW - capBodyW * 2.0f);

        // 1. Left Cap + Top-Left Concave Bezel Fillet Ear
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX - earOutW, 0.0f);
        g.pose().scale(capScale, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 0.0f, 0.0f, 64, 64, 64, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();

        // 2. Center Solid #000000 Bezel Span (0.2px seam overlap avoids sub-pixel fractional gap)
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX + capBodyW - 0.2f, 0.0f);
        g.pose().scale((midW + 0.4f) / 128.0f, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 64.0f, 0.0f, 128, 64, 128, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();

        // 3. Right Cap + Top-Right Concave Bezel Fillet Ear
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX + capBodyW + midW, 0.0f);
        g.pose().scale(capScale, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 192.0f, 0.0f, 64, 64, 64, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();
    }

    private static void maskRoundedCornersBlack(GuiGraphicsExtractor g, int x, int y, int w, int h) {
        int black = 0xFF000000;
        g.fill(x, y, x + 2, y + 1, black);
        g.fill(x, y + 1, x + 1, y + 2, black);
        g.fill(x + w - 2, y, x + w, y + 1, black);
        g.fill(x + w - 1, y + 1, x + w, y + 2, black);
        g.fill(x, y + h - 1, x + 2, y + h, black);
        g.fill(x, y + h - 2, x + 1, y + h - 1, black);
        g.fill(x + w - 2, y + h - 1, x + w, y + h, black);
        g.fill(x + w - 1, y + h - 2, x + w, y + h - 1, black);
    }

    private static void drawFilledCircle(GuiGraphicsExtractor g, int cx, int cy, int r, int argb) {
        for (int dy = -r; dy <= r; dy++) {
            int dx = (int) Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
            g.fill(cx - dx, cy + dy, cx + dx + 1, cy + dy + 1, argb);
        }
    }

    private static void drawIosWaveform(GuiGraphicsExtractor g, int startX, int centerY, int bars, int maxH, long nowMs, int colorA, int colorB) {
        double t = nowMs / 135.0;
        for (int i = 0; i < bars; i++) {
            double wave = 0.25 + 0.75 * Math.abs(Math.sin(t + i * 1.15));
            int bh = Math.max(2, (int) Math.round(wave * maxH));
            int half = bh / 2;
            int bx = startX + i * 3;
            int col = (i % 2 == 0) ? colorA : colorB;
            g.fill(bx, centerY - half, bx + 2, centerY + bh - half, col);
        }
    }

    private static void tickAsyncPollAndLan(Minecraft mc, long now) {
        IntegratedServer srv = mc.getSingleplayerServer();
        boolean published = srv != null && srv.isPublished();
        if (published && !wasLanPublished) {
            wasLanPublished = true;
            // Automatically provision an Obsidian Room Code and write it in chat even for vanilla "Open to LAN"
            ObsidianFriendsScreen.ensureAutoHostForPublishedLan(mc, srv);
        } else if (!published) {
            if (wasLanPublished) {
                ObsidianFriendsScreen.clearChatAnnouncedCode();
            }
            wasLanPublished = false;
        }

        if (pollInFlight || now - lastPollMs < 2200L) return;
        lastPollMs = now;
        pollInFlight = true;

        final boolean shouldReportActivity = (now - lastActivityReportMs) > 5000L;
        String activityLabel = "In Gioco";
        String serverAddr = "";
        if (srv != null) {
            String wName = "Singleplayer";
            try {
                if (srv.getWorldData() != null && srv.getWorldData().getLevelName() != null) {
                    wName = srv.getWorldData().getLevelName();
                }
            } catch (Throwable ignored) {}
            activityLabel = (ObsidianFriendsScreen.getActiveRoomCode() != null)
                    ? ("Hostando " + wName)
                    : ("Singleplayer: " + wName);
        } else if (mc.getConnection() != null && mc.getConnection().getServerData() != null
                && mc.getConnection().getServerData().ip != null) {
            serverAddr = mc.getConnection().getServerData().ip;
            activityLabel = "Su " + serverAddr;
        }
        final String finalActivity = activityLabel;
        final String finalServer = serverAddr;
        if (shouldReportActivity) lastActivityReportMs = now;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                if (shouldReportActivity) {
                    try {
                        String aq = "state=" + URLEncoder.encode(finalActivity, StandardCharsets.UTF_8)
                                + "&server=" + URLEncoder.encode(finalServer, StandardCharsets.UTF_8);
                        HttpRequest actReq = HttpRequest.newBuilder()
                                .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/activity?" + aq))
                                .timeout(Duration.ofSeconds(2))
                                .GET()
                                .build();
                        HTTP.send(actReq, HttpResponse.BodyHandlers.discarding());
                    } catch (Throwable ignored) {}
                }
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/media.json"))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200 || resp.body() == null) return;
                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) return;

                // 0. If World Host was started from the Launcher window while in-game, announce Room Code in chat too!
                if (root.has("activeHost") && root.get("activeHost").isJsonObject()) {
                    JsonObject ah = root.getAsJsonObject("activeHost");
                    String hCode = ah.has("roomCode") && !ah.get("roomCode").isJsonNull() ? ah.get("roomCode").getAsString() : "";
                    String hWorld = ah.has("worldName") && !ah.get("worldName").isJsonNull() ? ah.get("worldName").getAsString() : "Mondo Singleplayer";
                    if (!hCode.isBlank()) {
                        ObsidianFriendsScreen.announceHostRoomCodeInChat(mc, hCode, hWorld);
                    }
                } else {
                    ObsidianFriendsScreen.clearChatAnnouncedCode();
                }

                // 1. PC Media state & track change check (Windows SMTC)
                if (ObsidianHudConfig.isIslandShowMedia() && root.has("media") && root.get("media").isJsonObject()) {
                    JsonObject m = root.getAsJsonObject("media");
                    boolean active = m.has("active") && !m.get("active").isJsonNull() && m.get("active").getAsBoolean();
                    boolean playing = m.has("playing") && !m.get("playing").isJsonNull() && m.get("playing").getAsBoolean();
                    String title = m.has("title") && !m.get("title").isJsonNull() ? m.get("title").getAsString() : "";
                    String artist = m.has("artist") && !m.get("artist").isJsonNull() ? m.get("artist").getAsString() : "";
                    String thumbB64 = m.has("thumbPngBase64") && !m.get("thumbPngBase64").isJsonNull() ? m.get("thumbPngBase64").getAsString() : "";

                    mediaPlayingNow = active && playing && !title.isBlank();

                    if (mediaPlayingNow) {
                        String key = title + "|" + artist;
                        if (!key.equals(lastTrackKey)) {
                            lastTrackKey = key;
                            if (!thumbB64.isBlank()) {
                                final String b64 = thumbB64;
                                mc.execute(() -> {
                                    try {
                                        mc.getTextureManager().release(COVER_TEX_ID);
                                        mc.getTextureManager().registerProvider(COVER_TEX_ID, new Base64TextureProvider2d(b64));
                                        hasMediaCover = true;
                                    } catch (Throwable ignored) {
                                        hasMediaCover = false;
                                    }
                                });
                            } else {
                                hasMediaCover = false;
                            }
                            activeEvent = new BannerEvent(
                                    Mode.MEDIA,
                                    title,
                                    artist.isBlank() ? "In riproduzione" : artist,
                                    0xFA2D48,
                                    null,
                                    true,
                                    5000L
                            );
                        }
                    }
                } else {
                    mediaPlayingNow = false;
                }

                // 2. Legacy Host World invites from Obsidian peers
                if (ObsidianHudConfig.isIslandShowFriends() && root.has("invites") && root.get("invites").isJsonArray()) {
                    JsonArray invs = root.getAsJsonArray("invites");
                    for (JsonElement el : invs) {
                        if (!el.isJsonObject()) continue;
                        JsonObject inv = el.getAsJsonObject();
                        String from = inv.has("username") ? inv.get("username").getAsString() : "";
                        String addr = inv.has("serverOrPort") ? inv.get("serverOrPort").getAsString() : "";
                        long ts = inv.has("timestamp") ? inv.get("timestamp").getAsLong() : 0L;
                        String sig = from + "@" + ts;
                        if (!from.isBlank() && SEEN_INVITES.add(sig)) {
                            activeEvent = new BannerEvent(
                                    Mode.INVITE,
                                    "Invito Mondo • " + from,
                                    addr,
                                    0x30D158,
                                    null,
                                    false,
                                    5000L
                            );
                        }
                    }
                }

                // 3. Social Events from FriendsService (World Host Invites [J], Friend Requests, DMs)
                if (ObsidianHudConfig.isIslandShowFriends() && root.has("socialEvents") && root.get("socialEvents").isJsonArray()) {
                    JsonArray evs = root.getAsJsonArray("socialEvents");
                    for (JsonElement el : evs) {
                        if (!el.isJsonObject()) continue;
                        JsonObject ev = el.getAsJsonObject();
                        String kind = ev.has("kind") && !ev.get("kind").isJsonNull() ? ev.get("kind").getAsString() : "";
                        String title = ev.has("title") && !ev.get("title").isJsonNull() ? ev.get("title").getAsString() : "";
                        String sub = ev.has("subtitle") && !ev.get("subtitle").isJsonNull() ? ev.get("subtitle").getAsString() : "";
                        if ("invite".equals(kind)) {
                            String code = ev.has("roomCode") && !ev.get("roomCode").isJsonNull() ? ev.get("roomCode").getAsString() : "";
                            String direct = ev.has("directAddress") && !ev.get("directAddress").isJsonNull() ? ev.get("directAddress").getAsString() : null;
                            if (!code.isBlank()) {
                                pendingInviteRoomCode = code;
                                pendingInviteDirect = direct;
                                pendingInviteWorld = sub;
                                pendingInviteExpiresMs = System.currentTimeMillis() + 45_000L;
                            }
                            activeEvent = new BannerEvent(Mode.INVITE, title, sub, 0x30D158, null, false, 6500L);
                        } else if ("friend_request".equals(kind) || "friend_accept".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.FRIEND, title, sub, 0x0A84FF, null, false, 4800L);
                        } else if ("dm".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.NOTICE, title, sub, 0x0A84FF, null, false, 5000L);
                        }
                    }
                }
            } catch (Exception ignored) {
            } finally {
                pollInFlight = false;
            }
        });
    }

    private static String truncate(Font font, String s, int maxW) {
        if (s == null || s.isEmpty()) return "";
        if (font.width(s) <= maxW) return s;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (font.width(sb.toString() + s.charAt(i) + "...") > maxW) break;
            sb.append(s.charAt(i));
        }
        return sb + "...";
    }
}
