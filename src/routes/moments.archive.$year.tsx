import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/moments/archive/$year")({
  head: ({ params }) => ({
    meta: [
      { title: `Volume ${params.year} — Moments — INKLY` },
      { name: "description", content: `View photo memories from ${params.year}.` },
    ],
  }),
  component: MomentsArchiveYearLayout,
});

function MomentsArchiveYearLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { year } = Route.useParams();
  const cleanPath = pathname.replace(/\/$/, "");
  if (cleanPath !== `/moments/archive/${year}`) return <Outlet />;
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

  // Fetch all moments for this year
  const { data: dbMoments = [], isLoading } = useQuery({
    queryKey: ["moments", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        return getLocalItem<any[]>("inkly:moments", []);
      }
      const { data, error } = await supabase
        .from("moments")
        .select("*")
        .order("taken_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading)) {
    return null;
  }

  // Filter completed entries for this year
  const yearMoments = dbMoments.filter((m) => {
    const dateStr = m.taken_at as string;
    return dateStr.startsWith(year);
  });

  // Group by month index (0-11)
  const monthCounts: Record<number, number> = {};
  yearMoments.forEach((m) => {
    const monthIdx = new Date(m.taken_at).getMonth();
    monthCounts[monthIdx] = (monthCounts[monthIdx] || 0) + 1;
  });

  // Sorted list of months that have memories (0-11)
  const activeMonths = Object.keys(monthCounts)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="animate-fade-up min-h-screen pb-12">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/moments/archive" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Year Volume {year}</p>
        <div className="size-9" />
      </header>

      {/* Title */}
      <section className="px-6 pt-8">
        <h1 className="font-serif text-3xl italic text-ink">{year}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${yearMoments.length} memories captured in this volume`}
        </p>
      </section>

      {/* Months list */}
      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : activeMonths.length === 0 ? (
        <section className="mt-12 px-6 text-center">
          <p className="font-serif text-sm italic text-muted-foreground">No memories found for this year.</p>
        </section>
      ) : (
        <section className="mt-8 px-6">
          <ul className="space-y-3">
            {activeMonths.map((monthIdx) => {
              const count = monthCounts[monthIdx];
              const monthStr = (monthIdx + 1).toString().padStart(2, "0");

              return (
                <li key={monthIdx}>
                  <Link
                    to="/moments/archive/$year/$month"
                    params={{ year, month: monthStr }}
                    className="group flex items-center justify-between rounded-2xl border border-hairline bg-paper px-5 py-4 transition-colors hover:bg-warm cursor-pointer"
                  >
                    <div>
                      <h2 className="font-serif text-lg italic text-ink group-hover:text-ink/80 transition-colors">
                        {monthNames[monthIdx]}
                      </h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {count} memor{count === 1 ? "y" : "ies"}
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
