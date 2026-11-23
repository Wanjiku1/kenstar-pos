"use client";

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { X, Clock, Calculator, CheckCircle2, FileText } from 'lucide-react';

interface EditAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  record?: any;
  staffDetails?: any;
  defaultDate?: string;
}

export const EditAttendanceModal = ({
  isOpen,
  onClose,
  onSuccess,
  record,
  staffDetails,
  defaultDate
}: EditAttendanceModalProps) => {
  const [loading, setLoading] = useState(false);

  const [date, setDate] = useState('');
  const [timeIn, setTimeIn] = useState('08:00:00');
  const [timeOut, setTimeOut] = useState('');
  const [status, setStatus] = useState('Present');
  const [totalHours, setTotalHours] = useState<number>(0);
  const [dailyPay, setDailyPay] = useState<number>(0);
  const [overrideNote, setOverrideNote] = useState('');

  const hourlyRate = Number(staffDetails?.["Hourly Rate"]) || 0;

  useEffect(() => {
    if (record) {
      setDate(record["Date"] || defaultDate || new Date().toISOString().split('T')[0]);
      setTimeIn(
        ["0", "Excused"].includes(record["Time In"])
          ? '08:00:00'
          : (record["Time In"] || '08:00:00')
      );
      setTimeOut(record["Time Out"] || '');
      setStatus(record["status"] || 'Present');
      setTotalHours(Number(record["Total Hours"]) || 0);
      setDailyPay(Number(record.earned ?? record["Daily Pay"]) || 0);
      setOverrideNote(record["Override Note"] || '');
    } else {
      const initialHours = 11;
      setDate(defaultDate || new Date().toISOString().split('T')[0]);
      setTimeIn('08:00:00');
      setTimeOut('19:00:00');
      setStatus('Excused (Paid)');
      setTotalHours(initialHours);
      setDailyPay(Number((initialHours * hourlyRate).toFixed(2)));
      setOverrideNote('');
    }
  }, [record, staffDetails, defaultDate, isOpen, hourlyRate]);

  if (!isOpen) return null;

  const recalculateFromTimes = (newIn: string, newOut: string, currentStatus: string) => {
    if (currentStatus === 'Absent') {
      setTotalHours(0);
      setDailyPay(0);
      return;
    }

    if (currentStatus === 'Excused (Paid)' && (!newIn || !newOut)) {
      setTotalHours(11);
      setDailyPay(Number((11 * hourlyRate).toFixed(2)));
      return;
    }

    if (newIn && newOut) {
      const [inH, inM] = newIn.split(':').map(Number);
      const [outH, outM] = newOut.split(':').map(Number);
      const diffMinutes = (outH * 60 + outM) - (inH * 60 + inM);
      const computedHours = diffMinutes > 0 ? Number((diffMinutes / 60).toFixed(2)) : 0;
      setTotalHours(computedHours);
      setDailyPay(Number((computedHours * hourlyRate).toFixed(2)));
    }
  };

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    if (newStatus === 'Excused (Paid)') {
      setTotalHours(11);
      setDailyPay(Number((11 * hourlyRate).toFixed(2)));
    } else if (newStatus === 'Absent') {
      setTotalHours(0);
      setDailyPay(0);
    } else {
      recalculateFromTimes(timeIn, timeOut, newStatus);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const empId = record?.["Employee Id"] || staffDetails?.["Employee Id"];
    const empName = record?.["Employee Name"] || staffDetails?.["Employee Name"];
    const shop = record?.["Shop"] || staffDetails?.["Shop"] || '315';

    const payload: any = {
      "Employee Id": empId,
      "Employee Name": empName,
      "Shop": shop,
      "Date": date,
      "Time In": status === 'Absent' ? '0' : (status === 'Excused (Paid)' && !timeOut ? 'Excused' : timeIn),
      "Time Out": status === 'Absent' ? null : (timeOut || null),
      "Total Hours": Number(totalHours),
      "Daily Pay": Number(dailyPay),
      "status": status,
      "Is Paid": record?.["Is Paid"] ?? false,
      "Override Note": overrideNote
    };

    let error;
    if (record?.id) {
      const res = await supabase
        .from('attendance')
        .update(payload)
        .eq('id', record.id);
      error = res.error;
    } else {
      const res = await supabase
        .from('attendance')
        .upsert(payload, { onConflict: 'Employee Id, Date' });
      error = res.error;
    }

    setLoading(false);
    if (error) {
      alert("Error updating attendance: " + error.message);
    } else {
      onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 font-sans">
      <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl border border-slate-100 relative">
        <button onClick={onClose} className="absolute top-8 right-8 text-slate-400 hover:text-slate-600">
          <X size={22} />
        </button>

        <div className="flex items-center gap-4 mb-6">
          <div className="bg-emerald-600 p-3.5 rounded-2xl text-white shadow-md">
            <Clock size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
              {record ? 'Edit Attendance Record' : 'Log Excused / Manual Shift'}
            </h2>
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              {record?.["Employee Name"] || staffDetails?.["Employee Name"]} • Rate: KSh {hourlyRate}/hr
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-1 mb-1 block">Service Date</label>
              <input
                type="date"
                required
                disabled={!!record}
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full p-3.5 bg-slate-50 rounded-2xl font-bold text-slate-800 text-xs outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-1 mb-1 block">Attendance Status</label>
              <select
                value={status}
                onChange={e => handleStatusChange(e.target.value)}
                className="w-full p-3.5 bg-slate-50 rounded-2xl font-bold text-slate-800 text-xs outline-none"
              >
                <option value="Present">Present (Worked)</option>
                <option value="Excused (Paid)">Excused (Paid)</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent (Unpaid)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-1 mb-1 block">Time In</label>
              <input
                type="time"
                step="1"
                disabled={status === 'Absent'}
                value={timeIn}
                onChange={e => {
                  setTimeIn(e.target.value);
                  recalculateFromTimes(e.target.value, timeOut, status);
                }}
                className="w-full p-3.5 bg-slate-50 rounded-2xl font-bold text-slate-800 text-xs outline-none disabled:opacity-40"
              />
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-1 mb-1 block">
                Time Out <span className="text-slate-300">(Blank = Active)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="time"
                  step="1"
                  disabled={status === 'Absent'}
                  value={timeOut}
                  onChange={e => {
                    setTimeOut(e.target.value);
                    recalculateFromTimes(timeIn, e.target.value, status);
                  }}
                  className="w-full p-3.5 bg-slate-50 rounded-2xl font-bold text-slate-800 text-xs outline-none disabled:opacity-40"
                />
                {timeOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setTimeOut('');
                      setTotalHours(0);
                      setDailyPay(0);
                    }}
                    className="px-3 bg-amber-50 text-amber-700 rounded-2xl text-[10px] font-black uppercase hover:bg-amber-100"
                    title="Clear accidental clock-out"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 grid grid-cols-2 gap-4">
            <div>
              <label className="text-[9px] font-black uppercase text-slate-400 mb-1 flex items-center gap-1">
                <Calculator size={12} /> Total Hours
              </label>
              <input
                type="number"
                step="0.01"
                value={totalHours}
                onChange={e => {
                  const hrs = Number(e.target.value);
                  setTotalHours(hrs);
                  setDailyPay(Number((hrs * hourlyRate).toFixed(2)));
                }}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-bold text-xs text-slate-800"
              />
            </div>

            <div>
              <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block">Daily Credit (KSh)</label>
              <input
                type="number"
                step="1"
                value={dailyPay}
                onChange={e => setDailyPay(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-black text-xs text-emerald-700"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-1 mb-1 flex items-center gap-1">
              <FileText size={12} /> Reason / Proof Note
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Accidental early clock-out cleared, or Hospital slip verified"
              value={overrideNote}
              onChange={e => setOverrideNote(e.target.value)}
              className="w-full p-3.5 bg-slate-50 rounded-2xl font-bold text-slate-800 text-xs outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-slate-900 hover:bg-emerald-600 text-white rounded-2xl font-black uppercase text-xs tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <CheckCircle2 size={16} />
            {loading ? 'Saving...' : 'Save Attendance Record'}
          </button>
        </form>
      </div>
    </div>
  );
};