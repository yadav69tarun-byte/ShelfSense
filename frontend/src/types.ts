export type Page<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
};

export type DashboardSummary = {
  totalProducts: number;
  totalInventoryQuantity: number;
  totalInventoryItems: number;
  lowStockItems: number;
  activeListings: number;
  expiredListings: number;
  activeOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  completedOrders: number;
  totalSales: number;
  totalPurchases: number;
};

export type InventorySummary = {
  totalItems: number;
  totalQuantity: number;
  activeItems: number;
  lowStockItems: number;
  outOfStockItems: number;
};

export type ListingSummary = {
  activeListings: number;
  expiredListings: number;
  pausedListings: number;
  soldOutListings: number;
};

export type RecentOrder = {
  id: string;
  role: "BUYER" | "SELLER";
  counterpartyBusinessName: string;
  status: string;
  totalAmount: number;
  createdAt: string;
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  category: string;
  description?: string;
  unit: string;
  imageUrl?: string;
};

export type InventoryItem = {
  id: string;
  product: Product;
  quantity: number;
  unitPrice: number;
  batchNumber: string;
  expiryDate?: string;
  status: string;
};

export type Listing = {
  id: string;
  inventoryItemId: string;
  sellerBusinessId: string;
  sellerBusinessName: string;
  city?: string;
  product: Product;
  quantityAvailable: number;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  reason: string;
  imageUrl?: string;
  expiryDate?: string;
  status: string;
};

export type Order = {
  id: string;
  buyerBusinessId: string;
  buyerBusinessName: string;
  sellerBusinessId: string;
  sellerBusinessName: string;
  status: string;
  totalAmount: number;
  createdAt: string;
};

export type OrderDetail = Order & {
  items: {
    listingId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  history: {
    fromStatus: string | null;
    toStatus: string;
    actorBusinessId: string;
    note?: string;
    createdAt: string;
  }[];
};

export type BusinessProfile = {
  id: string;
  businessName: string;
  businessType: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  canBuy: boolean;
  canSell: boolean;
};
