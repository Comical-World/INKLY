import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useEffect, useState } from "react";
import { THEMES } from "../lib/theme";
import { useTheme } from "../lib/theme";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import {
  Flame,
  NotebookText,
  Images,
  Palette,
  Clock,
  Settings,
  ChevronRight,
  Loader2,
  Edit2,
  LogOut,
  Camera,
} from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Profile — INKLY" },
      { name: "description", content: "Your INKLY profile, writing history, statistics and achievements." },
    ],
  }),
  component: ProfileLayout,
});

function ProfileLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname !== "/profile") return <Outlet />;
  return <ProfilePage />;
}

function ProfilePage() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { theme } = useTheme();

  // Edit profile states
  const [isEditing, setIsEditing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  }, [user, loading, navigate]);

  // Fetch profiles table
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch notes count
  const { data: notesCount = 0 } = useQuery({
    queryKey: ["notes_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      const { count, error } = await supabase
        .from("notes")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch moments count
  const { data: momentsCount = 0 } = useQuery({
    queryKey: ["moments_count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      const { count, error } = await supabase
        .from("moments")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (error) throw error;
      return count || 0;
    },
    enabled: !!user,
  });

  // Fetch diary entries for streak and weekly stats
  const { data: dbDiary = [], isLoading: loadingDiary } = useQuery({
    queryKey: ["diary_entries", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsUpdating(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      let finalAvatarUrl = profile?.avatar_url || user.user_metadata?.avatar_url || "";

      // 1. Upload avatar if selected
      if (avatarFile) {
        const fileExt = avatarFile.name.split(".").pop();
        const filePath = `avatars/${user.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("moments") // reuse public moments bucket
          .upload(filePath, avatarFile, { upsert: true });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from("moments").getPublicUrl(filePath);
        finalAvatarUrl = data.publicUrl;
      }

      // 2. Update password if provided
      if (editPassword.trim()) {
        if (editPassword.trim().length < 6) {
          throw new Error("Password must be at least 6 characters");
        }
        const { error: passwordError } = await supabase.auth.updateUser({
          password: editPassword.trim(),
        });
        if (passwordError) throw passwordError;
      }

      // 3. Update auth metadata
      const { error: authUpdateError } = await supabase.auth.updateUser({
        data: {
          full_name: editFullName.trim(),
          username: editUsername.trim().toLowerCase(),
          avatar_url: finalAvatarUrl,
        },
      });
      if (authUpdateError) throw authUpdateError;

      // 4. Update profiles table
      const { error: dbError } = await supabase
        .from("profiles")
        .update({
          full_name: editFullName.trim(),
          username: editUsername.trim().toLowerCase(),
          avatar_url: finalAvatarUrl,
          avatar_letter: editFullName.trim().charAt(0).toUpperCase() || "E",
        })
        .eq("id", user.id);

      if (dbError) {
        console.warn("Could not update profiles table:", dbError.message);
      }

      setSuccessMsg("Profile updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      
      setTimeout(() => {
        setIsEditing(false);
        setEditPassword("");
        setAvatarFile(null);
        setAvatarPreview("");
        setSuccessMsg("");
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || "An error occurred while updating profile");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSignOut = async () => {
    if (window.confirm("Are you sure you want to sign out?")) {
      await signOut();
      navigate({ to: "/onboarding", search: { step: 0 } });
    }
  };

  if (loading || (!user && !loading) || loadingDiary) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Calculate Streak
  const calculateStreak = () => {
    if (dbDiary.length === 0) return 0;
    const dates = Array.from(new Set(dbDiary.map((e) => e.entry_date)))
      .map((d) => new Date((d as string) + "T00:00:00"))
      .sort((a, b) => b.getTime() - a.getTime());

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const lastEntryDate = dates[0];
    if (lastEntryDate) {
      const diffDays = Math.floor((today.getTime() - lastEntryDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 1) {
        let expectedDate = new Date(lastEntryDate);
        for (let i = 0; i < dates.length; i++) {
          const d = dates[i];
          const diff = Math.floor((expectedDate.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
          if (diff === 0) {
            streak++;
            expectedDate.setDate(expectedDate.getDate() - 1);
          } else if (diff > 0) {
            break;
          }
        }
      }
    }
    return streak;
  };

  // Calculate Weekly Stats (Mon-Sun word counts)
  const calculateWeeklyStats = () => {
    const now = new Date();
    const currentDay = now.getDay();
    const distance = currentDay === 0 ? -6 : 1 - currentDay; // distance to last Monday
    const monday = new Date(now);
    monday.setDate(now.getDate() + distance);
    monday.setHours(0, 0, 0, 0);

    let weeklyWordCount = 0;
    const weeklyData = [0, 0, 0, 0, 0, 0, 0]; // Mon-Sun

    dbDiary.forEach((e) => {
      const d = new Date(e.entry_date + "T00:00:00");
      if (d >= monday) {
        const text = e.body?.join(" ") || "";
        const count = text.split(/\s+/).filter(Boolean).length;
        weeklyWordCount += count;

        const dayIdx = d.getDay() === 0 ? 6 : d.getDay() - 1;
        weeklyData[dayIdx] += count;
      }
    });

    return { weeklyWordCount, weeklyData };
  };

  const streak = calculateStreak();
  const { weeklyWordCount, weeklyData } = calculateWeeklyStats();

  const stats = [
    { icon: Flame, label: "Day streak", value: String(streak), to: "/diary/streak" as const },
    { icon: NotebookText, label: "Notes", value: String(notesCount), to: "/" as const },
    { icon: Images, label: "Moments", value: String(momentsCount), to: "/moments" as const },
  ];

  const displayName = profile?.full_name || user?.user_metadata?.full_name || "Eliza Wren";
  const usernameDisplay = profile?.username || user?.user_metadata?.username || "";
  const emailDisplay = profile?.email || user?.email || "";
  const avatarLetter = displayName.charAt(0).toUpperCase() || "E";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || "";
  const activeTheme = THEMES.find((t) => t.id === theme)?.name ?? "Minimal";

  const rows = [
    { icon: Palette, label: "Themes", meta: activeTheme, to: "/profile/themes" as const, action: null },
    { icon: Clock, label: "Future messages", meta: "System synced", to: "/profile" as const, action: null },
    { icon: Settings, label: "Settings", meta: "", to: "/settings" as const, action: null },
    { icon: LogOut, label: "Sign out", meta: "", to: "/profile" as const, action: handleSignOut },
  ];

  return (
    <div className="flex flex-col">
      <header className="px-6 pb-2 pt-14">
        <p className="eyebrow mb-2">Your archive</p>
        <h1 className="font-serif text-[34px] leading-none italic">Profile</h1>
      </header>

      <section className="mt-6 px-6">
        <div className="flex items-center gap-4">
          <div className="relative size-16 shrink-0 rounded-full bg-ink overflow-hidden grid place-items-center">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              <span className="font-serif text-xl italic text-page">{avatarLetter}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[17px] font-semibold truncate">{displayName}</p>
            {usernameDisplay && (
              <p className="text-xs text-muted-foreground truncate">@{usernameDisplay}</p>
            )}
            <p className="text-[10px] text-muted-foreground truncate">{emailDisplay}</p>
            <button
              onClick={() => {
                setEditFullName(displayName);
                setEditUsername(usernameDisplay);
                setIsEditing(true);
              }}
              className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-ink transition cursor-pointer"
            >
              <Edit2 className="size-3" /> Edit Profile
            </button>
          </div>
        </div>
      </section>

      <section className="mt-7 px-6">
        <div className="grid grid-cols-3 gap-3">
          {stats.map(({ icon: Icon, label, value, to }) => (
            <Link key={label} to={to} className="rounded-2xl bg-paper p-4 ring-1 ring-hairline hover:bg-warm transition-colors">
              <Icon className="size-4 text-muted-foreground" />
              <p className="mt-3 font-serif text-2xl italic">{value}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-7 px-6">
        <div className="rounded-2xl bg-ink p-5 text-page">
          <p className="eyebrow text-page/60">This week</p>
          <p className="mt-2 font-serif text-xl italic">
            You wrote {weeklyWordCount.toLocaleString()} words across {dbDiary.filter(e => {
              const d = new Date(e.entry_date + "T00:00:00");
              const mon = new Date();
              mon.setDate(mon.getDate() + (mon.getDay() === 0 ? -6 : 1 - mon.getDay()));
              mon.setHours(0,0,0,0);
              return d >= mon;
            }).length} entries.
          </p>
          <div className="mt-5 flex justify-between gap-2">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => {
              const count = weeklyData[i];
              const maxVal = Math.max(...weeklyData);
              const height = maxVal > 0 ? 12 + (count / maxVal) * 36 : 12;
              
              return (
                <div key={i} className="flex flex-col items-center gap-2 flex-1">
                  <div
                    className={`w-3 rounded-full transition-all ${count > 0 ? "bg-ember" : "bg-white/10"}`}
                    style={{ 
                      height: `${height}px`,
                      opacity: count > 0 ? 0.4 + (i * 0.1) : 1 
                    }}
                    title={`${count} words`}
                  />
                  <span className="text-[10px] text-page/50">{d}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mt-7 px-6 pb-4">
        <ul className="overflow-hidden rounded-2xl bg-paper ring-1 ring-hairline">
          {rows.map(({ icon: Icon, label, meta, to, action }, i) => (
            <li key={label}>
              {action ? (
                <button
                  onClick={action}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition active:bg-muted cursor-pointer"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1 text-sm font-medium">{label}</span>
                  {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              ) : (
                <Link
                  to={to}
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition active:bg-muted"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1 text-sm font-medium">{label}</span>
                  {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              )}
              {i < rows.length - 1 && <div className="mx-4 h-px bg-hairline" />}
            </li>
          ))}
        </ul>
      </section>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditing} onOpenChange={setIsEditing}>
        <DialogContent className="max-w-[380px] rounded-2xl bg-page p-6 border-hairline shadow-[0_20px_50px_rgba(0,0,0,0.15)] animate-fade-up">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl italic text-ink">Edit Profile</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateProfile} className="space-y-4 mt-2">
            {/* Avatar upload */}
            <div className="flex flex-col items-center gap-2 pb-2">
              <div className="relative size-20 rounded-full bg-muted border border-hairline overflow-hidden grid place-items-center group">
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Preview" className="h-full w-full object-cover" />
                ) : avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <span className="font-serif text-2xl italic text-muted-foreground">{avatarLetter}</span>
                )}
                <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center text-page text-[10px] font-medium cursor-pointer">
                  <Camera className="size-4 mb-1" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
              <span className="text-[10px] text-muted-foreground">Click photo to change</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Full Name</label>
              <input
                type="text"
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                placeholder="Eliza Wren"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Username</label>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                placeholder="elizawren"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">New Password (optional)</label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-transparent bg-muted py-2.5 px-3.5 text-sm placeholder:text-muted-foreground/55 focus:border-ring focus:bg-paper focus:outline-none"
                minLength={6}
              />
            </div>

            {errorMsg && (
              <p className="text-xs text-red-500 font-medium bg-red-50 border border-red-100 rounded-xl p-3">
                {errorMsg}
              </p>
            )}

            {successMsg && (
              <p className="text-xs text-emerald-600 font-medium bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                {successMsg}
              </p>
            )}

            <DialogFooter className="pt-2">
              <button
                type="submit"
                disabled={isUpdating || !editFullName.trim() || !editUsername.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3 text-sm font-semibold text-page transition active:scale-[0.98] disabled:opacity-55 cursor-pointer"
              >
                {isUpdating ? <Loader2 className="size-4 animate-spin" /> : "Save Changes"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
