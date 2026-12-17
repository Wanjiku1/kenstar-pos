"use client";

import React, { useState, useEffect } from "react";
import { X, PackagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { runWithFreshSession } from "@/lib/supabaseWithRetry";

interface QuickStockInModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: any[];
  initialItem?: any | null;
  branchId: number;
  branchLabel: string;
  getBranchStock: (item: any, branchName: string) => number;
  staffId?: string;
  onStockUpdated: () => Promise<void> | void;
}

export function QuickStockInModal({
  isOpen,
  onClose,
  items,
  initialItem,
  branchId,
  branchLabel,
  getBranchStock,
  staffId = "CASHIER",
  onStockUpdated,
}: QuickStockInModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(10);
  const [note, setNote] = useState<string>("POS Stock-In");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const firstId = initialItem?.id ? String(initialItem.id) : items[0]?.id ? String(items[0].id) : "";
      setSelectedVariantId(firstId);
      setQuantity(10);
      setNote(`POS Stock-In (${branchLabel})`);
    }
  }, [isOpen, initialItem, items, branchLabel]);

  if (!isOpen) return null;

  const selectedItem = items.find((i) => String(i.id) === selectedVariantId);

  const handleStockIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem || quantity <= 0) {
      toast.error("Select an item variant and enter a quantity greater than 0.");
      return;
    }

    setSubmitting(true);
    try {
      const currentQty = getBranchStock(selectedItem, branchLabel);
      const nextQty = Number(currentQty) + Number(quantity);

      const { error: invError } = await runWithFreshSession(() =>
        supabase
          .from("branch_inventory")
          .upsert(
            {
              branch_id: branchId,
              variant_id: selectedItem.id,
              stock_quantity: nextQty,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "branch_id,variant_id" }
          )
      );

      if (invError) throw invError;

      // Best-effort stock movement log if your table accepts these columns
      await runWithFreshSession(() =>
        supabase.from("stock_transfers").insert([
          {
            variant_id: selectedItem.id,
            source_branch_id: branchId,
            destination_branch_id: branchId,
            quantity: Number(quantity),
            transferred_by: `${staffId || "CASHIER"} (${note})`,
            status: "stock_in",
          },
        ])
      );

      toast.success(
        `Added +${quantity} pcs to ${selectedItem.products?.name || selectedItem.sku || "item"} at ${branchLabel} (Total: ${nextQty})`
      );
      await onStockUpdated();
      onClose();
    } catch (err: any) {
      toast.error(`Stock-in failed: ${err?.message || "Unknown error"}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl">
        <div className="flex justify-between items-center border-b pb-4">
          <h3 className="font-black text-sm uppercase text-slate-800 flex items-center gap-2">
            <PackagePlus className="text-emerald-600" size={18} />
            POS Stock In ({branchLabel})
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-800">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleStockIn} className="space-y-4">
          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">
              Item Variant
            </label>
            <select
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
            >
              {items.map((i) => (
                <option key={i.id} value={String(i.id)}>
                  {i.products?.name || i.sku} ({i.size || "STD"}) — Stock: {getBranchStock(i, branchLabel)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">
              Quantity to Add
            </label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
              className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
              required
            />
          </div>

          <div>
            <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">
              Batch / Stock-In Note
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs py-4 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="animate-spin" size={16} /> : <PackagePlus size={16} />}
            {submitting ? "Saving Stock..." : "Confirm Stock In"}
          </button>
        </form>
      </div>
    </div>
  );
}
