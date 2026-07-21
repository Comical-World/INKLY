import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, Check, Loader2, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth, getLocalItem, setLocalItem } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/diary/write")({
  validateSearch: (search: Record<string, unknown>): { date?: string; edit?: string } => {
    return {
      date: search.date as string | undefined,
      edit: search.edit as string | undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Dear Diary — INKLY" },
      { name: "description", content: "Write today's journal entry." },
    ],
  }),
  component: WriteEntry,
});

// Helper to format YYYY-MM-DD reliably in local time across server and client
const getLocalDateString = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function WriteEntry() {
  const { user, loading } = useAuth();
  const { date: searchDate, edit: editId } = Route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  // Fallback to Local Guest if unauthenticated
  const activeUser = user || {
    id: "guest-user-id",
    email: "guest@inkly.local",
    user_metadata: { full_name: "Local Guest" }
  };

  const isSupabaseConnected = !!user && user.id !== "guest-user-id";

  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  
  const [draftId, setDraftId] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedLocallyOnly, setSavedLocallyOnly] = useState(false);
  const [lastSavedText, setLastSavedText] = useState("");
  const [loadingEntry, setLoadingEntry] = useState(true);
  const [showBackPrompt, setShowBackPrompt] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Track leaving states to bypass TanStack blocker
  const isLeavingRef = useRef(false);

  // Target entry date: selected custom date, or today (YYYY-MM-DD in local time)
  const targetDateStr = searchDate || getLocalDateString();

  // Global click event logger to assist in diagnosing if layers block clicks
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      console.log("[INKLY CLICK] tag:", target.tagName, "class:", target.className, "id:", target.id);
    };
    window.addEventListener("click", handleGlobalClick);
    return () => window.removeEventListener("click", handleGlobalClick);
  }, []);

  // 1. Fetch initial entry data (if editing or restoring draft)
  useEffect(() => {
    if (loading) return;

    const loadInitialData = async () => {
      try {
        setLoadingEntry(true);
        
        // Scenario A: Editing an existing entry
        if (editId) {
          if (activeUser.id === "guest-user-id") {
            const local = getLocalItem<any[]>("inkly:diary_entries", []);
            const found = local.find((e) => e.id === editId);
            if (found) {
              setDraftId(found.id);
              setTitle(found.title || "");
              const bodyText = Array.isArray(found.body) ? found.body.join("\n") : found.body || "";
              setText(bodyText);
              setLastSavedText(bodyText);
            }
          } else {
            const { data, error } = await supabase
              .from("diary_entries")
              .select("*")
              .eq("id", editId)
              .single();

            if (!error && data) {
              setDraftId(data.id);
              setTitle(data.title || "");
              const bodyText = Array.isArray(data.body) ? data.body.join("\n") : data.body || "";
              setText(bodyText);
              setLastSavedText(bodyText);
            }
          }
        }
        // Scenario B: Starting a new entry
        else {
          // Check local storage draft first
          const localDraftKey = `inkly:draft:${activeUser.id}`;
          const localDraft = getLocalItem<any>(localDraftKey, null);

          if (localDraft && localDraft.entry_date === targetDateStr) {
            setDraftId(localDraft.id || null);
            setTitle(localDraft.title || "");
            setText(localDraft.text || "");
            setLastSavedText(localDraft.text || "");
          } else {
            // Check database for drafts
            if (activeUser.id !== "guest-user-id") {
              const { data } = await supabase
                .from("diary_entries")
                .select("*")
                .eq("user_id", activeUser.id)
                .eq("entry_date", targetDateStr)
                .eq("is_draft", true)
                .limit(1)
                .maybeSingle();

              if (data) {
                setDraftId(data.id);
                setTitle(data.title || "");
                const bodyText = Array.isArray(data.body) ? data.body.join("\n") : data.body || "";
                setText(bodyText);
                setLastSavedText(bodyText);
              } else {
                setText("Dear Diary, ");
              }
            } else {
              setText("Dear Diary, ");
            }
          }
        }
      } catch (err) {
        console.error("Error loading initial entry:", err);
      } finally {
        setLoadingEntry(false);
      }
    };

    loadInitialData();
  }, [activeUser.id, loading, editId, targetDateStr]);

  // 2. Focus cursor at the end of "Dear Diary, " once loaded
  useEffect(() => {
    if (loadingEntry) return;
    const t = textareaRef.current;
    if (t) {
      t.focus();
      const length = t.value.length;
      t.setSelectionRange(length, length);
    }
  }, [loadingEntry]);

  // 3. Centralized Save Draft function
  const saveDraft = async () => {
    try {
      setSavingStatus("saving");
      setSavedLocallyOnly(false);
      const timeLogged = new Date().toTimeString().split(" ")[0];
      const bodyParagraphs = (text || "").split("\n").map((p) => p.trim()).filter(Boolean);
      const wordCount = (text || "").split(/\s+/).filter(Boolean).length;
      let savedId = draftId;

      let fallbackTitleText = "";
      try {
        const dateObj = new Date(targetDateStr + "T00:00:00");
        if (!isNaN(dateObj.getTime())) {
          fallbackTitleText = `Entry for ${dateObj.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
        }
      } catch (e) {}
      if (!fallbackTitleText) {
        fallbackTitleText = `Entry for ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
      }
      const finalTitle = title.trim() || fallbackTitleText;

      let savedLocally = false;

      if (activeUser.id === "guest-user-id") {
        savedLocally = true;
      } else {
        try {
          if (savedId) {
            const { error } = await supabase
              .from("diary_entries")
              .update({
                title: finalTitle,
                body: bodyParagraphs,
                mood: "Quiet",
                word_count: wordCount,
                is_draft: true,
                updated_at: new Date().toISOString(),
              })
              .eq("id", savedId);

            if (error) throw error;
          } else {
            const { data, error } = await supabase
              .from("diary_entries")
              .insert({
                user_id: activeUser.id,
                entry_date: targetDateStr,
                time_logged: timeLogged,
                mood: "Quiet",
                body: bodyParagraphs,
                title: finalTitle,
                word_count: wordCount,
                is_draft: true,
              })
              .select("id")
              .single();

            if (error) throw error;
            if (data?.id) {
              savedId = data.id;
            }
          }
        } catch (dbError) {
          console.warn("Supabase draft auto-save failed, falling back to localStorage:", dbError);
          savedLocally = true;
        }
      }

      if (savedLocally) {
        // Guest mode or Supabase fallback
        const local = getLocalItem<any[]>("inkly:diary_entries", []);
        if (savedId) {
          const index = local.findIndex((e) => e.id === savedId);
          if (index !== -1) {
            local[index] = {
              ...local[index],
              title: finalTitle,
              body: bodyParagraphs,
              mood: "Quiet",
              word_count: wordCount,
              is_draft: true,
              updated_at: new Date().toISOString(),
            };
          }
        } else {
          savedId = Math.random().toString(36).substring(2);
          local.unshift({
            id: savedId,
            user_id: activeUser.id,
            entry_date: targetDateStr,
            time_logged: timeLogged,
            mood: "Quiet",
            body: bodyParagraphs,
            title: finalTitle,
            word_count: wordCount,
            is_draft: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
        setLocalItem("inkly:diary_entries", local);
        setSavedLocallyOnly(true);
      }

      // Save local draft fallback key
      setLocalItem(`inkly:draft:${activeUser.id}`, {
        id: savedId,
        entry_date: targetDateStr,
        title: finalTitle,
        text,
        mood: "Quiet",
      });

      setDraftId(savedId);
      setLastSavedText(text);
      setSavingStatus("saved");
      
      queryClient.invalidateQueries({ queryKey: ["diary_entries"] });
      return savedId;
    } catch (err) {
      console.error("Error auto-saving draft:", err);
      setSavingStatus("error");
      throw err;
    }
  };

  // Debounced Auto-Save Trigger
  useEffect(() => {
    if (loadingEntry || !text.trim() || text === lastSavedText) return;

    const timer = setTimeout(async () => {
      try {
        await saveDraft();
      } catch (err) {
        // error handled in saveDraft
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [text, title, activeUser.id, draftId, lastSavedText, loadingEntry, targetDateStr]);

  // 4. Warn User Before Leaving (Browser tab closing)
  useEffect(() => {
    const hasUnsavedChanges = text.trim() && text !== lastSavedText;
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [text, lastSavedText]);

  // 5. Warn User Before Leaving (TanStack Router Internal transitions)
  useEffect(() => {
    const hasUnsavedChanges = text.trim() && text !== lastSavedText && !isLeavingRef.current;
    if (!hasUnsavedChanges) return;

    const unblock = router.history.block({
      blockerFn: () => {
        if (isLeavingRef.current) {
          return true;
        }
        
        const confirmLeave = window.confirm("You have unsaved changes. Are you sure you want to leave?");
        return confirmLeave;
      }
    });
    return unblock;
  }, [text, lastSavedText, router]);

  // Back Button Intercept
  const handleBack = () => {
    const hasUnsavedChanges = text.trim() && text !== lastSavedText;
    if (hasUnsavedChanges) {
      setShowBackPrompt(true);
    } else {
      isLeavingRef.current = true;
      navigate({ to: "/diary" });
    }
  };

  // Back Prompt Choices
  const handleLeaveWithoutSaving = () => {
    // Clear draft cache since they discard changes
    localStorage.removeItem(`inkly:draft:${activeUser.id}`);
    
    isLeavingRef.current = true;
    setShowBackPrompt(false);
    navigate({ to: "/diary" });
  };

  const handleSaveDraftAndLeave = async () => {
    try {
      await saveDraft();
      isLeavingRef.current = true;
      setShowBackPrompt(false);
      navigate({ to: "/diary" });
    } catch (err) {
      alert("Could not save draft. Please try again.");
    }
  };

  // 6. Final Save Button (Publish entry)
  const onSave = async () => {
    if (!(text || "").trim()) return;

    setSavingStatus("saving");
    setSavedLocallyOnly(false);
    try {
      const timeLogged = new Date().toTimeString().split(" ")[0];
      const bodyParagraphs = (text || "").split("\n").map((p) => p.trim()).filter(Boolean);
      const wordCount = (text || "").split(/\s+/).filter(Boolean).length;
      
      let fallbackTitleText = "";
      try {
        const dateObj = new Date(targetDateStr + "T00:00:00");
        if (!isNaN(dateObj.getTime())) {
          fallbackTitleText = `Entry for ${dateObj.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
        }
      } catch (e) {}
      if (!fallbackTitleText) {
        fallbackTitleText = `Entry for ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`;
      }
      const finalTitle = title.trim() || fallbackTitleText;

      let finalEntryId = draftId;
      let savedLocally = false;

      if (activeUser.id === "guest-user-id") {
        savedLocally = true;
      } else {
        try {
          if (finalEntryId) {
            const { error } = await supabase
              .from("diary_entries")
              .update({
                title: finalTitle,
                body: bodyParagraphs,
                mood: "Quiet",
                word_count: wordCount,
                is_draft: false,
                updated_at: new Date().toISOString(),
              })
              .eq("id", finalEntryId);

            if (error) throw error;
          } else {
            const { data, error } = await supabase
              .from("diary_entries")
              .insert({
                user_id: activeUser.id,
                entry_date: targetDateStr,
                time_logged: timeLogged,
                mood: "Quiet",
                body: bodyParagraphs,
                title: finalTitle,
                word_count: wordCount,
                is_draft: false,
              })
              .select("id")
              .single();

            if (error) throw error;
            if (data?.id) {
              finalEntryId = data.id;
            }
          }
        } catch (dbError) {
          console.warn("Supabase final save failed, falling back to localStorage:", dbError);
          savedLocally = true;
        }
      }

      if (savedLocally) {
        const local = getLocalItem<any[]>("inkly:diary_entries", []);
        if (finalEntryId) {
          const index = local.findIndex((e) => e.id === finalEntryId);
          if (index !== -1) {
            local[index] = {
              ...local[index],
              title: finalTitle,
              body: bodyParagraphs,
              mood: "Quiet",
              word_count: wordCount,
              is_draft: false,
              updated_at: new Date().toISOString(),
            };
          }
        } else {
          finalEntryId = Math.random().toString(36).substring(2);
          local.unshift({
            id: finalEntryId,
            user_id: activeUser.id,
            entry_date: targetDateStr,
            time_logged: timeLogged,
            mood: "Quiet",
            body: bodyParagraphs,
            title: finalTitle,
            word_count: wordCount,
            is_draft: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
        setLocalItem("inkly:diary_entries", local);
        setSavedLocallyOnly(true);
      }

      // Clear local draft cache
      localStorage.removeItem(`inkly:draft:${activeUser.id}`);

      // Sync React Query cache (both prefix and specific triggers)
      queryClient.invalidateQueries({ queryKey: ["diary_entries"] });
      queryClient.invalidateQueries({ queryKey: ["diary_entries_month"] });
      queryClient.invalidateQueries({ queryKey: ["streak"] });

      setSavingStatus("saved");
      setLastSavedText(text);
      
      isLeavingRef.current = true;
      
      setTimeout(() => {
        navigate({ to: "/diary" });
      }, 500);
    } catch (err) {
      console.error("Error finalizing diary save:", err);
      setSavingStatus("error");
      alert("Failed to save entry. Please check your connection or try again.");
    }
  };

  // Determine footer status string
  const getStatusText = () => {
    if (savingStatus === "saving") return "Saving…";
    if (savedLocallyOnly) return "Saved locally — sign in to sync";
    if (savingStatus === "error") return "Could not save";
    
    const hasUnsavedChanges = text.trim() && text !== lastSavedText;
    if (hasUnsavedChanges) {
      return "Unsaved";
    }
    
    if (savingStatus === "saved" || (!hasUnsavedChanges && lastSavedText)) {
      return isSupabaseConnected ? "Saved" : "Saved locally — sign in to sync";
    }
    
    return "Ready";
  };

  const wordCount = (text || "").split(/\s+/).filter(Boolean).length;
  const dateLabel = (() => {
    try {
      const d = new Date(targetDateStr + "T00:00:00");
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric"
        });
      }
    } catch (e) {}
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
  })();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[calc(100vh-7rem)] flex-col animate-fade-up">
      {/* Subtle paper grain backdrop (pointer events none so it never blocks clicks) */}
      <div className="pointer-events-none absolute inset-0 z-0 opacity-[0.5] [background-image:radial-gradient(circle_at_20%_10%,rgba(180,140,90,0.06),transparent_40%),radial-gradient(circle_at_80%_90%,rgba(120,90,60,0.05),transparent_40%)]" />

      {/* Header (explicit z-30 z-index and pointer-events relative to writing card) */}
      <header className="relative z-30 flex items-center justify-between px-6 pt-12">
        <button
          type="button"
          onClick={handleBack}
          className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted focus:outline-none transition active:scale-95 cursor-pointer z-30 pointer-events-auto"
          aria-label="Go back to diary page"
        >
          <ChevronLeft className="size-5 pointer-events-none" />
        </button>
        
        <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground select-none">Notebook</span>
        
        <button
          type="button"
          onClick={onSave}
          disabled={loadingEntry || savingStatus === "saving" || !(text || "").trim()}
          className="flex items-center gap-1 rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-page transition active:scale-95 disabled:opacity-50 focus:outline-none cursor-pointer z-30 pointer-events-auto"
        >
          <span>Done</span>
          <Check className="size-3.5 pointer-events-none" />
        </button>
      </header>

      {loadingEntry ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Metadata Display */}
          <section className="relative z-20 px-8 pt-8 text-center select-none">
            <p className="eyebrow">{dateLabel}</p>
            <p className="mt-1 font-serif text-[11px] italic text-muted-foreground">
              {searchDate ? "Journaling back in time" : "Logging now"}
            </p>
          </section>

          {/* Writing card */}
          <section className="relative z-10 mx-5 mt-4 flex-1 flex flex-col overflow-hidden rounded-[20px] bg-paper px-7 pb-6 pt-7 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_30px_60px_-30px_rgba(60,40,20,0.15)] ring-1 ring-hairline">
            {/* Ruled lines (pointer events none so it never blocks clicks inside textarea) */}
            <div className="pointer-events-none absolute inset-x-7 top-7 bottom-14 [background-image:linear-gradient(to_bottom,transparent_calc(2rem_-_1px),rgba(120,90,60,0.05)_calc(2rem_-_1px),rgba(120,90,60,0.05)_2rem,transparent_2rem)] [background-size:100%_2rem]" />

            {/* Optional Title Input */}
            <input
              type="text"
              placeholder="Give today a title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="relative w-full border-0 bg-transparent px-0 pb-3 font-serif text-[19px] font-semibold text-ink placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0 z-10"
            />
            <div className="relative h-[1px] w-full bg-hairline mb-4 z-10" />

            {/* Textarea body */}
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
              className="relative flex-1 min-h-[280px] w-full resize-none border-0 bg-transparent px-0 font-serif text-[17px] leading-8 text-ink placeholder:text-muted-foreground/30 focus:outline-none focus:ring-0 z-10"
              placeholder="Start writing..."
            />

            {/* Footer information */}
            <div className="relative mt-4 flex items-center justify-between border-t border-hairline pt-3 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider select-none z-10">
              <span>{wordCount} words</span>
              
              <div className="flex items-center gap-1.5">
                {savingStatus === "saving" && (
                  <Loader2 className="size-3 animate-spin text-muted-foreground" />
                )}
                {savedLocallyOnly ? (
                  <AlertCircle className="size-3.5 text-muted-foreground" />
                ) : (
                  savingStatus === "saved" && <div className="size-1.5 rounded-full bg-emerald-500" />
                )}
                {savingStatus === "error" && (
                  <AlertCircle className="size-3.5 text-ember" />
                )}
                <span>{getStatusText()}</span>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Premium Back Dialog Modal (Overlay above everything) */}
      {showBackPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm animate-fade-in animate-fade-in-active">
          <div className="w-full max-w-sm rounded-[24px] bg-paper p-6 shadow-2xl ring-1 ring-hairline border border-hairline animate-scale-in">
            <h3 className="font-serif text-xl italic text-ink text-center">Unsaved Changes</h3>
            <p className="mt-3 text-xs text-muted-foreground text-center leading-relaxed">
              You are leaving your diary entry. What would you like to do with your draft?
            </p>
            
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSaveDraftAndLeave}
                className="w-full py-3 rounded-full bg-ink text-page text-xs font-semibold hover:bg-ink/90 active:scale-[0.98] transition cursor-pointer"
              >
                Save Draft & Leave
              </button>
              
              <button
                type="button"
                onClick={handleLeaveWithoutSaving}
                className="w-full py-3 rounded-full bg-warm text-ink text-xs font-semibold border border-hairline hover:bg-warm/80 active:scale-[0.98] transition cursor-pointer"
              >
                Leave Without Saving
              </button>
              
              <button
                type="button"
                onClick={() => setShowBackPrompt(false)}
                className="w-full py-3 rounded-full text-muted-foreground text-xs font-semibold hover:bg-muted active:scale-[0.98] transition cursor-pointer"
              >
                Keep Writing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
