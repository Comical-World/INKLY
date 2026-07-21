import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/profile/stats")({
  head: () => ({ meta: [{ title: "Statistics — INKLY" }] }),
  component: Page,
});

function Page() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch count of notes
  const { data: notesCount = 0 } = useQuery({
    queryKey: ["notes_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:notes") : null;
        const list = local ? JSON.parse(local) : [];
        return list.length;
      }
      const { count, error } = await supabase
        .from("notes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user?.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch count of moments
  const { data: momentsCount = 0 } = useQuery({
    queryKey: ["moments_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list = local ? JSON.parse(local) : [];
        return list.length;
      }
      const { count, error } = await supabase
        .from("moments")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user?.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch count of distinct locations in moments
  const { data: distinctPlacesCount = 0 } = useQuery({
    queryKey: ["distinct_places_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list: any[] = local ? JSON.parse(local) : [];
        const locations = list.map((m) => m.location?.trim()).filter(Boolean);
        return new Set(locations).size;
      }
      const { data, error } = await supabase
        .from("moments")
        .select("location")
        .eq("user_id", user?.id);
      if (error) throw error;
      const locations = data.map(m => m.location?.trim()).filter(Boolean);
      return new Set(locations).size;
    },
    enabled: !!user,
  });

  // Fetch diary entries for details
  const { data: dbDiary = [], isLoading: loadingDiary } = useQuery({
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
        .select("entry_date, body")
        .eq("is_draft", false)
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading) || loadingDiary) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Perform calculations
  const calculateAnalytics = () => {
    // 1. Total Words & Monthly history (Jan-Dec counts)
    let totalWords = 0;
    const monthlyWords = Array(12).fill(0); // Jan-Dec

    dbDiary.forEach((e) => {
      const text = e.body?.join(" ") || "";
      const count = text.split(/\s+/).filter(Boolean).length;
      totalWords += count;

      const date = new Date(e.entry_date + "T00:00:00");
      monthlyWords[date.getMonth()] += count;
    });

    // 2. Streaks
    let currentStreak = 0;
    let longestStreak = 0;

    if (dbDiary.length > 0) {
      const dates = Array.from(new Set(dbDiary.map((e) => e.entry_date)))
        .map((d) => new Date((d as string) + "T00:00:00"))
        .sort((a, b) => b.getTime() - a.getTime());

      // Current Streak
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const lastEntryDate = dates[0];
      if (lastEntryDate) {
        const diffDays = Math.floor((today.getTime() - lastEntryDate.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays <= 1) {
          let expectedDate = new Date(lastEntryDate);
          for (let i = 0; i < dates.length; i++) {
            const d = dates[i];
            const diff = Math.floor((expectedDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
            if (diff === 0) {
              currentStreak++;
              expectedDate.setDate(expectedDate.getDate() - 1);
            } else if (diff > 0) {
              break;
            }
          }
        }
      }

      // Longest Streak
      let temp = 0;
      let expectedDate = null;

      for (let i = 0; i < dates.length; i++) {
        const d = dates[i];
        if (!expectedDate) {
          temp = 1;
          expectedDate = new Date(d);
          expectedDate.setDate(expectedDate.getDate() - 1);
        } else {
          const diff = Math.floor((expectedDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
          if (diff === 0) {
            temp++;
            expectedDate.setDate(expectedDate.getDate() - 1);
          } else if (diff > 0) {
            if (temp > longestStreak) longestStreak = temp;
            temp = 1;
            expectedDate = new Date(d);
            expectedDate.setDate(expectedDate.getDate() - 1);
          }
        }
      }
      if (temp > longestStreak) longestStreak = temp;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
    }

    return { totalWords, monthlyWords, currentStreak, longestStreak };
  };

  const { totalWords, monthlyWords, currentStreak, longestStreak } = calculateAnalytics();

  const big = [
    { label: "Notes", value: String(notesCount), caption: "Thoughts captured" },
    { label: "Moments", value: String(momentsCount), caption: `across ${distinctPlacesCount} place${distinctPlacesCount === 1 ? "" : "s"}` },
    { label: "Diary entries", value: String(dbDiary.length), caption: "Days reflected" },
    { label: "Day streak", value: String(currentStreak), caption: `longest record ${longestStreak}` },
  ];

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-2 pt-14">
        <Link to="/profile" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Statistics</h1>
      </header>
      <p className="px-6 pb-5 text-sm text-muted-foreground">A quiet look at the shape of your archive.</p>

      <div className="grid grid-cols-2 gap-3 px-6">
        {big.map((s, i) => (
          <div
            key={s.label}
            className="rounded-2xl bg-paper p-5 ring-1 ring-hairline animate-fade-up"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <p className="eyebrow">{s.label}</p>
            <p className="mt-3 font-serif text-4xl italic">{s.value}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{s.caption}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 px-6 pb-6">
        <div className="rounded-2xl bg-ink p-5 text-page">
          <p className="eyebrow text-page/60">Words written in diary</p>
          <p className="mt-2 font-serif text-3xl italic">{totalWords.toLocaleString()}</p>
          <div className="mt-5 flex items-end gap-1.5 h-[90px]">
            {monthlyWords.map((w, i) => {
              const maxWords = Math.max(...monthlyWords);
              const height = maxWords > 0 ? (w / maxWords) * 70 : 0;
              
              return (
                <div
                  key={i}
                  className="flex-1 rounded-t bg-ember/70"
                  style={{ 
                    height: `${Math.max(4, height)}px`, 
                    opacity: 0.3 + i * 0.06 
                  }}
                  title={w.toLocaleString()}
                />
              );
            })}
          </div>
          <div className="mt-3 flex justify-between text-[10px] text-page/50">
            <span>Jan</span><span>Dec</span>
          </div>
        </div>
      </section>
    </div>
  );
}
