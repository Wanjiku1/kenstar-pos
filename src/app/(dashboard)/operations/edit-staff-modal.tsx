"use client";

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { X, UserCog, UserX, Shield, MapPin, Wallet, Key, Mail, Calculator } from 'lucide-react';

interface EditStaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  staffData?: any;
}

export const EditStaffModal = ({ isOpen, onClose, onSuccess, staffData }: EditStaffModalProps) => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    id: '',
    employee_id: '',
    name: '',
    email: '',
    pin: '1234',
    shop: '315',
    roles: 'Staff',
    rate: 400, // Computed hourly rate saved to DB
    dailyRate: 4400, // Helper daily rate (hourly * 11)
    cycle: 'Monthly',
    status: 'active'
  });

  // Prefill state using exact DB schema columns
  useEffect(() => {
    if (staffData) {
      const initialHourly = staffData["Hourly Rate"] ?? 400;
      setFormData({
        id: staffData.id || '',
        employee_id: staffData["Employee Id"] || '',
        name: staffData["Employee Name"] || '',
        email: staffData.email || '',
        pin: staffData.pin || '1234',
        shop: staffData["Shop"] || '315',
        roles: staffData["Roles"] || 'Staff',
        rate: initialHourly,
        dailyRate: Math.round(initialHourly * 11),
        cycle: staffData["Payment Cycle"] || 'Monthly',
        status: staffData.status || 'active'
      });
    }
  }, [staffData]);

  if (!isOpen) return null;

  // Handle Daily Rate calculation -> updates Hourly Rate (Daily / 11)
  const handleDailyRateChange = (val: number) => {
    const hourly = Number((val / 11).toFixed(2));
    setFormData(prev => ({
      ...prev,
      dailyRate: val,
      rate: hourly
    }));
  };

  // Handle Direct Hourly Rate input -> updates Daily Rate (Hourly * 11)
  const handleHourlyRateChange = (val: number) => {
    setFormData(prev => ({
      ...prev,
      rate: val,
      dailyRate: Math.round(val * 11)
    }));
  };

  // Save changes using exact DB schema column keys
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase
      .from('staff')
      .update({
        "Employee Id": formData.employee_id,
        "Employee Name": formData.name,
        "email": formData.email,
        "Shop": formData.shop,
        "Roles": formData.roles,
        "pin": formData.pin,
        "Hourly Rate": Number(formData.rate),
        "Payment Cycle": formData.cycle,
        "status": formData.status
      })
      .eq('id', formData.id);

    setLoading(false);
    if (error) {
      alert("Error updating staff record: " + error.message);
    } else {
      alert("Staff profile updated!");
      onSuccess();
      onClose();
    }
  };

  // Quick Offboard / Deactivate using status = 'inactive'
  const handleOffboard = async () => {
    const confirm = window.confirm(`Deactivate access for ${formData.name}? They will no longer be able to log in or use POS terminals.`);
    if (!confirm) return;

    setLoading(true);
    const { error } = await supabase
      .from('staff')
      .update({ status: 'inactive' })
      .eq('id', formData.id);

    setLoading(false);
    if (error) {
      alert("Error deactivating staff: " + error.message);
    } else {
      alert(`${formData.name} has been offboarded.`);
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto font-sans">
      <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl border border-slate-100 relative my-auto">
        
        {/* CLOSE BUTTON */}
        <button onClick={onClose} className="absolute top-8 right-8 text-slate-400 hover:text-slate-600 transition-colors">
          <X size={24} />
        </button>

        {/* HEADER */}
        <div className="flex items-center gap-4 mb-8">
          <div className="bg-slate-900 p-4 rounded-2xl text-white shadow-lg">
            <UserCog size={28} />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter text-slate-900">Manage Employee</h2>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">Update specs or revoke credentials</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* STAFF ID */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Staff ID</label>
            <input 
              required 
              value={formData.employee_id} 
              className="w-full p-3.5 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 focus:ring-2 focus:ring-blue-100 outline-none text-xs" 
              onChange={e => setFormData({...formData, employee_id: e.target.value})} 
            />
          </div>

          {/* NAME */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Full Name</label>
            <input 
              required 
              value={formData.name} 
              className="w-full p-3.5 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 focus:ring-2 focus:ring-blue-100 outline-none text-xs" 
              onChange={e => setFormData({...formData, name: e.target.value})} 
            />
          </div>

          {/* EMAIL */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Email</label>
            <div className="relative">
              <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="email"
                value={formData.email} 
                className="w-full p-3.5 pl-12 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-100 text-xs" 
                onChange={e => setFormData({...formData, email: e.target.value})} 
              />
            </div>
          </div>

          {/* PIN */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Terminal PIN</label>
            <div className="relative">
              <Key size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                maxLength={4} 
                value={formData.pin} 
                className="w-full p-3.5 pl-12 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 tracking-widest outline-none focus:ring-2 focus:ring-blue-100 text-xs" 
                onChange={e => setFormData({...formData, pin: e.target.value})} 
              />
            </div>
          </div>

          {/* ROLE */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Role</label>
            <div className="relative">
              <Shield size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <select 
                value={formData.roles} 
                className="w-full p-3.5 pl-12 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 appearance-none outline-none focus:ring-2 focus:ring-blue-100 text-xs"
                onChange={e => setFormData({...formData, roles: e.target.value})}
              >
                <option value="Staff">Cashier / Staff</option>
                <option value="Tailor">Tailor</option>
                <option value="Operator">Operator</option>
                <option value="Manager">Manager</option>
              </select>
            </div>
          </div>

          {/* SHOP */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Assigned Shop</label>
            <div className="relative">
              <MapPin size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <select 
                value={formData.shop} 
                className="w-full p-3.5 pl-12 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 appearance-none outline-none focus:ring-2 focus:ring-blue-100 text-xs"
                onChange={e => setFormData({...formData, shop: e.target.value})}
              >
                <option value="315">Shop 315</option>
                <option value="172">Shop 172</option>
                <option value="Stage">Shop Stage</option>
              </select>
            </div>
          </div>

          {/* RATE SECTION WITH 11-HOUR DAY CONVERTER */}
          <div className="md:col-span-2 p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1.5">
                <Wallet size={14} className="text-[#007a43]" /> Pay Calculator (1 Full Shift = 11 Hours)
              </label>
              <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full uppercase">Auto-Converted</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block">Daily Pay Rate (KSh)</label>
                <div className="relative">
                  <Calculator size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="number" 
                    value={formData.dailyRate} 
                    onChange={e => handleDailyRateChange(Number(e.target.value))} 
                    className="w-full p-3 pl-9 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-200 text-xs" 
                    placeholder="e.g. 450"
                  />
                </div>
              </div>

              <div>
                <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block">Hourly Rate (KSh / hr)</label>
                <input 
                  type="number" 
                  step="0.01"
                  value={formData.rate} 
                  onChange={e => handleHourlyRateChange(Number(e.target.value))} 
                  className="w-full p-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-200 text-xs" 
                  placeholder="e.g. 40.91"
                />
              </div>
            </div>
            
            <p className="text-[9px] font-bold text-slate-400 italic">
              KSh {formData.dailyRate || 0} ÷ 11 hrs = <strong className="text-slate-700">KSh {formData.rate || 0}/hr</strong> saved to database.
            </p>
          </div>

          {/* STATUS TOGGLE */}
          <div className="md:col-span-2">
            <label className="text-[10px] font-black uppercase text-slate-400 ml-2 mb-1.5 block">Status</label>
            <select 
              value={formData.status} 
              className="w-full p-3.5 bg-slate-50 border-none rounded-2xl font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-100 text-xs"
              onChange={e => setFormData({...formData, status: e.target.value})}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* ACTIONS */}
          <div className="md:col-span-2 pt-2 flex flex-col gap-3">
            <button 
              type="submit" 
              disabled={loading} 
              className="w-full py-4 bg-slate-900 text-white rounded-[1.5rem] font-black uppercase tracking-widest hover:bg-blue-600 transition-all shadow-lg disabled:opacity-50 text-xs"
            >
              {loading ? "Saving..." : "Save Profile Changes"}
            </button>

            {formData.status === 'active' && (
              <button 
                type="button" 
                onClick={handleOffboard}
                disabled={loading} 
                className="w-full py-3.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-[1.5rem] font-black uppercase tracking-wider text-xs border border-red-200 flex items-center justify-center gap-2 transition-colors"
              >
                <UserX size={16} />
                <span>Offboard / Revoke Access</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};