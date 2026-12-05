import type {
  AuthSession,
  BusinessProfile,
  BusinessType,
  DashboardInventorySummary,
  DashboardListingSummary,
  DashboardRecentOrdersPage,
  DashboardSummary,
  InventoryItem,
  ListingStatus,
  OrderStatus,
  Product,
  PurchaseOrder,
  SurplusListing,
  UserAccount,
  UserRole,
  WorkspaceMode,
} from './types';

interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    businessId: string;
    business: {
      businessName: string;
      canBuy: boolean;
      canSell: boolean;
    };
  };
}

interface BusinessResponse {
  id: string;
  businessName: string;
  businessType: BusinessType;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  canBuy: boolean;
  canSell: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  business: {
    businessName: string;
    businessType: BusinessType;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    canBuy: boolean;
    canSell: boolean;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type AuthChange =
  | { type: 'refreshed'; accessToken: string }
  | { type: 'expired' };

type AuthChangeListener = (change: AuthChange) => void;

const authChangeListeners = new Set<AuthChangeListener>();
let accessToken: string | null = null;
let refreshRequest: Promise<AuthResponse> | null = null;

export function subscribeToAuthChanges(listener: AuthChangeListener): () => void {
  authChangeListeners.add(listener);
  return () => authChangeListeners.delete(listener);
}

function notifyAuthChange(change: AuthChange): void {
  authChangeListeners.forEach((listener) => listener(change));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function responseErrorMessage(body: unknown, status: number): string {
  if (!isRecord(body)) {
    return `Request failed with status ${status}`;
  }

  const message =
    typeof body.message === 'string'
      ? body.message
      : `Request failed with status ${status}`;
  const details = Array.isArray(body.errors)
    ? body.errors
        .filter(
          (error): error is { field?: string | null; message: string } =>
            isRecord(error) && typeof error.message === 'string',
        )
        .map((error) =>
          error.field ? `${error.field}: ${error.message}` : error.message,
        )
    : [];

  return details.length > 0 ? `${message}: ${details.join('; ')}` : message;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string,
  retryAfterRefresh = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const bearerToken = accessToken ?? token;
  if (bearerToken) {
    headers.set('Authorization', `Bearer ${bearerToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (
    response.status === 401 &&
    retryAfterRefresh &&
    bearerToken &&
    !url.startsWith('/api/auth/')
  ) {
    try {
      const refreshed = await renewAccessToken();
      return request<T>(url, options, refreshed.accessToken, false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        accessToken = null;
        notifyAuthChange({ type: 'expired' });
        throw new ApiError('Your session has expired. Please sign in again.', 401);
      }
      throw error;
    }
  }

  const responseText = response.status === 204 ? '' : await response.text();
  let body: unknown;
  if (responseText) {
    try {
      body = JSON.parse(responseText);
    } catch {
      if (response.ok) {
        throw new Error('The server returned an invalid response.');
      }
    }
  }

  if (!response.ok) {
    throw new ApiError(responseErrorMessage(body, response.status), response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  if (!isRecord(body) || typeof body.success !== 'boolean' || !('data' in body)) {
    throw new Error('The server returned an invalid API response.');
  }

  if (!body.success) {
    throw new ApiError(responseErrorMessage(body, response.status), response.status);
  }
  return body.data as T;
}

async function renewAccessToken(): Promise<AuthResponse> {
  if (!refreshRequest) {
    refreshRequest = request<AuthResponse>(
      '/api/auth/refresh',
      { method: 'POST' },
      undefined,
      false,
    )
      .then((auth) => {
        accessToken = auth.accessToken;
        notifyAuthChange({ type: 'refreshed', accessToken: auth.accessToken });
        return auth;
      })
      .finally(() => {
        refreshRequest = null;
      });
  }
  return refreshRequest;
}

function toUserAccount(user: AuthResponse['user']): UserAccount {
  return {
    id: user.id,
    fullName: user.fullName,
    workEmail: user.email,
    role: user.role,
    businessId: user.businessId,
  };
}

function toBusinessProfile(business: BusinessResponse): BusinessProfile {
  return {
    id: business.id,
    name: business.businessName,
    type: business.businessType,
    email: business.email,
    phone: business.phone,
    streetAddress: business.address,
    city: business.city,
    state: business.state,
    zipCode: business.pincode,
    canBuy: business.canBuy,
    canSell: business.canSell,
  };
}

async function toSession(auth: AuthResponse): Promise<AuthSession> {
  accessToken = auth.accessToken;
  try {
    const business = toBusinessProfile(
      await request<BusinessResponse>(
        '/api/businesses/me',
        {},
        auth.accessToken,
      ),
    );
    if (business.id !== auth.user.businessId) {
      throw new Error('The authenticated business profile did not match the user.');
    }
    return {
      accessToken: auth.accessToken,
      user: toUserAccount(auth.user),
      business,
    };
  } catch (error) {
    accessToken = null;
    throw error;
  }
}

export function registerBusiness(payload: RegisterPayload): Promise<AuthSession> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then(toSession);
}

export function loginUser(email: string, password: string): Promise<AuthSession> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }).then(toSession);
}

export async function restoreSession(): Promise<AuthSession | null> {
  let auth: AuthResponse;
  try {
    auth = await renewAccessToken();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      accessToken = null;
      return null;
    }
    throw error;
  }
  return toSession(auth);
}

export async function logout(): Promise<void> {
  try {
    await request<null>('/api/auth/logout', { method: 'POST' });
  } finally {
    accessToken = null;
  }
}

export async function updateBusinessProfile(
  token: string,
  payload: Partial<Omit<BusinessProfile, 'id'>>,
): Promise<BusinessProfile> {
  const business = await request<BusinessResponse>(
    '/api/businesses/me',
    {
      method: 'PUT',
      body: JSON.stringify({
        businessName: payload.name,
        businessType: payload.type,
        phone: payload.phone,
        address: payload.streetAddress,
        city: payload.city,
        state: payload.state,
        pincode: payload.zipCode,
        canBuy: payload.canBuy,
        canSell: payload.canSell,
      }),
    },
    token,
  );
  return toBusinessProfile(business);
}

async function fetchAllPages<T>(endpoint: string, token: string): Promise<T[]> {
  const items: T[] = [];
  let page = 0;
  let totalPages = 1;
  const separator = endpoint.includes('?') ? '&' : '?';

  while (page < totalPages) {
    const response = await request<PageResponse<T>>(
      `${endpoint}${separator}page=${page}&size=100`,
      {},
      token,
    );
    items.push(...response.content);
    totalPages = response.totalPages;
    page += 1;
  }

  return items;
}

export function fetchDashboardSummary(token: string): Promise<DashboardSummary> {
  return request<DashboardSummary>('/api/dashboard/summary', {}, token);
}

export function fetchDashboardInventorySummary(
  token: string,
): Promise<DashboardInventorySummary> {
  return request<DashboardInventorySummary>(
    '/api/dashboard/inventory-summary',
    {},
    token,
  );
}

export function fetchDashboardListingSummary(
  token: string,
): Promise<DashboardListingSummary> {
  return request<DashboardListingSummary>(
    '/api/dashboard/listing-summary',
    {},
    token,
  );
}

export function fetchDashboardRecentOrders(
  token: string,
  page = 0,
  size = 5,
): Promise<DashboardRecentOrdersPage> {
  const query = new URLSearchParams({ page: String(page), size: String(size) });
  return request<DashboardRecentOrdersPage>(
    `/api/dashboard/recent-orders?${query.toString()}`,
    {},
    token,
  );
}

export interface ProductPayload {
  name: string;
  category: string;
  description: string;
  unit: string;
  imageUrl: string | null;
}

export async function uploadImage(
  token: string,
  file: File,
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await request<{ imageUrl: string }>(
    '/api/uploads/images',
    { method: 'POST', body: formData },
    token,
  );
  return response.imageUrl;
}

export function fetchProducts(token: string): Promise<Product[]> {
  return fetchAllPages<Product>('/products?sort=name', token);
}

export function createProduct(
  token: string,
  payload: ProductPayload,
): Promise<Product> {
  return request<Product>(
    '/products',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function updateProduct(
  token: string,
  id: string,
  payload: ProductPayload,
): Promise<Product> {
  return request<Product>(
    `/products/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
}

export interface InventoryPayload {
  productId: string;
  quantity: number;
  unitPrice: number;
  batchNumber: string;
  expiryDate: string | null;
}

export function fetchInventory(token: string): Promise<InventoryItem[]> {
  return fetchAllPages<InventoryItem>('/inventory?sort=expiryDate', token);
}

export function createInventoryItem(
  token: string,
  payload: InventoryPayload,
): Promise<InventoryItem> {
  return request<InventoryItem>(
    '/inventory',
    { method: 'POST', body: JSON.stringify(payload) },
    token,
  );
}

export function updateInventoryItem(
  token: string,
  id: string,
  payload: InventoryPayload,
): Promise<InventoryItem> {
  return request<InventoryItem>(
    `/inventory/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    token,
  );
}

export function deleteInventoryItem(token: string, id: string): Promise<void> {
  return request<void>(
    `/inventory/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  );
}

export function fetchListings(
  token: string,
  mode: WorkspaceMode,
): Promise<{ listings: SurplusListing[] }> {
  const endpoint =
    mode === 'SELLER'
      ? '/api/listings/mine'
      : '/api/listings?sortBy=discountPercentage&sortDirection=DESC';
  return fetchAllPages<SurplusListing>(endpoint, token).then((listings) => ({
    listings,
  }));
}

export interface CreateListingPayload {
  inventoryItemId: string;
  quantityAvailable: number;
  discountedPrice: number;
  reason: string;
  imageUrl?: string | null;
}

export function createListing(
  token: string,
  payload: CreateListingPayload,
): Promise<SurplusListing> {
  return request<SurplusListing>(
    '/api/listings',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function updateListing(
  token: string,
  id: string,
  payload: Omit<CreateListingPayload, 'inventoryItemId'> & {
    removeImage?: boolean;
  },
): Promise<SurplusListing> {
  return request<SurplusListing>(
    `/api/listings/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function deleteListing(
  token: string,
  id: string,
): Promise<void> {
  return request<void>(
    `/api/listings/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    token,
  );
}

export function updateListingStatus(
  token: string,
  id: string,
  status: Extract<ListingStatus, 'ACTIVE' | 'PAUSED'>,
): Promise<SurplusListing> {
  return request<SurplusListing>(
    `/api/listings/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token,
  );
}

export function fetchOrders(
  token: string,
  mode: WorkspaceMode,
): Promise<{ orders: PurchaseOrder[] }> {
  return request<{ orders: PurchaseOrder[] }>(
    `/api/orders?mode=${encodeURIComponent(mode)}`,
    {},
    token,
  );
}

export function placeOrder(
  token: string,
  payload: { listingId: string; quantity: number; notes: string },
): Promise<{ order: PurchaseOrder; listing: SurplusListing }> {
  return request<{ order: PurchaseOrder; listing: SurplusListing }>(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function updateOrderStatus(
  token: string,
  orderId: string,
  status: OrderStatus,
): Promise<{ order: PurchaseOrder }> {
  return request<{ order: PurchaseOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
    token,
  );
}
