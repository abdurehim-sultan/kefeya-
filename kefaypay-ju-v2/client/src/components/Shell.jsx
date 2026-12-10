import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Activity, BarChart3, CreditCard, LayoutDashboard, LogOut, Moon, QrCode, ScanLine, Settings, ShieldCheck, Sun, Languages } from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "../lib/supabase";
import { translations } from "../lib/i18n";

export default function Shell({ theme, setTheme, language, setLanguage, user }) {
  const navigate = useNavigate();
  const t = translations[language];
  const links = [
    ["/", LayoutDashboard, t.overview], ["/payments", CreditCard, t.payments], ["/verify", ShieldCheck, t.verify], ["/scan", ScanLine, t.scan], ["/settings", Settings, t.settings]
  ];
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    localStorage.removeItem("kefaypay-demo");
    window.location.assign("/login");
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Activity size={23}/></div><div><strong>KefayPay</strong><span>JU · GROUP 2</span></div></div>
      <div className="campus-chip"><span className="pulse-dot"/> CAMPUS PAYMENT NETWORK</div>
      <nav className="nav-list">{links.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === "/"} className={({isActive}) => `nav-link ${isActive ? "active" : ""}`}><Icon size={18}/><span>{label}</span>{to === "/verify" && <i className="nav-count">3</i>}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="secure-card"><ShieldCheck size={18}/><strong>Secure by design</strong><span>Provider-confirmed status only</span></div><button className="nav-link signout" onClick={signOut}><LogOut size={18}/>{t.signOut}</button><div className="profile"><div className="avatar">{user?.email?.[0]?.toUpperCase() || "G2"}</div><div><strong>{user?.email?.split("@")[0] || "Group 2"}</strong><span>{user?.email || "Demo workspace"}</span></div></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="mobile-brand"><div className="brand-mark"><Activity size={20}/></div><strong>KefayPay JU</strong></div><div className="topbar-right"><span className="status-pill"><span className="pulse-dot"/> System operational</span><button className="icon-button" title="Change language" onClick={() => setLanguage(language === "en" ? "am" : language === "am" ? "om" : "en")}><Languages size={18}/><span>{language.toUpperCase()}</span></button><button className="icon-button" title="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button></div></header><motion.div className="page-content" initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.28}}><Outlet/></motion.div></main>
  </div>;
}