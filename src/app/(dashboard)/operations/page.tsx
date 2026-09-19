"use client";

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Plus, Loader2, ShieldCheck, Wallet, RefreshCw } from 'lucide-react'; 
import { Button } from "@/components/ui/button";
import { RoleGate } from "@/components/auth/role-gate";

// Components
import { StaffManagement } from './staff-tab';
import { AddStaffModal } from './add-staff-modal';
import { PayoutHub } from './payroll-summary';

export default function OperationsPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [payroll, setPayroll] = useState<any[]>([]);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false); 
  const [loading, setLoading] = useState(true);

  // Fetch active staff roster and join unpaid attendance records
  const fetchOperationsData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch ONLY active staff members
      const { data: staffData, error: staffErr } = await supabase
        .from('staff')
        .select('*')
        .neq('status', 'inactive')
        .order('created_at', { ascending: false });

      if (staffErr) throw staffErr;

      // 2. Fetch ONLY unpaid attendance records
      const { data: attData, error: attErr } = await supabase
        .from('attendance')
        .select('*')
        .eq('Is Paid', false);

      if (attErr) throw attErr;

      // 3. Link Attendance to Staff via "Employee Id" string
      if (attData && staffData) {
        const merged = attData.map(record => {
          const staffMember = staffData.find(s => s["Employee Id"] === record["Employee Id"]);
          return {
            ...record,
            "Payment Cycle": staffMember?.["Payment Cycle"] || "Monthly",
            "Staff Name": staffMember?.["Employee Name"] || record["Employee Name"] || record["Employee Id"]
          };
        });
        setPayroll(merged);
      }

      if (staffData) setStaff(staffData);
    } catch (error) {
      console.error("Operations Fetch Error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperationsData();
  }, [fetchOperationsData]);

  // Quick stats calculations
  const totalActiveStaff = staff.length;
  const pendingPayoutsCount = payroll.length;

  return (
    <RoleGate allowedRoles={['founder', 'admin', 'manager']}>
      <div className="p-8 bg-[#f8fafc] min-h-screen space-y-8 relative z-10 font-sans">
        
        {/* Header Section */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm border border-slate-200">
              <Users size={20} className="text-[#007a43]" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tighter uppercase italic leading-none">
                KENSTAR OPS
              </h1>
              <p className="text-[10px] font-bold text-blue-600 uppercase flex items-center gap-1 mt-1">
                <ShieldCheck size={12} /> Staff & Operations HQ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button 
              variant="outline" 
              onClick={fetchOperationsData}
              className="rounded-xl border-slate-200 text-slate-600 h-11 px-4"
              title="Refresh Data"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </Button>
            <Button 
              onClick={() => setIsStaffModalOpen(true)} 
              className="bg-[#007a43] hover:bg-[#006235] text-white rounded-xl font-black text-xs uppercase h-11 px-6 shadow-sm transition-all"
            >
              <Plus size={16} className="mr-2" /> Add Staff Member
            </Button>
          </div>
        </header>

        {/* Quick Operations Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Staff Members</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{loading ? '...' : totalActiveStaff}</p>
            </div>
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-[#007a43]">
              <Users size={22} />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Unpaid Attendance Logs</p>
              <p className="text-3xl font-black text-slate-900 mt-1">{loading ? '...' : pendingPayoutsCount}</p>
            </div>
            <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
              <Wallet size={22} />
            </div>
          </div>
        </div>

        {/* Tabbed Views */}
        <Tabs defaultValue="staff" className="w-full">
          <TabsList className="bg-slate-200/50 mb-8 p-1.5 h-auto rounded-2xl border border-slate-200 shadow-inner inline-flex">
            <TabsTrigger 
              value="staff" 
              className="px-6 py-3 rounded-xl font-black text-[10px] uppercase data-[state=active]:bg-[#007a43] data-[state=active]:text-white transition-all"
            >
              Staff Roster
            </TabsTrigger>
            <TabsTrigger 
              value="payout" 
              className="px-6 py-3 rounded-xl font-black text-[10px] uppercase data-[state=active]:bg-[#007a43] data-[state=active]:text-white transition-all"
            >
              Payouts & Payroll ({pendingPayoutsCount})
            </TabsTrigger>
          </TabsList>

          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center bg-white rounded-2xl border border-slate-200">
              <Loader2 className="animate-spin text-[#007a43] mb-4" size={32} />
              <p className="text-xs font-bold text-slate-400 uppercase">Loading Operations Data...</p>
            </div>
          ) : (
            <>
              <TabsContent value="staff">
                <StaffManagement initialStaff={staff} onRefresh={fetchOperationsData} />
              </TabsContent>
              <TabsContent value="payout">
                <PayoutHub data={payroll} onRefresh={fetchOperationsData} />
              </TabsContent>
            </>
          )}
        </Tabs>

        {/* Modal for adding staff */}
        <AddStaffModal 
          isOpen={isStaffModalOpen} 
          onClose={() => setIsStaffModalOpen(false)} 
          onSuccess={fetchOperationsData} 
        />
      </div>
    </RoleGate>
  );
}