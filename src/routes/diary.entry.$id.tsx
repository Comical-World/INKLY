import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, MoreHorizontal, MapPin, Loader2, Heart, Edit2, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, getLocalItem, setLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";

export const Route = createFileRoute("/diary/entry/$id")({
  head: () => ({
    meta: [
      { title: "Entry — Diary — INKLY" },
      { name: "description", content: "A diary entry." },
    ],
  }),
  component: EntryDetail,
});



function EntryDetail() {
  const { user, loading } = useAuth();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const activeUser = user || {
    id: "guest-user-id",
    email: "guest@inkly.local",
    user_metadata: { full_name: "Local Guest" }
  };

  // Fetch diary entry
  const { data: entry, isLoading, error } = useQuery({
    queryKey: ["diary_entry", id],
    queryFn: async () => {
      if (activeUser.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:diary_entries") : null;
        const list = local ? JSON.parse(local) : [];
        const found = list.find((e: any) => e.id === id);
        if (!found) throw new Error("Entry not found");
        return found;
      }
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: true,
  });

  // Toggle Favorite Action
  const toggleFavorite = async () => {
    if (!activeUser || !entry) return;

    try {
      const nextFav = !entry.is_favourite;

      if (activeUser.id === "guest-user-id") {
        const local = getLocalItem<any[]>("inkly:diary_entries", []);
        const idx = local.findIndex((e) => e.id === id);
        if (idx !== -1) {
          local[idx].is_favourite = nextFav;
          local[idx].updated_at = new Date().toISOString();
        }
        setLocalItem("inkly:diary_entries", local);
      } else {
        const { error } = await supabase
          .from("diary_entries")
          .update({ is_favourite: nextFav, updated_at: new Date().toISOString() })
          .eq("id", id);
        if (error) throw error;
      }

      // Invalidate caches
      queryClient.invalidateQueries({ queryKey: ["diary_entry", id] });
      queryClient.invalidateQueries({ queryKey: ["diary_entries", activeUser.id] });
    } catch (err) {
      console.error("Error toggling favorite:", err);
    }
  };

  // Delete Action
  const handleDelete = async () => {
    if (!activeUser || !entry) return;
    const confirmDelete = window.confirm("Are you sure you want to delete this diary entry forever?");
    if (!confirmDelete) return;

    try {
      if (activeUser.id === "guest-user-id") {
        const local = getLocalItem<any[]>("inkly:diary_entries", []);
        const filtered = local.filter((e) => e.id !== id);
        setLocalItem("inkly:diary_entries", filtered);
      } else {
        const { error } = await supabase
          .from("diary_entries")
          .delete()
          .eq("id", id);
        if (error) throw error;
      }

      // Sync and redirect
      queryClient.invalidateQueries({ queryKey: ["diary_entries", activeUser.id] });
      queryClient.invalidateQueries({ queryKey: ["streak", activeUser.id] });
      
      navigate({ to: "/diary/library" });
    } catch (err) {
      console.error("Error deleting entry:", err);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !entry) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-page px-6 text-center">
        <p className="eyebrow mb-3">Error</p>
        <h1 className="font-serif text-3xl italic text-ink">Entry not found.</h1>
        <p className="mt-3 text-sm text-muted-foreground">This diary page doesn't exist.</p>
        <Link
          to="/diary"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-page transition active:scale-95 cursor-pointer"
        >
          Back to Diary
        </Link>
      </div>
    );
  }

  // Format Date
  const dateObj = new Date(entry.entry_date + "T00:00:00");
  const formattedDate = dateObj.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // Format Time
  let formattedTime = "";
  if (entry.time_logged) {
    const parts = entry.time_logged.split(":");
    const h = parseInt(parts[0], 10);
    const m = parts[1];
    const ampm = h >= 12 ? "PM" : "AM";
    const displayHour = h % 12 || 12;
    formattedTime = `${displayHour}:${m} ${ampm}`;
  }



  return (
    <div className="animate-fade-up">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link to="/diary/library" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted">
          <ChevronLeft className="size-5" />
        </Link>
        <p className="eyebrow">Entry</p>
        
        {/* Entry Actions Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted focus:outline-none cursor-pointer">
            <MoreHorizontal className="size-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36 bg-paper border border-hairline p-1 rounded-xl shadow-md">
            <DropdownMenuItem
              onClick={toggleFavorite}
              className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-ink rounded-lg focus:bg-warm cursor-pointer"
            >
              <Heart className={`size-3.5 ${entry.is_favourite ? "fill-ember text-ember" : "text-ink"}`} />
              <span>{entry.is_favourite ? "Unfavorite" : "Favorite"}</span>
            </DropdownMenuItem>
            
            <DropdownMenuItem
              onClick={() => navigate({ to: "/diary/write", search: { edit: entry.id } })}
              className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-ink rounded-lg focus:bg-warm cursor-pointer"
            >
              <Edit2 className="size-3.5" />
              <span>Edit Entry</span>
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
      </header>

      {/* Title & Metadata */}
      <section className="px-8 pt-8">
        <div className="flex items-center gap-2">
          <p className="eyebrow">{formattedTime}</p>
          {entry.is_favourite && <Heart className="size-3.5 fill-ember text-ember shrink-0 ml-1" />}
        </div>
        
        {/* Title rendering */}
        <h1 className="mt-3 font-serif text-[24px] font-bold leading-tight text-ink">
          {entry.title || "Untitled Entry"}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">{formattedDate}</p>

        {entry.location && (
          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3" /> {entry.location}
          </div>
        )}
      </section>

      {/* Ruled Paper Card */}
      <article className="mx-5 mt-7 rounded-[18px] bg-paper px-7 py-8 ring-1 ring-hairline shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        {entry.body && Array.isArray(entry.body) && entry.body.map((p: string, i: number) => (
          <p
            key={i}
            className={`font-serif text-[17px] leading-8 text-ink ${i === 0 ? "italic" : ""} ${i > 0 ? "mt-4" : ""}`}
          >
            {p}
          </p>
        ))}
        {(!entry.body || entry.body.length === 0) && (
          <p className="font-serif text-sm italic text-muted-foreground">This entry has no body text.</p>
        )}
        <div className="mt-8 border-t border-hairline pt-5 text-right">
          <p className="font-serif text-xs italic text-muted-foreground">— end of entry —</p>
        </div>
      </article>
    </div>
  );
}
