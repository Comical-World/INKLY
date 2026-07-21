import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Sparkles, Loader2, Images } from "lucide-react";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/moments/anniversaries")({
  head: () => ({ meta: [{ title: "On this day — INKLY" }] }),
  component: Page,
});

const gradients = [
  "from-sky-100 to-stone-100",
  "from-amber-100 to-rose-100",
  "from-emerald-100 to-stone-100",
];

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

function Page() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch all moments
  const { data: dbMoments = [], isLoading } = useQuery<MomentItem[]>({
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

  // Filter moments taken on this day in past years
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentDate = today.getDate();
  const currentYear = today.getFullYear();

  const items = dbMoments
    .filter((m) => {
      const d = new Date(m.taken_at);
      return (
        d.getMonth() === currentMonth &&
        d.getDate() === currentDate &&
        d.getFullYear() < currentYear
      );
    })
    .map((m) => {
      const d = new Date(m.taken_at);
      const diffYears = currentYear - d.getFullYear();
      return {
        id: m.id,
        years: diffYears,
        title: m.title,
        body: m.caption || "A quiet observation, remembered.",
        image_url: m.image_url,
      };
    });

  const dateStr = today.toLocaleDateString("en-US", { month: "long", day: "numeric" });

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-2 pt-14">
        <Link to="/moments" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">On this day</h1>
      </header>
      <p className="px-6 pb-4 text-sm text-muted-foreground">Memories from {dateStr}, returning gently.</p>

      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 pt-12 text-center flex flex-col items-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-muted mb-4">
            <Sparkles className="size-6 text-muted-foreground" />
          </div>
          <h3 className="font-serif text-lg italic text-ink">No anniversaries today</h3>
          <p className="text-sm text-muted-foreground max-w-xs mt-1">
            As you build your archive, moments from past years will reappear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-4 px-6 pb-6">
          {items.map((m, i) => (
            <li
              key={m.id}
              className="overflow-hidden rounded-2xl bg-paper ring-1 ring-hairline animate-fade-up"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <Link to="/moments/detail/$id" params={{ id: m.id }} className="block">
                {m.image_url ? (
                  <img src={m.image_url} alt={m.title} className="aspect-[16/9] w-full object-cover" />
                ) : (
                  <div className={`relative aspect-[16/9] bg-gradient-to-br ${gradients[i % gradients.length]}`}>
                    <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
                      <Sparkles className="size-3 text-ember" />
                      {m.years} year{m.years > 1 ? "s" : ""} ago
                    </div>
                  </div>
                )}
                <div className="p-4">
                  {m.image_url && (
                    <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Sparkles className="size-3 text-ember" />
                      <span>{m.years} year{m.years > 1 ? "s" : ""} ago</span>
                    </div>
                  )}
                  <h3 className="text-[15px] font-semibold">{m.title}</h3>
                  <p className="mt-1 font-serif italic leading-snug text-muted-foreground">"{m.body}"</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
