import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ClientOnly,
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { AnimatePresence, MotionConfig } from "motion/react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";

import { Toaster } from "@/components/ui/sonner";
import { BottomNav, NAV_PATHS } from "@/components/workbee/BottomNav";
import { Splash, SplashStill } from "@/components/workbee/Splash";
import { isFirebaseConfigured, subscribeFirebaseAuth } from "@/integrations/firebase/client";
import { BeeMark } from "@/components/workbee/Logo";
import { refreshLive, restoreTheme, startApp, syncSession, useApp } from "@/lib/workbee/store";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#FFC928" },
      { title: "WorkBee — Find. Assign. Get Work Done." },
      { name: "description", content: "Discover trusted local professionals near you and book electricians, plumbers, cleaners and more with WorkBee." },
      { name: "author", content: "WorkBee" },
      { property: "og:title", content: "WorkBee — Find. Assign. Get Work Done." },
      { property: "og:description", content: "Discover trusted local professionals near you and book electricians, plumbers, cleaners and more with WorkBee." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const router = useRouter();
  const { ready, loadError } = useApp();
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);
  useEffect(restoreTheme, []);

  useEffect(() => {
    void startApp();
    const unsubs: Array<() => void> = [];
    if (isFirebaseConfigured()) {
      unsubs.push(
        subscribeFirebaseAuth(() => {
          void syncSession().then(() => router.invalidate());
        }),
      );
    }
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [router]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => Promise<void>) | undefined;
    void CapacitorApp.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack && window.location.pathname !== "/") {
        router.history.back();
      } else {
        void CapacitorApp.exitApp();
      }
    }).then((handle) => {
      remove = () => handle.remove();
    });
    return () => {
      void remove?.();
    };
  }, [router]);

  // Booking status changes come from the other side, so check for them regularly.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshLive();
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative mx-auto min-h-dvh w-full max-w-[430px] bg-background shadow-float">
        {ready ? (
          // Required: nested routes render here. Removing <Outlet /> breaks all child routes.
          <Outlet />
        ) : (
          <div className="grid min-h-dvh place-items-center px-8 text-center">
            {loadError ? (
              <div>
                <h1 className="text-xl font-extrabold">WorkBee could not load</h1>
                <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => void startApp()}
                  className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-6 font-display text-sm font-bold text-primary-foreground"
                >
                  Try again
                </button>
              </div>
            ) : (
              <BeeMark size={56} flapping />
            )}
          </div>
        )}
        {ready && NAV_PATHS.includes(pathname) && <BottomNav />}
      </div>
      <AnimatePresence>{splash && <Splash onDone={hideSplash} />}</AnimatePresence>
      <Toaster position="top-center" />
    </MotionConfig>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // The app depends on local time, location and the sign-in session, so it renders in the
  // browser only; the server sends the still splash.
  return (
    <QueryClientProvider client={queryClient}>
      <ClientOnly fallback={<SplashStill />}>
        <AppShell />
      </ClientOnly>
    </QueryClientProvider>
  );
}
