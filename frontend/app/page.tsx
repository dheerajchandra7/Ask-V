"use client";

import { useRouter } from "next/navigation";
import { FormEvent, KeyboardEvent, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase";

const suggestions = [
  { icon: "⌕", title: "Admissions", text: "How do I apply to Vaagdevi College?" },
  { icon: "▤", title: "Courses", text: "Explore programs and departments" },
  { icon: "⌂", title: "Campus life", text: "What facilities are available on campus?" },
  { icon: "◷", title: "Academics", text: "Find calendars, exams, and academic resources" },
];

export default function HomePage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const [message, setMessage] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function startPrompt(prompt: string) {
    setMessage(prompt);
    setAuthOpen(true);
    setError("");
  }

  function onPromptKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (message.trim()) setAuthOpen(true);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (signUpError) throw signUpError;
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
      router.push("/chat");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to continue.");
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword() {
    if (!email) {
      setError("Enter your email first.");
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
    setError(resetError ? resetError.message : "Password reset instructions have been sent.");
  }

  return (
    <main className="gemini-landing">
      <header className="landing-topbar">
        <a className="wordmark" href="/" aria-label="Vaagdevi AI home">
          <span className="wordmark-icon">V</span>
          <span>Vaagdevi <span className="wordmark-muted">AI</span></span>
        </a>
        <div className="landing-top-actions">
          <span className="topbar-caption">Your college, made easier to navigate</span>
          <button className="top-signin" onClick={() => { setMode("login"); setAuthOpen(true); setError(""); }}>
            Sign in
          </button>
        </div>
      </header>

      <section className="landing-content">
        <div className="landing-greeting">
          <div className="greeting-eyebrow"><span className="status-dot" /> COLLEGE INFORMATION ASSISTANT</div>
          <h1><span>Hi, I’m Vaagdevi AI.</span><br /><span className="greeting-gradient">How can I help you today?</span></h1>
          <p>Ask a question about admissions, academics, campus life, and more.</p>
        </div>

        <div className="landing-composer-wrap">
          <label className="landing-composer" htmlFor="landing-question">
            <textarea
              id="landing-question"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={onPromptKeyDown}
              placeholder="Ask Vaagdevi AI"
              rows={2}
            />
            <div className="composer-bottom">
              <span className="composer-hint">Answers grounded in college information</span>
              <button
                type="button"
                className="composer-send"
                aria-label="Start asking"
                disabled={!message.trim()}
                onClick={() => setAuthOpen(true)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
            </div>
          </label>
          <div className="landing-disclaimer">Sign in to start a conversation with your college assistant.</div>
        </div>

        <div className="suggestion-grid" aria-label="Suggested questions">
          {suggestions.map((item) => (
            <button className="suggestion-card" key={item.title} onClick={() => startPrompt(item.text)}>
              <span className={`suggestion-icon suggestion-icon-${item.title.toLowerCase().replace(" ", "-")}`} aria-hidden="true">{item.icon}</span>
              <span className="suggestion-copy"><strong>{item.title}</strong><span>{item.text}</span></span>
              <svg className="suggestion-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" /></svg>
            </button>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <span>Vaagdevi College of Engineering</span>
        <span>Information assistant · Responses may need verification</span>
      </footer>

      {authOpen && (
        <div className="auth-overlay" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthOpen(false);
        }}>
          <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="dialog-close" aria-label="Close sign-in" onClick={() => setAuthOpen(false)}>×</button>
            <div className="wordmark-icon dialog-mark">V</div>
            <h2 id="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
            <p>{mode === "login" ? "Sign in to continue to Vaagdevi AI." : "Create an account to ask your college assistant."}</p>
            {error && <div className="error" role="alert">{error}</div>}
            <form onSubmit={submit}>
              {mode === "signup" && (
                <div className="field">
                  <label htmlFor="full-name">Full name</label>
                  <input id="full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} required />
                </div>
              )}
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input id="password" type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
              </div>
              <button className="auth-submit" disabled={loading}>{loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
            </form>
            {mode === "login" && <button className="auth-text-button reset-button" type="button" onClick={resetPassword}>Forgot password?</button>}
            <div className="auth-dialog-switch">
              {mode === "login" ? "New here?" : "Already have an account?"}{" "}
              <button className="auth-text-button" type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}>
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
