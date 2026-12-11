import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { getFirebaseAuth, isFirebaseConfigured } from "@/integrations/firebase/client";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { getState, startApp } from "@/lib/workbee/store";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("initializes Firebase Auth without component registration errors", () => {
    if (isFirebaseConfigured()) {
      expect(() => getFirebaseAuth()).not.toThrow();
    }
  });

  it("boots into ready state without throwing when Supabase is not configured", async () => {
    expect(isSupabaseConfigured()).toBe(false);
    await expect(startApp()).resolves.toBeUndefined();
    expect(getState().ready).toBe(true);
    expect(getState().loadError).toBe(false);
  });
});
