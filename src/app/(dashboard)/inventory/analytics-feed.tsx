"use client";

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Zap, 
  Flame, 
  Snowflake, 
  Store,
  DollarSign,
  PackageCheck
} from 'lucide-react';

interface AnalyticsFeedProps {
  items: any[];
  sales: any[];
  selectedBranchId: string;
}

export function AnalyticsFeed({ items, sales, selectedBranchId }: AnalyticsFeedProps) {

  // Aggregate analytics based on sales and inventory records
  const analytics = useMemo(() => {
    const itemSalesMap: Record<string, { qtySold: number; revenue: number }> = {};
    
    // Process Sales Data
    sales.forEach(sale => {
      // Filter by selected branch if active
      if (selectedBranchId !== "all" && sale.branch_id && sale.branch_id.toString() !== selectedBranchId) {
        return;
      }

      if (sale.sale_items && Array.isArray(sale.sale_items)) {
        sale.sale_items.forEach((item: any) => {
          const vId = item.variant_id || item.id;
          if (!itemSalesMap[vId]) {
            itemSalesMap[vId] = { qtySold: 0, revenue: 0 };
          }
          itemSalesMap[vId].qtySold += item.quantity || 1;
          itemSalesMap[vId].revenue += (item.unit_price || item.price || 0) * (item.quantity || 1);
        });
      }
    });

    // Map metrics to inventory items
    const enrichedItems = items.map(item => {
      const salesInfo = itemSalesMap[item.id] || { qtySold: 0, revenue: 0 };
      
      // Calculate branch-specific quantity
      let currentStock = 0;
      if (item.branch_inventory && item.branch_inventory.length > 0) {
        if (selectedBranchId !== "all") {
          const bRecord = item.branch_inventory.find((b: any) => b.branch_id === parseInt(selectedBranchId));
          currentStock = bRecord ? bRecord.stock_quantity : 0;
        } else {
          currentStock = item.branch_inventory.reduce((acc: number, curr: any) => acc + (curr.stock_quantity || 0), 0);
        }
      }

      const totalHandled = currentStock + salesInfo.qtySold;
      const sellThroughRate = totalHandled > 0 ? (salesInfo.qtySold / totalHandled) * 100 : 0;

      return {
        ...item,
        currentStock,
        qtySold: salesInfo.qtySold,
        revenue: salesInfo.revenue,
        sellThroughRate,
        isFastMoving: salesInfo.qtySold >= 15 || sellThroughRate > 50,
        isSlowMoving: salesInfo.qtySold <= 2 && currentStock > 10,
        isCriticalStock: currentStock <= 5 && currentStock > 0,
        isOutOfStock: currentStock === 0
      };
    });

    const fastMovers = enrichedItems.filter(i => i.isFastMoving).sort((a, b) => b.qtySold - a.qtySold);
    const slowMovers = enrichedItems.filter(i => i.isSlowMoving).sort((a, b) => b.currentStock - a.currentStock);
    const criticalStock = enrichedItems.filter(i => i.isCriticalStock || i.isOutOfStock).sort((a, b) => a.currentStock - b.currentStock);

    const totalValuation = enrichedItems.reduce((acc, i) => acc + (i.price * i.currentStock), 0);
    const totalUnitsInStock = enrichedItems.reduce((acc, i) => acc + i.currentStock, 0);

    return {
      enrichedItems,
      fastMovers,
      slowMovers,
      criticalStock,
      totalValuation,
      totalUnitsInStock
    };
  }, [items, sales, selectedBranchId]);

  return (
    <div className="space-y-6">
      
      {/* Top Velocity Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-slate-900 text-white border-none rounded-2xl shadow-md">
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Fast-Moving Items</p>
              <h3 className="text-2xl font-black text-amber-400 mt-0.5">{analytics.fastMovers.length} SKUs</h3>
              <p className="text-[10px] text-slate-400 font-bold mt-1">High demand & turnover</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Flame size={24} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm">
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Low Stock Warnings</p>
              <h3 className="text-2xl font-black text-red-600 mt-0.5">{analytics.criticalStock.length} SKUs</h3>
              <p className="text-[10px] text-slate-500 font-bold mt-1">Stock ≤ 5 units left</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center text-red-600">
              <AlertTriangle size={24} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm">
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Dead Stock / Slow Movers</p>
              <h3 className="text-2xl font-black text-blue-600 mt-0.5">{analytics.slowMovers.length} SKUs</h3>
              <p className="text-[10px] text-slate-500 font-bold mt-1">High stock, low sales</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Snowflake size={24} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white border border-slate-200 rounded-2xl shadow-sm">
          <CardContent className="p-5 flex justify-between items-center">
            <div>
              <p className="text-slate-400 text-[10px] font-black uppercase tracking-wider">Active Units in Store</p>
              <h3 className="text-2xl font-black text-[#007a43] mt-0.5">{analytics.totalUnitsInStock.toLocaleString()}</h3>
              <p className="text-[10px] text-slate-500 font-bold mt-1">KES {analytics.totalValuation.toLocaleString()}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-[#007a43]">
              <PackageCheck size={24} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Analytics Feeds Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* 1. Fast Movers Column */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <Flame className="text-amber-500" size={18} />
              <h3 className="font-black text-slate-900 text-sm uppercase">Fast Moving SKUs</h3>
            </div>
            <span className="text-[10px] font-black bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full">Top Performers</span>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {analytics.fastMovers.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold text-center py-8">No high-velocity sales detected yet.</p>
            ) : (
              analytics.fastMovers.map(item => (
                <div key={item.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="font-black text-xs text-slate-800 uppercase">{item.products?.name}</p>
                    <p className="text-[10px] text-slate-500 font-mono">SKU: {item.sku} | Size: {item.size}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[9px] font-black bg-emerald-100 text-[#007a43] px-1.5 py-0.5 rounded">
                        {item.qtySold} Units Sold
                      </span>
                      <span className="text-[9px] font-bold text-slate-500">
                        {item.sellThroughRate.toFixed(0)}% Sell-Through
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-slate-900">KES {item.revenue.toLocaleString()}</span>
                    <p className="text-[10px] text-slate-400 font-bold">{item.currentStock} remaining</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 2. Low Stock Alerts / Stock Out Risk Column */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-red-500" size={18} />
              <h3 className="font-black text-slate-900 text-sm uppercase">Critical / Low Stock</h3>
            </div>
            <span className="text-[10px] font-black bg-red-50 text-red-600 px-2 py-0.5 rounded-full">Restock Needed</span>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {analytics.criticalStock.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold text-center py-8">All branch stock levels are healthy.</p>
            ) : (
              analytics.criticalStock.map(item => (
                <div key={item.id} className="p-3 bg-red-50/50 rounded-2xl border border-red-100 flex items-center justify-between">
                  <div>
                    <p className="font-black text-xs text-slate-900 uppercase">{item.products?.name}</p>
                    <p className="text-[10px] text-slate-500 font-mono">SKU: {item.sku} | Size: {item.size}</p>
                    <p className="text-[10px] font-bold text-red-600 mt-1 uppercase">
                      {item.currentStock === 0 ? "Out of Stock" : `Only ${item.currentStock} Left in Stock`}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-[10px] font-black uppercase tracking-wider">
                      Reorder
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 3. Slow Moving / Dead Stock Column */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2">
              <Snowflake className="text-blue-500" size={18} />
              <h3 className="font-black text-slate-900 text-sm uppercase">Slow Moving SKUs</h3>
            </div>
            <span className="text-[10px] font-black bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">Capital Tied Up</span>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {analytics.slowMovers.length === 0 ? (
              <p className="text-xs text-slate-400 font-bold text-center py-8">No dead stock detected in inventory.</p>
            ) : (
              analytics.slowMovers.map(item => (
                <div key={item.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="font-black text-xs text-slate-800 uppercase">{item.products?.name}</p>
                    <p className="text-[10px] text-slate-500 font-mono">SKU: {item.sku} | Size: {item.size}</p>
                    <p className="text-[10px] font-bold text-slate-500 mt-1">
                      {item.qtySold} sold | {item.currentStock} idle units
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black text-slate-700">
                      KES {(item.price * item.currentStock).toLocaleString()}
                    </span>
                    <p className="text-[9px] text-blue-600 font-black uppercase mt-0.5">Transfer/Discount</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}