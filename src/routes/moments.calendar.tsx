import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2, Images } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/moments/calendar")({
  head: () => ({ meta: [{ title: "Moments calendar — INKLY" }] }),
  component: Page,
});

const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

function Page() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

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

  // Fetch moments for the current month
  const { data: monthMoments = [], isLoading } = useQuery({
    queryKey: ["moments_month", user?.id, startStr, endStr],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list: any[] = local ? JSON.parse(local) : [];
        return list.filter((m) => {
          const mDate = m.taken_at.split("T")[0];
          return mDate >= startStr && mDate <= endStr;
        });
      }
      const { data, error } = await supabase
        .from("moments")
        .select("*")
        .eq("user_id", user?.id)
        .gte("taken_at", startStr)
        .lte("taken_at", endStr)
        .order("taken_at", { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  // Calendar calculations (0 = Sunday, 1 = Monday, etc. aligned to Sunday start in weekday titles)
  const firstDayOffset = startOfMonth.getDay(); 
  const daysInMonth = endOfMonth.getDate();
  
  const cells = Array.from({ length: 42 }, (_, i) => {
    const day = i - firstDayOffset + 1;
    const valid = day > 0 && day <= daysInMonth;
    
    // Count moments for this day
    let count = 0;
    if (valid) {
      count = monthMoments.filter((m) => {
        const d = new Date(m.taken_at);
        return d.getDate() === day;
      }).length;
    }

    return { day, valid, count };
  });

  const monthName = currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  // Filter moments for selected day
  const getSelectedDayMoments = () => {
    if (!selectedDay) return [];
    return monthMoments.filter((m) => new Date(m.taken_at).getDate() === selectedDay);
  };

  const selectedMoments = getSelectedDayMoments();

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-4 pt-14">
        <Link to="/moments" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Calendar</h1>
      </header>

      <div className="flex items-center justify-between px-6 pb-4">
        <button onClick={handlePrevMonth} className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline cursor-pointer">
          <ChevronLeft className="size-4" />
        </button>
        <p className="font-serif text-xl italic">{monthName}</p>
        <button onClick={handleNextMonth} className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline cursor-pointer">
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 px-6 pb-2">
        {weekdays.map((d, i) => (
          <span key={i} className="tab-label text-center text-muted-foreground">{d}</span>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1.5 px-6">
          {cells.map((c, i) => {
            const isSelected = selectedDay === c.day;
            const hasMoments = c.count > 0;
            
            return (
              <button
                key={i}
                disabled={!c.valid}
                onClick={() => setSelectedDay(c.day)}
                className={`relative aspect-square rounded-lg text-[11px] transition-all text-left ${
                  !c.valid 
                    ? "opacity-0 pointer-events-none" 
                    : hasMoments
                      ? isSelected
                        ? "bg-ink text-page ring-1 ring-ink scale-[1.03]"
                        : "bg-gradient-to-br from-amber-100 to-rose-100 ring-1 ring-hairline cursor-pointer hover:opacity-90"
                      : isSelected
                        ? "bg-ink text-page ring-1 ring-ink scale-[1.03]"
                        : "bg-paper ring-1 ring-hairline cursor-pointer hover:bg-warm"
                }`}
              >
                {c.valid && (
                  <span className={`absolute left-1.5 top-1 ${isSelected ? "text-page" : "text-muted-foreground"}`}>
                    {c.day}
                  </span>
                )}
                {hasMoments && (
                  <span className={`absolute bottom-1 right-1.5 rounded-full px-1.5 text-[9px] font-medium ${
                    isSelected ? "bg-page text-ink" : "bg-ink text-page"
                  }`}>
                    {c.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <section className="mt-8 px-6 pb-6">
        {selectedDay ? (
          <>
            <p className="eyebrow mb-3">
              {monthName.split(" ")[0]} {selectedDay} · {selectedMoments.length} memor{selectedMoments.length === 1 ? "y" : "ies"}
            </p>
            {selectedMoments.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-border rounded-2xl bg-paper px-4">
                <p className="font-serif text-sm italic text-muted-foreground">No moments captured on this day.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedMoments.map((m) => (
                  <Link
                    key={m.id}
                    to="/moments/detail/$id"
                    params={{ id: m.id }}
                    className="block rounded-2xl bg-paper p-4 ring-1 ring-hairline hover:bg-warm transition-colors"
                  >
                    <p className="text-[15px] font-semibold">{m.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{m.location || "Quiet space"}</p>
                  </Link>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 border border-dashed border-border rounded-2xl bg-paper px-4">
            <p className="font-serif text-sm italic text-muted-foreground">Select a date to view memories.</p>
          </div>
        )}
      </section>
    </div>
  );
}
