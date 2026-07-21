import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Flame, BookHeart, Feather, Sparkles, Mountain, Moon, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/profile/achievements")({
  head: () => ({ meta: [{ title: "Achievements — INKLY" }] }),
  component: Page,
});

function Page() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch count of notes
  const { data: notesCount = 0 } = useQuery({
    queryKey: ["notes_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:notes") : null;
        const list = local ? JSON.parse(local) : [];
        return list.length;
      }
      const { count, error } = await supabase
        .from("notes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user?.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch count of moments
  const { data: momentsCount = 0 } = useQuery({
    queryKey: ["moments_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list = local ? JSON.parse(local) : [];
        return list.length;
      }
      const { count, error } = await supabase
        .from("moments")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user?.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch diary entries for details
  const { data: dbDiary = [], isLoading: loadingDiary } = useQuery({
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
        .select("entry_date, time_logged")
        .eq("is_draft", false)
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (loading || (!user && !loading) || loadingDiary) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Calculate stats
  const longestStreak = () => {
    if (dbDiary.length === 0) return 0;
    const dates = Array.from(new Set(dbDiary.map((e) => e.entry_date)))
      .map((d) => new Date((d as string) + "T00:00:00"))
      .sort((a, b) => b.getTime() - a.getTime());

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
    return longest;
  };

  const streak = longestStreak();
  
  // Night writer count (after 10 PM)
  const nightEntries = dbDiary.filter((e) => {
    if (!e.time_logged) return false;
    const hour = parseInt(e.time_logged.split(":")[0], 10);
    return hour >= 22; // 10 PM is 22:00
  }).length;

  const badges = [
    { icon: Flame, name: "First flame", body: "Three days in a row.", unlocked: streak >= 3 },
    { icon: Feather, name: "Light hand", body: "Wrote ten quiet notes.", unlocked: notesCount >= 10 },
    { icon: BookHeart, name: "Soft routine", body: "Two weeks of diary.", unlocked: dbDiary.length >= 14 },
    { icon: Sparkles, name: "Anniversary", body: "Rediscovered a memory.", unlocked: momentsCount >= 1 },
    { icon: Moon, name: "Night writer", body: "Five entries after 10pm.", unlocked: nightEntries >= 5 },
    { icon: Mountain, name: "Hundred days", body: "A season of presence.", unlocked: dbDiary.length >= 100 },
  ];

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-2 pt-14">
        <Link to="/profile" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Achievements</h1>
      </header>
      <p className="px-6 pb-4 text-sm text-muted-foreground">Soft milestones for showing up. No streak shaming.</p>

      <div className="grid grid-cols-2 gap-3 px-6 pb-6">
        {badges.map(({ icon: Icon, name, body, unlocked }, i) => (
          <div
            key={name}
            className={`rounded-2xl p-4 ring-1 animate-fade-up ${unlocked ? "bg-paper ring-hairline" : "bg-muted/40 ring-hairline opacity-60"}`}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className={`grid size-12 place-items-center rounded-2xl ${unlocked ? "bg-ink text-page" : "bg-muted text-muted-foreground"}`}>
              <Icon className="size-5" />
            </div>
            <p className="mt-3 text-sm font-semibold">{name}</p>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{body}</p>
            {!unlocked && <p className="eyebrow mt-2">Locked</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
