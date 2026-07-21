import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search as SearchIcon, X, Clock, NotebookText, BookHeart, Images, Mic, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "Search — INKLY" }] }),
  component: SearchPage,
});

interface NoteItem {
  id: string;
  user_id: string;
  kind: "note" | "voice" | "capsule";
  title: string;
  body?: string;
  tags: string[];
  meta?: string;
  created_at: string;
}

interface DiaryEntry {
  id: string;
  user_id: string;
  entry_date: string;
  time_logged: string;
  title: string;
  body: string[];
  mood: string;
  word_count: number;
  is_draft: boolean;
  is_favourite: boolean;
  created_at: string;
  updated_at: string;
}

interface MomentItem {
  id: string;
  user_id: string;
  title: string;
  caption?: string;
  location?: string;
  image_url?: string;
  taken_at: string;
  created_at: string;
}

const filters = ["All", "Notes", "Diary", "Moments", "Voice", "Capsules"] as const;
const recentDefault = ["rainy afternoon", "Oslo", "letter to no one", "morning walk"];

function SearchPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all notes for client-side search
  const { data: dbNotes = [], isLoading: loadingNotes } = useQuery<NoteItem[]>({
    queryKey: ["notes", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:notes") : null;
        return local ? JSON.parse(local) : [];
      }
      const { data, error } = await supabase
        .from("notes")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch all diary entries
  const { data: dbDiary = [], isLoading: loadingDiary } = useQuery<DiaryEntry[]>({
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
        .select("*")
        .eq("is_draft", false)
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch all moments
  const { data: dbMoments = [], isLoading: loadingMoments } = useQuery<MomentItem[]>({
    queryKey: ["moments", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        return local ? JSON.parse(local) : [];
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

  const isLoadingData = loadingNotes || loadingDiary || loadingMoments;

  // Aggregate all items into a search index
  const allItems = [
    ...dbNotes.map((n) => ({
      id: n.id,
      kind: "note" as const,
      rawKind: n.kind,
      icon: n.kind === "voice" ? Mic : n.kind === "capsule" ? Clock : NotebookText,
      title: n.title,
      meta: n.kind === "capsule" ? `Time Capsule · ${n.meta}` : `Note · ${n.meta || "Draft"}`,
      body: n.body || "",
      tags: n.tags || [],
    })),
    ...dbDiary.map((d) => {
      const dateObj = new Date(d.entry_date + "T00:00:00");
      const formattedDate = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      const displayDate = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      return {
        id: d.id,
        kind: "diary" as const,
        rawKind: "diary",
        icon: BookHeart,
        title: d.title || `Diary entry from ${formattedDate}`,
        meta: `Diary · ${displayDate}`,
        body: d.body?.join(" ") || "",
        tags: [] as string[],
      };
    }),
    ...dbMoments.map((m) => {
      const dateObj = new Date(m.taken_at);
      const displayDate = dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      return {
        id: m.id,
        kind: "moment" as const,
        rawKind: "moment",
        icon: Images,
        title: m.title,
        meta: `Moment · ${displayDate}`,
        body: m.caption || "",
        tags: [] as string[],
      };
    }),
  ];

  // Perform search & filtering
  const has = q.trim().length > 0;

  const results = allItems.filter((item) => {
    // 1. Apply Kind Filters
    if (filter === "Notes" && item.kind !== "note") return false;
    if (filter === "Diary" && item.kind !== "diary") return false;
    if (filter === "Moments" && item.kind !== "moment") return false;
    if (filter === "Voice" && (item.kind !== "note" || item.rawKind !== "voice")) return false;
    if (filter === "Capsules" && (item.kind !== "note" || item.rawKind !== "capsule")) return false;

    // 2. Apply Text Query
    if (!has) return true;
    const query = q.toLowerCase();
    return (
      item.title.toLowerCase().includes(query) ||
      item.body.toLowerCase().includes(query) ||
      item.tags.some((t) => t.toLowerCase().includes(query))
    );
  });

  const empty = has && results.length === 0;

  const handleResultClick = (item: typeof allItems[0]) => {
    if (item.kind === "diary") {
      navigate({ to: "/diary/entry/$id", params: { id: item.id } });
    } else if (item.kind === "moment") {
      navigate({ to: "/moments/detail/$id", params: { id: item.id } });
    } else {
      // Notes go to main library page with filter preset
      navigate({ to: "/" });
    }
  };

  return (
    <div className="flex flex-col">
      <header className="sticky top-0 z-10 bg-page/90 px-6 pb-3 pt-14 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <label className="relative block flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search everything…"
              className="w-full rounded-xl border border-transparent bg-muted py-3 pl-10 pr-10 text-sm placeholder:text-muted-foreground focus:border-ring focus:bg-paper focus:outline-none"
            />
            {q && (
              <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                <X className="size-4" />
              </button>
            )}
          </label>
          <Link to="/" className="text-sm text-muted-foreground">Cancel</Link>
        </div>

        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition active:scale-95 cursor-pointer ${
                filter === f ? "bg-ink text-page" : "border border-border bg-paper text-muted-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      {isLoadingData ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : !has ? (
        <section className="px-6 pt-6">
          <p className="eyebrow mb-3">Browse by</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { icon: NotebookText, label: "Notes", to: "/" as const },
              { icon: BookHeart, label: "Diary", to: "/diary" as const },
              { icon: Images, label: "Moments", to: "/moments" as const },
            ].map(({ icon: Icon, label, to }) => (
              <Link key={label} to={to} className="rounded-2xl bg-paper p-4 ring-1 ring-hairline">
                <Icon className="size-5 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">{label}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : empty ? (
        <div className="flex flex-col items-center px-10 pt-20 text-center animate-fade-up">
          <div className="grid size-16 place-items-center rounded-full bg-muted">
            <SearchIcon className="size-7 text-muted-foreground" />
          </div>
          <p className="eyebrow mt-6">No matches</p>
          <h2 className="mt-2 font-serif text-2xl italic">Nothing for "{q}".</h2>
          <p className="mt-2 text-sm text-muted-foreground">Try a different word, or browse by section.</p>
        </div>
      ) : (
        <ul className="space-y-2 px-6 pt-5 pb-6">
          {results.map((item, i) => {
            const Icon = item.icon;
            return (
              <li
                key={item.id}
                onClick={() => handleResultClick(item)}
                className="animate-fade-up rounded-2xl bg-paper p-4 ring-1 ring-hairline cursor-pointer hover:bg-warm transition-colors"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="flex items-center gap-2">
                  <Icon className="size-3.5 text-muted-foreground" />
                  <span className="eyebrow">{item.meta}</span>
                </div>
                <h3 className="mt-2 text-[15px] font-semibold">{item.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.body}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
