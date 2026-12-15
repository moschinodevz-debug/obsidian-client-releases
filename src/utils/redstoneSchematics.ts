export interface SchematicBlockStep {
  id: string;
  stepNumber: number;
  dx: number;
  dy: number;
  dz: number;
  blockName: string;
  blockId: string; // e.g. "minecraft:hopper", "minecraft:comparator"
  legacyIds: number[]; // Minecraft 1.8/1.12 numeric block IDs for chunk verification
  color: string; // Hex color for 3D hologram
  hint: string; // Detailed instruction (facing, items to insert, repeater ticks, etc.)
  placed?: boolean;
}

export interface RedstoneSchematic {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: "scambio" | "automazione" | "porte" | "farm" | "custom";
  steps: SchematicBlockStep[];
}

export const PRESET_REDSTONE_SCHEMATICS: RedstoneSchematic[] = [
  {
    id: "mineral_to_paper_vending",
    title: "Distributore Redstone: Minerali → Carta",
    subtitle: "Scambiatore automatico (Dai Minerali = Ricevi Pezzi di Carta)",
    description:
      "Getta un minerale (Diamante, Smeraldo, Ferro o Oro) nella Tramoggia d'ingresso: il filtro con Comparatore riconosce il minerale, lo deposita nella cassa blindata e attiva il Distributore che ti lancia automaticamente un Pezzo di Carta!",
    category: "scambio",
    steps: [
      {
        id: "step-1",
        stepNumber: 1,
        dx: 0,
        dy: 0,
        dz: 0,
        blockName: "Baule Raccolta Minerali",
        blockId: "minecraft:chest",
        legacyIds: [54, 146],
        color: "#f59e0b",
        hint: "Piazza a terra il Baule dove finiranno i minerali pagati dai giocatori.",
      },
      {
        id: "step-2",
        stepNumber: 2,
        dx: 0,
        dy: 0,
        dz: 1,
        blockName: "Tramoggia Bloccata (Sotto)",
        blockId: "minecraft:hopper",
        legacyIds: [154],
        color: "#9ca3af",
        hint: "Accovacciati (Shift) e piazza la Tramoggia puntata verso il Baule (0, 0, 0).",
      },
      {
        id: "step-3",
        stepNumber: 3,
        dx: 0,
        dy: 0,
        dz: 3,
        blockName: "Blocco di Supporto (Pietra/Quarzo)",
        blockId: "minecraft:quartz_block",
        legacyIds: [1, 4, 5, 42, 98, 155],
        color: "#e5e7eb",
        hint: "Blocco solido di base per sorreggere la Torcia di Redstone di blocco.",
      },
      {
        id: "step-4",
        stepNumber: 4,
        dx: 0,
        dy: 0,
        dz: 2,
        blockName: "Torcia di Redstone (Blocco Filtro)",
        blockId: "minecraft:redstone_wall_torch",
        legacyIds: [75, 76],
        color: "#ef4444",
        hint: "Attacca la Torcia sul lato del blocco (0,0,3) verso la Tramoggia bassa per tenerla bloccata finché non entra un minerale.",
      },
      {
        id: "step-5",
        stepNumber: 5,
        dx: 0,
        dy: 1,
        dz: 1,
        blockName: "Tramoggia Filtro Minerali",
        blockId: "minecraft:hopper",
        legacyIds: [154],
        color: "#38bdf8",
        hint: "Piazzala sopra la prima tramoggia puntando indietro. Metti dentro: 18 Minerali nel 1° slot e 1 Minerale negli altri 4 slot!",
      },
      {
        id: "step-6",
        stepNumber: 6,
        dx: 0,
        dy: 1,
        dz: 2,
        blockName: "Blocco Base Comparatore",
        blockId: "minecraft:quartz_block",
        legacyIds: [1, 4, 5, 42, 98, 155],
        color: "#e5e7eb",
        hint: "Blocco solido dietro la Tramoggia Filtro su cui poggiare il Comparatore.",
      },
      {
        id: "step-7",
        stepNumber: 7,
        dx: 0,
        dy: 2,
        dz: 2,
        blockName: "Comparatore di Redstone",
        blockId: "minecraft:comparator",
        legacyIds: [149, 150],
        color: "#f87171",
        hint: "Piazzalo sopra il blocco (0,1,2) in modo che le 2 torce leggano la Tramoggia Filtro (0,1,1).",
      },
      {
        id: "step-8",
        stepNumber: 8,
        dx: 0,
        dy: 1,
        dz: 3,
        blockName: "Polvere di Redstone (Segnale)",
        blockId: "minecraft:redstone_wire",
        legacyIds: [55],
        color: "#dc2626",
        hint: "Piazza la Polvere di Redstone dietro il Comparatore per raccogliere l'impulso del minerale.",
      },
      {
        id: "step-9",
        stepNumber: 9,
        dx: 1,
        dy: 1,
        dz: 3,
        blockName: "Ripetitore di Redstone",
        blockId: "minecraft:repeater",
        legacyIds: [93, 94],
        color: "#fb7185",
        hint: "Punta il Ripetitore (1 tick) dalla Redstone (0,1,3) verso il Distributore di Carta.",
      },
      {
        id: "step-10",
        stepNumber: 10,
        dx: 1,
        dy: 1,
        dz: 2,
        blockName: "Polvere di Redstone (Ponte Erogatore)",
        blockId: "minecraft:redstone_wire",
        legacyIds: [55],
        color: "#dc2626",
        hint: "Collega l'uscita del Ripetitore direttamente al Distributore di Pezzi di Carta.",
      },
      {
        id: "step-11",
        stepNumber: 11,
        dx: 1,
        dy: 1,
        dz: 1,
        blockName: "Distributore / Gettatore (Con Pezzi di Carta)",
        blockId: "minecraft:dropper",
        legacyIds: [23, 158],
        color: "#a855f7",
        hint: "Piazza il Distributore/Dropper rivolto verso il giocatore e riempilo di PEZZI DI CARTA! Ogni minerale inserito darà 1 Pezzo di Carta.",
      },
      {
        id: "step-12",
        stepNumber: 12,
        dx: 1,
        dy: 2,
        dz: 1,
        blockName: "Lampada di Redstone (Conferma Scambio)",
        blockId: "minecraft:redstone_lamp",
        legacyIds: [123, 124, 89],
        color: "#facc15",
        hint: "Si illumina automaticamente ogni volta che un minerale viene convertito in Pezzo di Carta!",
      },
    ],
  },
  {
    id: "observer_sugar_paper_farm",
    title: "Farm Automatica: Canna da Zucchero → Carta",
    subtitle: "Produce automaticamente canne da zucchero per craftare Carta infinita",
    description:
      "Quando la canna da zucchero cresce fino al 3° blocco, l'Osservatore la rileva e attiva il Pistone che la spezza facendola cadere nella Tramoggia collegata al Baule.",
    category: "farm",
    steps: [
      {
        id: "farm-1",
        stepNumber: 1,
        dx: 0,
        dy: 0,
        dz: 0,
        blockName: "Baule Raccolta Carta / Canne",
        blockId: "minecraft:chest",
        legacyIds: [54, 146],
        color: "#f59e0b",
        hint: "Piazza il Baule di raccolta davanti a te.",
      },
      {
        id: "farm-2",
        stepNumber: 2,
        dx: 0,
        dy: 0,
        dz: 1,
        blockName: "Tramoggia Collettrice",
        blockId: "minecraft:hopper",
        legacyIds: [154],
        color: "#9ca3af",
        hint: "Punta la Tramoggia verso il Baule (0,0,0).",
      },
      {
        id: "farm-3",
        stepNumber: 3,
        dx: 0,
        dy: 0,
        dz: 2,
        blockName: "Blocco d'Erba / Sabbia (Base Canna)",
        blockId: "minecraft:sand",
        legacyIds: [2, 3, 12],
        color: "#fde047",
        hint: "Blocco su cui piantare la Canna da Zucchero (con acqua accanto).",
      },
      {
        id: "farm-4",
        stepNumber: 4,
        dx: 0,
        dy: 1,
        dz: 3,
        blockName: "Blocco di Supporto Pistone",
        blockId: "minecraft:stone_bricks",
        legacyIds: [1, 4, 5, 98],
        color: "#cbd5e1",
        hint: "Blocco solido dietro la pianta.",
      },
      {
        id: "farm-5",
        stepNumber: 5,
        dx: 0,
        dy: 2,
        dz: 3,
        blockName: "Pistone (Taglio Automatico)",
        blockId: "minecraft:piston",
        legacyIds: [33, 29],
        color: "#a3e635",
        hint: "Piazza il Pistone rivolto verso la Canna da Zucchero al 2° livello.",
      },
      {
        id: "farm-6",
        stepNumber: 6,
        dx: 0,
        dy: 2,
        dz: 4,
        blockName: "Blocco Conduttore Redstone",
        blockId: "minecraft:stone_bricks",
        legacyIds: [1, 4, 5, 98],
        color: "#cbd5e1",
        hint: "Blocco dietro il Pistone per trasmettere l'impulso.",
      },
      {
        id: "farm-7",
        stepNumber: 7,
        dx: 0,
        dy: 3,
        dz: 4,
        blockName: "Polvere di Redstone",
        blockId: "minecraft:redstone_wire",
        legacyIds: [55],
        color: "#ef4444",
        hint: "Piazza la Redstone sopra il blocco dietro al Pistone.",
      },
      {
        id: "farm-8",
        stepNumber: 8,
        dx: 0,
        dy: 3,
        dz: 3,
        blockName: "Osservatore / Sensore Redstone",
        blockId: "minecraft:observer",
        legacyIds: [218, 151, 149],
        color: "#f43f5e",
        hint: "Piazza l'Osservatore con la faccia che guarda il 3° blocco della Canna e il punto rosso verso la Redstone (0,3,4).",
      },
    ],
  },
  {
    id: "piston_door_2x2",
    title: "Porta Automatica Redstone 2x2",
    subtitle: "Porta segreta con Pistoni Appiccicosi e Pedane a Pressione",
    description:
      "Classica porta automatica 2x2 a scomparsa: camminando sulle pedane a pressione le torce di Redstone si invertono aprendo i 4 pistoni appiccicosi.",
    category: "porte",
    steps: [
      {
        id: "door-1",
        stepNumber: 1,
        dx: -1,
        dy: 0,
        dz: 1,
        blockName: "Polvere di Redstone (Centro SX)",
        blockId: "minecraft:redstone_wire",
        legacyIds: [55],
        color: "#ef4444",
        hint: "Cavo Redstone di base a sinistra.",
      },
      {
        id: "door-2",
        stepNumber: 2,
        dx: 0,
        dy: 0,
        dz: 1,
        blockName: "Polvere di Redstone (Centro DX)",
        blockId: "minecraft:redstone_wire",
        legacyIds: [55],
        color: "#ef4444",
        hint: "Cavo Redstone di base a destra.",
      },
      {
        id: "door-3",
        stepNumber: 3,
        dx: -2,
        dy: 1,
        dz: 1,
        blockName: "Torcia di Redstone SX",
        blockId: "minecraft:redstone_torch",
        legacyIds: [75, 76],
        color: "#f87171",
        hint: "Alimenta il pistone sinistro.",
      },
      {
        id: "door-4",
        stepNumber: 4,
        dx: 1,
        dy: 1,
        dz: 1,
        blockName: "Torcia di Redstone DX",
        blockId: "minecraft:redstone_torch",
        legacyIds: [75, 76],
        color: "#f87171",
        hint: "Alimenta il pistone destro.",
      },
      {
        id: "door-5",
        stepNumber: 5,
        dx: -2,
        dy: 1,
        dz: 0,
        blockName: "Pistone Appiccicoso Basso SX",
        blockId: "minecraft:sticky_piston",
        legacyIds: [29, 33],
        color: "#84cc16",
        hint: "Rivolto verso il centro della porta.",
      },
      {
        id: "door-6",
        stepNumber: 6,
        dx: -2,
        dy: 2,
        dz: 0,
        blockName: "Pistone Appiccicoso Alto SX",
        blockId: "minecraft:sticky_piston",
        legacyIds: [29, 33],
        color: "#84cc16",
        hint: "Sopra il primo pistone sinistro.",
      },
      {
        id: "door-7",
        stepNumber: 7,
        dx: 1,
        dy: 1,
        dz: 0,
        blockName: "Pistone Appiccicoso Basso DX",
        blockId: "minecraft:sticky_piston",
        legacyIds: [29, 33],
        color: "#84cc16",
        hint: "Rivolto verso il centro della porta.",
      },
      {
        id: "door-8",
        stepNumber: 8,
        dx: 1,
        dy: 2,
        dz: 0,
        blockName: "Pistone Appiccicoso Alto DX",
        blockId: "minecraft:sticky_piston",
        legacyIds: [29, 33],
        color: "#84cc16",
        hint: "Sopra il primo pistone destro.",
      },
    ],
  },
];

interface ParsedBlockSpec {
  name: string;
  blockId: string;
  legacyIds: number[];
  color: string;
  hint: string;
  count: number;
}

const BLOCK_DICTIONARY: {
  keywords: string[];
  name: string;
  blockId: string;
  legacyIds: number[];
  color: string;
  defaultHint: string;
}[] = [
  {
    keywords: ["baule", "cassa", "chest"],
    name: "Baule (Chest)",
    blockId: "minecraft:chest",
    legacyIds: [54, 146],
    color: "#f59e0b",
    defaultHint: "Piazza il Baule per contenere gli oggetti o i minerali.",
  },
  {
    keywords: ["tramoggia", "tramogge", "hopper", "imbuto"],
    name: "Tramoggia (Hopper)",
    blockId: "minecraft:hopper",
    legacyIds: [154],
    color: "#38bdf8",
    defaultHint: "Accovacciati (Shift) e collega la Tramoggia al blocco di destinazione.",
  },
  {
    keywords: ["comparatore", "comparator"],
    name: "Comparatore di Redstone",
    blockId: "minecraft:comparator",
    legacyIds: [149, 150],
    color: "#f87171",
    defaultHint: "Piazza il Comparatore rivolto dal contenitore verso il circuito Redstone.",
  },
  {
    keywords: ["ripetitore", "ripetitori", "repeater"],
    name: "Ripetitore di Redstone",
    blockId: "minecraft:repeater",
    legacyIds: [93, 94],
    color: "#fb7185",
    defaultHint: "Piazza il Ripetitore nella direzione del flusso del segnale.",
  },
  {
    keywords: ["torcia", "torce", "torch"],
    name: "Torcia di Redstone",
    blockId: "minecraft:redstone_torch",
    legacyIds: [75, 76],
    color: "#ef4444",
    defaultHint: "Piazza la Torcia di Redstone per invertire o bloccare il segnale.",
  },
  {
    keywords: ["distributore", "gettatore", "dropper", "dispenser", "erogatore"],
    name: "Distributore / Dropper",
    blockId: "minecraft:dropper",
    legacyIds: [23, 158],
    color: "#a855f7",
    defaultHint: "Piazza il Distributore e inserisci all'interno gli oggetti da erogare (es. Pezzi di Carta).",
  },
  {
    keywords: ["pistone appiccicoso", "pistoni appiccicosi", "sticky piston"],
    name: "Pistone Appiccicoso",
    blockId: "minecraft:sticky_piston",
    legacyIds: [29, 33],
    color: "#84cc16",
    defaultHint: "Piazza il Pistone Appiccicoso rivolto verso il blocco da spostare.",
  },
  {
    keywords: ["pistone", "pistoni", "piston"],
    name: "Pistone",
    blockId: "minecraft:piston",
    legacyIds: [33, 29],
    color: "#a3e635",
    defaultHint: "Piazza il Pistone rivolto verso la direzione di spinta.",
  },
  {
    keywords: ["lampada", "lamp", "luce"],
    name: "Lampada di Redstone",
    blockId: "minecraft:redstone_lamp",
    legacyIds: [123, 124, 89],
    color: "#facc15",
    defaultHint: "Si illumina quando riceve energia dal circuito di Redstone.",
  },
  {
    keywords: ["leva", "lever", "pulsante", "button"],
    name: "Leva / Pulsante di Attivazione",
    blockId: "minecraft:lever",
    legacyIds: [69, 77, 143],
    color: "#cbd5e1",
    defaultHint: "Usa la Leva o il Pulsante per attivare manualmente il meccanismo.",
  },
  {
    keywords: ["blocco redstone", "redstone block"],
    name: "Blocco di Redstone",
    blockId: "minecraft:redstone_block",
    legacyIds: [152],
    color: "#b91c1c",
    defaultHint: "Fornisce energia costante di livello 15 ai blocchi adiacenti.",
  },
  {
    keywords: ["polvere", "redstone", "cavo"],
    name: "Polvere di Redstone",
    blockId: "minecraft:redstone_wire",
    legacyIds: [55],
    color: "#dc2626",
    defaultHint: "Collega i componenti con la Polvere di Redstone.",
  },
  {
    keywords: ["quarzo", "pietra", "blocco", "ferro", "legno", "ossidiana"],
    name: "Blocco Strutturale Conduttore",
    blockId: "minecraft:quartz_block",
    legacyIds: [1, 4, 5, 42, 49, 98, 155],
    color: "#e2e8f0",
    defaultHint: "Blocco solido di supporto per il circuito.",
  },
];

/**
 * Genera automaticamente uno schema 3D guidato a partire da una descrizione in italiano
 * (es. "macchina con la redstone che ti da dei pezzi di carta per alcuni minerali" oppure
 * una lista di blocchi come "2 bauli, 2 tramogge, 1 comparatore, 3 redstone, 1 distributore").
 */
export function generateSchematicFromPrompt(prompt: string): RedstoneSchematic {
  const clean = prompt.trim().toLowerCase();

  // 1. Se l'utente chiede lo scambiatore Minerali -> Carta (o negozio / distributore automatico)
  if (
    (clean.includes("carta") && (clean.includes("mineral") || clean.includes("diamant") || clean.includes("ferro") || clean.includes("redstone"))) ||
    clean.includes("scambi") ||
    clean.includes("negozio") ||
    clean.includes("vending")
  ) {
    return {
      ...PRESET_REDSTONE_SCHEMATICS[0],
      id: "custom_vending_" + Date.now(),
      title: "Progetto AI: Scambiatore Minerali → Carta",
      subtitle: `Generato da: "${prompt.slice(0, 48)}"`,
      steps: PRESET_REDSTONE_SCHEMATICS[0].steps.map((s) => ({ ...s, placed: false })),
    };
  }

  // 2. Se l'utente chiede una farm di carta / canna da zucchero
  if (clean.includes("farm") || clean.includes("canna") || clean.includes("zucchero")) {
    return {
      ...PRESET_REDSTONE_SCHEMATICS[1],
      id: "custom_farm_" + Date.now(),
      title: "Progetto AI: Farm Automatica Carta",
      subtitle: `Generato da: "${prompt.slice(0, 48)}"`,
      steps: PRESET_REDSTONE_SCHEMATICS[1].steps.map((s) => ({ ...s, placed: false })),
    };
  }

  // 3. Se l'utente chiede una porta con pistoni
  if (clean.includes("porta") && (clean.includes("piston") || clean.includes("redstone") || clean.includes("segret"))) {
    return {
      ...PRESET_REDSTONE_SCHEMATICS[2],
      id: "custom_door_" + Date.now(),
      title: "Progetto AI: Porta Redstone 2x2",
      subtitle: `Generato da: "${prompt.slice(0, 48)}"`,
      steps: PRESET_REDSTONE_SCHEMATICS[2].steps.map((s) => ({ ...s, placed: false })),
    };
  }

  // 4. Parser intelligente di blocchi specifici menzionati dall'utente
  const foundSpecs: ParsedBlockSpec[] = [];
  const clauses = clean.split(/[,;+\n]+|\be\b/);

  for (const clause of clauses) {
    const trimmed = clause.trim();
    if (!trimmed) continue;
    const numMatch = trimmed.match(/(\d+)/);
    const count = numMatch ? Math.min(12, Math.max(1, parseInt(numMatch[1], 10))) : 1;

    for (const entry of BLOCK_DICTIONARY) {
      if (entry.keywords.some((kw) => trimmed.includes(kw))) {
        foundSpecs.push({
          name: entry.name,
          blockId: entry.blockId,
          legacyIds: entry.legacyIds,
          color: entry.color,
          hint: entry.defaultHint,
          count,
        });
        break;
      }
    }
  }

  // Se non ha trovato singole clausole ma la frase intera menziona dei blocchi
  if (foundSpecs.length === 0) {
    for (const entry of BLOCK_DICTIONARY) {
      if (entry.keywords.some((kw) => clean.includes(kw))) {
        foundSpecs.push({
          name: entry.name,
          blockId: entry.blockId,
          legacyIds: entry.legacyIds,
          color: entry.color,
          hint: entry.defaultHint,
          count: 1,
        });
      }
    }
  }

  // Se ancora vuoto, usa comunque lo schema completo Scambiatore Redstone Minerali -> Carta
  if (foundSpecs.length === 0) {
    return {
      ...PRESET_REDSTONE_SCHEMATICS[0],
      id: "custom_default_" + Date.now(),
      title: "Progetto Redstone: " + (prompt.slice(0, 28) || "Personalizzato"),
      subtitle: "Circuito Redstone con Filtro, Comparatore e Distributore",
      steps: PRESET_REDSTONE_SCHEMATICS[0].steps.map((s) => ({ ...s, placed: false })),
    };
  }

  // Dispone i blocchi richiesti in una griglia 3D compatta e ordinata davanti al giocatore
  const steps: SchematicBlockStep[] = [];
  let stepNum = 1;
  let idx = 0;
  for (const spec of foundSpecs) {
    for (let c = 0; c < spec.count; c++) {
      const dx = idx % 3;
      const dz = Math.floor(idx / 3) % 4 + 1;
      const dy = Math.floor(idx / 12);
      steps.push({
        id: `custom-step-${stepNum}`,
        stepNumber: stepNum,
        dx,
        dy,
        dz,
        blockName: spec.count > 1 ? `${spec.name} (#${c + 1})` : spec.name,
        blockId: spec.blockId,
        legacyIds: spec.legacyIds,
        color: spec.color,
        hint: spec.hint,
        placed: false,
      });
      stepNum++;
      idx++;
    }
  }

  return {
    id: "custom_built_" + Date.now(),
    title: "Costruzione Guidata: " + (prompt.slice(0, 26) || "Custom"),
    subtitle: `${steps.length} blocchi posizionati con ologramma 3D`,
    description: `Schema generato su misura da: "${prompt}". Segui gli ologrammi 3D numerati nel mondo; ogni blocco piazzato verrà spuntato automaticamente come FATTO!`,
    category: "custom",
    steps,
  };
}
