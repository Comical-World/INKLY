import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { NotebookText, Images, BookHeart, Check, ArrowRight, Sparkles, Loader2, ChevronLeft, Eye, EyeOff } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (s: Record<string, unknown>): { step: number; recovery?: boolean } => {
    const n = Number(s.step);
    const step = Number.isFinite(n) && n >= 0 && n <= 4 ? Math.floor(n) : 0;
    return {
      step,
      recovery: s.recovery === "true" || s.recovery === true,
    };
  },
  head: () => ({
    meta: [
      { title: "Welcome — INKLY" },
      { name: "description", content: "Begin your INKLY archive — notes, moments, and a quiet daily diary." },
    ],
  }),
  component: Onboarding,
});

const goals = [
  { key: "notes", icon: NotebookText, label: "Capture notes", body: "Quick thoughts, voice memos, drafts." },
  { key: "moments", icon: Images, label: "Save moments", body: "Photos, places, the small details." },
  { key: "diary", icon: BookHeart, label: "Keep a diary", body: "Daily reflection, moods, streaks." },
] as const;

function Onboarding() {
  const { step, recovery } = Route.useSearch();
  const navigate = useNavigate({ from: "/onboarding" });
  const { user, loading } = useAuth();
  
  const [authView, setAuthView] = useState<"welcome" | "login" | "signup" | "forgot">("welcome");
  const [showPassword, setShowPassword] = useState(false);
  const [selected, setSelected] = useState<string[]>(["diary"]);
  const [firstEntry, setFirstEntry] = useState("");
  
  // Registration Form
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // Recovery Form
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [recoverySuccess, setRecoverySuccess] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);

  const [authError, setAuthError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isPasswordRecoveryActive = recovery || (typeof window !== "undefined" && window.location.hash.includes("type=recovery"));

  useEffect(() => {
    // If user is already authenticated and not in recovery flow or step completion, redirect to application
    if (!loading && user && step < 4 && !isPasswordRecoveryActive) {
      navigate({ to: "/" });
    }
  }, [user, loading, step, navigate, isPasswordRecoveryActive]);

  const go = (n: number) => navigate({ search: { step: n } });

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    
    if (!email.trim() || !password.trim()) {
      setAuthError("All fields are required");
      return;
    }
    
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim(),
      });
      if (error) throw error;
      navigate({ to: "/" });
    } catch (err: any) {
      setAuthError(err.message || "Invalid email or password");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    if (!fullName.trim() || !username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      setAuthError("All fields are required");
      return;
    }

    if (password.length < 6) {
      setAuthError("Password must be at least 6 characters long");
      return;
    }

    if (password !== confirmPassword) {
      setAuthError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: password.trim(),
        options: {
          data: {
            full_name: fullName.trim(),
            username: username.trim().toLowerCase(),
          },
        },
      });
      if (error) throw error;

      if (data.user) {
        // Save first entry if written
        if (firstEntry.trim()) {
          await supabase.from("diary_entries").insert({
            user_id: data.user.id,
            mood: "Serene",
            body: [firstEntry],
            location: "London",
          });
        }
        // Redirect to step 1 (tour onboarding experience)
        go(1);
      }
    } catch (err: any) {
      setAuthError(err.message || "An error occurred during signup");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setRecoverySent(false);

    if (!email.trim()) {
      setAuthError("Please enter your email address");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/onboarding?recovery=true`,
      });
      if (error) throw error;
      setRecoverySent(true);
    } catch (err: any) {
      setAuthError(err.message || "An error occurred while sending reset email");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setRecoverySuccess(false);

    if (!newPassword.trim() || !confirmNewPassword.trim()) {
      setAuthError("Please fill out all fields");
      return;
    }

    if (newPassword.length < 6) {
      setAuthError("Password must be at least 6 characters long");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setAuthError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword.trim(),
      });
      if (error) throw error;
      setRecoverySuccess(true);
      setTimeout(() => {
        navigate({ to: "/" });
      }, 2000);
    } catch (err: any) {
      setAuthError(err.message || "Could not update password. Please request a new link.");
    } finally {
      setIsLoading(false);
    }
  };

  // Password Recovery Reset Form
  if (isPasswordRecoveryActive) {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <header className="flex items-center gap-3 px-6 pb-3 pt-14">
          <h1 className="font-serif text-3xl italic">New Password</h1>
        </header>

        <main className="flex-1 px-6 pt-6">
          <p className="text-sm text-muted-foreground mb-8">
            Create a secure new password for your INKLY account.
          </p>

          {recoverySuccess ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-6 text-center animate-fade-up">
              <Sparkles className="size-8 text-emerald-600 mx-auto mb-3" />
              <h3 className="font-serif text-lg italic text-emerald-950">Password Updated</h3>
              <p className="text-xs text-emerald-700 mt-2">
                Your password has been changed successfully. Redirecting you to your archive...
              </p>
            </div>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-5">
              <div className="flex flex-col gap-1.5 w-full">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">New Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 pr-11 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-ink transition cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 w-full">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Confirm New Password</label>
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                  required
                />
              </div>

              {authError && (
                <p className="text-xs text-red-500 font-medium bg-red-50 border border-red-100 rounded-xl p-3 animate-fade-up">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] disabled:opacity-70 mt-6"
              >
                {isLoading ? <Loader2 className="size-4 animate-spin" /> : "Save Password"}
              </button>
            </form>
          )}
        </main>
      </div>
    );
  }

  // Forgot Password Screen
  if (authView === "forgot") {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <header className="flex items-center gap-3 px-6 pb-3 pt-14">
          <button
            onClick={() => {
              setAuthView("login");
              setAuthError("");
            }}
            className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <h1 className="font-serif text-3xl italic">Recover Archive</h1>
        </header>

        <main className="flex-1 px-6 pt-6">
          <p className="text-sm text-muted-foreground mb-8">
            Enter your email and we'll send you a secure link to reset your password.
          </p>

          {recoverySent ? (
            <div className="rounded-2xl bg-amber-50/50 border border-amber-100 p-6 text-center animate-fade-up">
              <Sparkles className="size-8 text-amber-600 mx-auto mb-3 animate-pulse-soft" />
              <h3 className="font-serif text-lg italic text-amber-950">Email Sent</h3>
              <p className="text-xs text-amber-700 mt-2">
                A password reset link was dispatched to <strong>{email}</strong>. Please check your inbox and spam folder.
              </p>
              <button
                onClick={() => {
                  setAuthView("login");
                  setRecoverySent(false);
                }}
                className="mt-6 inline-flex rounded-full bg-ink px-5 py-2 text-xs font-semibold text-page active:scale-95 transition cursor-pointer"
              >
                Back to Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="flex flex-col gap-1.5 w-full">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                  required
                />
              </div>

              {authError && (
                <p className="text-xs text-red-500 font-medium bg-red-50 border border-red-100 rounded-xl p-3 animate-fade-up">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] disabled:opacity-70 mt-6"
              >
                {isLoading ? <Loader2 className="size-4 animate-spin" /> : "Send Reset Link"}
              </button>
            </form>
          )}
        </main>
      </div>
    );
  }

  // Sign In (Login) Screen
  if (authView === "login") {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <header className="flex items-center gap-3 px-6 pb-3 pt-14">
          <button
            onClick={() => {
              setAuthView("welcome");
              setAuthError("");
            }}
            className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <h1 className="font-serif text-3xl italic">Open Archive</h1>
        </header>

        <main className="flex-1 px-6 pt-6">
          <p className="text-sm text-muted-foreground mb-8">
            Enter your credentials to access your notes, moments, and diary.
          </p>

          <form onSubmit={handleSignIn} className="space-y-5">
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5 w-full">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Password</label>
                <button
                  type="button"
                  onClick={() => setAuthView("forgot")}
                  className="text-[10px] font-semibold text-muted-foreground hover:text-ink cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 pr-11 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-ink transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                </button>
              </div>
            </div>

            {authError && (
              <p className="text-xs text-red-500 font-medium bg-red-50 border border-red-100 rounded-xl p-3 animate-fade-up">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] disabled:opacity-70 mt-6"
            >
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : "Sign In"}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-xs text-muted-foreground">
              Don't have an account?{" "}
              <button
                onClick={() => {
                  setAuthView("signup");
                  setAuthError("");
                }}
                className="font-semibold text-ink hover:underline cursor-pointer"
              >
                Create Account
              </button>
            </p>
          </div>
        </main>
      </div>
    );
  }

  // Sign Up (Registration) Screen
  if (authView === "signup") {
    return (
      <div className="flex min-h-screen flex-col bg-page">
        <header className="flex items-center gap-3 px-6 pb-3 pt-14">
          <button
            onClick={() => {
              setAuthView("welcome");
              setAuthError("");
            }}
            className="grid size-9 place-items-center rounded-full bg-paper ring-1 ring-hairline cursor-pointer"
          >
            <ChevronLeft className="size-4" />
          </button>
          <h1 className="font-serif text-3xl italic">Secure Archive</h1>
        </header>

        <main className="flex-1 px-6 pt-6 flex flex-col">
          <p className="text-sm text-muted-foreground mb-6">
            Create an account to securely save and sync your notes, moments, and diary.
          </p>

          <form onSubmit={handleSignUp} className="space-y-4">
            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Eliza Wren"
                className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="elizawren"
                className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 pr-11 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 hover:text-ink transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 w-full">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Confirm Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-transparent bg-muted py-3 px-4 text-sm placeholder:text-muted-foreground/60 focus:border-ring focus:bg-paper focus:outline-none"
                required
              />
            </div>

            {authError && (
              <p className="text-xs text-red-500 font-medium bg-red-50 border border-red-100 rounded-xl p-3 animate-fade-up">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] disabled:opacity-70 mt-6"
            >
              {isLoading ? <Loader2 className="size-4 animate-spin" /> : "Create Account"}
            </button>
          </form>

          <div className="mt-6 text-center pb-6">
            <p className="text-xs text-muted-foreground">
              Already have an account?{" "}
              <button
                onClick={() => {
                  setAuthView("login");
                  setAuthError("");
                }}
                className="font-semibold text-ink hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex items-center justify-between px-6 pt-14">
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`h-1 w-6 rounded-full transition-colors ${i <= step ? "bg-ink" : "bg-hairline"}`}
            />
          ))}
        </div>
      </header>

      <main className="flex flex-1 flex-col px-6 pb-10 pt-10">
        {step === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center text-center animate-fade-up">
            <div className="grid size-20 place-items-center rounded-3xl bg-ink text-page">
              <span className="font-serif text-3xl italic">I</span>
            </div>
            <p className="eyebrow mt-8">Welcome to</p>
            <h1 className="mt-2 font-serif text-[44px] leading-none italic">INKLY</h1>
            <p className="mt-5 max-w-[280px] text-pretty text-[15px] text-muted-foreground">
              A quiet place for thoughts, memories, and the small daily reflections worth keeping.
            </p>
            
            <button
              onClick={() => setAuthView("signup")}
              className="mt-12 w-full rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] cursor-pointer"
            >
              Create Account
            </button>
            
            <button
              onClick={() => setAuthView("login")}
              className="mt-4 w-full rounded-full border border-border bg-paper py-3.5 text-sm font-medium text-ink transition active:scale-[0.98] cursor-pointer hover:bg-warm"
            >
              Login
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="eyebrow">A gentle tour</p>
            <h2 className="mt-2 font-serif text-3xl italic">Three rooms, one home.</h2>
            <ul className="mt-8 space-y-4">
              {goals.map(({ icon: Icon, label, body }) => (
                <li key={label} className="flex gap-4 rounded-2xl bg-paper p-4 ring-1 ring-hairline">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted">
                    <Icon className="size-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold">{label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
            <button
              onClick={() => go(2)}
              className="mt-auto w-full rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] cursor-pointer"
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="eyebrow">What brings you here?</p>
            <h2 className="mt-2 font-serif text-3xl italic">Choose what matters most.</h2>
            <p className="mt-2 text-sm text-muted-foreground">Pick any — you can change this later.</p>
            <ul className="mt-8 space-y-3">
              {goals.map(({ key, icon: Icon, label, body }) => {
                const on = selected.includes(key);
                return (
                  <li key={key}>
                    <button
                      onClick={() =>
                        setSelected((s) => (s.includes(key) ? s.filter((x) => x !== key) : [...s, key]))
                      }
                      className={`flex w-full items-center gap-4 rounded-2xl p-4 text-left ring-1 transition cursor-pointer ${
                        on ? "bg-ink text-page ring-ink" : "bg-paper ring-hairline"
                      }`}
                    >
                      <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${on ? "bg-white/10" : "bg-muted"}`}>
                        <Icon className="size-5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[15px] font-semibold">{label}</p>
                        <p className={`mt-0.5 text-xs ${on ? "text-page/60" : "text-muted-foreground"}`}>{body}</p>
                      </div>
                      <span className={`grid size-6 place-items-center rounded-full border ${on ? "border-page bg-page text-ink" : "border-border"}`}>
                        {on && <Check className="size-3.5" strokeWidth={2.5} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              onClick={() => go(3)}
              disabled={selected.length === 0}
              className="mt-auto w-full rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] disabled:opacity-30 cursor-pointer"
            >
              Continue
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-1 flex-col animate-fade-up">
            <p className="eyebrow">Your first entry</p>
            <h2 className="mt-2 font-serif text-3xl italic">Start with a single line.</h2>
            <p className="mt-2 text-sm text-muted-foreground">Whatever's on your mind. There's no wrong word.</p>
            <textarea
              value={firstEntry}
              onChange={(e) => setFirstEntry(e.target.value)}
              placeholder="Today I noticed…"
              className="mt-6 min-h-[180px] w-full resize-none rounded-2xl bg-paper p-5 font-serif text-lg italic leading-relaxed placeholder:text-muted-foreground/60 ring-1 ring-hairline focus:outline-none focus:ring-ink"
              autoFocus
            />
            <button
              onClick={() => go(4)}
              className="mt-auto w-full rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98] cursor-pointer"
            >
              Finish
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-1 flex-col items-center justify-center text-center animate-fade-up">
            <div className="relative">
              <div className="absolute inset-0 -m-6 rounded-full bg-ember/20 blur-2xl animate-pulse-soft" />
              <div className="relative grid size-20 place-items-center rounded-full bg-ink text-page">
                <Sparkles className="size-8 text-ember" />
              </div>
            </div>
            <p className="eyebrow mt-8 text-ember">You're all set</p>
            <h1 className="mt-2 font-serif text-[34px] leading-none italic">Welcome home, {user?.user_metadata?.full_name || "Eliza Wren"}.</h1>
            <p className="mt-4 max-w-[280px] text-pretty text-sm text-muted-foreground">
              Your archive is empty — and that's the most exciting moment. Begin whenever you're ready.
            </p>
            <Link
              to="/"
              className="mt-12 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-sm font-medium text-page transition active:scale-[0.98]"
            >
              Open INKLY <ArrowRight className="size-4" />
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
