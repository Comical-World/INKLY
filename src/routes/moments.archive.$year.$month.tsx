import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Loader2, Images } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { MomentImage } from "../components/MomentImage";

// Note: The Route declaration is around line 8, but we imported MomentImage at the top of the file.
// Let's modify the img element inside.

export const Route = createFileRoute("/moments/archive/$year/$month")({
  head: ({ params }) => {
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const monthIdx = parseInt(params.month, 10) - 1;
    const monthName = monthNames[monthIdx] || params.month;
    return {
      meta: [
        { title: `${monthName} ${params.year} — Moments — INKLY` },
        { name: "description", content: `View photo memories from ${monthName} ${params.year}.` },
      ],
    };
  },
  component: MonthView,
});

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function MonthView() {
  const { user, loading } = useAuth();
  const { year, month } = Route.useParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all moments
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

  // Filter completed entries for this specific year & month
  const prefix = `${year}-${month}`;
  const monthMoments = dbMoments.filter((m) => {
    const dateStr = m.taken_at as string;
    return dateStr.startsWith(prefix);
  });

  const monthIdx = parseInt(month, 10) - 1;
  const monthName = monthNames[monthIdx] || month;

  return (
    <div className="animate-fade-up min-h-screen pb-12">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link
          to="/moments/archive/$year"
          params={{ year }}
          className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">{monthName} {year}</p>
        <div className="size-9" />
      </header>

      {/* Title */}
      <section className="px-6 pt-8">
        <h1 className="font-serif text-3xl italic text-ink">{monthName}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${monthMoments.length} memories captured`}
        </p>
      </section>

      {/* Grid of memory cards */}
      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : monthMoments.length === 0 ? (
        <section className="mt-12 px-6 text-center">
          <p className="font-serif text-sm italic text-muted-foreground">No memories found for this month.</p>
        </section>
      ) : (
        <section className="mt-8 px-6">
          <div className="grid grid-cols-2 gap-4">
            {monthMoments.map((m) => {
              const dateObj = new Date(m.taken_at);
              const dayStr = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });

              return (
                <Link
                  key={m.id}
                  to="/moments/detail/$id"
                  params={{ id: m.id }}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-hairline bg-paper p-2.5 cursor-pointer hover:bg-warm transition-all shadow-[0_1px_2px_rgba(0,0,0,0.01)]"
                >
                  {/* Photo Thumbnail */}
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-muted relative">
                    {m.image_url ? (
                      <MomentImage url={m.image_url} alt={m.title} className="h-full w-full object-cover transition-transform group-hover:scale-102" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-stone-100 to-amber-50">
                        <Images className="size-5 text-stone-300" />
                      </div>
                    )}
                  </div>

                  {/* Info Metadata */}
                  <div className="mt-2.5 min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
                      <span>{dayStr}</span>
                      {m.location && <span className="truncate max-w-[50%]">{m.location.split(",")[0]}</span>}
                    </div>

                    <h3 className="mt-1 font-serif text-sm font-semibold leading-tight text-ink truncate group-hover:text-ink/80 transition-colors">
                      {m.title}
                    </h3>

                    {m.caption && (
                      <p className="mt-1 line-clamp-2 text-[11px] font-serif italic text-muted-foreground leading-normal">
                        "{m.caption}"
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
