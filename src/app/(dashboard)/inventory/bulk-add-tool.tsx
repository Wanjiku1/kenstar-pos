"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { Zap, PackageCheck, Loader2, Store } from 'lucide-react';

const SIZE_GROUPS = {
  Shirts: ["XS", "S", "M", "L", "L (Youth)", "XL", "XXL", "Custom"],
  "Trousers/Shorts/Dresses/Sweaters": ["22", "24", "26", "28", "30", "32", "34", "36", "38", "40", "42"],
  Tshirts: ["60", "65", "70", "75", "80", "85", "90"],
  "Socks/Ties": ["S", "M", "L", "XL", "XXL", "Elastic", "Long", "Bowtie"]
};

export function BulkAddTool({ onSuccess }: { onSuccess: () => void }) {
  const [productName, setProductName] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<keyof typeof SIZE_GROUPS>("Shirts");
  
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [quantityType, setQuantityType] = useState<'singles' | 'dozen'>('singles'); 
  const [quantityValue, setQuantityValue] = useState('1'); 
  const [branches, setBranches] = useState<any[]>([]);
  const [targetBranchId, setTargetBranchId] = useState<number>(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.from('branches').select('*').order('id', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setBranches(data);
          setTargetBranchId(data[0].id);
        }
      });
  }, []);

  const handleGroupChange = (group: keyof typeof SIZE_GROUPS) => {
    setSelectedGroup(group);
    setSelectedSizes([]);
  };

  const handleSizeToggle = (size: string) => {
    setSelectedSizes(prev => 
      prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size]
    );
  };

  const handleBulkGenerate = async () => {
    if (!productName || !basePrice) return toast.error("Missing product details");
    if (selectedSizes.length === 0) return toast.error("Please select at least one size");

    setLoading(true);

    try {
      const multiplier = quantityType === 'dozen' ? 12 : 1;
      const finalQuantityPerSize = (parseInt(quantityValue) || 1) * multiplier;

      let { data: product, error: pError } = await supabase
        .from('products')
        .select('id')
        .eq('name', productName)
        .single();

      if (!product) {
        const { data: newProd, error: insertError } = await supabase
          .from('products')
          .insert([{ name: productName, category: 'Uniform' }])
          .select()
          .single();

        if (insertError) throw insertError;
        product = newProd;
      }

      // 1. Insert product variants
      const variantsToInsert = selectedSizes.map(size => {
        const generatedSku = `${productName.replace(/\s+/g, '').substring(0,4).toUpperCase()}-${size.replace(/\s+/g, '')}-${Math.floor(Math.random() * 1000)}`;
        return {
          product_id: product?.id,
          size: size,
          sku: generatedSku,
          barcode: generatedSku.replace(/-/g, ''), 
          price: parseFloat(basePrice)
        };
      });

      const { data: insertedVariants, error: vError } = await supabase
        .from('product_variants')
        .insert(variantsToInsert)
        .select();

      if (vError) throw vError;

      // 2. Allocate inventory to target branch
      if (insertedVariants && insertedVariants.length > 0) {
        const inventoryRecords = insertedVariants.map(v => ({
          branch_id: targetBranchId,
          variant_id: v.id,
          stock_quantity: finalQuantityPerSize
        }));

        const { error: invError } = await supabase
          .from('branch_inventory')
          .insert(inventoryRecords);

        if (invError) throw invError;
      }

      toast.success(`Generated ${insertedVariants.length} variants allocated to branch`);
      setProductName("");
      setBasePrice("");
      setSelectedSizes([]);
      setQuantityValue("1");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl border-2 border-dashed border-slate-200 h-full flex flex-col justify-between font-sans space-y-4">
      <div className="space-y-4">
        <h3 className="font-black flex items-center gap-2 text-slate-700 text-sm uppercase">
          <Zap className="text-amber-500" size={18} /> Kenstar Bulk Specifications
        </h3>

        {/* Target Branch Selector */}
        <div>
          <label className="text-[10px] font-black uppercase text-slate-400 ml-1 flex items-center gap-1">
            <Store size={12} /> Target Branch / Store
          </label>
          <select
            value={targetBranchId}
            onChange={(e) => setTargetBranchId(parseInt(e.target.value))}
            className="w-full mt-1 p-3 bg-slate-50 rounded-xl border font-bold text-xs uppercase"
          >
            {branches.map(b => (
              <option key={b.id} value={b.id}>{b.branch_name}</option>
            ))}
          </select>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-1">Uniform Item</label>
            <input 
              placeholder="e.g. Primary Boys Shorts"
              className="w-full mt-1 p-3 bg-slate-50 rounded-xl border font-bold text-sm outline-none"
              value={productName} 
              onChange={e => setProductName(e.target.value)}
            />
          </div>
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-1">Unit Selling Price</label>
            <input 
              type="number" 
              placeholder="Unit Price (KES)"
              className="w-full mt-1 p-3 bg-slate-50 rounded-xl border font-bold text-blue-600 text-sm outline-none"
              value={basePrice} 
              onChange={e => setBasePrice(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="text-[10px] font-black uppercase text-slate-400 ml-1">Category Line</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {Object.keys(SIZE_GROUPS).map((group) => (
              <button
                key={group}
                onClick={() => handleGroupChange(group as any)}
                className={`px-3 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                  selectedGroup === group ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                {group}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-[10px] font-black uppercase text-slate-400 ml-1 flex justify-between">
            <span>Choose Sizes to generate</span>
            {selectedSizes.length > 0 && <span className="text-[#007a43]">{selectedSizes.length} Selected</span>}
          </label>
          <div className="mt-1 bg-slate-50 p-3 rounded-2xl border flex flex-wrap gap-2 max-h-36 overflow-y-auto">
            {SIZE_GROUPS[selectedGroup].map(size => (
              <button
                key={size}
                onClick={() => handleSizeToggle(size)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase transition-all border ${
                  selectedSizes.includes(size) ? "bg-[#007a43] text-white border-[#007a43] shadow-sm" : "bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-1">Metric Type</label>
            <div className="grid grid-cols-2 mt-1 bg-slate-100 p-1 rounded-xl gap-2 items-center h-12">
              <button
                onClick={() => setQuantityType('singles')}
                className={`h-10 rounded-lg text-xs font-black uppercase transition-all ${
                  quantityType === 'singles' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                Single Units
              </button>
              <button
                onClick={() => setQuantityType('dozen')}
                className={`h-10 rounded-lg text-xs font-black uppercase flex items-center justify-center gap-1 transition-all ${
                  quantityType === 'dozen' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                <PackageCheck size={14} className={quantityType === 'dozen' ? "text-amber-500" : ""} /> Packet (x12)
              </button>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 ml-1">Load Count</label>
            <input 
              type="number" 
              min={1}
              className="w-full mt-1 p-3 bg-slate-50 rounded-xl border font-bold text-sm h-12"
              value={quantityValue} 
              onChange={e => setQuantityValue(e.target.value)}
            />
          </div>
        </div>
      </div>

      <button 
        onClick={handleBulkGenerate}
        disabled={loading || selectedSizes.length === 0}
        className="w-full mt-6 bg-[#007a43] hover:bg-[#005c32] text-white p-4 rounded-xl font-black transition-all shadow-lg active:scale-95 disabled:opacity-50 text-xs tracking-wide flex justify-center items-center gap-2"
      >
        {loading ? <Loader2 className="animate-spin" size={16} /> : "GENERATE CHOSEN SHIFT TO BRANCH"}
      </button>
    </div>
  );
}