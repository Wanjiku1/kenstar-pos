export const printReceipt = (
  saleData: any,
  cart: any[],
  total: number,
  staffId: string = "Admin"
) => {
  if (typeof window === "undefined") return;

  const receiptWindow = window.open('', '_blank', 'width=400,height=800');
  if (!receiptWindow) {
    alert("Please allow pop-ups for this site to print receipts automatically.");
    return;
  }

  const logoUrl = "https://usuncgqfmawjsqwerala.supabase.co/storage/v1/object/public/assets/Kenstar%20uniform_prev_ui.png";
  const saleNumber = saleData.id ? `ID-${saleData.id.slice(0, 8)}` : `S${Date.now().toString().slice(-10)}`;
  
  const subTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalSavings = saleData.discount_amount || 0;
  const isCustom = saleData.is_custom_order;

  const amountPaid = 
    saleData.amount_paid !== undefined 
      ? Number(saleData.amount_paid) 
      : (saleData.deposit_amount !== undefined ? Number(saleData.deposit_amount) : total);

  const balanceRemaining = Number(saleData.balance_amount) || 0;
  const changeGiven = isCustom ? 0 : Math.max(0, amountPaid - total);
  const paymentRef = saleData.payment_ref || "N/A";

  let specs = { measurements: 'AS PER REQ', customerContact: 'N/A' };
  if (saleData.production_specs) {
    try {
      const parsed = typeof saleData.production_specs === 'string' 
        ? JSON.parse(saleData.production_specs) 
        : saleData.production_specs;
      specs = { ...specs, ...parsed };
    } catch (e) { 
      console.error("Specs parsing error", e); 
    }
  }

  const itemsHtml = cart.map(item => `
    <div class="item-row">
      <span class="item-name">${(item.products?.name || item.item_name || "ITEM").toUpperCase()}</span>
      <span class="item-amt">KES ${(item.price * item.quantity).toLocaleString()}</span>
    </div>
    <div class="item-sub">
      ${item.quantity} x KES ${item.price.toLocaleString()} ${item.size ? `[SZ: ${item.size}]` : ''}
    </div>
  `).join('');

  receiptWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: 80mm auto; margin: 0; }
          * { box-sizing: border-box; }
          html, body { margin: 0; padding: 0; }
          body { 
            /* Same look as the Windows Printer Test Page (Segoe UI) */
            font-family: 'Segoe UI', 'Segoe UI Variable', Tahoma, Arial, sans-serif; 
            width: 72mm; 
            padding: 2mm 3mm; 
            margin: 0 auto; 
            color: #000; 
            font-size: 13px;
            font-weight: 800;
            line-height: 1.35;
            /* Slight stroke makes text thicker and darker on thermal paper */
            -webkit-text-stroke: 0.35px #000;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            word-wrap: break-word;
            overflow-wrap: anywhere;
          }
          .center { text-align: center; }
          .hr { border-top: 2px dashed #000; margin: 7px 0; }
          .bold { font-weight: 900; }
          .flex-between { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-weight: 900; }
          .flex-between > span:last-child { text-align: right; white-space: nowrap; }

          /* Big logo */
          .logo-header { text-align: center; margin-bottom: 4px; padding-top: 2px; }
          .logo { 
            width: 100%; 
            max-width: 66mm;
            height: auto; 
            max-height: none;
            object-fit: contain; 
            margin: 0 auto 6px auto; 
            display: block;
          }
          /* Home of Quality now bold */
          .calligraphy { font-size: 15px; font-style: italic; font-weight: 900; margin-bottom: 3px; -webkit-text-stroke: 0.5px #000; }
          .shop-name { font-size: 20px; font-weight: 900; letter-spacing: 0; -webkit-text-stroke: 0.5px #000; }
          /* Shop locations bold and larger */
          .shop-line { font-size: 13px; font-weight: 900; }

          .title { font-size: 15px; font-weight: 900; }

          .production-box { border: 2px solid #000; padding: 6px; margin: 8px 0; font-size: 13px; font-weight: 900; }

          /* Items bold and very visible */
          .item-row { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; font-size: 14px; margin-top: 6px; font-weight: 900; }
          .item-name { flex: 1; }
          .item-amt { white-space: nowrap; text-align: right; }
          .item-sub { font-size: 13px; margin-bottom: 2px; color: #000; font-weight: 900; }

          .totals { font-size: 14px; font-weight: 900; }
          .total-row { font-size: 17px; font-weight: 900; margin: 4px 0; }
          .balance-row { color: #000; font-weight: 900; border: 2px solid #000; padding: 4px; margin-top: 4px; }
          .mpesa-box { border: 2px solid #000; padding: 5px; text-align: center; font-size: 13px; margin-top: 6px; font-weight: 900; }

          .meta { font-size: 12px; font-weight: 900; }
        </style>
      </head>
      <body>
        <!-- Header -->
        <div class="logo-header">
          <img src="${logoUrl}" class="logo" alt="Kenstar Logo" />
          <div class="calligraphy">Home of Quality</div>
          <div class="shop-name">KENSTAR UNIFORMS</div>
          <div class="shop-line">UMOJA 1 MARKET, STALL 315/314</div>
          <div class="shop-line">KENSTAR UNIFORMS STAGE SHOP, OPP COOPERATIVE BANK UMOJA</div>
          <div class="shop-line bold">TEL: 0722 876 112 / 0714 950 573</div>
        </div>

        <div class="hr"></div>
        <div class="center title">${isCustom ? 'PRODUCTION RECEIPT' : 'CASH SALE RECEIPT'}</div>
        <div class="hr"></div>

        ${isCustom ? `
        <div class="production-box">
          <div class="bold center" style="text-decoration: underline; margin-bottom: 4px;">CUSTOM ORDER DETAILS</div>
          <div><strong>CLIENT:</strong> ${specs.customerContact}</div>
          <div><strong>DUE DATE:</strong> ${saleData.collection_date || 'TBD'}</div>
          <div style="margin-top: 2px;"><strong>SPECS:</strong> ${specs.measurements}</div>
        </div>
        ` : ''}

        <div style="margin-bottom: 8px;">${itemsHtml}</div>
        <div class="hr"></div>
        
        <div class="totals">
          <div class="flex-between"><span>Sub Total</span><span>KES ${subTotal.toLocaleString()}</span></div>
          ${totalSavings > 0 ? `<div class="flex-between"><span>Discount</span><span>- KES ${totalSavings.toLocaleString()}</span></div>` : ''}
          <div class="flex-between total-row" style="border-top: 2px solid #000; padding-top: 4px;">
            <span>GRAND TOTAL</span><span>KES ${total.toLocaleString()}</span>
          </div>
          
          <div class="flex-between bold" style="margin-top: 4px;">
            <span>${isCustom ? 'DEPOSIT PAID' : 'AMOUNT PAID'} (${saleData.payment_method?.toUpperCase() || 'CASH'})</span>
            <span>KES ${amountPaid.toLocaleString()}</span>
          </div>

          ${balanceRemaining > 0 ? `
            <div class="flex-between balance-row">
              <span>BALANCE DUE</span><span>KES ${balanceRemaining.toLocaleString()}</span>
            </div>
          ` : `
            <div class="flex-between bold" style="margin-top: 3px;">
              <span>CHANGE GIVEN</span><span>KES ${changeGiven.toLocaleString()}</span>
            </div>
          `}

          ${saleData.payment_method === 'mpesa' ? `
            <div class="mpesa-box">
              MPESA REF CODE: ${paymentRef}
            </div>
          ` : ''}
        </div>

        <div class="hr" style="margin-top: 12px;"></div>
        <div class="flex-between meta">
          <span>${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString()}</span>
          <span>Cashier: ${staffId.toUpperCase()}</span>
        </div>

        <div class="center" style="margin-top: 12px;">
          <div class="meta" style="margin-bottom: 4px;">No: ${saleNumber}</div>
          <div class="bold" style="font-size: 14px;">Thank you for choosing Kenstar</div>
          <div style="font-size: 15px; font-weight: 900; margin-top: 3px; border-top: 2px solid #000; display: inline-block; padding-top: 2px;">KARIBU TENA</div>
        </div>

        <script>
          window.onload = function() { 
            window.print(); 
            setTimeout(() => { window.close(); }, 500); 
          };
        </script>
      </body>
    </html>
  `);
  receiptWindow.document.close();
};