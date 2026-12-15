import React, { useState } from "react";
import {
  Upload,
  Link,
  Image,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Download,
} from "lucide-react";
import { useApp } from "../store/AppContext";

const SkinPage: React.FC = () => {
  const { skinPath, setSkinPath, settings, updateSetting } = useApp();
  const [skinUrl, setSkinUrl] = useState(settings.skinUrl || "");
  const [tab, setTab] = useState<"file" | "url">("file");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [preview, setPreview] = useState<string>(settings.skinUrl || "");

  const handleSelectFile = async () => {
    try {
      const filePath = await window.electronAPI.selectSkin();
      if (filePath) {
        setSkinPath(filePath);
        setPreview(`file://${filePath}`);
        await updateSetting("skinUrl", `file://${filePath}`);
        if (window.electronAPI.saveSkinFile) {
          await window.electronAPI.saveSkinFile(filePath, settings.username);
        }
        setStatus("success");
        setStatusMsg("Skin file caricata e salvata per il gioco!");
        setTimeout(() => setStatus("idle"), 3000);
      }
    } catch {
      setStatus("error");
      setStatusMsg("Impossibile caricare il file");
      setTimeout(() => setStatus("idle"), 3000);
    }
  };

  const handleApplyUrl = async () => {
    if (!skinUrl.trim()) return;
    setPreview(skinUrl.trim());
    await updateSetting("skinUrl", skinUrl.trim());
    if (window.electronAPI.saveSkinFile) {
      await window.electronAPI.saveSkinFile(skinUrl.trim(), settings.username);
    }
    setStatus("success");
    setStatusMsg("URL skin applicato e salvato per il gioco!");
    setTimeout(() => setStatus("idle"), 3000);
  };

  const handleReset = async () => {
    setSkinPath("");
    setSkinUrl("");
    setPreview("");
    await updateSetting("skinUrl", "");
    setStatus("success");
    setStatusMsg("Skin rimossa");
    setTimeout(() => setStatus("idle"), 3000);
  };

  return (
    <div className="flex flex-col h-full p-6 gap-5 animate-fade-in overflow-y-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">Personalizzazione Skin</h1>
        <p className="text-sm text-white/40 mt-0.5">Carica la tua skin personalizzata per il profilo Cracked</p>
      </div>

      {/* Main layout */}
      <div className="flex gap-4 flex-1">
        {/* Preview column */}
        <div className="w-40 shrink-0">
          <div className="glass-panel p-4 flex flex-col items-center gap-3 h-full">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-widest">Anteprima</p>

            {/* Skin preview frame */}
            <div className="w-24 h-32 rounded-xl bg-gradient-to-b from-dark-900 to-dark-950 border border-white/[0.06] flex items-center justify-center overflow-hidden relative">
              {preview ? (
                <img
                  src={preview}
                  alt="Skin preview"
                  className="w-full h-full object-contain image-rendering-pixelated"
                  style={{ imageRendering: "pixelated" }}
                  onError={() => {
                    setStatus("error");
                    setStatusMsg("Impossibile caricare l'\u2019anteprima");
                    setTimeout(() => setStatus("idle"), 3000);
                  }}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-white/20">
                  <Image size={24} />
                  <span className="text-[10px] text-center leading-tight">Nessuna<br />skin</span>
                </div>
              )}
            </div>

            <p className="text-[10px] text-white/30 text-center leading-relaxed">
              La skin viene applicata localmente al tuo profilo cracked
            </p>

            {preview && (
              <button
                onClick={handleReset}
                className="btn-secondary flex items-center gap-1.5 px-3 py-2 text-xs mt-auto"
              >
                <Trash2 size={12} />
                Rimuovi
              </button>
            )}
          </div>
        </div>

        {/* Upload column */}
        <div className="flex-1 flex flex-col gap-3">
          {/* Tabs */}
          <div className="glass-panel p-4 flex flex-col gap-4">
            <div className="flex gap-2">
              <button
                onClick={() => setTab("file")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-150
                  ${tab === "file"
                    ? "bg-obsidian-600/40 border border-obsidian-500/40 text-obsidian-200"
                    : "btn-secondary"}`}
              >
                <Upload size={14} />
                File PNG
              </button>
              <button
                onClick={() => setTab("url")}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-150
                  ${tab === "url"
                    ? "bg-obsidian-600/40 border border-obsidian-500/40 text-obsidian-200"
                    : "btn-secondary"}`}
              >
                <Link size={14} />
                URL
              </button>
            </div>

            {tab === "file" ? (
              <div className="flex flex-col gap-3">
                {/* Drop zone */}
                <button
                  id="skin-file-picker"
                  onClick={handleSelectFile}
                  className="w-full border-2 border-dashed border-obsidian-500/30 rounded-2xl p-8 flex flex-col items-center gap-3
                    hover:border-obsidian-500/60 hover:bg-obsidian-500/5 transition-all duration-200 group cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-obsidian-500/15 flex items-center justify-center group-hover:bg-obsidian-500/25 transition-all duration-200">
                    <Upload size={22} className="text-obsidian-400" />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-white/70 group-hover:text-white/90 transition-colors">
                      Carica skin PNG
                    </p>
                    <p className="text-xs text-white/35 mt-1">
                      File PNG 64x64 o 64x32 pixel
                    </p>
                  </div>
                </button>

                <button
                  onClick={handleSelectFile}
                  className="btn-primary flex items-center justify-center gap-2 py-3"
                >
                  <Upload size={16} />
                  Sfoglia File
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div>
                  <label htmlFor="skin-url-input" className="block text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">
                    URL immagine skin
                  </label>
                  <input
                    id="skin-url-input"
                    type="text"
                    className="input-field"
                    placeholder="https://example.com/mia-skin.png"
                    value={skinUrl}
                    onChange={(e) => setSkinUrl(e.target.value)}
                  />
                </div>

                <button
                  id="apply-skin-url-button"
                  onClick={handleApplyUrl}
                  disabled={!skinUrl.trim()}
                  className="btn-primary flex items-center justify-center gap-2 py-3"
                >
                  <Download size={16} />
                  Applica Skin da URL
                </button>
              </div>
            )}

            {/* Status */}
            {status !== "idle" && (
              <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm animate-fade-in
                ${status === "success"
                  ? "bg-green-500/10 border border-green-500/20 text-green-300"
                  : "bg-red-500/10 border border-red-500/20 text-red-300"
                }`}>
                {status === "success"
                  ? <CheckCircle2 size={14} />
                  : <AlertCircle size={14} />}
                {statusMsg}
              </div>
            )}
          </div>

          {/* Info card */}
          <div className="glass-card p-4">
            <h3 className="text-sm font-semibold text-white/70 mb-2">Come funziona</h3>
            <ul className="space-y-1.5 text-xs text-white/35">
              <li className="flex items-start gap-2">
                <span className="text-obsidian-400 shrink-0">•</span>
                La skin viene salvata nella cartella del tuo profilo Obsidian
              </li>
              <li className="flex items-start gap-2">
                <span className="text-obsidian-400 shrink-0">•</span>
                Per i server che supportano le skin custom (SkinsRestorer, ecc.) la skin verrà applicata automaticamente
              </li>
              <li className="flex items-start gap-2">
                <span className="text-obsidian-400 shrink-0">•</span>
                Formato richiesto: PNG 64x64 pixel (Steve/Alex model)
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SkinPage;
