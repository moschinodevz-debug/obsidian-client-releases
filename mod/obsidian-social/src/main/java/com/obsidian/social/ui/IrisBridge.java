package com.obsidian.social.ui;

import net.fabricmc.loader.api.FabricLoader;

import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

/**
 * Zero-allocation MethodHandle bridge to IrisApi (when Iris is installed).
 * Allows skipping duplicate 3D cosmetic/VFX submissions during Iris's sun shadow-map pass
 * and avoiding redundant framebuffer copies when an Iris shaderpack is active.
 */
public final class IrisBridge {
    private static final boolean IRIS_LOADED = FabricLoader.getInstance().isModLoaded("iris");
    private static final Object IRIS_INSTANCE;
    private static final MethodHandle MH_IN_USE;
    private static final MethodHandle MH_SHADOW_PASS;

    static {
        Object inst = null;
        MethodHandle mhUse = null;
        MethodHandle mhShadow = null;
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
        }
        IRIS_INSTANCE = inst;
        MH_IN_USE = mhUse;
        MH_SHADOW_PASS = mhShadow;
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
}
