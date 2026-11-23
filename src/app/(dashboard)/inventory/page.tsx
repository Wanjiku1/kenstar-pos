"use client";

import { useEffect, useState, useCallback, ComponentProps } from 'react';
import { supabase } from '@/lib/supabase';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Package, 
  Plus, 
  Loader2, 
  Search, 
  RefreshCw, 
  Layers, 
  TrendingUp,
  Store,
  BarChart3,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'; 
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RoleGate } from "@/components/auth/role-gate";

import { StockTable } from './stock-table';
import { InventoryStats } from './inventory-stats';
import { AccountingView } from './accounting-view';
import { AddProductModal } from './add-product-modal';
import { AnalyticsFeed } from './analytics-feed';

export type ProductVariant = ComponentProps<typeof StockTable>['items'][number];

export interface Branch {
  id: number;
  branch_name: string;
  is_main: boolean;
}

export interface SaleRecord {
  id: string;
  amount: number;
  created_at: string;
  status: string;
  payment_method?: string;
  branch_id?: number;
  sale_items?: any[];
}

const PAGE_SIZE = 50;

export default function InventoryPage() {
  const [items, setItems] = useState<ProductVariant[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const fetchInventoryData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const from = (currentPage - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      // 1. Build Query targeting full_inventory_view directly
      let viewQuery = supabase
        .from('full_inventory_view')
        .select(`
          *,
          branch_inventory (
            id,
            branch_id,
            stock_quantity,
            reorder_level,
            branches (
              branch_name
            )
          )
        `, { count: 'exact' })
        .order('id', { ascending: false })
        .range(from, to);

      // 2. Ultra-Fast View Search Across Flattened Columns
      if (searchQuery.trim()) {
        const q = searchQuery.trim();
        viewQuery = viewQuery.or(
          `sku.ilike.%${q}%,school_name.ilike.%${q}%,product_name.ilike.%${q}%,product_category.ilike.%${q}%`
        );
      }

      const [branchesRes, inventoryRes, salesRes] = await Promise.allSettled([
        supabase.from('branches').select('*').order('id', { ascending: true }),
        viewQuery,
        supabase
          .from('sales')
          .select('*, sale_items(*)')
          .order('created_at', { ascending: false })
          .limit(200)
      ]);

      if (branchesRes.status === 'fulfilled' && branchesRes.value.data) {
        setBranches(branchesRes.value.data as Branch[]);
      }

      if (inventoryRes.status === 'fulfilled' && inventoryRes.value) {
        const rawData = inventoryRes.value.data || [];
        
        // Map view columns into the nested shape expected by StockTable
        const formattedData = rawData.map((row: any) => ({
          ...row,
          products: {
            id: row.product_id,
            name: row.product_name,
            category: row.product_category
          }
        }));

        setItems(formattedData as ProductVariant[]);
        setTotalCount(inventoryRes.value.count || 0);
      }

      if (salesRes.status === 'fulfilled' && salesRes.value.data) {
        setSales(salesRes.value.data as SaleRecord[]);
      }

    } catch (error) {
      console.error("Critical Inventory Pipeline Error:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, currentPage]);

  // Reset to Page 1 on Search Query Change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Fetch Data on Page or Search Change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInventoryData();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchInventoryData]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <RoleGate allowedRoles={['founder', 'admin', 'manager']}>
      <div className="p-6 md:p-8 bg-[#f8fafc] min-h-screen space-y-8 relative z-10 font-sans">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center shadow-sm">
              <Package size={22} className="text-[#007a43]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black text-slate-900 tracking-tighter uppercase italic leading-none">
                  KENSTAR OPS
                </h1>
                <span className="px-2 py-0.5 bg-emerald-100 text-[#007a43] text-[9px] font-black rounded-full uppercase tracking-wider">
                  Multi-Branch Engine
                </span>
              </div>
              <p className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1.5 mt-1 tracking-wide">
                Dedicated Branch Inventory & Stock Distribution
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => fetchInventoryData(true)}
              disabled={refreshing || loading}
              className="h-11 w-11 rounded-xl border-slate-200 hover:bg-slate-100 text-slate-600 shadow-sm"
              title="Refresh Data"
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin text-[#007a43]" : ""} />
            </Button>

            <Button 
              onClick={() => setIsProductModalOpen(true)} 
              className="bg-[#007a43] hover:bg-[#006135] text-white rounded-xl font-black text-xs uppercase h-11 px-6 shadow-md transition-all flex items-center gap-2"
            >
              <Plus size={16} /> Add Product Variant
            </Button>
          </div>
        </header>

        {/* Real-time Inventory Analytics */}
        <InventoryStats items={items} selectedBranchId={selectedBranchId} />

        {/* Workspace */}
        <Tabs defaultValue="stock" className="w-full space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
            
            <TabsList className="bg-slate-100 p-1 h-auto rounded-xl border border-slate-200/60 flex-wrap sm:flex-nowrap">
              <TabsTrigger 
                value="stock" 
                className="px-5 py-2.5 rounded-lg font-black text-[11px] uppercase tracking-wider text-slate-600 data-[state=active]:bg-[#007a43] data-[state=active]:text-white transition-all flex items-center gap-2"
              >
                <Layers size={14} /> Stock Catalog
              </TabsTrigger>
              <TabsTrigger 
                value="analytics" 
                className="px-5 py-2.5 rounded-lg font-black text-[11px] uppercase tracking-wider text-slate-600 data-[state=active]:bg-[#007a43] data-[state=active]:text-white transition-all flex items-center gap-2"
              >
                <BarChart3 size={14} /> Stock Intelligence Feed
              </TabsTrigger>
              <TabsTrigger 
                value="accounting" 
                className="px-5 py-2.5 rounded-lg font-black text-[11px] uppercase tracking-wider text-slate-600 data-[state=active]:bg-[#007a43] data-[state=active]:text-white transition-all flex items-center gap-2"
              >
                <TrendingUp size={14} /> Sales & Valuation Ledger
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              {/* Branch Filter Dropdown */}
              <div className="relative w-full sm:w-52">
                <Store className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="w-full pl-9 pr-4 h-10 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black text-slate-700 uppercase outline-none focus:ring-2 focus:ring-[#007a43]"
                >
                  <option value="all">All Branches (Total)</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id.toString()}>
                      {b.branch_name} {b.is_main ? '(Main)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Filter Search */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <Input
                  type="text"
                  placeholder="Search SKU, name or category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-[#007a43] text-xs font-medium"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-28 flex flex-col items-center justify-center bg-white rounded-2xl border border-slate-200 shadow-sm">
              <Loader2 className="animate-spin text-[#007a43] mb-3" size={32} />
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Syncing Branch Inventories...</p>
            </div>
          ) : (
            <>
              <TabsContent value="stock" className="m-0 focus-visible:outline-none space-y-4">
                <StockTable 
                  items={items} 
                  branches={branches}
                  selectedBranchId={selectedBranchId}
                  onRefresh={() => fetchInventoryData(true)} 
                />

                {/* Server-Side Pagination Bar */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Showing <span className="text-slate-900 font-black">{items.length}</span> of <span className="text-slate-900 font-black">{totalCount}</span> variants
                  </p>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage === 1 || loading}
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      className="h-9 px-3 text-xs font-bold uppercase rounded-lg border-slate-200"
                    >
                      <ChevronLeft size={14} className="mr-1" /> Previous
                    </Button>

                    <span className="text-xs font-black text-slate-700 px-3 py-1.5 bg-slate-100 rounded-lg">
                      {currentPage} / {totalPages || 1}
                    </span>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages || loading}
                      onClick={() => setCurrentPage(p => p + 1)}
                      className="h-9 px-3 text-xs font-bold uppercase rounded-lg border-slate-200"
                    >
                      Next <ChevronRight size={14} className="ml-1" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="analytics" className="m-0 focus-visible:outline-none">
                <AnalyticsFeed 
                  items={items} 
                  sales={sales} 
                  selectedBranchId={selectedBranchId} 
                />
              </TabsContent>

              <TabsContent value="accounting" className="m-0 focus-visible:outline-none">
                <AccountingView salesData={sales} />
              </TabsContent>
            </>
          )}
        </Tabs>

        <AddProductModal 
          isOpen={isProductModalOpen} 
          onClose={() => setIsProductModalOpen(false)} 
          onSuccess={() => fetchInventoryData(true)} 
        />
      </div>
    </RoleGate>
  );
}