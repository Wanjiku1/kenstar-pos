"use client";
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';

export function AddProductModal({ isOpen, onClose, onSuccess }: any) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Uniform");
  const [schoolName, setSchoolName] = useState("");
  const [color, setColor] = useState("");
  const [hasLogo, setHasLogo] = useState(false);
  const [sizes, setSizes] = useState(""); // Multi-size support e.g., "24, 26, 28"
  const [price, setPrice] = useState("");
  const [initialStock, setInitialStock] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const resetForm = () => {
    setName("");
    setCategory("Uniform");
    setSchoolName("");
    setColor("");
    setHasLogo(false);
    setSizes("");
    setPrice("");
    setInitialStock("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // 1. Parse sizes array
      const parsedSizes = sizes.split(',').map(s => s.trim()).filter(Boolean);
      
      if (parsedSizes.length === 0) {
        toast.error("Please enter at least one size");
        setLoading(false);
        return;
      }

      // 2. Format variants array matching DB schema types
      const variantsPayload = parsedSizes.map(size => ({
        size: size,
        price: parseFloat(price) || 0,
        stock: parseInt(initialStock) || 0
      }));

      // 3. Call database RPC
      const { error } = await supabase.rpc('quick_add_product', {
        p_product_name: name.trim(),
        p_category: category.trim(),
        p_school_name: schoolName.trim() || null,
        p_has_logo: hasLogo,
        p_color: color.trim() || null,
        p_variants: variantsPayload
      });

      if (error) throw error;

      toast.success(`Successfully added ${parsedSizes.length} variant(s) for "${name}"!`);
      resetForm();
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error("Database Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl overflow-y-auto max-h-[90vh]">
        <h2 className="text-2xl font-black mb-6 text-slate-900 tracking-tight">Add Uniform Product</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Full Product Name</label>
            <input 
              placeholder="e.g. Primary School Sweater" 
              className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold outline-none focus:border-slate-900"
              value={name} onChange={e => setName(e.target.value)} required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Category</label>
              <input 
                placeholder="Uniform, Knitwear, etc." 
                className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold outline-none focus:border-slate-900"
                value={category} onChange={e => setCategory(e.target.value)} required
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">School Name (Optional)</label>
              <input 
                placeholder="e.g. Green Cottage" 
                className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold outline-none focus:border-slate-900"
                value={schoolName} onChange={e => setSchoolName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Color (Optional)</label>
              <input 
                placeholder="Navy Blue, Maroon, etc." 
                className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold outline-none focus:border-slate-900"
                value={color} onChange={e => setColor(e.target.value)}
              />
            </div>
            <div className="flex items-center pt-5 pl-2">
              <label className="flex items-center gap-3 cursor-pointer text-xs font-black text-slate-700">
                <input 
                  type="checkbox" 
                  checked={hasLogo} 
                  onChange={e => setHasLogo(e.target.checked)}
                  className="w-5 h-5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Has Embroidered Logo
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Sizes (Comma-separated for bulk)</label>
            <input 
              placeholder="e.g. 24, 26, 28, 30 or S, M, L" 
              className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold outline-none focus:border-slate-900"
              value={sizes} onChange={e => setSizes(e.target.value)} required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Retail Price (KES)</label>
              <input 
                type="number" step="0.01" placeholder="0.00" 
                className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-black text-blue-600 text-xl outline-none focus:border-slate-900"
                value={price} onChange={e => setPrice(e.target.value)} required
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-400 uppercase ml-1">Initial Stock Per Size</label>
              <input 
                type="number" placeholder="0" 
                className="w-full p-4 bg-slate-50 border-2 border-slate-100 rounded-xl font-bold text-slate-900 outline-none focus:border-slate-900"
                value={initialStock} onChange={e => setInitialStock(e.target.value)}
              />
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <button 
              type="button" 
              onClick={() => { resetForm(); onClose(); }} 
              className="flex-1 p-4 font-bold text-slate-400 hover:text-slate-600 transition-colors"
            >
              Cancel
            </button>
            <button 
              type="submit" 
              disabled={loading}
              className="flex-1 p-4 bg-slate-900 text-white rounded-2xl font-black shadow-lg hover:bg-slate-800 active:scale-95 transition-all disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}