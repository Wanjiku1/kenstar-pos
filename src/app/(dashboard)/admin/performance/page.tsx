"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { RoleGate } from "@/components/auth/role-gate";
import { 
  Award, ChevronLeft, TrendingUp, Download, CheckSquare, Square, Users, Loader2
} from "lucide-react";
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export default function PerformanceManager() {
  const router = useRouter();
  const [staff, setStaff] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const [selectedStaff, setSelectedStaff] = useState("");
  const [ratings, setRatings] = useState({ duty: 10, relations: 10, notes: "" });

  // Robust helper to extract Employee ID across column naming variations
  const getEmpId = (s: any) => String(s["Employee Id"] || s["Employee ID"] || s.employee_id || s.id || "");

  // Automated Punctuality Calculator (7:00 AM vs 8:00 AM Shift)
  const calculateAutomatedPunctuality = (timeInString?: string | null, assignedShift: string = "8") => {
    if (!timeInString || ["0", "Excused"].includes(timeInString)) return 0;
    
    const timeParts = timeInString.split(':');
    if (timeParts.length < 2) return 0;

    const hours = parseInt(timeParts[0], 10);
    const minutes = parseInt(timeParts[1], 10);
    const arrivalInMinutes = hours * 60 + minutes;

    const targetStart = String(assignedShift).includes("7") ? (7 * 60) : (8 * 60);

    if (arrivalInMinutes <= targetStart) return 10;
    if (arrivalInMinutes <= targetStart + 15) return 8;  
    if (arrivalInMinutes <= targetStart + 45) return 6;  
    return 3;                                            
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch raw staff list (filter in JS to avoid SQL NULL dropping)
      const { data: staffData, error: staffErr } = await supabase
        .from('staff')
        .select('*');

      if (staffErr) {
        console.error("Staff fetch error:", staffErr);
        toast.error("Error loading staff: " + staffErr.message);
      }

      // Filter out inactive/offboarded staff in JS (safely handles NULLs)
      const activeStaff = (staffData || []).filter(s => 
        s.status !== 'inactive' && 
        s.status !== 'Inactive' && 
        s.status !== 'offboarded' &&
        s.is_active !== false
      );

      const startDate = new Date(selectedYear, selectedMonth, 1).toISOString().split('T')[0];
      const endDate = new Date(selectedYear, selectedMonth + 1, 0).toISOString().split('T')[0];

      // 2. Fetch Performance Records matching month date range
      const { data: perfData } = await supabase
        .from('staff_performance')
        .select('*')
        .gte('date', startDate)
        .lte('date', endDate);

      setStaff(activeStaff);

      // Default select all active staff for card printing
      const activeIds = activeStaff.map(s => getEmpId(s)).filter(Boolean);
      setSelectedStaffIds(activeIds);

      const board = activeStaff.map(member => {
        const empId = getEmpId(member);
        const records = perfData?.filter(p => String(p.employee_id) === empId) || [];
        
        if (records.length === 0) {
          return { 
            name: member["Employee Name"] || member.name || "Employee " + empId, 
            id: empId, 
            avgScore: "0.0", 
            count: 0 
          };
        }
        
        // Weighted Score: 30% Punctuality, 40% Duty, 30% Relations
        const sum = records.reduce((acc, r) => acc + (((r.punctuality_score || 0) * 0.3) + ((r.duty_score || 0) * 0.4) + ((r.relations_score || 0) * 0.3)), 0);
        const rawAvg = sum / records.length;
        
        return { 
          name: member["Employee Name"] || member.name || "Employee " + empId, 
          id: empId, 
          avgScore: rawAvg.toFixed(1), 
          count: records.length 
        };
      }).sort((a, b) => Number(b.avgScore) - Number(a.avgScore));

      setLeaderboard(board);
    } catch (e) { 
      console.error(e); 
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { fetchData(); }, [selectedMonth, selectedYear]);

  // Dedicated Checkbox Toggle for Printable Card Inclusion
  const toggleSelectStaffForCard = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedStaffIds.includes(id)) {
      setSelectedStaffIds(selectedStaffIds.filter(i => i !== id));
    } else {
      setSelectedStaffIds([...selectedStaffIds, id]);
    }
  };

  const handleDownload = () => {
    if (selectedStaffIds.length === 0) return toast.error("Select at least one active staff member to print.");
    window.print();
  };

  const submitScore = async () => {
    if (!selectedStaff) return toast.error("Select a staff member first");
    setSubmitting(true);
    const today = new Date().toISOString().split('T')[0];

    const staffMember = staff.find(s => getEmpId(s) === selectedStaff);

    const { data: attendance } = await supabase
      .from('attendance')
      .select('*')
      .eq('Employee Id', selectedStaff)
      .eq('Date', today)
      .maybeSingle();

    const assignedShift = attendance?.Worked_At || staffMember?.Shift || staffMember?.shift || "8:00 AM";
    const punctuality = calculateAutomatedPunctuality(attendance?.["Time In"], assignedShift);

    const { error } = await supabase.from('staff_performance').upsert([{
      employee_id: selectedStaff, 
      date: today,
      punctuality_score: punctuality,
      duty_score: ratings.duty, 
      relations_score: ratings.relations,
      notes: ratings.notes,
      is_ghost_entry: false
    }], { onConflict: 'employee_id, date' });

    if (!error) {
      toast.success(`Score Recorded (Punctuality: ${punctuality}/10)`);
      setRatings({ duty: 10, relations: 10, notes: "" });
      setSelectedStaff("");
      fetchData();
    } else {
      toast.error("Failed to record score: " + error.message);
    }
    setSubmitting(false);
  };

  const printableLeaderboard = leaderboard.filter(e => selectedStaffIds.includes(String(e.id)));

  return (
    <RoleGate allowedRoles={['founder', 'admin']}>
      <div className="min-h-screen bg-[#f8fafc] p-6 lg:p-12 font-sans">
        
        {/* COMPACT PRINTABLE ONE-PAGE CARD */}
        <div className="hidden print:flex flex-col bg-white border-[10px] border-double border-emerald-900 min-h-[296mm] w-[210mm] mx-auto overflow-hidden box-border">
            
            <div className="p-[10mm] flex-1 flex flex-col">
                <div className="text-center mb-4">
                    <h1 className="text-4xl font-black italic uppercase text-emerald-900 tracking-tighter mb-1">Kenstar Staff Performance</h1>
                    <p className="text-lg font-bold text-slate-500 uppercase tracking-[0.4em]">{months[selectedMonth]} {selectedYear}</p>
                    <div className="h-1 bg-emerald-800 w-40 mx-auto mt-2"></div>
                </div>

                <div className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-center">
                    <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Evaluation Metrics:</p>
                    <p className="text-[10px] font-bold text-slate-800 leading-relaxed uppercase">
                        The performance card below is based on :
                        Automated Shift Punctuality • Duty Performance • Teamwork • Customer Service 
                    </p>
                </div>

                {/* Printable Table */}
                <div className="flex-1">
                    <table className="w-full table-fixed border-collapse">
                        <tbody>
                            {printableLeaderboard
                              .filter(entry => entry.name.toLowerCase() !== 'betty')
                              .map((entry, i) => (
                                <tr key={entry.id} className="border-b border-slate-100">
                                    <td className="py-2.5 w-14 text-2xl font-black italic text-emerald-800">
                                        {i + 1}
                                    </td>
                                    <td className="py-2.5">
                                        <div className="flex items-center gap-3">
                                            <span className="text-lg font-black uppercase text-slate-900 tracking-tight">
                                                {entry.name}
                                            </span>
                                            {i === 0 && <Award size={20} className="text-amber-500 fill-amber-500 shrink-0" />}
                                        </div>
                                    </td>
                                    <td className="py-2.5 w-28 text-right">
                                        <div className="flex flex-col items-end">
                                            <span className="text-2xl font-black text-slate-900 tabular-nums leading-none">
                                                {entry.avgScore}
                                            </span>
                                            <span className="text-[7px] font-black uppercase text-slate-400 tracking-[0.1em]">Quality Index</span>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-200 flex justify-between items-end">
                    <div className="flex-1">
                        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-8">Management Signature:</p>
                        <p className="text-sm font-bold uppercase text-slate-900 mb-1 ml-2">Teresa</p>
                        <div className="w-56 h-0.5 bg-slate-900"></div>
                    </div>
                    <div className="text-right flex-1">
                        <p className="text-[11px] font-black uppercase text-slate-900 tracking-widest">Kenstar Uniforms Ltd</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase italic">
                            Generated {new Date().toLocaleDateString('en-GB')}
                        </p>
                    </div>
                </div>
            </div>
        </div>

        {/* SCREEN UI */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8 print:hidden">
          <div className="flex items-center gap-6">
            <button onClick={() => router.push('/admin')} className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm border border-slate-200">
                <ChevronLeft size={20} className="text-slate-600" />
            </button>
            <div>
                <h1 className="text-2xl font-black uppercase italic tracking-tighter text-slate-900">Performance Card</h1>
                <div className="flex gap-2 mt-2">
                    <select value={selectedMonth} onChange={(e) => setSelectedMonth(parseInt(e.target.value))} className="bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase px-3 py-1 rounded-lg cursor-pointer">
                        {months.map((m, i) => <option key={m} value={i}>{m}</option>)}
                    </select>
                    <select value={selectedYear} onChange={(e) => setSelectedYear(parseInt(e.target.value))} className="bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase px-3 py-1 rounded-lg cursor-pointer">
                        {[2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                </div>
            </div>
          </div>
          <button onClick={handleDownload} className="bg-slate-900 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center gap-3 hover:bg-emerald-700 transition-all shadow-xl shadow-slate-200">
            <Download size={16}/> Download {months[selectedMonth]} Card ({printableLeaderboard.length} Included)
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 print:hidden">
          {/* DAILY SCORING & ACTIVE STAFF SELECTION PANEL */}
          <div className="bg-white p-10 rounded-[3rem] shadow-xl border border-slate-100 h-fit space-y-6">
            <h3 className="text-xl font-black uppercase italic text-slate-900">Daily Scoring</h3>

            {/* Active Staff Selection */}
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Click Staff to Grade / Toggle Checkbox for Card:</span>
              
              {loading ? (
                <div className="p-6 text-center text-slate-400 font-bold text-xs uppercase flex items-center justify-center gap-2">
                  <Loader2 className="animate-spin" size={16} /> Loading active personnel...
                </div>
              ) : staff.length === 0 ? (
                <div className="p-6 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 font-bold text-xs uppercase">
                  No staff records found in database
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {staff.map(s => {
                    const empId = getEmpId(s);
                    const isCheckedForCard = selectedStaffIds.includes(empId);
                    const isBeingGraded = selectedStaff === empId;

                    return (
                      <div 
                        key={empId} 
                        onClick={() => setSelectedStaff(empId)} 
                        className={`p-3 rounded-xl border-2 text-[9px] font-black uppercase flex items-center justify-between cursor-pointer transition-all ${
                          isBeingGraded 
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg' 
                            : isCheckedForCard 
                            ? 'bg-emerald-50 border-emerald-200 text-[#007a43]' 
                            : 'bg-slate-50 border-slate-50 text-slate-400'
                        }`}
                      >
                        <span className="truncate">{s["Employee Name"] || s.name || `Staff ${empId}`}</span>
                        
                        {/* Checkbox specifically for Performance Card Inclusion */}
                        <button 
                          onClick={(e) => toggleSelectStaffForCard(empId, e)}
                          className="p-1 hover:scale-110 transition-transform shrink-0"
                          title="Include on Performance Card"
                        >
                          {isCheckedForCard ? <CheckSquare size={16} /> : <Square size={16} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Slider label="Manager Duty Grade" value={ratings.duty} onChange={(v: number) => setRatings({...ratings, duty: v})} />
            <Slider label="Customer Relations & Teamwork" value={ratings.relations} onChange={(v: number) => setRatings({...ratings, relations: v})} />
            <textarea placeholder="Shift Remarks / Notes..." className="w-full p-6 bg-slate-50 border border-slate-100 rounded-3xl text-xs font-bold uppercase min-h-[100px] outline-none" value={ratings.notes} onChange={(e) => setRatings({...ratings, notes: e.target.value})} />
            
            <button onClick={submitScore} disabled={submitting} className="w-full bg-emerald-600 text-white py-6 rounded-3xl font-black uppercase text-xs shadow-lg hover:bg-slate-900 transition-all">
              {submitting ? "Syncing..." : "Sync Score"}
            </button>
          </div>

          {/* LEADERBOARD PANEL */}
          <div className="bg-white p-10 rounded-[3rem] shadow-xl border border-slate-100">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center"><TrendingUp size={20}/></div>
              <h3 className="text-xl font-black uppercase italic text-slate-900">{months[selectedMonth]} Rankings</h3>
            </div>
            <div className="space-y-3">
              {leaderboard.map((entry, i) => {
                const isSelected = selectedStaffIds.includes(String(entry.id));
                return (
                  <div key={entry.id} className={`flex items-center justify-between p-5 rounded-2xl border transition-all ${isSelected ? 'bg-slate-50 border-slate-100' : 'bg-slate-50/50 border-slate-100 opacity-40'}`}>
                    <div className="flex items-center gap-4">
                      <span className="text-xl font-black italic text-slate-200">{i+1}</span>
                      <p className="font-black text-slate-800 text-xs uppercase">{entry.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black text-slate-900 tabular-nums">{entry.avgScore}</p>
                      <p className="text-[7px] font-bold text-slate-400 uppercase tracking-widest">{entry.count} Days</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      
      <style jsx global>{`
        @media print {
            @page { 
                size: A4; 
                margin: 0mm !important; 
            }
            body { 
                margin: 0; 
                padding: 0; 
                background: white; 
                overflow: hidden;
            }
            body * { visibility: hidden; }
            .print\:flex, .print\:flex * { visibility: visible; }
            .print\:flex { 
                display: flex !important;
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 210mm !important;
                height: 297mm !important;
                max-height: 297mm !important;
                margin: 0 !important;
                padding: 0 !important;
                box-sizing: border-box !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                page-break-after: avoid;
            }
        }
      `}</style>
    </RoleGate>
  );
}

function Slider({ label, value, onChange }: any) {
  return (
    <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl">
      <div className="flex justify-between mb-2">
        <span className="text-[9px] font-black uppercase text-slate-500">{label}</span>
        <span className="text-xs font-black text-slate-900">{value}/10</span>
      </div>
      <input type="range" min="0" max="10" value={value} onChange={(e) => onChange(parseInt(e.target.value))} className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
    </div>
  );
}