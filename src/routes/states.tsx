import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronLeft, NotebookText, Images, BookHeart, Search, HeartPulse, Sparkles,
  Check, AlertTriangle, Loader2, Plus, RefreshCw,
} from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/states")({
  head: () => ({ meta: [{ title: "States — INKLY" }] }),
  component: Page,
});

const tabs = ["Empty", "Loading", "Success", "Error"] as const;

const empties = [
  { icon: NotebookText, title: "Your first note is waiting.", body: "Capture a thought, a quote, a half-formed idea — anything that wants to be remembered.", cta: "Write a note" },
  { icon: Images, title: "No moments yet.", body: "Photos, places and quiet observations will gather here as you live them.", cta: "Add a moment" },
  { icon: BookHeart, title: "The diary is closed.", body: "Open it whenever you're ready. A single sentence counts.", cta: "Open diary" },
  { icon: Search, title: "Nothing found.", body: "Try a softer word, or browse your sections instead.", cta: "Clear search" },
  { icon: HeartPulse, title: "No moods tracked yet.", body: "Note how you feel for a few days — patterns reveal themselves slowly.", cta: "Log a mood" },
  { icon: Sparkles, title: "Reflections need a little time.", body: "After about a week of entries, gentle observations appear here.", cta: "Write today" },
];

function Page() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Empty");
  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-6 pb-3 pt-14">
        <Link to="/profile" className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline">
          <ChevronLeft className="size-4" />
        </Link>
        <h1 className="font-serif text-3xl italic">UI states</h1>
      </header>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-6 pb-4">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm transition active:scale-95 ${
              tab === t ? "bg-ink text-page" : "border border-border bg-paper text-muted-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Empty" && (
        <div className="grid grid-cols-1 gap-3 px-6 pb-8">
          {empties.map(({ icon: Icon, title, body, cta }, i) => (
            <div
              key={title}
              className="flex flex-col items-center rounded-2xl bg-paper p-7 text-center ring-1 ring-hairline animate-fade-up"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="grid size-14 place-items-center rounded-2xl bg-muted">
                <Icon className="size-6 text-muted-foreground" />
              </div>
              <h3 className="mt-4 font-serif text-xl italic">{title}</h3>
              <p className="mt-2 max-w-[260px] text-pretty text-sm text-muted-foreground">{body}</p>
              <button className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-medium text-page transition active:scale-95">
                <Plus className="size-3.5" /> {cta}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "Loading" && (
        <div className="space-y-6 px-6 pb-8">
          <div className="flex flex-col items-center rounded-2xl bg-paper p-10 ring-1 ring-hairline">
            <Loader2 className="size-7 animate-spin text-muted-foreground" />
            <p className="eyebrow mt-5">Gathering your archive</p>
            <p className="mt-1 text-sm text-muted-foreground">One quiet moment…</p>
          </div>

          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-2xl bg-paper p-5 ring-1 ring-hairline">
                <div className="h-3 w-20 rounded bg-muted animate-pulse-soft" />
                <div className="mt-3 h-4 w-4/5 rounded bg-muted animate-pulse-soft" />
                <div className="mt-2 h-3 w-full rounded bg-muted animate-pulse-soft" />
                <div className="mt-2 h-3 w-3/5 rounded bg-muted animate-pulse-soft" />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "Success" && (
        <div className="space-y-4 px-6 pb-8">
          <div className="flex flex-col items-center rounded-2xl bg-paper p-10 text-center ring-1 ring-hairline animate-fade-up">
            <div className="relative">
              <div className="absolute inset-0 -m-4 rounded-full bg-ember/20 blur-xl animate-pulse-soft" />
              <div className="relative grid size-16 place-items-center rounded-full bg-ink text-page">
                <Check className="size-7" strokeWidth={2.5} />
              </div>
            </div>
            <p className="eyebrow mt-6 text-ember">Saved</p>
            <h3 className="mt-1 font-serif text-2xl italic">Today's entry is yours.</h3>
            <p className="mt-2 text-sm text-muted-foreground">Streak extended to 13 days.</p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-ink p-4 text-page animate-fade-up">
            <div className="grid size-9 place-items-center rounded-xl bg-white/10">
              <Sparkles className="size-4 text-ember" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">Memory saved</p>
              <p className="text-xs text-page/60">Slow Sunday · The Daily Grind</p>
            </div>
            <button className="text-xs text-page/70">View</button>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-paper p-4 ring-1 ring-hairline animate-fade-up">
            <div className="grid size-9 place-items-center rounded-xl bg-muted">
              <Check className="size-4" />
            </div>
            <p className="flex-1 text-sm">Time capsule sealed — opens Nov 12, 2026.</p>
          </div>
        </div>
      )}

      {tab === "Error" && (
        <div className="space-y-4 px-6 pb-8">
          <div className="flex flex-col items-center rounded-2xl bg-paper p-10 text-center ring-1 ring-hairline">
            <div className="grid size-14 place-items-center rounded-full bg-muted text-destructive">
              <AlertTriangle className="size-6" />
            </div>
            <p className="eyebrow mt-5">Something interrupted</p>
            <h3 className="mt-1 font-serif text-2xl italic">We couldn't reach your archive.</h3>
            <p className="mt-2 text-sm text-muted-foreground">Your work is safe. Try again in a moment.</p>
            <button className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-page transition active:scale-95">
              <RefreshCw className="size-4" /> Try again
            </button>
          </div>

          <div className="flex items-start gap-3 rounded-2xl bg-paper p-4 ring-1 ring-hairline">
            <AlertTriangle className="size-4 text-destructive" />
            <div className="flex-1 text-sm">
              <p className="font-medium">Couldn't save changes.</p>
              <p className="mt-0.5 text-xs text-muted-foreground">We'll keep trying in the background.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
