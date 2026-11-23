"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  Search, ShieldCheck, Loader2, ShoppingCart, Package, Factory, PackageCheck, DollarSign
} from 'lucide-react';
import { toast } from 'sonner';
import { RoleGate } from "@/components/auth/role-gate";

export default function UserManagementPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchStaff = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('staff')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error("Failed to fetch staff directory: " + error.message);
    } else if (data) {
      setStaff(data);
    }
    setLoading(false);
  };

  const updateRole = async (id: string, newRole: string) => {
    const { error } = await supabase
      .from('staff')
      .update({ "Roles": newRole, "role": newRole })
      .eq('id', id);

    if (error) {
      toast.error("Failed to update base role");
    } else {
      toast.success(`Role updated to ${newRole.toUpperCase()}`);
      fetchStaff();
    }
  };

  const toggleFlag = async (id: string, field: string, currentValue: boolean) => {
    const { error } = await supabase
      .from('staff')
      .update({ [field]: !currentValue })
      .eq('id', id);

    if (error) {
      toast.error(`Failed to update ${field}: ${error.message}`);
    } else {
      toast.success("Permission updated!");
      fetchStaff();
    }
  };

  useEffect(() => { fetchStaff(); }, []);

  const filteredStaff = staff.filter(s => {
    const name = s["Employee Name"] || s.name || "";
    const email = s.email || "";
    const empId = s["Employee Id"] || "";
    const query = search.toLowerCase();

    return (
      name.toLowerCase().includes(query) || 
      email.toLowerCase().includes(query) ||
      empId.toLowerCase().includes(query)
    );
  });

  return (
    <RoleGate allowedRoles={['founder', 'admin', 'manager']}>
      <div className="p-8 max-w-7xl mx-auto space-y-8 min-h-screen font-sans bg-[#f8fafc]">
        
        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck size={16} className="text-[#007a43]" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#007a43]">Granular Access Control</span>
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tighter italic uppercase">Staff Rites & Module Rights</h1>
            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest mt-1">Assign job roles and toggle custom portal permissions</p>
          </div>
          
          <div className="relative group w-full md:w-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#007a43] transition-colors" size={18} />
            <input 
              placeholder="Search employee name or ID..."
              className="pl-12 pr-6 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-medium focus:ring-4 focus:ring-emerald-500/10 focus:border-[#007a43] outline-none transition-all w-full md:w-80 shadow-sm"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </header>

        {/* STAFF RIGHTS TABLE */}
        <div className="bg-white border border-slate-200 rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-200/50">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-100">
                <th className="p-6 text-[10px] font-black uppercase text-slate-400 tracking-[0.15em]">Employee</th>
                <th className="p-6 text-[10px] font-black uppercase text-slate-400 tracking-[0.15em]">Base Role</th>
                <th className="p-6 text-[10px] font-black uppercase text-slate-400 tracking-[0.15em]">Granular Feature Access Flags</th>
                <th className="p-6 text-[10px] font-black uppercase text-slate-400 tracking-[0.15em] text-right">Assign Base Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-20 text-center">
                    <Loader2 className="animate-spin text-[#007a43] mx-auto mb-4" size={32} />
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Loading Personnel Rights...</p>
                  </td>
                </tr>
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-16 text-center text-slate-400 font-bold uppercase text-xs">
                    No staff records found.
                  </td>
                </tr>
              ) : filteredStaff.map((person) => {
                const name = person["Employee Name"] || person.name || "Unnamed Employee";
                const role = person["Roles"] || person.role || "Staff";
                const empId = person["Employee Id"] || "NO-ID";

                return (
                  <tr key={person.id} className="hover:bg-slate-50/80 transition-colors group">
                    
                    {/* EMPLOYEE INFO */}
                    <td className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#007a43] border border-emerald-100 flex items-center justify-center font-black text-lg shadow-sm">
                          {name[0]}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-black text-slate-900 text-sm tracking-tight">{name}</p>
                            <span className="text-[9px] font-black px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md uppercase">
                              ID: {empId}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 font-medium">{person.email || "No email assigned"}</p>
                        </div>
                      </div>
                    </td>

                    {/* BASE ROLE BADGE */}
                    <td className="p-6">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                        {role}
                      </span>
                    </td>

                    {/* FEATURE TOGGLE BUTTONS */}
                    <td className="p-6">
                      <div className="flex flex-wrap gap-2">
                        
                        {/* POS Flag */}
                        <button
                          onClick={() => toggleFlag(person.id, 'can_access_pos', person.can_access_pos ?? true)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 border transition-all ${
                            person.can_access_pos !== false
                              ? 'bg-emerald-50 text-[#007a43] border-emerald-200 shadow-sm'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <ShoppingCart size={12} /> POS
                        </button>

                        {/* Track Customer Orders Flag */}
                        <button
                          onClick={() => toggleFlag(person.id, 'can_track_orders', person.can_track_orders ?? false)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 border transition-all ${
                            person.can_track_orders
                              ? 'bg-blue-50 text-blue-700 border-blue-200 shadow-sm'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <PackageCheck size={12} /> Track Orders
                        </button>

                        {/* Inventory Flag */}
                        <button
                          onClick={() => toggleFlag(person.id, 'can_access_inventory', person.can_access_inventory ?? false)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 border transition-all ${
                            person.can_access_inventory
                              ? 'bg-purple-50 text-purple-700 border-purple-200 shadow-sm'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <Package size={12} /> Inventory
                        </button>

                        {/* Factory Flag */}
                        <button
                          onClick={() => toggleFlag(person.id, 'can_access_factory', person.can_access_factory ?? false)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 border transition-all ${
                            person.can_access_factory
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-sm'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <Factory size={12} /> Workshop
                        </button>

                        {/* Refund Authorization Flag */}
                        <button
                          onClick={() => toggleFlag(person.id, 'can_authorize_refunds', person.can_authorize_refunds ?? false)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase flex items-center gap-1.5 border transition-all ${
                            person.can_authorize_refunds
                              ? 'bg-amber-50 text-amber-700 border-amber-200 shadow-sm'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <DollarSign size={12} /> Refunds
                        </button>

                      </div>
                    </td>

                    {/* BASE ROLE SELECTOR */}
                    <td className="p-6 text-right">
                      <select 
                        value={role}
                        disabled={role.toLowerCase() === 'founder'} 
                        onChange={(e) => updateRole(person.id, e.target.value)}
                        className="bg-white border border-slate-200 rounded-xl text-xs font-black p-2.5 outline-none focus:ring-4 focus:ring-emerald-500/10 cursor-pointer transition-all hover:border-slate-400"
                      >
                        <option value="Staff">STAFF</option>
                        <option value="Cashier">CASHIER</option>
                        <option value="Tailor">TAILOR</option>
                        <option value="Operator">OPERATOR</option>
                        <option value="Manager">MANAGER</option>
                        <option value="Admin">ADMIN</option>
                      </select>
                    </td>

                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Kenstar Ops Access Framework • Toggle flags to grant instant cross-departmental capabilities
        </p>

      </div>
    </RoleGate>
  );
}