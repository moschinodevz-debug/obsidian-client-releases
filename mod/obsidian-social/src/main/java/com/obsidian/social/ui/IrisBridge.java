package com.obsidian.social.ui;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.util.Optional;

/**
 * Zero-allocation MethodHandle bridge to IrisApi & Iris (when Iris is installed).
 * Allows skipping duplicate 3D cosmetic/VFX submissions during Iris's sun shadow-map pass,
 * avoiding redundant framebuffer copies, and toggling shaders OFF/ON during Combat Turbo.
 */
public final class IrisBridge {
    private static final boolean IRIS_LOADED = FabricLoader.getInstance().isModLoaded("iris");
    private static final Object IRIS_INSTANCE;
    private static final MethodHandle MH_IN_USE;
    private static final MethodHandle MH_SHADOW_PASS;
    private static final MethodHandle MH_TOGGLE_SHADERS;
    private static final MethodHandle MH_GET_IRIS_CONFIG;
    private static final MethodHandle MH_CONFIG_ARE_ENABLED;
    private static final MethodHandle MH_CONFIG_SET_ENABLED;
    private static final MethodHandle MH_CONFIG_PACK_NAME;
    private static final MethodHandle MH_CONFIG_SAVE;

    static {
        Object inst = null;
        MethodHandle mhUse = null;
        MethodHandle mhShadow = null;
        MethodHandle mhToggle = null;
        MethodHandle mhGetCfg = null;
        MethodHandle mhAreEn = null;
        MethodHandle mhSetEn = null;
        MethodHandle mhPackName = null;
        MethodHandle mhSave = null;
        if (IRIS_LOADED) {
            try {
                Class<?> apiCls = Class.forName("net.irisshaders.iris.api.v0.IrisApi");
                MethodHandles.Lookup lookup = MethodHandles.publicLookup();
                MethodHandle getInst = lookup.findStatic(apiCls, "getInstance", MethodType.methodType(apiCls));
                inst = getInst.invoke();
                if (inst != null) {
                    mhUse = lookup.findVirtual(apiCls, "isShaderPackInUse", MethodType.methodType(boolean.class)).bindTo(inst);
                    mhShadow = lookup.findVirtual(apiCls, "isRenderingShadowPass", MethodType.methodType(boolean.class)).bindTo(inst);
                }
            } catch (Throwable ignored) {
                inst = null;
                mhUse = null;
                mhShadow = null;
            }
            try {
                Class<?> irisCls = Class.forName("net.irisshaders.iris.Iris");
                Class<?> cfgCls = Class.forName("net.irisshaders.iris.config.IrisConfig");
                MethodHandles.Lookup lookup = MethodHandles.publicLookup();
                mhToggle = lookup.findStatic(irisCls, "toggleShaders",
                        MethodType.methodType(void.class, Minecraft.class, boolean.class));
                mhGetCfg = lookup.findStatic(irisCls, "getIrisConfig", MethodType.methodType(cfgCls));
                mhAreEn = lookup.findVirtual(cfgCls, "areShadersEnabled", MethodType.methodType(boolean.class));
                mhSetEn = lookup.findVirtual(cfgCls, "setShadersEnabled", MethodType.methodType(void.class, boolean.class));
                mhPackName = lookup.findVirtual(cfgCls, "getShaderPackName", MethodType.methodType(Optional.class));
                mhSave = lookup.findVirtual(cfgCls, "save", MethodType.methodType(void.class));
            } catch (Throwable ignored) {
                mhToggle = null;
                mhGetCfg = null;
            }
        }
        IRIS_INSTANCE = inst;
        MH_IN_USE = mhUse;
        MH_SHADOW_PASS = mhShadow;
        MH_TOGGLE_SHADERS = mhToggle;
        MH_GET_IRIS_CONFIG = mhGetCfg;
        MH_CONFIG_ARE_ENABLED = mhAreEn;
        MH_CONFIG_SET_ENABLED = mhSetEn;
        MH_CONFIG_PACK_NAME = mhPackName;
        MH_CONFIG_SAVE = mhSave;
    }

    private IrisBridge() {}

    public static boolean isShaderPackInUse() {
        if (MH_IN_USE == null) return false;
        try {
            return (boolean) MH_IN_USE.invokeExact();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isRenderingShadowPass() {
        if (MH_SHADOW_PASS == null || IRIS_INSTANCE == null) return false;
        try {
            return (boolean) MH_SHADOW_PASS.invokeExact();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean areShadersEnabled() {
        if (MH_GET_IRIS_CONFIG == null || MH_CONFIG_ARE_ENABLED == null) {
            return isShaderPackInUse();
        }
        try {
            Object cfg = MH_GET_IRIS_CONFIG.invoke();
            if (cfg == null) return isShaderPackInUse();
            return (boolean) MH_CONFIG_ARE_ENABLED.invoke(cfg);
        } catch (Throwable ignored) {
            return isShaderPackInUse();
        }
    }

    public static boolean hasSelectedShaderPack() {
        if (MH_GET_IRIS_CONFIG == null || MH_CONFIG_PACK_NAME == null) {
            return isShaderPackInUse();
        }
        try {
            Object cfg = MH_GET_IRIS_CONFIG.invoke();
            if (cfg == null) return false;
            Optional<?> name = (Optional<?>) MH_CONFIG_PACK_NAME.invoke(cfg);
            return name != null && name.isPresent() && !String.valueOf(name.get()).isBlank();
        } catch (Throwable ignored) {
            return isShaderPackInUse();
        }
    }

    public static boolean setShadersEnabled(Minecraft mc, boolean enabled) {
        if (mc == null || MH_TOGGLE_SHADERS == null) return false;
        if (!hasSelectedShaderPack()) return false;
        try {
            if (areShadersEnabled() == enabled) return true;
            MH_TOGGLE_SHADERS.invokeExact(mc, enabled);
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static void restoreConfigOnExit() {
        if (MH_GET_IRIS_CONFIG == null || MH_CONFIG_SET_ENABLED == null || MH_CONFIG_SAVE == null) return;
        try {
            Object cfg = MH_GET_IRIS_CONFIG.invoke();
            if (cfg == null) return;
            MH_CONFIG_SET_ENABLED.invoke(cfg, true);
            MH_CONFIG_SAVE.invoke(cfg);
        } catch (Throwable ignored) {}
    }
}
