import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Bell, Palette, Lock, Download, CloudUpload, CircleHelp, LogOut } from "lucide-react";
import { useEffect } from "react";
import { useAuth } from "../lib/auth";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — INKLY" }] }),
  component: SettingsLayout,
});

function SettingsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/settings") return <Outlet />;
  return <SettingsHome />;
}

const groups = [
  {
    title: "Preferences",
    items: [
      { icon: Bell, label: "Notifications", to: "/settings/notifications" as const, meta: "On" },
      { icon: Palette, label: "Appearance", to: "/profile/themes" as const, meta: "Default" },
    ],
  },
  {
    title: "Your archive",
    items: [
      { icon: CloudUpload, label: "Backup & sync", to: "/settings" as const, meta: "Supabase" },
      { icon: Download, label: "Export entries", to: "/settings" as const, meta: "" },
      { icon: Lock, label: "Privacy & lock", to: "/settings" as const, meta: "Face ID" },
    ],
  },
  {
    title: "Help",
    items: [
      { icon: CircleHelp, label: "Help & feedback", to: "/settings" as const, meta: "" },
      { icon: LogOut, label: "Sign out", to: "/settings" as const, meta: "" },
    ],
  },
];

function SettingsHome() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  const handleSignOut = async () => {
    if (window.confirm("Are you sure you want to sign out?")) {
      await signOut();
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  };

  if (loading || (!user && !loading)) {
    return null;
  }

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-4 pt-14">
        <Link to="/profile" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Settings</h1>
      </header>

      <div className="space-y-6 px-6 pb-6">
        {groups.map((g) => (
          <section key={g.title}>
            <p className="eyebrow mb-2 px-2">{g.title}</p>
            <ul className="overflow-hidden rounded-2xl bg-paper ring-1 ring-hairline">
              {g.items.map(({ icon: Icon, label, to, meta }, i) => {
                const isSignOut = label === "Sign out";

                return (
                  <li key={label}>
                    {isSignOut ? (
                      <button
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-3 px-4 py-4 text-left transition active:bg-muted cursor-pointer"
                      >
                        <Icon className="size-4 text-muted-foreground" />
                        <span className="flex-1 text-sm font-medium">{label}</span>
                        {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </button>
                    ) : (
                      <Link to={to} className="flex items-center gap-3 px-4 py-4 transition active:bg-muted">
                        <Icon className="size-4 text-muted-foreground" />
                        <span className="flex-1 text-sm font-medium">{label}</span>
                        {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </Link>
                    )}
                    {i < g.items.length - 1 && <div className="mx-4 h-px bg-hairline" />}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="px-2 text-center text-[11px] text-muted-foreground">INKLY · v1.0.0</p>
      </div>
    </div>
  );
}
