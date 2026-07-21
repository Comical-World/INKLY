import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Search, Heart, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/library/$year/$month")({
  head: ({ params }) => {
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const monthIdx = parseInt(params.month, 10) - 1;
    const monthName = monthNames[monthIdx] || params.month;
    return {
      meta: [
        { title: `${monthName} ${params.year} — Diary — INKLY` },
        { name: "description", content: `View journal entries written in ${monthName} ${params.year}.` },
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

  // Filters within month
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch entries for this year-month prefix
  const { data: dbEntries = [], isLoading } = useQuery({
    queryKey: ["diary_entries", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        return getLocalItem<any[]>("inkly:diary_entries", []);
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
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

  // Filter completed entries for this specific year & month
  const prefix = `${year}-${month}`;
  const monthEntries = dbEntries.filter((e) => {
    if (e.is_draft) return false;
    const dateStr = e.entry_date as string;
    return dateStr.startsWith(prefix);
  });

  // Apply search/mood/favorite filters
  const filteredEntries = monthEntries.filter((e) => {
    const matchesSearch =
      searchQuery.trim() === "" ||
      (e.title && e.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (e.body && e.body.some((p: string) => p.toLowerCase().includes(searchQuery.toLowerCase())));

    const matchesFavorite = !onlyFavorites || e.is_favourite;

    return matchesSearch && matchesFavorite;
  });

  const monthIdx = parseInt(month, 10) - 1;
  const monthName = monthNames[monthIdx] || month;

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link
          to="/diary/library/$year"
          params={{ year }}
          className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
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
          {isLoading ? "Loading..." : `${monthEntries.length} entries written`}
        </p>
      </section>

      {/* Search & Filter tools */}
      <section className="px-6 pt-5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search entries in this month..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl border border-hairline bg-paper py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ink"
          />
        </div>

        <div className="mt-3 flex items-center justify-end">
          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold ring-1 transition-colors cursor-pointer ${
              onlyFavorites
                ? "bg-ember text-white ring-ember"
                : "bg-paper text-muted-foreground ring-hairline hover:bg-warm"
            }`}
          >
            <Heart className={`size-3 ${onlyFavorites ? "fill-white" : ""}`} />
            <span>Favorites</span>
          </button>
        </div>
      </section>

      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : filteredEntries.length === 0 ? (
        <section className="mt-12 px-6 text-center">
          <p className="font-serif text-sm italic text-muted-foreground">No entries found matching filters.</p>
        </section>
      ) : (
        <section className="mt-6 px-6 pb-12">
          <ul className="space-y-3.5">
            {filteredEntries.map((e) => {
              const dateObj = new Date(e.entry_date + "T00:00:00");
              const dayStr = dateObj.toLocaleDateString("en-US", { weekday: "short" });
              const dayNum = dateObj.getDate();

              return (
                <li key={e.id}>
                  <Link
                    to="/diary/entry/$id"
                    params={{ id: e.id }}
                    className="group flex items-center gap-4 rounded-2xl border border-hairline bg-paper px-4 py-4 transition-colors hover:bg-warm cursor-pointer"
                  >
                    {/* Date Block */}
                    <div className="flex w-12 shrink-0 flex-col items-center border-r border-hairline pr-3">
                      <span className="font-serif text-xl italic leading-none text-ink">{dayNum}</span>
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mt-1">{dayStr}</span>
                    </div>

                    {/* Meta & Title */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {e.is_favourite && (
                          <span className="flex items-center gap-1 text-[9px] font-semibold text-ember uppercase tracking-wider">
                            <Heart className="size-3 fill-ember text-ember shrink-0" />
                            <span>Favorite</span>
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 font-serif text-base leading-tight text-ink group-hover:text-ink/80 transition-colors truncate">
                        {e.title || `Entry for ${monthName} ${dayNum}`}
                      </h3>

                      <p className="mt-1 truncate text-xs text-muted-foreground leading-normal">
                        {e.body?.[0] || "Empty entry..."}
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
