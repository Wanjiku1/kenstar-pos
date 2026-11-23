"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  ShoppingCart, 
  Package, 
  Factory, 
  Users, 
  TrendingUp, 
  Sliders, 
  ShieldCheck, 
  ArrowRight, 
  Sparkles,
  Clock,
  QrCode,
  UserCheck,
  Building2,
  CheckCircle2,
  ChevronRight
} from "lucide-react";

interface Department {
  id: string;
  title: string;
  tagline: string;
  forWho: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  badge: string;
  colorTheme: string;
  bgGradient: string;
  borderColor: string;
}

export default function Home() {
  const [isMounted, setIsMounted] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');

  useEffect(() => {
    setIsMounted(true);
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!isMounted) return <div className="min-h-screen bg-slate-50" />;

  const departments: Department[] = [
    {
      id: "pos",
      title: "Point of Sale",
      tagline: "RETAIL STORES & CASH REGISTERS",
      forWho: "For Shop Cashiers & Sales Staff",
      description: "Process sales, print receipts, process M-Pesa payments, and manage store cash registers.",
      icon: <ShoppingCart className="w-8 h-8 text-emerald-600" />,
      href: "/pos",
      badge: "Shops 315, 172 & Stage",
      colorTheme: "text-emerald-700 bg-emerald-50 border-emerald-200",
      bgGradient: "from-emerald-500/10 via-emerald-500/5 to-transparent",
      borderColor: "group-hover:border-emerald-500",
    },
    {
      id: "inventory",
      title: "Stock & Inventory",
      tagline: "UNIFORM CATALOG & WAREHOUSE",
      forWho: "For Stock Managers & Store Clerks",
      description: "Check uniform stock levels, update SKU sizes, print barcode labels, and receive new fabric.",
      icon: <Package className="w-8 h-8 text-blue-600" />,
      href: "/inventory",
      badge: "Warehouse & Store Stock",
      colorTheme: "text-blue-700 bg-blue-50 border-blue-200",
      bgGradient: "from-blue-500/10 via-blue-500/5 to-transparent",
      borderColor: "group-hover:border-blue-500",
    },
    {
      id: "factory",
      title: "Factory & Workshop",
      tagline: "TAILORING & PRODUCTION LINE",
      forWho: "For Tailors, Cutters & Operators",
      description: "Track uniform production orders, garment cutting lines, tailor assignments, and custom stitching.",
      icon: <Factory className="w-8 h-8 text-indigo-600" />,
      href: "/factory",
      badge: "Uniform Workshop",
      colorTheme: "text-indigo-700 bg-indigo-50 border-indigo-200",
      bgGradient: "from-indigo-500/10 via-indigo-500/5 to-transparent",
      borderColor: "group-hover:border-indigo-500",
    },
    {
      id: "operations",
      title: "Operations & HR",
      tagline: "STAFF ROSTER & PAYROLL",
      forWho: "For Managers & Operations Leads",
      description: "Clock in staff shifts, review daily attendance logs, update employee details, and review payroll.",
      icon: <Users className="w-8 h-8 text-amber-600" />,
      href: "/operations",
      badge: "Roster & Attendance",
      colorTheme: "text-amber-700 bg-amber-50 border-amber-200",
      bgGradient: "from-amber-500/10 via-amber-500/5 to-transparent",
      borderColor: "group-hover:border-amber-500",
    },
    {
      id: "founder",
      title: "Executive Reports",
      tagline: "REVENUE & MARGINS",
      forWho: "For Founders & Branch Directors",
      description: "Review overall sales performance, financial profit margins, and branch analytics.",
      icon: <TrendingUp className="w-8 h-8 text-purple-600" />,
      href: "/founder",
      badge: "Management Only",
      colorTheme: "text-purple-700 bg-purple-50 border-purple-200",
      bgGradient: "from-purple-500/10 via-purple-500/5 to-transparent",
      borderColor: "group-hover:border-purple-500",
    },
    {
      id: "admin",
      title: "System Admin",
      tagline: "TERMINAL CONFIG & ACCESS",
      forWho: "For IT & System Administrator",
      description: "Manage system permissions, register new POS hardware terminals, and check backup logs.",
      icon: <Sliders className="w-8 h-8 text-slate-700" />,
      href: "/admin",
      badge: "System Core",
      colorTheme: "text-slate-700 bg-slate-100 border-slate-200",
      bgGradient: "from-slate-500/10 via-slate-500/5 to-transparent",
      borderColor: "group-hover:border-slate-700",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans selection:bg-[#007a43] selection:text-white pb-16">
      
      {/* BRAND COLOR STRIPE */}
      <div className="h-2.5 bg-gradient-to-r from-[#007a43] via-emerald-500 to-teal-600 w-full" />

      <div className="max-w-7xl mx-auto px-6 pt-8 space-y-10">
        
        {/* BRAND NAVIGATION HEADER */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-emerald-50 border-2 border-emerald-200 rounded-2xl flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck size={36} className="text-[#007a43]" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl md:text-4xl font-black italic tracking-tighter text-slate-900 uppercase leading-none">
                  KENSTAR <span className="text-[#007a43]">UNIFORMS</span>
                </h1>
              </div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-2 flex items-center gap-2">
                <Building2 size={14} className="text-[#007a43]" />
                Main Portal • Select your department to get started
              </p>
            </div>
          </div>

          {/* RIGHT SIDE TIME & BRANCH PULSE */}
          <div className="flex items-center gap-4 self-start md:self-auto pt-4 md:pt-0 border-t md:border-t-0 border-slate-100">
            <div className="px-5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-right">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 justify-end">
                <Clock size={10} /> Nairobi Time
              </p>
              <p className="text-sm font-black text-slate-800 font-mono mt-0.5">{currentTime || "--:--"}</p>
            </div>

            <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-[#007a43] text-xs font-black uppercase tracking-wider shadow-sm">
              <span className="w-2.5 h-2.5 rounded-full bg-[#007a43] animate-pulse" />
              <span>All Branches Online</span>
            </div>
          </div>
        </header>

        {/* WELCOME BANNER WITH QUICK TASKS */}
        <div className="relative rounded-[2.5rem] bg-gradient-to-r from-[#00522d] via-[#007a43] to-emerald-700 p-8 md:p-10 text-white shadow-xl overflow-hidden">
          <div className="relative z-10 space-y-6">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest">
                <Sparkles size={12} /> Kenstar Staff Portal
              </span>
              <h2 className="text-3xl md:text-5xl font-black tracking-tight uppercase">
                Where are you working today?
              </h2>
              <p className="text-emerald-100 text-xs md:text-sm font-medium leading-relaxed max-w-xl">
                Choose your department below to log sales, check uniform stock, manage tailoring orders, or record attendance.
              </p>
            </div>

            {/* QUICK ACTIONS FOR EVERYDAY STAFF */}
            <div className="pt-4 border-t border-white/20">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-200 mb-3">
                Quick Shortcuts:
              </p>
              <div className="flex flex-wrap gap-3">
                <Link 
                  href="/operations" 
                  className="px-4 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl border border-white/20 text-xs font-bold text-white flex items-center gap-2 transition-all"
                >
                  <UserCheck size={14} /> Shift Clock-In
                </Link>
                <Link 
                  href="/pos" 
                  className="px-4 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl border border-white/20 text-xs font-bold text-white flex items-center gap-2 transition-all"
                >
                  <ShoppingCart size={14} /> Open Cash Register
                </Link>
                <Link 
                  href="/inventory" 
                  className="px-4 py-2.5 bg-white/15 hover:bg-white/25 rounded-2xl border border-white/20 text-xs font-bold text-white flex items-center gap-2 transition-all"
                >
                  <QrCode size={14} /> Look Up Uniform SKU
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* DEPARTMENT TILES GRID */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <div>
              <h3 className="text-xl font-black uppercase tracking-tight text-slate-900">
                Select Your Department
              </h3>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Click any section to enter your workspace
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <Link 
                key={dept.id} 
                href={dept.href}
                className={`group relative flex flex-col justify-between bg-white rounded-[2.5rem] p-8 border-2 border-slate-200/80 ${dept.borderColor} transition-all duration-300 shadow-sm hover:shadow-2xl hover:-translate-y-1.5 overflow-hidden`}
              >
                {/* Background Accent Hover Gradient */}
                <div className={`absolute inset-0 bg-gradient-to-br ${dept.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none`} />

                <div className="relative z-10 space-y-6">
                  {/* Top Bar: Icon + Badge */}
                  <div className="flex items-start justify-between">
                    <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl group-hover:scale-110 transition-transform duration-300 shadow-sm">
                      {dept.icon}
                    </div>

                    <span className="px-3.5 py-1.5 bg-slate-100 group-hover:bg-slate-900 group-hover:text-white text-slate-700 rounded-full text-[10px] font-black uppercase tracking-wider transition-colors">
                      {dept.badge}
                    </span>
                  </div>

                  {/* Title & Target Role */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-widest text-[#007a43]">
                      {dept.tagline}
                    </p>
                    <h4 className="text-2xl font-black text-slate-900 group-hover:text-[#007a43] transition-colors uppercase tracking-tight">
                      {dept.title}
                    </h4>
                    <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 w-fit px-2.5 py-0.5 rounded-lg border border-emerald-100/80">
                      {dept.forWho}
                    </p>
                  </div>

                  {/* Description */}
                  <p className="text-xs font-medium text-slate-500 leading-relaxed">
                    {dept.description}
                  </p>
                </div>

                {/* Card Button CTA */}
                <div className="relative z-10 pt-6 mt-6 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 group-hover:text-slate-900 transition-colors">
                    Launch Hub
                  </span>

                  <div className="w-10 h-10 rounded-2xl bg-slate-100 group-hover:bg-[#007a43] text-slate-600 group-hover:text-white flex items-center justify-center transition-all duration-300 shadow-sm">
                    <ArrowRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* FOOTER */}
        <footer className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-400 text-[11px] font-bold uppercase tracking-wider">
          <div className="flex items-center gap-2 text-slate-600">
            <CheckCircle2 size={14} className="text-[#007a43]" />
            <span>Kenstar Uniforms Manufacturing & Operations System</span>
          </div>
          <div className="flex items-center gap-3 text-slate-500">
            <span>Shop 315</span>
            <span>•</span>
            <span>Shop 172</span>
            <span>•</span>
            <span>Stage Branch</span>
          </div>
        </footer>

      </div>
    </div>
  );
}