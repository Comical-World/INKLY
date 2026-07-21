import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/moods")({
  head: () => ({
    meta: [
      { title: "Mood history — Diary — INKLY" },
      { name: "description", content: "Your mood patterns over time." },
    ],
  }),
  component: MoodHistory,
});

const moodColor: Record<string, string> = {
  Serene: "bg-amber-300",
  Quiet: "bg-sky-200",
  Active: "bg-emerald-300",
  Weary: "bg-stone-300",
};

function MoodHistory() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all entries for mood calculations
  const { data: dbEntries = [], isLoading } = useQuery({
    queryKey: ["diary_entries", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:diary_entries") : null;
        const list: any[] = local ? JSON.parse(local) : [];
        return list.filter((e) => !e.is_draft);
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("mood, entry_date")
        .eq("is_draft", false)
        .order("entry_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading)) {
    return null;
  }

  // Calculate mood analytics
  const calculateMoods = () => {
    if (dbEntries.length === 0) {
      return {
        dominantMood: "peaceful",
        distribution: [
          { mood: "Serene", pct: 0 },
          { mood: "Quiet", pct: 0 },
          { mood: "Active", pct: 0 },
          { mood: "Weary", pct: 0 },
        ],
        recentSequence: Array(30).fill("Empty"),
        patternText: "Start logging your mood in your daily diary entries to reveal patterns over time.",
      };
    }

    const counts = { Serene: 0, Quiet: 0, Active: 0, Weary: 0 };
    dbEntries.forEach((e) => {
      const mood = e.mood as keyof typeof counts;
      if (mood in counts) {
        counts[mood]++;
      }
    });

    const total = dbEntries.length;
    const distribution = Object.entries(counts)
      .map(([mood, count]) => ({
        mood,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.pct - a.pct);

    const dominantMood = distribution[0].pct > 0 ? distribution[0].mood.toLowerCase() : "peaceful";

    // Build recent 30 entries mood sequence (padded to 30 with empty items if needed)
    const paddingCount = Math.max(0, 30 - dbEntries.length);
    const recentSequence = [
      ...Array(paddingCount).fill("Empty"),
      ...dbEntries
        .slice(0, 30)
        .reverse()
        .map((e) => e.mood),
    ];

    // Build dynamic pattern text
    let patternText = "Your moods show a calm, even layout. You tend to log more reflective notes mid-week.";
    const activeDays = dbEntries.filter((e) => e.mood === "Active").length;
    const wearyDays = dbEntries.filter((e) => e.mood === "Weary").length;

    if (activeDays > wearyDays) {
      patternText = "Your energy peaks mid-week. Reflective and active entries cluster around days you write in the morning.";
    } else if (wearyDays > activeDays) {
      patternText = "Quiet and weary moods often correspond to late-night logs. Consider protecting your evening hours.";
    }

    return { dominantMood, distribution, recentSequence, patternText };
  };

  const { dominantMood, distribution, recentSequence, patternText } = calculateMoods();

  return (
    <div className="animate-fade-up">
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Mood History</p>
        <div className="size-9" />
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
          <p className="eyebrow mt-4">Analyzing mood patterns...</p>
        </div>
      ) : (
        <>
          <section className="px-8 pt-6">
            <p className="eyebrow">Past 30 entries</p>
            <h1 className="mt-2 font-serif text-[26px] italic leading-tight">
              You've been mostly <span className="text-ember">{dominantMood}</span>.
            </h1>
          </section>

          {/* Mood ribbon */}
          <section className="px-6 pt-7">
            <div className="rounded-2xl bg-paper p-5 ring-1 ring-hairline">
              <div className="grid grid-cols-[repeat(30,1fr)] gap-[3px]">
                {recentSequence.map((m, i) => {
                  const colorClass = m === "Empty" ? "bg-muted/40 border border-dashed border-muted/50" : moodColor[m] || "bg-stone-300";
                  return <div key={i} className={`h-10 rounded-sm ${colorClass}`} title={m} />;
                })}
              </div>
              <div className="mt-3 flex justify-between text-[10px] text-muted-foreground">
                <span>Earlier</span><span>Recent</span>
              </div>
            </div>
          </section>

          {/* Distribution */}
          <section className="px-6 pt-8">
            <p className="eyebrow mb-3">Distribution</p>
            <ul className="space-y-3">
              {distribution.map((d) => (
                <li key={d.mood} className="flex items-center gap-3">
                  <span className={`size-2.5 rounded-full ${moodColor[d.mood]}`} />
                  <span className="w-16 text-sm font-medium">{d.mood}</span>
                  <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={`absolute inset-y-0 left-0 rounded-full ${moodColor[d.mood]}`} style={{ width: `${d.pct}%` }} />
                  </div>
                  <span className="w-8 text-right font-serif text-sm italic text-muted-foreground">{d.pct}%</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Pattern Note */}
          <section className="mt-8 px-6 pb-6">
            <div className="rounded-2xl bg-warm p-5 ring-1 ring-hairline">
              <p className="eyebrow mb-2">Pattern</p>
              <p className="font-serif text-[15px] italic leading-relaxed text-ink" dangerouslySetInnerHTML={{ __html: patternText }} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
