import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, Search, Heart, Palette, BookOpen, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/library")({
  head: () => ({
    meta: [
      { title: "Library — Diary — INKLY" },
      { name: "description", content: "Your collection of written memories, organized by volume." },
    ],
  }),
  component: DiaryLibraryLayout,
});

function DiaryLibraryLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cleanPath = pathname.replace(/\/$/, "");
  if (cleanPath !== "/diary/library") return <Outlet />;
  return <LibraryHome />;
}

const getRoman = (num: number) => {
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"];
  return roman[num - 1] || num.toString();
};



function LibraryHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all diary entries (excluding drafts for general display, but let's query them all)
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
        .order("entry_date", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading)) {
    return null;
  }

  // Filtered entries for search / filters
  const completedEntries = dbEntries.filter((e) => !e.is_draft);

  const filteredEntries = completedEntries.filter((e) => {
    // Search query match (title or body content)
    const matchesSearch =
      searchQuery.trim() === "" ||
      (e.title && e.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (e.body && e.body.some((p: string) => p.toLowerCase().includes(searchQuery.toLowerCase())));

    // Favorites match
    const matchesFavorite = !onlyFavorites || e.is_favourite;

    return matchesSearch && matchesFavorite;
  });

  // Extract years and volume groupings if not searching
  const years = Array.from(
    new Set(completedEntries.map((e) => new Date(e.entry_date + "T00:00:00").getFullYear()))
  ).sort((a, b) => a - b); // oldest to newest

  const activeFilters = searchQuery.trim() !== "" || onlyFavorites;

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Diary Library</p>
        <div className="size-9" />
      </header>

      {/* Search and Filters Bar */}
      <section className="px-6 pt-6">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search diary entries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl border border-hairline bg-paper py-3 pl-10 pr-4 text-sm text-ink placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ink"
          />
        </div>

        <div className="mt-3 flex items-center justify-end">
          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors cursor-pointer ${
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
        <div className="flex min-h-[300px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : activeFilters ? (
        /* Render Search/Filter Results */
        <section className="mt-6 px-6 pb-12">
          <div className="mb-4 flex items-center justify-between">
            <p className="eyebrow">{filteredEntries.length} match{filteredEntries.length === 1 ? "" : "es"}</p>
          </div>
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-paper py-12 text-center px-4">
              <p className="font-serif text-sm italic text-muted-foreground">No entries match your search criteria.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {filteredEntries.map((e) => {
                const dateObj = new Date(e.entry_date + "T00:00:00");
                const dateStr = dateObj.toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric"
                });
                return (
                  <li key={e.id}>
                    <Link
                      to="/diary/entry/$id"
                      params={{ id: e.id }}
                      className="group flex items-center gap-4 rounded-2xl border border-hairline bg-paper px-4 py-3.5 transition-colors hover:bg-warm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{dateStr}</span>
                          {e.is_favourite && <Heart className="size-3 fill-ember text-ember shrink-0" />}
                        </div>
                        <h3 className="mt-1 font-serif text-base italic leading-tight text-ink truncate">
                          {e.title || `Entry for ${dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                        </h3>
                        <p className="mt-1 truncate text-xs text-muted-foreground leading-relaxed">
                          {e.body?.[0] || "Empty entry..."}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : years.length === 0 ? (
        /* Empty State */
        <section className="mt-12 px-6 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-full bg-warm text-muted-foreground ring-1 ring-hairline">
            <BookOpen className="size-6" />
          </div>
          <h2 className="mt-5 font-serif text-xl italic text-ink">Your bookshelf is empty</h2>
          <p className="mx-auto mt-2 max-w-[240px] text-xs text-muted-foreground">
            Write your first journal entry to begin binding your first volume of memories.
          </p>
          <Link
            to="/diary/write"
            className="mt-6 inline-flex items-center justify-center rounded-full bg-ink px-6 py-2.5 text-xs font-semibold text-page transition active:scale-95 cursor-pointer"
          >
            Start Writing
          </Link>
        </section>
      ) : (
        /* Bookshelf Volume List */
        <section className="mt-8 px-6 pb-12">
          <p className="eyebrow mb-6">Volumes</p>
          
          {/* Bookshelf Grid */}
          <div className="relative rounded-[24px] bg-gradient-to-b from-[#f8f5f0] to-[#eae3d5] p-6 shadow-[inset_0_4px_20px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.05)] ring-1 ring-black/5">
            <div className="grid grid-cols-2 gap-x-6 gap-y-10">
              {years.map((year, idx) => {
                const romanVolume = getRoman(idx + 1);
                const count = completedEntries.filter(
                  (e) => new Date(e.entry_date + "T00:00:00").getFullYear() === year
                ).length;

                return (
                  <Link
                    key={year}
                    to="/diary/library/$year"
                    params={{ year: year.toString() }}
                    className="group flex flex-col items-center cursor-pointer"
                  >
                    {/* 3D Book Container */}
                    <div className="relative aspect-[3/4.2] w-full max-w-[120px] transition-all duration-300 group-hover:-translate-y-2 group-hover:shadow-[0_15px_30px_rgba(60,40,20,0.25)] shadow-[0_8px_16px_rgba(60,40,20,0.15)] [transform-style:preserve-3d]">
                      {/* Spine Gradient Backing */}
                      <div className="absolute inset-0 rounded-l-[3px] rounded-r-[8px] bg-gradient-to-r from-[#2c2016] via-[#4a3b2c] to-[#2c2016] ring-1 ring-black/10" />
                      
                      {/* Book Cover Design */}
                      <div className="absolute inset-[3px] rounded-l-[2px] rounded-r-[6px] border border-amber-200/10 bg-gradient-to-br from-[#3e3226] to-[#1f1710] p-3 text-center flex flex-col justify-between">
                        {/* Gold borders */}
                        <div className="absolute inset-1.5 rounded-[3px] border border-amber-200/20" />
                        
                        <span className="relative z-10 font-serif text-[9px] uppercase tracking-[0.25em] text-amber-200/40">
                          Volume {romanVolume}
                        </span>
                        
                        <div className="relative z-10 my-auto flex flex-col items-center">
                          <span className="font-serif text-2xl font-bold tracking-tight text-amber-100/90">
                            {year}
                          </span>
                          <div className="mt-1.5 h-[1px] w-6 bg-amber-200/30" />
                          <span className="mt-1 text-[8px] font-semibold text-amber-200/50 uppercase tracking-widest">
                            INKLY
                          </span>
                        </div>
                        
                        <span className="relative z-10 text-[8px] font-medium text-amber-200/40 uppercase tracking-wider">
                          {count} entry{count === 1 ? "" : "s"}
                        </span>
                      </div>

                      {/* Spine shadows */}
                      <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/50 to-transparent rounded-l-[3px]" />
                    </div>

                    {/* Book Label */}
                    <span className="mt-4 font-serif text-sm italic text-ink group-hover:text-ink/80 transition-colors">
                      Volume {romanVolume} ({year})
                    </span>
                  </Link>
                );
              })}
            </div>
            
            {/* Shelf Wood Plank Effect */}
            <div className="absolute -bottom-3 left-2 right-2 h-3.5 rounded-full bg-gradient-to-b from-[#b89572] to-[#8c6b4a] shadow-[0_4px_12px_rgba(0,0,0,0.15),0_1px_2px_rgba(0,0,0,0.1)] ring-1 ring-black/15" />
          </div>
        </section>
      )}
    </div>
  );
}
