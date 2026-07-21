import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Trash2, Edit2, Play, Pause, RotateCcw, Loader2, Calendar, Tag, Clock } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, getLocalItem, setLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { voiceStorage } from "../lib/voiceStorage";

export const Route = createFileRoute("/notes/$id")({
  head: () => ({
    meta: [
      { title: "Note Details — INKLY" },
      { name: "description", content: "View and edit your personal notes and recordings." },
    ],
  }),
  component: NoteDetailsPage,
});

// Helper to format recording timer
const formatDuration = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

// Custom Audio player in details view
function DetailAudioPlayer({ note }: { note: any }) {
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string>("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    let localUrl = "";

    const initAudio = async () => {
      let url = note.body;
      if (url.startsWith("local-voice://")) {
        const id = url.replace("local-voice://", "");
        const blob = await voiceStorage.getAudio(id);
        if (blob && active) {
          localUrl = URL.createObjectURL(blob);
          url = localUrl;
        } else {
          return;
        }
      }

      if (!active) return;
      const audio = new Audio(url);
      audioRef.current = audio;

      const updateTime = () => setCurrentTime(audio.currentTime);
      const updateDuration = () => setDuration(audio.duration || 0);
      const handleEnded = () => setPlaying(false);

      audio.addEventListener("timeupdate", updateTime);
      audio.addEventListener("loadedmetadata", updateDuration);
      audio.addEventListener("ended", handleEnded);

      setAudioUrl(url);
    };

    initAudio();

    return () => {
      active = false;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
      }
    };
  }, [note]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().catch(console.error);
      setPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!audioRef.current) return;
    const val = parseFloat(e.target.value);
    audioRef.current.currentTime = val;
    setCurrentTime(val);
  };

  const handleReplay = () => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    audioRef.current.play().catch(console.error);
    setPlaying(true);
  };

  return (
    <div className="rounded-2xl border border-hairline bg-paper p-5 shadow-[0_4px_12px_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={togglePlay}
          className="grid size-12 place-items-center rounded-full bg-ink text-page cursor-pointer hover:scale-105 active:scale-95 transition shadow-sm shrink-0"
        >
          {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={handleSeek}
            className="w-full accent-ink h-1.5 bg-ink/10 rounded-lg cursor-pointer"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground font-mono">
            <span>{formatDuration(Math.floor(currentTime))}</span>
            <span>{formatDuration(Math.floor(duration))}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleReplay}
          className="grid size-9 place-items-center rounded-full border border-border bg-paper text-muted-foreground hover:bg-warm active:scale-95 transition cursor-pointer"
          title="Replay"
        >
          <RotateCcw className="size-4" />
        </button>
      </div>
    </div>
  );
}

function NoteDetailsPage() {
  const { id } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Edit fields
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [editTags, setEditTags] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch the selected note
  const { data: note, isLoading } = useQuery({
    queryKey: ["note", id, user?.id],
    queryFn: async () => {
      if (!user) return null;
      if (user.id === "guest-user-id") {
        const list = getLocalItem<any[]>("inkly:notes", []);
        return list.find((n) => n.id === id) || null;
      }
      const { data, error } = await supabase
        .from("notes")
        .select("*")
        .eq("id", id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user && !!id,
  });

  // Prefill fields
  useEffect(() => {
    if (note) {
      setEditTitle(note.title || "");
      setEditBody(note.body || "");
      setEditTags(note.tags?.join(", ") || "");
    }
  }, [note]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note || !editTitle.trim()) return;

    setIsSaving(true);
    try {
      const updatedNote = {
        ...note,
        title: editTitle.trim(),
        body: note.kind === "voice" ? note.body : editBody.trim(),
        tags: editTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        updated_at: new Date().toISOString(),
      };

      if (user?.id === "guest-user-id") {
        const list = getLocalItem<any[]>("inkly:notes", []);
        const idx = list.findIndex((n) => n.id === id);
        if (idx !== -1) {
          list[idx] = updatedNote;
          setLocalItem("inkly:notes", list);
        }
      } else {
        const { error } = await supabase
          .from("notes")
          .update({
            title: updatedNote.title,
            body: updatedNote.body,
            tags: updatedNote.tags,
            updated_at: updatedNote.updated_at,
          })
          .eq("id", id);

        if (error) throw error;
      }

      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ["note", id, user?.id] });
      queryClient.invalidateQueries({ queryKey: ["notes", user?.id] });
    } catch (err) {
      console.error("Error updating note:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!note) return;
    if (!window.confirm("Are you sure you want to delete this thought forever?")) return;

    try {
      if (user?.id === "guest-user-id") {
        const list = getLocalItem<any[]>("inkly:notes", []);
        const filtered = list.filter((n) => n.id !== id);
        setLocalItem("inkly:notes", filtered);
      } else {
        const { error } = await supabase.from("notes").delete().eq("id", id);
        if (error) throw error;

        // Clean up Supabase audio file if voice note
        if (note.kind === "voice" && note.body && note.body.includes("/storage/v1/object/public/voice-notes/")) {
          const urlParts = note.body.split("/voice-notes/");
          const filePath = urlParts[1];
          if (filePath) {
            await supabase.storage.from("voice-notes").remove([filePath]);
          }
        }
      }

      await voiceStorage.deleteAudio(id);
      queryClient.invalidateQueries({ queryKey: ["notes", user?.id] });
      navigate({ to: "/" });
    } catch (err) {
      console.error("Error deleting note:", err);
    }
  };

  if (isLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!note) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-page px-6 text-center">
        <h2 className="font-serif text-2xl italic">Thought not found</h2>
        <Link
          to="/"
          className="mt-6 rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-page active:scale-95 transition"
        >
          Back to Library
        </Link>
      </div>
    );
  }

  const createdDate = new Date(note.created_at).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  
  const updatedDate = note.updated_at
    ? new Date(note.updated_at).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="min-h-screen bg-page pb-12">
      {/* Header */}
      <header className="flex items-center justify-between px-6 pt-12">
        <Link
          to="/"
          className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted active:scale-95 transition cursor-pointer"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <span className="eyebrow uppercase text-[10px] text-muted-foreground tracking-wider font-semibold">
          {note.kind} thought
        </span>
        <div className="flex gap-2">
          {!isEditing ? (
            <button
              onClick={() => setIsEditing(true)}
              className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted active:scale-95 transition cursor-pointer"
            >
              <Edit2 className="size-4" />
            </button>
          ) : (
            <button
              onClick={() => setIsEditing(false)}
              className="text-xs font-semibold text-muted-foreground hover:text-ink cursor-pointer px-2"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handleDelete}
            className="grid size-9 place-items-center rounded-full text-red-500 hover:bg-red-50 active:scale-95 transition cursor-pointer"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <form onSubmit={handleUpdate} className="px-6 pt-8 space-y-6">
        <div>
          {!isEditing ? (
            <h1 className="font-serif text-3xl italic text-ink leading-tight">{note.title}</h1>
          ) : (
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl border border-hairline bg-paper py-2.5 px-3.5 text-lg font-serif italic text-ink focus:outline-none focus:ring-1 focus:ring-ink"
                required
              />
            </div>
          )}
        </div>

        {/* Metadata row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground border-y border-hairline py-3">
          <span className="flex items-center gap-1.5">
            <Calendar className="size-3.5" />
            <span>Created {createdDate}</span>
          </span>
          {updatedDate && updatedDate !== createdDate && (
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              <span>Edited {updatedDate}</span>
            </span>
          )}
        </div>

        {/* Content Viewer / Editor */}
        <div className="pt-2">
          {note.kind === "voice" ? (
            <div className="space-y-4">
              <DetailAudioPlayer note={note} />
              {note.body.startsWith("local-voice://") && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-4 text-center">
                  <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
                    Saved locally — sign in to sync
                  </p>
                  <p className="text-[10px] text-amber-600 mt-1">
                    This recording is safely stored on your device using IndexedDB.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {!isEditing ? (
                <p className="text-base text-ink whitespace-pre-wrap leading-relaxed font-sans text-pretty">
                  {note.body || <span className="italic text-muted-foreground/50">No content entered.</span>}
                </p>
              ) : (
                <>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Content</label>
                  <textarea
                    value={editBody}
                    onChange={(e) => setEditBody(e.target.value)}
                    rows={8}
                    className="w-full rounded-xl border border-hairline bg-paper py-2.5 px-3.5 text-sm text-ink focus:outline-none focus:ring-1 focus:ring-ink resize-none leading-relaxed"
                  />
                </>
              )}
            </div>
          )}
        </div>

        {/* Tags */}
        <div className="pt-4 space-y-2">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Tag className="size-3" /> Tags
          </label>
          {!isEditing ? (
            <div className="flex flex-wrap gap-1.5">
              {note.tags && note.tags.length > 0 ? (
                note.tags.map((t: string) => (
                  <span
                    key={t}
                    className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground"
                  >
                    #{t.toLowerCase()}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted-foreground italic">No tags associated</span>
              )}
            </div>
          ) : (
            <input
              type="text"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              placeholder="Reflections, Gratitude, Dream"
              className="w-full rounded-xl border border-hairline bg-paper py-2 px-3 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-ink"
            />
          )}
        </div>

        {/* Save Edits button */}
        {isEditing && (
          <div className="pt-6">
            <button
              type="submit"
              disabled={isSaving || !editTitle.trim()}
              className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-semibold text-page hover:opacity-90 active:scale-95 transition cursor-pointer"
            >
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
