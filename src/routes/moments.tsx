import { createFileRoute, Link, useNavigate, Outlet, useRouterState } from "@tanstack/react-router";
import { Sparkles, MapPin, Calendar as CalendarIcon, LayoutGrid, Plus, Loader2, Images, BookOpen, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { voiceStorage } from "../lib/voiceStorage";
import { MomentImage } from "../components/MomentImage";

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

export const Route = createFileRoute("/moments")({
  head: () => ({
    meta: [
      { title: "Moments — INKLY" },
      { name: "description", content: "A timeline of memories — photos, places, and the small things worth keeping." },
    ],
  }),
  component: MomentsLayout,
});

function MomentsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cleanPath = pathname.replace(/\/$/, "");
  if (cleanPath !== "/moments") return <Outlet />;
  return <MomentsPage />;
}

const gradients = [
  "from-stone-200 via-stone-100 to-amber-50",
  "from-emerald-100 to-stone-100",
  "from-amber-100 to-rose-100",
  "from-stone-200 to-stone-100",
  "from-sky-100 to-stone-100",
];

function MomentsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "calendar" | "places">("grid");

  // Form State
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [date, setDate] = useState(new Date().toLocaleDateString("sv-SE"));
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch Moments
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

  const handleCreateMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;

    setIsSaving(true);
    try {
      const momentId = Math.random().toString(36).substring(2);
      let imageUrl = "";

      // 1. Upload/Save file if exists
      if (imageFile) {
        if (user.id === "guest-user-id") {
          await voiceStorage.saveImage(momentId, imageFile);
          imageUrl = `local-image://${momentId}`;
        } else {
          const fileExt = imageFile.name.split(".").pop();
          const filePath = `${user.id}/${momentId}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("moments")
            .upload(filePath, imageFile);

          if (!uploadError) {
            const { data } = supabase.storage.from("moments").getPublicUrl(filePath);
            imageUrl = data.publicUrl;
          }
        }
      }

      const newMoment = {
        id: momentId,
        user_id: user.id,
        title: title.trim(),
        caption: caption.trim() || undefined,
        location: location.trim() || undefined,
        image_url: imageUrl || undefined,
        taken_at: new Date(date + "T12:00:00").toISOString(),
        created_at: new Date().toISOString(),
      };

      // 2. Insert into DB / LocalStorage
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list = local ? JSON.parse(local) : [];
        list.unshift(newMoment);
        if (typeof window !== "undefined") {
          localStorage.setItem("inkly:moments", JSON.stringify(list));
        }
      } else {
        const { error } = await supabase.from("moments").insert(newMoment);
        if (error) throw error;
      }

      // Reset
      setTitle("");
      setCaption("");
      setLocation("");
      setDate(new Date().toLocaleDateString("sv-SE"));
      setImageFile(null);
      setIsOpen(false);

      queryClient.invalidateQueries({ queryKey: ["moments"] });
      queryClient.invalidateQueries({ queryKey: ["moments_month"] });
    } catch (err) {
      console.error("Error creating moment:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleNav = (mode: "grid" | "calendar" | "places") => {
    setViewMode(mode);
    if (mode === "calendar") {
      navigate({ to: "/moments/calendar" });
    } else if (mode === "places") {
      navigate({ to: "/moments/locations" });
    }
  };

  if (loading || (!user && !loading)) {
    return null;
  }

  // Get Anniversary Moment (taken on this day in past years)
  const getAnniversary = () => {
    const today = new Date();
    return dbMoments.find((m) => {
      const d = new Date(m.taken_at);
      return (
        d.getMonth() === today.getMonth() &&
        d.getDate() === today.getDate() &&
        d.getFullYear() < today.getFullYear()
      );
    });
  };

  const anniversaryMoment = getAnniversary();

  // Group moments into Today, Yesterday, and Older
  const groupMoments = () => {
    const todayStr = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    const grouped: { today: any[]; yesterday: any[]; older: any[] } = {
      today: [],
      yesterday: [],
      older: [],
    };

    dbMoments.forEach((m) => {
      const d = new Date(m.taken_at).toDateString();
      if (d === todayStr) {
        grouped.today.push(m);
      } else if (d === yesterdayStr) {
        grouped.yesterday.push(m);
      } else {
        grouped.older.push(m);
      }
    });

    return grouped;
  };

  const grouped = groupMoments();

  return (
    <div className="flex flex-col">
      <header className="flex items-end justify-between px-6 pb-4 pt-14">
        <div>
          <p className="eyebrow mb-2">{dbMoments.length} memor{dbMoments.length === 1 ? "y" : "ies"}</p>
          <h1 className="font-serif text-[34px] leading-none italic">Moments</h1>
        </div>
        <div className="flex gap-1 rounded-full border border-border bg-paper p-1">
          <button
            onClick={() => handleNav("grid")}
            className={`grid size-8 place-items-center rounded-full cursor-pointer ${
              viewMode === "grid" ? "bg-ink text-page" : "text-muted-foreground"
            }`}
          >
            <LayoutGrid className="size-4" />
          </button>
          <button
            onClick={() => handleNav("calendar")}
            className={`grid size-8 place-items-center rounded-full cursor-pointer ${
              viewMode === "calendar" ? "bg-ink text-page" : "text-muted-foreground"
            }`}
          >
            <CalendarIcon className="size-4" />
          </button>
          <button
            onClick={() => handleNav("places")}
            className={`grid size-8 place-items-center rounded-full cursor-pointer ${
              viewMode === "places" ? "bg-ink text-page" : "text-muted-foreground"
            }`}
          >
            <MapPin className="size-4" />
          </button>
        </div>
      </header>

      {/* Memory Archive Shortcut */}
      <div className="px-6 mb-4">
        <Link
          to="/moments/archive"
          className="flex items-center justify-between rounded-2xl border border-hairline bg-paper p-4 transition-colors hover:bg-warm cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center rounded-xl bg-warm text-ink">
              <BookOpen className="size-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink">Memory Archive</h3>
              <p className="text-xs text-muted-foreground">Browse memories by year & month</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
      </div>

      {/* Anniversary / Flashback memory banner */}
      {anniversaryMoment && (
        <div className="px-6 pt-2">
          <div className="flex items-center gap-3 rounded-2xl bg-ink p-4 text-page">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10">
              <Sparkles className="size-5 text-ember" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">On this day</p>
              <p className="text-xs text-page/60">Rediscover: {anniversaryMoment.title}</p>
            </div>
            <Link
              to="/moments/detail/$id"
              params={{ id: anniversaryMoment.id }}
              className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium"
            >
              Open
            </Link>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : dbMoments.length === 0 ? (
        <div className="px-6 pt-6">
          <div className="flex flex-col items-center rounded-2xl bg-paper p-7 text-center ring-1 ring-hairline animate-fade-up">
            <div className="grid size-14 place-items-center rounded-2xl bg-muted">
              <Images className="size-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-serif text-xl italic">No moments yet.</h3>
            <p className="mt-2 max-w-[260px] text-pretty text-sm text-muted-foreground">
              Photos, places and quiet observations will gather here as you live them.
            </p>
            <button
              onClick={() => setIsOpen(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-page transition active:scale-95"
            >
              <Plus className="size-3.5" /> Add a moment
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Today's Section */}
          {grouped.today.length > 0 && (
            <section className="mt-8 px-6">
              <div className="mb-4 flex items-center gap-4">
                <span className="eyebrow">Today</span>
                <div className="h-px flex-1 bg-hairline" />
                <span className="text-[10px] text-muted-foreground">
                  {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </span>
              </div>
              <div className="space-y-6">
                {grouped.today.map((m, idx) => (
                  <Link key={m.id} to="/moments/detail/$id" params={{ id: m.id }} className="block">
                    <article className="animate-fade-up overflow-hidden rounded-2xl bg-paper ring-1 ring-hairline">
                      {m.image_url ? (
                        <MomentImage url={m.image_url} alt={m.title} className="aspect-[4/5] w-full object-cover animate-fade-up" />
                      ) : (
                        <div className={`relative aspect-[4/5] w-full bg-gradient-to-br ${gradients[idx % gradients.length]}`}>
                          <div className="absolute inset-0 grid place-items-center">
                            <span className="eyebrow text-stone-400">{m.caption || "A quiet moment"}</span>
                          </div>
                        </div>
                      )}
                      <div className="flex items-end justify-between p-4">
                        <div>
                          <h3 className="text-[15px] font-semibold">{m.title}</h3>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {m.location || "Quiet space"}
                          </p>
                        </div>
                        {m.caption && (
                          <p className="font-serif text-sm italic text-muted-foreground">
                            "{m.caption.slice(0, 20)}"
                          </p>
                        )}
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Yesterday's Section */}
          {grouped.yesterday.length > 0 && (
            <section className="mt-8 px-6">
              <div className="mb-4 flex items-center gap-4">
                <span className="eyebrow">Yesterday</span>
                <div className="h-px flex-1 bg-hairline" />
                <span className="text-[10px] text-muted-foreground">
                  {(() => {
                    const y = new Date();
                    y.setDate(y.getDate() - 1);
                    return y.toLocaleDateString("en-US", { month: "short", day: "numeric" });
                  })()}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {grouped.yesterday.map((m, idx) => (
                  <Link key={m.id} to="/moments/detail/$id" params={{ id: m.id }} className="block">
                    <div
                      className={`aspect-square animate-fade-up rounded-xl ring-1 ring-hairline overflow-hidden relative`}
                      style={{ animationDelay: `${idx * 60}ms` }}
                    >
                      {m.image_url ? (
                        <MomentImage url={m.image_url} alt={m.title} className="w-full h-full object-cover animate-fade-up" />
                      ) : (
                        <div className={`w-full h-full bg-gradient-to-br ${gradients[(idx + 2) % gradients.length]} flex items-center justify-center p-3 text-center`}>
                          <span className="font-serif text-xs italic text-stone-500 line-clamp-2">{m.title}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Older Section */}
          {grouped.older.length > 0 && (
            <section className="mt-8 px-6 pb-6">
              <div className="mb-4 flex items-center gap-4">
                <span className="eyebrow">Older Memories</span>
                <div className="h-px flex-1 bg-hairline" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {grouped.older.map((m, idx) => (
                  <Link key={m.id} to="/moments/detail/$id" params={{ id: m.id }} className="block">
                    <div
                      className={`aspect-square animate-fade-up rounded-xl ring-1 ring-hairline overflow-hidden relative`}
                      style={{ animationDelay: `${idx * 60}ms` }}
                    >
                      {m.image_url ? (
                        <MomentImage url={m.image_url} alt={m.title} className="w-full h-full object-cover animate-fade-up" />
                      ) : (
                        <div className={`w-full h-full bg-gradient-to-br ${gradients[(idx + 4) % gradients.length]} flex items-center justify-center p-3 text-center`}>
                          <span className="font-serif text-xs italic text-stone-500 line-clamp-2">{m.title}</span>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Floating Add Button & Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[440px] justify-end px-6 pb-24">
          <DialogTrigger asChild>
            <button
              aria-label="New moment"
              className="pointer-events-auto grid size-14 place-items-center rounded-full bg-ink text-page shadow-[0_12px_30px_-8px_rgba(0,0,0,0.35)] transition active:scale-95 cursor-pointer"
            >
              <Plus className="size-6" strokeWidth={2} />
            </button>
          </DialogTrigger>
        </div>

        <DialogContent className="max-w-[380px] rounded-2xl bg-page p-6 border-hairline shadow-[0_20px_50px_rgba(0,0,0,0.15)]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl italic text-ink">New Moment</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateMoment} className="space-y-4 mt-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Oslo Harbor, Morning Coffee"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Caption / Description</label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="steam, slowness"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="London, Oslo, Paris"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">DATE</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Upload Photo (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-muted file:text-ink hover:file:bg-muted/80 cursor-pointer"
              />
            </div>

            <DialogFooter className="pt-2">
              <button
                type="submit"
                disabled={isSaving || !title.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-semibold text-page transition active:scale-[0.98] disabled:opacity-55"
              >
                {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save Moment"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
