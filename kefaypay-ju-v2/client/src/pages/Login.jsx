import { useState } from "react";
import { Activity, ArrowRight, LockKeyhole } from "lucide-react";
import { supabase } from "../lib/supabase";

export default function Login({ onDemo }) {
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [mode,setMode] = useState("signin");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!supabase) { setMessage("Add Supabase URL and publishable key to client/.env.local, or enter demo mode."); return; }
    setBusy(true); setMessage("");
    const result = mode === "signin" ? await supabase.auth.signInWithPassword({email,password}) : await supabase.auth.signUp({email,password});
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else setMessage(mode === "signin" ? "Signed in successfully." : "Account created. Check your email if confirmation is enabled.");
  }
  return <div className="login-screen"><div className="login-visual"><div className="login-glow glow-one"/><div className="login-glow glow-two"/><div className="login-brand"><div className="brand-mark"><Activity size={25}/></div><span>KEFAYPAY <b>JU</b></span></div><div className="login-visual-copy"><span className="eyebrow">JIMMA UNIVERSITY · GROUP 2</span><h1>Payments that<br/><em>connect</em> campus.</h1><p>A unified campus payment experience built around interoperability, transparency and trust.</p><div className="visual-stat-row"><div><strong>01</strong><span>One QR entry</span></div><div><strong>03</strong><span>Payment resources</span></div><div><strong>100%</strong><span>Traceable flow</span></div></div></div><div className="visual-orbit orbit-a"/><div className="visual-orbit orbit-b"/></div><div className="login-form-side"><form className="login-card" onSubmit={submit}><div className="login-icon"><LockKeyhole size={21}/></div><span className="eyebrow">WELCOME TO KEFAYPAY</span><h2>{mode === "signin" ? "Sign in to workspace" : "Create your account"}</h2><p>Use your campus project account to continue.</p><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required/></label><button className="primary-button full" disabled={busy}>{busy ? "Please wait" : mode === "signin" ? "Sign in" : "Create account"}<ArrowRight size={17}/></button>{message && <div className="notice">{message}</div>}<button type="button" className="text-button" onClick={()=>setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "New team member? Create an account" : "Already registered? Sign in"}</button><div className="login-divider"><span>OR</span></div><button type="button" className="secondary-button full" onClick={onDemo}>Explore demo workspace <ArrowRight size={16}/></button><small>Demo mode uses simulated payment records. It does not transfer money.</small></form></div></div>;
}