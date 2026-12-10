package com.obsidian.social;

/**
 * Bridge between Mixin skin caches and non-Mixin client code.
 */
public final class ObsidianSkinBridge {
    private static Runnable clearAllAction;
    private static java.util.function.Consumer<String> clearUserAction;

    private ObsidianSkinBridge() {}

    public static void registerCacheHandlers(Runnable clearAll, java.util.function.Consumer<String> clearUser) {
        clearAllAction = clearAll;
        clearUserAction = clearUser;
    }

    public static void clearAll() {
        if (clearAllAction != null) {
            clearAllAction.run();
        }
    }

    public static void clearUser(String username) {
        if (clearUserAction != null && username != null) {
            clearUserAction.accept(username);
        }
    }
}
