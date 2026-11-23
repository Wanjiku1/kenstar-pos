"use client";

import React, { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Zap, FileSpreadsheet, AlertTriangle, Eye, EyeOff, ChevronDown, ChevronRight, PackageCheck, Edit3, PlusCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CSVUploader } from '@/components/CSVUploader';
import { BulkAddTool } from './bulk-add-tool';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

interface BranchInventoryRecord {
  id: string;
  branch_id: number;
  stock_quantity: number;
  branches?: {
    branch_name: string;
  };
}

interface ProductVariant {
  id: string;
  sku: string;
  size: string;
  price: number;
  stock_quantity?: number;
  image_url?: string;
  barcode?: string;
  color?: string;
  products: {
    category: any;
    name: string;
  };
  branch_inventory?: BranchInventoryRecord[];
}

export function StockTable({ 
  items, 
  branches = [],
  selectedBranchId = "all",
  onRefresh 
}: { 
  items: ProductVariant[]; 
  branches?: any[];
  selectedBranchId?: string;
  onRefresh: () => void 
}) {
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [expandedLowGroups, setExpandedLowGroups] = useState<string[]>([]);
  
  // Modal states for Quick Stock Allocation
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [targetBranchId, setTargetBranchId] = useState<number>(1);
  const [newStockQty, setNewStockQty] = useState<string>("");
  const [updating, setUpdating] = useState(false);

  // Calculate branch specific stock
  const getVariantStock = (item: ProductVariant) => {
    if (!item.branch_inventory || item.branch_inventory.length === 0) return 0;
    
    if (selectedBranchId !== "all") {
      const record = item.branch_inventory.find(b => b.branch_id === parseInt(selectedBranchId));
      return record ? record.stock_quantity : 0;
    }

    return item.branch_inventory.reduce((acc, curr) => acc + (curr.stock_quantity || 0), 0);
  };

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;

    setUpdating(true);
    try {
      const { error } = await supabase
        .from('branch_inventory')
        .upsert({
          branch_id: targetBranchId,
          variant_id: editingVariant.id,
          stock_quantity: parseInt(newStockQty) || 0,
          updated_at: new Date().toISOString()
        }, { onConflict: 'branch_id,variant_id' });

      if (error) throw error;

      toast.success("Branch stock updated successfully");
      setEditingVariant(null);
      setNewStockQty("");
      onRefresh();
    } catch (err: any) {
      toast.error("Failed to update stock: " + err.message);
    } finally {
      setUpdating(false);
    }
  };

  const lowStockItems = items.filter(item => getVariantStock(item) < 10);

  const groupedLowStock = lowStockItems.reduce((acc: any, item) => {
    const prodName = item.products?.name || "Unknown Product";
    if (!acc[prodName]) {
      acc[prodName] = { name: prodName, variants: [], totalQuantity: 0 };
    }
    acc[prodName].variants.push(item);
    acc[prodName].totalQuantity += getVariantStock(item);
    return acc;
  }, {});

  const toggleLowGroup = (groupName: string) => {
    setExpandedLowGroups(prev =>
      prev.includes(groupName) ? prev.filter(p => p !== groupName) : [...prev, groupName]
    );
  };

  return (
    <div className="bg-white rounded-[3rem] p-8 shadow-xl border border-slate-200">
      
      {/* Header Actions */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="font-black text-slate-900 text-lg uppercase tracking-tight">
            Terminal Stock Inventory
          </h3>
          <span className="text-[10px] font-black bg-slate-100 px-2 py-1 rounded text-slate-500 uppercase tracking-wider">
            {showLowStockOnly ? `${Object.keys(groupedLowStock).length} Families Running Low` : `${items.length} Active SKUs`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => {
              setShowLowStockOnly(!showLowStockOnly);
              setExpandedLowGroups([]);
            }}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black uppercase transition-all shadow-sm ${
              showLowStockOnly ? "bg-red-600 text-white" : "bg-slate-100 hover:bg-slate-200 text-slate-700"
            }`}
          >
            {showLowStockOnly ? <EyeOff size={14} /> : <AlertTriangle size={14} className="text-red-500" />}
            {showLowStockOnly ? "Show All View" : "Alert Toggle"}
          </button>

          <Dialog>
            <DialogTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black uppercase transition-all shadow-sm">
                <Zap size={14} className="text-amber-500" /> Auto-Gen
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md rounded-[2.5rem] p-8 bg-white border border-slate-200 shadow-2xl">
              <DialogHeader className="border-b pb-4 mb-4">
                <DialogTitle className="text-sm font-black uppercase text-slate-900 flex items-center gap-2">
                  <Zap size={16} className="text-amber-500" /> Auto-Generate Variant Specifications
                </DialogTitle>
              </DialogHeader>
              <BulkAddTool onSuccess={onRefresh} />
            </DialogContent>
          </Dialog>

          <Dialog>
            <DialogTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase transition-all shadow-sm">
                <FileSpreadsheet size={14} className="text-emerald-400" /> Import CSV
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg rounded-[2.5rem] p-8 bg-white border border-slate-200 shadow-2xl">
              <DialogHeader className="border-b pb-4 mb-4">
                <DialogTitle className="text-sm font-black uppercase text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet size={16} className="text-emerald-500" /> Master CSV Data Stream Link
                </DialogTitle>
              </DialogHeader>
              <CSVUploader onSuccess={onRefresh} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-100">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-100">
              {showLowStockOnly && <TableHead className="w-[40px]"></TableHead>}
              <TableHead className="font-black text-slate-400 text-[10px] uppercase">Uniform Item</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase">SKU</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase">Size</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase">Branch Allocation</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase text-right">Price (KES)</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase text-center">Status</TableHead>
              <TableHead className="font-black text-slate-400 text-[10px] uppercase text-center">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, index) => {
              const currentStock = getVariantStock(item);

              return (
                <TableRow key={item.id || `stock-item-${index}`} className="border-slate-50 hover:bg-slate-50/50 transition-colors">
                  <TableCell className="py-4">
                    <div>
                      <p className="font-black text-slate-800 text-sm uppercase tracking-tight">
                        {item.products?.name} 
                        {item.color ? ` (${item.color})` : ''}
                      </p>
                      <p className="text-[10px] text-slate-400 uppercase font-mono tracking-tight font-bold">{item.barcode || 'SYSTEM NO_BARCODE'}</p>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-[10px] font-bold text-slate-600 uppercase">
                    {item.sku}
                  </TableCell>
                  <TableCell>
                    <span className="bg-slate-100 text-slate-800 px-2 py-1 rounded text-[10px] font-black uppercase">
                      Size {item.size}
                    </span>
                  </TableCell>
                  
                  {/* Branch Breakdown Pills */}
                  <TableCell>
                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                      {item.branch_inventory && item.branch_inventory.length > 0 ? (
                        item.branch_inventory.map(b => (
                          <span key={b.id} className="text-[9px] font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                            {b.branches?.branch_name}: <strong className="text-slate-900">{b.stock_quantity}</strong>
                          </span>
                        ))
                      ) : (
                        <span className="text-[9px] text-amber-600 font-bold bg-amber-50 px-1.5 py-0.5 rounded">Unallocated</span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-right font-black text-slate-900">
                    {item.price.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-tight ${
                      currentStock < 10 
                        ? "bg-red-100 text-red-600 animate-pulse" 
                        : "bg-[#007a43]/10 text-[#007a43]"
                    }`}>
                      {currentStock} IN STOCK
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <button 
                      onClick={() => {
                        setEditingVariant(item);
                        setTargetBranchId(branches[0]?.id || 1);
                        const initialQty = item.branch_inventory?.find(b => b.branch_id === (branches[0]?.id || 1))?.stock_quantity || 0;
                        setNewStockQty(initialQty.toString());
                      }}
                      className="p-2 hover:bg-slate-100 rounded-lg text-slate-600 hover:text-slate-900 transition-all"
                      title="Allocate Stock to Branch"
                    >
                      <Edit3 size={15} />
                    </button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Stock Allocation Modal for Managers */}
      {editingVariant && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl space-y-4">
            <h3 className="font-black text-slate-900 text-lg uppercase tracking-tight">
              Allocate Stock Quantity
            </h3>
            <p className="text-xs text-slate-500 font-bold">
              Product: <span className="text-slate-900">{editingVariant.products?.name} (Size {editingVariant.size})</span>
            </p>

            <form onSubmit={handleUpdateStock} className="space-y-4 pt-2">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400">Target Shop/Warehouse</label>
                <select
                  value={targetBranchId}
                  onChange={(e) => {
                    const bId = parseInt(e.target.value);
                    setTargetBranchId(bId);
                    const qty = editingVariant.branch_inventory?.find(b => b.branch_id === bId)?.stock_quantity || 0;
                    setNewStockQty(qty.toString());
                  }}
                  className="w-full mt-1 p-3 bg-slate-50 border rounded-xl font-bold text-sm outline-none"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.branch_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400">New Available Stock Quantity</label>
                <input 
                  type="number"
                  min="0"
                  value={newStockQty}
                  onChange={(e) => setNewStockQty(e.target.value)}
                  className="w-full mt-1 p-3 bg-slate-50 border rounded-xl font-black text-lg text-emerald-600 outline-none"
                  required
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingVariant(null)}
                  className="flex-1 p-3 text-slate-500 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 p-3 bg-[#007a43] text-white rounded-xl font-black text-xs uppercase"
                >
                  {updating ? "Saving..." : "Save Allocation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}