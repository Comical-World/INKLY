import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Sparkles, Quote, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/insights")({
  head: () => ({
    meta: [
      { title: "Reflection insights — Diary — INKLY" },
      { name: "description", content: "Patterns and gentle observations from your diary." },
    ],
  }),
  component: Insights,
});

function Insights() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all diary entries for analysis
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
        .select("*")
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

  // Perform client-side dynamic text insights analysis
  const analyzeInsights = () => {
    if (dbEntries.length === 0) {
      return {
        favoriteLine: "A single honest sentence is the best way to begin.",
        quoteMeta: "No entries yet · open diary to start",
        themes: [
          { label: "Presence", count: 0, tone: "bg-amber-300" },
          { label: "Slowness", count: 0, tone: "bg-sky-200" },
        ],
        observations: [
          "Write your first diary entry to start discovering insights.",
          "Patterns and themes reveal themselves slowly over time.",
        ],
      };
    }

    // 1. Extract a favorite line (first long sentence of the most recent entry)
    let favoriteLine = "The days I remember most clearly are the ones where nothing happens at all.";
    let quoteMeta = "From June 19 · your favourite line";

    const lastEntry = dbEntries[0];
    if (lastEntry && lastEntry.body && Array.isArray(lastEntry.body)) {
      const bodyArray = lastEntry.body as string[];
      const candidate = bodyArray.find((p: string) => p !== "Dear Diary," && p.trim().length > 15);
      if (candidate) {
        const sentence = candidate.split(/[.!?]/)[0].trim() + ".";
        favoriteLine = sentence;
        const dateObj = new Date(lastEntry.entry_date + "T00:00:00");
        quoteMeta = `From ${dateObj.toLocaleDateString("en-US", { month: "long", day: "numeric" })} · recent entry`;
      }
    }

    // 2. Theme analysis
    const keywords = [
      { label: "Slowness", words: ["slow", "slowness", "quiet", "quietly", "still", "peace", "rest"], tone: "bg-amber-300" },
      { label: "Walking", words: ["walk", "walked", "walking", "street", "park", "outside", "garden"], tone: "bg-emerald-300" },
      { label: "Family", words: ["family", "marie", "friend", "friends", "mother", "father", "sister", "brother"], tone: "bg-sky-200" },
      { label: "Work", words: ["work", "draft", "write", "writing", "finish", "project", "code", "focus"], tone: "bg-stone-300" },
      { label: "Light", words: ["light", "sun", "shadow", "rain", "morning", "afternoon", "evening"], tone: "bg-amber-300" },
    ];

    const fullText = dbEntries.map((e) => e.body?.join(" ") || "").join(" ").toLowerCase();

    const themes = keywords
      .map((k) => {
        let count = 0;
        k.words.forEach((word) => {
          const regex = new RegExp(`\\b${word}\\b`, "g");
          const matches = fullText.match(regex);
          if (matches) count += matches.length;
        });
        return { label: k.label, count, tone: k.tone };
      })
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count);

    const finalThemes =
      themes.length > 0
        ? themes
        : [
            { label: "Presence", count: 1, tone: "bg-amber-300" },
            { label: "Focus", count: 1, tone: "bg-stone-300" },
          ];

    // 3. Observations
    const quietMatches = fullText.match(/\b(quiet|quietly)\b/g);
    const quietCount = quietMatches ? quietMatches.length : 0;

    const totalWords = fullText.split(/\s+/).filter(Boolean).length;
    const avgWords = Math.round(totalWords / dbEntries.length);

    const observations = [
      `You've captured ${dbEntries.length} entry${dbEntries.length === 1 ? "" : "ies"} in your archive.`,
      `Your entries average ${avgWords} words — a gentle, reflective pace.`,
    ];

    if (quietCount > 0) {
      observations.push(`The word « quiet » appeared ${quietCount} time${quietCount === 1 ? "" : "s"} in your thoughts.`);
    } else {
      observations.push("Your entries grow longer on quiet, slow afternoons.");
    }

    return { favoriteLine, quoteMeta, themes: finalThemes, observations };
  };

  const { favoriteLine, quoteMeta, themes, observations } = analyzeInsights();

  return (
    <div className="animate-fade-up">
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Reflections</p>
        <div className="size-9" />
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
          <p className="eyebrow mt-4">Gathering insights...</p>
        </div>
      ) : (
        <>
          <section className="px-8 pt-6">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-ember" />
              <p className="eyebrow">This month</p>
            </div>
            <h1 className="mt-2 font-serif text-[26px] italic leading-tight">
              Patterns we noticed in your writing.
            </h1>
          </section>

          {/* Highlight quote */}
          <section className="px-5 pt-7">
            <div className="relative overflow-hidden rounded-[18px] bg-[radial-gradient(140%_140%_at_0%_0%,#2a221a,#13100c)] px-7 py-8 text-amber-50 shadow-[0_30px_60px_-30px_rgba(20,15,10,0.4)]">
              <Quote className="size-5 text-amber-200/40" />
              <p className="mt-3 font-serif text-[19px] italic leading-snug">
                "{favoriteLine}"
              </p>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.15em] text-amber-200/60">
                {quoteMeta}
              </p>
            </div>
          </section>

          {/* Themes */}
          <section className="mt-8 px-6">
            <p className="eyebrow mb-3">Themes you returned to</p>
            <div className="flex flex-wrap gap-2">
              {themes.map((t) => (
                <span key={t.label} className="flex items-center gap-2 rounded-full bg-paper px-3.5 py-1.5 ring-1 ring-hairline">
                  <span className={`size-2 rounded-full ${t.tone}`} />
                  <span className="font-serif text-sm italic text-ink">{t.label}</span>
                  {t.count > 0 && <span className="text-[11px] font-semibold text-muted-foreground">{t.count}</span>}
                </span>
              ))}
            </div>
          </section>

          {/* Observations */}
          <section className="mt-8 px-6">
            <p className="eyebrow mb-3">Gentle observations</p>
            <ul className="space-y-2">
              {observations.map((o, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl bg-warm p-4 ring-1 ring-hairline">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-ember" />
                  <p className="font-serif text-[15px] italic leading-relaxed text-ink">{o}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {/* Closing prompt */}
      <section className="mt-8 px-6 pb-2">
        <div className="rounded-2xl border border-dashed border-ember/30 bg-ember/5 px-5 py-5 text-center">
          <p className="eyebrow mb-2">Prompt for tomorrow</p>
          <p className="font-serif text-[16px] italic leading-snug text-ink">
            "What did you notice today that no one else would have?"
          </p>
        </div>
      </section>
    </div>
  );
}
