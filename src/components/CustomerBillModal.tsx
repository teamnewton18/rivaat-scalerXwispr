import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LiveSettlementEvent } from '../types';
import { X, Printer, CheckCircle, Store, Share2, Receipt } from 'lucide-react';

interface CustomerBillModalProps {
  settlement: LiveSettlementEvent;
  onClose: () => void;
  autoPrint?: boolean;
  merchantScopeName?: string;
}

export const CustomerBillModal: React.FC<CustomerBillModalProps> = ({
  settlement,
  onClose,
  autoPrint = false,
  merchantScopeName,
}) => {
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const hasBillItems = settlement.shopBreakdowns.some(
    (shop) => shop.keptItems.length > 0 || shop.returnedItems.length > 0
  );
  const isLiveBagEstimate = settlement.orderId === 'TRIAL-BAG';

  useEffect(() => {
    if (!autoPrint || !hasBillItems) return;
    let timerId: number | undefined;
    const rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        window.print();
      }, 60);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [autoPrint, hasBillItems, settlement.orderId]);

  const handlePrintBill = () => {
    if (!hasBillItems) return;
    window.print();
  };

  const ownPayoutAmount = settlement.shopBreakdowns.reduce((sum, s) => sum + s.payoutAmount, 0);

  const handleShareReceipt = () => {
    const summaryLines = [
      merchantScopeName
        ? `Rivaat Shop Bill (${merchantScopeName}) — Order #${settlement.orderId}`
        : `Rivaat Digital Bill — Order #${settlement.orderId}`,
      `Customer: ${settlement.customerName}`,
      `Payment: ${settlement.paymentMethod}`,
      ...settlement.shopBreakdowns.map(
        (shop) => `• ${shop.shopName}: ₹${shop.shopBillAmount.toLocaleString('en-IN')}`
      ),
      merchantScopeName
        ? `Shop Total: ₹${settlement.totalAmount.toLocaleString('en-IN')} (92% Payout: ₹${ownPayoutAmount.toLocaleString('en-IN')})`
        : `Total Paid: ₹${settlement.totalAmount.toLocaleString('en-IN')}`,
    ].join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summaryLines).catch(() => {});
    }
    setCopiedReceipt(true);
    window.setTimeout(() => setCopiedReceipt(false), 2500);
  };

  const modalContent = (
    <div className="print-modal-reset fixed inset-0 z-[60] overflow-y-auto bg-black/75 backdrop-blur-md p-2 sm:p-6 flex items-end sm:items-center justify-center animate-fade-in">
      <div className="print-modal-reset relative w-full max-w-lg bg-[#FCF9F4] dark:bg-[#25211E] text-stone-900 dark:text-stone-100 rounded-t-3xl sm:rounded-3xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col border border-stone-200 dark:border-stone-800">
        
        {/* Header */}
        <div className="no-print p-4 sm:p-5 bg-stone-900 dark:bg-[#1D1916] border-b border-stone-800 text-stone-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-600/20 flex items-center justify-center text-amber-300">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-semibold text-amber-300">
                {merchantScopeName ? `Merchant Shop Copy · ${merchantScopeName}` : 'Official Digital Invoice'}
              </span>
              <h3 className="font-bold text-sm text-stone-100">Ready to Print or Save</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close invoice"
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-stone-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thermal / Digital Receipt Content */}
        <div className="print-modal-reset p-5 overflow-y-auto flex-1 space-y-4">
          
          <div className="no-print p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-950 dark:text-emerald-200">
            <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            <span>
                {merchantScopeName ? (
                  <>
                    <strong>Shop-Only Invoice:</strong> Showing items, totals &amp; 92% payout strictly for{' '}
                    <strong>{merchantScopeName}</strong>. Other boutiques are hidden.
                  </>
                ) : isLiveBagEstimate ? (
                  <>
                    <strong>Live Trial Bag Invoice:</strong> Updates automatically as you add or remove items in your bag. Pay ₹0 now — pay only for clothes you keep at your doorstep.
                  </>
                ) : (
                  <>
                    <strong>Instant Digital Receipt:</strong> Shared across the customer, delivery partner, and participating local boutiques.
                  </>
                )}
            </span>
          </div>

          {/* Printable Receipt Body */}
          <div className="printable-bill p-5 bg-stone-50 text-stone-900 rounded-2xl border-2 border-dashed border-stone-300 font-mono text-xs space-y-3">
            <div className="text-center border-b border-stone-300 pb-2">
              <h4 className="font-black text-sm text-stone-900">
                {merchantScopeName ? `${merchantScopeName.toUpperCase()} · RIVAAT` : 'RIVAAT TECHNOLOGIES'}
              </h4>
              <p className="text-[10px] text-stone-600">
                {merchantScopeName ? 'Merchant Settlement & Shop Copy Bill' : 'Hyperlocal Fashion Doorstep Trial & Buy'}
              </p>
              <p className="text-[10px] text-stone-600">INVOICE: #{settlement.orderId}-DIGITAL • GSTIN: 07AAACR9214L1Z3</p>
              <p className="text-[10px] text-stone-500">
                Date: {new Date(settlement.timestamp).toLocaleDateString('en-IN')}{' '}
                {new Date(settlement.timestamp).toLocaleTimeString('en-IN')}
              </p>
            </div>

            <div className="text-[11px] text-stone-800 space-y-0.5 border-b border-stone-300 pb-2">
              <p><strong>Customer:</strong> {settlement.customerName}</p>
              <p><strong>Payment Mode:</strong> {settlement.paymentMethod}</p>
              <p>
                <strong>Status:</strong>{' '}
                {isLiveBagEstimate ? 'Live Trial Bag Estimate (₹0 Advance)' : 'Verified by Doorstep Rider'}
              </p>
            </div>

            {!hasBillItems && (
              <div className="py-4 text-center text-xs text-stone-500 italic">
                No items in cart — add outfits to generate and print an invoice.
              </div>
            )}

            {/* Shop by Shop Section */}
            <div className="space-y-3 py-1">
              {settlement.shopBreakdowns.map((shop) => (
                <div key={shop.shopId} className="space-y-1">
                  <div className="bg-stone-200/80 p-1 font-bold text-[11px] text-stone-900 flex justify-between items-center">
                    <span className="flex items-center gap-1.5"><Store className="w-3.5 h-3.5 text-stone-700 inline" /> {shop.shopName.toUpperCase()}</span>
                    <span className="text-[10px] text-stone-600">({shop.shopArea})</span>
                  </div>

                  {shop.keptItems.length > 0 ? (
                    shop.keptItems.map((item, i) => (
                      <div key={item.id} className="flex justify-between text-[11px] text-stone-800 pl-2">
                        <span className="truncate max-w-[260px]">{i + 1}. {item.title} ({item.selectedSize})</span>
                        <span>₹{item.price.toLocaleString('en-IN')}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[10px] text-stone-500 italic pl-2">No items kept</p>
                  )}

                  {shop.returnedItems.length > 0 && (
                    <p className="text-[10px] text-stone-500 pl-2">
                      Returned at doorstep: {shop.returnedItems.length} item(s)
                    </p>
                  )}

                  <div className="text-right text-[10px] font-bold text-stone-700 pr-1">
                    Shop Subtotal: ₹{shop.shopBillAmount.toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-b border-stone-300 py-2 space-y-1 text-[11px]">
              <div className="flex justify-between font-bold text-sm text-stone-900 pt-1">
                <span>{merchantScopeName ? 'SHOP BILL TOTAL:' : 'TOTAL AMOUNT PAID:'}</span>
                <span className="text-emerald-700">₹{settlement.totalAmount.toLocaleString('en-IN')}</span>
              </div>
              {merchantScopeName && (
                <div className="flex justify-between text-[11px] font-bold text-emerald-800 pt-0.5">
                  <span>92% NET MERCHANT PAYOUT:</span>
                  <span>₹{ownPayoutAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
            </div>

            <div className="text-center pt-2 text-[10px] text-stone-600 leading-relaxed">
              *** LOCAL SHOPS REVIVED THROUGH YOUR PURCHASE ***
              <br />
              Save or print this copy for fabric warranty &amp; easy alterations at the stores!
            </div>
          </div>

          {/* Action buttons */}
          <div className="no-print flex gap-2 text-xs">
            <button
              type="button"
              onClick={handlePrintBill}
              disabled={!hasBillItems}
              className={`flex-1 py-2.5 rounded-xl font-semibold transition flex items-center justify-center gap-1.5 shadow-sm ${
                hasBillItems
                  ? 'bg-stone-900 dark:bg-amber-600 hover:bg-stone-800 dark:hover:bg-amber-700 text-stone-50'
                  : 'bg-stone-200 dark:bg-stone-800 text-stone-400 cursor-not-allowed'
              }`}
            >
              <Printer className="w-3.5 h-3.5" /> Print Bill
            </button>
            <button
              type="button"
              onClick={handleShareReceipt}
              className="flex-1 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" /> {copiedReceipt ? 'Receipt Copied ✓' : 'Copy Bill Summary'}
            </button>
          </div>

        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
