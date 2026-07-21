import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Flame, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/streak")({
  head: () => ({
    meta: [
      { title: "Streak — Diary — INKLY" },
      { name: "description", content: "Your writing streak and milestones." },
    ],
  }),
  component: StreakDashboard,
});

function StreakDashboard() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all diary entries for streak calculations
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
        .select("entry_date")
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

  // Perform streak & milestone calculations
  const calculateStreaks = () => {
    if (dbEntries.length === 0) {
      return {
        current: 0,
        longest: 0,
        last14: Array(14).fill(0),
        milestones: [
          { days: 7, label: "First week", done: false, next: true },
          { days: 14, label: "Fortnight", done: false },
          { days: 30, label: "A full month", done: false },
          { days: 100, label: "Centennial", done: false },
        ],
      };
    }

    // 1. Get unique sorted dates descending
    const dates = Array.from(new Set(dbEntries.map((e) => e.entry_date)))
      .map((d) => new Date((d as string) + "T00:00:00"))
      .sort((a, b) => b.getTime() - a.getTime());

    // 2. Calculate Current Streak
    let current = 0;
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
            current++;
            expectedDate.setDate(expectedDate.getDate() - 1);
          } else if (diff > 0) {
            break;
          }
        }
      }
    }

    // 3. Calculate Longest Streak
    let longest = 0;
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
          if (temp > longest) longest = temp;
          temp = 1;
          expectedDate = new Date(d);
          expectedDate.setDate(expectedDate.getDate() - 1);
        }
      }
    }
    if (temp > longest) longest = temp;
    if (current > longest) longest = current;

    // 4. Calculate last 14 days activity
    const last14 = Array(14).fill(0);
    const dateLabels = Array(14).fill(0);
    for (let i = 0; i < 14; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - (13 - i));
      const checkStr = checkDate.toISOString().split("T")[0];
      const exists = dbEntries.some((e) => e.entry_date === checkStr);
      last14[i] = exists ? 1 : 0;
      dateLabels[i] = checkDate.getDate();
    }

    // 5. Calculate Milestones
    const milestonesList = [7, 14, 30, 100];
    let nextSet = false;
    const milestones = milestonesList.map((m) => {
      const done = longest >= m;
      let next = false;
      if (!done && !nextSet) {
        next = true;
        nextSet = true;
      }
      
      let label = "First week";
      if (m === 14) label = "Fortnight";
      if (m === 30) label = "A full month";
      if (m === 100) label = "Centennial";

      return { days: m, label, done, next };
    });

    // If all are completed, default first as next
    if (!nextSet) {
      milestones[0].next = true;
    }

    return { current, longest, last14, dateLabels, milestones };
  };

  const { current, longest, last14, dateLabels = [], milestones } = calculateStreaks();

  return (
    <div className="animate-fade-up">
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Streak</p>
        <div className="size-9" />
      </header>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
          <p className="eyebrow mt-4">Calculating streaks...</p>
        </div>
      ) : (
        <>
          {/* Hero */}
          <section className="px-6 pt-8 text-center">
            <div className="relative mx-auto grid size-44 place-items-center">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-ember/30 to-transparent blur-2xl" />
              <div className="absolute inset-3 rounded-full ring-1 ring-ember/30" />
              <div className="absolute inset-6 rounded-full ring-1 ring-ember/20" />
              <div className="relative flex flex-col items-center">
                <Flame className="size-7 text-ember animate-pulse-soft" />
                <p className="mt-1 font-serif text-[56px] leading-none italic text-ink">{current}</p>
                <p className="eyebrow mt-1">Days</p>
              </div>
            </div>
            <p className="mx-auto mt-6 max-w-[280px] font-serif text-[17px] italic leading-snug text-ink">
              {current > 0
                ? `Your current streak is ${current} day${current === 1 ? "" : "s"}. Longest streak is ${longest}. Keep the flame.`
                : `Open your diary to start a new streak. Your record is ${longest} days.`}
            </p>
          </section>

          {/* Last 14 days */}
          <section className="mt-9 px-6">
            <p className="eyebrow mb-3">Last 14 days</p>
            <div className="rounded-2xl bg-paper p-4 ring-1 ring-hairline">
              <div className="flex items-end justify-between gap-1.5">
                {last14.map((v, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className={`w-full rounded transition-all ${v ? "bg-ember" : "bg-muted"}`} style={{ height: v ? 32 : 8 }} />
                    <span className="text-[9px] font-medium text-muted-foreground">{dateLabels[i]}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Milestones */}
          <section className="mt-8 px-6 pb-6">
            <p className="eyebrow mb-3">Milestones</p>
            <ul className="space-y-2">
              {milestones.map((m) => (
                <li
                  key={m.days}
                  className={`flex items-center gap-4 rounded-2xl border px-4 py-3.5 ${
                    m.done ? "border-hairline bg-paper" : m.next ? "border-ember/30 bg-ember/5" : "border-hairline bg-paper opacity-60"
                  }`}
                >
                  <div className={`grid size-9 place-items-center rounded-full font-serif text-sm italic ${
                    m.done ? "bg-ink text-page" : m.next ? "bg-ember text-page" : "bg-muted text-muted-foreground"
                  }`}>
                    {m.days}
                  </div>
                  <div className="flex-1">
                    <p className="font-serif text-[15px] italic text-ink">{m.label}</p>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {m.done ? "Reached" : m.next ? `${m.days - current} days to go` : "Locked"}
                    </p>
                  </div>
                  {m.next && <span className="text-xs font-semibold text-ember">Next</span>}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
