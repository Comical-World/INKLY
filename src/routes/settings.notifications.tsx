import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, BookHeart, NotebookText, Clock, MailOpen, Sparkles, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/settings/notifications")({
  head: () => ({ meta: [{ title: "Notifications — INKLY" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch settings from database
  const { data: dbSettings, isLoading } = useQuery({
    queryKey: ["notifications_settings", user?.id],
    queryFn: async () => {
      if (!user) return null;
      if (user.id === "guest-user-id") {
        const local = typeof window !== "undefined" ? localStorage.getItem("inkly:notifications_settings") : null;
        return local ? JSON.parse(local) : {
          diary_reminder: true,
          diary_reminder_time: "9:00 PM",
          note_reminders: true,
          capsule_unlocks: true,
          past_self_messages: false,
          anniversary_memories: true,
        };
      }
      const { data, error } = await supabase
        .from("notifications_settings")
        .select("*")
        .eq("user_id", user?.id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const toggle = async (key: string, currentValue: boolean) => {
    if (!user) return;

    // Map UI key to database column name
    const colMap: Record<string, string> = {
      diary: "diary_reminder",
      notes: "note_reminders",
      capsule: "capsule_unlocks",
      past: "past_self_messages",
      anniv: "anniversary_memories",
    };

    const colName = colMap[key];
    if (!colName) return;

    try {
      if (user.id === "guest-user-id") {
        const current = dbSettings || {
          diary_reminder: true,
          diary_reminder_time: "9:00 PM",
          note_reminders: true,
          capsule_unlocks: true,
          past_self_messages: false,
          anniversary_memories: true,
        };
        const updated = {
          ...current,
          [colName]: !currentValue,
        };
        if (typeof window !== "undefined") {
          localStorage.setItem("inkly:notifications_settings", JSON.stringify(updated));
        }
      } else {
        const { error } = await supabase
          .from("notifications_settings")
          .update({ [colName]: !currentValue })
          .eq("user_id", user.id);

        if (error) throw error;
      }

      queryClient.invalidateQueries({ queryKey: ["notifications_settings", user.id] });
    } catch (err) {
      console.error("Error updating settings:", err);
    }
  };

  if (loading || (!user && !loading)) {
    return null;
  }

  // Map settings to renderable array
  const items = [
    {
      key: "diary",
      icon: BookHeart,
      label: "Daily diary reminder",
      body: "A soft nudge at the time you choose.",
      time: dbSettings?.diary_reminder_time || "9:00 PM",
      on: dbSettings?.diary_reminder ?? true,
    },
    {
      key: "notes",
      icon: NotebookText,
      label: "Note reminders",
      body: "When you pin a date to a draft.",
      time: "",
      on: dbSettings?.note_reminders ?? true,
    },
    {
      key: "capsule",
      icon: Clock,
      label: "Time capsule unlocks",
      body: "When something you sealed becomes readable.",
      time: "",
      on: dbSettings?.capsule_unlocks ?? true,
    },
    {
      key: "past",
      icon: MailOpen,
      label: "Past-self messages",
      body: "Letters arriving from earlier you.",
      time: "",
      on: dbSettings?.past_self_messages ?? false,
    },
    {
      key: "anniv",
      icon: Sparkles,
      label: "Anniversary memories",
      body: "One year ago today, two years ago…",
      time: "",
      on: dbSettings?.anniversary_memories ?? true,
    },
  ];

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-4 pt-14">
        <Link to="/settings" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">Notifications</h1>
      </header>

      <p className="px-6 pb-4 text-sm text-muted-foreground">
        Gentle reminders, never noisy. You can adjust each one or pause them all.
      </p>

      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ul className="mx-6 overflow-hidden rounded-2xl bg-paper ring-1 ring-hairline">
          {items.map(({ key, icon: Icon, label, body, time, on }, i) => (
            <li key={key}>
              <div className="flex items-start gap-3 p-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
                  <Icon className="size-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[15px] font-semibold">{label}</p>
                    <button
                      onClick={() => toggle(key, on)}
                      role="switch"
                      aria-checked={on}
                      className={`relative h-6 w-10 shrink-0 rounded-full transition cursor-pointer ${on ? "bg-ink" : "bg-border"}`}
                    >
                      <span
                        className={`absolute top-0.5 size-5 rounded-full bg-page shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`}
                      />
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
                  {time && on && (
                    <button className="mt-3 inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-[11px] font-medium">
                      {time}
                    </button>
                  )}
                </div>
              </div>
              {i < items.length - 1 && <div className="mx-4 h-px bg-hairline" />}
            </li>
          ))}
        </ul>
      )}

      <button className="mx-6 mt-6 rounded-2xl bg-paper py-3 text-sm font-medium text-muted-foreground ring-1 ring-hairline cursor-pointer">
        Pause all for today
      </button>
    </div>
  );
}
