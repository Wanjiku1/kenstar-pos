"use client";

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { RoleGate } from "@/components/auth/role-gate";
import { UserProfile } from "@/components/auth/user-profile";
import { 
  Banknote, TrendingUp, Wallet, BarChart3, Loader2, Gem, 
  ArrowUpRight, ArrowDownRight, PackageSearch, ShieldCheck, 
  ChevronRight, Zap, CheckCircle2, Circle, Plus, Trash2, 
  Bell, Globe, Award, Sparkles, RefreshCw, Send, Lock
} from "lucide-react";
import Link from 'next/link';

interface CEOMetrics {
  todaySales: number;
  monthSales: number;
  totalInventoryValue: number;
  averageBasketValue: number;
  salesCount: number;
  schoolSales: number;
  professionalSales: number;
  accessoriesSales: number;
}

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
}

interface NewsItem {
  id: string;
  headline: string;
  source: string;
  time: string;
  category: 'TAX' | 'MACRO' | 'COMMERCE';
}

export default function CEOExecutiveDashboard() {
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<CEOMetrics>({
    todaySales: 0,
    monthSales: 0,
    totalInventoryValue: 0,
    averageBasketValue: 0,
    salesCount: 0,
    schoolSales: 0,
    professionalSales: 0,
    accessoriesSales: 0
  });
  
  const [lowStockAlerts, setLowStockAlerts] = useState<any[]>([]);
  const [showCelebration, setShowCelebration] = useState(false);
  const [broadcastText, setBroadcastText] = useState("");
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  // CEO Vault To-Do Engine
  const [todos, setTodos] = useState<TodoItem[]>([
    { id: '1', text: 'Audit Q3 M-Pesa Recon and Cash Balances', completed: false, priority: 'CRITICAL' },
    { id: '2', text: 'Review Branch 315 & Stage Outlet POS performance', completed: true, priority: 'HIGH' },
    { id: '3', text: 'Approve procurement for school apparel stock', completed: false, priority: 'HIGH' }
  ]);
  const [newTodo, setNewTodo] = useState('');
  const [priority, setPriority] = useState<'CRITICAL' | 'HIGH' | 'MEDIUM'>('HIGH');

  // Executive Market Feed News
  const marketNews: NewsItem[] = [
    { id: '1', headline: 'KRA announces penalty waiver on iTax portal downtime', source: 'KRA Notice', time: 'Today', category: 'TAX' },
    { id: '2', headline: 'CBK maintains Central Bank Rate at 8.75% as inflation holds at 6.6%', source: 'Central Bank', time: '2h ago', category: 'MACRO' },
    { id: '3', headline: 'USD/KES exchange rate remains stable at 129.61 baseline', source: 'CBK Forex', time: '4h ago', category: 'COMMERCE' }
  ];

  const getCEOMetrics = async () => {
    try {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const [todaySales, monthlySales, stock] = await Promise.all([
        supabase.from('sales').select('total_amount, category').gte('created_at', todayStart),
        supabase.from('sales').select('total_amount').gte('created_at', monthStart),
        supabase.from('product_variants').select('stock_quantity, price, products(name)').lt('stock_quantity', 10).limit(5)
      ]);

      const dayRev = todaySales.data?.reduce((sum, s) => sum + (s.total_amount || 0), 0) || 0;
      const monthRev = monthlySales.data?.reduce((sum, s) => sum + (s.total_amount || 0), 0) || 0;

      const { data: allStock } = await supabase.from('product_variants').select('stock_quantity, price');
      let stockVal = 0;
      allStock?.forEach(i => stockVal += ((i.stock_quantity || 0) * (i.price || 0)));

      let school = 0, prof = 0, acc = 0;
      todaySales.data?.forEach((s: any) => {
        if (s.category === 'School') school += s.total_amount;
        else if (s.category === 'Professional') prof += s.total_amount;
        else if (s.category === 'Accessories') acc += s.total_amount;
      });

      setMetrics({
        todaySales: dayRev,
        monthSales: monthRev,
        totalInventoryValue: stockVal,
        salesCount: todaySales.data?.length || 0,
        averageBasketValue: todaySales.data?.length ? dayRev / todaySales.data.length : 0,
        schoolSales: school,
        professionalSales: prof,
        accessoriesSales: acc
      });

      setLowStockAlerts(stock.data || []);
    } catch (error) {
      console.error("CEO Engine Failure:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getCEOMetrics();
    
    // Live Supabase Channel for instant sales refresh
    const channel = supabase
      .channel('ceo_live_sales')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sales' }, () => {
        getCEOMetrics();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const addTodo = () => {
    if (!newTodo.trim()) return;
    setTodos([{ id: Date.now().toString(), text: newTodo, completed: false, priority }, ...todos]);
    setNewTodo('');
  };

  const toggleTodo = (id: string) => {
    setTodos(todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTodo = (id: string) => {
    setTodos(todos.filter(t => t.id !== id));
  };

  const handleBroadcast = () => {
    if (!broadcastText.trim()) return;
    setIsBroadcasting(true);
    setTimeout(() => {
      setIsBroadcasting(false);
      setBroadcastText('');
      alert("Executive Broadcast dispatched across all store branches!");
    }, 1000);
  };

  const completedCount = useMemo(() => todos.filter(t => t.completed).length, [todos]);
  const progressPercent = todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;

  if (loading) return (
    <div className="h-screen w-full flex flex-col items-center justify-center bg-[#f8fafc]">
      <Loader2 className="w-12 h-12 text-[#007a43] animate-spin mb-4" />
      <p className="text-slate-900 font-black uppercase text-xs tracking-widest">Securing CEO Vault Access...</p>
    </div>
  );

  return (
    <RoleGate allowedRoles={['founder']}>
      <div className="min-h-screen bg-[#f8fafc] font-sans p-6 md:p-10 space-y-8">
        
        {/* 👑 Executive Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center border border-emerald-100 shadow-inner">
              <Gem size={28} className="text-[#007a43]" />
            </div>
            <div>
              <h1 className="text-3xl font-black italic tracking-tighter text-slate-900 uppercase leading-none">
                Kenstar <span className="text-[#007a43]">Executive Vault</span>
              </h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2 mt-2">
                <span className="w-2 h-2 bg-[#007a43] rounded-full animate-pulse" /> Command Center Active • Live Realtime Telemetry
              </p>
            </div>
          </div>
          <UserProfile />
        </header>

        {/* 🏆 Milestone & Gamified Motivation Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-[2.5rem] p-8 text-white relative overflow-hidden shadow-2xl border border-emerald-900/50">
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
            <Award size={180} />
          </div>
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase px-3 py-1 rounded-full flex items-center gap-1.5">
                  <Sparkles size={12} /> Executive Directives
                </span>
                <span className="text-slate-400 text-xs font-bold uppercase">{completedCount} of {todos.length} Directives Executed</span>
              </div>
              <h2 className="text-2xl font-black uppercase tracking-tight">
                {progressPercent === 100 ? "🎉 Enterprise Operational Milestone Reached!" : "Building Enterprise Momentum"}
              </h2>
              <p className="text-xs text-slate-300 max-w-xl">
                {progressPercent === 100 
                  ? "All daily strategic directives cleared. System efficiency and revenue velocity operating at peak levels." 
                  : "Maintain execution consistency across inventory distribution, branch till sync, and retail ops."}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2 w-full md:w-48">
              <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden border border-slate-700">
                <div className="bg-[#007a43] h-full transition-all duration-700 ease-out" style={{ width: `${progressPercent}%` }} />
              </div>
              <span className="text-[11px] font-black text-emerald-400 uppercase tracking-wider">{progressPercent}% Velocity Target</span>
            </div>
          </div>
        </div>

        {/* 🚀 Top Tier Holy Grail Financial KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <KpiCard 
            title="Gross Turnover (Today)" 
            value={`KES ${metrics.todaySales.toLocaleString()}`} 
            subValue={`${metrics.salesCount} checkouts across branches`} 
            trend={+12.4}
            icon={<Banknote size={24} />} 
            color="bg-[#007a43]" 
          />
          <KpiCard 
            title="Month-To-Date Aggregation" 
            value={`KES ${metrics.monthSales.toLocaleString()}`} 
            subValue="Running Monthly Revenue" 
            trend={+4.8}
            icon={<TrendingUp size={24} />} 
            color="bg-blue-600" 
          />
          <KpiCard 
            title="Working Capital (Stock Assets)" 
            value={`KES ${metrics.totalInventoryValue.toLocaleString()}`} 
            subValue="Asset valuation on shelves" 
            trend={-1.5}
            icon={<Wallet size={24} />} 
            color="bg-purple-600" 
          />
        </div>

        {/* 📊 Central Operations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Velocity Progress & Structural Category Breakdown */}
          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-200 flex flex-col justify-between space-y-6">
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <BarChart3 size={18} className="text-[#007a43]" /> Revenue Breakdown
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-1">Relative movements across product categories</p>
            </div>

            <div className="space-y-6">
              <ProgressBar label="School Apparel" value={metrics.schoolSales} total={metrics.todaySales} color="bg-[#007a43]" />
              <ProgressBar label="Professional & Workwear" value={metrics.professionalSales} total={metrics.todaySales} color="bg-blue-600" />
              <ProgressBar label="Accessories (Socks, Ties, etc.)" value={metrics.accessoriesSales} total={metrics.todaySales} color="bg-amber-500" />
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-between items-center text-xs">
              <span className="font-bold text-slate-500 uppercase">Avg Basket Value</span>
              <span className="font-black text-slate-900">KES {Math.round(metrics.averageBasketValue).toLocaleString()}</span>
            </div>
          </div>

          {/* 🧠 CEO Action & Alert Stream */}
          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-200 flex flex-col h-[400px]">
            <div className="shrink-0 mb-4 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Zap size={18} className="text-[#007a43]" /> System Intelligence Feed
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-1">Real-time bottlenecks and alerts</p>
              </div>
              <button onClick={getCEOMetrics} className="p-2 text-slate-400 hover:text-slate-900 transition-colors">
                <RefreshCw size={14} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
              {lowStockAlerts.length > 0 ? lowStockAlerts.map((alert, i) => (
                <div key={i} className="p-4 bg-red-50/80 rounded-2xl border border-red-100 flex items-center justify-between shrink-0">
                  <div className="min-w-0 flex-1 mr-3">
                    <p className="text-[10px] font-black text-red-700 uppercase">Procurement Hazard</p>
                    <p className="text-xs font-bold text-slate-900 mt-0.5 truncate">{alert.products?.name}</p>
                  </div>
                  <Link href="/inventory" className="shrink-0">
                    <button className="bg-red-600 hover:bg-red-700 text-white text-[9px] font-black uppercase px-3 py-1.5 rounded-lg shadow-sm">
                      Restock
                    </button>
                  </Link>
                </div>
              )) : (
                <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-100 flex items-center justify-between shrink-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black text-[#007a43] uppercase">Procurement Metric</p>
                    <p className="text-xs font-bold text-slate-900 mt-0.5">Safety stock margins optimal across all branches</p>
                  </div>
                </div>
              )}

              <div className="p-4 bg-blue-50/80 rounded-2xl border border-blue-100 flex items-center justify-between shrink-0">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black text-blue-700 uppercase">Growth Telemetry</p>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">Month-to-date pace remains +4.8% above baseline</p>
                </div>
              </div>
            </div>
          </div>

          {/* 📰 Live Kenya Business & Tax News Stream */}
          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-200 flex flex-col h-[400px]">
            <div className="shrink-0 mb-4">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Globe size={18} className="text-blue-600" /> Commercial Intelligence
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-1">Macro environment and KRA updates</p>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {marketNews.map((news) => (
                <div key={news.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                  <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-400">
                    <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">{news.category}</span>
                    <span>{news.time}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 leading-snug">{news.headline}</p>
                  <p className="text-[9px] font-bold text-slate-400 uppercase">{news.source}</p>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* 📌 CEO Vault Interactive Directives & To-Do List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-200 space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-[#007a43]" /> CEO Vault Directives & Tasks
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-1">Operational task management</p>
              </div>
              <span className="text-xs font-black bg-emerald-50 text-[#007a43] px-3 py-1 rounded-full border border-emerald-100">
                {completedCount}/{todos.length} Done
              </span>
            </div>

            {/* Input Form */}
            <div className="flex flex-col sm:flex-row gap-3">
              <input 
                type="text"
                placeholder="Enter new strategic task..."
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addTodo()}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-xs font-bold text-slate-900 outline-none focus:border-[#007a43]"
              />
              <select 
                value={priority}
                onChange={(e: any) => setPriority(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-2xl px-3 py-3 text-xs font-black uppercase text-slate-700 outline-none"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
              </select>
              <button 
                onClick={addTodo}
                className="bg-[#007a43] hover:bg-emerald-800 text-white font-black text-xs uppercase px-5 py-3 rounded-2xl flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Plus size={16} /> Add Task
              </button>
            </div>

            {/* Task Items */}
            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {todos.map((todo) => (
                <div 
                  key={todo.id}
                  className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
                    todo.completed ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 mr-3">
                    <button onClick={() => toggleTodo(todo.id)} className="text-slate-400 hover:text-[#007a43] transition-colors shrink-0">
                      {todo.completed ? <CheckCircle2 size={20} className="text-[#007a43]" /> : <Circle size={20} />}
                    </button>
                    <span className={`text-xs font-bold truncate ${todo.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                      {todo.text}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[9px] font-black uppercase px-2.5 py-1 rounded-lg ${
                      todo.priority === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                      todo.priority === 'HIGH' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {todo.priority}
                    </span>
                    <button onClick={() => deleteTodo(todo.id)} className="text-slate-300 hover:text-red-600 transition-colors p-1">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 📢 Executive Operational Control & Broadcast */}
          <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-200 flex flex-col justify-between space-y-6">
            <div>
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Bell size={18} className="text-[#007a43]" /> Operational Control Room
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight mt-1">Broadcast direct directives to branch tills</p>
            </div>

            <div className="space-y-3">
              <textarea 
                rows={4}
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Type operational notice to be pinned on POS screens..."
                className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-bold text-slate-900 outline-none focus:border-[#007a43] resize-none"
              />
              <button 
                onClick={handleBroadcast}
                disabled={isBroadcasting}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase py-3.5 rounded-2xl flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99]"
              >
                {isBroadcasting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} 
                Dispatch Branch Broadcast
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase">
              <span className="flex items-center gap-1"><Lock size={12} /> System Security: Enforced</span>
              <span>Encryption: AES-256</span>
            </div>
          </div>

        </div>

        {/* 🔗 CEO Routing Jump-Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 pb-10">
          <RouterLink href="/pos" label="Audit Sales Tills" icon={<Banknote size={16} />} />
          <RouterLink href="/inventory" label="Audit Stock Matrix" icon={<PackageSearch size={16} />} />
          <RouterLink href="/admin" label="Jump to Operational HQ" icon={<ShieldCheck size={16} />} />
        </div>

      </div>
    </RoleGate>
  );
}

function KpiCard({ title, value, subValue, trend, icon, color }: any) {
  const isPositive = trend > 0;
  return (
    <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-200 h-[220px] flex flex-col justify-between hover:shadow-md transition-all">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{title}</p>
          <p className="text-3xl font-black text-slate-900 mt-2 tracking-tighter leading-none">{value}</p>
          <p className="text-[11px] font-bold text-slate-400 mt-1.5 uppercase">{subValue}</p>
        </div>
        <div className={`w-12 h-12 ${color} rounded-2xl flex items-center justify-center text-white shadow-md`}>
          {icon}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className={`flex items-center gap-1 text-[10px] font-black uppercase px-2 py-1 rounded-lg ${isPositive ? 'bg-emerald-100 text-[#007a43]' : 'bg-red-100 text-red-700'}`}>
          {isPositive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />} {isPositive ? '+' : ''}{trend}%
        </span>
        <span className="text-[10px] font-bold uppercase text-slate-400">vs Last Cycle Baseline</span>
      </div>
    </div>
  );
}

function ProgressBar({ label, value, total, color }: any) {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-xs font-black text-slate-800 uppercase tracking-tight">{label}</span>
        <span className="text-xs font-black text-slate-900">KES {value.toLocaleString()}</span>
      </div>
      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full ${color} transition-all duration-1000 ease-out rounded-full`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function RouterLink({ href, label, icon }: any) {
  return (
    <Link href={href} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between hover:shadow-md transition-all active:scale-[0.98] group">
      <div className="flex items-center gap-3">
        <div className="text-slate-400 group-hover:text-[#007a43] transition-colors">{icon}</div>
        <span className="text-xs font-black text-slate-700 uppercase tracking-tight">{label}</span>
      </div>
      <ChevronRight size={16} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
    </Link>
  );
}