import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search, Plus, Mic, MoreHorizontal, Loader2, NotebookText, Play, Pause, Square } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth, getLocalItem, setLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "../components/ui/dialog";
import { voiceStorage } from "../lib/voiceStorage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Notes — INKLY" },
      { name: "description", content: "Your library of thoughts, voice memos, and time capsule notes." },
    ],
  }),
  component: LibraryPage,
});

const moods = ["All", "Calm", "Inspired", "Reflective", "Restless", "Grateful"];

// Helper to format recording timer
const formatDuration = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

// Custom Audio Preview Player inside the dialog creator
function AudioPreviewPlayer({ url, onReset }: { url: string; onReset: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(url);
    audioRef.current = audio;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);
    const handleEnded = () => setPlaying(false);

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [url]);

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

  return (
    <div className="rounded-xl border border-hairline bg-muted/50 p-4 w-full">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="grid size-9 place-items-center rounded-full bg-ink text-page cursor-pointer"
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <div className="flex-1 min-w-0">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={handleSeek}
            className="w-full accent-ink h-1 bg-ink/10 rounded-lg cursor-pointer"
          />
          <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{formatDuration(Math.floor(currentTime))}</span>
            <span>{formatDuration(Math.floor(duration))}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onReset}
          className="rounded-full border border-border bg-paper px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-warm cursor-pointer"
        >
          Delete & Re-record
        </button>
      </div>
    </div>
  );
}

function LibraryPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [activeMood, setActiveMood] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Note Form State
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [kind, setKind] = useState<"note" | "voice" | "capsule">("note");

  // Voice recording states
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  const [recordingState, setRecordingState] = useState<"inactive" | "recording" | "paused" | "stopped">("inactive");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>("");
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [recorderError, setRecorderError] = useState<string>("");

  // Card playback states
  const [activeAudio, setActiveAudio] = useState<HTMLAudioElement | null>(null);
  const [playingNoteId, setPlayingNoteId] = useState<string | null>(null);
  const [playingDuration, setPlayingDuration] = useState(0);
  const [playingCurrentTime, setPlayingCurrentTime] = useState(0);

  // Redirect to onboarding if not logged in
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Recording Timer effect
  useEffect(() => {
    let timer: number;
    if (recordingState === "recording") {
      timer = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [recordingState]);

  // Audio level simulator
  useEffect(() => {
    let levelTimer: number;
    if (recordingState === "recording") {
      levelTimer = window.setInterval(() => {
        setAudioLevel(Math.floor(Math.random() * 80) + 20);
      }, 150);
    } else {
      setAudioLevel(0);
    }
    return () => clearInterval(levelTimer);
  }, [recordingState]);

  // Fetch Notes
  const { data: dbNotes = [], isLoading } = useQuery({
    queryKey: ["notes", user?.id],
    queryFn: async () => {
      if (!user) return [];
      if (user.id === "guest-user-id") {
        return getLocalItem<any[]>("inkly:notes", []);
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

  // MediaRecorder API Handlers
  const startRecording = async () => {
    setRecorderError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecorderError("Audio recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/wav" });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setRecordingState("stopped");
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setRecorder(mediaRecorder);
      setRecordingState("recording");
      setRecordingSeconds(0);
    } catch (err: any) {
      console.error("Microphone access error:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setRecorderError("Microphone permission was denied. Please allow it in settings.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setRecorderError("No microphone detected. Please plug in a microphone.");
      } else {
        setRecorderError("Unable to record: " + (err.message || err.name));
      }
    }
  };

  const pauseRecording = () => {
    if (recorder && recordingState === "recording") {
      recorder.pause();
      setRecordingState("paused");
    }
  };

  const resumeRecording = () => {
    if (recorder && recordingState === "paused") {
      recorder.resume();
      setRecordingState("recording");
    }
  };

  const stopRecording = () => {
    if (recorder && (recordingState === "recording" || recordingState === "paused")) {
      recorder.stop();
    }
  };

  const resetRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl("");
    setRecordingState("inactive");
    setRecordingSeconds(0);
    setRecorder(null);
  };

  // Card lists playing trigger
  const togglePlayCardAudio = async (e: React.MouseEvent, note: any) => {
    e.stopPropagation();

    if (playingNoteId === note.id) {
      if (activeAudio) {
        activeAudio.pause();
        setPlayingNoteId(null);
      }
      return;
    }

    if (activeAudio) {
      activeAudio.pause();
    }

    try {
      let url = note.body;
      if (url.startsWith("local-voice://")) {
        const id = url.replace("local-voice://", "");
        const blob = await voiceStorage.getAudio(id);
        if (!blob) {
          alert("Recording not found locally.");
          return;
        }
        url = URL.createObjectURL(blob);
      }

      const audio = new Audio(url);
      
      const updateTime = () => setPlayingCurrentTime(audio.currentTime);
      const updateDuration = () => setPlayingDuration(audio.duration || 0);

      audio.addEventListener("timeupdate", updateTime);
      audio.addEventListener("loadedmetadata", updateDuration);
      audio.addEventListener("ended", () => {
        setPlayingNoteId(null);
        setActiveAudio(null);
        setPlayingCurrentTime(0);
        setPlayingDuration(0);
      });

      audio.play().catch(console.error);
      setActiveAudio(audio);
      setPlayingNoteId(note.id);
    } catch (err) {
      console.error("Playback error:", err);
    }
  };

  // Create note
  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;

    if (kind === "voice" && !audioBlob) {
      alert("Please record audio before saving.");
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date();
      let noteBody = body.trim();
      const noteId = Math.random().toString(36).substring(2);
      let meta = kind === "capsule" ? `From ${now.getFullYear()}` : `Updated just now`;

      if (kind === "voice" && audioBlob) {
        const durationStr = formatDuration(recordingSeconds);
        meta = `Voice memo · ${durationStr}`;

        if (user.id === "guest-user-id") {
          await voiceStorage.saveAudio(noteId, audioBlob);
          noteBody = `local-voice://${noteId}`;
        } else {
          // Check storage bucket
          try {
            const { data: buckets } = await supabase.storage.listBuckets();
            const hasBucket = buckets?.some((b) => b.name === "voice-notes");
            if (!hasBucket) {
              await supabase.storage.createBucket("voice-notes", { public: true });
            }
          } catch (bErr) {
            console.log("Bucket creation check failed:", bErr);
          }

          // Upload audio file
          const fileExt = "wav";
          const filePath = `${user.id}/${noteId}.${fileExt}`;
          const { error: uploadError } = await supabase.storage
            .from("voice-notes")
            .upload(filePath, audioBlob, { contentType: "audio/wav" });

          if (uploadError) throw uploadError;

          const { data: pubData } = supabase.storage.from("voice-notes").getPublicUrl(filePath);
          noteBody = pubData.publicUrl;
        }
      }

      const newNote = {
        id: noteId,
        user_id: user.id,
        kind,
        title: title.trim(),
        body: noteBody,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        meta,
        created_at: now.toISOString(),
      };

      if (user.id === "guest-user-id") {
        const list = getLocalItem<any[]>("inkly:notes", []);
        list.unshift(newNote);
        setLocalItem("inkly:notes", list);
      } else {
        const { error } = await supabase.from("notes").insert(newNote);
        if (error) throw error;
      }

      // Reset Form
      setTitle("");
      setBody("");
      setTags("");
      setKind("note");
      resetRecording();
      setIsOpen(false);

      queryClient.invalidateQueries({ queryKey: ["notes", user.id] });
    } catch (err) {
      console.error("Error creating note:", err);
    } finally {
      setIsSaving(false);
    }
  };

  if (loading || (!user && !loading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const today = new Date();
  const dateStr = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const filteredNotes = dbNotes.filter((n) => {
    const matchesMood =
      activeMood === "All" ||
      n.tags?.some((t: string) => t.toLowerCase() === activeMood.toLowerCase()) ||
      n.kind === activeMood.toLowerCase();

    const matchesSearch =
      !searchQuery.trim() ||
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (n.kind !== "voice" && n.body?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      n.tags?.some((t: string) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesMood && matchesSearch;
  });

  return (
    <div className="flex flex-col">
      <header className="px-6 pb-5 pt-14">
        <p className="eyebrow mb-2">{dateStr}</p>
        <h1 className="font-serif text-[34px] leading-none italic">Library</h1>
      </header>

      <div className="px-6">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your thoughts"
            className="w-full rounded-xl border border-transparent bg-muted py-3 pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:border-ring focus:bg-paper focus:outline-none"
          />
        </label>
      </div>

      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto px-6 pb-1">
        {moods.map((m) => (
          <button
            key={m}
            onClick={() => setActiveMood(m)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm transition active:scale-95 cursor-pointer ${
              activeMood === m ? "bg-ink text-page" : "border border-border bg-paper text-muted-foreground"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3 px-6 pt-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-paper p-5 ring-1 ring-hairline">
              <div className="h-3 w-20 rounded bg-muted animate-pulse-soft" />
              <div className="mt-3 h-4 w-4/5 rounded bg-muted animate-pulse-soft" />
              <div className="mt-2 h-3 w-full rounded bg-muted animate-pulse-soft" />
            </div>
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="px-6 pt-6">
          <div className="flex flex-col items-center rounded-2xl bg-paper p-7 text-center ring-1 ring-hairline animate-fade-up">
            <div className="grid size-14 place-items-center rounded-2xl bg-muted">
              <NotebookText className="size-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-serif text-xl italic">Your first note is waiting.</h3>
            <p className="mt-2 max-w-[260px] text-pretty text-sm text-muted-foreground">
              Capture a thought, a quote, a half-formed idea — anything that wants to be remembered.
            </p>
            <button
              onClick={() => setIsOpen(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-page transition active:scale-95 cursor-pointer"
            >
              <Plus className="size-3.5" /> Write a note
            </button>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-3 px-6 pt-6 pb-24">
          {filteredNotes.map((n, i) => (
            <li
              key={n.id}
              onClick={() => {
                navigate({ to: "/notes/$id", params: { id: n.id } });
              }}
              className="animate-fade-up rounded-2xl bg-paper p-5 ring-1 ring-hairline cursor-pointer hover:bg-warm transition-colors flex flex-col"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              {n.kind === "capsule" && (
                <div className="mb-3 flex items-center justify-between">
                  <span className="eyebrow text-ember">Time Capsule · {n.meta}</span>
                  <span className="size-2 rounded-full bg-ember animate-pulse-soft" />
                </div>
              )}
              {n.kind !== "capsule" && <h3 className="text-[15px] font-semibold text-ink">{n.title}</h3>}
              
              {n.kind !== "voice" && n.body && (
                <p className={`${n.kind === "capsule" ? "font-serif text-lg italic leading-snug" : "mt-1 line-clamp-2 text-sm text-muted-foreground"} text-pretty`}>
                  {n.body}
                </p>
              )}

              {n.kind === "voice" && (
                <div className="mt-4 flex flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => togglePlayCardAudio(e, n)}
                      className="grid size-8 place-items-center rounded-full bg-ink text-page cursor-pointer active:scale-95 transition shrink-0"
                    >
                      {playingNoteId === n.id ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    </button>
                    
                    {playingNoteId === n.id ? (
                      <div className="flex-1 flex flex-col">
                        <input
                          type="range"
                          min={0}
                          max={playingDuration || 100}
                          value={playingCurrentTime}
                          onChange={(e) => {
                            if (activeAudio) {
                              const val = parseFloat(e.target.value);
                              activeAudio.currentTime = val;
                              setPlayingCurrentTime(val);
                            }
                          }}
                          className="w-full accent-ink h-1 bg-ink/10 rounded-lg cursor-pointer"
                        />
                        <div className="mt-1 flex items-center justify-between text-[9px] text-muted-foreground font-mono">
                          <span>{formatDuration(Math.floor(playingCurrentTime))}</span>
                          <span>{formatDuration(Math.floor(playingDuration))}</span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex-1">
                          <div className="flex h-6 items-center gap-[3px]">
                            {Array.from({ length: 28 }).map((_, j) => (
                              <span
                                key={j}
                                className="w-[2px] rounded-full bg-ink/30"
                                style={{ height: `${20 + Math.sin(j * 0.8) * 60 + Math.random() * 20}%` }}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-muted-foreground">{n.meta || "0:00"}</span>
                      </>
                    )}
                  </div>
                  {n.body.startsWith("local-voice://") && (
                    <span className="text-[9px] font-semibold tracking-wide uppercase text-amber-600 bg-amber-50 rounded-md px-2 py-0.5 mt-1 self-start">
                      Saved locally — sign in to sync
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {n.tags?.map((t: string) => (
                    <span key={t} className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {t}
                    </span>
                  ))}
                </div>
                {n.kind !== "capsule" && (
                  <span className="text-[11px] text-muted-foreground">
                    {n.created_at
                      ? new Date(n.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                      : n.meta}
                  </span>
                )}
                {n.kind === "note" && <MoreHorizontal className="size-4 text-muted-foreground/50" />}
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Floating Create Button & Dialog */}
      <Dialog open={isOpen} onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) resetRecording();
      }}>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[440px] justify-end px-6 pb-24">
          <DialogTrigger asChild>
            <button
              aria-label="New note"
              className="pointer-events-auto grid size-14 place-items-center rounded-full bg-ink text-page shadow-[0_12px_30px_-8px_rgba(0,0,0,0.35)] transition active:scale-95 cursor-pointer"
            >
              <Plus className="size-6" strokeWidth={2} />
            </button>
          </DialogTrigger>
        </div>

        <DialogContent className="max-w-[380px] rounded-2xl bg-page p-6 border-hairline shadow-[0_20px_50px_rgba(0,0,0,0.15)] focus:outline-none">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl italic text-ink">New Thought</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateNote} className="space-y-4 mt-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Name your thought"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Type</label>
              <div className="grid grid-cols-3 gap-2">
                {(["note", "voice", "capsule"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKind(k);
                      resetRecording();
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold capitalize border transition active:scale-95 cursor-pointer ${
                      kind === k ? "bg-ink text-page border-transparent" : "border-border bg-paper text-muted-foreground"
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            {kind === "voice" ? (
              <div className="flex flex-col gap-1.5 rounded-xl border border-hairline p-4 bg-muted/30">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Voice Recording</label>
                
                {recordingState === "inactive" && (
                  <div className="flex flex-col items-center py-6 text-center">
                    <button
                      type="button"
                      onClick={startRecording}
                      className="grid size-14 place-items-center rounded-full bg-red-500 text-white shadow-md active:scale-95 transition-transform cursor-pointer"
                    >
                      <Mic className="size-6 animate-pulse" />
                    </button>
                    <p className="mt-3 text-xs font-semibold text-muted-foreground">Tap to start recording</p>
                    {recorderError && (
                      <p className="mt-2 text-xs font-semibold text-red-500 max-w-xs">{recorderError}</p>
                    )}
                  </div>
                )}

                {(recordingState === "recording" || recordingState === "paused") && (
                  <div className="flex flex-col items-center py-5 text-center w-full">
                    <span className="font-mono text-2xl font-bold text-ink">
                      {formatDuration(recordingSeconds)}
                    </span>
                    
                    <div className="mt-3 flex items-center justify-center gap-1.5 h-8 w-full">
                      {Array.from({ length: 9 }).map((_, idx) => {
                        const h = recordingState === "recording"
                          ? `${20 + Math.sin(idx * 0.7) * 40 + (audioLevel * (idx % 2 === 0 ? 0.3 : 0.6))}%`
                          : "15%";
                        return (
                          <span
                            key={idx}
                            className={`w-1 rounded-full transition-all duration-150 ${
                              recordingState === "recording" ? "bg-red-500 animate-pulse-soft" : "bg-muted-foreground/30"
                            }`}
                            style={{ height: h }}
                          />
                        );
                      })}
                    </div>

                    <div className="mt-5 flex gap-3">
                      {recordingState === "recording" ? (
                        <button
                          type="button"
                          onClick={pauseRecording}
                          className="flex items-center gap-1.5 rounded-full bg-muted border border-border px-3.5 py-1.5 text-xs font-semibold text-ink cursor-pointer"
                        >
                          <Pause className="size-3.5" /> Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={resumeRecording}
                          className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-page cursor-pointer"
                        >
                          <Play className="size-3.5" /> Resume
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={stopRecording}
                        className="flex items-center gap-1.5 rounded-full bg-red-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer active:scale-95"
                      >
                        <Square className="size-3.5 fill-white" /> Stop
                      </button>
                    </div>
                  </div>
                )}

                {recordingState === "stopped" && audioUrl && (
                  <AudioPreviewPlayer url={audioUrl} onReset={resetRecording} />
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Content</label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="..."
                  rows={4}
                  className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none resize-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Tags (comma-separated)</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Wisdom, Growth, Reflective"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <button
                type="submit"
                disabled={isSaving || !title.trim() || (kind === "voice" && !audioBlob)}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-semibold text-page transition active:scale-[0.98] disabled:opacity-55 cursor-pointer"
              >
                {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Save Thought"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
