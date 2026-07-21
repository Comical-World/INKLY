import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/calendar")({
  head: () => ({
    meta: [
      { title: "Calendar — Diary — INKLY" },
      { name: "description", content: "Browse your diary entries by date." },
    ],
  }),
  component: CalendarView,
});

const moodColors: Record<string, string> = {
  Serene: "bg-amber-300",
  Quiet: "bg-sky-200",
  Active: "bg-emerald-300",
  Weary: "bg-stone-300",
};

function CalendarView() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const startOfMonth = new Date(year, month, 1);
  const endOfMonth = new Date(year, month + 1, 0);

  const startStr = startOfMonth.toISOString().split("T")[0];
  const endStr = endOfMonth.toISOString().split("T")[0];

  // Fetch entries for active month
  const { data: monthEntries = [], isLoading } = useQuery({
    queryKey: ["diary_entries_month", user?.id, startStr, endStr],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:diary_entries") : null;
        const list: any[] = local ? JSON.parse(local) : [];
        return list.filter((e) => e.entry_date >= startStr && e.entry_date <= endStr && !e.is_draft);
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("id, entry_date, mood")
        .eq("user_id", user?.id)
        .eq("is_draft", false)
        .gte("entry_date", startStr)
        .lte("entry_date", endStr);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // June 2026 starts Monday (index 0). Offset first day of month.
  const firstDayIndex = startOfMonth.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const firstDayOffset = firstDayIndex === 0 ? 6 : firstDayIndex - 1; // Mon=0, ..., Sun=6
  const daysInMonth = endOfMonth.getDate();
  
  const cells: (number | null)[] = [
    ...Array(firstDayOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  // Map day numbers to entry data
  const entryMap: Record<number, { id: string }> = {};
  monthEntries.forEach((e) => {
    const day = new Date(e.entry_date + "T00:00:00").getDate();
    entryMap[day] = {
      id: e.id,
    };
  });

  const monthName = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const entriesCount = monthEntries.length;

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const todayDay = today.getDate();

  const handleCellClick = (dayNum: number) => {
    const entry = entryMap[dayNum];
    if (entry) {
      navigate({ to: `/diary/entry/${entry.id}` });
    } else {
      // Calculate selected date
      const selectedDate = new Date(year, month, dayNum);
      const selectedDateStr = selectedDate.toLocaleDateString("sv-SE"); // sv-SE outputs YYYY-MM-DD in local time
      
      const confirmCreate = window.confirm(
        `No entry found for ${selectedDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. Would you like to write one?`
      );
      if (confirmCreate) {
        navigate({ to: "/diary/write", search: { date: selectedDateStr } });
      }
    }
  };

  if (loading || (!user && !loading)) {
    return null;
  }

  return (
    <div className="animate-fade-up">
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Calendar</p>
        <div className="size-9" />
      </header>

      <section className="px-6 pt-6">
        <div className="flex items-center justify-between">
          <button onClick={handlePrevMonth} className="grid size-8 place-items-center rounded-full hover:bg-muted cursor-pointer">
            <ChevronLeft className="size-4" />
          </button>
          <h1 className="font-serif text-2xl italic text-ink">{monthName}</h1>
          <button onClick={handleNextMonth} className="grid size-8 place-items-center rounded-full hover:bg-muted cursor-pointer">
            <ChevronRight className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-center text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${entriesCount} entr${entriesCount === 1 ? "y" : "ies"} this month`}
        </p>
      </section>

      <section className="px-5 pt-6 pb-12">
        <div className="grid grid-cols-7 gap-1 px-1 pb-3">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className="text-center text-[10px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">{d}</span>
          ))}
        </div>
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              
              const entry = entryMap[d];
              const isToday = isCurrentMonth && d === todayDay;
              const isFuture = isCurrentMonth ? d > todayDay : currentDate > today;

              return (
                <button
                  key={i}
                  disabled={isFuture && !isToday}
                  onClick={() => handleCellClick(d)}
                  className={`relative grid aspect-square place-items-center rounded-xl text-sm transition-colors cursor-pointer ${
                    isToday ? "bg-ink text-page" : isFuture ? "text-muted-foreground/40 cursor-not-allowed" : "hover:bg-warm"
                  }`}
                >
                  <span className={`font-serif ${isToday ? "italic font-semibold" : ""}`}>{d}</span>
                  {entry && !isToday && (
                    <span className="absolute bottom-1.5 size-1.5 rounded-full bg-ink/40" />
                  )}
                  {isToday && <span className="absolute bottom-1.5 size-1.5 rounded-full bg-ember" />}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
