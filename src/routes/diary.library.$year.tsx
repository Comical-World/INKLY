import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/library/$year")({
  head: ({ params }) => ({
    meta: [
      { title: `Volume ${params.year} — Diary — INKLY` },
      { name: "description", content: `View journal entries from ${params.year}.` },
    ],
  }),
  component: DiaryLibraryYearLayout,
});

function DiaryLibraryYearLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { year } = Route.useParams();
  const cleanPath = pathname.replace(/\/$/, "");
  if (cleanPath !== `/diary/library/${year}`) return <Outlet />;
  return <YearView />;
}

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function YearView() {
  const { user, loading } = useAuth();
  const { year } = Route.useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch entries for this year
  const { data: dbEntries = [], isLoading } = useQuery({
    queryKey: ["diary_entries", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        return getLocalItem<any[]>("inkly:diary_entries", []);
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("entry_date, is_draft")
        .eq("user_id", user?.id)
        .order("entry_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading)) {
    return null;
  }

  // Filter completed entries for this year
  const yearEntries = dbEntries.filter((e) => {
    if (e.is_draft) return false;
    const dateStr = e.entry_date as string;
    return dateStr.startsWith(year);
  });

  // Group entries by month
  const monthCounts: Record<number, number> = {};
  yearEntries.forEach((e) => {
    const monthNum = new Date(e.entry_date + "T00:00:00").getMonth(); // 0-11
    monthCounts[monthNum] = (monthCounts[monthNum] || 0) + 1;
  });

  // Active months sorted (0 to 11)
  const activeMonths = Object.keys(monthCounts)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary/library" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Volume {year}</p>
        <div className="size-9" />
      </header>

      {/* Main Content */}
      <section className="px-6 pt-8">
        <h1 className="font-serif text-3xl italic text-ink">{year}</h1>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${yearEntries.length} entries written in this volume`}
        </p>
      </section>

      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : activeMonths.length === 0 ? (
        <section className="mt-12 px-6 text-center">
          <p className="font-serif text-sm italic text-muted-foreground">No entries found for this year.</p>
        </section>
      ) : (
        <section className="mt-8 px-6 pb-12">
          <ul className="space-y-3">
            {activeMonths.map((monthIdx) => {
              const count = monthCounts[monthIdx];
              // Convert index (0-11) to two-digit format (01-12)
              const monthStr = (monthIdx + 1).toString().padStart(2, "0");

              return (
                <li key={monthIdx}>
                  <Link
                    to="/diary/library/$year/$month"
                    params={{ year, month: monthStr }}
                    className="group flex items-center justify-between rounded-2xl border border-hairline bg-paper px-5 py-4 transition-colors hover:bg-warm cursor-pointer"
                  >
                    <div>
                      <h2 className="font-serif text-lg italic text-ink group-hover:text-ink/80 transition-colors">
                        {monthNames[monthIdx]}
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {count} entry{count === 1 ? "" : "s"}
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
