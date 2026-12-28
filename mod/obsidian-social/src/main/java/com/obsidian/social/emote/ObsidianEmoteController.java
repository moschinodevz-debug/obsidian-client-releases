package com.obsidian.social.emote;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianFreelookController;
import net.minecraft.client.CameraType;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.geom.ModelPart;
import net.minecraft.world.entity.player.Player;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Smooth 30-Emote Multi-Joint Engine with mathematically locked hip/shoulder kinematics
 * (preventing leg-to-torso detachment during leans, kicks, flips, and dances),
 * cubic ease-in/out transitions, customizable 8-slot Wheel, and live 3D GUI doll preview.
 */
public final class ObsidianEmoteController {
    public static final class EmoteDef {
        public final String id;
        public final String label;
        public final String subtitle;
        public final String category;
        public final String rarity;
        public final String iconKey;
        public final int accentColor;
        public final boolean looping;
        public final long durationMs;

        public EmoteDef(
                String id,
                String label,
                String subtitle,
                String category,
                String rarity,
                String iconKey,
                int accentColor,
                boolean looping,
                long durationMs
        ) {
            this.id = id;
            this.label = label;
            this.subtitle = subtitle;
            this.category = category;
            this.rarity = rarity;
            this.iconKey = iconKey;
            this.accentColor = accentColor;
            this.looping = looping;
            this.durationMs = durationMs;
        }
    }

    public static final List<String> DEFAULT_WHEEL_IDS = List.of(
            "take_the_l",
            "floss",
            "griddy",
            "billy_bounce",
            "infinite_dab",
            "gangnam_style",
            "orange_justice",
            "backflip"
    );

    public static final List<EmoteDef> EMOTES = List.of(
            new EmoteDef("meditate", "Levita Ossidiana", "Fluttuazione zen & cristalli", "azioni", "LEGGENDARIA", "levitate", 0xC084FC, true, 60000L),
            new EmoteDef("take_the_l", "L Dance (Take the L)", "L netta alla fronte & calci 0.8s", "balli", "LEGGENDARIA", "takel", 0xEC4899, true, 60000L),
            new EmoteDef("floss", "Floss", "Oscillazione fianchi & braccia 4-beat", "balli", "EPICA", "floss", 0x38BDF8, true, 60000L),
            new EmoteDef("wave", "Saluto (Wave)", "Braccio alzato & cenno amichevole", "azioni", "COMUNE", "wave", 0xA855F7, false, 2600L),
            new EmoteDef("dab", "Dab", "Posa iconica rapida e pulita", "azioni", "RARA", "dab", 0xFACC15, false, 2100L),
            new EmoteDef("bow", "Inchino", "Saluto nobile con rispetto", "azioni", "RARA", "bow", 0x34D399, false, 2400L),
            new EmoteDef("hype_clap", "Applauso", "Applausi energici a ritmo", "azioni", "RARA", "clap", 0xFB923C, true, 60000L),
            new EmoteDef("cheer_jump", "Esultanza", "Salti di gioia con braccia al cielo", "azioni", "EPICA", "hype", 0xFBBF24, true, 60000L),
            new EmoteDef("breakdance", "Breakdance", "Rotazione busto & stile b-boy", "balli", "LEGGENDARIA", "flip", 0x38BDF8, true, 60000L),
            new EmoteDef("victory_dance", "Ballo Vittoria", "Groove festoso con braccia su", "balli", "EPICA", "dance", 0x22D3EE, true, 60000L),
            new EmoteDef("backflip", "Salto Indietro", "Capriola aerea 360 gradi", "custom", "LEGGENDARIA", "flip", 0xF472B6, false, 1400L),
            new EmoteDef("frontflip", "Capriola Avanti", "Rovesciata atletica in avanti", "custom", "EPICA", "flip", 0xFB7185, false, 1350L),
            new EmoteDef("griddy", "Griddy", "Passo scivolato con gomiti ritmici", "balli", "LEGGENDARIA", "sport", 0xA78BFA, true, 60000L),
            new EmoteDef("orange_justice", "Orange Justice", "Braccia incrociate & ginocchia scatenate", "balli", "EPICA", "dance", 0xFB923C, true, 60000L),
            new EmoteDef("default_dance", "Classic Groove", "Battito mani & passo iconico", "balli", "RARA", "dance", 0x4ADE80, true, 60000L),
            new EmoteDef("moonwalk", "Moonwalk", "Camminata scivolata all'indietro", "balli", "LEGGENDARIA", "sport", 0x60A5FA, true, 60000L),
            new EmoteDef("salute", "Saluto Militare", "Scatto d'attenti & mano alla visiera", "azioni", "COMUNE", "combat", 0x94A3B8, false, 2400L),
            new EmoteDef("facepalm", "Facepalm", "Mano in fronte incredulo", "azioni", "COMUNE", "wave", 0xF87171, false, 2500L),
            new EmoteDef("shrug", "Spallucce", "Braccia larghe & testa inclinata", "azioni", "COMUNE", "wave", 0xCBD5E1, false, 2300L),
            new EmoteDef("pushups", "Flessioni", "Serie rapida di piegamenti a terra", "custom", "RARA", "sport", 0x2DD4BF, true, 60000L),
            new EmoteDef("jumping_jacks", "Jumping Jacks", "Saltelli fitness coordinati", "custom", "COMUNE", "sport", 0x34D399, true, 60000L),
            new EmoteDef("t_pose", "T-Pose", "Dominazione assoluta immobile", "custom", "RARA", "star", 0xE879F9, true, 60000L),
            new EmoteDef("sit_chill", "Relax Seduto", "Seduto comodo in sospensione", "custom", "RARA", "chill", 0x818CF8, true, 60000L),
            new EmoteDef("sleep_nap", "Riposino", "Pisolino flottante ad occhi chiusi", "custom", "RARA", "chill", 0x64748B, true, 60000L),
            new EmoteDef("air_guitar", "Air Guitar", "Assolo rock scatenato", "balli", "EPICA", "hype", 0xF43F5E, true, 60000L),
            new EmoteDef("dj_scratch", "DJ Scratch", "Mix alla console con cuffie", "balli", "EPICA", "dance", 0x22D3EE, true, 60000L),
            new EmoteDef("boxing_shadow", "Shadow Box", "Combinazione jab e ganci rapidi", "custom", "RARA", "combat", 0xEF4444, true, 60000L),
            new EmoteDef("sword_flourish", "Scherma Pro", "Roteamento spada da maestro", "azioni", "EPICA", "combat", 0xC084FC, false, 2400L),
            new EmoteDef("arcane_charge", "Carica Arcana", "Concentrazione mana & levitazione", "custom", "LEGGENDARIA", "magic", 0x8B5CF6, true, 60000L),
            new EmoteDef("robot_dance", "Robot Dance", "Movimenti meccanici a scatti", "balli", "EPICA", "star", 0x06B6D4, true, 60000L),
            new EmoteDef("electro_shuffle", "Electro Shuffle", "Passo incrociato techno ad alta energia", "balli", "LEGGENDARIA", "dance", 0x22D3EE, true, 60000L),
            new EmoteDef("renegade", "Renegade", "Coreografia virale braccia & wave", "balli", "LEGGENDARIA", "dance", 0xF472B6, true, 60000L),
            new EmoteDef("hype_whip", "Hype Whip", "Slancio alternato con rimbalzo rapido", "balli", "EPICA", "hype", 0xFB923C, true, 60000L),
            new EmoteDef("get_sturdy", "Get Sturdy", "Bounce urbano ginocchia & braccia basse", "balli", "LEGGENDARIA", "sport", 0xA855F7, true, 60000L),
            new EmoteDef("waltz_spin", "Royal Spin", "Piroetta elegante a 360 gradi", "balli", "EPICA", "bow", 0xFACC15, true, 60000L),
            new EmoteDef("salsa_groove", "Salsa Groove", "Passi latini & oscillazione spalle", "balli", "RARA", "dance", 0xF43F5E, true, 60000L),
            new EmoteDef("robot_lock", "Cyber Pop-Lock", "Freeze meccanici e wave elettriche", "balli", "EPICA", "star", 0x38BDF8, true, 60000L),
            new EmoteDef("obsidian_throne", "Obsidian Throne", "Posa sovrana sospesa con braccia aperte", "azioni", "LEGGENDARIA", "levitate", 0xC084FC, true, 60000L),
            new EmoteDef("shuffle_glide", "Shuffle Glide", "Scivolata fluida laterale stile club", "balli", "EPICA", "sport", 0x34D399, true, 60000L),
            new EmoteDef("samba_wave", "Samba Wave", "Ritmo brasiliano fluido e festoso", "balli", "RARA", "hype", 0xFDE047, true, 60000L),
            new EmoteDef("billy_bounce", "Billy Bounce", "Mani dietro la testa & ginocchia alte", "balli", "LEGGENDARIA", "dance", 0xA855F7, true, 60000L),
            new EmoteDef("infinite_dab", "Infinite Dab", "Doppio dab rapidissimo alternato 0.9s", "balli", "EPICA", "dab", 0xFACC15, true, 60000L),
            new EmoteDef("gangnam_style", "Gangnam Style", "Passo a cavallo & mani incrociate", "balli", "LEGGENDARIA", "hype", 0x38BDF8, true, 60000L),
            new EmoteDef("hype_dance", "Hype", "Rimbalzo energico & spinte al petto", "balli", "EPICA", "hype", 0xF43F5E, true, 60000L),
            new EmoteDef("squat_kick", "Squat Kick", "Calci cosacchi rapidi in accosciata", "balli", "LEGGENDARIA", "sport", 0xEF4444, true, 60000L),
            new EmoteDef("naruto_run", "Naruto Run", "Corsa shinobi con braccia indietro", "custom", "LEGGENDARIA", "sport", 0x06B6D4, true, 60000L),
            new EmoteDef("head_spin", "Head Spin", "Rotazione continua invertita b-boy", "custom", "LEGGENDARIA", "flip", 0xC084FC, true, 60000L),
            new EmoteDef("laughing", "Laughing", "Risata incontrollabile piegato in due", "azioni", "RARA", "clap", 0xFB923C, true, 60000L),
            new EmoteDef("disco_fever", "Disco Fever", "Punta cielo e terra con fianchi groovy", "balli", "EPICA", "dance", 0xE879F9, true, 60000L),
            new EmoteDef("fresh_dance", "Fresh", "Groove spalle & oscillazione fluida", "balli", "EPICA", "dance", 0x34D399, true, 60000L),
            new EmoteDef("blow_kiss", "Blow Kiss", "Bacio inviato con elegante slancio", "azioni", "RARA", "wave", 0xF472B6, false, 2400L),
            new EmoteDef("make_it_rain", "Make It Rain", "Pioggia di banconote rapida", "azioni", "EPICA", "star", 0x10B981, true, 60000L)
    );

    private static volatile EmoteDef activeLocalEmote = null;
    private static volatile long localStartedAtMs = 0L;
    private static volatile long localFadeOutStartMs = 0L;
    private static volatile boolean cameraSwitched = false;
    private static CameraType savedCameraType = CameraType.FIRST_PERSON;
    private static double startX = 0.0;
    private static double startZ = 0.0;

    // Thread-safe GUI Hologram Doll Preview State (for ObsidianEmoteWheelScreen right panel)
    public static volatile boolean renderingGuiPreview = false;
    public static volatile String guiPreviewEmoteId = null;
    public static volatile long guiPreviewElapsedMs = 0L;

    private ObsidianEmoteController() {}

    public static EmoteDef findById(String id) {
        if (id == null || id.isBlank()) return null;
        String target = id.trim();
        for (EmoteDef def : EMOTES) {
            if (def.id.equalsIgnoreCase(target)) return def;
        }
        return null;
    }

    public static List<EmoteDef> getWheelEmotes() {
        List<String> preferred = ObsidianSocialClient.getLocalEmoteWheel();
        List<EmoteDef> result = new ArrayList<>(8);
        Set<String> seen = new LinkedHashSet<>();

        if (preferred != null) {
            for (String id : preferred) {
                EmoteDef def = findById(id);
                if (def != null && seen.add(def.id)) {
                    result.add(def);
                    if (result.size() == 8) return result;
                }
            }
        }
        for (String id : DEFAULT_WHEEL_IDS) {
            EmoteDef def = findById(id);
            if (def != null && seen.add(def.id)) {
                result.add(def);
                if (result.size() == 8) return result;
            }
        }
        for (EmoteDef def : EMOTES) {
            if (seen.add(def.id)) {
                result.add(def);
                if (result.size() == 8) break;
            }
        }
        return result;
    }

    public static EmoteDef getActiveLocalEmote() {
        return (activeLocalEmote != null && localFadeOutStartMs == 0L) ? activeLocalEmote : null;
    }

    public static float getActiveEmoteWeight(Player player) {
        if (player == null) return 0.0f;
        Minecraft mc = Minecraft.getInstance();
        long now = System.currentTimeMillis();
        if ((renderingGuiPreview || (mc != null && mc.gui != null && mc.gui.screen() instanceof ObsidianEmoteWheelScreen))
                && mc != null && player == mc.player && guiPreviewEmoteId != null) {
            return findById(guiPreviewEmoteId) != null ? 1.0f : 0.0f;
        }
        if (mc != null && player == mc.player) {
            if (activeLocalEmote == null) return 0.0f;
            long elapsed = Math.max(0L, now - localStartedAtMs);
            float inW = smoothstep(elapsed / 200.0f);
            float outW = 1.0f;
            if (localFadeOutStartMs > 0L) {
                outW = 1.0f - smoothstep((now - localFadeOutStartMs) / 230.0f);
            } else if (!activeLocalEmote.looping && elapsed > activeLocalEmote.durationMs - 240L) {
                outW = 1.0f - smoothstep((elapsed - (activeLocalEmote.durationMs - 240L)) / 240.0f);
            }
            return inW * outW;
        }
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
        if (peer == null || peer.emoteId == null || peer.emoteId.isBlank() || peer.emoteStartedAt <= 0L) return 0.0f;
        EmoteDef def = findById(peer.emoteId);
        if (def == null) return 0.0f;
        long elapsed = Math.max(0L, now - peer.emoteStartedAt);
        if (!def.looping && elapsed > def.durationMs) return 0.0f;
        float inW = smoothstep(elapsed / 200.0f);
        float outW = (!def.looping && elapsed > def.durationMs - 240L)
                ? 1.0f - smoothstep((elapsed - (def.durationMs - 240L)) / 240.0f)
                : 1.0f;
        return inW * outW;
    }

    public static void startEmote(String emoteId) {
        EmoteDef def = findById(emoteId);
        if (def == null) return;

        Minecraft mc = Minecraft.getInstance();
        long now = System.currentTimeMillis();
        activeLocalEmote = def;
        localStartedAtMs = now;
        localFadeOutStartMs = 0L;

        if (mc != null && mc.player != null) {
            startX = mc.player.getX();
            startZ = mc.player.getZ();
        }
        if (mc != null && mc.options != null && !ObsidianFreelookController.isActive() && !ObsidianFreecamController.isActive()) {
            if (!cameraSwitched) {
                savedCameraType = mc.options.getCameraType() != null ? mc.options.getCameraType() : CameraType.FIRST_PERSON;
                if (savedCameraType == CameraType.FIRST_PERSON) {
                    mc.options.setCameraType(CameraType.THIRD_PERSON_BACK);
                    cameraSwitched = true;
                }
            }
        }
        ObsidianSocialClient.sendTriggerEmoteAsync(def.id);
    }

    public static void stopLocalEmote(boolean smooth) {
        if (activeLocalEmote == null) {
            restoreCamera();
            return;
        }
        if (smooth && localFadeOutStartMs == 0L) {
            localFadeOutStartMs = System.currentTimeMillis();
            ObsidianSocialClient.sendTriggerEmoteAsync("");
            restoreCamera();
        } else if (!smooth) {
            activeLocalEmote = null;
            localFadeOutStartMs = 0L;
            ObsidianSocialClient.sendTriggerEmoteAsync("");
            restoreCamera();
        }
    }

    private static void restoreCamera() {
        if (!cameraSwitched) return;
        cameraSwitched = false;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.options != null && !ObsidianFreelookController.isActive() && !ObsidianFreecamController.isActive()) {
            mc.options.setCameraType(savedCameraType != null ? savedCameraType : CameraType.FIRST_PERSON);
        }
    }

    public static void tick() {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player == null || mc.level == null) {
            activeLocalEmote = null;
            localFadeOutStartMs = 0L;
            cameraSwitched = false;
            return;
        }
        if (activeLocalEmote == null) return;

        long now = System.currentTimeMillis();
        if (localFadeOutStartMs > 0L) {
            if (now - localFadeOutStartMs >= 240L) {
                activeLocalEmote = null;
                localFadeOutStartMs = 0L;
            }
            return;
        }

        long elapsed = now - localStartedAtMs;
        if (!activeLocalEmote.looping && elapsed >= activeLocalEmote.durationMs) {
            stopLocalEmote(true);
            return;
        }

        double moved = Math.hypot(mc.player.getX() - startX, mc.player.getZ() - startZ);
        boolean attacking = !ObsidianFreecamController.isActive()
                && mc.options != null && mc.options.keyAttack != null && mc.options.keyAttack.isDown();
        if (moved > 0.22 || attacking || mc.player.isShiftKeyDown()) {
            stopLocalEmote(true);
        }
    }

    private static float smoothstep(float t) {
        float c = Math.max(0.0f, Math.min(1.0f, t));
        return c * c * (3.0f - 2.0f * c);
    }

    /**
     * Exact Rz * Ry * Rx local point transform matching Minecraft ModelPart rotation order,
     * pinning shoulders & hips seamlessly onto the torso regardless of lean/tilt/spin!
     */
    private static void rotateTorsoLocal(
            float lx, float ly, float lz,
            float rx, float ry, float rz,
            float[] out
    ) {
        float cx = (float) Math.cos(rx), sx = (float) Math.sin(rx);
        float y1 = ly * cx - lz * sx;
        float z1 = ly * sx + lz * cx;
        float x1 = lx;

        float cy = (float) Math.cos(ry), sy = (float) Math.sin(ry);
        float x2 = x1 * cy + z1 * sy;
        float z2 = -x1 * sy + z1 * cy;
        float y2 = y1;

        float cz = (float) Math.cos(rz), sz = (float) Math.sin(rz);
        out[0] = x2 * cz - y2 * sz;
        out[1] = x2 * sz + y2 * cz;
        out[2] = z2;
    }

    /**
     * Shared rig solver used by both Emotes and Animation Packs. Ensures legs and arms stay
     * physically attached to the rotated torso waist & shoulders at all crouch/lean/kick poses.
     */
    public static void applyConnectedHumanoidRig(
            ModelPart head, ModelPart body,
            ModelPart rightArm, ModelPart leftArm,
            ModelPart rightLeg, ModelPart leftLeg,
            float headX, float headY, float headZ,
            float bodyX, float bodyY, float bodyZ,
            float hipShiftX, float offY,
            float rArmX, float rArmY, float rArmZ,
            float lArmX, float lArmY, float lArmZ,
            float rLegX, float rLegY, float rLegZ,
            float lLegX, float lLegY, float lLegZ,
            float weight,
            boolean preserveItemArms
    ) {
        float[] pt = new float[3];
        float pivotBaseY = body.y;

        // Head follows neck (hipShiftX, pivotBaseY + offY, 0)
        head.x = lerp(head.x, hipShiftX, weight);
        head.y = lerp(head.y, pivotBaseY + offY, weight);
        head.z = lerp(head.z, 0.0f, weight);
        head.xRot = lerp(head.xRot, headX, weight);
        head.yRot = lerp(head.yRot, headY, weight);
        head.zRot = lerp(head.zRot, headZ, weight);

        // Torso
        body.x = lerp(body.x, hipShiftX, weight);
        body.y = lerp(body.y, pivotBaseY + offY, weight);
        body.z = lerp(body.z, 0.0f, weight);
        body.xRot = lerp(body.xRot, bodyX, weight);
        body.yRot = lerp(body.yRot, bodyY, weight);
        body.zRot = lerp(body.zRot, bodyZ, weight);

        // Shoulders pinned cleanly to upper torso
        rotateTorsoLocal(-5.0f, 2.0f, 0.0f, bodyX * 0.65f, bodyY, bodyZ * 0.65f, pt);
        rightArm.x = lerp(rightArm.x, hipShiftX + pt[0], weight);
        rightArm.y = lerp(rightArm.y, pivotBaseY + offY + pt[1], weight);
        rightArm.z = lerp(rightArm.z, pt[2], weight);

        rotateTorsoLocal(5.0f, 2.0f, 0.0f, bodyX * 0.65f, bodyY, bodyZ * 0.65f, pt);
        leftArm.x = lerp(leftArm.x, hipShiftX + pt[0], weight);
        leftArm.y = lerp(leftArm.y, pivotBaseY + offY + pt[1], weight);
        leftArm.z = lerp(leftArm.z, pt[2], weight);

        if (!preserveItemArms) {
            rightArm.xRot = lerp(rightArm.xRot, rArmX, weight);
            rightArm.yRot = lerp(rightArm.yRot, rArmY, weight);
            rightArm.zRot = lerp(rightArm.zRot, rArmZ, weight);
            leftArm.xRot = lerp(leftArm.xRot, lArmX, weight);
            leftArm.yRot = lerp(leftArm.yRot, lArmY, weight);
            leftArm.zRot = lerp(leftArm.zRot, lArmZ, weight);
        }

        // Hips pinned cleanly to lower torso (12.0 units below neck pivot!)
        rotateTorsoLocal(-1.9f, 12.0f, 0.0f, bodyX, bodyY, bodyZ, pt);
        rightLeg.x = lerp(rightLeg.x, hipShiftX + pt[0], weight);
        rightLeg.y = lerp(rightLeg.y, pivotBaseY + offY + pt[1], weight);
        rightLeg.z = lerp(rightLeg.z, pt[2], weight);
        rightLeg.xRot = lerp(rightLeg.xRot, rLegX, weight);
        rightLeg.yRot = lerp(rightLeg.yRot, rLegY, weight);
        rightLeg.zRot = lerp(rightLeg.zRot, rLegZ, weight);

        rotateTorsoLocal(1.9f, 12.0f, 0.0f, bodyX, bodyY, bodyZ, pt);
        leftLeg.x = lerp(leftLeg.x, hipShiftX + pt[0], weight);
        leftLeg.y = lerp(leftLeg.y, pivotBaseY + offY + pt[1], weight);
        leftLeg.z = lerp(leftLeg.z, pt[2], weight);
        leftLeg.xRot = lerp(leftLeg.xRot, lLegX, weight);
        leftLeg.yRot = lerp(leftLeg.yRot, lLegY, weight);
        leftLeg.zRot = lerp(leftLeg.zRot, lLegZ, weight);
    }

    public static void applyEmoteToModel(
            Player player,
            ModelPart head,
            ModelPart body,
            ModelPart rightArm,
            ModelPart leftArm,
            ModelPart rightLeg,
            ModelPart leftLeg
    ) {
        if (player == null) return;
        Minecraft mc = Minecraft.getInstance();
        long now = System.currentTimeMillis();

        EmoteDef emote = null;
        long elapsedMs = 0L;
        float weight = 0.0f;

        if ((renderingGuiPreview || (mc != null && mc.gui != null && mc.gui.screen() instanceof ObsidianEmoteWheelScreen))
                && mc != null && player == mc.player && guiPreviewEmoteId != null) {
            emote = findById(guiPreviewEmoteId);
            if (emote == null) return;
            elapsedMs = guiPreviewElapsedMs;
            weight = 1.0f;
        } else if (mc != null && player == mc.player) {
            emote = activeLocalEmote;
            if (emote == null) return;
            elapsedMs = Math.max(0L, now - localStartedAtMs);
            float inW = smoothstep(elapsedMs / 200.0f);
            float outW = 1.0f;
            if (localFadeOutStartMs > 0L) {
                outW = 1.0f - smoothstep((now - localFadeOutStartMs) / 230.0f);
            } else if (!emote.looping && elapsedMs > emote.durationMs - 240L) {
                outW = 1.0f - smoothstep((elapsedMs - (emote.durationMs - 240L)) / 240.0f);
            }
            weight = inW * outW;
        } else {
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
            if (peer == null || peer.emoteId == null || peer.emoteId.isBlank() || peer.emoteStartedAt <= 0L) return;
            emote = findById(peer.emoteId);
            if (emote == null) return;
            elapsedMs = Math.max(0L, now - peer.emoteStartedAt);
            if (!emote.looping && elapsedMs > emote.durationMs) return;
            float inW = smoothstep(elapsedMs / 200.0f);
            float outW = (!emote.looping && elapsedMs > emote.durationMs - 240L)
                    ? 1.0f - smoothstep((elapsedMs - (emote.durationMs - 240L)) / 240.0f)
                    : 1.0f;
            weight = inW * outW;
        }

        if (weight <= 0.01f) return;
        float sec = elapsedMs / 1000.0f;

        float headX = 0f, headY = 0f, headZ = 0f;
        float bodyX = 0f, bodyY = 0f, bodyZ = 0f, hipShiftX = 0f, bodyOffY = 0f;
        float rArmX = 0f, rArmY = 0f, rArmZ = 0f;
        float lArmX = 0f, lArmY = 0f, lArmZ = 0f;
        float rLegX = 0f, rLegY = 0f, rLegZ = 0f;
        float lLegX = 0f, lLegY = 0f, lLegZ = 0f;

        switch (emote.id) {
            case "take_the_l" -> {
                // Exact Lunar Client 0.8s L Dance loop (0.4s per crisp half-beat)
                float omega = (float) (sec * (Math.PI / 0.4));
                float step = (float) Math.sin(omega);
                float absStep = Math.abs(step);
                float hop = (float) Math.pow(absStep, 0.72);
                float kickR = (float) Math.pow(Math.max(0.0f, step), 1.05);
                float kickL = (float) Math.pow(Math.max(0.0f, -step), 1.05);

                bodyOffY = -hop * 2.55f;
                hipShiftX = -step * 1.1f;
                bodyX = -0.10f - hop * 0.04f;
                bodyZ = -step * 0.19f;
                bodyY = step * 0.12f;

                // Upright head with subtle counter-tilt
                headX = -0.05f + hop * 0.08f;
                headY = -step * 0.12f;
                headZ = step * 0.16f;

                // Right arm locked sharply at forehead in L salute
                rArmX = -2.28f;
                rArmY = -0.35f;
                rArmZ = 0.62f - bodyZ * 0.25f;

                // Left arm bent cleanly across lower chest/hip
                lArmX = -0.68f - hop * 0.06f;
                lArmY = 0.42f;
                lArmZ = -0.78f;

                // Snappy alternating high side-kicks synced to every 0.4s hop
                rLegX = -kickR * 1.18f + kickL * 0.22f;
                rLegY = kickR * 0.28f;
                rLegZ = 0.14f + kickR * 0.42f;

                lLegX = -kickL * 1.18f + kickR * 0.22f;
                lLegY = -kickL * 0.28f;
                lLegZ = -0.14f - kickL * 0.42f;
            }
            case "floss" -> {
                // Continuous unbroken figure-8 pendulum (~156 BPM, zero discontinuities forever)
                float omega = sec * 8.2f;
                float hip = (float) Math.sin(omega);
                float weave = (float) Math.cos(omega); // +1 front pass, 0 at hip sides, -1 back pass

                hipShiftX = hip * 1.55f;
                bodyOffY = 0.55f - Math.abs(hip) * 0.55f;
                bodyX = 0.04f * weave;
                bodyY = -hip * 0.16f;
                bodyZ = hip * 0.22f;

                // Cool deadpan steady head counter-stabilizing torso sway & twist
                headX = -0.04f * weave;
                headY = hip * 0.14f;
                headZ = -hip * 0.14f;

                // Both straight arms sweep cleanly in counter-phase to hips, gliding smoothly front <-> back around waist
                float sweep = -hip * 0.88f;
                float depth = -0.48f * weave;
                rArmX = depth - 0.08f * hip;
                lArmX = depth + 0.08f * hip;
                rArmY = -0.12f * weave;
                lArmY = 0.12f * weave;
                rArmZ = 0.16f + sweep;
                lArmZ = -0.16f + sweep;

                // Wide grounded stance compensating smoothly for hip slide
                rLegX = 0.07f * weave;
                lLegX = -0.07f * weave;
                rLegZ = 0.16f - hip * 0.20f;
                lLegZ = -0.16f - hip * 0.20f;
            }
            case "wave" -> {
                float wv = (float) Math.sin(sec * 8.5f);
                rArmX = -2.45f;
                rArmZ = 0.25f + wv * 0.38f;
                lArmX = 0.08f;
                lArmZ = -0.14f;
                headZ = -0.14f + wv * 0.06f;
                headY = 0.12f;
                bodyZ = -0.06f;
            }
            case "victory_dance" -> {
                float beat = (float) Math.sin(sec * 7.2f);
                float bounce = Math.abs(beat);
                bodyOffY = -bounce * 1.4f;
                bodyZ = (float) Math.sin(sec * 3.6f) * 0.14f;
                headX = -0.15f + beat * 0.12f;
                headZ = bodyZ * 0.8f;
                rArmX = -1.9f + beat * 0.65f;
                rArmZ = 0.55f + (float) Math.cos(sec * 7.2f) * 0.25f;
                lArmX = -1.9f - beat * 0.65f;
                lArmZ = -0.55f - (float) Math.cos(sec * 7.2f) * 0.25f;
                rLegX = beat * 0.35f;
                lLegX = -beat * 0.35f;
                rLegZ = 0.12f;
                lLegZ = -0.12f;
            }
            case "backflip" -> {
                float p = Math.min(1.0f, (sec % 1.4f) / 1.4f);
                if (p < 0.18f) {
                    float crouch = smoothstep(p / 0.18f);
                    bodyX = 0.35f * crouch;
                    bodyOffY = 2.2f * crouch;
                    rArmX = 0.8f * crouch;
                    lArmX = 0.8f * crouch;
                    rLegX = -0.45f * crouch;
                    lLegX = -0.45f * crouch;
                } else if (p < 0.85f) {
                    float airP = (p - 0.18f) / 0.67f;
                    float arc = (float) Math.sin(airP * Math.PI);
                    float spin = -airP * (float) (Math.PI * 2.0);
                    bodyOffY = -arc * 8.5f;
                    bodyX = spin;
                    headX = spin;
                    rArmX = -1.15f + spin;
                    lArmX = -1.15f + spin;
                    rLegX = -0.85f + spin;
                    lLegX = -0.85f + spin;
                } else {
                    float land = 1.0f - smoothstep((p - 0.85f) / 0.15f);
                    bodyX = 0.22f * land;
                    bodyOffY = 1.4f * land;
                }
            }
            case "frontflip" -> {
                float p = Math.min(1.0f, (sec % 1.35f) / 1.35f);
                if (p < 0.18f) {
                    float crouch = smoothstep(p / 0.18f);
                    bodyX = 0.38f * crouch;
                    bodyOffY = 2.0f * crouch;
                    rArmX = -0.8f * crouch;
                    lArmX = -0.8f * crouch;
                } else if (p < 0.86f) {
                    float airP = (p - 0.18f) / 0.68f;
                    float arc = (float) Math.sin(airP * Math.PI);
                    float spin = airP * (float) (Math.PI * 2.0);
                    bodyOffY = -arc * 8.2f;
                    bodyX = spin;
                    headX = spin;
                    rArmX = -0.95f + spin;
                    lArmX = -0.95f + spin;
                    rLegX = -0.95f + spin;
                    lLegX = -0.95f + spin;
                } else {
                    float land = 1.0f - smoothstep((p - 0.86f) / 0.14f);
                    bodyOffY = 1.3f * land;
                }
            }
            case "dab" -> {
                headX = 0.45f;
                headY = 0.42f;
                headZ = -0.25f;
                bodyY = 0.25f;
                bodyZ = -0.12f;
                rArmX = -1.25f;
                rArmY = 0.85f;
                rArmZ = -0.35f;
                lArmX = -1.95f;
                lArmY = -0.35f;
                lArmZ = -1.25f;
                rLegX = 0.15f;
                lLegX = -0.18f;
            }
            case "griddy" -> {
                float walk = (float) Math.sin(sec * 8.0f);
                float stepBounce = Math.abs(walk);
                float armCycle = (float) Math.sin(sec * 4.0f);
                bodyOffY = -stepBounce * 1.5f;
                bodyX = 0.20f;
                bodyZ = walk * 0.08f;
                headX = 0.12f + stepBounce * 0.12f;
                headZ = -walk * 0.08f;
                rArmX = armCycle > 0 ? -1.45f : 0.75f;
                rArmZ = armCycle > 0 ? 0.45f : 0.25f;
                lArmX = armCycle > 0 ? 0.75f : -1.45f;
                lArmZ = armCycle > 0 ? -0.25f : -0.45f;
                rLegX = walk * 0.78f;
                lLegX = -walk * 0.78f;
            }
            case "orange_justice" -> {
                float p = sec * 8.6f;
                float armSwing = (float) Math.sin(p);
                float knee = Math.abs((float) Math.cos(p * 0.5f));
                bodyOffY = knee * 1.6f;
                bodyX = 0.16f;
                bodyZ = (float) Math.sin(p * 0.5f) * 0.14f;
                rArmX = -1.15f + armSwing * 0.95f;
                rArmY = armSwing > 0 ? -0.65f : 0.35f;
                rArmZ = 0.40f;
                lArmX = -1.15f - armSwing * 0.95f;
                lArmY = armSwing > 0 ? -0.35f : 0.65f;
                lArmZ = -0.40f;
                rLegX = -knee * 0.42f;
                lLegX = knee * 0.38f;
                rLegZ = 0.22f;
                lLegZ = -0.22f;
            }
            case "default_dance" -> {
                float beat = sec * 6.5f;
                float s = (float) Math.sin(beat);
                float clap = Math.max(0f, (float) Math.cos(beat * 2.0f));
                bodyOffY = -Math.abs(s) * 1.1f;
                bodyY = s * 0.25f;
                rArmX = -1.25f + clap * 0.2f;
                rArmY = -0.48f - clap * 0.3f;
                rArmZ = 0.45f;
                lArmX = -1.25f + clap * 0.2f;
                lArmY = 0.48f + clap * 0.3f;
                lArmZ = -0.45f;
                rLegX = s * 0.42f;
                lLegX = -s * 0.42f;
            }
            case "moonwalk" -> {
                float gl = (float) Math.sin(sec * 5.2f);
                bodyOffY = Math.abs(gl) * 0.8f;
                bodyX = -0.14f;
                headX = 0.22f;
                rArmX = gl * 0.55f;
                lArmX = -gl * 0.55f;
                rLegX = -gl * 0.72f;
                lLegX = gl * 0.72f;
            }
            case "breakdance" -> {
                float spin = sec * 5.2f;
                bodyY = spin;
                bodyX = 0.35f;
                headY = spin;
                rArmX = -1.55f + (float) Math.sin(spin) * 0.6f;
                rArmZ = 0.95f;
                lArmX = -1.55f - (float) Math.sin(spin) * 0.6f;
                lArmZ = -0.95f;
                rLegX = (float) Math.sin(sec * 8.0f) * 0.65f;
                lLegX = -(float) Math.sin(sec * 8.0f) * 0.65f;
                rLegZ = 0.25f;
                lLegZ = -0.25f;
            }
            case "meditate" -> {
                float hover = (float) Math.sin(sec * 2.4f) * 1.4f;
                bodyOffY = -4.2f + hover;
                headX = -0.18f + (float) Math.sin(sec * 1.2f) * 0.06f;
                rArmX = -1.05f;
                rArmY = -0.52f;
                rArmZ = -0.18f;
                lArmX = -1.05f;
                lArmY = 0.52f;
                lArmZ = 0.18f;
                rLegX = -1.05f;
                rLegZ = 0.65f;
                lLegX = -1.05f;
                lLegZ = -0.65f;
            }
            case "bow" -> {
                float p = (float) Math.sin(Math.min(1.0f, (sec % 2.4f) / 2.2f) * Math.PI);
                bodyX = 0.58f * p;
                headX = 0.42f * p;
                rArmX = -0.95f * p;
                rArmY = -0.75f * p;
                lArmX = 0.38f * p;
                lArmZ = -0.25f * p;
            }
            case "hype_clap" -> {
                float clap = (float) Math.abs(Math.sin(sec * 9.5f));
                float bounce = (float) Math.sin(sec * 4.75f);
                bodyZ = bounce * 0.09f;
                bodyOffY = -clap * 0.85f;
                headX = -0.12f + clap * 0.14f;
                rArmX = -1.18f;
                rArmY = -0.58f + clap * 0.34f;
                lArmX = -1.18f;
                lArmY = 0.58f - clap * 0.34f;
            }
            case "salute" -> {
                float snap = smoothstep(Math.min(1.0f, sec * 4.0f));
                headX = -0.08f * snap;
                rArmX = -2.25f * snap;
                rArmY = -0.45f * snap;
                rArmZ = 0.18f * snap;
                lArmZ = -0.12f * snap;
            }
            case "facepalm" -> {
                float p = smoothstep(Math.min(1.0f, sec * 3.5f));
                headX = 0.36f * p;
                headZ = -0.12f * p;
                rArmX = -2.05f * p;
                rArmY = -0.42f * p;
                lArmZ = -0.16f;
            }
            case "shrug" -> {
                float w = (float) Math.sin(Math.min(1.0f, (sec % 2.3f) / 2.1f) * Math.PI);
                headZ = 0.24f * w;
                headX = -0.10f * w;
                rArmX = -0.68f * w;
                rArmZ = 0.85f * w;
                lArmX = -0.68f * w;
                lArmZ = -0.85f * w;
            }
            case "pushups" -> {
                float rep = 0.5f + 0.5f * (float) Math.sin(sec * 5.4f);
                bodyOffY = 7.5f + rep * 2.8f;
                bodyX = 1.28f;
                headX = -0.55f;
                rArmX = -1.35f - rep * 0.45f;
                rArmZ = 0.30f;
                lArmX = -1.35f - rep * 0.45f;
                lArmZ = -0.30f;
                rLegX = 1.25f;
                lLegX = 1.25f;
            }
            case "jumping_jacks" -> {
                float j = 0.5f + 0.5f * (float) Math.sin(sec * 7.5f);
                bodyOffY = -j * 3.2f;
                rArmZ = 0.15f + j * 2.35f;
                lArmZ = -0.15f - j * 2.35f;
                rLegZ = j * 0.48f;
                lLegZ = -j * 0.48f;
            }
            case "t_pose" -> {
                rArmZ = 1.54f;
                lArmZ = -1.54f;
                headX = -0.05f;
            }
            case "sit_chill" -> {
                bodyOffY = 6.0f + (float) Math.sin(sec * 2.0f) * 0.25f;
                headX = (float) Math.sin(sec * 1.4f) * 0.08f;
                rArmX = -0.48f;
                rArmZ = 0.25f;
                lArmX = -0.48f;
                lArmZ = -0.25f;
                rLegX = -1.42f;
                lLegX = -1.42f;
                rLegZ = 0.16f;
                lLegZ = -0.16f;
            }
            case "sleep_nap" -> {
                float br = (float) Math.sin(sec * 2.1f) * 0.04f;
                bodyOffY = 10.0f;
                bodyX = 1.48f;
                headX = 0.15f + br;
                headZ = 0.28f;
                rArmX = -0.55f;
                rArmZ = 0.25f;
                lArmX = -0.35f;
                lArmZ = -0.25f;
                rLegX = 1.45f;
                lLegX = 1.45f;
            }
            case "air_guitar" -> {
                float strum = (float) Math.sin(sec * 14.0f);
                float rock = (float) Math.sin(sec * 4.5f);
                bodyZ = rock * 0.15f;
                bodyX = -0.12f;
                headX = rock * 0.28f;
                rArmX = -0.95f + strum * 0.45f;
                rArmY = -0.35f;
                lArmX = -1.35f;
                lArmY = 0.65f;
                lArmZ = -0.42f;
                rLegZ = 0.22f;
                lLegZ = -0.22f;
            }
            case "dj_scratch" -> {
                float scr = (float) Math.sin(sec * 12.0f);
                float bob = Math.abs((float) Math.sin(sec * 6.0f));
                bodyOffY = -bob * 0.8f;
                headZ = 0.25f;
                headX = bob * 0.18f;
                lArmX = -1.55f;
                lArmY = 0.55f;
                rArmX = -0.95f + scr * 0.28f;
                rArmY = -0.25f + scr * 0.32f;
            }
            case "boxing_shadow" -> {
                float punch = (float) Math.sin(sec * 11.0f);
                bodyY = punch * 0.35f;
                bodyX = 0.12f;
                rArmX = -1.55f - Math.max(0f, punch) * 0.45f;
                rArmZ = 0.15f;
                lArmX = -1.55f - Math.max(0f, -punch) * 0.45f;
                lArmZ = -0.15f;
                rLegX = 0.24f;
                lLegX = -0.24f;
            }
            case "sword_flourish" -> {
                float p = Math.min(1.0f, (sec % 2.4f) / 2.2f);
                bodyY = p * (float) (Math.PI * 2.0);
                headY = bodyY;
                rArmX = -1.85f + (float) Math.sin(p * Math.PI * 4.0) * 0.75f;
                rArmZ = 0.55f;
                lArmX = 0.35f;
                lArmZ = -0.45f;
            }
            case "arcane_charge" -> {
                float pulse = (float) Math.sin(sec * 5.0f);
                bodyOffY = -2.8f + pulse * 0.9f;
                headX = -0.28f;
                rArmX = -1.95f + pulse * 0.12f;
                rArmZ = 0.52f;
                lArmX = -1.95f - pulse * 0.12f;
                lArmZ = -0.52f;
                rLegX = 0.14f;
                lLegX = 0.22f;
            }
            case "robot_dance" -> {
                float step = (float) Math.floor(sec * 3.5f);
                float ph = step * 1.7f;
                headY = (float) Math.sin(ph) * 0.45f;
                bodyY = (float) Math.cos(ph) * 0.22f;
                rArmX = ((int) step % 2 == 0) ? -1.57f : -0.45f;
                rArmZ = 0.25f;
                lArmX = ((int) step % 2 == 1) ? -1.57f : -0.45f;
                lArmZ = -0.25f;
            }
            case "cheer_jump" -> {
                float jmp = Math.abs((float) Math.sin(sec * 5.8f));
                bodyOffY = -jmp * 4.5f;
                headX = -0.22f;
                rArmX = -2.75f + (float) Math.sin(sec * 11.6f) * 0.25f;
                lArmX = -2.75f - (float) Math.sin(sec * 11.6f) * 0.25f;
                rArmZ = 0.35f;
                lArmZ = -0.35f;
                rLegX = jmp * 0.32f;
                lLegX = jmp * 0.32f;
            }
            case "electro_shuffle" -> {
                float s = (float) Math.sin(sec * 8.2f);
                float c = (float) Math.cos(sec * 8.2f);
                bodyOffY = Math.abs(c) * 1.4f;
                bodyY = s * 0.22f;
                rArmX = -0.65f + s * 0.85f;
                lArmX = -0.65f - s * 0.85f;
                rArmZ = 0.45f + c * 0.25f;
                lArmZ = -0.45f - c * 0.25f;
                rLegX = s * 0.62f;
                lLegX = -s * 0.62f;
                rLegZ = Math.max(0f, c) * 0.22f;
                lLegZ = -Math.max(0f, -c) * 0.22f;
            }
            case "renegade" -> {
                float beat = (float) Math.sin(sec * 7.0f);
                float alt = (float) Math.cos(sec * 14.0f);
                bodyOffY = Math.abs(beat) * 0.9f;
                headZ = beat * 0.14f;
                rArmX = -1.65f + beat * 0.55f;
                lArmX = -1.25f - beat * 0.65f;
                rArmZ = 0.35f + alt * 0.35f;
                lArmZ = -0.35f - alt * 0.35f;
                rLegX = beat * 0.28f;
                lLegX = -beat * 0.28f;
            }
            case "hype_whip" -> {
                float s = (float) Math.sin(sec * 6.8f);
                float bounce = Math.abs(s);
                bodyOffY = -bounce * 2.2f;
                bodyX = 0.12f;
                rArmX = -1.45f + s * 1.1f;
                lArmX = -1.45f - s * 1.1f;
                rArmZ = 0.52f;
                lArmZ = -0.52f;
                rLegX = bounce * 0.48f;
                lLegX = -bounce * 0.25f;
            }
            case "get_sturdy" -> {
                float s = (float) Math.sin(sec * 7.4f);
                float c = Math.abs((float) Math.cos(sec * 7.4f));
                bodyOffY = 1.6f * c;
                bodyX = 0.22f;
                headX = -0.18f;
                rArmX = -0.85f + s * 0.72f;
                lArmX = -0.85f - s * 0.72f;
                rArmZ = 0.25f;
                lArmZ = -0.25f;
                rLegX = -0.32f * c + s * 0.45f;
                lLegX = -0.32f * c - s * 0.45f;
            }
            case "waltz_spin" -> {
                bodyY = sec * 3.1f;
                bodyOffY = -Math.abs((float) Math.sin(sec * 3.1f)) * 1.1f;
                rArmX = -1.25f;
                lArmX = -1.25f;
                rArmZ = 0.78f;
                lArmZ = -0.78f;
                rLegX = (float) Math.sin(sec * 3.1f) * 0.28f;
                lLegX = -(float) Math.sin(sec * 3.1f) * 0.28f;
            }
            case "salsa_groove" -> {
                float s = (float) Math.sin(sec * 6.4f);
                float c = (float) Math.cos(sec * 6.4f);
                bodyY = s * 0.34f;
                bodyZ = c * 0.12f;
                headY = -s * 0.22f;
                rArmX = -1.05f + c * 0.32f;
                lArmX = -1.05f - c * 0.32f;
                rArmZ = 0.55f + s * 0.22f;
                lArmZ = -0.55f + s * 0.22f;
                rLegX = s * 0.35f;
                lLegX = -s * 0.35f;
            }
            case "robot_lock" -> {
                float stepped = (float) Math.floor(sec * 3.5f);
                int idx = ((int) stepped) % 4;
                rArmX = idx == 0 ? -1.57f : (idx == 1 ? -0.45f : (idx == 2 ? -2.2f : -0.95f));
                lArmX = idx == 0 ? -0.45f : (idx == 1 ? -1.57f : (idx == 2 ? -0.95f : -2.2f));
                rArmZ = idx % 2 == 0 ? 0.55f : 0.12f;
                lArmZ = idx % 2 == 0 ? -0.12f : -0.55f;
                headY = idx == 1 ? 0.32f : (idx == 3 ? -0.32f : 0.0f);
                bodyY = idx == 2 ? 0.18f : -0.10f;
            }
            case "obsidian_throne" -> {
                float f = (float) Math.sin(sec * 2.2f);
                bodyOffY = -4.2f + f * 1.1f;
                headX = -0.16f;
                rArmX = -0.52f + f * 0.08f;
                lArmX = -0.52f + f * 0.08f;
                rArmZ = 0.85f;
                lArmZ = -0.85f;
                rLegX = -0.45f;
                lLegX = -0.18f;
            }
            case "shuffle_glide" -> {
                float s = (float) Math.sin(sec * 5.8f);
                float c = (float) Math.cos(sec * 5.8f);
                bodyZ = s * 0.14f;
                bodyY = c * 0.18f;
                rArmX = -0.35f + c * 0.65f;
                lArmX = -0.35f - c * 0.65f;
                rArmZ = 0.35f;
                lArmZ = -0.35f;
                rLegX = s * 0.52f;
                lLegX = -s * 0.52f;
            }
            case "samba_wave" -> {
                float s = (float) Math.sin(sec * 9.0f);
                float c = (float) Math.cos(sec * 9.0f);
                bodyOffY = Math.abs(s) * 1.0f;
                bodyY = s * 0.25f;
                rArmX = -2.05f + c * 0.35f;
                lArmX = -2.05f - c * 0.35f;
                rArmZ = 0.65f + s * 0.25f;
                lArmZ = -0.65f + s * 0.25f;
                rLegX = s * 0.42f;
                lLegX = -s * 0.42f;
            }
            case "billy_bounce" -> {
                float b = (float) Math.sin(sec * 7.8f);
                float k = Math.abs(b);
                bodyOffY = -k * 1.85f;
                bodyZ = b * 0.16f;
                headZ = -b * 0.14f;
                rArmX = -2.35f;
                rArmZ = 0.72f;
                lArmX = -2.35f;
                lArmZ = -0.72f;
                rLegX = -Math.max(0f, b) * 0.92f;
                lLegX = -Math.max(0f, -b) * 0.92f;
            }
            case "infinite_dab" -> {
                float cyc = (float) Math.sin(sec * (Math.PI / 0.45));
                boolean right = cyc >= 0f;
                bodyY = right ? 0.32f : -0.32f;
                headX = 0.48f;
                headY = right ? 0.52f : -0.52f;
                rArmX = right ? -1.45f : -2.05f;
                rArmZ = right ? -0.45f : 1.15f;
                lArmX = right ? -2.05f : -1.45f;
                lArmZ = right ? -1.15f : 0.45f;
                rLegZ = 0.18f;
                lLegZ = -0.18f;
            }
            case "gangnam_style" -> {
                float hop = Math.abs((float) Math.sin(sec * (Math.PI / 0.45)));
                float pump = (float) Math.sin(sec * (Math.PI / 0.225));
                bodyOffY = -hop * 2.1f;
                bodyX = 0.12f;
                rArmX = -1.15f + pump * 0.25f;
                rArmY = -0.72f;
                lArmX = -1.05f + pump * 0.25f;
                lArmY = 0.72f;
                rLegZ = 0.34f;
                lLegZ = -0.34f;
                rLegX = -0.28f * hop;
                lLegX = -0.28f * hop;
            }
            case "hype_dance" -> {
                float b = (float) Math.sin(sec * 8.4f);
                bodyOffY = -Math.abs(b) * 2.0f;
                bodyX = 0.22f;
                headX = -0.15f;
                rArmX = -1.25f + b * 0.65f;
                rArmY = -0.52f;
                lArmX = -1.25f - b * 0.65f;
                lArmY = 0.52f;
                rLegX = -Math.max(0f, b) * 0.95f;
                lLegX = -Math.max(0f, -b) * 0.95f;
            }
            case "squat_kick" -> {
                float k = (float) Math.sin(sec * 9.0f);
                bodyOffY = 6.2f - Math.abs(k) * 0.8f;
                bodyX = 0.18f;
                rArmZ = 1.15f;
                lArmZ = -1.15f;
                rArmX = -0.45f;
                lArmX = -0.45f;
                rLegX = -Math.max(0f, k) * 1.48f - 0.32f;
                lLegX = -Math.max(0f, -k) * 1.48f - 0.32f;
            }
            case "naruto_run" -> {
                float stride = (float) Math.sin(sec * 13.0f);
                bodyOffY = -Math.abs(stride) * 0.9f;
                bodyX = 0.62f;
                headX = -0.52f;
                rArmX = 1.28f + stride * 0.10f;
                lArmX = 1.28f - stride * 0.10f;
                rArmZ = 0.22f;
                lArmZ = -0.22f;
                rLegX = stride * 1.15f;
                lLegX = -stride * 1.15f;
            }
            case "head_spin" -> {
                float spin = sec * 8.2f;
                bodyOffY = 12.0f;
                bodyX = (float) Math.PI;
                headX = (float) Math.PI;
                bodyY = spin;
                headY = spin;
                rArmZ = 0.95f;
                lArmZ = -0.95f;
                rLegZ = 0.62f;
                lLegZ = -0.62f;
            }
            case "laughing" -> {
                float chuckle = (float) Math.sin(sec * 12.0f);
                bodyX = 0.52f + chuckle * 0.18f;
                headX = 0.36f - chuckle * 0.18f;
                bodyOffY = 1.8f + Math.abs(chuckle) * 0.65f;
                rArmX = -0.95f;
                rArmY = -0.45f;
                lArmX = -0.95f;
                lArmY = 0.45f;
            }
            case "disco_fever" -> {
                float s = (float) Math.sin(sec * 5.2f);
                boolean highR = s >= 0f;
                bodyZ = s * 0.18f;
                bodyY = s * 0.25f;
                rArmX = highR ? -2.65f : -0.35f;
                rArmZ = highR ? 0.55f : 0.22f;
                lArmX = highR ? -0.35f : -2.65f;
                lArmZ = highR ? -0.22f : -0.55f;
                rLegZ = 0.20f;
                lLegZ = -0.20f;
            }
            case "fresh_dance" -> {
                float s = (float) Math.sin(sec * 6.6f);
                bodyOffY = -Math.abs(s) * 1.4f;
                bodyZ = s * 0.16f;
                headZ = -s * 0.14f;
                rArmX = -0.82f + s * 0.55f;
                rArmZ = 0.48f;
                lArmX = -0.82f - s * 0.55f;
                lArmZ = -0.48f;
                rLegX = s * 0.34f;
                lLegX = -s * 0.34f;
            }
            case "blow_kiss" -> {
                float p = Math.min(1.0f, (sec % 2.4f) / 1.4f);
                bodyX = p * 0.18f;
                rArmX = p < 0.45f ? -2.18f : -1.55f;
                rArmY = p < 0.45f ? -0.38f : 0.05f;
                lArmZ = -0.22f;
            }
            case "make_it_rain" -> {
                float flick = (float) Math.sin(sec * 11.5f);
                lArmX = -1.15f;
                lArmY = 0.28f;
                rArmX = -1.35f + flick * 0.42f;
                rArmY = -0.15f;
                bodyY = flick * 0.08f;
            }
        }

        applyConnectedHumanoidRig(
                head, body, rightArm, leftArm, rightLeg, leftLeg,
                headX, headY, headZ,
                bodyX, bodyY, bodyZ,
                hipShiftX, bodyOffY,
                rArmX, rArmY, rArmZ,
                lArmX, lArmY, lArmZ,
                rLegX, rLegY, rLegZ,
                lLegX, lLegY, lLegZ,
                weight,
                false
        );
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
