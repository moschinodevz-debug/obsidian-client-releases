import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Compass,
  Sliders,
  RotateCcw,
  Crosshair,
  Sword,
  Box,
  Smartphone,
  X,
  Plus,
  Minus,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  MessageSquare,
  Package,
  Pause,
  Camera,
  Play,
  Download,
  Wifi,
  ExternalLink,
  Cpu,
  CheckCircle2,
  Sparkles,
  MapPin,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type { HudSettings } from "../types/electron";
import {
  PRESET_REDSTONE_SCHEMATICS,
  generateSchematicFromPrompt,
  type RedstoneSchematic,
} from "../utils/redstoneSchematics";

interface MinecraftWebClientProps {
  initialServer?: string;
  onExit: () => void;
}

type EngineMode = "bedrock_live" | "web_120" | "web_188";

interface McOriginalState {
  ready: boolean;
  inWorld: boolean;
  grabbed: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  fps: number;
  targetBlock: {
    hit: boolean;
    bx: number;
    by: number;
    bz: number;
  };
}

interface McMinimapSample {
  heights: Uint8Array;
  blocks: Uint8Array;
  entities: { x: number; y: number; z: number }[];
  size: number;
  radius: number;
}

interface McBridgeWindow extends Window {
  __obsidianInput?: (cmd: Record<string, unknown>) => void;
  __obsidianGetState?: () => McOriginalState;
  __obsidianSampleMinimap?: (cx: number, cz: number, radius: number) => McMinimapSample | null;
  __obsidianGetBlock?: (bx: number, by: number, bz: number) => number;
}

const MC_BLOCK_COLORS: Record<number, [number, number, number]> = {
  0: [24, 30, 44],
  1: [125, 125, 125],
  2: [94, 157, 52],
  3: [134, 96, 67],
  4: [115, 115, 115],
  5: [162, 130, 78],
  6: [88, 140, 56],
  7: [64, 64, 64],
  8: [46, 92, 198],
  9: [46, 92, 198],
  10: [234, 92, 15],
  11: [234, 92, 15],
  12: [219, 211, 160],
  13: [136, 126, 126],
  14: [249, 210, 74],
  15: [150, 140, 132],
  16: [90, 90, 90],
  17: [107, 84, 50],
  18: [58, 122, 41],
  20: [190, 232, 245],
  24: [216, 203, 155],
  31: [94, 157, 52],
  35: [225, 225, 225],
  41: [249, 216, 73],
  42: [220, 220, 220],
  43: [155, 155, 155],
  44: [155, 155, 155],
  45: [150, 97, 83],
  48: [100, 118, 98],
  49: [26, 18, 43],
  56: [93, 236, 245],
  57: [93, 236, 245],
  78: [244, 250, 254],
  79: [144, 185, 248],
  80: [244, 250, 254],
  81: [32, 118, 42],
  82: [158, 164, 176],
  87: [112, 54, 52],
  88: [84, 64, 51],
  89: [235, 198, 116],
  98: [120, 120, 120],
  110: [111, 99, 105],
  121: [221, 223, 165],
  159: [161, 138, 118],
  161: [58, 122, 41],
  162: [102, 81, 51],
  172: [152, 92, 67],
  174: [144, 185, 248],
};

const wrapAngle = (deg: number) => {
  let d = deg % 360;
  if (d >= 180) d -= 360;
  if (d < -180) d += 360;
  return d;
};

const getBedrockApiBase = () => {
  if (window.location.port === "25580") {
    return window.location.origin;
  }
  return "http://localhost:25580";
};

const MinecraftWebClient: React.FC<MinecraftWebClientProps> = ({ onExit }) => {
  const { hud, updateHud, waypoints, addWaypoint, toggleWaypoint, removeWaypoint } = useApp();

  // Engine mode: "web_120" (Minecraft 1.20+ Web), "bedrock_live" (Real Bedrock 1.26.5203.0 Stream), "web_188"
  const [engineMode, setEngineMode] = useState<EngineMode>("web_120");
  const [bedrockRunning, setBedrockRunning] = useState(false);
  const [bedrockFrameUrl, setBedrockFrameUrl] = useState<string | null>(null);
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const [showMobileConnectModal, setShowMobileConnectModal] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const waypointCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const mcStateRef = useRef<McOriginalState>({
    ready: true,
    inWorld: true,
    grabbed: false,
    x: 0,
    y: 68,
    z: 0,
    yaw: 0,
    pitch: 0,
    fps: 120,
    targetBlock: { hit: false, bx: 0, by: 68, bz: 0 },
  });

  const [uiState, setUiState] = useState<McOriginalState>(mcStateRef.current);
  const [selectedSlot, setSelectedSlot] = useState(0);

  // HUD / Touch / Responsive States
  const [hudVisible] = useState(true);
  const [waypointsVisible] = useState(true);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [showWaypointModal, setShowWaypointModal] = useState(false);
  const [selectedHudModule, setSelectedHudModule] = useState<string | null>("minimap");
  const [draggingHud, setDraggingHud] = useState<string | null>(null);
  const dragStartRef = useRef<{ mx: number; my: number; ox: number; oy: number }>({
    mx: 0,
    my: 0,
    ox: 0,
    oy: 0,
  });

  // Crosshair Pointer (`+` Mirino) + Touch Controls
  const [touchMode, setTouchMode] = useState<"auto" | "always">("always");
  const [uiScaleMode, setUiScaleMode] = useState<number>(0); // 0 = Auto responsive
  const [viewportSize, setViewportSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [crosshairOffset, setCrosshairOffset] = useState({ x: 0, y: 0 });
  const crosshairOffsetRef = useRef({ x: 0, y: 0 });
  const lookPadTouchRef = useRef<{ id: number | null; startX: number; startY: number; lastX: number; lastY: number }>({
    id: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  // CPS & Active Keystrokes Tracking
  const clicksRef = useRef<{ left: number[]; right: number[] }>({ left: [], right: [] });
  const [cpsLeft, setCpsLeft] = useState(0);
  const [cpsRight, setCpsRight] = useState(0);
  const [activeKeys, setActiveKeys] = useState({
    up: false,
    down: false,
    left: false,
    right: false,
    jump: false,
    sprint: false,
    sneak: false,
    lmb: false,
    rmb: false,
  });

  // New Waypoint Modal State
  const [wpName, setWpName] = useState("");
  const [wpColor, setWpColor] = useState("#a855f7");

  // Guided Redstone & Schematic 3D Builder State (Litematica-style + Auto-Done detection)
  const [showBuilderModal, setShowBuilderModal] = useState(false);
  const [builderPrompt, setBuilderPrompt] = useState(
    "Macchina con la redstone che ti dà pezzi di carta per alcuni minerali"
  );
  const [activeSchematic, setActiveSchematic] = useState<RedstoneSchematic | null>(null);
  const [schematicAnchor, setSchematicAnchor] = useState<{ x: number; y: number; z: number } | null>(null);
  const [customBlockName, setCustomBlockName] = useState("");
  const [customBlockDx, setCustomBlockDx] = useState(0);
  const [customBlockDy, setCustomBlockDy] = useState(0);
  const [customBlockDz, setCustomBlockDz] = useState(0);

  // Anchor a schematic 2 blocks in front of the player (or at targeted block)
  const activateAndAnchorSchematic = useCallback((schema: RedstoneSchematic) => {
    const st = mcStateRef.current;
    const yr = (st.yaw * Math.PI) / 180;
    const ax = st.targetBlock.hit
      ? st.targetBlock.bx
      : Math.floor(st.x - Math.sin(yr) * 2);
    const ay = st.targetBlock.hit ? st.targetBlock.by : Math.floor(st.y);
    const az = st.targetBlock.hit
      ? st.targetBlock.bz
      : Math.floor(st.z + Math.cos(yr) * 2);

    setSchematicAnchor({ x: ax, y: ay, z: az });
    setActiveSchematic({
      ...schema,
      steps: schema.steps.map((s) => ({ ...s, placed: false })),
    });
    setShowBuilderModal(false);
  }, []);

  // Automatically check and mark the current hologram block as placed when player right-clicks (PIAZZA)
  const handlePlaceBlockCheck = useCallback(() => {
    setActiveSchematic((prev) => {
      if (!prev || !schematicAnchor) return prev;
      const st = mcStateRef.current;
      const nextIdx = prev.steps.findIndex((s) => !s.placed);
      if (nextIdx === -1) return prev;

      const step = prev.steps[nextIdx];
      const wx = schematicAnchor.x + step.dx;
      const wy = schematicAnchor.y + step.dy;
      const wz = schematicAnchor.z + step.dz;

      // Check if player is within reach (<= 6.5 blocks) or targeting adjacent block
      const dist = Math.hypot(wx + 0.5 - st.x, wy + 0.5 - (st.y + 1.62), wz + 0.5 - st.z);
      const targetDist = st.targetBlock.hit
        ? Math.hypot(wx - st.targetBlock.bx, wy - st.targetBlock.by, wz - st.targetBlock.bz)
        : 99;

      if (dist <= 6.5 || targetDist <= 2.2) {
        const updated = prev.steps.map((s, idx) =>
          idx === nextIdx ? { ...s, placed: true } : s
        );
        return { ...prev, steps: updated };
      }
      return prev;
    });
  }, [schematicAnchor]);

  // Fetch LAN URLs for Mobile PWA connection
  useEffect(() => {
    fetch(`${getBedrockApiBase()}/api/lan-urls`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.urls)) setLanUrls(d.urls);
      })
      .catch(() => {});
  }, []);

  // Launch Real Minecraft Bedrock Edition (1.26.5203.0) on Host
  const handleLaunchBedrock = useCallback(async () => {
    setEngineMode("bedrock_live");
    try {
      await fetch(`${getBedrockApiBase()}/api/bedrock/launch`, { method: "POST" });
    } catch {
      window.location.href = "minecraft://";
    }
  }, []);

  // Poll Live Frames when in "bedrock_live" mode
  useEffect(() => {
    if (engineMode !== "bedrock_live") return;
    let active = true;
    let currentBlobUrl: string | null = null;

    const pullFrame = async () => {
      while (active) {
        try {
          const resp = await fetch(`${getBedrockApiBase()}/api/bedrock/frame?t=${Date.now()}`, {
            cache: "no-store",
          });
          const isRun = resp.headers.get("X-Bedrock-Running") === "1";
          setBedrockRunning(isRun);
          if (resp.status === 200) {
            const blob = await resp.blob();
            const nextUrl = URL.createObjectURL(blob);
            if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
            currentBlobUrl = nextUrl;
            if (active) setBedrockFrameUrl(nextUrl);
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 45));
      }
    };

    pullFrame();
    return () => {
      active = false;
      if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
    };
  }, [engineMode]);

  // Unified Input Dispatcher (routes to Real Bedrock 1.26.5203.0 OR Web 1.20/1.8.8 Engine)
  const sendMcInput = useCallback(
    (cmd: Record<string, unknown>) => {
      if (engineMode === "bedrock_live") {
        fetch(`${getBedrockApiBase()}/api/bedrock/input`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cmd),
        }).catch(() => {});
        // Also update simulated yaw/coords for HUD feedback in Bedrock Stream mode
        if (cmd.type === "LOOK") {
          mcStateRef.current.yaw = (mcStateRef.current.yaw + Number(cmd.dx || 0) * 0.25) % 360;
          mcStateRef.current.pitch = Math.max(
            -89,
            Math.min(89, mcStateRef.current.pitch + Number(cmd.dy || 0) * 0.25)
          );
        }
        return;
      }

      const win = iframeRef.current?.contentWindow as McBridgeWindow | null;
      if (win && typeof win.__obsidianInput === "function") {
        win.__obsidianInput(cmd);
      } else if (win) {
        win.postMessage({ __obsidianCmd: cmd }, "*");
      }
    },
    [engineMode]
  );

  const setMcKey = useCallback(
    (which: number, key: string, down: boolean, location = 0) => {
      sendMcInput({ type: "KEY", which, key, location, down });
    },
    [sendMcInput]
  );

  const tapMcKey = useCallback(
    (which: number, key: string, location = 0) => {
      setMcKey(which, key, true, location);
      setTimeout(() => setMcKey(which, key, false, location), 65);
    },
    [setMcKey]
  );

  useEffect(() => {
    const onResize = () => setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "OBSIDIAN_MC_GRAB") {
        mcStateRef.current.grabbed = !!e.data.grabbed;
        setUiState((prev) => ({ ...prev, grabbed: !!e.data.grabbed }));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const computedScale =
    uiScaleMode > 0
      ? uiScaleMode
      : viewportSize.w < 640
      ? 0.78
      : viewportSize.w < 1024
      ? 0.9
      : 1.0;

  const isTouchVisible =
    touchMode === "always" || viewportSize.w < 1024 || "ontouchstart" in window;

  // ─── 60 FPS Telemetry, 3D Waypoints Overlay & Xaero's Minimap Loop ──────────
  useEffect(() => {
    let animId = 0;
    let lastUiSync = 0;
    let lastMinimapSample = 0;
    let cachedMinimap: McMinimapSample | null = null;
    let cachedCenter = { x: 0, z: 0 };

    const loop = (now: number) => {
      if (engineMode !== "bedrock_live") {
        const win = iframeRef.current?.contentWindow as McBridgeWindow | null;
        if (win && typeof win.__obsidianGetState === "function") {
          const st = win.__obsidianGetState();
          mcStateRef.current = st;

          if (
            st.grabbed &&
            (Math.abs(crosshairOffsetRef.current.x) > 0.04 || Math.abs(crosshairOffsetRef.current.y) > 0.04)
          ) {
            sendMcInput({
              type: "LOOK",
              dx: crosshairOffsetRef.current.x * 14,
              dy: crosshairOffsetRef.current.y * 11,
            });
          }

          if (st.inWorld && typeof win.__obsidianSampleMinimap === "function" && now - lastMinimapSample > 250) {
            lastMinimapSample = now;
            const bx = Math.floor(st.x);
            const bz = Math.floor(st.z);
            const sample = win.__obsidianSampleMinimap(bx, bz, 28);
            if (sample) {
              cachedMinimap = sample;
              cachedCenter = { x: bx, z: bz };
            }

            // Auto-verify placed blocks in the world for active Redstone Schematic
            if (activeSchematic && schematicAnchor && typeof win.__obsidianGetBlock === "function") {
              let changed = false;
              const nextSteps = activeSchematic.steps.map((s) => {
                if (s.placed) return s;
                const bId = win.__obsidianGetBlock!(
                  schematicAnchor.x + s.dx,
                  schematicAnchor.y + s.dy,
                  schematicAnchor.z + s.dz
                );
                if (bId > 0 && bId !== 31 && bId !== 37 && bId !== 38) {
                  changed = true;
                  return { ...s, placed: true };
                }
                return s;
              });
              if (changed) {
                setActiveSchematic((prev) => (prev ? { ...prev, steps: nextSteps } : prev));
              }
            }
          }
        }
      } else {
        // In Bedrock Live mode, update position estimate when arrow keys are held so minimap/coords respond
        const st = mcStateRef.current;
        st.inWorld = true;
        st.ready = true;
        const yr = (st.yaw * Math.PI) / 180;
        const speed = 0.08;
        if (activeKeys.up) {
          st.x -= Math.sin(yr) * speed;
          st.z += Math.cos(yr) * speed;
        }
        if (activeKeys.down) {
          st.x += Math.sin(yr) * speed;
          st.z -= Math.cos(yr) * speed;
        }
        if (activeKeys.left) {
          st.x -= Math.cos(yr) * speed;
          st.z -= Math.sin(yr) * speed;
        }
        if (activeKeys.right) {
          st.x += Math.cos(yr) * speed;
          st.z += Math.sin(yr) * speed;
        }
        if (Math.abs(crosshairOffsetRef.current.x) > 0.04 || Math.abs(crosshairOffsetRef.current.y) > 0.04) {
          sendMcInput({
            type: "LOOK",
            dx: Math.round(crosshairOffsetRef.current.x * 18),
            dy: Math.round(crosshairOffsetRef.current.y * 14),
          });
        }
      }

      if (now - lastUiSync > 180) {
        lastUiSync = now;
        setUiState({ ...mcStateRef.current });

        const t = Date.now();
        clicksRef.current.left = clicksRef.current.left.filter((c) => t - c < 1000);
        clicksRef.current.right = clicksRef.current.right.filter((c) => t - c < 1000);
        setCpsLeft(clicksRef.current.left.length);
        setCpsRight(clicksRef.current.right.length);
      }

      // Render 3D Block-Precise Waypoints
      const wpCanvas = waypointCanvasRef.current;
      if (wpCanvas) {
        const ctx = wpCanvas.getContext("2d");
        if (ctx) {
          if (wpCanvas.width !== viewportSize.w || wpCanvas.height !== viewportSize.h) {
            wpCanvas.width = viewportSize.w;
            wpCanvas.height = viewportSize.h;
          }
          render3DWaypointsOverlay(ctx, wpCanvas.width, wpCanvas.height, mcStateRef.current);
        }
      }

      // Render Xaero's Minimap
      const mmCanvas = minimapCanvasRef.current;
      if (mmCanvas && (hud.showMinimap || showHudEditor)) {
        const mctx = mmCanvas.getContext("2d");
        if (mctx) {
          renderXaeroMinimapFromMc(mctx, mmCanvas.width, mcStateRef.current, cachedMinimap, cachedCenter);
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [
    viewportSize,
    hud,
    waypoints,
    waypointsVisible,
    showHudEditor,
    sendMcInput,
    engineMode,
    activeKeys,
    activeSchematic,
    schematicAnchor,
  ]);

  // ─── 3D Block-Precise Waypoints & Guided Redstone Hologram Overlay ──────────
  const render3DWaypointsOverlay = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    st: McOriginalState
  ) => {
    ctx.clearRect(0, 0, w, h);
    if (!st.inWorld) return;
    if ((!waypointsVisible || waypoints.length === 0) && (!activeSchematic || !schematicAnchor)) return;

    const eyeX = st.x;
    const eyeY = st.y + 1.62;
    const eyeZ = st.z;

    const fovRad = (70 * Math.PI) / 180;
    const focal = (h / 2.0) / Math.tan(fovRad / 2.0);
    const yr = (st.yaw * Math.PI) / 180;
    const pr = (st.pitch * Math.PI) / 180;

    const fx = -Math.sin(yr) * Math.cos(pr);
    const fy = -Math.sin(pr);
    const fz = Math.cos(yr) * Math.cos(pr);

    const rx = -Math.cos(yr);
    const ry = 0;
    const rz = -Math.sin(yr);

    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    const projectWorldPoint = (wx: number, wy: number, wz: number): [number, number] | null => {
      const dx = wx - eyeX;
      const dy = wy - eyeY;
      const dz = wz - eyeZ;
      const camZ = dx * fx + dy * fy + dz * fz;
      if (camZ < 0.25) return null;
      const camX = dx * rx + dy * ry + dz * rz;
      const camY = dx * ux + dy * uy + dz * uz;
      const sx = w / 2.0 + (camX / camZ) * focal;
      const sy = h / 2.0 - (camY / camZ) * focal;
      return [sx, sy];
    };

    // 1. Render Active Redstone Schematic 3D Hologram Blocks
    if (activeSchematic && schematicAnchor) {
      const nextUnplacedIdx = activeSchematic.steps.findIndex((s) => !s.placed);
      const pulse = 0.65 + 0.35 * Math.sin(performance.now() * 0.008);

      activeSchematic.steps.forEach((step, idx) => {
        const bx = schematicAnchor.x + step.dx;
        const by = schematicAnchor.y + step.dy;
        const bz = schematicAnchor.z + step.dz;
        const cx = bx + 0.5;
        const cy = by + 0.5;
        const cz = bz + 0.5;

        const isNext = idx === nextUnplacedIdx;
        const isDone = !!step.placed;
        const boxColor = isDone ? "#22c55e" : isNext ? "#facc15" : step.color;

        const corners = [
          projectWorldPoint(bx, by, bz),
          projectWorldPoint(bx + 1, by, bz),
          projectWorldPoint(bx, by + 1, bz),
          projectWorldPoint(bx + 1, by + 1, bz),
          projectWorldPoint(bx, by, bz + 1),
          projectWorldPoint(bx + 1, by, bz + 1),
          projectWorldPoint(bx, by + 1, bz + 1),
          projectWorldPoint(bx + 1, by + 1, bz + 1),
        ];

        if (corners.every((c) => c !== null)) {
          const edges = [
            [0, 1], [2, 3], [4, 5], [6, 7],
            [0, 2], [1, 3], [4, 6], [5, 7],
            [0, 4], [1, 5], [2, 6], [3, 7],
          ];
          ctx.save();
          ctx.strokeStyle = boxColor;
          ctx.globalAlpha = isDone ? 0.55 : isNext ? pulse : 0.72;
          ctx.lineWidth = isNext ? 3 : 1.75;
          ctx.beginPath();
          for (const [a, b] of edges) {
            const pa = corners[a]!;
            const pb = corners[b]!;
            ctx.moveTo(pa[0], pa[1]);
            ctx.lineTo(pb[0], pb[1]);
          }
          ctx.stroke();
          ctx.restore();
        }

        const proj = projectWorldPoint(cx, cy, cz);
        if (!proj) return;
        const [sx, sy] = proj;
        if (sx < -80 || sx > w + 80 || sy < -60 || sy > h + 60) return;

        ctx.save();
        ctx.font = isNext ? "bold 10px JetBrains Mono, monospace" : "bold 8px JetBrains Mono, monospace";
        ctx.textAlign = "center";

        if (isDone) {
          const doneTag = `✓ #${step.stepNumber} FATTO`;
          const tw = ctx.measureText(doneTag).width + 8;
          ctx.fillStyle = "rgba(6, 78, 59, 0.85)";
          ctx.fillRect(sx - tw / 2, sy - 7, tw, 14);
          ctx.fillStyle = "#4ade80";
          ctx.fillText(doneTag, sx, sy + 3);
        } else if (isNext) {
          const nextTag = `▶ PASSO #${step.stepNumber}: ${step.blockName} [PIAZZA QUI]`;
          const tw = ctx.measureText(nextTag).width + 14;
          ctx.fillStyle = "rgba(14, 15, 23, 0.92)";
          ctx.fillRect(sx - tw / 2, sy - 22, tw, 18);
          ctx.fillStyle = "#facc15";
          ctx.fillRect(sx - tw / 2, sy - 4, tw, 2);
          ctx.fillStyle = "#fef08a";
          ctx.fillText(nextTag, sx, sy - 10);

          const coordText = `Blocco (${bx}, ${by}, ${bz})`;
          ctx.font = "bold 8px JetBrains Mono, monospace";
          const cw = ctx.measureText(coordText).width + 8;
          ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
          ctx.fillRect(sx - cw / 2, sy + 2, cw, 12);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(coordText, sx, sy + 10.5);
        } else {
          const stepBadge = `#${step.stepNumber}`;
          ctx.fillStyle = "rgba(14, 15, 23, 0.8)";
          ctx.fillRect(sx - 10, sy - 7, 20, 13);
          ctx.fillStyle = step.color;
          ctx.fillText(stepBadge, sx, sy + 2.5);
        }
        ctx.restore();
      });
    }

    if (!waypointsVisible) return;

    for (const wp of waypoints) {
      if (!wp.enabled) continue;
      const bx = Math.floor(wp.x);
      const by = Math.floor(wp.y);
      const bz = Math.floor(wp.z);
      const cx = bx + 0.5;
      const cy = by + 0.5;
      const cz = bz + 0.5;

      const dist = Math.round(Math.hypot(cx - eyeX, cy - eyeY, cz - eyeZ));

      if (dist < 64) {
        const corners = [
          projectWorldPoint(bx, by, bz),
          projectWorldPoint(bx + 1, by, bz),
          projectWorldPoint(bx, by + 1, bz),
          projectWorldPoint(bx + 1, by + 1, bz),
          projectWorldPoint(bx, by, bz + 1),
          projectWorldPoint(bx + 1, by, bz + 1),
          projectWorldPoint(bx, by + 1, bz + 1),
          projectWorldPoint(bx + 1, by + 1, bz + 1),
        ];
        if (corners.every((c) => c !== null)) {
          const edges = [
            [0, 1], [2, 3], [4, 5], [6, 7],
            [0, 2], [1, 3], [4, 6], [5, 7],
            [0, 4], [1, 5], [2, 6], [3, 7],
          ];
          ctx.save();
          ctx.strokeStyle = wp.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (const [a, b] of edges) {
            const pa = corners[a]!;
            const pb = corners[b]!;
            ctx.moveTo(pa[0], pa[1]);
            ctx.lineTo(pb[0], pb[1]);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      const proj = projectWorldPoint(cx, cy, cz);
      if (!proj) continue;
      const [sx, sy] = proj;
      if (sx < -80 || sx > w + 80 || sy < -60 || sy > h + 60) continue;

      if (dist < 240) {
        ctx.fillStyle = `${wp.color}40`;
        ctx.fillRect(sx - 1.5, 0, 3, h);
      }

      ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
      ctx.fillRect(sx - 8, sy - 8, 16, 16);
      ctx.fillStyle = wp.color;
      ctx.fillRect(sx - 6.5, sy - 6.5, 13, 13);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 9px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText((wp.name[0] || "W").toUpperCase(), sx, sy + 3);

      const label = `${wp.name}  ${dist}m`;
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = "rgba(14, 15, 23, 0.82)";
      ctx.fillRect(sx - tw / 2, sy - 24, tw, 14);
      ctx.fillStyle = wp.color;
      ctx.fillRect(sx - tw / 2, sy - 10, tw, 1.5);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(label, sx, sy - 14);

      if (dist < 32) {
        const blockCoords = `${bx} ${by} ${bz}`;
        ctx.font = "bold 8px JetBrains Mono, monospace";
        const bw = ctx.measureText(blockCoords).width + 8;
        ctx.fillStyle = "rgba(14, 15, 23, 0.72)";
        ctx.fillRect(sx - bw / 2, sy + 10, bw, 12);
        ctx.fillStyle = "#d1d5db";
        ctx.fillText(blockCoords, sx, sy + 18.5);
      }
    }
  };

  // ─── Xaero's Minimap Renderer ───────────────────────────────────────────────
  const renderXaeroMinimapFromMc = (
    ctx: CanvasRenderingContext2D,
    size: number,
    st: McOriginalState,
    sample: McMinimapSample | null,
    sampleCenter: { x: number; z: number }
  ) => {
    const rotateMap = hud.minimapRotate ?? true;
    const isCircle = hud.minimapShape === "circle";
    const zoom = hud.minimapZoom ?? 2;
    const blocksPerPixel = zoom === 1 ? 0.55 : zoom === 3 ? 0.28 : zoom === 4 ? 0.2 : 0.38;

    ctx.clearRect(0, 0, size, size);
    ctx.save();

    const half = size / 2;
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(half, half, half - 2, 0, Math.PI * 2);
      ctx.clip();
    }

    const rad = rotateMap ? ((180 - st.yaw) * Math.PI) / 180 : 0;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const stepPx = 2;
    for (let py = 0; py < size; py += stepPx) {
      const dy = py - half;
      for (let px = 0; px < size; px += stepPx) {
        const dx = px - half;
        const wdx = (dx * cos + dy * sin) * blocksPerPixel;
        const wdz = (-dx * sin + dy * cos) * blocksPerPixel;
        const wx = Math.floor(st.x + wdx);
        const wz = Math.floor(st.z + wdz);

        let cr = 94,
          cg = 157,
          cb = 52;

        if (sample && st.inWorld) {
          const r = sample.radius;
          const gridSize = sample.size;
          const gx = wx - sampleCenter.x + r;
          const gz = wz - sampleCenter.z + r;
          if (gx >= 0 && gx < gridSize && gz >= 0 && gz < gridSize) {
            const idx = gz * gridSize + gx;
            const surfY = sample.heights[idx];
            const bId = sample.blocks[idx];
            const baseRgb = MC_BLOCK_COLORS[bId] || [94, 157, 52];
            const northIdx = Math.max(0, gz - 1) * gridSize + gx;
            const westIdx = gz * gridSize + Math.max(0, gx - 1);
            const dh = surfY - sample.heights[northIdx] + (surfY - sample.heights[westIdx]);
            const shade = Math.max(0.68, Math.min(1.32, 1.0 + dh * 0.11));
            cr = Math.min(255, Math.max(0, Math.round(baseRgb[0] * shade)));
            cg = Math.min(255, Math.max(0, Math.round(baseRgb[1] * shade)));
            cb = Math.min(255, Math.max(0, Math.round(baseRgb[2] * shade)));
          }
        } else {
          // Procedural topographic terrain preview when chunk provider is warming up
          const hVal = Math.sin(wx * 0.08) * Math.cos(wz * 0.08) * 6 + Math.sin((wx + wz) * 0.04) * 4;
          const hNorth = Math.sin(wx * 0.08) * Math.cos((wz - 1) * 0.08) * 6 + Math.sin((wx + wz - 1) * 0.04) * 4;
          const shade = Math.max(0.75, Math.min(1.25, 1.0 + (hVal - hNorth) * 0.14));
          if (hVal < -2.2) {
            cr = Math.round(46 * shade);
            cg = Math.round(92 * shade);
            cb = Math.round(198 * shade);
          } else {
            cr = Math.round(94 * shade);
            cg = Math.round(157 * shade);
            cb = Math.round(52 * shade);
          }
        }

        if (hud.minimapChunkGrid && ((wx & 15) === 0 || (wz & 15) === 0)) {
          cr = Math.round(cr * 0.72);
          cg = Math.round(cg * 0.72);
          cb = Math.round(cb * 0.72);
        }

        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillRect(px, py, stepPx, stepPx);
      }
    }

    if (sample && (hud.minimapEntities ?? true)) {
      for (const ent of sample.entities) {
        const edx = ent.x - st.x;
        const edz = ent.z - st.z;
        const sxOff = rotateMap ? edx * cos - edz * sin : edx;
        const syOff = rotateMap ? edx * sin + edz * cos : edz;
        const ex = half + sxOff / blocksPerPixel;
        const ey = half + syOff / blocksPerPixel;
        if (ex < 4 || ex > size - 4 || ey < 4 || ey > size - 4) continue;
        ctx.fillStyle = "#000000";
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
        ctx.fillStyle = "#ff2e2e";
        ctx.fillRect(ex - 1.5, ey - 1.5, 3, 3);
      }
    }

    // Waypoints on Minimap (centered on exact block + clamped to perimeter)
    for (const wp of waypoints) {
      if (!wp.enabled) continue;
      const wdx = Math.floor(wp.x) + 0.5 - st.x;
      const wdz = Math.floor(wp.z) + 0.5 - st.z;
      let rx = (rotateMap ? wdx * cos - wdz * sin : wdx) / blocksPerPixel;
      let ry = (rotateMap ? wdx * sin + wdz * cos : wdz) / blocksPerPixel;

      const maxOff = half - 7;
      if (isCircle) {
        const d = Math.hypot(rx, ry);
        if (d > maxOff) {
          rx = (rx / d) * maxOff;
          ry = (ry / d) * maxOff;
        }
      } else {
        const m = Math.max(Math.abs(rx), Math.abs(ry));
        if (m > maxOff) {
          rx = (rx / m) * maxOff;
          ry = (ry / m) * maxOff;
        }
      }

      const wx = half + rx;
      const wy = half + ry;
      ctx.fillStyle = "#000000";
      ctx.fillRect(wx - 5, wy - 5, 10, 10);
      ctx.fillStyle = wp.color;
      ctx.fillRect(wx - 4, wy - 4, 8, 8);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 8px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText((wp.name[0] || "W").toUpperCase(), wx, wy + 3);
    }

    // Center Player Arrow
    ctx.save();
    ctx.translate(half, half);
    if (!rotateMap) {
      ctx.rotate(((180 + st.yaw) * Math.PI) / 180);
    }
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(3.8, 3.8);
    ctx.lineTo(0, 1.5);
    ctx.lineTo(-3.8, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  };

  // ─── Drag & Drop HUD Module Helpers ─────────────────────────────────────────
  const startHudDrag = (moduleId: string, clientX: number, clientY: number, currentX: number, currentY: number) => {
    if (!showHudEditor) return;
    setSelectedHudModule(moduleId);
    setDraggingHud(moduleId);
    dragStartRef.current = { mx: clientX, my: clientY, ox: currentX, oy: currentY };
  };

  const onHudPointerMove = (clientX: number, clientY: number) => {
    if (!draggingHud || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dx = (clientX - dragStartRef.current.mx) / rect.width;
    const dy = (clientY - dragStartRef.current.my) / rect.height;
    const nx = Math.max(0.01, Math.min(0.92, dragStartRef.current.ox + dx));
    const ny = Math.max(0.01, Math.min(0.88, dragStartRef.current.oy + dy));

    if (draggingHud === "info") {
      updateHud("infoX", nx);
      updateHud("infoY", ny);
    } else if (draggingHud === "keystrokes") {
      updateHud("keystrokesX", nx);
      updateHud("keystrokesY", ny);
    } else if (draggingHud === "minimap") {
      updateHud("minimapX", nx);
      updateHud("minimapY", ny);
    } else if (draggingHud === "compass") {
      updateHud("compassX", nx);
      updateHud("compassY", ny);
    }
  };

  const adjustHudModuleScale = (moduleId: string, delta: number) => {
    const keyMap: Record<string, keyof HudSettings> = {
      info: "infoScale",
      keystrokes: "keystrokesScale",
      minimap: "minimapScale",
      compass: "compassScale",
    };
    const k = keyMap[moduleId];
    if (!k) return;
    const cur = (hud[k] as number) || 1.0;
    const next = Math.max(0.5, Math.min(2.0, Math.round((cur + delta) * 10) / 10));
    updateHud(k, next as never);
  };

  const resetAllHudPositions = () => {
    updateHud("infoX", 0.01);
    updateHud("infoY", 0.02);
    updateHud("infoScale", 1.0);
    updateHud("keystrokesX", 0.01);
    updateHud("keystrokesY", 0.34);
    updateHud("keystrokesScale", 1.0);
    updateHud("minimapX", 0.84);
    updateHud("minimapY", 0.02);
    updateHud("minimapScale", 1.0);
    updateHud("compassX", 0.36);
    updateHud("compassY", 0.015);
    updateHud("compassScale", 1.0);
  };

  const infoX = (hud.infoX ?? 0.01) * 100;
  const infoY = (hud.infoY ?? 0.02) * 100;
  const infoScale = (hud.infoScale ?? 1.0) * computedScale;

  const ksX = (hud.keystrokesX ?? 0.01) * 100;
  const ksY = (hud.keystrokesY ?? 0.34) * 100;
  const ksScale = (hud.keystrokesScale ?? 1.0) * computedScale;

  const mapX = (hud.minimapX ?? 0.84) * 100;
  const mapY = (hud.minimapY ?? 0.02) * 100;
  const mapScale = (hud.minimapScale ?? 1.0) * computedScale;
  const mapSizePx = Math.round((hud.minimapSize || 112) * mapScale);

  const compX = (hud.compassX ?? 0.36) * 100;
  const compY = (hud.compassY ?? 0.015) * 100;
  const compScale = (hud.compassScale ?? 1.0) * computedScale;

  const mapRotRad = (hud.minimapRotate ?? true) ? ((180 - uiState.yaw) * Math.PI) / 180 : 0;
  const badgePos = (angleRad: number) => {
    const r = mapSizePx / 2;
    const a = angleRad + mapRotRad;
    let dx = Math.cos(a) * r;
    let dy = Math.sin(a) * r;
    if (hud.minimapShape !== "circle") {
      const m = Math.max(Math.abs(dx), Math.abs(dy));
      if (m > 0) {
        dx = (dx / m) * r;
        dy = (dy / m) * r;
      }
    }
    return { left: `${r + dx}px`, top: `${r + dy}px` };
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={(e) => {
        if (draggingHud) onHudPointerMove(e.clientX, e.clientY);
      }}
      onMouseUp={() => setDraggingHud(null)}
      onTouchMove={(e) => {
        if (draggingHud && e.touches[0]) {
          onHudPointerMove(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
      onTouchEnd={() => setDraggingHud(null)}
      className="fixed inset-0 z-50 bg-[#090912] overflow-hidden select-none touch-none"
    >
      {/* ─── 1. GAME ENGINE LAYER: BEDROCK LIVE 1.26.5203.0 OR WEB 1.20 / 1.8.8 ─ */}
      {engineMode === "bedrock_live" ? (
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = (e.clientX - rect.left) / rect.width;
            const ny = (e.clientY - rect.top) / rect.height;
            sendMcInput({ type: "MOUSE_BTN", button: 0, down: true, nx, ny });
            setTimeout(() => sendMcInput({ type: "MOUSE_BTN", button: 0, down: false }), 60);
          }}
          className="w-full h-full relative flex items-center justify-center bg-[#090912]"
        >
          {bedrockFrameUrl ? (
            <img
              src={bedrockFrameUrl}
              alt="Minecraft Bedrock Edition 1.26.5203.0 Live Stream"
              className="w-full h-full object-contain pointer-events-none select-none"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-center p-6 max-w-md">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <Play size={28} />
              </div>
              <h2 className="text-lg font-black text-white">
                Minecraft Bedrock Edition v1.26.5203.0 (Ultima Versione)
              </h2>
              <p className="text-xs text-white/60">
                Avvia e trasmetti in diretta il vero Minecraft Bedrock Edition con i controlli a frecce, il mirino (+) e la HUD di Obsidian!
              </p>
              <button
                onClick={handleLaunchBedrock}
                className="btn-primary px-5 py-2.5 text-xs font-black flex items-center gap-2"
              >
                <Play size={14} />
                Avvia Minecraft Bedrock 1.26.5203.0
              </button>
            </div>
          )}

          {!bedrockRunning && bedrockFrameUrl && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-black/85 border border-emerald-500/50 flex items-center gap-3">
              <span className="text-xs text-white/80 font-bold">
                Finestra Minecraft Bedrock non ancora in primo piano
              </span>
              <button
                onClick={handleLaunchBedrock}
                className="px-3 py-1 rounded-lg bg-emerald-500 text-white text-xs font-black"
              >
                Apri Bedrock 1.26
              </button>
            </div>
          )}
        </div>
      ) : (
        <iframe
          key={engineMode}
          ref={iframeRef}
          src={engineMode === "web_120" ? "./minecraft-1.20.html" : "./minecraft-original.html"}
          title="Minecraft Original Engine"
          className="w-full h-full border-0 block"
          allow="autoplay; fullscreen; pointer-lock"
        />
      )}

      {/* ─── 2. 3D BLOCK-PRECISE WAYPOINTS OVERLAY CANVAS ───────────────────── */}
      <canvas ref={waypointCanvasRef} className="fixed inset-0 pointer-events-none z-10" />

      {/* ─── 3. CENTER CROSSHAIR POINTER (`+` MIRINO) ───────────────────────── */}
      <div
        style={{
          transform: `translate(calc(-50% + ${crosshairOffset.x}px), calc(-50% + ${crosshairOffset.y}px))`,
        }}
        className="fixed left-1/2 top-1/2 z-20 pointer-events-none flex items-center justify-center transition-transform duration-75"
      >
        <div className="relative w-6 h-6 flex items-center justify-center">
          <div className="w-5 h-[2px] bg-white shadow-[0_0_4px_#000,0_0_2px_rgba(168,85,247,0.9)]" />
          <div className="h-5 w-[2px] bg-white shadow-[0_0_4px_#000,0_0_2px_rgba(168,85,247,0.9)] absolute" />
          <div className="w-1.5 h-1.5 rounded-full border border-obsidian-400/90 absolute" />
        </div>
      </div>

      {/* ─── 4. CUSTOMIZABLE OBSIDIAN HUD OVERLAY ──────────────────────────── */}
      {hudVisible && (
        <>
          {/* MODULE 1: INFO PANEL */}
          <div
            onMouseDown={(e) => startHudDrag("info", e.clientX, e.clientY, hud.infoX ?? 0.01, hud.infoY ?? 0.02)}
            onTouchStart={(e) =>
              e.touches[0] &&
              startHudDrag("info", e.touches[0].clientX, e.touches[0].clientY, hud.infoX ?? 0.01, hud.infoY ?? 0.02)
            }
            style={{
              left: `${infoX}%`,
              top: `${infoY}%`,
              transform: `scale(${infoScale})`,
              transformOrigin: "top left",
              backgroundColor: hud.hudBackground
                ? `rgba(13, 13, 22, ${(hud.hudOpacity ?? 75) / 100})`
                : "transparent",
            }}
            className={`fixed z-20 px-2.5 py-2 rounded font-mono text-[11px] leading-snug transition-shadow ${
              hud.hudBorder ? "border-l-2 border-obsidian-400" : ""
            } ${
              showHudEditor
                ? `cursor-move ring-2 ${selectedHudModule === "info" ? "ring-obsidian-400" : "ring-white/30"}`
                : "pointer-events-none"
            }`}
          >
            <div className="font-black text-obsidian-400 tracking-wider text-[10px] mb-0.5">
              OBSIDIAN {engineMode === "bedrock_live" ? "BEDROCK 1.26" : engineMode === "web_120" ? "1.20+" : "1.8.8"}
            </div>
            {hud.showFps && (
              <div className="flex justify-between gap-4">
                <span className="text-white/50">FPS</span>
                <span className="text-white font-bold">{uiState.fps}</span>
              </div>
            )}
            {hud.showCps && (
              <div className="flex justify-between gap-4">
                <span className="text-white/50">CPS</span>
                <span className="text-white font-bold">
                  {cpsLeft} | {cpsRight}
                </span>
              </div>
            )}
            {hud.showCoords && (
              <div className="flex justify-between gap-4">
                <span className="text-white/50">Blocco</span>
                <span className="text-white font-bold">
                  {Math.floor(uiState.x)} {Math.floor(uiState.y)} {Math.floor(uiState.z)}
                </span>
              </div>
            )}
          </div>

          {/* MODULE 2: KEYSTROKES HUD */}
          {(hud.showKeystrokes || showHudEditor) && (
            <div
              onMouseDown={(e) =>
                startHudDrag("keystrokes", e.clientX, e.clientY, hud.keystrokesX ?? 0.01, hud.keystrokesY ?? 0.34)
              }
              onTouchStart={(e) =>
                e.touches[0] &&
                startHudDrag(
                  "keystrokes",
                  e.touches[0].clientX,
                  e.touches[0].clientY,
                  hud.keystrokesX ?? 0.01,
                  hud.keystrokesY ?? 0.34
                )
              }
              style={{
                left: `${ksX}%`,
                top: `${ksY}%`,
                transform: `scale(${ksScale})`,
                transformOrigin: "top left",
              }}
              className={`fixed z-20 flex flex-col gap-0.5 font-mono text-[10px] font-bold ${
                showHudEditor
                  ? `cursor-move p-1 rounded ring-2 ${
                      selectedHudModule === "keystrokes" ? "ring-obsidian-400" : "ring-white/30"
                    }`
                  : "pointer-events-none"
              }`}
            >
              <div className="flex justify-center">
                <div
                  className={`w-6 h-6 flex items-center justify-center rounded border ${
                    activeKeys.up
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  W
                </div>
              </div>
              <div className="flex gap-0.5">
                <div
                  className={`w-6 h-6 flex items-center justify-center rounded border ${
                    activeKeys.left
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  A
                </div>
                <div
                  className={`w-6 h-6 flex items-center justify-center rounded border ${
                    activeKeys.down
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  S
                </div>
                <div
                  className={`w-6 h-6 flex items-center justify-center rounded border ${
                    activeKeys.right
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  D
                </div>
              </div>
              <div className="flex gap-0.5">
                <div
                  className={`flex-1 h-5 flex items-center justify-center rounded border text-[9px] ${
                    activeKeys.lmb
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  LMB
                </div>
                <div
                  className={`flex-1 h-5 flex items-center justify-center rounded border text-[9px] ${
                    activeKeys.rmb
                      ? "bg-obsidian-500 border-white text-white"
                      : "bg-[#0d0d16]/80 border-white/15 text-white/70"
                  }`}
                >
                  RMB
                </div>
              </div>
            </div>
          )}

          {/* MODULE 3: XAERO'S MINIMAP REPLICA */}
          {(hud.showMinimap || showHudEditor) && (
            <div
              onMouseDown={(e) =>
                startHudDrag("minimap", e.clientX, e.clientY, hud.minimapX ?? 0.84, hud.minimapY ?? 0.02)
              }
              onTouchStart={(e) =>
                e.touches[0] &&
                startHudDrag(
                  "minimap",
                  e.touches[0].clientX,
                  e.touches[0].clientY,
                  hud.minimapX ?? 0.84,
                  hud.minimapY ?? 0.02
                )
              }
              style={{
                left: `${mapX}%`,
                top: `${mapY}%`,
              }}
              className={`fixed z-20 flex flex-col items-center font-mono ${
                showHudEditor
                  ? `cursor-move p-1 rounded ring-2 ${
                      selectedHudModule === "minimap" ? "ring-obsidian-400" : "ring-white/30"
                    }`
                  : "pointer-events-none"
              }`}
            >
              <div
                className={`relative bg-[#090a0f] border-2 border-[#3e4252] shadow-[0_0_0_1px_#000,0_8px_20px_rgba(0,0,0,0.75)] ${
                  hud.minimapShape === "circle" ? "rounded-full" : "rounded-none"
                }`}
                style={{ width: mapSizePx, height: mapSizePx }}
              >
                <canvas
                  ref={minimapCanvasRef}
                  width={112}
                  height={112}
                  className={`w-full h-full block ${hud.minimapShape === "circle" ? "rounded-full" : ""}`}
                />

                {(
                  [
                    { label: "N", angle: -Math.PI / 2, isNorth: true },
                    { label: "E", angle: 0, isNorth: false },
                    { label: "S", angle: Math.PI / 2, isNorth: false },
                    { label: "W", angle: Math.PI, isNorth: false },
                  ] as const
                ).map((c) => {
                  const pos = badgePos(c.angle);
                  return (
                    <span
                      key={c.label}
                      style={pos}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-1 bg-[#08090e] text-[9px] leading-tight border ${
                        c.isNorth
                          ? "border-red-500/80 font-black text-red-400"
                          : "border-white/25 font-bold text-white"
                      }`}
                    >
                      {c.label}
                    </span>
                  );
                })}
              </div>

              <div className="mt-2 text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                <p className="text-[10px] font-bold text-white">
                  X: {Math.floor(uiState.x)} Y: {Math.floor(uiState.y)} Z: {Math.floor(uiState.z)}
                </p>
              </div>
            </div>
          )}

          {/* MODULE 4: TOP COMPASS */}
          {(hud.showActiveWaypoint || showHudEditor) && (
            <div
              onMouseDown={(e) =>
                startHudDrag("compass", e.clientX, e.clientY, hud.compassX ?? 0.36, hud.compassY ?? 0.015)
              }
              onTouchStart={(e) =>
                e.touches[0] &&
                startHudDrag(
                  "compass",
                  e.touches[0].clientX,
                  e.touches[0].clientY,
                  hud.compassX ?? 0.36,
                  hud.compassY ?? 0.015
                )
              }
              style={{
                left: `${compX}%`,
                top: `${compY}%`,
                transform: `scale(${compScale})`,
                transformOrigin: "top left",
              }}
              className={`fixed z-20 w-56 h-6 bg-[#0d0d16]/85 border-b-2 border-obsidian-500 flex items-center justify-between px-3 font-mono text-[10px] font-bold overflow-hidden ${
                showHudEditor
                  ? `cursor-move ring-2 ${selectedHudModule === "compass" ? "ring-obsidian-400" : "ring-white/30"}`
                  : "pointer-events-none"
              }`}
            >
              {(["S", "SO", "O", "NO", "N", "NE", "E", "SE"] as const).map((dir, i) => {
                const rel = wrapAngle(i * 45 - uiState.yaw);
                if (Math.abs(rel) > 95) return null;
                const leftPct = 50 + (rel / 95) * 46;
                return (
                  <span
                    key={dir}
                    style={{ left: `${leftPct}%` }}
                    className={`absolute -translate-x-1/2 ${
                      dir === "N" ? "text-red-400 font-black" : i % 2 === 0 ? "text-white" : "text-white/50"
                    }`}
                  >
                    {dir}
                  </span>
                );
              })}
              <div className="absolute left-1/2 bottom-0 w-0.5 h-2 bg-white -translate-x-1/2" />
            </div>
          )}
        </>
      )}

      {/* ─── 5. TOP CONTROL BAR (Bedrock 1.26 / Web 1.20 / HUD / Waypoints / Wi-Fi PWA) ─ */}
      <div
        className="fixed top-2 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0d0d16]/90 border border-white/15 backdrop-blur-md shadow-xl max-w-[96vw]"
        style={{ transform: `translateX(-50%) scale(${Math.max(0.75, computedScale)})` }}
      >
        {/* Engine Switcher: Bedrock 1.26.5203 Live vs Web 1.20+ vs 1.8.8 */}
        <button
          onClick={handleLaunchBedrock}
          className={`px-2 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-all ${
            engineMode === "bedrock_live"
              ? "bg-emerald-500 text-white shadow-glow"
              : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25"
          }`}
          title="Gioca a Minecraft Bedrock Edition v1.26.5203.0 (Ultima Versione) in diretta nella PWA!"
        >
          <Play size={11} />
          <span>Bedrock 1.26 (Live)</span>
        </button>

        <button
          onClick={() => setEngineMode("web_120")}
          className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all ${
            engineMode === "web_120"
              ? "bg-obsidian-500 text-white shadow-glow"
              : "bg-white/5 text-white/75 hover:bg-white/15"
          }`}
          title="Minecraft 1.20+ Web Engine (Netherite, Warden, Cherry, Deepslate)"
        >
          MC 1.20+ (PWA)
        </button>

        <button
          onClick={() => setEngineMode("web_188")}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
            engineMode === "web_188"
              ? "bg-sky-500 text-white"
              : "bg-white/5 text-white/60 hover:bg-white/15"
          }`}
        >
          MC 1.8.8
        </button>

        <button
          onClick={() => {
            const nextGrab = !uiState.grabbed;
            sendMcInput({ type: "SET_GRAB", grabbed: nextGrab });
            if (!nextGrab) tapMcKey(27, "Escape");
          }}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
            uiState.grabbed
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
          }`}
        >
          {uiState.grabbed ? <Crosshair size={11} /> : <Pause size={11} />}
          <span>{uiState.grabbed ? "Mirino (+)" : "Menu"}</span>
        </button>

        <button
          onClick={() => setShowHudEditor((v) => !v)}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all ${
            showHudEditor
              ? "bg-obsidian-500 text-white shadow-glow"
              : "bg-obsidian-500/20 text-obsidian-300 border border-obsidian-500/40"
          }`}
        >
          <Sliders size={11} />
          <span>HUD</span>
        </button>

        <button
          onClick={() => setShowWaypointModal(true)}
          className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-bold text-white flex items-center gap-1"
        >
          <Compass size={11} className="text-obsidian-400" />
          <span>Waypoint</span>
        </button>

        <button
          onClick={() => setShowBuilderModal(true)}
          className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 transition-all ${
            activeSchematic
              ? "bg-amber-500 text-black shadow-glow"
              : "bg-red-500/20 border border-red-500/50 text-red-300 hover:bg-red-500/30"
          }`}
          title="Costruttore Guidato Redstone & Ologrammi 3D (Mostra dove piazzare i blocchi e segna come FATTO!)"
        >
          <Cpu size={11} />
          <span>
            {activeSchematic
              ? `Redstone (${activeSchematic.steps.filter((s) => s.placed).length}/${activeSchematic.steps.length})`
              : "Redstone AI"}
          </span>
        </button>

        <button
          onClick={() => setShowMobileConnectModal(true)}
          className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[10px] font-bold flex items-center gap-1"
          title="Connetti iOS / Android o Scarica Add-On .mcpack per Bedrock"
        >
          <Wifi size={11} />
          <span>iOS/Android</span>
        </button>

        <button
          onClick={() =>
            setUiScaleMode((s) => (s === 0 ? 0.85 : s === 0.85 ? 1.0 : s === 1.0 ? 1.15 : 0))
          }
          className="px-1.5 py-1 rounded-lg bg-white/5 hover:bg-white/15 text-[10px] font-mono text-white/80"
        >
          {uiScaleMode === 0 ? "Auto" : `${Math.round(uiScaleMode * 100)}%`}
        </button>

        <button
          onClick={onExit}
          className="p-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/40 text-rose-300"
          title="Torna al Launcher"
        >
          <X size={13} />
        </button>
      </div>

      {/* ─── 6. INTERACTIVE HUD EDITOR DRAWER ───────────────────────────────── */}
      {showHudEditor && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md rounded-2xl bg-[#0e0f18]/95 border border-obsidian-500/50 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                <Sliders size={14} className="text-obsidian-400" />
                EDITOR HUD OBSIDIAN (Trascina i Moduli sullo Schermo)
              </h3>
              <p className="text-[10px] text-white/50">
                Tocca o trascina qualsiasi modulo HUD per spostarlo o ridimensionarlo.
              </p>
            </div>
            <button
              onClick={resetAllHudPositions}
              className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-[10px] font-bold flex items-center gap-1"
            >
              <RotateCcw size={11} />
              Reset
            </button>
          </div>

          {selectedHudModule && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <span className="text-[11px] font-bold text-obsidian-300 uppercase font-mono">
                Modulo: {selectedHudModule}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => adjustHudModuleScale(selectedHudModule, -0.1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white"
                >
                  <Minus size={12} />
                </button>
                <span className="text-[11px] font-mono text-white px-1">Dimensione</span>
                <button
                  onClick={() => adjustHudModuleScale(selectedHudModule, 0.1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white"
                >
                  <Plus size={12} />
                </button>
              </div>
              {selectedHudModule === "minimap" && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      updateHud("minimapShape", hud.minimapShape === "circle" ? "square" : "circle")
                    }
                    className="px-2 py-1 rounded bg-obsidian-500/20 border border-obsidian-500/40 text-[10px] font-bold text-obsidian-200"
                  >
                    {hud.minimapShape === "circle" ? "Cerchio" : "Quadrata"}
                  </button>
                  <button
                    onClick={() => updateHud("minimapRotate", !(hud.minimapRotate ?? true))}
                    className="px-2 py-1 rounded bg-white/5 border border-white/15 text-[10px] font-bold text-white/80"
                  >
                    {(hud.minimapRotate ?? true) ? "Ruota: ON" : "Nord Fisso"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── 7. MOBILE DIRECTIONAL ARROW PAD (▲ ▼ ◄ ►) — BOTTOM LEFT ────────── */}
      {isTouchVisible && (
        <div
          style={{
            transform: `scale(${computedScale})`,
            transformOrigin: "bottom left",
          }}
          className="fixed left-3 bottom-3 z-30 flex flex-col items-center gap-1 select-none"
        >
          {/* Top Row: Sneak + Forward (▲) + Inv (E) */}
          <div className="flex items-center gap-1">
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                const next = !activeKeys.sneak;
                setActiveKeys((k) => ({ ...k, sneak: next }));
                setMcKey(16, "Shift", next, 1);
              }}
              onClick={() => {
                const next = !activeKeys.sneak;
                setActiveKeys((k) => ({ ...k, sneak: next }));
                setMcKey(16, "Shift", next, 1);
              }}
              className={`w-11 h-11 rounded-xl border font-bold text-[9px] flex flex-col items-center justify-center transition-all ${
                activeKeys.sneak
                  ? "bg-amber-500/80 border-white text-white shadow-glow"
                  : "bg-[#13141e]/80 border-white/20 text-white/70"
              }`}
            >
              <span>SNEAK</span>
            </button>

            {/* UP ARROW ▲ (W) */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, up: true }));
                setMcKey(87, "w", true);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, up: false }));
                setMcKey(87, "w", false);
              }}
              onMouseDown={() => {
                setActiveKeys((k) => ({ ...k, up: true }));
                setMcKey(87, "w", true);
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, up: false }));
                setMcKey(87, "w", false);
              }}
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg transition-all ${
                activeKeys.up
                  ? "bg-obsidian-500/90 border-white text-white scale-95 shadow-glow"
                  : "bg-[#13141e]/85 border-white/25 text-white hover:border-obsidian-400"
              }`}
            >
              <ArrowUp size={26} strokeWidth={2.5} />
            </button>

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                tapMcKey(69, "e");
              }}
              onClick={() => tapMcKey(69, "e")}
              className="w-11 h-11 rounded-xl bg-[#13141e]/80 border border-white/20 hover:border-obsidian-400 text-white/85 font-bold text-[9px] flex flex-col items-center justify-center gap-0.5"
              title="Apri/Chiudi Inventario (E)"
            >
              <Package size={13} />
              <span>INV</span>
            </button>
          </div>

          {/* Middle Row: LEFT (◄) + SPRINT + RIGHT (►) */}
          <div className="flex items-center gap-1">
            {/* LEFT ARROW ◄ (A) */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, left: true }));
                setMcKey(65, "a", true);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, left: false }));
                setMcKey(65, "a", false);
              }}
              onMouseDown={() => {
                setActiveKeys((k) => ({ ...k, left: true }));
                setMcKey(65, "a", true);
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, left: false }));
                setMcKey(65, "a", false);
              }}
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg transition-all ${
                activeKeys.left
                  ? "bg-obsidian-500/90 border-white text-white scale-95 shadow-glow"
                  : "bg-[#13141e]/85 border-white/25 text-white hover:border-obsidian-400"
              }`}
            >
              <ArrowLeft size={26} strokeWidth={2.5} />
            </button>

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                const next = !activeKeys.sprint;
                setActiveKeys((k) => ({ ...k, sprint: next }));
                setMcKey(17, "Control", next, 1);
              }}
              onClick={() => {
                const next = !activeKeys.sprint;
                setActiveKeys((k) => ({ ...k, sprint: next }));
                setMcKey(17, "Control", next, 1);
              }}
              className={`w-12 h-12 rounded-xl border text-[9px] font-black flex items-center justify-center transition-all ${
                activeKeys.sprint
                  ? "bg-obsidian-600/90 border-obsidian-300 text-white shadow-glow"
                  : "bg-[#0d0d16]/85 border-white/15 text-white/60"
              }`}
            >
              CORSA
            </button>

            {/* RIGHT ARROW ► (D) */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, right: true }));
                setMcKey(68, "d", true);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, right: false }));
                setMcKey(68, "d", false);
              }}
              onMouseDown={() => {
                setActiveKeys((k) => ({ ...k, right: true }));
                setMcKey(68, "d", true);
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, right: false }));
                setMcKey(68, "d", false);
              }}
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg transition-all ${
                activeKeys.right
                  ? "bg-obsidian-500/90 border-white text-white scale-95 shadow-glow"
                  : "bg-[#13141e]/85 border-white/25 text-white hover:border-obsidian-400"
              }`}
            >
              <ArrowRight size={26} strokeWidth={2.5} />
            </button>
          </div>

          {/* Bottom Row: Chat (T) + DOWN ARROW (▼) + F5 */}
          <div className="flex items-center gap-1">
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                tapMcKey(84, "t");
              }}
              onClick={() => tapMcKey(84, "t")}
              className="w-11 h-11 rounded-xl bg-[#13141e]/80 border border-white/20 hover:border-obsidian-400 text-white/85 font-bold text-[9px] flex flex-col items-center justify-center gap-0.5"
            >
              <MessageSquare size={13} />
              <span>CHAT</span>
            </button>

            {/* DOWN ARROW ▼ (S) */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, down: true }));
                setMcKey(83, "s", true);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, down: false }));
                setMcKey(83, "s", false);
              }}
              onMouseDown={() => {
                setActiveKeys((k) => ({ ...k, down: true }));
                setMcKey(83, "s", true);
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, down: false }));
                setMcKey(83, "s", false);
              }}
              className={`w-14 h-14 rounded-2xl border flex items-center justify-center shadow-lg transition-all ${
                activeKeys.down
                  ? "bg-obsidian-500/90 border-white text-white scale-95 shadow-glow"
                  : "bg-[#13141e]/85 border-white/25 text-white hover:border-obsidian-400"
              }`}
            >
              <ArrowDown size={26} strokeWidth={2.5} />
            </button>

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                tapMcKey(116, "F5");
              }}
              onClick={() => tapMcKey(116, "F5")}
              className="w-11 h-11 rounded-xl bg-[#13141e]/80 border border-white/20 hover:border-obsidian-400 text-white/85 font-bold text-[9px] flex flex-col items-center justify-center gap-0.5"
            >
              <Camera size={13} />
              <span>F5</span>
            </button>
          </div>
        </div>
      )}

      {/* ─── 8. RIGHT TOUCH ACTION PAD + MIRINO (+) LOOK JOYSTICK ──────────── */}
      {isTouchVisible && (
        <div
          style={{
            transform: `scale(${computedScale})`,
            transformOrigin: "bottom right",
          }}
          className="fixed right-3 bottom-3 z-30 flex flex-col items-end gap-2 select-none"
        >
          {/* Crosshair (+) Look Trackpad / Joystick */}
          <div
            onTouchStart={(e) => {
              e.preventDefault();
              const t = e.changedTouches[0];
              if (!t) return;
              if (!mcStateRef.current.grabbed) {
                sendMcInput({ type: "SET_GRAB", grabbed: true });
              }
              lookPadTouchRef.current = {
                id: t.identifier,
                startX: t.clientX,
                startY: t.clientY,
                lastX: t.clientX,
                lastY: t.clientY,
              };
            }}
            onTouchMove={(e) => {
              e.preventDefault();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === lookPadTouchRef.current.id) {
                  const dx = t.clientX - lookPadTouchRef.current.lastX;
                  const dy = t.clientY - lookPadTouchRef.current.lastY;
                  lookPadTouchRef.current.lastX = t.clientX;
                  lookPadTouchRef.current.lastY = t.clientY;
                  sendMcInput({ type: "LOOK", dx: dx * 2.4, dy: dy * 2.2 });

                  const ox = Math.max(-1, Math.min(1, (t.clientX - lookPadTouchRef.current.startX) / 45));
                  const oy = Math.max(-1, Math.min(1, (t.clientY - lookPadTouchRef.current.startY) / 45));
                  crosshairOffsetRef.current = { x: ox * 0.45, y: oy * 0.45 };
                  setCrosshairOffset({ x: ox * 18, y: oy * 18 });
                  break;
                }
              }
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              lookPadTouchRef.current.id = null;
              crosshairOffsetRef.current = { x: 0, y: 0 };
              setCrosshairOffset({ x: 0, y: 0 });
            }}
            className="w-28 h-24 rounded-2xl bg-[#13141e]/75 border border-obsidian-500/50 flex flex-col items-center justify-center text-white/80 shadow-xl relative overflow-hidden cursor-grab active:cursor-grabbing"
          >
            <Crosshair size={20} className="text-obsidian-400 mb-0.5" />
            <span className="text-[9px] font-bold tracking-wider uppercase text-white/80">
              Muovi Mirino (+)
            </span>
            <span className="text-[8px] text-white/45">Trascina per guardare</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Attack / Mine Block Button */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                clicksRef.current.left.push(Date.now());
                setActiveKeys((k) => ({ ...k, lmb: true }));
                sendMcInput({ type: "MOUSE_BTN", button: 0, down: true });
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, lmb: false }));
                sendMcInput({ type: "MOUSE_BTN", button: 0, down: false });
              }}
              onMouseDown={() => {
                clicksRef.current.left.push(Date.now());
                setActiveKeys((k) => ({ ...k, lmb: true }));
                sendMcInput({ type: "MOUSE_BTN", button: 0, down: true });
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, lmb: false }));
                sendMcInput({ type: "MOUSE_BTN", button: 0, down: false });
              }}
              className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center text-white font-bold text-[10px] shadow-lg transition-all ${
                activeKeys.lmb
                  ? "bg-rose-500 border-white scale-95"
                  : "bg-rose-500/80 hover:bg-rose-500 border-rose-300/60"
              }`}
            >
              <Sword size={18} />
              <span>Scava</span>
            </button>

            {/* Place Block / Use Button */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                clicksRef.current.right.push(Date.now());
                setActiveKeys((k) => ({ ...k, rmb: true }));
                sendMcInput({ type: "MOUSE_BTN", button: 2, down: true });
                handlePlaceBlockCheck();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, rmb: false }));
                sendMcInput({ type: "MOUSE_BTN", button: 2, down: false });
              }}
              onMouseDown={() => {
                clicksRef.current.right.push(Date.now());
                setActiveKeys((k) => ({ ...k, rmb: true }));
                sendMcInput({ type: "MOUSE_BTN", button: 2, down: true });
                handlePlaceBlockCheck();
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, rmb: false }));
                sendMcInput({ type: "MOUSE_BTN", button: 2, down: false });
              }}
              className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center text-white font-bold text-[10px] shadow-lg transition-all ${
                activeKeys.rmb
                  ? "bg-sky-500 border-white scale-95"
                  : "bg-sky-500/80 hover:bg-sky-500 border-sky-300/60"
              }`}
            >
              <Box size={18} />
              <span>Piazza</span>
            </button>

            {/* Jump Button */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, jump: true }));
                setMcKey(32, " ", true);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                setActiveKeys((k) => ({ ...k, jump: false }));
                setMcKey(32, " ", false);
              }}
              onMouseDown={() => {
                setActiveKeys((k) => ({ ...k, jump: true }));
                setMcKey(32, " ", true);
              }}
              onMouseUp={() => {
                setActiveKeys((k) => ({ ...k, jump: false }));
                setMcKey(32, " ", false);
              }}
              className={`w-14 h-14 rounded-2xl border flex flex-col items-center justify-center text-white font-bold text-[10px] shadow-lg transition-all ${
                activeKeys.jump
                  ? "bg-obsidian-500 border-white scale-95"
                  : "bg-[#13141e]/90 border-white/25"
              }`}
            >
              <ArrowUp size={20} />
              <span>Salta</span>
            </button>
          </div>
        </div>
      )}

      {/* ─── 9. TOUCH HOTBAR SELECTOR (1–9) FOR MOBILE ─────────────────────── */}
      {isTouchVisible && (
        <div
          className="fixed bottom-1 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-1.5 py-1 rounded-xl bg-[#0d0d16]/75 border border-white/15 backdrop-blur-sm"
          style={{
            transform: `translateX(-50%) scale(${Math.max(0.72, computedScale * 0.85)})`,
            transformOrigin: "bottom center",
          }}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((slotNum, idx) => (
            <button
              key={slotNum}
              onTouchStart={(e) => {
                e.preventDefault();
                setSelectedSlot(idx);
                tapMcKey(48 + slotNum, String(slotNum));
              }}
              onClick={() => {
                setSelectedSlot(idx);
                tapMcKey(48 + slotNum, String(slotNum));
              }}
              className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center transition-all ${
                selectedSlot === idx
                  ? "bg-obsidian-500/80 border border-white text-white shadow-glow"
                  : "bg-black/40 border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              {slotNum}
            </button>
          ))}
        </div>
      )}

      {/* ─── 10. MOBILE iOS / ANDROID CONNECTION & BEDROCK .MCPACK MODAL ───── */}
      {showMobileConnectModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111218] border border-obsidian-500/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Smartphone size={18} className="text-obsidian-400" />
                Gioca da iOS & Android (PWA + Bedrock 1.26)
              </h2>
              <button
                onClick={() => setShowMobileConnectModal(false)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/60"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
                <p className="font-bold text-obsidian-300">
                  1. Link Diretto PWA per iPhone / iPad / Android (Stessa Rete Wi-Fi):
                </p>
                {lanUrls.length > 0 ? (
                  lanUrls.map((u) => (
                    <div
                      key={u}
                      className="flex items-center justify-between bg-black/50 px-2.5 py-1.5 rounded-lg font-mono text-[11px] text-emerald-300 border border-emerald-500/30"
                    >
                      <span>{u}</span>
                      <button
                        onClick={() => navigator.clipboard.writeText(u)}
                        className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-sans font-bold"
                      >
                        Copia
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-white/50 font-mono">http://&lt;IP-DEL-PC&gt;:25580/?mobile=1</p>
                )}
                <p className="text-[10px] text-white/50">
                  Apri questo link su Safari (iOS) o Chrome (Android) e premi &quot;Aggiungi a schermata Home&quot; per installare la PWA!
                </p>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                <p className="font-bold text-emerald-300">
                  2. Add-On Ufficiale Obsidian Client per Minecraft Bedrock (1.26+):
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href="./Obsidian-Client-Bedrock-1.26.mcpack"
                    download="Obsidian-Client-Bedrock-1.26.mcpack"
                    className="py-2 px-3 rounded-xl bg-obsidian-500 hover:bg-obsidian-400 text-white font-bold flex items-center justify-center gap-1.5 text-center"
                  >
                    <Download size={13} />
                    <span>Scarica .mcpack</span>
                  </a>
                  <a
                    href="minecraft://"
                    className="py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold flex items-center justify-center gap-1.5 text-center"
                  >
                    <ExternalLink size={13} />
                    <span>Apri Bedrock App</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── 11. WAYPOINTS MODAL IN-GAME (Exact Block Precision!) ──────────── */}
      {showWaypointModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#111218] border border-obsidian-500/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Compass size={18} className="text-obsidian-400" />
                Waypoint su Blocco Preciso
              </h2>
              <button
                onClick={() => setShowWaypointModal(false)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/60"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={wpName}
                  onChange={(e) => setWpName(e.target.value)}
                  placeholder="Nome waypoint (es: Base, Diamanti)..."
                  className="input-field text-xs flex-1"
                />
                <input
                  type="color"
                  value={wpColor}
                  onChange={(e) => setWpColor(e.target.value)}
                  className="w-9 h-9 rounded-lg bg-transparent border border-white/10 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const bx = Math.floor(mcStateRef.current.x);
                    const by = Math.floor(mcStateRef.current.y);
                    const bz = Math.floor(mcStateRef.current.z);
                    addWaypoint({
                      name: wpName.trim() || `Waypoint ${waypoints.length + 1}`,
                      x: bx,
                      y: by,
                      z: bz,
                      dimension: "overworld",
                      color: wpColor,
                      icon: "diamond",
                      enabled: true,
                    });
                    setWpName("");
                  }}
                  className="btn-primary text-xs py-2 px-3 flex items-center justify-center gap-1.5"
                >
                  <span>
                    + Blocco Player ({Math.floor(uiState.x)}, {Math.floor(uiState.y)}, {Math.floor(uiState.z)})
                  </span>
                </button>

                <button
                  onClick={() => {
                    const tb = mcStateRef.current.targetBlock;
                    const bx = tb.hit ? tb.bx : Math.floor(mcStateRef.current.x);
                    const by = tb.hit ? tb.by : Math.floor(mcStateRef.current.y);
                    const bz = tb.hit ? tb.bz : Math.floor(mcStateRef.current.z);
                    addWaypoint({
                      name: wpName.trim() || `Waypoint ${waypoints.length + 1}`,
                      x: bx,
                      y: by,
                      z: bz,
                      dimension: "overworld",
                      color: wpColor,
                      icon: "diamond",
                      enabled: true,
                    });
                    setWpName("");
                  }}
                  className="py-2 px-3 rounded-xl bg-obsidian-500/20 hover:bg-obsidian-500/35 border border-obsidian-400/50 text-obsidian-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Crosshair size={13} />
                  <span>
                    + Blocco Mirato{" "}
                    {uiState.targetBlock.hit
                      ? `(${uiState.targetBlock.bx}, ${uiState.targetBlock.by}, ${uiState.targetBlock.bz})`
                      : ""}
                  </span>
                </button>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5">
              {waypoints.length === 0 ? (
                <p className="text-xs text-white/40 text-center py-4">
                  Nessun waypoint creato. Premi &quot;+ Blocco Player&quot; o &quot;+ Blocco Mirato&quot; per salvare il blocco esatto!
                </p>
              ) : (
                waypoints.map((wp) => (
                  <div
                    key={wp.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: wp.color }}
                      />
                      <div>
                        <p className="text-xs font-bold text-white">{wp.name}</p>
                        <p className="text-[10px] font-mono text-white/40">
                          Blocco XYZ: {Math.floor(wp.x)}, {Math.floor(wp.y)}, {Math.floor(wp.z)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => toggleWaypoint(wp.id)}
                        className={`px-2 py-1 rounded text-[10px] font-bold ${
                          wp.enabled ? "bg-emerald-500/20 text-emerald-400" : "bg-white/5 text-white/40"
                        }`}
                      >
                        {wp.enabled ? "ON" : "OFF"}
                      </button>
                      <button
                        onClick={() => removeWaypoint(wp.id)}
                        className="p-1 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500/30"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── 12. FLOATING ACTIVE REDSTONE SCHEMATIC GUIDE HUD ──────────────── */}
      {activeSchematic && schematicAnchor && (
        <div
          style={{
            transform: `scale(${Math.max(0.78, computedScale * 0.9)})`,
            transformOrigin: "top right",
          }}
          className="fixed right-3 top-36 z-30 w-72 rounded-2xl bg-[#0d0e17]/92 border border-amber-500/50 p-3 shadow-2xl backdrop-blur-md space-y-2"
        >
          {(() => {
            const doneCount = activeSchematic.steps.filter((s) => s.placed).length;
            const totalCount = activeSchematic.steps.length;
            const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 100;
            const nextStep = activeSchematic.steps.find((s) => !s.placed);

            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Cpu size={14} className="text-amber-400 shrink-0" />
                    <span className="text-[11px] font-black text-white truncate">
                      {activeSchematic.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => activateAndAnchorSchematic(activeSchematic)}
                      className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-300 text-[9px] font-bold flex items-center gap-0.5"
                      title="Sposta l'ologramma davanti a te"
                    >
                      <MapPin size={9} />
                      <span>Ancora Qui</span>
                    </button>
                    <button
                      onClick={() => setActiveSchematic(null)}
                      className="p-0.5 rounded bg-white/5 hover:bg-white/15 text-white/50"
                      title="Chiudi guida"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono">
                    <span className="text-white/60">
                      Blocchi piazzati: <strong className="text-white">{doneCount}/{totalCount}</strong>
                    </span>
                    <span className="text-emerald-400 font-bold">{pct}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    />
                  </div>
                </div>

                {/* Next Step Active Instruction or Completion Banner */}
                {nextStep ? (
                  <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/40 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-amber-300 uppercase">
                        ▶ Passo #{nextStep.stepNumber}: {nextStep.blockName}
                      </span>
                      <span className="text-[9px] font-mono text-white/70">
                        ({schematicAnchor.x + nextStep.dx}, {schematicAnchor.y + nextStep.dy},{" "}
                        {schematicAnchor.z + nextStep.dz})
                      </span>
                    </div>
                    <p className="text-[10px] text-white/85 leading-snug">{nextStep.hint}</p>
                    <button
                      onClick={() => {
                        setActiveSchematic((prev) =>
                          prev
                            ? {
                                ...prev,
                                steps: prev.steps.map((s) =>
                                  s.id === nextStep.id ? { ...s, placed: true } : s
                                ),
                              }
                            : prev
                        );
                      }}
                      className="w-full mt-1 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-black text-[10px] flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 size={11} />
                      <span>Segna Blocco #{nextStep.stepNumber} come FATTO ✓</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-center space-y-1">
                    <p className="text-xs font-black text-emerald-300">
                      🎉 COSTRUZIONE COMPLETATA!
                    </p>
                    <p className="text-[10px] text-white/80">
                      Tutti i {totalCount} blocchi sono stati piazzati e verificati!
                    </p>
                  </div>
                )}

                {/* Compact Step Checklist */}
                <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
                  {activeSchematic.steps.map((step) => (
                    <button
                      key={step.id}
                      onClick={() => {
                        setActiveSchematic((prev) =>
                          prev
                            ? {
                                ...prev,
                                steps: prev.steps.map((s) =>
                                  s.id === step.id ? { ...s, placed: !s.placed } : s
                                ),
                              }
                            : prev
                        );
                      }}
                      className={`w-full flex items-center justify-between px-2 py-1 rounded-lg text-left text-[10px] border transition-all ${
                        step.placed
                          ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300 line-through opacity-80"
                          : nextStep?.id === step.id
                            ? "bg-amber-500/20 border-amber-400 text-white font-bold"
                            : "bg-white/[0.03] border-white/10 text-white/70"
                      }`}
                    >
                      <span className="truncate">
                        #{step.stepNumber} {step.blockName}
                      </span>
                      <span className="font-mono text-[9px] shrink-0 ml-1">
                        {step.placed ? "FATTO ✓" : `(${step.dx},${step.dy},${step.dz})`}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ─── 13. GUIDED REDSTONE & SCHEMATIC 3D BUILDER MODAL ──────────────── */}
      {showBuilderModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-[#111218] border border-amber-500/50 p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Cpu size={18} className="text-amber-400" />
                Costruttore Guidato Redstone & Ologrammi 3D (AI)
              </h2>
              <button
                onClick={() => setShowBuilderModal(false)}
                className="p-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/60"
              >
                <X size={16} />
              </button>
            </div>

            {/* AI Prompt Generator */}
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
              <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles size={13} />
                Dimmi cosa vuoi costruire (o quali blocchi usare):
              </label>
              <textarea
                rows={2}
                value={builderPrompt}
                onChange={(e) => setBuilderPrompt(e.target.value)}
                placeholder="Es: Costruire una macchina con la redstone che ti dà dei pezzi di carta per alcuni minerali..."
                className="input-field text-xs w-full resize-none"
              />
              <button
                onClick={() => {
                  const generated = generateSchematicFromPrompt(builderPrompt);
                  activateAndAnchorSchematic(generated);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-red-500 hover:from-amber-400 hover:to-red-400 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Sparkles size={14} />
                <span>Genera Progetto & Mostra Ologramma 3D Dove Piazzare i Blocchi!</span>
              </button>
            </div>

            {/* Ready-to-Build Redstone Presets */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-white/80">
                Oppure scegli un Progetto Redstone pronto (Ologramma Passo-Passo + Auto-Spunta FATTO ✓):
              </p>
              <div className="space-y-2">
                {PRESET_REDSTONE_SCHEMATICS.map((preset) => (
                  <div
                    key={preset.id}
                    className="p-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 flex items-center justify-between gap-3 transition-all"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-black text-amber-300">{preset.title}</p>
                      <p className="text-[11px] text-white/70">{preset.subtitle}</p>
                      <p className="text-[10px] text-white/45 line-clamp-2">{preset.description}</p>
                    </div>
                    <button
                      onClick={() => activateAndAnchorSchematic(preset)}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs shrink-0 flex items-center gap-1"
                    >
                      <MapPin size={12} />
                      <span>Piazza ({preset.steps.length} blocchi)</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Custom Individual Block to Active Schematic */}
            {activeSchematic && (
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                <p className="text-xs font-bold text-obsidian-300">
                  + Aggiungi un blocco personalizzato al progetto attivo ({activeSchematic.title}):
                </p>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={customBlockName}
                    onChange={(e) => setCustomBlockName(e.target.value)}
                    placeholder="Nome blocco (es. Ripetitore)"
                    className="input-field text-xs col-span-2"
                  />
                  <input
                    type="number"
                    value={customBlockDx}
                    onChange={(e) => setCustomBlockDx(Number(e.target.value))}
                    placeholder="dX"
                    className="input-field text-xs"
                    title="Offset X"
                  />
                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={customBlockDy}
                      onChange={(e) => setCustomBlockDy(Number(e.target.value))}
                      placeholder="dY"
                      className="input-field text-xs w-1/2"
                      title="Offset Y"
                    />
                    <input
                      type="number"
                      value={customBlockDz}
                      onChange={(e) => setCustomBlockDz(Number(e.target.value))}
                      placeholder="dZ"
                      className="input-field text-xs w-1/2"
                      title="Offset Z"
                    />
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!customBlockName.trim()) return;
                    setActiveSchematic((prev) => {
                      if (!prev) return prev;
                      const nextNum = prev.steps.length + 1;
                      return {
                        ...prev,
                        steps: [
                          ...prev.steps,
                          {
                            id: `manual-${Date.now()}`,
                            stepNumber: nextNum,
                            dx: customBlockDx,
                            dy: customBlockDy,
                            dz: customBlockDz,
                            blockName: customBlockName.trim(),
                            blockId: "minecraft:redstone_wire",
                            legacyIds: [55, 1],
                            color: "#a855f7",
                            hint: `Piazza ${customBlockName.trim()} alla posizione (${customBlockDx}, ${customBlockDy}, ${customBlockDz}).`,
                            placed: false,
                          },
                        ],
                      };
                    });
                    setCustomBlockName("");
                  }}
                  className="py-1.5 px-3 rounded-lg bg-obsidian-500 hover:bg-obsidian-400 text-white text-xs font-bold"
                >
                  + Aggiungi Blocco allo Schema
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MinecraftWebClient;
