import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { NotebookText, Images, BookHeart, User } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ThemeProvider } from "../lib/theme";
import { AuthProvider } from "../lib/auth";


function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-6">
      <div className="max-w-sm text-center">
        <p className="eyebrow mb-3">Error 404</p>
        <h1 className="font-serif text-4xl italic text-ink">Page not found.</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This entry doesn't exist — or it's still waiting to be written.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-page transition active:scale-95"
        >
          Back to Notes
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-6">
      <div className="max-w-sm text-center">
        <p className="eyebrow mb-3">Something interrupted</p>
        <h1 className="font-serif text-3xl italic text-ink">A page didn't load.</h1>
        <p className="mt-3 text-sm text-muted-foreground">Try again — your work is safe.</p>
        <div className="mt-8 flex justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-page transition active:scale-95"
          >
            Try again
          </button>
          <a href="/" className="rounded-full border border-border px-5 py-2.5 text-sm font-medium">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "INKLY — Notes, Moments & Diary" },
      { name: "description", content: "INKLY is a quiet place for thoughts, memories, and daily reflection. Notes, moments, and diary in one calm app." },
      { name: "author", content: "INKLY" },
      { property: "og:title", content: "INKLY — Notes, Moments & Diary" },
      { property: "og:description", content: "A quiet place for thoughts, memories, and daily reflection." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500&display=swap",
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
      <body className="bg-warm">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const tabs = [
  { to: "/", label: "Notes", icon: NotebookText },
  { to: "/moments", label: "Moments", icon: Images },
  { to: "/diary", label: "Diary", icon: BookHeart },
  { to: "/profile", label: "Profile", icon: User },
] as const;

function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[440px] border-t border-hairline bg-page/85 px-6 pb-7 pt-3 backdrop-blur-xl">
      <ul className="flex items-center justify-between">
        {tabs.map(({ to, label, icon: Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <li key={to}>
              <Link
                to={to}
                className={`flex flex-col items-center gap-1 transition-opacity ${active ? "opacity-100" : "opacity-35 hover:opacity-60"}`}
              >
                <Icon className="size-[22px]" strokeWidth={active ? 2 : 1.6} />
                <span className="tab-label">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isOnboarding = pathname === "/onboarding";

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <div className="mx-auto flex min-h-screen max-w-[440px] flex-col bg-page shadow-[0_0_60px_rgba(0,0,0,0.04)]">
            <main className="flex-1 pb-28">
              <Outlet />
            </main>
            {!isOnboarding && <BottomNav />}
          </div>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

