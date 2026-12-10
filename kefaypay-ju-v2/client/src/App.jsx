import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Shell from "./components/Shell";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Payments from "./pages/Payments";
import Scan from "./pages/Scan";
import Verify from "./pages/Verify";
import Settings from "./pages/Settings";
import { supabase } from "./lib/supabase";

export default function App(){const [session,setSession]=useState(null);const [demo,setDemo]=useState(localStorage.getItem("kefaypay-demo")==="true");const [theme,setTheme]=useState(localStorage.getItem("kefaypay-theme")||"dark");const [language,setLanguage]=useState(localStorage.getItem("kefaypay-language")||"en");const navigate=useNavigate();useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));return()=>subscription.unsubscribe()},[]);useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem("kefaypay-theme",theme)},[theme]);useEffect(()=>{localStorage.setItem("kefaypay-language",language)},[language]);const user=session?.user||(demo?{email:"group2@kefaypay.demo"}:null);function enterDemo(){localStorage.setItem("kefaypay-demo","true");setDemo(true);navigate("/")}const login=<Login onDemo={enterDemo}/>;return <Routes><Route path="/login" element={user?<Navigate to="/" replace/>:login}/><Route element={user?<Shell theme={theme} setTheme={setTheme} language={language} setLanguage={setLanguage} user={user}/>:<Navigate to="/login" replace/>}><Route index element={<Dashboard language={language} onCreate={()=>navigate("/payments")}/>}/><Route path="payments" element={<Payments/>}/><Route path="scan" element={<Scan/>}/><Route path="verify" element={<Verify/>}/><Route path="settings" element={<Settings theme={theme} setTheme={setTheme} language={language} setLanguage={setLanguage}/>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>}
