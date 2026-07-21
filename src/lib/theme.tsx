import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

export type ThemeId =
  | "minimal"
  | "dark-academia"
  | "nature"
  | "y2k"
  | "hero"
  | "doll-house"
  | "cute-blob"
  | "retro-toon"
  | "anti-hero";

export type ThemeDef = {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  /** Swatches used inside preview cards: [page, paper, ink, accent] */
  preview: { page: string; paper: string; ink: string; accent: string; muted: string };
  badge?: string;
};

export const THEMES: ThemeDef[] = [
  {
    id: "minimal",
    name: "Minimal",
    tagline: "Clean · Modern · Timeless",
    description: "Quiet paper, warm ink. The default INKLY voice — built for focus.",
    preview: { page: "#f7f5f1", paper: "#fdfcf9", ink: "#1c1b1f", accent: "#c97a3f", muted: "#e9e5dd" },
  },
  {
    id: "dark-academia",
    name: "Dark Academia",
    tagline: "Library · Vintage · Scholarly",
    description: "Aged parchment, burnished brass, and the hush of a private library.",
    preview: { page: "#1c140c", paper: "#2a1f14", ink: "#f3e3c2", accent: "#c89a55", muted: "#3a2b1c" },
  },
  {
    id: "nature",
    name: "Nature",
    tagline: "Green · Calm · Grounded",
    description: "Mossy greens and soft daylight — like writing on a porch in summer.",
    preview: { page: "#f0f2ea", paper: "#fafbf5", ink: "#1f2e22", accent: "#5a7a4a", muted: "#dbe2cc" },
  },
  {
    id: "y2k",
    name: "Y2K",
    tagline: "Chrome · Glossy · Nostalgic",
    description: "Frosted chrome, bubblegum gradients, and early-2000s optimism.",
    preview: { page: "#eaf2ff", paper: "#ffffff", ink: "#1a1740", accent: "#ff5fa2", muted: "#cfd8ff" },
  },
  {
    id: "hero",
    name: "Hero Mode",
    tagline: "Bold · Action · Energy",
    description: "Halftone snap and primary punch — write like the title card of an issue.",
    preview: { page: "#fffbe6", paper: "#ffffff", ink: "#0b1b3a", accent: "#e8362b", muted: "#ffe9a8" },
  },
  {
    id: "doll-house",
    name: "Doll House",
    tagline: "Pink · Glossy · Sparkle",
    description: "Glossy pinks, ribbon accents, and a sprinkle of soft sparkle.",
    preview: { page: "#fff1f6", paper: "#ffffff", ink: "#46172e", accent: "#ff66a8", muted: "#ffd6e6" },
  },
  {
    id: "cute-blob",
    name: "Cute Blob",
    tagline: "Pastel · Mascot · Playful",
    description: "Pastel custard with a friendly blob mascot watching you write.",
    preview: { page: "#f4f8ff", paper: "#ffffff", ink: "#22324f", accent: "#7ec4ff", muted: "#e1ecff" },
  },
  {
    id: "retro-toon",
    name: "Retro Toon",
    tagline: "Bright · Rounded · Cheerful",
    description: "Saturated Saturday-morning palette with rubbery rounded edges.",
    preview: { page: "#fff7e8", paper: "#ffffff", ink: "#1a1a1a", accent: "#ff8a1f", muted: "#ffe5b8" },
  },
  {
    id: "anti-hero",
    name: "Anti-Hero",
    tagline: "Dark · Edge · Red",
    description: "Obsidian surfaces, hairline grays, and a single unrepentant red.",
    preview: { page: "#0c0c0e", paper: "#15151a", ink: "#f1efea", accent: "#e23939", muted: "#1f1f25" },
  },
];

const STORAGE_KEY = "inkly:theme";

type Ctx = { theme: ThemeId; setTheme: (id: ThemeId) => void };
const ThemeContext = createContext<Ctx>({ theme: "minimal", setTheme: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<ThemeId>("minimal");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(STORAGE_KEY) as ThemeId | null;
    if (saved && THEMES.some((t) => t.id === saved)) setThemeState(saved);
  }, []);

  useEffect(() => {
    if (!user) return;
    
    // Sync theme from Supabase profile
    const loadTheme = async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("theme")
          .eq("id", user.id)
          .single();

        if (error) throw error;

        if (data?.theme && THEMES.some((t) => t.id === data.theme)) {
          setThemeState(data.theme as ThemeId);
        }
      } catch (err: unknown) {
        console.error("Error loading theme from database:", err);
      }
    };

    loadTheme();
  }, [user]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const setTheme = (id: ThemeId) => {
    setThemeState(id);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, id);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <div data-theme={theme} className="contents">
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
