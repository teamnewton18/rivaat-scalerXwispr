import { LiveSettlementEvent, Shop, ShopSettlementSummary, TrialItem } from '../types';

interface BuildSettlementParams {
  orderId: string;
  customerName: string;
  paymentMethod: string;
  keptItems: TrialItem[];
  returnedItems?: TrialItem[];
  timestamp?: number;
}

/**
 * Builds a uniform multi-shop LiveSettlementEvent for digital display and printing.
 */
export function buildSettlementEventFromItems({
  orderId,
  customerName,
  paymentMethod,
  keptItems,
  returnedItems = [],
  timestamp = Date.now(),
}: BuildSettlementParams): LiveSettlementEvent {
  const shopMap: Record<string, ShopSettlementSummary> = {};

  const ensureShop = (item: TrialItem): ShopSettlementSummary => {
    const shopId = item.shopId || 'shop-default';
    if (!shopMap[shopId]) {
      shopMap[shopId] = {
        shopId,
        shopName: item.shopName || 'Local Partner Store',
        shopArea: item.shopArea || 'Delhi NCR',
        keptItems: [],
        returnedItems: [],
        shopBillAmount: 0,
        payoutAmount: 0,
      };
    }
    return shopMap[shopId];
  };

  keptItems.forEach((item) => {
    const entry = ensureShop(item);
    entry.keptItems.push(item);
    entry.shopBillAmount += item.price;
    entry.payoutAmount = Math.round(entry.shopBillAmount * 0.945);
  });

  returnedItems.forEach((item) => {
    const entry = ensureShop(item);
    entry.returnedItems.push(item);
  });

  const shopBreakdowns = Object.values(shopMap);
  const totalAmount = shopBreakdowns.reduce((sum, shop) => sum + shop.shopBillAmount, 0);

  return {
    orderId,
    customerName,
    totalAmount,
    paymentMethod,
    timestamp,
    shopBreakdowns,
  };
}

interface ShopLedgerBillLine {
  id: string;
  title: string;
  size: string;
  price: number;
  fabric?: string;
}

interface BuildShopLedgerParams {
  orderId: string;
  customerName: string;
  paymentMethod: string;
  shop: Shop;
  keptLines: ShopLedgerBillLine[];
  timestamp?: number;
}

/**
 * Creates a printable single-shop invoice payload from settled ledger entries.
 */
export function buildShopLedgerSettlement({
  orderId,
  customerName,
  paymentMethod,
  shop,
  keptLines,
  timestamp = Date.now(),
}: BuildShopLedgerParams): LiveSettlementEvent {
  const keptItems: TrialItem[] = keptLines.map((line) => ({
    id: line.id,
    shopId: shop.id,
    shopName: shop.name,
    shopArea: shop.marketArea,
    title: line.title,
    category: 'Sarees',
    price: line.price,
    originalPrice: line.price,
    fabric: line.fabric || 'Handcrafted Weave',
    colors: ['#1c1917'],
    sizes: [line.size],
    images: [shop.avatarImage],
    description: line.title,
    rating: shop.rating,
    inStock: true,
    trialAvailable: true,
    unitsSold: 1,
    totalSalesGenerated: line.price,
    fabricDetails: { weave: 'Handloom', care: 'Dry Clean', feel: 'Soft' },
    selectedSize: line.size,
    selectedColor: '#1c1917',
    trialDecision: 'keep',
  }));

  return buildSettlementEventFromItems({
    orderId,
    customerName,
    paymentMethod,
    keptItems,
    returnedItems: [],
    timestamp,
  });
}

/**
 * Isolates a multi-shop LiveSettlementEvent so a specific merchant ONLY sees
 * their own boutique's kept items, returned items, subtotal, and 94.5% payout.
 */
export function filterSettlementForShop(
  settlement: LiveSettlementEvent | null | undefined,
  shop: Shop
): LiveSettlementEvent | null {
  if (!settlement) return null;
  const ownBreakdown = settlement.shopBreakdowns.find((b) => b.shopId === shop.id);
  if (!ownBreakdown || (ownBreakdown.keptItems.length === 0 && ownBreakdown.shopBillAmount <= 0)) {
    return null;
  }
  return {
    orderId: settlement.orderId,
    customerName: settlement.customerName,
    paymentMethod: settlement.paymentMethod,
    timestamp: settlement.timestamp,
    totalAmount: ownBreakdown.shopBillAmount,
    shopBreakdowns: [ownBreakdown],
  };
}
