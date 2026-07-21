import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Search, MapPin, Loader2, Calendar, Images, BookOpen } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth, getLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/moments/archive")({
  head: () => ({
    meta: [
      { title: "Memory Archive — Moments — INKLY" },
      { name: "description", content: "Browse your captured photo memories by year and month." },
    ],
  }),
  component: MomentsArchiveLayout,
});

function MomentsArchiveLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cleanPath = pathname.replace(/\/$/, "");
  if (cleanPath !== "/moments/archive") return <Outlet />;
  return <ArchiveHome />;
}

function ArchiveHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [selectedYear, setSelectedYear] = useState("All");
  const [selectedMonth, setSelectedMonth] = useState("All");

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

  // Filter moments
  const filteredMoments = dbMoments.filter((m) => {
    const dateObj = new Date(m.taken_at);
    const mYear = dateObj.getFullYear().toString();
    const mMonthStr = (dateObj.getMonth() + 1).toString().padStart(2, "0");

    const matchesSearch =
      searchQuery.trim() === "" ||
      m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.caption && m.caption.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesLocation =
      locationFilter.trim() === "" ||
      (m.location && m.location.toLowerCase().includes(locationFilter.toLowerCase()));

    const matchesYear = selectedYear === "All" || mYear === selectedYear;
    const matchesMonth = selectedMonth === "All" || mMonthStr === selectedMonth;

    return matchesSearch && matchesLocation && matchesYear && matchesMonth;
  });

  const isFiltering =
    searchQuery.trim() !== "" ||
    locationFilter.trim() !== "" ||
    selectedYear !== "All" ||
    selectedMonth !== "All";

  // Group by year for Bookshelf / Albums view
  const yearsMap: Record<string, any[]> = {};
  dbMoments.forEach((m) => {
    const y = new Date(m.taken_at).getFullYear().toString();
    if (!yearsMap[y]) yearsMap[y] = [];
    yearsMap[y].push(m);
  });

  const years = Object.keys(yearsMap).sort((a, b) => b.localeCompare(a));

  // Months names array
  const monthNames = [
    { value: "01", label: "January" },
    { value: "02", label: "February" },
    { value: "03", label: "March" },
    { value: "04", label: "April" },
    { value: "05", label: "May" },
    { value: "06", label: "June" },
    { value: "07", label: "July" },
    { value: "08", label: "August" },
    { value: "09", label: "September" },
    { value: "10", label: "October" },
    { value: "11", label: "November" },
    { value: "12", label: "December" },
  ];

  return (
    <div className="animate-fade-up min-h-screen pb-12">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/moments" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Memory Archive</p>
        <div className="size-9" />
      </header>

      {/* Main Title */}
      <section className="px-6 pt-8">
        <h1 className="font-serif text-3xl italic text-ink">Archive</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${dbMoments.length} moments saved`}
        </p>
      </section>

      {/* Search & Filters */}
      <section className="px-6 pt-6 space-y-3">
        {/* Title / Caption Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search title or caption..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-hairline bg-paper py-2.5 pl-10 pr-4 text-xs text-ink placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ink"
          />
        </div>

        {/* Location & Year/Month filters group */}
        <div className="grid grid-cols-2 gap-2">
          {/* Location Search */}
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Filter by location..."
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-paper py-2.5 pl-9 pr-3 text-xs text-ink placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ink"
            />
          </div>

          {/* Year/Month selectors */}
          <div className="flex gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="flex-1 rounded-xl border border-hairline bg-paper px-2 py-2.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-ink cursor-pointer"
            >
              <option value="All">All Years</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="flex-1 rounded-xl border border-hairline bg-paper px-2 py-2.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-ink cursor-pointer"
            >
              <option value="All">All Months</option>
              {monthNames.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Content Body */}
      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : isFiltering ? (
        /* Filtered Search Results Grid */
        <section className="mt-8 px-6">
          <p className="eyebrow mb-4">Search Results ({filteredMoments.length})</p>
          {filteredMoments.length === 0 ? (
            <p className="text-center font-serif text-sm italic text-muted-foreground mt-8">No memories match your filters.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {filteredMoments.map((m) => (
                <Link
                  key={m.id}
                  to="/moments/detail/$id"
                  params={{ id: m.id }}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-hairline bg-paper p-2.5 cursor-pointer hover:bg-warm transition-all"
                >
                  {/* Photo thumbnail */}
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-muted relative">
                    {m.image_url ? (
                      <img src={m.image_url} alt={m.title} className="h-full w-full object-cover transition-transform group-hover:scale-102" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-stone-100 to-amber-50">
                        <Images className="size-5 text-stone-300" />
                      </div>
                    )}
                  </div>

                  {/* Meta & Title */}
                  <div className="mt-2.5 min-w-0 flex-1">
                    <p className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
                      {new Date(m.taken_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </p>
                    <h3 className="mt-0.5 font-serif text-sm font-semibold leading-tight text-ink truncate group-hover:text-ink/80 transition-colors">
                      {m.title}
                    </h3>
                    <p className="mt-0.5 text-[10px] text-muted-foreground truncate leading-normal">
                      {m.location || "Quiet space"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : years.length === 0 ? (
        /* Empty State */
        <section className="mt-12 px-6 text-center">
          <p className="font-serif text-sm italic text-muted-foreground">No moments found. Start capturing memories to build your archive!</p>
        </section>
      ) : (
        /* Year Albums / Collages list */
        <section className="mt-8 px-6 space-y-4">
          <p className="eyebrow mb-2">Years</p>
          <div className="grid grid-cols-2 gap-4">
            {years.map((yearStr) => {
              const moments = yearsMap[yearStr];
              const photos = moments.filter((m) => m.image_url).slice(0, 4);

              return (
                <Link
                  key={yearStr}
                  to="/moments/archive/$year"
                  params={{ year: yearStr }}
                  className="group flex flex-col rounded-2xl border border-hairline bg-paper p-3 cursor-pointer hover:bg-warm transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.01)]"
                >
                  {/* Collage Preview Container */}
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-muted relative grid grid-cols-2 grid-rows-2 gap-0.5">
                    {photos.length === 0 ? (
                      /* Fallback Gradient if no photos */
                      <div className="col-span-2 row-span-2 absolute inset-0 flex items-center justify-center bg-gradient-to-br from-stone-100 to-amber-50">
                        <Images className="size-6 text-stone-300" />
                      </div>
                    ) : (
                      /* Display up to 4 collage squares */
                      [0, 1, 2, 3].map((idx) => {
                        const m = photos[idx];
                        if (!m) return <div key={idx} className="bg-stone-50" />;
                        // If only 1 photo exists, let it take full span
                        const isSingle = photos.length === 1;
                        // If 2 photos exist, let them span 50% split
                        const isDouble = photos.length === 2;

                        const spanClass = isSingle
                          ? "col-span-2 row-span-2"
                          : isDouble
                            ? idx === 0
                              ? "col-span-2 row-span-1"
                              : "col-span-2 row-span-1"
                            : "";

                        return (
                          <div key={idx} className={`relative overflow-hidden ${spanClass}`}>
                            <img
                              src={m.image_url}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Year text info */}
                  <div className="mt-3 flex items-center justify-between">
                    <div>
                      <h2 className="font-serif text-lg font-bold italic text-ink group-hover:text-ink/80 transition-colors">
                        {yearStr}
                      </h2>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {moments.length} memor{moments.length === 1 ? "y" : "ies"}
                      </p>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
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
