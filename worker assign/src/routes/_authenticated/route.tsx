import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { getCurrentFirebaseUser, isFirebaseConfigured } from "@/integrations/firebase/client";

// Everything under this layout needs a signed-in customer. The session lives in the browser,
// so the check runs there only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    if (isFirebaseConfigured()) {
      const fbUser = await getCurrentFirebaseUser();
      if (fbUser) return;
    }
    try {
      sessionStorage.setItem("wb-return", location.href);
    } catch {
      /* storage unavailable */
    }
    throw redirect({ to: "/auth" });
  },
  component: Outlet,
});
