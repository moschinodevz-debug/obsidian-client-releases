import React, { useState } from "react";
import {
  MapPin,
  Plus,
  Trash2,
  Copy,
  Download,
  Upload,
  Check,
  Compass,
  Navigation,
  Globe,
  Flame,
  Sparkles,
  Eye,
  EyeOff,
  Edit2,
  X,
  Shield,
  Home,
  Gem,
  Crosshair,
  Skull,
  ShoppingBag,
  Pickaxe,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type { Waypoint } from "../types/electron";

const COLOR_OPTIONS = [
  { id: "#a855f7", label: "Viola Obsidian", bg: "bg-purple-500" },
  { id: "#3b82f6", label: "Blu Zaffiro", bg: "bg-blue-500" },
  { id: "#10b981", label: "Verde Smeraldo", bg: "bg-emerald-500" },
  { id: "#ef4444", label: "Rosso Rubino", bg: "bg-rose-500" },
  { id: "#f59e0b", label: "Oro Topazio", bg: "bg-amber-500" },
  { id: "#ec4899", label: "Rosa Quarzo", bg: "bg-pink-500" },
  { id: "#06b6d4", label: "Ciano Diamante", bg: "bg-cyan-500" },
];

interface WaypointIconDef {
  id: string;
  label: string;
  icon: LucideIcon;
}

const WAYPOINT_ICONS: WaypointIconDef[] = [
  { id: "base",     label: "Base",      icon: Shield },
  { id: "home",     label: "Casa",      icon: Home },
  { id: "portal",   label: "Portale",   icon: Sparkles },
  { id: "diamond",  label: "Diamanti",  icon: Gem },
  { id: "fortress", label: "Fortezza",  icon: Crosshair },
  { id: "death",    label: "Morte",     icon: Skull },
  { id: "shop",     label: "Shop",      icon: ShoppingBag },
  { id: "cave",     label: "Miniera",   icon: Pickaxe },
];

const renderWpIcon = (iconId: string, size = 15) => {
  const found = WAYPOINT_ICONS.find((i) => i.id === iconId);
  const IconComp = found ? found.icon : MapPin;
  return <IconComp size={size} />;
};

const WaypointsPage: React.FC = () => {
  const {
    waypoints,
    addWaypoint,
    removeWaypoint,
    toggleWaypoint,
    updateWaypoint,
    exportWaypoints,
    importWaypoints,
    waypointKey,
    setWaypointKey,
  } = useApp();

  // Current Player Coordinates for distance tracking
  const [playerX, setPlayerX] = useState<number>(0);
  const [playerY, setPlayerY] = useState<number>(64);
  const [playerZ, setPlayerZ] = useState<number>(0);

  // Form State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [coordX, setCoordX] = useState(0);
  const [coordY, setCoordY] = useState(64);
  const [coordZ, setCoordZ] = useState(0);
  const [dimension, setDimension] = useState<"overworld" | "nether" | "end">("overworld");
  const [color, setColor] = useState("#a855f7");
  const [icon, setIcon] = useState("base");

  // Notifications
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState(false);
  const [importNotice, setImportNotice] = useState(false);

  const calculateDistance = (wpX: number, wpY: number, wpZ: number) => {
    const dx = wpX - playerX;
    const dy = wpY - playerY;
    const dz = wpZ - playerZ;
    return Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
  };

  const calculateDirection = (wpX: number, wpZ: number) => {
    const dx = wpX - playerX;
    const dz = wpZ - playerZ;
    const angle = (Math.atan2(dz, dx) * 180) / Math.PI;
    if (angle >= -22.5 && angle < 22.5) return "Est (E)";
    if (angle >= 22.5 && angle < 67.5) return "Sud-Est (SE)";
    if (angle >= 67.5 && angle < 112.5) return "Sud (S)";
    if (angle >= 112.5 && angle < 157.5) return "Sud-Ovest (SO)";
    if (angle >= 157.5 || angle < -157.5) return "Ovest (O)";
    if (angle >= -157.5 && angle < -112.5) return "Nord-Ovest (NO)";
    if (angle >= -112.5 && angle < -67.5) return "Nord (N)";
    return "Nord-Est (NE)";
  };

  const handleOpenNew = () => {
    setEditingId(null);
    setName("");
    setCoordX(playerX);
    setCoordY(playerY);
    setCoordZ(playerZ);
    setDimension("overworld");
    setColor("#a855f7");
    setIcon("base");
    setShowModal(true);
  };

  const handleOpenEdit = (wp: Waypoint) => {
    setEditingId(wp.id);
    setName(wp.name);
    setCoordX(wp.x);
    setCoordY(wp.y);
    setCoordZ(wp.z);
    setDimension(wp.dimension);
    setColor(wp.color);
    setIcon(wp.icon);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingId) {
      await updateWaypoint(editingId, {
        name: name.trim(),
        x: Math.floor(Number(coordX)),
        y: Math.floor(Number(coordY)),
        z: Math.floor(Number(coordZ)),
        dimension,
        color,
        icon,
      });
    } else {
      await addWaypoint({
        name: name.trim(),
        x: Math.floor(Number(coordX)),
        y: Math.floor(Number(coordY)),
        z: Math.floor(Number(coordZ)),
        dimension,
        color,
        icon,
        enabled: true,
      });
    }
    setShowModal(false);
  };

  const handleCopyTp = (wp: Waypoint) => {
    const cmd = `/tp @p ${Math.floor(wp.x)} ${Math.floor(wp.y)} ${Math.floor(wp.z)}`;
    navigator.clipboard.writeText(cmd);
    setCopiedId(wp.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExport = async () => {
    const success = await exportWaypoints();
    if (success) {
      setExportNotice(true);
      setTimeout(() => setExportNotice(false), 2500);
    }
  };

  const handleImport = async () => {
    const success = await importWaypoints();
    if (success) {
      setImportNotice(true);
      setTimeout(() => setImportNotice(false), 2500);
    }
  };

  return (
    <div className="flex flex-col h-full p-6 gap-5 animate-fade-in overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Compass className="text-obsidian-400" size={24} />
            Waypoint Clientside
          </h1>
          <p className="text-sm text-white/40 mt-0.5">
            Gestisci coordinate, radar in tempo reale e punti di interesse salvati nel client
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-semibold transition-all"
            title="Esporta in file JSON"
          >
            <Download size={13} />
            Esporta
          </button>

          <button
            onClick={handleImport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-semibold transition-all"
            title="Importa da file JSON"
          >
            <Upload size={13} />
            Importa
          </button>

          <button
            onClick={handleOpenNew}
            className="btn-primary flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold"
          >
            <Plus size={15} />
            Nuovo Waypoint
          </button>
        </div>
      </div>

      {/* Notifications */}
      {exportNotice && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <Check size={14} /> Waypoints esportati con successo nel file JSON!
        </div>
      )}
      {importNotice && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2 animate-fade-in">
          <Check size={14} /> Waypoints importati con successo nel client!
        </div>
      )}

      {/* In-Game Keybind Configurator */}
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4 border border-obsidian-500/30 bg-obsidian-950/40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-obsidian-500/20 border border-obsidian-500/40 flex items-center justify-center text-obsidian-300 font-black text-sm shadow-glow">
            {waypointKey}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white">Tasto Rapido Creazione Waypoint in Gioco</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-obsidian-500/20 text-obsidian-300 border border-obsidian-500/30 font-semibold">
                In-Game Mod
              </span>
            </div>
            <p className="text-[11px] text-white/50">
              Premi questo tasto mentre giochi per salvare all'istante le coordinate correnti.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-white/50 font-medium">Scegli Tasto:</label>
          <select
            value={waypointKey}
            onChange={(e) => setWaypointKey(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-dark-900 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold focus:outline-none focus:border-obsidian-400 cursor-pointer"
          >
            {["B", "V", "C", "N", "M", "X", "Z", "P", "K", "G", "J", "F7", "R", "U", "Y", "O"].map((k) => (
              <option key={k} value={k}>
                Tasto [{k}] {k === "B" ? "(Predefinito)" : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Player Position Simulator / Radar tracker */}
      <div className="glass-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-obsidian-500/20 border border-obsidian-500/30 flex items-center justify-center text-obsidian-300">
            <Navigation size={18} />
          </div>
          <div>
            <p className="text-xs font-bold text-white">Coordinate Attuali Giocatore (Radar 3D)</p>
            <p className="text-[11px] text-white/40">Inserisci la tua posizione per calcolare distanze e bussola</p>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <div className="flex items-center gap-1 bg-black/40 border border-white/10 px-2.5 py-1.5 rounded-lg">
            <span className="text-rose-400 font-bold">X:</span>
            <input
              type="number"
              value={playerX}
              onChange={(e) => setPlayerX(Number(e.target.value))}
              className="w-16 bg-transparent text-white text-center focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 bg-black/40 border border-white/10 px-2.5 py-1.5 rounded-lg">
            <span className="text-emerald-400 font-bold">Y:</span>
            <input
              type="number"
              value={playerY}
              onChange={(e) => setPlayerY(Number(e.target.value))}
              className="w-12 bg-transparent text-white text-center focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 bg-black/40 border border-white/10 px-2.5 py-1.5 rounded-lg">
            <span className="text-sky-400 font-bold">Z:</span>
            <input
              type="number"
              value={playerZ}
              onChange={(e) => setPlayerZ(Number(e.target.value))}
              className="w-16 bg-transparent text-white text-center focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Waypoints List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-white/40 px-1 font-semibold">
          <span>{waypoints.length} WAYPOINT SALVATI</span>
          <span>{waypoints.filter((w) => w.enabled).length} ATTIVI IN HUD</span>
        </div>

        {waypoints.length === 0 ? (
          <div className="glass-panel p-8 text-center text-white/40 space-y-2">
            <MapPin size={32} className="mx-auto text-white/20" />
            <p className="text-sm font-semibold">Nessun waypoint registrato</p>
            <p className="text-xs">Fai clic su "Nuovo Waypoint" per salvare la tua prima base o portale!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {waypoints.map((wp) => {
              const dist = calculateDistance(wp.x, wp.y, wp.z);
              const dir = calculateDirection(wp.x, wp.z);

              return (
                <div
                  key={wp.id}
                  className={`glass-panel p-4 flex flex-col justify-between transition-all relative overflow-hidden ${
                    wp.enabled ? "border-l-4" : "opacity-60"
                  }`}
                  style={{ borderLeftColor: wp.color }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shadow-md"
                        style={{ backgroundColor: `${wp.color}25`, border: `1px solid ${wp.color}50`, color: wp.color }}
                      >
                        {renderWpIcon(wp.icon, 16)}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white leading-tight">{wp.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-bold"
                            style={{ backgroundColor: `${wp.color}15`, color: wp.color }}
                          >
                            {wp.dimension}
                          </span>
                          <span className="text-[11px] font-mono text-white/40">
                            {dist}m • {dir}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => toggleWaypoint(wp.id)}
                        className={`p-1.5 rounded-lg transition-all ${
                          wp.enabled ? "text-emerald-400 bg-emerald-500/10" : "text-white/20 hover:text-white/40"
                        }`}
                        title={wp.enabled ? "Disattiva da HUD" : "Attiva in HUD"}
                      >
                        {wp.enabled ? <Eye size={14} /> : <EyeOff size={14} />}
                      </button>

                      <button
                        onClick={() => handleOpenEdit(wp)}
                        className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-all"
                        title="Modifica"
                      >
                        <Edit2 size={13} />
                      </button>

                      <button
                        onClick={() => removeWaypoint(wp.id)}
                        className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
                        title="Elimina"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Coordinates & Actions */}
                  <div className="mt-3 pt-3 border-t border-white/[0.05] flex items-center justify-between">
                    <div className="font-mono text-xs text-white/60">
                      Blocco X: <span className="text-white font-bold">{Math.floor(wp.x)}</span> Y:{" "}
                      <span className="text-white font-bold">{Math.floor(wp.y)}</span> Z:{" "}
                      <span className="text-white font-bold">{Math.floor(wp.z)}</span>
                    </div>

                    <button
                      onClick={() => handleCopyTp(wp)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-[11px] font-mono transition-all"
                      title="Copia comando /tp"
                    >
                      {copiedId === wp.id ? (
                        <>
                          <Check size={11} className="text-emerald-400" />
                          <span className="text-emerald-400">Copiato!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={11} />
                          <span>/tp</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Aggiungi / Modifica Waypoint */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass-panel w-full max-w-md p-6 relative border border-white/15 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-base font-black text-white">
                {editingId ? "Modifica Waypoint" : "Nuovo Waypoint"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-white/40 hover:text-white transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-white/70 block mb-1">Nome Waypoint</label>
                <input
                  type="text"
                  required
                  placeholder="es. Portale Nether o Fortezza"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field text-xs w-full"
                />
              </div>

              {/* Coordinates */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-xs font-semibold text-rose-400 block mb-1">Coord X</label>
                  <input
                    type="number"
                    required
                    value={coordX}
                    onChange={(e) => setCoordX(Number(e.target.value))}
                    className="input-field text-xs font-mono text-center w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-emerald-400 block mb-1">Coord Y (Altezza)</label>
                  <input
                    type="number"
                    required
                    value={coordY}
                    onChange={(e) => setCoordY(Number(e.target.value))}
                    className="input-field text-xs font-mono text-center w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-sky-400 block mb-1">Coord Z</label>
                  <input
                    type="number"
                    required
                    value={coordZ}
                    onChange={(e) => setCoordZ(Number(e.target.value))}
                    className="input-field text-xs font-mono text-center w-full"
                  />
                </div>
              </div>

              {/* Dimension */}
              <div>
                <label className="text-xs font-semibold text-white/70 block mb-1">Dimensione</label>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(["overworld", "nether", "end"] as const).map((dim) => (
                    <button
                      key={dim}
                      type="button"
                      onClick={() => setDimension(dim)}
                      className={`py-1.5 rounded-lg border font-bold capitalize transition-all ${
                        dimension === dim
                          ? "bg-obsidian-600/30 border-obsidian-500 text-obsidian-300 shadow-glow"
                          : "glass-card text-white/40 hover:text-white"
                      }`}
                    >
                      {dim}
                    </button>
                  ))}
                </div>
              </div>

              {/* Icon Selector */}
              <div>
                <label className="text-xs font-semibold text-white/70 block mb-1">Icona</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {WAYPOINT_ICONS.map((item) => {
                    const IconComponent = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setIcon(item.id)}
                        className={`flex items-center justify-center gap-1.5 p-2 rounded-lg border text-[11px] font-semibold transition-all ${
                          icon === item.id
                            ? "bg-obsidian-500/20 border-obsidian-500 text-obsidian-300 shadow-glow"
                            : "glass-card text-white/50 hover:text-white"
                        }`}
                      >
                        <IconComponent size={13} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Selector */}
              <div>
                <label className="text-xs font-semibold text-white/70 block mb-1">Colore Indicatore</label>
                <div className="flex gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColor(c.id)}
                      className={`w-6 h-6 rounded-full transition-all border-2 ${
                        color === c.id ? "scale-125 border-white shadow-glow" : "border-transparent opacity-70"
                      }`}
                      style={{ backgroundColor: c.id }}
                    />
                  ))}
                </div>
              </div>

              {/* Submit */}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-white/60 hover:text-white hover:bg-white/5 transition-all"
                >
                  Annulla
                </button>
                <button type="submit" className="btn-primary px-5 py-2 text-xs font-bold">
                  {editingId ? "Salva Modifiche" : "Crea Waypoint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WaypointsPage;
