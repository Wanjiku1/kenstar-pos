"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { supabase } from "@/lib/supabase";
import { 
  ShoppingCart, X, Plus, Trash2, Search, ArrowLeft, User,
  Box, Printer, Ruler, Clock, 
  ShieldCheck, Layers, ClipboardList, AlertTriangle, Truck, Package, Image as ImageIcon, CheckCircle2, RotateCcw, Store, ShoppingBag, Loader2, ArrowRightLeft, Download, ScanBarcode, DollarSign, ShieldAlert, PackagePlus
} from "lucide-react";
import { toast } from 'sonner';
import { printReceipt } from "@/lib/printService";
import { runWithFreshSession } from "@/lib/supabaseWithRetry";
import { QuickStockInModal } from "@/components/pos/QuickStockInModal";

export default function KenstarPOS() {
  // Navigation / Workspace Tabs
  const [activeTab, setActiveTab] = useState<'pos' | 'orders' | 'stock' | 'refunds'>('pos');
  const [currentScreen, setCurrentScreen] = useState<'catalog' | 'checkout'>('catalog');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Quick Stock-In Modal State
  const [stockInModalOpen, setStockInModalOpen] = useState(false);
  const [selectedStockInItem, setSelectedStockInItem] = useState<any>(null);

  // Terminal Shop Configuration ('shop-315', 'stage', 'store-172')
  const [currentTerminalShop, setCurrentTerminalShop] = useState<string>('shop-315');

  // PWA Support State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  // Data State Arrays
  const [items, setItems] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [rawMaterials, setRawMaterials] = useState<any[]>([]);
  const [dbOrders, setDbOrders] = useState<any[]>([]);
  const [heldSales, setHeldSales] = useState<any[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);

  // Barcode / SKU Scanner
  const [barcodeInput, setBarcodeInput] = useState('');
  const scannerInputRef = useRef<HTMLInputElement>(null);

  // Cross-Branch Transfer State (Available to all Cashiers)
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [selectedTransferItem, setSelectedTransferItem] = useState<any>(null);
  const [transferFromBranch, setTransferFromBranch] = useState<string>('stage');
  const [transferQty, setTransferQty] = useState<number>(1);
  const [isTransferring, setIsTransferring] = useState(false);

  // Refund Management Engine
  const [allSalesForRefund, setAllSalesForRefund] = useState<any[]>([]);
  const [selectedSaleForRefund, setSelectedSaleForRefund] = useState<any>(null);
  const [refundReason, setRefundReason] = useState<string>('');
  const [managerIdToken, setManagerIdToken] = useState<string>('');
  const [isProcessingRefund, setIsProcessingRefund] = useState<boolean>(false);

  // Collection & Production Hub State
  const [collectionSearchInput, setCollectionSearchInput] = useState('');
  const [activeCollectionOrder, setActiveCollectionOrder] = useState<any>(null);
  const [finalPaymentMode, setFinalPaymentMode] = useState<'cash' | 'mpesa'>('cash');
  const [isCollecting, setIsCollecting] = useState(false);

  // Form Inputs & Cashier Matrix
  const [staffId, setStaffId] = useState('');
  const [staffRights, setStaffRights] = useState<any>(null);
  const [paymentMode, setPaymentMode] = useState<'cash' | 'mpesa' | 'split'>('cash');
  const [mpesaGatewayMode, setMpesaGatewayMode] = useState<'stk' | 'till_listener'>('stk');
  const [customerPhone, setCustomerPhone] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [splitCashAmount, setSplitCashAmount] = useState('');
  const [splitMpesaAmount, setSplitMpesaAmount] = useState('');
  const [discount, setDiscount] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pollingStatus, setPollingStatus] = useState<'idle' | 'waiting_stk' | 'listening_till'>('idle');
  const activeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Custom Fast Entry Row
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  // Sourcing & Material Check Filters
  const [materialSearchQuery, setMaterialSearchQuery] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [requiresProcurement, setRequiresProcurement] = useState(false);

  // Custom Material Creation Fallback
  const [isNewMaterialFallback, setIsNewMaterialFallback] = useState(false);
  const [fallbackMaterialName, setFallbackMaterialName] = useState('');

  // Visual Attachments & Specification Metrics
  const [materialImageFile, setMaterialImageFile] = useState<File | null>(null);
  const [materialImagePreview, setMaterialImagePreview] = useState<string | null>(null);
  const [productionDetails, setProductionDetails] = useState({
    measurements: '',
    customerContact: '',
    collectionDate: '',
    notes: ''
  });

  // --- GRANULAR RIGHTS EVALUATION & BRANCH SCOPING ---
  const isManagerOrAdmin = useMemo(() => {
    return ['founder', 'admin', 'manager', 'super-admin', 'executive'].includes(
      (staffRights?.Roles || staffRights?.role || '').toLowerCase()
    );
  }, [staffRights]);

  const assignedBranch = staffRights?.assigned_branch_id || staffRights?.branch_id || null;

  const canAccessPOS = !staffRights || staffRights.can_access_pos !== false || isManagerOrAdmin;
  const canTrackOrders = staffRights ? (staffRights.can_track_orders === true || isManagerOrAdmin) : true;
  const canAccessStock = staffRights ? (staffRights.can_access_inventory === true || isManagerOrAdmin) : true;

  // Derived Computation Variables
  const isCustomOrder = useMemo(() => cart.some(item => 
    item.products?.name?.includes('[C]') || item.item_name?.includes('[C]')
  ), [cart]);

  const subtotal = useMemo(() => cart.reduce((acc, i) => acc + (i.price * i.quantity), 0), [cart]);
  const total = useMemo(() => subtotal - discount, [subtotal, discount]);
  const totalCartCount = useMemo(() => cart.reduce((acc, i) => acc + i.quantity, 0), [cart]);

  const currentCashTendered = parseFloat(amountPaid) || 0;
  const specifiedDeposit = isCustomOrder ? (parseFloat(depositAmount) || total) : total;

  const balanceRemaining = isCustomOrder ? Math.max(0, total - specifiedDeposit) : 0;
  const changeDue = isCustomOrder 
    ? Math.max(0, currentCashTendered - specifiedDeposit) 
    : Math.max(0, currentCashTendered - total);

  const numericSplitCash = parseFloat(splitCashAmount) || 0;
  const numericSplitMpesa = parseFloat(splitMpesaAmount) || 0;
  const splitTotalPaid = numericSplitCash + numericSplitMpesa;
  const splitRemaining = Math.max(0, total - splitTotalPaid);

  const filteredMaterials = useMemo(() => {
    if (materialSearchQuery.trim() === "") return [];
    return rawMaterials.filter(m => m.name?.toLowerCase().includes(materialSearchQuery.toLowerCase()));
  }, [materialSearchQuery, rawMaterials]);

  const matchedMaterial = useMemo(() => rawMaterials.find(m => m.id === selectedMaterialId), [rawMaterials, selectedMaterialId]);

  // --- BRANCH INVENTORY HELPER FUNCTIONS ---
  const getNumericBranchId = useCallback((branchName: string | number): number => {
    if (typeof branchName === 'number') return branchName;
    const key = String(branchName).toLowerCase().trim();
    if (key.includes('315')) return 6;
    if (key.includes('stage')) return 7;
    if (key.includes('172')) return 8;
    const parsed = parseInt(key, 10);
    return isNaN(parsed) ? 1 : parsed;
  }, []);

  const getBranchStock = useCallback((item: any, branchName: string): number => {
    if (item.branch_inventory && Array.isArray(item.branch_inventory)) {
      const targetId = getNumericBranchId(branchName);
      const record = item.branch_inventory.find((inv: any) => inv.branch_id === targetId);
      if (record) return record.stock_quantity;
    }
    const isShop315 = branchName === 'shop-315' || branchName === '315';
    const isStage = branchName === 'stage' || branchName === 'Stage Outlet';
    if (isShop315) return item.stock_315 ?? item.stock_quantity ?? 0;
    if (isStage) return item.stock_stage ?? item.stock_quantity ?? 0;
    return item.stock_quantity ?? 0;
  }, [getNumericBranchId]);

  // Memoized Catalog Filter (Prevents typing lag across all devices)
  const memoizedCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(i => (i.products?.name || i.item_name || '').toLowerCase().includes(q));
  }, [items, search]);

  // --- PWA INSTALL PROMPT LISTENER (SW handled in layout.tsx) ---
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstallable(false);
      toast.success("POS Application installed successfully!");
    }
    setDeferredPrompt(null);
  };

  // Switch Branch with Access Enforcement
  const switchBranchContext = (targetBranch: string) => {
    if (staffRights && !isManagerOrAdmin) {
      if (assignedBranch && assignedBranch !== targetBranch) {
        toast.error(`Access Blocked: Your account is restricted to ${assignedBranch}.`);
        return;
      }
    }
    setCurrentTerminalShop(targetBranch);
    toast.success(`Switched active terminal context to: ${targetBranch}`);
  };

  // Fetch staff rights whenever cashier ID token changes
  useEffect(() => {
    if (!staffId) {
      setStaffRights(null);
      return;
    }
    const fetchStaffRights = async () => {
      const { data } = await supabase
        .from('staff')
        .select('*')
        .or(`"Employee Id".eq.${staffId},"Employee ID".eq.${staffId}`)
        .single();
      
      if (data) {
        setStaffRights(data);
        const userBranch = data.assigned_branch_id || data.branch_id;
        const userRole = (data.Roles || data.role || '').toLowerCase();
        const isManager = ['founder', 'admin', 'manager', 'super-admin', 'executive'].includes(userRole);

        if (userBranch && !isManager && currentTerminalShop !== userBranch) {
          setCurrentTerminalShop(userBranch);
          toast.warning(`Role Scoping Active: Context locked to primary branch (${userBranch}).`);
        }
      }
    };
    fetchStaffRights();
  }, [staffId, currentTerminalShop]);

  const loadData = useCallback(async () => {
    setIsLoadingCatalog(true);
    try {
      const { data: prods } = await supabase
        .from('product_variants')
        .select('*, products(name, category), branch_inventory(branch_id, stock_quantity)');
      const { data: raw } = await supabase.from('raw_materials').select('*').order('name', { ascending: true });
      if (prods) setItems(prods);
      if (raw) setRawMaterials(raw);
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    const { data: salesOrders, error } = await supabase
      .from('sales')
      .select('*')
      .eq('is_custom_order', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error loading custom orders:", error.message);
      return;
    }

    if (salesOrders) {
      const { data: tasks } = await supabase.from('production_tasks').select('*');
      
      const mergedOrders = salesOrders.map(order => {
        const matchingTask = tasks?.filter(t => t.sale_item_id === order.id || t.branch_id === order.branch_id) || [];
        return {
          ...order,
          production_tasks: matchingTask
        };
      });

      const activeBranchNumericId = getNumericBranchId(currentTerminalShop);
      const filtered = mergedOrders.filter(o => 
        o.branch_id === activeBranchNumericId || 
        o.shop === currentTerminalShop || 
        !o.branch_id ||
        !currentTerminalShop
      );

      setDbOrders(filtered.length > 0 ? filtered : mergedOrders);
    }
  }, [currentTerminalShop, getNumericBranchId]);

  const loadSalesForRefunds = useCallback(async () => {
    const { data } = await supabase
      .from('sales')
      .select('*, sale_items(*)')
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setAllSalesForRefund(data);
  }, []);

  useEffect(() => { 
    loadData(); 
    loadOrders();
    loadSalesForRefunds();

    const channel = supabase
      .channel(`pos-sync-${currentTerminalShop}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales' }, () => loadOrders())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'production_tasks' }, () => loadOrders())
      .subscribe();

    return () => { 
      if (activeIntervalRef.current) clearInterval(activeIntervalRef.current);
      supabase.removeChannel(channel);
    };
  }, [currentTerminalShop, loadData, loadOrders, loadSalesForRefunds]);

  // Live Workshop Status Resolver
  const getLiveOrderStatus = (order: any) => {
    if (order.collection_status === 'collected') return 'collected';

    if (order.production_tasks && order.production_tasks.length > 0) {
      const task = order.production_tasks[0];
      if (task.status === 'ready') return 'ready';
      if (task.status === 'stitching' || task.status === 'in_progress') return 'stitching';
      if (task.status === 'cutting') return 'cutting';
      if (task.status === 'awaiting_materials') return 'awaiting_materials';
    }

    return order.collection_status || 'to_collect';
  };

  // --- CROSS-BRANCH STOCK TRANSFER ---
  const handleExecuteInternalTransfer = async () => {
    if (!selectedTransferItem || transferQty <= 0) {
      return toast.error("Please select a valid item and transfer quantity.");
    }

    const sourceBranchId = getNumericBranchId(transferFromBranch);
    const destBranchId = getNumericBranchId(currentTerminalShop);

    if (sourceBranchId === destBranchId) {
      return toast.error("Source and destination branch locations cannot be identical.");
    }

    setIsTransferring(true);
    try {
      const { error: transferErr } = await runWithFreshSession(() =>
        supabase.from('stock_transfers').insert([{
          variant_id: selectedTransferItem.id,
          source_branch_id: sourceBranchId,
          destination_branch_id: destBranchId,
          quantity: Number(transferQty),
          transferred_by: staffId || 'CASHIER',
          status: 'completed'
        }])
      );

      if (transferErr) throw transferErr;

      const { error: rpcErr } = await runWithFreshSession(() =>
        supabase.rpc('execute_branch_stock_transfer', {
          p_variant_id: selectedTransferItem.id,
          p_from_branch: sourceBranchId,
          p_to_branch: destBranchId,
          p_qty: Number(transferQty)
        })
      );

      if (rpcErr) throw rpcErr;

      toast.success(`Transferred ${transferQty} pcs successfully!`);
      setTransferModalOpen(false);
      setSelectedTransferItem(null);
      setTransferQty(1);
      loadData();
    } catch (err: any) {
      toast.error(`Transfer failed: ${err.message}`);
    } finally {
      setIsTransferring(false);
    }
  };

  // --- DYNAMIC DATABASE-VERIFIED REFUND & CASHOUT ENGINE ---
  const handleProcessRefund = async () => {
    const cleanToken = managerIdToken.trim();
    if (!cleanToken) return toast.error("Please enter your Manager Staff ID token.");
    if (!selectedSaleForRefund) return toast.error("Please select a valid past transaction to process a refund.");
    if (!refundReason.trim()) return toast.error("Please specify an official reason for declining/refunding the transaction.");

    setIsProcessingRefund(true);
    try {
      const { data: staffRecord, error: staffErr } = await runWithFreshSession(() =>
        supabase
          .from('staff')
          .select('*')
          .or(`"Employee Id".ilike.${cleanToken},email.ilike.${cleanToken}`)
          .single()
      );

      if (staffErr || !staffRecord) {
        throw new Error(`Staff ID token "${cleanToken}" was not found in the database registry.`);
      }

      const roleName = (staffRecord["Roles"] || staffRecord.role || '').toLowerCase();
      const isRoleAuthorized = ['founder', 'admin', 'manager', 'super-admin', 'executive'].includes(roleName);
      const hasExplicitRefundRight = staffRecord.can_authorize_refunds === true;

      if (!isRoleAuthorized && !hasExplicitRefundRight) {
        throw new Error("ACCESS DENIED: Account lacks authorization to approve refunds. Enable the Refund flag in User Management.");
      }

      const activeBranchNumericId = getNumericBranchId(currentTerminalShop);

      const { error: saleErr } = await runWithFreshSession(() =>
        supabase
          .from('sales')
          .update({
            status: 'refunded',
            refund_reason: refundReason,
            refunded_by: cleanToken,
            refunded_at: new Date().toISOString()
          })
          .eq('id', selectedSaleForRefund.id)
      );

      if (saleErr) throw saleErr;

      await runWithFreshSession(() =>
        supabase.from('cashout_logs').insert([{
          sale_id: selectedSaleForRefund.id,
          amount: selectedSaleForRefund.total_amount,
          authorized_by: cleanToken,
          reason: refundReason,
          branch_id: activeBranchNumericId
        }])
      );

      toast.success(`Refund of KES ${selectedSaleForRefund.total_amount.toLocaleString()} authorized successfully by (${cleanToken}).`);
      setSelectedSaleForRefund(null);
      setRefundReason('');
      setManagerIdToken('');
      loadSalesForRefunds();
      loadData();
    } catch (err: any) {
      toast.error(`Refund failed: ${err.message}`);
    } finally {
      setIsProcessingRefund(false);
    }
  };

  const addToCart = useCallback((item: any) => {
    const availableStock = getBranchStock(item, currentTerminalShop);

    if (!item.products?.name?.includes('[C]') && availableStock <= 0) {
      setSelectedTransferItem(item);
      setTransferModalOpen(true);
      return toast.warning(`Out of stock at ${currentTerminalShop}! Use the Transfer prompt to bring stock from another branch.`);
    }

    setCart(prev => {
      const existingIndex = prev.findIndex(i => i.id === item.id);
      if (existingIndex > -1) {
        const newCart = [...prev];
        if (!item.products?.name?.includes('[C]') && newCart[existingIndex].quantity + 1 > availableStock) {
          toast.error(`Cannot add more than ${availableStock} pcs available at ${currentTerminalShop}`);
          return prev;
        }
        newCart[existingIndex].quantity += 1;
        return newCart;
      }
      return [...prev, { ...item, cartId: Date.now(), quantity: 1, price: item.price || item.unit_price || 0 }];
    });
  }, [currentTerminalShop, getBranchStock]);

  // --- BARCODE / SKU SCANNING HANDLER ---
  const handleBarcodeScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;

    const query = barcodeInput.trim().toLowerCase();
    const matched = items.find(i => 
      (i.sku && i.sku.toLowerCase() === query) ||
      (i.barcode && i.barcode.toLowerCase() === query) ||
      (i.products?.name && i.products.name.toLowerCase().includes(query))
    );

    if (matched) {
      addToCart(matched);
      toast.success(`Scanned: ${matched.products?.name || matched.sku}`);
      setBarcodeInput('');
    } else {
      toast.error(`No inventory match found for barcode/SKU: ${barcodeInput}`);
    }
  };

  const handleHoldSale = () => {
    if (cart.length === 0) return toast.error("Basket container is currently empty.");
    const holdPayload = {
      id: Date.now(),
      cart,
      discount,
      productionDetails,
      selectedMaterialId,
      requiresProcurement,
      isNewMaterialFallback,
      fallbackMaterialName,
      materialImagePreview,
      branch_id: currentTerminalShop,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setHeldSales(prev => [...prev, holdPayload]);
    setCart([]);
    setDiscount(0);
    setSelectedMaterialId('');
    setMaterialSearchQuery('');
    setRequiresProcurement(false);
    setIsNewMaterialFallback(false);
    setFallbackMaterialName('');
    setMaterialImageFile(null);
    setMaterialImagePreview(null);
    setMobileCartOpen(false);
    toast.success("Transaction successfully backed up to Hold memory");
  };

  const handleResumeSale = (basket: any) => {
    if (cart.length > 0) return toast.error("Please clear or hold your current live basket context first!");
    setCart(basket.cart);
    setDiscount(basket.discount);
    setProductionDetails(basket.productionDetails);
    setSelectedMaterialId(basket.selectedMaterialId || '');
    setRequiresProcurement(basket.requiresProcurement || false);
    setIsNewMaterialFallback(basket.isNewMaterialFallback || false);
    setFallbackMaterialName(basket.fallbackMaterialName || '');
    setMaterialImagePreview(basket.materialImagePreview || null);
    if (basket.branch_id) setCurrentTerminalShop(basket.branch_id);
    setHeldSales(prev => prev.filter(h => h.id !== basket.id));
    toast.success("Transaction successfully re-hydrated to screen");
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setMaterialImageFile(file);
      setMaterialImagePreview(URL.createObjectURL(file));
      toast.success("Design pattern image queued successfully");
    }
  };

  const finalizeTransaction = useCallback(async (confirmedSaleData: any) => {
    try {
      const activeBranchNumericId = getNumericBranchId(currentTerminalShop);
      const shopArg = (currentTerminalShop === 'shop-315' || currentTerminalShop === '315') ? '315' : 'Stage';

      const stockTasks = cart
        .filter(item => item.id && !String(item.id).startsWith('custom_') && !item.item_name?.includes('[C]'))
        .map(async (item) => {
          const currentQty = getBranchStock(item, currentTerminalShop);
          const newQty = Math.max(0, currentQty - item.quantity);

          await runWithFreshSession(() =>
            supabase
              .from('branch_inventory')
              .upsert({
                branch_id: activeBranchNumericId,
                variant_id: item.id,
                stock_quantity: newQty,
                updated_at: new Date().toISOString()
              }, { onConflict: 'branch_id,variant_id' })
          );

          await runWithFreshSession(() =>
            supabase.rpc('deduct_pos_sale_stock', {
              variant_id: item.id,
              qty: item.quantity,
              shop_name: shopArg
            })
          );
        });

      // Open receipt immediately without waiting on sequential DB stock loops
      printReceipt(confirmedSaleData, cart, total, staffId);
      toast.success(`POS Terminal Finished. Code: ${confirmedSaleData.payment_ref}`);

      setCart([]);
      setCurrentScreen('catalog');
      setMobileCartOpen(false);
      setAmountPaid('');
      setDepositAmount('');
      setSplitCashAmount('');
      setSplitMpesaAmount('');
      setDiscount(0);
      setCustomerPhone('');
      setSelectedMaterialId('');
      setMaterialSearchQuery('');
      setRequiresProcurement(false);
      setIsNewMaterialFallback(false);
      setFallbackMaterialName('');
      setMaterialImageFile(null);
      setMaterialImagePreview(null);
      setIsProcessing(false);
      setPollingStatus('idle');

      await Promise.all(stockTasks);
      loadData();
      loadOrders();
    } catch (e) {
      console.error(e);
      setIsProcessing(false);
    }
  }, [cart, currentTerminalShop, getBranchStock, getNumericBranchId, loadData, loadOrders, staffId, total]);

  const processSaleInDB = useCallback(async (paymentRef: string, method: 'cash' | 'mpesa' | 'split') => {
    if (!staffId) throw new Error("Cashier Staff Identity Token Configuration required");

    let uploadedImageUrl = null;
    if (materialImageFile) {
      const fileExt = materialImageFile.name.split('.').pop();
      const fileName = `${Date.now()}_custom_material.${fileExt}`;
      const { data: uploadData } = await runWithFreshSession(() =>
        supabase.storage.from('material_attachments').upload(fileName, materialImageFile)
      );
      if (uploadData) {
        const { data: urlData } = supabase.storage.from('material_attachments').getPublicUrl(fileName);
        uploadedImageUrl = urlData?.publicUrl;
      }
    }

    const combinedSpecs = {
      ...productionDetails,
      allocatedMaterial: isNewMaterialFallback ? `[NEW] ${fallbackMaterialName}` : (matchedMaterial ? matchedMaterial.name : 'None Specified'),
      allocatedMaterialId: isNewMaterialFallback ? 'NEW_SOURCED' : selectedMaterialId,
      procurementAlertSent: requiresProcurement,
      attachmentUrl: uploadedImageUrl,
      ...(method === 'split' ? { splitPayment: { cash: numericSplitCash, mpesa: numericSplitMpesa } } : {})
    };

    const activeBranchNumericId = getNumericBranchId(currentTerminalShop);

    const { data: sale, error: saleError } = await runWithFreshSession(() =>
      supabase.from('sales').insert([{
        payment_method: method,
        total_amount: total,
        deposit_amount: specifiedDeposit,
        balance_amount: balanceRemaining,
        payment_ref: method === 'split'
          ? `SPLIT(CASH:${numericSplitCash}|MPESA:${numericSplitMpesa})_${paymentRef}`
          : paymentRef,
        processed_by: staffId,
        shop: currentTerminalShop,
        branch_id: activeBranchNumericId,
        discount_amount: discount,
        original_total: subtotal,
        is_custom_order: isCustomOrder,
        collection_status: isCustomOrder ? 'to_collect' : 'ready',
        collection_date: productionDetails.collectionDate || null,
        production_specs: (isCustomOrder || method === 'split') ? JSON.stringify(combinedSpecs) : null
      }]).select().single()
    );

    if (saleError) throw saleError;

    for (const item of cart) {
      const itemName = item.products?.name || item.item_name || 'Item';
      const { data: sItem } = await runWithFreshSession(() =>
        supabase.from('sale_items').insert([{
          sale_id: sale.id,
          variant_id: String(item.id).startsWith('custom_') ? null : item.id,
          quantity: item.quantity,
          unit_price: item.price,
          item_name: itemName,
          branch_id: activeBranchNumericId
        }]).select().single()
      );

      if (sItem && itemName.includes('[C]')) {
        await runWithFreshSession(() =>
          supabase.from('production_tasks').insert([{
            sale_item_id: sItem.id,
            status: requiresProcurement ? 'awaiting_materials' : 'pending',
            department: 'workshop',
            branch_id: activeBranchNumericId,
            estimated_collection_date: productionDetails.collectionDate,
            measurements: { detail: productionDetails.measurements }
          }])
        );

        if (requiresProcurement) {
          await runWithFreshSession(() =>
            supabase.from('procurement_requests').insert([{
              material_id: isNewMaterialFallback ? null : matchedMaterial?.id,
              custom_material_name: isNewMaterialFallback ? fallbackMaterialName : null,
              requested_by: staffId,
              status: 'pending',
              branch_id: activeBranchNumericId,
              quantity_needed: 10, 
              notes: `Auto-generated procurement task. Customer line: ${productionDetails.customerContact}.`
            }])
          );
        }
      }
    }
    return sale;
  }, [
    staffId,
    materialImageFile,
    productionDetails,
    isNewMaterialFallback,
    fallbackMaterialName,
    matchedMaterial,
    selectedMaterialId,
    requiresProcurement,
    numericSplitCash,
    numericSplitMpesa,
    getNumericBranchId,
    currentTerminalShop,
    total,
    specifiedDeposit,
    balanceRemaining,
    discount,
    subtotal,
    isCustomOrder,
    cart
  ]);

  const handleCashSale = useCallback(async () => {
    if (!staffId) return toast.error("Please enter a valid cashier ID token");
    if (isCustomOrder && !productionDetails.collectionDate) return toast.error("Target delivery deadline tracking date is required");
    if (isCustomOrder && !selectedMaterialId && !isNewMaterialFallback) return toast.error("Please match a fabric or configure a missing raw log profile description");
    if (currentCashTendered <= 0) return toast.error("Please enter the cash amount tendered by the customer");
    if (isCustomOrder && currentCashTendered < specifiedDeposit) return toast.error("Tendered cash is less than the required deposit amount");
    if (!isCustomOrder && currentCashTendered < total) return toast.error("Insufficient hard cash provided");

    setIsProcessing(true);
    try {
      const sale = await processSaleInDB(`CASH_${Date.now()}`, 'cash');
      finalizeTransaction({ 
        ...sale, 
        deposit_amount: specifiedDeposit,
        amount_paid: currentCashTendered, 
        change: changeDue 
      });
    } catch (err: any) {
      setIsProcessing(false);
      toast.error(err.message);
    }
  }, [
    staffId,
    isCustomOrder,
    productionDetails.collectionDate,
    selectedMaterialId,
    isNewMaterialFallback,
    currentCashTendered,
    specifiedDeposit,
    total,
    processSaleInDB,
    finalizeTransaction,
    changeDue
  ]);

  const handleCancelGatewayPolling = () => {
    if (activeIntervalRef.current) {
      clearInterval(activeIntervalRef.current);
      activeIntervalRef.current = null;
    }
    setIsProcessing(false);
    setPollingStatus('idle');
    toast.error("M-Pesa validation monitoring stream disconnected successfully.");
  };

  const startPollingSTK = useCallback((saleId: string, checkoutID: string) => {
    if (activeIntervalRef.current) clearInterval(activeIntervalRef.current);
    const interval = setInterval(async () => {
      const { data: sale } = await runWithFreshSession(() =>
        supabase.from('sales').select('*').eq('id', saleId).single()
      );
      if (sale && sale.payment_ref !== checkoutID) {
        clearInterval(interval);
        activeIntervalRef.current = null;
        finalizeTransaction(sale); 
      }
    }, 3000);
    activeIntervalRef.current = interval;

    setTimeout(() => { 
      if (activeIntervalRef.current === interval) {
        clearInterval(interval);
        activeIntervalRef.current = null;
        setPollingStatus('idle'); 
        setIsProcessing(false);
      }
    }, 90000);
  }, [finalizeTransaction]);

  const triggerMpesaPush = useCallback(async () => {
    if (!staffId) return toast.error("Cashier Staff verification required");
    if (!customerPhone) return toast.error("Target payload transmission phone number is empty");
    if (isCustomOrder && !productionDetails.collectionDate) return toast.error("Target delivery deadline tracking date is required");
    if (isCustomOrder && !selectedMaterialId && !isNewMaterialFallback) return toast.error("Please match a fabric or configure a missing raw log profile description");

    if (paymentMode === 'split') {
      if (numericSplitCash <= 0 || numericSplitMpesa <= 0) {
        return toast.error("Enter both Cash and M-Pesa split amounts.");
      }
      if (splitTotalPaid < total) {
        return toast.error(`Split total (KES ${splitTotalPaid.toLocaleString()}) is less than sale total (KES ${total.toLocaleString()}).`);
      }
    }

    setIsProcessing(true);
    const toastId = toast.loading("Broadcasting prompt messaging stack to Safaricom endpoint...");
    try {
      const targetAmount = paymentMode === 'split' ? numericSplitMpesa : specifiedDeposit;
      const res = await fetch('/api/stkpush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          amount: Math.round(targetAmount), 
          phone: customerPhone.replace(/^0/, '254'), 
          branch_id: getNumericBranchId(currentTerminalShop) 
        })
      });
      const mpesaData = await res.json();

      if (mpesaData.ResponseCode === "0") {
        const sale = await processSaleInDB(
          mpesaData.CheckoutRequestID,
          paymentMode === 'split' ? 'split' : 'mpesa'
        );
        toast.success("STK push broadcast complete. Awaiting validation loop...", { id: toastId });
        setPollingStatus('waiting_stk');
        startPollingSTK(sale.id, mpesaData.CheckoutRequestID);
      } else {
        throw new Error(mpesaData.CustomerMessage);
      }
    } catch (e: any) {
      setIsProcessing(false);
      toast.error(e.message, { id: toastId });
    }
  }, [
    staffId,
    customerPhone,
    isCustomOrder,
    productionDetails.collectionDate,
    selectedMaterialId,
    isNewMaterialFallback,
    paymentMode,
    numericSplitCash,
    numericSplitMpesa,
    splitTotalPaid,
    total,
    specifiedDeposit,
    getNumericBranchId,
    currentTerminalShop,
    processSaleInDB,
    startPollingSTK
  ]);

  const startLiveTillListener = useCallback(async () => {
    if (!staffId) return toast.error("Operator token authentication required");
    if (isCustomOrder && !productionDetails.collectionDate) return toast.error("Target collection calendar date tracking is required");
    if (isCustomOrder && !selectedMaterialId && !isNewMaterialFallback) return toast.error("Please match a fabric or configure a missing raw log profile description");

    if (paymentMode === 'split') {
      if (numericSplitCash <= 0 || numericSplitMpesa <= 0) {
        return toast.error("Enter both Cash and M-Pesa split amounts.");
      }
      if (splitTotalPaid < total) {
        return toast.error(`Split total (KES ${splitTotalPaid.toLocaleString()}) is less than sale total (KES ${total.toLocaleString()}).`);
      }
    }

    const targetValue = paymentMode === 'split' ? numericSplitMpesa : specifiedDeposit;
    if (targetValue <= 0) return toast.error("Invalid transaction total value setup processing failed");

    setIsProcessing(true);
    setPollingStatus('listening_till');
    toast.info(`POS terminal listening for KES ${targetValue.toLocaleString()} payment received at Till...`);

    if (activeIntervalRef.current) clearInterval(activeIntervalRef.current);
    const interval = setInterval(async () => {
      const { data: receivedLogs } = await runWithFreshSession(() =>
        supabase
          .from('mpesa_received_payments')
          .select('*')
          .eq('amount', targetValue)
          .eq('is_matched', false)
          .order('created_at', { ascending: false })
          .limit(1)
      );

      if (receivedLogs && receivedLogs.length > 0) {
        const targetPaymentRow = receivedLogs[0];
        clearInterval(interval);
        activeIntervalRef.current = null;
        
        try {
          await runWithFreshSession(() =>
            supabase.from('mpesa_received_payments').update({ is_matched: true }).eq('id', targetPaymentRow.id)
          );
          const sale = await processSaleInDB(
            targetPaymentRow.mpesa_code,
            paymentMode === 'split' ? 'split' : 'mpesa'
          );
          finalizeTransaction(sale);
        } catch (e: any) {
          setIsProcessing(false);
          setPollingStatus('idle');
          toast.error(`Database tracking collision match failure: ${e.message}`);
        }
      }
    }, 4000);
    activeIntervalRef.current = interval;

    setTimeout(() => {
      if (activeIntervalRef.current === interval) {
        clearInterval(interval);
        activeIntervalRef.current = null;
        setPollingStatus('idle');
        setIsProcessing(false);
        toast.error("Till listener check window expired.");
      }
    }, 120000);
  }, [
    staffId,
    isCustomOrder,
    productionDetails.collectionDate,
    selectedMaterialId,
    isNewMaterialFallback,
    paymentMode,
    numericSplitCash,
    numericSplitMpesa,
    splitTotalPaid,
    total,
    specifiedDeposit,
    processSaleInDB,
    finalizeTransaction
  ]);

  const triggerSubmitFlow = useCallback(() => {
    if (pollingStatus !== 'idle') return; 
    if (paymentMode === 'cash') {
      handleCashSale();
    } else if (paymentMode === 'mpesa' && mpesaGatewayMode === 'stk') {
      triggerMpesaPush();
    } else if (paymentMode === 'mpesa' && mpesaGatewayMode === 'till_listener') {
      startLiveTillListener();
    } else if (paymentMode === 'split') {
      if (mpesaGatewayMode === 'stk') {
        triggerMpesaPush();
      } else {
        startLiveTillListener();
      }
    }
  }, [
    pollingStatus,
    paymentMode,
    mpesaGatewayMode,
    handleCashSale,
    triggerMpesaPush,
    startLiveTillListener
  ]);

  // Global Keyboard Listener for Checkout
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (currentScreen === 'checkout' && e.key === 'Enter') {
        e.preventDefault();
        triggerSubmitFlow();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentScreen, triggerSubmitFlow]);

  // Shared Basket Panel Content (used in desktop sidebar + mobile drawer)
  const renderBasketContent = () => (
    <>
      <div className="p-4 sm:p-6 flex-1 overflow-y-auto min-h-0">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-400">
            Basket ({currentTerminalShop})
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleHoldSale}
              disabled={cart.length === 0}
              className="text-[9px] font-black tracking-wider bg-orange-100 hover:bg-orange-200 text-orange-700 px-3 py-1.5 rounded-xl uppercase transition-all disabled:opacity-50"
            >
              Hold Sale
            </button>
            <button
              onClick={() => setMobileCartOpen(false)}
              className="lg:hidden p-1.5 bg-slate-100 rounded-xl text-slate-500"
              aria-label="Close basket"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs font-bold uppercase">
            Cart is empty
          </div>
        ) : (
          <div className="space-y-2.5">
            {cart.map(i => (
              <div key={i.cartId} className="flex justify-between items-center gap-2 bg-slate-50 p-3 sm:p-3.5 rounded-2xl border">
                <div className="min-w-0 flex-1 text-xs font-black uppercase truncate">
                  {i.quantity}x {i.products?.name || i.item_name}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs font-black text-slate-800">
                    KES {(i.price * i.quantity).toLocaleString()}
                  </span>
                  <button
                    onClick={() => setCart(prev => prev.filter(x => x.cartId !== i.cartId))}
                    className="text-slate-400 hover:text-red-500 p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-4 sm:p-6 bg-slate-50 border-t space-y-3 flex-shrink-0">
        <div className="flex justify-between items-center">
          <span className="text-[10px] font-black uppercase text-slate-400">Discount</span>
          <input
            className="w-24 bg-white border rounded-lg px-2 py-1 text-right font-black text-xs"
            type="number"
            value={discount}
            onChange={e => setDiscount(parseFloat(e.target.value) || 0)}
          />
        </div>
        <p className="text-xl sm:text-2xl font-black text-slate-900 text-right tracking-tight">
          KES {total.toLocaleString()}
        </p>
        <button
          onClick={() => {
            setMobileCartOpen(false);
            setCurrentScreen('checkout');
          }}
          disabled={cart.length === 0}
          className="w-full bg-slate-900 disabled:bg-slate-300 text-white py-3.5 sm:py-4 rounded-2xl font-black uppercase text-xs hover:bg-emerald-600 transition-all shadow-md"
        >
          Complete Sale
        </button>
      </div>
    </>
  );

  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen bg-slate-100 text-slate-900 font-sans lg:overflow-hidden">
      
      {/* Desktop Left Sidebar Rail (hidden on phones/tablets, compact on 15" laptops) */}
      <aside className="hidden lg:flex w-16 xl:w-20 bg-slate-900 flex-col items-center py-5 xl:py-8 gap-4 xl:gap-6 flex-shrink-0">
        <div className="flex flex-col gap-1 w-full px-1.5">
          <button
            onClick={() => switchBranchContext('shop-315')}
            className={`p-2 rounded-xl text-[8px] font-black uppercase flex flex-col items-center gap-1 ${
              currentTerminalShop === 'shop-315' || currentTerminalShop === '315' ? 'bg-[#007a43] text-white' : 'text-slate-400 hover:text-white'
            }`}
            title="Shop 315 Terminal"
          >
            <ShoppingBag size={14} /> 315
          </button>
          <button
            onClick={() => switchBranchContext('stage')}
            className={`p-2 rounded-xl text-[8px] font-black uppercase flex flex-col items-center gap-1 ${
              currentTerminalShop === 'stage' || currentTerminalShop === 'Stage Outlet' ? 'bg-[#007a43] text-white' : 'text-slate-400 hover:text-white'
            }`}
            title="Stage Outlet Terminal"
          >
            <Store size={14} /> Stage
          </button>
          <button
            onClick={() => switchBranchContext('store-172')}
            className={`p-2 rounded-xl text-[8px] font-black uppercase flex flex-col items-center gap-1 ${
              currentTerminalShop === 'store-172' ? 'bg-[#007a43] text-white' : 'text-slate-400 hover:text-white'
            }`}
            title="Store 172 Terminal"
          >
            <Package size={14} /> 172
          </button>
        </div>

        <div className="w-8 h-px bg-slate-800 my-1" />

        {canAccessPOS && (
          <button 
            onClick={() => { setActiveTab('pos'); setCurrentScreen('catalog'); }} 
            className={`p-2.5 xl:p-3 rounded-2xl transition-all ${activeTab === 'pos' ? 'bg-emerald-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
            title="POS Terminal"
          >
            <ShoppingCart size={22}/>
          </button>
        )}

        <button 
          onClick={() => setActiveTab('refunds')} 
          className={`p-2.5 xl:p-3 rounded-2xl transition-all ${activeTab === 'refunds' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
          title="Refunds & Returns Center"
        >
          <RotateCcw size={22}/>
        </button>

        {canTrackOrders && (
          <button 
            onClick={() => setActiveTab('orders')} 
            className={`p-2.5 xl:p-3 rounded-2xl transition-all ${activeTab === 'orders' ? 'bg-emerald-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
            title="Workshop Custom Orders"
          >
            <ClipboardList size={22}/>
          </button>
        )}

        {canAccessStock && (
          <button 
            onClick={() => setActiveTab('stock')} 
            className={`p-2.5 xl:p-3 rounded-2xl transition-all ${activeTab === 'stock' ? 'bg-emerald-500 text-white shadow-lg' : 'text-slate-500 hover:text-white'}`}
            title="Counter & Raw Material Stock"
          >
            <Box size={22}/>
          </button>
        )}
      </aside>

      <main className="flex-1 flex flex-col min-w-0 lg:overflow-hidden pb-20 lg:pb-0">
        
        {/* Responsive Top Header */}
        <header className="bg-white border-b px-4 sm:px-6 xl:px-10 py-3 lg:py-0 lg:h-16 xl:h-20 flex flex-wrap lg:flex-nowrap justify-between items-center gap-3 shadow-sm flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <h1 className="text-lg sm:text-xl font-black italic tracking-tighter whitespace-nowrap">
              KENSTAR <span className="text-emerald-600">OPS</span>
            </h1>

            {/* Mobile/Tablet Branch Selector */}
            <select
              value={currentTerminalShop}
              onChange={(e) => switchBranchContext(e.target.value)}
              className="lg:hidden bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black px-2.5 py-1 rounded-full uppercase outline-none"
            >
              <option value="shop-315">Shop 315</option>
              <option value="stage">Stage</option>
              <option value="store-172">Store 172</option>
            </select>

            <span className="hidden lg:inline-block bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black px-3 py-1 rounded-full uppercase whitespace-nowrap">
              Terminal: {currentTerminalShop}
            </span>
          </div>

          <div className="flex items-center gap-2 order-2 lg:order-3">
            {isInstallable && (
              <button 
                onClick={handleInstallApp}
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-emerald-600 text-white text-[10px] sm:text-xs font-black px-3 py-2 rounded-xl transition-all shadow-sm whitespace-nowrap"
              >
                <Download size={14}/> <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border">
               <ShieldCheck size={15} className="text-emerald-600 flex-shrink-0"/>
               <span className="text-[10px] sm:text-xs font-black tracking-wider truncate max-w-[110px] sm:max-w-none">
                 {staffId || "ACTIVE"}
               </span>
            </div>
          </div>

          {/* Fluid Search & Barcode Inputs (Never overflow 15" or phone widths) */}
          {activeTab === 'pos' && currentScreen === 'catalog' && (
            <div className="w-full lg:w-auto lg:flex-1 lg:max-w-xl flex items-center gap-2 order-3 lg:order-2 min-w-0">
              <form onSubmit={handleBarcodeScan} className="relative flex-1 min-w-0">
                <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                <input 
                  ref={scannerInputRef}
                  placeholder="Scan SKU / Barcode..." 
                  className="w-full bg-slate-100 rounded-xl pl-9 pr-3 py-2 outline-none font-medium text-xs border border-slate-200 focus:border-emerald-600 focus:bg-white" 
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)} 
                />
              </form>

              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                <input 
                  placeholder="Search catalog..." 
                  className="w-full bg-slate-100 rounded-xl pl-9 pr-3 py-2 outline-none font-medium text-xs border border-slate-200 focus:border-emerald-600 focus:bg-white" 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)} 
                />
              </div>
            </div>
          )}
        </header>

        {/* REFUNDS & CASHOUTS TAB */}
        {activeTab === 'refunds' && (
          <div className="flex-1 p-4 sm:p-6 xl:p-8 grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-y-auto">
            <div className="lg:col-span-2 bg-white p-4 sm:p-6 rounded-3xl border shadow-sm space-y-4 min-w-0">
              <div className="flex flex-wrap justify-between items-center gap-2 border-b pb-3">
                <h3 className="font-black text-xs sm:text-sm uppercase tracking-tight flex items-center gap-2 text-slate-800">
                  <RotateCcw className="text-amber-600" size={18}/> Recent Sales Transactions
                </h3>
                <span className="text-[11px] font-bold text-slate-400">Select order to initiate refund</span>
              </div>

              <div className="divide-y overflow-y-auto max-h-[500px]">
                {allSalesForRefund.map(s => (
                  <div 
                    key={s.id} 
                    onClick={() => setSelectedSaleForRefund(s)}
                    className={`p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all flex justify-between items-center gap-3 ${
                      selectedSaleForRefund?.id === s.id ? 'bg-amber-50 border border-amber-300' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-xs uppercase text-slate-900 truncate">{s.payment_ref}</span>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${s.status === 'refunded' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {s.status || 'completed'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 font-bold mt-1">
                        By: {s.processed_by} | {new Date(s.created_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-black text-xs sm:text-sm text-slate-900">KES {s.total_amount.toLocaleString()}</p>
                      <span className="text-[10px] font-bold text-slate-500 uppercase">{s.payment_method}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-3xl border shadow-sm space-y-5 h-fit">
              <div className="flex items-center gap-2 border-b pb-3">
                <ShieldAlert className="text-red-600" size={20}/>
                <h3 className="font-black text-xs sm:text-sm uppercase tracking-tight text-slate-800">Manager Authorization</h3>
              </div>

              {!isManagerOrAdmin && (
                <div className="p-3.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-2xl text-xs font-semibold">
                  Notice: Only managers or executives can execute refund payouts.
                </div>
              )}

              {selectedSaleForRefund ? (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-2xl border space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase">Selected Order</p>
                    <p className="font-black text-sm text-slate-800 break-all">{selectedSaleForRefund.payment_ref}</p>
                    <p className="text-xs font-black text-emerald-600">Total: KES {selectedSaleForRefund.total_amount.toLocaleString()}</p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Reason for Decline / Refund</label>
                    <textarea 
                      rows={3}
                      placeholder="e.g. Customer declined purchase after stock inspection..."
                      className="w-full bg-slate-50 border p-3 rounded-xl text-xs font-medium outline-none focus:border-slate-800"
                      value={refundReason}
                      onChange={e => setRefundReason(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Manager Staff ID Token</label>
                    <input 
                      type="text"
                      placeholder="Enter Staff ID (e.g. KU012)"
                      className="w-full bg-slate-50 border p-3 rounded-xl text-xs font-bold outline-none uppercase"
                      value={managerIdToken}
                      onChange={e => setManagerIdToken(e.target.value)}
                    />
                  </div>

                  <button
                    onClick={handleProcessRefund}
                    disabled={isProcessingRefund || selectedSaleForRefund.status === 'refunded'}
                    className="w-full bg-red-600 hover:bg-red-700 disabled:bg-slate-200 text-white font-black uppercase text-xs py-3.5 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    {isProcessingRefund ? <Loader2 className="animate-spin" size={16}/> : <DollarSign size={16}/>}
                    {selectedSaleForRefund.status === 'refunded' ? 'Already Refunded' : 'Authorize & Cashout Refund'}
                  </button>
                </div>
              ) : (
                <div className="py-12 text-center text-slate-400 text-xs font-bold uppercase">
                  Select a past sale record from the ledger to initiate a refund request.
                </div>
              )}
            </div>
          </div>
        )}

        {/* STOCK TAB */}
        {activeTab === 'stock' && canAccessStock && (
          <div className="flex-1 p-4 sm:p-6 xl:p-8 grid grid-cols-1 lg:grid-cols-2 gap-6 overflow-y-auto">
            <div className="bg-white p-4 sm:p-6 rounded-3xl border shadow-sm flex flex-col min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b pb-3">
                <div className="flex items-center gap-2">
                  <Package className="text-emerald-600" size={20}/>
                  <h3 className="font-black text-xs sm:text-sm uppercase tracking-tight">
                    Counter Stock ({currentTerminalShop})
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => { setSelectedStockInItem(null); setStockInModalOpen(true); }}
                    className="flex items-center gap-1 text-[10px] font-black uppercase bg-emerald-600 text-white px-3 py-1.5 rounded-xl hover:bg-emerald-700 transition-all"
                  >
                    <PackagePlus size={12}/> Stock In
                  </button>

                  <button 
                    onClick={() => setTransferModalOpen(true)}
                    className="flex items-center gap-1 text-[10px] font-black uppercase bg-slate-900 text-white px-3 py-1.5 rounded-xl hover:bg-emerald-600 transition-all"
                  >
                    <ArrowRightLeft size={12}/> Branch Transfer
                  </button>
                </div>
              </div>

              <div className="divide-y overflow-y-auto flex-1">
                {items.map(item => {
                  const shopStock = getBranchStock(item, currentTerminalShop);
                  const stock315 = getBranchStock(item, 'shop-315');
                  const stockStage = getBranchStock(item, 'stage');
                  const stock172 = getBranchStock(item, 'store-172');

                  return (
                    <div key={item.id} className="py-3 flex justify-between items-center gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-black uppercase text-xs text-slate-800 truncate">{item.products?.name}</p>
                        <p className="text-[10px] text-slate-400 font-bold">SKU: {item.sku || 'N/A'} | SZ: {item.size || 'STD'}</p>
                        <div className="flex flex-wrap gap-1.5 text-[9px] font-bold text-slate-500 mt-0.5">
                          <span>315: {stock315}</span> | <span>Stage: {stockStage}</span> | <span>172: {stock172}</span>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-2 sm:gap-3 flex-shrink-0">
                        <div>
                          <p className="font-black text-xs sm:text-sm text-slate-900">KES {(item.price || 0).toLocaleString()}</p>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded ${shopStock <= 0 ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                            {shopStock} units
                          </span>
                        </div>
                        <button 
                          onClick={() => { setSelectedStockInItem(item); setStockInModalOpen(true); }}
                          className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs"
                          title="Quick Stock In for this Item"
                        >
                          <PackagePlus size={14}/>
                        </button>
                        <button 
                          onClick={() => { setSelectedTransferItem(item); setTransferModalOpen(true); }}
                          className="p-2 bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-700 rounded-lg text-xs"
                          title="Transfer Stock from Other Branch"
                        >
                          <ArrowRightLeft size={14}/>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-3xl border shadow-sm flex flex-col min-w-0">
              <div className="flex items-center gap-2 mb-4 border-b pb-3">
                <Layers className="text-blue-600" size={20}/>
                <h3 className="font-black text-xs sm:text-sm uppercase tracking-tight">Workshop Raw Materials Registry</h3>
              </div>
              <div className="divide-y overflow-y-auto flex-1">
                {rawMaterials.map(mat => (
                  <div key={mat.id} className="py-3 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-black uppercase text-xs text-slate-700 truncate">{mat.name}</p>
                      <p className="text-[10px] text-slate-400 font-semibold">Cost/unit: KES {mat.cost_per_unit}</p>
                    </div>
                    <span className={`text-xs font-black px-3 py-1 rounded-lg flex-shrink-0 ${parseFloat(mat.current_stock) <= 0 ? 'bg-red-100 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                      {mat.current_stock} {mat.unit || 'meters'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ORDERS & COLLECTION HUB TAB */}
        {activeTab === 'orders' && canTrackOrders && (
          <div className="flex-1 p-4 sm:p-6 xl:p-8 space-y-5 overflow-y-auto">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 sm:p-6 rounded-3xl border shadow-sm">
              <div>
                <h2 className="text-sm sm:text-lg font-black uppercase tracking-tight text-slate-800">
                  Workshop Production & Custom Collection ({currentTerminalShop})
                </h2>
                <p className="text-xs font-semibold text-slate-400">
                  Track stage progress, update production steps, and process balance collections.
                </p>
              </div>

              <div className="relative w-full md:w-72">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                <input 
                  placeholder="Search Receipt Ref or Phone..." 
                  className="w-full bg-slate-50 border p-2.5 pl-10 rounded-xl text-xs font-bold outline-none focus:border-emerald-600"
                  value={collectionSearchInput}
                  onChange={e => setCollectionSearchInput(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl border shadow-sm overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[780px]">
                  <thead className="bg-slate-50 border-b text-[10px] font-black uppercase text-slate-400">
                    <tr>
                      <th className="p-4 xl:p-6">Receipt Ref / Phone</th>
                      <th className="p-4 xl:p-6">Collection Date</th>
                      <th className="p-4 xl:p-6">Measurements & Fabric</th>
                      <th className="p-4 xl:p-6">Status</th>
                      <th className="p-4 xl:p-6">Balance / Total</th>
                      <th className="p-4 xl:p-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dbOrders
                      .filter(order => {
                        if (!collectionSearchInput.trim()) return true;
                        const q = collectionSearchInput.toLowerCase();
                        const specs = order.production_specs ? JSON.parse(order.production_specs) : {};
                        return (
                          order.payment_ref?.toLowerCase().includes(q) ||
                          specs.customerContact?.toLowerCase().includes(q)
                        );
                      })
                      .map(order => {
                        const specs = order.production_specs ? JSON.parse(order.production_specs) : {};
                        const liveStatus = getLiveOrderStatus(order);
                        const isCollected = liveStatus === 'collected';
                        const balanceDue = order.balance_amount || 0;

                        const getStatusBadge = (status: string) => {
                          switch (status) {
                            case 'collected':
                              return <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full font-black text-[10px] uppercase">Collected</span>;
                            case 'ready':
                              return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full font-black text-[10px] uppercase animate-pulse">Ready</span>;
                            case 'stitching':
                              return <span className="px-2.5 py-1 bg-blue-100 text-blue-800 rounded-full font-black text-[10px] uppercase">Stitching</span>;
                            case 'cutting':
                              return <span className="px-2.5 py-1 bg-purple-100 text-purple-800 rounded-full font-black text-[10px] uppercase">Cutting</span>;
                            case 'awaiting_materials':
                              return <span className="px-2.5 py-1 bg-red-100 text-red-800 rounded-full font-black text-[10px] uppercase">No Material</span>;
                            default:
                              return <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full font-black text-[10px] uppercase">Pending</span>;
                          }
                        };

                        return (
                          <tr key={order.id} className="hover:bg-slate-50/50 transition-all">
                            <td className="p-4 xl:p-6">
                              <p className="font-black text-xs text-slate-900 uppercase">{order.payment_ref}</p>
                              <p className="text-xs text-emerald-600 font-bold mt-1">{specs.customerContact || "No Phone"}</p>
                              <span className="text-[9px] font-bold text-slate-400 block mt-0.5">Staff: {order.processed_by || 'N/A'}</span>
                            </td>

                            <td className="p-4 xl:p-6 font-black text-xs text-slate-800 whitespace-nowrap">
                              {order.collection_date || "Not Set"}
                            </td>

                            <td className="p-4 xl:p-6">
                              <p className="font-bold text-slate-800 uppercase text-xs">{specs.measurements || "No specs"}</p>
                              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Fabric: {specs.allocatedMaterial || "None"}</p>
                            </td>

                            <td className="p-4 xl:p-6 whitespace-nowrap">
                              {getStatusBadge(liveStatus)}
                            </td>

                            <td className="p-4 xl:p-6 whitespace-nowrap">
                              <p className="font-black text-xs text-slate-900">Total: KES {order.total_amount?.toLocaleString()}</p>
                              <p className="text-[10px] font-bold text-slate-400">Dep: KES {(order.deposit_amount || 0).toLocaleString()}</p>
                              <p className={`text-xs font-black mt-0.5 ${balanceDue > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                                {balanceDue > 0 ? `Due: KES ${balanceDue.toLocaleString()}` : 'Fully Paid'}
                              </p>
                            </td>

                            <td className="p-4 xl:p-6 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                {!isCollected && (
                                  <select 
                                    className="bg-slate-100 border text-[10px] font-black uppercase p-2 rounded-xl outline-none"
                                    value={order.collection_status || 'to_collect'}
                                    onChange={async (e) => {
                                      const nextStatus = e.target.value;
                                      await runWithFreshSession(() =>
                                        supabase.from('sales').update({ collection_status: nextStatus }).eq('id', order.id)
                                      );
                                      if (order.production_tasks && order.production_tasks.length > 0) {
                                        await runWithFreshSession(() =>
                                          supabase.from('production_tasks').update({ status: nextStatus }).eq('id', order.production_tasks[0].id)
                                        );
                                      }
                                      toast.success(`Status updated to: ${nextStatus.toUpperCase()}`);
                                      loadOrders();
                                    }}
                                  >
                                    <option value="to_collect">Pending</option>
                                    <option value="cutting">Cutting</option>
                                    <option value="stitching">Stitching</option>
                                    <option value="ready">Ready</option>
                                  </select>
                                )}

                                {!isCollected ? (
                                  <button
                                    onClick={() => setActiveCollectionOrder(order)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-xl font-black text-[10px] uppercase inline-flex items-center gap-1 shadow-sm transition-all"
                                  >
                                    <CheckCircle2 size={12}/> Pickup
                                  </button>
                                ) : (
                                  <span className="text-[10px] font-black text-slate-400 uppercase">Dispatched</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {dbOrders.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-12 text-center text-slate-400 text-xs font-bold uppercase">
                          No active custom production logs logged for {currentTerminalShop}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* CATALOG / POS WORKSPACE */}
        {activeTab === 'pos' && canAccessPOS && currentScreen === 'catalog' && (
          <div className="flex-1 flex flex-col lg:flex-row p-3 sm:p-5 xl:p-6 gap-4 xl:gap-6 lg:overflow-hidden min-w-0">
            <div className="flex-1 flex flex-col gap-4 xl:gap-5 lg:overflow-hidden min-w-0">
              
              {/* Custom Fast Entry Row (Wraps cleanly on phones & 15" laptops) */}
              <div className="bg-white p-3 sm:p-4 rounded-2xl sm:rounded-3xl border shadow-sm flex flex-wrap sm:flex-nowrap gap-2.5 sm:gap-3 items-center flex-shrink-0">
                <div className="hidden sm:flex p-2 bg-emerald-50 text-emerald-600 rounded-lg flex-shrink-0">
                  <Ruler size={18}/>
                </div>
                <input 
                  placeholder="Custom Item (e.g., [C] Tailored Uniform Shirt)" 
                  className="w-full sm:flex-1 min-w-0 bg-slate-50 rounded-xl px-3.5 py-2.5 outline-none text-xs sm:text-sm font-semibold" 
                  value={customName} 
                  onChange={e => setCustomName(e.target.value)} 
                />
                <input 
                  placeholder="Price KES" 
                  className="flex-1 sm:flex-none sm:w-28 xl:w-36 bg-slate-50 rounded-xl px-3.5 py-2.5 outline-none text-xs sm:text-sm font-black text-emerald-600" 
                  type="number" 
                  value={customPrice} 
                  onChange={e => setCustomPrice(e.target.value)} 
                />
                <button 
                  onClick={() => {
                    if(!customName || !customPrice) return;
                    setCart(prev => [...prev, { cartId: Date.now(), item_name: customName.startsWith('[C]') ? customName : `[C] ${customName}`, price: parseFloat(customPrice), quantity: 1 }]);
                    setCustomName(''); setCustomPrice('');
                  }} 
                  className="bg-slate-900 hover:bg-emerald-600 text-white px-4 xl:px-6 py-2.5 rounded-xl font-black uppercase text-[10px] tracking-wider transition-all whitespace-nowrap flex-shrink-0"
                >
                  Add Design
                </button>
              </div>

              {heldSales.length > 0 && (
                <div className="bg-orange-50 border border-orange-100 p-3 sm:p-4 rounded-2xl flex flex-wrap gap-2 items-center flex-shrink-0">
                  <span className="text-[10px] font-black text-orange-800 uppercase flex items-center gap-1">
                    <Layers size={14}/> Saved ({heldSales.length}):
                  </span>
                  {heldSales.map(basket => (
                    <button key={basket.id} onClick={() => handleResumeSale(basket)} className="bg-white px-3 py-1.5 rounded-xl border border-orange-200 text-xs font-bold hover:border-orange-500 transition-all shadow-sm">
                      Basket @ {basket.timestamp}
                    </button>
                  ))}
                </div>
              )}

              {/* Responsive Product Grid: 1 col phone -> 2 cols tablet/15" laptop -> 3 cols large monitor */}
              {isLoadingCatalog ? (
                <div className="flex-1 bg-white rounded-3xl border flex items-center justify-center py-20">
                  <Loader2 className="animate-spin text-emerald-600" size={32}/>
                </div>
              ) : (
                <div className="bg-white rounded-2xl sm:rounded-3xl border shadow-sm flex-1 lg:overflow-y-auto p-3 sm:p-5 grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3 sm:gap-4 auto-rows-max">
                  {memoizedCatalog.map(item => {
                    const shopStock = getBranchStock(item, currentTerminalShop);
                    const stock315 = getBranchStock(item, 'shop-315');
                    const stockStage = getBranchStock(item, 'stage');
                    const stock172 = getBranchStock(item, 'store-172');
                    const isOutLocally = !item.products?.name?.includes('[C]') && shopStock <= 0;

                    return (
                      <div key={item.id} className="border rounded-2xl p-4 flex flex-col justify-between bg-white hover:border-slate-400 transition-all min-w-0">
                        <div>
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <h4 className="font-black text-xs uppercase text-slate-800 tracking-tight line-clamp-2">
                              {item.products?.name || item.item_name}
                            </h4>
                            <span className="bg-slate-100 text-[9px] font-black px-2 py-0.5 rounded text-slate-600 uppercase flex-shrink-0">
                              SZ {item.size || 'STD'}
                            </span>
                          </div>
                          <p className="text-sm sm:text-base font-black text-emerald-600 mb-2">
                            KES {(item.price || 0).toLocaleString()}
                          </p>
                          
                          <div className="flex flex-wrap items-center gap-1 text-[9px] font-bold text-slate-500 bg-slate-50 p-1.5 rounded-lg border mb-3">
                            <span>315: <b>{stock315}</b></span> | 
                            <span>Stage: <b>{stockStage}</b></span> | 
                            <span>172: <b>{stock172}</b></span>
                          </div>
                        </div>

                        <div className="flex justify-between items-center gap-2 pt-2.5 border-t">
                          <span className={`text-[10px] font-bold truncate ${isOutLocally ? 'text-red-500 font-black' : 'text-slate-400'}`}>
                            {isOutLocally ? 'Out locally' : `${currentTerminalShop}: ${shopStock} pcs`}
                          </span>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => { setSelectedStockInItem(item); setStockInModalOpen(true); }}
                              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 p-2 rounded-xl transition-all"
                              title="Add Stock for this Item"
                            >
                              <PackagePlus size={14}/>
                            </button>

                            {isOutLocally && (
                              <button 
                                type="button"
                                onClick={() => { setSelectedTransferItem(item); setTransferModalOpen(true); }}
                                className="bg-amber-100 hover:bg-amber-200 text-amber-800 p-2 rounded-xl transition-all"
                                title="Transfer Stock from another branch"
                              >
                                <ArrowRightLeft size={14}/>
                              </button>
                            )}

                            <button 
                              type="button"
                              onClick={() => addToCart(item)} 
                              className="bg-slate-900 text-white p-2 rounded-xl hover:bg-emerald-600 transition-colors"
                              title="Add to Basket"
                            >
                              <Plus size={14}/>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop Cart Panel (Compact 320px on 15" laptops, 380px on 2XL screens) */}
            <div className="hidden lg:flex w-80 xl:w-[360px] 2xl:w-[400px] bg-white border rounded-[2rem] shadow-xl flex-col overflow-hidden flex-shrink-0">
              {renderBasketContent()}
            </div>
          </div>
        )}

        {/* CHECKOUT SCREEN */}
        {activeTab === 'pos' && canAccessPOS && currentScreen === 'checkout' && (
          <div className="flex-1 bg-white overflow-y-auto p-4 sm:p-8 xl:p-12 space-y-6 sm:space-y-8">
             
             <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4 sm:pb-6">
                <button onClick={() => setCurrentScreen('catalog')} className="flex items-center gap-2 text-xs font-black uppercase text-slate-500 hover:text-slate-900 bg-slate-100 px-4 py-2.5 rounded-xl transition-all">
                   <ArrowLeft size={14}/> Back to Catalog
                </button>
                <div className="text-right">
                   <span className="text-[10px] font-black uppercase text-slate-400 block">Net Grand Total ({currentTerminalShop})</span>
                   <h2 className="text-2xl sm:text-3xl font-black text-emerald-600">KES {total.toLocaleString()}</h2>
                </div>
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 xl:gap-10 items-start">
                <div className="lg:col-span-2 space-y-6">
                   
                   <div className="bg-slate-900 p-5 sm:p-6 rounded-3xl text-white space-y-3 shadow-md">
                      <label className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">Verified Cashier Signature Identity Token</label>
                      <div className="flex items-center gap-3 bg-slate-800 rounded-xl px-4 py-1 border border-slate-700">
                        <User className="text-emerald-400 flex-shrink-0" size={18}/>
                        <input 
                          type="text"
                          placeholder="Enter Staff ID (e.g. KU012)"
                          className="bg-transparent text-white font-bold text-sm w-full outline-none py-2.5 uppercase"
                          value={staffId} 
                          onChange={e => setStaffId(e.target.value)} 
                        />
                      </div>
                   </div>

                   {isCustomOrder && (
                     <div className="p-5 sm:p-8 bg-slate-50 rounded-3xl border space-y-5">
                        <h3 className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-2 border-b pb-3">
                          <Ruler size={16} className="text-emerald-600"/> WORKSHOP CUSTOM CONFIG & SCHEDULING
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                           <div className="space-y-1">
                             <label className="text-[10px] font-black text-slate-500 uppercase">Customer Phone / Identification</label>
                             <input placeholder="07XXXXXXXX" className="w-full bg-white p-3 rounded-xl text-sm font-bold border outline-none focus:border-slate-900 shadow-sm" value={productionDetails.customerContact} onChange={e => setProductionDetails({...productionDetails, customerContact: e.target.value})} />
                           </div>
                           <div className="space-y-1">
                             <label className="text-[10px] font-black text-slate-500 uppercase">Measurements Structure</label>
                             <input placeholder="Enter specific dimensions..." className="w-full bg-white p-3 rounded-xl text-sm font-bold border outline-none focus:border-slate-900 shadow-sm" value={productionDetails.measurements} onChange={e => setProductionDetails({...productionDetails, measurements: e.target.value})} />
                           </div>
                        </div>

                        <div className="bg-white p-4 sm:p-5 rounded-2xl border space-y-3 shadow-sm">
                           <label className="text-[10px] font-black text-slate-500 uppercase block tracking-wider">Upload Reference Material / Blueprint Image</label>
                           <div className="flex flex-wrap items-center gap-4">
                              <label className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black uppercase text-[10px] px-4 py-3 rounded-xl cursor-pointer transition-all border border-dashed border-slate-300">
                                 <ImageIcon size={14}/> {materialImageFile ? 'Change Image File' : 'Choose Snapshot File'}
                                 <input type="file" accept="image/*" className="hidden" onChange={handleImageFileChange} />
                              </label>
                              {materialImagePreview && (
                                 <div className="relative w-16 h-16 rounded-xl border overflow-hidden bg-slate-100">
                                    <img src={materialImagePreview} className="w-full h-full object-cover" alt="Preview blueprint" />
                                    <button onClick={() => { setMaterialImageFile(null); setMaterialImagePreview(null); }} className="absolute top-0 right-0 bg-red-600 text-white p-0.5 rounded-bl"><X size={10}/></button>
                                 </div>
                              )}
                           </div>
                        </div>

                        <div className="space-y-3 bg-white p-4 sm:p-5 rounded-2xl border shadow-sm">
                           <div className="flex flex-wrap justify-between items-center gap-2">
                              <label className="text-[10px] font-black text-slate-600 uppercase tracking-tight block">Material Search Lookup Console</label>
                              <button type="button" onClick={() => {
                                 setIsNewMaterialFallback(!isNewMaterialFallback);
                                 setSelectedMaterialId('');
                              }} className="text-[10px] font-black text-blue-600 uppercase underline">
                                 {isNewMaterialFallback ? 'Back to Database Lookup' : 'Enter Custom New Material'}
                              </button>
                           </div>

                           {!isNewMaterialFallback ? (
                              <div className="space-y-3">
                                 <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                    <input placeholder="Type to search fabric components..." className="w-full bg-slate-50 border p-3 pl-10 rounded-xl text-xs font-semibold outline-none focus:border-slate-800" value={materialSearchQuery} onChange={e => setMaterialSearchQuery(e.target.value)} />
                                 </div>

                                 {filteredMaterials.length > 0 && (
                                    <div className="border rounded-xl divide-y bg-slate-50/50 max-h-40 overflow-y-auto">
                                       {filteredMaterials.map(mat => (
                                          <div key={mat.id} onClick={() => {
                                             setSelectedMaterialId(mat.id);
                                             setMaterialSearchQuery(mat.name);
                                             setRequiresProcurement(parseFloat(mat.current_stock) <= 0);
                                          }} className={`p-3 text-xs flex justify-between items-center cursor-pointer hover:bg-emerald-50/40 transition-all ${selectedMaterialId === mat.id ? 'bg-emerald-50 font-bold' : ''}`}>
                                             <span className="uppercase font-black text-slate-700">{mat.name}</span>
                                             <span className={`text-[11px] font-black ${parseFloat(mat.current_stock) <= 0 ? 'text-red-600' : 'text-slate-500'}`}>{mat.current_stock} {mat.unit || 'meters'}</span>
                                          </div>
                                       ))}
                                    </div>
                                 )}
                              </div>
                           ) : (
                              <div className="space-y-2 p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                                 <label className="text-[10px] font-black text-blue-800 uppercase block">Specify New Material Profile Name</label>
                                 <input placeholder="e.g. Premium Heavyweight Maroon Wool Mix" className="w-full bg-white border p-3 rounded-xl text-xs font-bold outline-none" value={fallbackMaterialName} onChange={e => {
                                    setFallbackMaterialName(e.target.value);
                                    setRequiresProcurement(true);
                                 }} />
                              </div>
                           )}
                        </div>

                        {requiresProcurement && (
                          <div className="p-4 sm:p-5 rounded-2xl border bg-red-50 border-red-200 flex flex-col gap-3">
                             <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                                <span className="font-bold uppercase text-red-700 flex items-center gap-1"><AlertTriangle size={14}/> LOGISTICS ALERT:</span>
                                <span className="font-black px-2 py-0.5 rounded uppercase bg-red-100 text-red-700">MATERIAL MISSING</span>
                             </div>
                             <div className="pt-2 border-t border-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <p className="text-[11px] text-red-800 font-medium">Manufacturing fabric unavailable. Append request to procurement?</p>
                                <span className="bg-red-600 text-white px-3 py-2 rounded-xl text-[10px] font-black uppercase inline-flex items-center gap-1.5 w-fit">
                                   <Truck size={12}/> AUTO-ROUTED
                                </span>
                             </div>
                          </div>
                        )}

                        <div className="space-y-2 bg-white p-4 sm:p-5 rounded-2xl border shadow-sm">
                           <label className="text-[10px] font-black text-slate-400 uppercase block">COLLECTION DATE TARGET TIME-LINE</label>
                           <input type="date" className="w-full bg-slate-50 p-3 rounded-xl font-bold text-sm border outline-none" value={productionDetails.collectionDate} onChange={e => setProductionDetails({...productionDetails, collectionDate: e.target.value})} />
                        </div>
                     </div>
                   )}
                </div>

                <div className="space-y-6">
                   <div className="p-5 sm:p-6 bg-slate-50 rounded-3xl border space-y-4 shadow-sm">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Tender System Selector</label>
                      <div className="flex bg-slate-200 p-1 rounded-xl">
                        <button onClick={() => setPaymentMode('cash')} className={`flex-1 py-2.5 rounded-lg text-[10px] font-black uppercase transition-all ${paymentMode === 'cash' ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-400'}`}>Cash</button>
                        <button onClick={() => setPaymentMode('mpesa')} className={`flex-1 py-2.5 rounded-lg text-[10px] font-black uppercase transition-all ${paymentMode === 'mpesa' ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-400'}`}>M-Pesa</button>
                        <button
                          onClick={() => {
                            setPaymentMode('split');
                            setSplitCashAmount('');
                            setSplitMpesaAmount(String(total));
                          }}
                          className={`flex-1 py-2.5 rounded-lg text-[10px] font-black uppercase transition-all ${paymentMode === 'split' ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-400'}`}
                        >
                          Split
                        </button>
                      </div>

                      {paymentMode === 'split' ? (
                        <div className="space-y-4 pt-2">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Cash Portion (KES)</label>
                              <input
                                type="number"
                                placeholder="200"
                                className="w-full bg-white p-3 rounded-xl font-black text-base text-center border outline-none focus:border-emerald-600"
                                value={splitCashAmount}
                                onChange={e => {
                                  const cashVal = e.target.value;
                                  setSplitCashAmount(cashVal);
                                  const num = parseFloat(cashVal) || 0;
                                  setSplitMpesaAmount(String(Math.max(0, total - num)));
                                }}
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">M-Pesa Portion (KES)</label>
                              <input
                                type="number"
                                placeholder="600"
                                className="w-full bg-white p-3 rounded-xl font-black text-base text-center border outline-none focus:border-emerald-600"
                                value={splitMpesaAmount}
                                onChange={e => setSplitMpesaAmount(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="bg-slate-900 text-white p-3.5 rounded-xl flex justify-between items-center text-xs font-black">
                            <span className="text-slate-400 uppercase text-[10px]">Split Remaining</span>
                            <span className={splitRemaining > 0 ? 'text-red-400' : 'text-emerald-400'}>
                              KES {splitRemaining.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex gap-2 bg-slate-200/60 p-1 rounded-lg">
                            <button onClick={() => setMpesaGatewayMode('stk')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${mpesaGatewayMode === 'stk' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>STK Push</button>
                            <button onClick={() => setMpesaGatewayMode('till_listener')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${mpesaGatewayMode === 'till_listener' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Till Listener</button>
                          </div>

                          {mpesaGatewayMode === 'stk' ? (
                            <div className="space-y-3">
                              {pollingStatus === 'waiting_stk' ? (
                                <div className="p-5 bg-amber-50 rounded-2xl border border-amber-200 text-center space-y-4">
                                  <p className="font-black text-amber-800 text-[10px] tracking-widest uppercase animate-pulse">Awaiting Client PIN validation...</p>
                                  <button onClick={handleCancelGatewayPolling} className="w-full bg-red-100 hover:bg-red-200 text-red-700 text-[10px] font-black uppercase py-2 rounded-xl flex items-center justify-center gap-1 transition-all">
                                    <RotateCcw size={12}/> Cancel & Retry
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <input placeholder="Phone Line (07XXXXXXXX)" className="w-full bg-white p-3.5 rounded-xl font-black text-center text-base border outline-none focus:border-slate-900" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
                                  <button
                                    onClick={triggerMpesaPush}
                                    disabled={isProcessing || splitRemaining > 0}
                                    className="w-full bg-emerald-600 disabled:bg-slate-300 text-white py-3.5 rounded-xl font-black uppercase text-xs shadow-md tracking-wider"
                                  >
                                    Send KES {numericSplitMpesa.toLocaleString()} STK Push [Enter]
                                  </button>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {pollingStatus === 'listening_till' ? (
                                <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-4">
                                  <div className="flex justify-center text-emerald-600"><Clock className="animate-spin" size={24}/></div>
                                  <p className="font-black text-emerald-800 text-[10px] tracking-wider uppercase">Listening to Till Payments...</p>
                                  <p className="text-[11px] font-bold text-slate-500">Ask client to pay KES {numericSplitMpesa.toLocaleString()} to Till.</p>
                                  <button onClick={handleCancelGatewayPolling} className="w-full bg-red-100 hover:bg-red-200 text-red-700 text-[10px] font-black uppercase py-2 rounded-xl flex items-center justify-center gap-1 transition-all">
                                    <RotateCcw size={12}/> Abort Listener
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={startLiveTillListener}
                                  disabled={isProcessing || splitRemaining > 0}
                                  className="w-full bg-slate-900 disabled:bg-slate-300 hover:bg-emerald-600 text-white py-3.5 rounded-xl font-black uppercase text-xs shadow-md tracking-wider flex items-center justify-center gap-2 transition-all"
                                >
                                  <CheckCircle2 size={14}/> Listen for KES {numericSplitMpesa.toLocaleString()} Till [Enter]
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : paymentMode === 'mpesa' ? (
                         <div className="space-y-4 pt-2">
                            <div className="flex gap-2 bg-slate-200/60 p-1 rounded-lg">
                               <button onClick={() => setMpesaGatewayMode('stk')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${mpesaGatewayMode === 'stk' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>STK Push</button>
                               <button onClick={() => setMpesaGatewayMode('till_listener')} className={`flex-1 py-1.5 text-[9px] font-black uppercase rounded ${mpesaGatewayMode === 'till_listener' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Till Listener</button>
                            </div>

                            {mpesaGatewayMode === 'stk' ? (
                               <div className="space-y-3">
                                  {pollingStatus === 'waiting_stk' ? (
                                     <div className="p-5 bg-amber-50 rounded-2xl border border-amber-200 text-center space-y-4">
                                        <p className="font-black text-amber-800 text-[10px] tracking-widest uppercase animate-pulse">Awaiting Client PIN validation...</p>
                                        <button onClick={handleCancelGatewayPolling} className="w-full bg-red-100 hover:bg-red-200 text-red-700 text-[10px] font-black uppercase py-2 rounded-xl flex items-center justify-center gap-1 transition-all">
                                           <RotateCcw size={12}/> Cancel & Retry
                                        </button>
                                     </div>
                                  ) : (
                                     <>
                                        {isCustomOrder && (
                                           <div className="space-y-1">
                                              <label className="text-[10px] font-black text-slate-400 uppercase">Deposit Value Collected</label>
                                              <input placeholder="Deposit Price KES" className="w-full bg-white p-3 rounded-xl font-black text-center text-sm border outline-none" type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} />
                                           </div>
                                        )}
                                        <input placeholder="Phone Line (07XXXXXXXX)" className="w-full bg-white p-3.5 rounded-xl font-black text-center text-base border outline-none focus:border-slate-900" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
                                        <button onClick={triggerMpesaPush} className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-black uppercase text-xs shadow-md tracking-wider">Send STK Push [Enter]</button>
                                     </>
                                  )}
                               </div>
                            ) : (
                               <div className="space-y-3">
                                  {isCustomOrder && (
                                     <div className="space-y-1">
                                        <label className="text-[10px] font-black text-slate-400 uppercase">Deposit Value Collected</label>
                                        <input placeholder="Deposit Amount Value KES" className="w-full bg-white p-3 rounded-xl font-black text-center text-sm border outline-none" type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} />
                                     </div>
                                  )}

                                  {pollingStatus === 'listening_till' ? (
                                     <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-4">
                                        <div className="flex justify-center text-emerald-600"><Clock className="animate-spin" size={24}/></div>
                                        <p className="font-black text-emerald-800 text-[10px] tracking-wider uppercase">Listening to Till Payments...</p>
                                        <p className="text-[11px] font-bold text-slate-500">Ask client to pay KES {specifiedDeposit} to Till.</p>
                                        <button onClick={handleCancelGatewayPolling} className="w-full bg-red-100 hover:bg-red-200 text-red-700 text-[10px] font-black uppercase py-2 rounded-xl flex items-center justify-center gap-1 transition-all">
                                           <RotateCcw size={12}/> Abort Listener
                                        </button>
                                     </div>
                                  ) : (
                                     <div className="space-y-2">
                                        <div className="p-3.5 bg-blue-50 text-blue-900 border border-blue-100 rounded-xl text-center">
                                           <p className="text-xs font-medium">System hooks live updates and automatically matches transaction.</p>
                                        </div>
                                        <button onClick={startLiveTillListener} className="w-full bg-slate-900 hover:bg-emerald-600 text-white py-3.5 rounded-xl font-black uppercase text-xs shadow-md tracking-wider flex items-center justify-center gap-2 transition-all">
                                           <CheckCircle2 size={14}/> Start Till Listener [Enter]
                                        </button>
                                     </div>
                                  )}
                               </div>
                            )}
                         </div>
                      ) : (
                         <div className="space-y-4 pt-2">
                            {isCustomOrder && (
                               <div>
                                  <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Deposit Amount Required (KES)</label>
                                  <input placeholder="e.g. 400" className="w-full bg-white p-3.5 rounded-xl font-black text-lg text-center border outline-none focus:border-emerald-600 text-slate-900" type="number" value={depositAmount} onChange={e => setDepositAmount(e.target.value)} />
                               </div>
                            )}
                            <div>
                               <label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Hard Cash Tendered (KES)</label>
                               <input placeholder="0.00" className="w-full bg-white p-3.5 rounded-xl font-black text-xl text-center border outline-none focus:border-emerald-600 text-slate-900" type="number" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} />
                            </div>
                            <div className="bg-slate-900 text-white p-4 rounded-xl space-y-1">
                               <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-400">
                                  <span>{isCustomOrder ? 'Balance Outstanding' : 'Change Due Back'}</span>
                                  <span>KES {(isCustomOrder ? balanceRemaining : changeDue).toLocaleString()}</span>
                               </div>
                               {isCustomOrder && (
                                  <div className="flex justify-between items-center text-xs font-black text-emerald-400 pt-1 border-t border-slate-800">
                                     <span>Change Due to Client:</span>
                                     <span>KES {changeDue.toLocaleString()}</span>
                                  </div>
                               )}
                            </div>
                         </div>
                      )}
                   </div>

                   {paymentMode === 'cash' && (
                      <button onClick={handleCashSale} disabled={isProcessing} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-black uppercase text-xs flex items-center justify-center gap-2 shadow-lg transition-all">
                         <Printer size={16}/> {isCustomOrder ? 'PRINT & FINISH [Enter]' : 'Complete Counter Sale [Enter]'}
                      </button>
                   )}
                </div>
             </div>
          </div>
        )}
      </main>

      {/* Mobile / Tablet Floating Cart Trigger Bar */}
      {activeTab === 'pos' && currentScreen === 'catalog' && (
        <div className="lg:hidden fixed bottom-16 left-3 right-3 z-30">
          <button
            onClick={() => setMobileCartOpen(true)}
            className="w-full bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center justify-between border border-slate-700"
          >
            <div className="flex items-center gap-2.5">
              <div className="bg-emerald-500 text-white text-xs font-black px-2.5 py-0.5 rounded-full">
                {totalCartCount}
              </div>
              <span className="text-xs font-black uppercase tracking-wider">View Basket</span>
            </div>
            <span className="text-sm font-black text-emerald-400">KES {total.toLocaleString()}</span>
          </button>
        </div>
      )}

      {/* Mobile / Tablet Slide-Over Basket Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md max-h-[85vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            {renderBasketContent()}
          </div>
        </div>
      )}

      {/* Mobile / Tablet Bottom Navigation Dock */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-14 bg-slate-900 border-t border-slate-800 flex items-center justify-around px-2 z-40">
        {canAccessPOS && (
          <button
            onClick={() => { setActiveTab('pos'); setCurrentScreen('catalog'); }}
            className={`flex flex-col items-center gap-0.5 text-[9px] font-black uppercase ${activeTab === 'pos' ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <ShoppingCart size={18} /> POS
          </button>
        )}
        <button
          onClick={() => setActiveTab('refunds')}
          className={`flex flex-col items-center gap-0.5 text-[9px] font-black uppercase ${activeTab === 'refunds' ? 'text-amber-400' : 'text-slate-400'}`}
        >
          <RotateCcw size={18} /> Refunds
        </button>
        {canTrackOrders && (
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex flex-col items-center gap-0.5 text-[9px] font-black uppercase ${activeTab === 'orders' ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <ClipboardList size={18} /> Orders
          </button>
        )}
        {canAccessStock && (
          <button
            onClick={() => setActiveTab('stock')}
            className={`flex flex-col items-center gap-0.5 text-[9px] font-black uppercase ${activeTab === 'stock' ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <Box size={18} /> Stock
          </button>
        )}
      </nav>

      {/* Modal for Quick Stock-In */}
      <QuickStockInModal
        isOpen={stockInModalOpen}
        onClose={() => { setStockInModalOpen(false); setSelectedStockInItem(null); }}
        items={items}
        initialItem={selectedStockInItem}
        branchId={getNumericBranchId(currentTerminalShop)}
        branchLabel={currentTerminalShop}
        getBranchStock={getBranchStock}
        staffId={staffId}
        onStockUpdated={loadData}
      />

      {/* Modal for Balance Clearance & Pickup Completion */}
      {activeCollectionOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h3 className="font-black text-sm uppercase text-slate-800 flex items-center gap-2">
                  <CheckCircle2 className="text-emerald-600" size={18}/>
                  Process Pickup & Clear Balance
                </h3>
                <p className="text-[10px] font-bold text-slate-400 mt-0.5">Order Ref: {activeCollectionOrder.payment_ref}</p>
              </div>
              <button onClick={() => setActiveCollectionOrder(null)} className="text-slate-400 hover:text-slate-800">
                <X size={18}/>
              </button>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-600">
                <span>Grand Total:</span>
                <span>KES {activeCollectionOrder.total_amount?.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-600">
                <span>Deposit Paid Previously:</span>
                <span>KES {(activeCollectionOrder.deposit_amount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-black text-sm text-red-600 pt-2 border-t">
                <span>Balance Due Now:</span>
                <span>KES {(activeCollectionOrder.balance_amount || 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Collection Payment Tender</label>
                <select 
                  className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
                  value={finalPaymentMode}
                  onChange={(e: any) => setFinalPaymentMode(e.target.value)}
                >
                  <option value="cash">Hard Cash Payout</option>
                  <option value="mpesa">M-Pesa Direct Till / STK</option>
                </select>
              </div>

              <button
                onClick={async () => {
                  setIsCollecting(true);
                  try {
                    const { error } = await runWithFreshSession(() =>
                      supabase
                        .from('sales')
                        .update({
                          collection_status: 'collected',
                          balance_amount: 0
                        })
                        .eq('id', activeCollectionOrder.id)
                    );

                    if (error) throw error;

                    toast.success(`Order ${activeCollectionOrder.payment_ref} cleared and marked as collected!`);
                    setActiveCollectionOrder(null);
                    loadOrders();
                  } catch (err: any) {
                    toast.error(`Clearance failed: ${err.message}`);
                  } finally {
                    setIsCollecting(false);
                  }
                }}
                disabled={isCollecting}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase text-xs py-4 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
              >
                {isCollecting ? <Loader2 className="animate-spin" size={16}/> : <CheckCircle2 size={16}/>}
                Clear Balance & Complete Handover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal for Cross-Branch Stock Transfer */}
      {transferModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex justify-between items-center border-b pb-4">
              <h3 className="font-black text-sm uppercase text-slate-800 flex items-center gap-2">
                <ArrowRightLeft className="text-emerald-600" size={18}/>
                Cross-Branch Stock Transfer
              </h3>
              <button onClick={() => setTransferModalOpen(false)} className="text-slate-400 hover:text-slate-800">
                <X size={18}/>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Selected Item Variant</label>
                <select 
                  className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
                  value={selectedTransferItem?.id || ''}
                  onChange={(e) => {
                    const item = items.find(i => String(i.id) === e.target.value);
                    setSelectedTransferItem(item);
                  }}
                >
                  <option value="">-- Choose Item Variant --</option>
                  {items.map(i => (
                    <option key={i.id} value={i.id}>
                      {i.products?.name} ({i.size || 'STD'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Source Branch</label>
                  <select 
                    className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
                    value={transferFromBranch}
                    onChange={(e) => setTransferFromBranch(e.target.value)}
                  >
                    <option value="stage">Stage Outlet</option>
                    <option value="shop-315">Shop 315</option>
                    <option value="store-172">Store 172</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Destination Branch</label>
                  <input 
                    disabled 
                    className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border text-slate-500 uppercase"
                    value={currentTerminalShop}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Quantity to Transfer</label>
                <input 
                  type="number"
                  min={1}
                  className="w-full bg-slate-100 p-3 rounded-xl text-xs font-bold border outline-none"
                  value={transferQty}
                  onChange={(e) => setTransferQty(parseInt(e.target.value) || 1)}
                />
              </div>

              <button
                onClick={handleExecuteInternalTransfer}
                disabled={isTransferring}
                className="w-full bg-slate-900 hover:bg-emerald-600 text-white font-black uppercase text-xs py-4 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2"
              >
                {isTransferring ? <Loader2 className="animate-spin" size={16}/> : <ArrowRightLeft size={16}/>}
                Confirm Cross-Branch Stock Transfer
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
