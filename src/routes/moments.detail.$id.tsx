import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, MapPin, Heart, Share2, MoreHorizontal, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import { Edit2, Trash2 } from "lucide-react";
import { MomentImage } from "../components/MomentImage";
import { voiceStorage } from "../lib/voiceStorage";

export const Route = createFileRoute("/moments/detail/$id")({
  head: () => ({
    meta: [
      { title: "Memory — INKLY" },
      { name: "description", content: "A moment in your archive." },
    ],
  }),
  component: MemoryDetail,
});

const gradients = [
  "from-stone-200 via-amber-50 to-rose-100",
  "from-emerald-100 to-stone-100",
  "from-amber-100 to-rose-100",
];

function MemoryDetail() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoved, setIsLoved] = useState(false);

  // Edit State
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editDate, setEditDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Fetch moment detail
  const { data: moment, isLoading, error } = useQuery({
    queryKey: ["moment_detail", id],
    queryFn: async () => {
      if (user?.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list = local ? JSON.parse(local) : [];
        const found = list.find((m: any) => m.id === id);
        if (!found) throw new Error("Moment not found");
        return found;
      }
      const { data, error } = await supabase
        .from("moments")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (moment) {
      setEditTitle(moment.title || "");
      setEditCaption(moment.caption || "");
      setEditLocation(moment.location || "");
      setEditDate(new Date(moment.taken_at).toLocaleDateString("sv-SE"));
    }
  }, [moment]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editTitle.trim() || !moment) return;

    setIsSaving(true);
    try {
      const updatedTakenAt = new Date(editDate + "T12:00:00").toISOString();
      const updatedMoment = {
        ...moment,
        title: editTitle.trim(),
        caption: editCaption.trim() || null,
        location: editLocation.trim() || null,
        taken_at: updatedTakenAt,
      };

      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list = local ? JSON.parse(local) : [];
        const idx = list.findIndex((m: any) => m.id === moment.id);
        if (idx !== -1) {
          list[idx] = updatedMoment;
          if (typeof window !== "undefined") {
            localStorage.setItem("inkly:moments", JSON.stringify(list));
          }
        }
      } else {
        const { error } = await supabase
          .from("moments")
          .update({
            title: updatedMoment.title,
            caption: updatedMoment.caption,
            location: updatedMoment.location,
            taken_at: updatedMoment.taken_at,
          })
          .eq("id", moment.id);
        if (error) throw error;
      }

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["moment_detail", id] });
      queryClient.invalidateQueries({ queryKey: ["moments"] });
      queryClient.invalidateQueries({ queryKey: ["moments_month"] });

      setIsEditDialogOpen(false);
    } catch (err) {
      console.error("Error updating moment:", err);
    } finally {
      setIsSaving(false);
    }
  };



  // Fetch sibling moments on the same date for the "From this day" section
  const { data: siblingMoments = [] } = useQuery({
    queryKey: ["moment_siblings", moment?.taken_at],
    queryFn: async () => {
      if (!moment) return [];
      const date = new Date(moment.taken_at);
      const startStr = new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString().split("T")[0];
      const endStr = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59).toISOString();

      if (user?.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
        const list: any[] = local ? JSON.parse(local) : [];
        return list
          .filter((m) => {
            const mDate = new Date(m.taken_at);
            const mDateStr = mDate.toISOString().split("T")[0];
            return m.id !== id && mDateStr === startStr;
          })
          .slice(0, 3);
      }

      const { data, error } = await supabase
        .from("moments")
        .select("id, image_url, title")
        .neq("id", id)
        .gte("taken_at", startStr)
        .lte("taken_at", endStr)
        .limit(3);

      if (error) throw error;
      return data;
    },
    enabled: !!moment,
  });

  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this memory?")) {
      try {
        if (user?.id === "guest-user-id") {
          const local = typeof window !== "undefined" ? localStorage.getItem("inkly:moments") : null;
          const list = local ? JSON.parse(local) : [];
          const filtered = list.filter((m: any) => m.id !== id);
          if (typeof window !== "undefined") {
            localStorage.setItem("inkly:moments", JSON.stringify(filtered));
          }
        } else {
          const { error } = await supabase.from("moments").delete().eq("id", id);
          if (error) throw error;
        }

        // Invalidate all moments queries
        queryClient.invalidateQueries({ queryKey: ["moments"] });
        queryClient.invalidateQueries({ queryKey: ["moments_month"] });

        if (window.history.length > 1) {
          window.history.back();
        } else {
          navigate({ to: "/moments" });
        }
      } catch (err) {
        console.error("Error deleting moment:", err);
      }
    }
  };

  if (loading || (!user && !loading) || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !moment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-page px-6 text-center">
        <p className="eyebrow mb-3">Error</p>
        <h1 className="font-serif text-3xl italic text-ink">Memory not found.</h1>
        <p className="mt-3 text-sm text-muted-foreground">This moment doesn't exist in your archive.</p>
        <Link
          to="/moments"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-page transition active:scale-95"
        >
          Back to Moments
        </Link>
      </div>
    );
  }

  const takenTime = new Date(moment.taken_at).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  const dateShort = new Date(moment.taken_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  // Extract tags from location / caption
  const tags = ["Memory", dateShort];
  if (moment.location) tags.push(moment.location.split(",")[0]);
  if (moment.caption) {
    moment.caption.split(",").forEach((c: string) => {
      const clean = c.trim();
      if (clean && clean.length < 12) tags.push(clean);
    });
  }

  return (
    <div className="flex flex-col">
      <div className="relative">
        {moment.image_url ? (
          <MomentImage url={moment.image_url} alt={moment.title} className="aspect-[4/5] w-full object-cover" />
        ) : (
          <div className="aspect-[4/5] w-full bg-gradient-to-br from-stone-200 via-amber-50 to-rose-100" />
        )}
        
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-12">
          <button
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigate({ to: "/moments" });
              }
            }}
            className="grid size-10 place-items-center rounded-full bg-black/30 text-white backdrop-blur cursor-pointer hover:bg-black/40"
          >
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="grid size-10 place-items-center rounded-full bg-black/30 text-white backdrop-blur cursor-pointer hover:bg-black/40 focus:outline-none"
                  title="Actions"
                >
                  <MoreHorizontal className="size-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-36 bg-paper border border-hairline p-1 rounded-xl shadow-md">
                <DropdownMenuItem
                  onClick={() => setIsEditDialogOpen(true)}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-ink rounded-lg focus:bg-warm cursor-pointer"
                >
                  <Edit2 className="size-3.5" />
                  <span>Edit Moment</span>
                </DropdownMenuItem>
                
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-ember rounded-lg focus:bg-red-50 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="size-3.5 text-ember" />
                  <span>Delete</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-5 text-white">
          <p className="eyebrow text-white/70">Memory</p>
          <h1 className="mt-1 font-serif text-3xl italic">{moment.title}</h1>
        </div>
      </div>

      <div className="px-6 pt-5">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <MapPin className="size-4 shrink-0 text-muted-foreground" />
          <span>{moment.location || "Quiet space"}</span>
          <span>·</span>
          <span>{new Date(moment.taken_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
          <span>·</span>
          <span>{takenTime}</span>
        </div>

        {moment.caption && (
          <p className="mt-5 font-serif text-lg italic leading-relaxed text-pretty text-ink">
            "{moment.caption}"
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span key={t} className="rounded-md bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              #{t.toLowerCase()}
            </span>
          ))}
        </div>

        {/* Sibling moments from this day */}
        {siblingMoments.length > 0 && (
          <section className="mt-8">
            <p className="eyebrow mb-3">From this day</p>
            <div className="grid grid-cols-3 gap-2">
              {siblingMoments.map((s, idx) => (
                <Link key={s.id} to="/moments/detail/$id" params={{ id: s.id }} className="block">
                  <div className="aspect-square rounded-xl overflow-hidden ring-1 ring-hairline relative">
                    {s.image_url ? (
                      <MomentImage url={s.image_url} alt={s.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${gradients[idx % gradients.length]}`} />
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="my-8 flex items-center justify-around rounded-2xl bg-paper py-4 ring-1 ring-hairline">
          <button
            onClick={() => setIsLoved(!isLoved)}
            className={`flex flex-col items-center gap-1 text-xs transition cursor-pointer ${
              isLoved ? "text-ember font-semibold" : "text-muted-foreground"
            }`}
          >
            <Heart className={`size-5 ${isLoved ? "fill-ember stroke-ember" : ""}`} /> 
            {isLoved ? "Loved" : "Love"}
          </button>
          <div className="h-8 w-px bg-hairline" />
          <button className="flex flex-col items-center gap-1 text-xs text-muted-foreground cursor-pointer">
            <MapPin className="size-5" /> Place
          </button>
          <div className="h-8 w-px bg-hairline" />
          <button className="flex flex-col items-center gap-1 text-xs text-muted-foreground cursor-pointer">
            <Share2 className="size-5" /> Share
          </button>
        </div>
      </div>

      {/* Edit Moment Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-[380px] rounded-2xl bg-page p-6 border-hairline shadow-[0_20px_50px_rgba(0,0,0,0.15)]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl italic text-ink">Edit Moment</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleEditSubmit} className="space-y-4 mt-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Oslo Harbor, Morning Coffee"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Caption / Description</label>
              <input
                type="text"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="steam, slowness"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Location</label>
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                placeholder="London, Oslo, Paris"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">DATE</label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <button
                type="submit"
                disabled={isSaving || !editTitle.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-semibold text-page transition active:scale-[0.98] disabled:opacity-55"
              >
                {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save Changes"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
