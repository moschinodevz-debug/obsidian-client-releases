import React, { useState } from "react";
import { User, Save, CheckCircle2, Shield, Lock, Sparkles } from "lucide-react";
import { useApp } from "../store/AppContext";

const AccountPage: React.FC = () => {
  const { settings, updateSetting } = useApp();
  const [username, setUsername] = useState(settings.username || "");
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    if (!username.trim() || username.trim().length < 3) return;
    await updateSetting("username", username.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const isValid = username.trim().length >= 3 && username.trim().length <= 16;

  return (
    <div className="flex flex-col h-full p-6 gap-5 animate-fade-in overflow-y-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">Account</h1>
        <p className="text-sm text-white/40 mt-0.5">Gestisci il tuo profilo di gioco</p>
      </div>

      {/* Mode selector cards */}
      <div className="grid grid-cols-2 gap-3">
        {/* Cracked */}
        <div className="glass-panel p-4 border-obsidian-500/30 relative overflow-hidden cursor-pointer">
          <div className="absolute inset-0 bg-gradient-to-br from-obsidian-500/10 to-transparent" />
          <div className="relative">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-obsidian-500/20 flex items-center justify-center">
                <User size={18} className="text-obsidian-400" />
              </div>
              <div className="tag-badge text-obsidian-300">Attivo</div>
            </div>
            <h3 className="font-bold text-white mb-1">Cracked</h3>
            <p className="text-xs text-white/40 leading-relaxed">
              Accedi con un nickname personalizzato. Nessuna password richiesta.
            </p>
          </div>
        </div>

        {/* Premium (disabled) */}
        <div className="glass-card p-4 opacity-50 cursor-not-allowed relative overflow-hidden">
          <div className="relative">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center">
                <Shield size={18} className="text-white/30" />
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10">
                <Lock size={9} className="text-white/30" />
                <span className="text-[10px] text-white/30 font-semibold">Presto</span>
              </div>
            </div>
            <h3 className="font-bold text-white/50 mb-1">Microsoft Premium</h3>
            <p className="text-xs text-white/25 leading-relaxed">
              Login ufficiale Microsoft con account Minecraft acquistato.
            </p>
          </div>
        </div>
      </div>

      {/* Nickname form */}
      <div className="glass-panel p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-obsidian-400" />
          <h2 className="font-bold text-white">Impostazioni Profilo</h2>
        </div>

        {/* Avatar preview */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-obsidian-500/40 to-obsidian-800/40 border border-obsidian-500/25 flex items-center justify-center text-2xl font-black text-obsidian-300 shadow-obsidian-sm">
            {(username[0] || "?").toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-white">{username || "Nessun nickname"}</p>
            <p className="text-xs text-white/40 mt-0.5">Profilo Cracked · UUID generato</p>
          </div>
        </div>

        {/* Username input */}
        <div>
          <label htmlFor="username-input" className="block text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">
            Nickname di gioco
          </label>
          <input
            id="username-input"
            type="text"
            className="input-field"
            placeholder="Il tuo nickname (3-16 caratteri)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSave(); }}
            maxLength={16}
          />
          <div className="flex items-center justify-between mt-1.5">
            <p className={`text-xs ${isValid ? "text-green-400/70" : "text-white/25"}`}>
              {isValid ? "Nickname valido" : username.trim().length > 0 ? "Min. 3 caratteri" : "Inserisci un nickname"}
            </p>
            <p className="text-xs text-white/25 font-mono">{username.length}/16</p>
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.05] p-3">
          <p className="text-xs text-white/35 leading-relaxed">
            Il nickname può contenere lettere, numeri e underscore (_).
            Deve essere tra 3 e 16 caratteri.
          </p>
        </div>

        {/* Save button */}
        <button
          id="save-account-button"
          onClick={handleSave}
          disabled={!isValid}
          className={`btn-primary flex items-center justify-center gap-2 py-3 ${
            saved ? "bg-green-600 hover:bg-green-600 shadow-none" : ""
          }`}
          style={saved ? { background: "linear-gradient(135deg, #16a34a, #15803d)" } : {}}
        >
          {saved ? (
            <>
              <CheckCircle2 size={16} />
              <span>Salvato!</span>
            </>
          ) : (
            <>
              <Save size={16} />
              <span>Salva Profilo</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default AccountPage;
