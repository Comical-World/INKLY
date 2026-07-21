import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import { Flame, Calendar as CalendarIcon, Sparkles, ChevronRight, HeartPulse, Loader2, BookOpen } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary")({
  head: () => ({
    meta: [
      { title: "Diary — INKLY" },
      { name: "description", content: "Open your personal diary. A quiet place to reflect, daily." },
    ],
  }),
  component: DiaryLayout,
});

function DiaryLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cleanPath = pathname.replace(/\/$/, ""); // Normalize trailing slashes
  if (cleanPath !== "/diary") return <Outlet />;
  return <DiaryHome />;
}

const motivations = [
  "A page a day keeps the noise away.",
  "Begin with one honest sentence.",
  "Your life is worth writing down.",
  "Capture the fleeting moments.",
  "Write to remember, write to release.",
  "What made you smile today?",
];

function DiaryHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  const activeUser = user || {
    id: "guest-user-id",
    email: "guest@inkly.local",
    user_metadata: { full_name: "Local Guest" }
  };

  // Fetch diary entries
  const { data: dbEntries = [], isLoading } = useQuery({
    queryKey: ["diary_entries", activeUser.id],
    queryFn: async () => {
      if (activeUser.id === "guest-user-id") {
        return getLocalItem<any[]>("inkly:diary_entries", []);
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .order("entry_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: true,
  });

  const today = new Date();
  const dateLong = today.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const motivation = motivations[today.getDate() % motivations.length];

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);
    // Let the book-opening animation play, then navigate.
    window.setTimeout(() => {
      navigate({ to: "/diary/write" });
    }, 780);
  };

  // Filter completed entries (excluding drafts) for stats and recent list
  const completedEntries = dbEntries.filter((e) => !e.is_draft);

  // Dynamic streak calculation
  const calculateStreak = () => {
    if (completedEntries.length === 0) return 0;
    
    // Unique dates sorted descending
    const dates = Array.from(new Set(completedEntries.map((e) => e.entry_date)))
      .map((d) => new Date((d as string) + "T00:00:00"))
      .sort((a, b) => b.getTime() - a.getTime());

    let streak = 0;
    const currentToday = new Date();
    currentToday.setHours(0, 0, 0, 0);

    const lastEntryDate = dates[0];
    if (!lastEntryDate) return 0;

    const diffDays = Math.floor((currentToday.getTime() - lastEntryDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      return 0; // Streak broken
    }

    let expectedDate = new Date(lastEntryDate);
    for (let i = 0; i < dates.length; i++) {
      const d = dates[i];
      const diff = Math.floor((expectedDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diff === 0) {
        streak++;
        expectedDate.setDate(expectedDate.getDate() - 1);
      } else if (diff > 0) {
        break;
      }
    }
    return streak;
  };

  const streakDays = calculateStreak();
  const recentEntries = completedEntries.slice(0, 3); // top 3 entries for recent list

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[calc(100vh-7rem)] flex-col">
      {/* Header */}
      <header className="relative px-6 pt-12 text-center">
        {/* Diary Library Shortcut in the upper-left */}
        <div className="absolute left-6 top-12">
          <Link
            to="/diary/library"
            className="flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-muted-foreground ring-1 ring-hairline transition-colors hover:bg-warm hover:text-ink cursor-pointer"
          >
            <BookOpen className="size-3.5" />
            <span>Library</span>
          </Link>
        </div>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-warm px-3 py-1.5 ring-1 ring-hairline">
          <Flame className="size-3.5 text-ember" />
          <span className="text-xs font-semibold tracking-tight">{streakDays} day streak</span>
        </div>
        <p className="eyebrow mt-5">{dateLong}</p>
        <h1 className="mt-2 font-serif text-[22px] italic leading-tight text-ink">
          {motivation}
        </h1>
      </header>

      {/* Diary book stage */}
      <div className="relative flex flex-1 items-center justify-center px-6 py-8 [perspective:1400px]">
        {/* Soft floor glow */}
        <div
          className={`pointer-events-none absolute left-1/2 top-1/2 -z-0 size-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(196,140,80,0.18),transparent_70%)] blur-2xl transition-opacity duration-700 ${
            opening ? "opacity-100" : "opacity-60"
          }`}
        />

        <button
          type="button"
          onClick={handleOpen}
          aria-label="Open diary and start writing"
          className={`group relative aspect-[3/4] w-[260px] transition-transform duration-500 ease-out ${
            opening ? "scale-[1.04]" : "active:scale-[0.985]"
          } [transform-style:preserve-3d] cursor-pointer`}
        >
          {/* Inner pages peeking */}
          <div className="pointer-events-none absolute inset-y-3 left-1 right-1 rounded-[6px] bg-[linear-gradient(180deg,#f6efe1,#efe5d0)] shadow-[inset_0_0_0_1px_rgba(120,90,60,0.18)]" />
          <div className="pointer-events-none absolute inset-y-4 left-1.5 right-1.5 rounded-[5px] bg-[linear-gradient(180deg,#fbf6ea,#f3ead6)]" />

          {/* Page edges (right side) */}
          <div className="pointer-events-none absolute inset-y-2 right-0 w-2 rounded-r-sm bg-gradient-to-b from-stone-200 via-white to-stone-200 shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)]" />
          <div className="pointer-events-none absolute inset-y-3 right-[3px] w-[3px] rounded-r-sm bg-gradient-to-b from-stone-300/60 to-stone-200/40" />

          {/* Cover — pivots from left like a real book */}
          <div
            className={`pointer-events-none absolute inset-0 origin-left overflow-hidden rounded-[4px] rounded-r-[10px] bg-[radial-gradient(120%_120%_at_30%_20%,#3a3027_0%,#241c16_55%,#13100c_100%)] shadow-[0_30px_60px_-20px_rgba(20,15,10,0.55),0_10px_24px_-12px_rgba(20,15,10,0.5)] ring-1 ring-black/30 transition-all duration-700 ease-[cubic-bezier(0.65,0,0.2,1)] [transform-style:preserve-3d] ${
              opening
                ? "[transform:rotateY(-128deg)] opacity-95"
                : "[transform:rotateY(0deg)] group-hover:[transform:rotateY(-4deg)]"
            }`}
          >
            {/* Spine */}
            <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/60 via-black/20 to-transparent" />
            <div className="absolute inset-y-3 left-3 w-px bg-amber-100/15" />

            {/* Leather grain */}
            <div className="absolute inset-0 opacity-[0.18] mix-blend-overlay [background-image:radial-gradient(circle_at_30%_20%,#fff_0%,transparent_40%),repeating-linear-gradient(115deg,rgba(255,255,255,0.06)_0_2px,transparent_2px_5px)]" />

            {/* Inner gold frame */}
            <div className="absolute inset-5 rounded-[4px] ring-1 ring-amber-200/25" />
            <div className="absolute inset-[22px] rounded-[2px] ring-[0.5px] ring-amber-200/15" />

            {/* Subtle highlight sweep */}
            <div className="pointer-events-none absolute -inset-y-4 -left-1/3 w-2/3 rotate-[20deg] bg-gradient-to-r from-transparent via-amber-100/10 to-transparent transition-transform duration-700 group-hover:translate-x-[60%]" />

            {/* Cover content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <p
                className="font-serif text-[11px] uppercase tracking-[0.4em] text-amber-100/60"
                style={{ fontFeatureSettings: '"smcp"' }}
              >
                INKLY · {today.getFullYear()}
              </p>
              <div className="mt-6 h-px w-10 bg-amber-200/40" />
              <p className="mt-7 font-serif text-[34px] italic leading-none text-amber-50 drop-shadow-[0_1px_0_rgba(0,0,0,0.4)] transition-transform duration-500 group-hover:-translate-y-0.5">
                Dear<br />Diary
              </p>
              <div className="mt-7 h-px w-10 bg-amber-200/40" />
              <p
                className={`mt-5 font-serif text-[10px] italic tracking-wide text-amber-100/50 transition-opacity duration-300 ${
                  opening ? "opacity-0" : "opacity-100"
                }`}
              >
                — tap to open —
              </p>
            </div>

            {/* Bookmark ribbon */}
            <div className="absolute -top-1 right-6 h-12 w-3 bg-ember shadow-[0_2px_4px_rgba(0,0,0,0.3)] [clip-path:polygon(0_0,100%_0,100%_100%,50%_85%,0_100%)]" />
          </div>

          {/* Cover back (visible when opening) */}
          <div
            className={`pointer-events-none absolute inset-0 origin-left rounded-l-[4px] rounded-r-[10px] bg-[radial-gradient(120%_120%_at_70%_50%,#1a140f,#0c0907)] transition-all duration-700 ease-[cubic-bezier(0.65,0,0.2,1)] ${
              opening ? "[transform:rotateY(-128deg)] opacity-100" : "[transform:rotateY(0deg)] opacity-0"
            }`}
            style={{ backfaceVisibility: "hidden" }}
            aria-hidden
          />

          {/* Revealed first page */}
          <div
            className={`pointer-events-none absolute inset-2 rounded-[6px] bg-[linear-gradient(180deg,#fbf6ea,#f1e6cf)] px-6 py-7 text-left shadow-[inset_0_0_30px_rgba(120,90,60,0.12)] transition-opacity duration-500 ${
              opening ? "opacity-100 delay-300" : "opacity-0"
            }`}
            aria-hidden
          >
            <p className="font-serif text-[10px] uppercase tracking-[0.3em] text-amber-900/50">
              {today.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </p>
            <p className="mt-3 font-serif text-[18px] italic leading-snug text-amber-950/80">
              Dear Diary,
            </p>
            <div className="mt-4 space-y-2">
              <div className="h-px w-full bg-amber-900/10" />
              <div className="h-px w-full bg-amber-900/10" />
              <div className="h-px w-4/5 bg-amber-900/10" />
            </div>
          </div>
        </button>

        {/* Opening glow */}
        {opening && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="size-[280px] animate-pulse-soft rounded-full bg-gradient-to-br from-amber-200/30 to-transparent blur-3xl" />
          </div>
        )}
      </div>

      {/* Shortcut rail */}
      <section className="px-6">
        <div className="grid grid-cols-3 gap-2.5">
          <ShortcutCard to="/diary/streak" icon={<Flame className="size-4 text-ember" />} label="Streak" value={`${streakDays}d`} />
          <ShortcutCard to="/diary/moods" icon={<HeartPulse className="size-4 text-ink" />} label="Moods" value="30d" />
          <ShortcutCard to="/diary/insights" icon={<Sparkles className="size-4 text-ink" />} label="Insights" value={dbEntries.length > 0 ? "New" : "Locked"} />
        </div>
      </section>

      {/* Recent entries */}
      <section className="mt-8 px-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">Recent entries</p>
          <Link to="/diary/calendar" className="flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-ink">
            <CalendarIcon className="size-3.5" /> Calendar
          </Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : recentEntries.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-border rounded-2xl bg-paper px-4">
            <p className="font-serif text-sm italic text-muted-foreground">The diary is closed. Tap above to open it.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {recentEntries.map((e) => {
              const dateObj = new Date(e.entry_date + "T00:00:00");
              const mName = dateObj.toLocaleDateString("en-US", { month: "short" });
              const dNum = dateObj.toLocaleDateString("en-US", { day: "numeric" });
              return (
                <li key={e.id}>
                  <Link
                    to="/diary/entry/$id"
                    params={{ id: e.id }}
                    className="group flex items-center gap-4 rounded-2xl border border-hairline bg-paper px-4 py-3.5 transition-colors hover:bg-warm"
                  >
                    <div className="flex w-12 shrink-0 flex-col items-center">
                      <span className="font-serif text-xl italic leading-none text-ink">{dNum}</span>
                      <span className="eyebrow mt-1">{mName}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-serif text-[15px] italic leading-snug text-ink">{e.body?.[0] || "Empty entry..."}</p>
                      <p className="mt-1 text-[11px] font-medium text-muted-foreground">{e.word_count || 0} words</p>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function ShortcutCard({ to, icon, label, value }: { to: "/diary/streak" | "/diary/moods" | "/diary/insights"; icon: ReactNode; label: string; value: string }) {
  return (
    <Link
      to={to}
      className="flex flex-col items-start gap-2 rounded-2xl border border-hairline bg-paper px-3.5 py-3 transition-colors hover:bg-warm"
    >
      <div className="grid size-7 place-items-center rounded-full bg-warm">{icon}</div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        <p className="font-serif text-[15px] italic text-ink">{value}</p>
      </div>
    </Link>
  );
}
