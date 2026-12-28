package com.obsidian.social.ccg;

import net.minecraft.resources.Identifier;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ObsidianCcgCatalog {
    public static final Identifier TEX_CARD_BACK =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ccg/card_back.png");
    public static final Identifier TEX_TRADE_SPOT =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ccg/trade_spot_icon.png");

    public static final class CardDef {
        public final String id;
        public final int number;
        public final String name;
        public final String rarity;
        public final String biome;
        public final int atk;
        public final int def;
        public final int salvageCoins;
        public final String lore;
        public final int accentRgb;
        public final Identifier texture;

        public CardDef(String id, int number, String name, String rarity, String biome,
                       int atk, int def, int salvageCoins, String lore, int accentRgb) {
            this.id = id;
            this.number = number;
            this.name = name;
            this.rarity = rarity;
            this.biome = biome;
            this.atk = atk;
            this.def = def;
            this.salvageCoins = salvageCoins;
            this.lore = lore;
            this.accentRgb = accentRgb;
            this.texture = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ccg/" + id + ".png");
        }
    }

    public static final class PackDef {
        public final String id;
        public final String name;
        public final String subtitle;
        public final int costCoins;
        public final int cardCount;
        public final String oddsLabel;
        public final int accentRgb;
        public final Identifier texture;

        public PackDef(String id, String name, String subtitle, int costCoins, int cardCount,
                       String coverFile, String oddsLabel, int accentRgb) {
            this.id = id;
            this.name = name;
            this.subtitle = subtitle;
            this.costCoins = costCoins;
            this.cardCount = cardCount;
            this.oddsLabel = oddsLabel;
            this.accentRgb = accentRgb;
            this.texture = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ccg/" + coverFile);
        }
    }

    public static final List<CardDef> CARDS;
    public static final Map<String, CardDef> CARDS_BY_ID;
    public static final List<PackDef> PACKS;

    static {
        List<CardDef> c = new ArrayList<>(36);
        // 12 Common
        c.add(new CardDef("creeper", 1, "Creeper", "common", "Pianura", 3, 2, 15, "Silenzioso tra l erba alta fino al soffio fatale.", 0x4ADE80));
        c.add(new CardDef("zombie_knight", 2, "Zombie Cavaliere", "common", "Foresta", 3, 4, 15, "Elmo di ferro incrinato e spada pronta al tramonto.", 0x22C55E));
        c.add(new CardDef("skeleton_archer", 3, "Scheletro Arciere", "common", "Caverne", 4, 2, 15, "Mira impeccabile nel buio delle miniere.", 0xE2E8F0));
        c.add(new CardDef("spider_cave", 4, "Ragno delle Grotte", "common", "Caverne", 4, 2, 15, "Sei occhi rossi in agguato sulle pareti.", 0xF43F5E));
        c.add(new CardDef("villager_emerald", 5, "Mercante Smeraldo", "common", "Villaggio", 1, 5, 15, "Conosce sempre il prezzo giusto di ogni smeraldo.", 0x10B981));
        c.add(new CardDef("slime_king", 6, "Re Slime", "common", "Palude", 2, 5, 15, "Rimbalza fiero con una corona d oro lucente.", 0x84CC16));
        c.add(new CardDef("sheep_rainbow", 7, "Pecora Jeb", "common", "Pianura", 1, 4, 15, "La sua lana riflette tutti i colori del cielo.", 0xF472B6));
        c.add(new CardDef("fox_berry", 8, "Volpe delle Bacche", "common", "Taiga", 3, 2, 15, "Non molla mai una bacca dolce, nemmeno correndo.", 0xFB923C));
        c.add(new CardDef("bee_honey", 9, "Ape Dorata", "common", "Prato Fiorito", 2, 3, 15, "Custode instancabile degli alveari di miele.", 0xFACC15));
        c.add(new CardDef("wolf_armored", 10, "Lupo Corazzato", "common", "Taiga", 4, 4, 15, "Fedele scudo d armadillo al fianco del padrone.", 0xCBD5E1));
        c.add(new CardDef("chicken_jockey", 11, "Chicken Jockey", "common", "Pianura", 4, 2, 15, "Veloce, improbabile e assolutamente caotico.", 0xF97316));
        c.add(new CardDef("iron_pickaxe", 12, "Piccone di Ferro", "common", "Miniera", 3, 3, 15, "Il primo vero passo verso i diamanti.", 0x94A3B8));
        // 10 Rare
        c.add(new CardDef("enderman_grass", 13, "Enderman", "rare", "End", 6, 5, 40, "Non guardarlo negli occhi se tieni al tuo blocco.", 0xC084FC));
        c.add(new CardDef("blaze_inferno", 14, "Blaze Infernale", "rare", "Nether", 7, 4, 40, "Barre incandescenti nelle fortezze di fuoco.", 0xF97316));
        c.add(new CardDef("iron_golem", 15, "Iron Golem", "rare", "Villaggio", 6, 8, 40, "Forza colossale con un papavero rosso nel cuore.", 0xE2E8F0));
        c.add(new CardDef("axolotl_lush", 16, "Axolotl Rosa", "rare", "Lush Caves", 4, 6, 40, "Piccolo campione delle grotte fiorite sommerse.", 0xF472B6));
        c.add(new CardDef("witch_alchemist", 17, "Strega Alchimista", "rare", "Palude", 5, 5, 40, "Miscela pozioni esplosive nella notte nebbiosa.", 0xA855F7));
        c.add(new CardDef("ghast_tear", 18, "Ghast del Nether", "rare", "Nether", 6, 5, 40, "Lacrime rare tra nuvole di lava e zolfo.", 0xF8FAFC));
        c.add(new CardDef("guardian_laser", 19, "Guardiano Abissale", "rare", "Oceano", 7, 6, 40, "Il suo raggio solca il silenzio degli abissi.", 0x22D3EE));
        c.add(new CardDef("phantom_moon", 20, "Phantom Lunare", "rare", "Notte", 6, 4, 40, "Caccia chi dimentica il letto per tre notti.", 0x38BDF8));
        c.add(new CardDef("diamond_sword", 21, "Spada di Diamante", "rare", "Miniera", 8, 3, 40, "Lama forgiata negli strati piu profondi.", 0x22D3EE));
        c.add(new CardDef("allay_melody", 22, "Allay Melodico", "rare", "Foresta", 3, 7, 40, "Segue la musica e riporta i tesori perduti.", 0x38BDF8));
        // 7 Epic
        c.add(new CardDef("piglin_brute", 23, "Piglin Bruto", "epic", "Bastione", 9, 7, 100, "Ascia d oro e furore a guardia del tesoro.", 0xF59E0B));
        c.add(new CardDef("shulker_violet", 24, "Shulker Viola", "epic", "End City", 6, 10, 100, "Guscio impenetrabile e colpi antigravita.", 0xC084FC));
        c.add(new CardDef("breeze_wind", 25, "Breeze Tempesta", "epic", "Trial Chambers", 8, 7, 100, "Vortice vivente che spezza ogni difesa.", 0x67E8F9));
        c.add(new CardDef("sniffer_ancient", 26, "Sniffer Antico", "epic", "Foresta", 5, 11, 100, "Risvegliato dagli oceani antichi per semi rari.", 0x14B8A6));
        c.add(new CardDef("totem_undying", 27, "Totem Immortalita", "epic", "Magione", 4, 12, 100, "Un battito d oro che ribalta l istante finale.", 0xFACC15));
        c.add(new CardDef("mace_heavy", 28, "Mazza Pesante", "epic", "Trial Chambers", 12, 5, 100, "Piu alta la caduta, piu devastante il colpo.", 0x818CF8));
        c.add(new CardDef("enchanted_gapple", 29, "Mela d Oro Inc.", "epic", "Ancient City", 6, 12, 100, "Luce viola e rigenerazione leggendaria.", 0xF472B6));
        // 5 Legendary
        c.add(new CardDef("wither_boss", 30, "Wither", "legendary", "Nether", 14, 11, 250, "Tre teschi neri evocati dalla sabbia delle anime.", 0x38BDF8));
        c.add(new CardDef("ender_dragon", 31, "Ender Dragon", "legendary", "End", 15, 13, 250, "Sovrano delle isole di ossidiana e cristallo.", 0xE879F9));
        c.add(new CardDef("netherite_forge", 32, "Lingotto Netherite", "legendary", "Nether", 12, 14, 250, "Forgiato dal fuoco antico, resiste alla lava.", 0xF97316));
        c.add(new CardDef("beacon_pyramid", 33, "Faro Massimo", "legendary", "Cielo", 10, 15, 250, "Un fascio puro verso le stelle per la tua base.", 0x67E8F9));
        c.add(new CardDef("dragon_egg", 34, "Uovo di Drago", "legendary", "End", 11, 15, 250, "Unico trofeo di chi ha conquistato l End.", 0xC084FC));
        // 2 Mythic
        c.add(new CardDef("warden_sonic_lord", 35, "Warden Sonico", "mythic", "Deep Dark", 18, 16, 600, "Domina il battito di ogni grotta oscura.", 0x2DD4BF));
        c.add(new CardDef("obsidian_void_dragon", 36, "Drago Obsidian", "mythic", "Vuoto", 20, 18, 600, "La figurina suprema di Obsidian Client.", 0xF472B6));

        CARDS = Collections.unmodifiableList(c);
        Map<String, CardDef> map = new LinkedHashMap<>();
        for (CardDef def : c) map.put(def.id, def);
        CARDS_BY_ID = Collections.unmodifiableMap(map);

        List<PackDef> p = new ArrayList<>(4);
        p.add(new PackDef("starter", "Pack Esploratore", "3 Figurine • Starter", 100, 3,
                "pack_starter.png", "65% C • 26% R • 7% E • 2% L+", 0x94A3B8));
        p.add(new PackDef("overworld", "Pack Overworld", "4 Figurine • Rare++", 250, 4,
                "pack_overworld.png", "45% C • 38% R • 13% E • 4% L+", 0x34D399));
        p.add(new PackDef("nether_end", "Pack Nether & End", "5 Figurine • 1 R+ gar.", 500, 5,
                "pack_nether_end.png", "1 R+ gar. • 24% E • 8.5% L+", 0xFB923C));
        p.add(new PackDef("mythic_obsidian", "Pack Mitico Obsidian", "5 Figurine • 1 E+ gar.", 1000, 5,
                "pack_mythic_obsidian.png", "1 E+ gar. • 18% L • 5% M", 0x67E8F9));
        PACKS = Collections.unmodifiableList(p);
    }

    private ObsidianCcgCatalog() {}

    public static int rarityColor(String rarity) {
        if (rarity == null) return 0x94A3B8;
        return switch (rarity) {
            case "rare" -> 0x38BDF8;
            case "epic" -> 0xC084FC;
            case "legendary" -> 0xFBBF24;
            case "mythic" -> 0xF472B6;
            default -> 0x94A3B8;
        };
    }

    public static String rarityLabel(String rarity) {
        if (rarity == null) return "Comune";
        return switch (rarity) {
            case "rare" -> "Rara";
            case "epic" -> "Epica";
            case "legendary" -> "Leggendaria";
            case "mythic" -> "Mitica";
            default -> "Comune";
        };
    }

    public static String specialEffectLabel(CardDef def) {
        if (def == null) return "FINITURA CLASSICA";
        return switch (def.id) {
            case "obsidian_void_dragon" -> "FULMINI DEL VUOTO & AURA COSMICA";
            case "warden_sonic_lord" -> "ONDE SONIC BOOM SCULK";
            case "wither_boss" -> "SCARICHE ANIMA & CENERE";
            case "ender_dragon" -> "RAGGI CRISTALLO DELL'END";
            case "netherite_forge" -> "BRACI DI MAGMA & CALORE";
            case "beacon_pyramid" -> "FASCIO DI LUCE CELESTE";
            case "dragon_egg" -> "ANELLI TELETRASPORTO END";
            default -> switch (def.rarity == null ? "common" : def.rarity) {
                case "mythic" -> "AURA COSMICA PRISMATICA";
                case "legendary" -> "AURA SOLARE LEGGENDARIA";
                case "epic" -> "RIFLESSO OLOGRAFICO ARCANO";
                case "rare" -> "BAGLIORE ZAFFIRO";
                default -> "FINITURA CLASSICA";
            };
        };
    }

    public static int secondaryFxColor(CardDef def) {
        if (def == null) return 0xE2E8F0;
        return switch (def.id) {
            case "obsidian_void_dragon" -> 0x38BDF8;
            case "warden_sonic_lord" -> 0x67E8F9;
            case "wither_boss" -> 0x0EA5E9;
            case "ender_dragon" -> 0xA855F7;
            case "netherite_forge" -> 0xFACC15;
            case "beacon_pyramid" -> 0xE0F2FE;
            case "dragon_egg" -> 0xE879F9;
            default -> switch (def.rarity == null ? "common" : def.rarity) {
                case "mythic" -> 0x38BDF8;
                case "legendary" -> 0xFDE047;
                case "epic" -> 0x38BDF8;
                case "rare" -> 0x93C5FD;
                default -> 0xE2E8F0;
            };
        };
    }
}
