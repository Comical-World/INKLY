import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Check, Sparkles } from "lucide-react";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { THEMES, useTheme, type ThemeDef } from "../lib/theme";

export const Route = createFileRoute("/profile/themes")({
  head: () => ({
    meta: [
      { title: "Themes — INKLY" },
      { name: "description", content: "Reskin INKLY with a curated set of premium themes." },
    ],
  }),
  component: ThemesPage,
});

function ThemesPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme, setTheme } = useTheme();
  
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  const handleApplyTheme = async (themeId: any) => {
    setTheme(themeId);
    if (user) {
      try {
        await supabase
          .from("profiles")
          .update({ theme: themeId })
          .eq("id", user.id);
        
        queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      } catch (err) {
        console.error("Error saving theme to profile:", err);
      }
    }
  };

  if (loading || (!user && !loading)) {
    return null;
  }

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-2 pt-14">
        <Link
          to="/profile"
          className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline"
        >
          <ChevronLeft className="size-4" />
        </Link>
        <div className="flex-1">
          <p className="eyebrow">Theme Center</p>
          <h1 className="font-serif text-3xl italic leading-none">Choose your room.</h1>
        </div>
        <Sparkles className="size-5 text-ember" />
      </header>

      <p className="px-6 pb-5 pt-3 text-sm text-muted-foreground">
        Currently wearing <span className="font-medium text-ink">{current.name}</span>. Tap any card
        to reskin the whole app — Notes, Diary, Moments, and Profile.
      </p>

      <div className="flex flex-col gap-4 px-6 pb-6">
        {THEMES.map((t, i) => (
          <ThemeCard
            key={t.id}
            theme={t}
            active={t.id === current.id}
            onApply={() => handleApplyTheme(t.id)}
            delayMs={i * 40}
          />
        ))}
      </div>
    </div>
  );
}

function ThemeCard({
  theme,
  active,
  onApply,
  delayMs,
}: {
  theme: ThemeDef;
  active: boolean;
  onApply: () => void;
  delayMs: number;
}) {
  return (
    <article
      className={`relative overflow-hidden rounded-3xl bg-paper p-4 ring-1 transition animate-fade-up ${
        active ? "ring-2 ring-ember shadow-[0_8px_30px_-12px_var(--color-ember)]" : "ring-hairline"
      }`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      {active && (
        <div className="absolute right-4 top-4 z-10 flex items-center gap-1.5 rounded-full bg-ember px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-page">
          <Check className="size-3" /> Active
        </div>
      )}

      <ThemePreview theme={theme} />

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{theme.tagline}</p>
          <h2 className="mt-1 font-serif text-2xl italic leading-tight">{theme.name}</h2>
          <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            {theme.description}
          </p>
        </div>
      </div>

      <button
        onClick={onApply}
        disabled={active}
        className={`mt-4 w-full rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.98] cursor-pointer ${
          active
            ? "bg-muted text-muted-foreground"
            : "bg-ink text-page hover:opacity-90"
        }`}
      >
        {active ? "Applied" : "Apply theme"}
      </button>
    </article>
  );
}

function ThemePreview({ theme }: { theme: ThemeDef }) {
  const { page, paper, ink, accent, muted } = theme.preview;
  const flair = renderFlair(theme.id, accent);

  return (
    <div
      className="relative overflow-hidden rounded-2xl ring-1"
      style={{ background: page, borderColor: muted, boxShadow: `inset 0 0 0 1px ${muted}` }}
    >
      {/* Top nav strip */}
      <div
        className="flex items-center justify-between px-3 py-2"
        style={{ borderBottom: `1px solid ${muted}` }}
      >
        <span
          className="text-[9px] font-semibold uppercase tracking-[0.18em]"
          style={{ color: ink, opacity: 0.6 }}
        >
          INKLY
        </span>
        <div className="flex gap-1">
          <span className="size-1.5 rounded-full" style={{ background: ink, opacity: 0.5 }} />
          <span className="size-1.5 rounded-full" style={{ background: ink, opacity: 0.25 }} />
          <span className="size-1.5 rounded-full" style={{ background: accent }} />
        </div>
      </div>

      {/* Body */}
      <div className="grid grid-cols-3 gap-2 p-3">
        {/* Note card */}
        <div
          className="col-span-2 rounded-lg p-2.5"
          style={{ background: paper, boxShadow: `0 1px 0 ${muted}` }}
        >
          <div
            className="text-[10px] font-medium italic"
            style={{ color: ink, fontFamily: "Newsreader, serif" }}
          >
            Dear diary,
          </div>
          <div className="mt-1.5 space-y-1">
            <div className="h-1 rounded-full" style={{ background: muted, width: "92%" }} />
            <div className="h-1 rounded-full" style={{ background: muted, width: "78%" }} />
            <div className="h-1 rounded-full" style={{ background: muted, width: "55%" }} />
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <span
              className="rounded-full px-1.5 py-0.5 text-[8px] font-semibold"
              style={{ background: accent, color: page }}
            >
              mood
            </span>
            <span className="text-[8px]" style={{ color: ink, opacity: 0.5 }}>
              Tue · 9:14p
            </span>
          </div>
        </div>

        {/* Moment + streak column */}
        <div className="flex flex-col gap-2">
          <div
            className="aspect-square rounded-lg"
            style={{
              background: `linear-gradient(135deg, ${accent} 0%, ${muted} 100%)`,
            }}
          />
          <div
            className="flex items-center justify-center rounded-lg py-1.5"
            style={{ background: ink }}
          >
            <span
              className="text-[9px] font-semibold"
              style={{ color: page }}
            >
              12 day
            </span>
          </div>
        </div>
      </div>

      {/* Bottom nav */}
      <div
        className="flex justify-between px-5 py-1.5"
        style={{ borderTop: `1px solid ${muted}`, background: paper }}
      >
        {["Notes", "Moments", "Diary", "You"].map((label, i) => (
          <span
            key={label}
            className="text-[8px] font-medium uppercase tracking-wider"
            style={{ color: ink, opacity: i === 2 ? 1 : 0.35 }}
          >
            {label}
          </span>
        ))}
      </div>

      {flair}
    </div>
  );
}

function renderFlair(id: ThemeDef["id"], accent: string) {
  switch (id) {
    case "y2k":
      return (
        <div
          className="pointer-events-none absolute -right-6 -top-6 size-16 rounded-full opacity-40 blur-xl"
          style={{ background: accent }}
        />
      );
    case "doll-house":
      return (
        <div className="pointer-events-none absolute right-2 top-2 text-[10px]" style={{ color: accent }}>
          ✦
        </div>
      );
    case "hero":
      return (
        <div
          className="pointer-events-none absolute -left-2 bottom-8 h-3 w-10 rotate-[-8deg]"
          style={{ background: accent, opacity: 0.9 }}
        />
      );
    case "cute-blob":
      return (
        <div
          className="pointer-events-none absolute right-3 bottom-10 grid size-5 place-items-center rounded-full"
          style={{ background: accent }}
        >
          <span className="text-[8px]" style={{ color: "#fff" }}>◕‿◕</span>
        </div>
      );
    case "retro-toon":
      return (
        <div
          className="pointer-events-none absolute -right-1 top-1 size-6 rounded-full border-2"
          style={{ borderColor: "#1a1a1a", background: accent }}
        />
      );
    case "anti-hero":
      return (
        <div
          className="pointer-events-none absolute right-3 top-3 h-0.5 w-8"
          style={{ background: accent }}
        />
      );
    case "dark-academia":
      return (
        <div
          className="pointer-events-none absolute left-3 bottom-10 font-serif text-[10px] italic"
          style={{ color: accent }}
        >
          ✒
        </div>
      );
    default:
      return null;
  }
}
