import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { clearAccessToken, expiredEvent, request, saveAccessToken, uploadImage } from "./api";
import type {
  BusinessProfile,
  DashboardSummary,
  InventoryItem,
  InventorySummary,
  Listing,
  ListingSummary,
  Order,
  OrderDetail,
  Page,
  Product,
  RecentOrder,
} from "./types";

type View = "Dashboard" | "Products & stock" | "Marketplace" | "Orders" | "Business";
type DataState = {
  dashboard: DashboardSummary;
  inventorySummary: InventorySummary;
  listingSummary: ListingSummary;
  recentOrders: Page<RecentOrder>;
  products: Page<Product>;
  inventory: Page<InventoryItem>;
  listings: Page<Listing>;
  myListings: Page<Listing>;
  orders: Page<Order>;
  business: BusinessProfile;
};

const views: View[] = ["Dashboard", "Products & stock", "Marketplace", "Orders", "Business"];

function emptyPage<T>(): Page<T> {
  return { content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 };
}

function money(value: number): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

function App() {
  const [token, setToken] = useState(() => window.localStorage.getItem("shelvesense.accessToken"));
  const [view, setView] = useState<View>("Dashboard");
  const [data, setData] = useState<DataState | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [productImage, setProductImage] = useState("");
  const [listingImage, setListingImage] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const business = await request<BusinessProfile>("/api/businesses/me");
      const [dashboard, inventorySummary, listingSummary, recentOrders, products, inventory, listings, myListings, orders] = await Promise.all([
        request<DashboardSummary>("/api/dashboard/summary"),
        request<InventorySummary>("/api/dashboard/inventory-summary"),
        request<ListingSummary>("/api/dashboard/listing-summary"),
        request<Page<RecentOrder>>("/api/dashboard/recent-orders?page=0&size=5"),
        request<Page<Product>>("/products?page=0&size=100"),
        request<Page<InventoryItem>>("/inventory?page=0&size=100"),
        request<Page<Listing>>("/api/listings?page=0&size=100"),
        business.canSell
          ? request<Page<Listing>>("/api/listings/mine?page=0&size=100")
          : Promise.resolve(emptyPage<Listing>()),
        request<Page<Order>>("/api/orders?view=ALL&page=0&size=100"),
      ]);
      setData({ dashboard, inventorySummary, listingSummary, recentOrders, products, inventory, listings, myListings, orders, business });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load ShelfSense data.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const applyListingFilters = async (search: string, category: string, city: string) => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: "0", size: "100", sortBy: "discountPercentage", sortDirection: "DESC" });
      if (search) params.set("search", search);
      if (category) params.set("category", category);
      if (city) params.set("city", city);
      const listings = await request<Page<Listing>>(`/api/listings?${params.toString()}`);
      setData((current) => current ? { ...current, listings } : current);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Marketplace search failed.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (token) void refresh();
  }, [token, refresh]);

  useEffect(() => {
    const handleExpired = () => {
      setToken(null);
      setData(null);
      setNotice("");
      setError("Your session expired. Please sign in again.");
    };
    window.addEventListener(expiredEvent, handleExpired);
    return () => window.removeEventListener(expiredEvent, handleExpired);
  }, []);

  const perform = async (action: () => Promise<unknown>, successMessage: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The request could not be completed.");
    } finally {
      setBusy(false);
    }
  };

  const authenticate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const isRegister = form.get("mode") === "register";
    const body = isRegister
      ? {
          fullName: form.get("fullName"),
          email: form.get("email"),
          password: form.get("password"),
          phone: form.get("phone"),
          business: {
            businessName: form.get("businessName"),
            businessType: form.get("businessType"),
            email: form.get("businessEmail"),
            phone: form.get("phone"),
            address: form.get("address"),
            city: form.get("city"),
            state: form.get("state"),
            pincode: form.get("pincode"),
            canBuy: true,
            canSell: true,
          },
        }
      : { email: form.get("email"), password: form.get("password") };

    setBusy(true);
    setError("");
    try {
      const result = await request<{ accessToken: string }>(
        isRegister ? "/api/auth/register" : "/api/auth/login",
        { method: "POST", body: JSON.stringify(body) },
      );
      saveAccessToken(result.accessToken);
      setToken(result.accessToken);
      setNotice(isRegister ? "Your business account is ready." : "Welcome back.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async (file: File | undefined, setImage: (url: string) => void) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setImage(await uploadImage(file));
      setNotice("Image uploaded. Save the form to attach it.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    let remoteLogoutFailed = false;
    try {
      await request("/api/auth/logout", { method: "POST" });
    } catch {
      remoteLogoutFailed = true;
    } finally {
      clearAccessToken();
      setToken(null);
      setData(null);
      if (remoteLogoutFailed) setError("Signed out locally, but the server logout request could not be completed.");
    }
  };

  const inventoryOptions = useMemo(() => data?.inventory.content ?? [], [data]);

  if (!token) {
    return (
      <AuthScreen
        busy={busy}
        error={error}
        notice={notice}
        onSubmit={authenticate}
      />
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">S</span>
          <span>ShelfSense<small>Surplus, put to good use</small></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {views.map((item) => (
            <button key={item} className={`nav-item ${view === item ? "selected" : ""}`} onClick={() => setView(item)}>
              <span className="nav-dot" />{item}
              {item === "Orders" && data?.dashboard.pendingOrders ? <span className="nav-count">{data.dashboard.pendingOrders}</span> : null}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="business-chip"><span className="avatar">{data?.business.businessName?.slice(0, 1) || "B"}</span><span>{data?.business.businessName || "Your business"}<small>{data?.business.city}</small></span></div>
          <button className="sign-out" onClick={() => void signOut()}>Sign out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><p className="eyebrow">SHELFSENSE / {view.toUpperCase()}</p><h1>{view === "Dashboard" ? "Good business starts with visibility." : view}</h1></div>
          <button className="button button-light refresh-button" onClick={() => void refresh()} disabled={loading}>↻ <span>Refresh</span></button>
        </header>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {notice && <div className="alert alert-success" role="status">{notice}</div>}
        {loading && !data ? <div className="loading-panel">Loading your workspace…</div> : null}
        {data && view === "Dashboard" && <DashboardView data={data} />}
        {data && view === "Products & stock" && (
          <ProductsView
            data={data}
            busy={busy}
            imageUrl={productImage}
            onImage={(file) => void handleUpload(file, setProductImage)}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void perform(() => request("/products", {
                method: "POST",
                body: JSON.stringify({
                  name: form.get("name"), sku: form.get("sku"), category: form.get("category"),
                  description: form.get("description"), unit: form.get("unit"), imageUrl: productImage || null,
                }),
              }), "Product created.");
              setProductImage("");
              event.currentTarget.reset();
            }}
            onInventory={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void perform(() => request("/inventory", {
                method: "POST",
                body: JSON.stringify({
                  product: {
                    name: form.get("name"), sku: form.get("sku"), category: form.get("category"),
                    description: form.get("description"), unit: form.get("unit"),
                  },
                  quantity: Number(form.get("quantity")),
                  unitPrice: Number(form.get("unitPrice")),
                  batchNumber: form.get("batchNumber"),
                  expiryDate: form.get("expiryDate") || null,
                }),
              }), "Inventory batch added.");
              event.currentTarget.reset();
            }}
            onUpdateInventory={(item, quantity) => void perform(() => request(`/inventory/${item.id}`, {
              method: "PUT",
              body: JSON.stringify({
                product: {
                  name: item.product.name,
                  sku: item.product.sku,
                  category: item.product.category,
                  description: item.product.description,
                  unit: item.product.unit,
                  imageUrl: item.product.imageUrl || null,
                },
                quantity,
                unitPrice: item.unitPrice,
                batchNumber: item.batchNumber,
                expiryDate: item.expiryDate || null,
              }),
            }), "Inventory quantity updated.")}
          />
        )}
        {data && view === "Marketplace" && (
          <MarketplaceView
            data={data}
            busy={busy}
            imageUrl={listingImage}
            inventory={inventoryOptions}
            onImage={(file) => void handleUpload(file, setListingImage)}
            onCreate={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void perform(() => request("/api/listings", {
                method: "POST",
                body: JSON.stringify({
                  inventoryItemId: form.get("inventoryItemId"),
                  quantityAvailable: Number(form.get("quantityAvailable")),
                  discountedPrice: Number(form.get("discountedPrice")),
                  reason: form.get("reason"),
                  imageUrl: listingImage || null,
                }),
              }), "Surplus listing created.");
              setListingImage("");
              event.currentTarget.reset();
            }}
            onOrder={(listingId, quantity) => void perform(() => request("/api/orders", {
              method: "POST",
              body: JSON.stringify({ items: [{ listingId, quantity }] }),
            }), "Order placed. The seller will review it.")}
            onListingAction={(listing, status) => void perform(
              () => status === "CANCELLED"
                ? request(`/api/listings/${listing.id}`, { method: "DELETE" })
                : request(`/api/listings/${listing.id}/status`, {
                    method: "PATCH",
                    body: JSON.stringify({ status }),
                  }),
              status === "CANCELLED" ? "Listing closed." : `Listing ${status.toLowerCase()}.`,
            )}
            onFilter={(search, category, city) => void applyListingFilters(search, category, city)}
          />
        )}
        {data && view === "Orders" && (
          <OrdersView
            data={data}
            busy={busy}
            onAction={(order, action) => void perform(
              () => request(`/api/orders/${order.id}/${action}`, {
                method: "POST",
                ...(action === "reject" ? { body: JSON.stringify({ reason: "Seller rejected the order" }) } : {}),
              }),
              `Order ${action} successful.`,
            )}
            onDetails={(order) => request<OrderDetail>(`/api/orders/${order.id}`)}
          />
        )}
        {data && view === "Business" && (
          <BusinessView
            data={data}
            busy={busy}
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void perform(() => request("/api/businesses/me", {
                method: "PUT",
                body: JSON.stringify({
                  businessName: form.get("businessName"), businessType: form.get("businessType"),
                  phone: form.get("phone"), address: form.get("address"), city: form.get("city"),
                  state: form.get("state"), pincode: form.get("pincode"),
                  canBuy: form.get("canBuy") === "on", canSell: form.get("canSell") === "on",
                }),
              }), "Business profile updated.");
            }}
          />
        )}
      </main>
    </div>
  );
}

function AuthScreen({ busy, error, notice, onSubmit }: {
  busy: boolean;
  error: string;
  notice: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  return (
    <div className="auth-page">
      <section className="auth-aside">
        <a className="brand brand-light" href="#"><span className="brand-mark">S</span><span>ShelfSense<small>Surplus, put to good use</small></span></a>
        <div className="auth-story"><span className="pill">A smarter supply loop</span><h1>Good stock deserves a second chance.</h1><p>Find nearby surplus, move inventory with confidence, and keep every business decision in one place.</p></div>
        <div className="auth-footer">Built for better business, and less waste.</div>
      </section>
      <section className="auth-main">
        <form className="auth-card" onSubmit={onSubmit}>
          <div className="eyebrow">WELCOME TO SHELFSENSE</div>
          <h2>{mode === "login" ? "Sign in to your workspace" : "Create your business account"}</h2>
          <p className="muted">{mode === "login" ? "Use your account credentials to continue." : "One account gives you access to buying and selling."}</p>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && <div className="alert alert-success" role="status">{notice}</div>}
          <input type="hidden" name="mode" value={mode} />
          {mode === "register" && <>
            <label>Full name<input name="fullName" autoComplete="name" required /></label>
            <label>Business name<input name="businessName" required /></label>
            <div className="form-grid">
              <label>Business type<input name="businessType" defaultValue="RETAILER" required /></label>
              <label>Phone<input name="phone" autoComplete="tel" required /></label>
            </div>
            <label>Business email<input name="businessEmail" type="email" required /></label>
            <label>Street address<input name="address" required /></label>
            <div className="form-grid">
              <label>City<input name="city" required /></label>
              <label>State<input name="state" required /></label>
            </div>
            <label>PIN code<input name="pincode" required /></label>
          </>}
          <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /></label>
          <button className="button button-primary button-wide" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
          <div className="auth-toggle">{mode === "login" ? "New to ShelfSense?" : "Already have an account?"}{" "}
            <button type="button" className="text-button" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function DashboardView({ data }: { data: DataState }) {
  const summary = data.dashboard;
  const metrics = [
    ["Products", summary.totalProducts.toLocaleString(), "In your business catalog"],
    ["Stock on hand", `${data.inventorySummary.totalQuantity.toLocaleString()} units`, `${data.inventorySummary.totalItems} inventory batches`],
    ["Open orders", summary.activeOrders.toLocaleString(), `${summary.pendingOrders} need a response`],
    ["Active listings", data.listingSummary.activeListings.toLocaleString(), `${data.listingSummary.expiredListings} expired`],
  ];
  return (
    <>
      <section className="welcome-strip"><div><span className="eyebrow">YOUR BUSINESS AT A GLANCE</span><h2>Make your next move count.</h2><p>Inventory, marketplace activity, and orders — together, in real time.</p></div><div className="welcome-ornament">↗</div></section>
      <section className="metric-grid">{metrics.map(([label, value, caption]) => <article className="metric-card" key={label}><span>{label}</span><strong>{value}</strong><small>{caption}</small></article>)}</section>
      <section className="dashboard-grid">
        <article className="panel"><div className="panel-heading"><div><span className="eyebrow">ORDER FLOW</span><h3>Orders in motion</h3></div><span className="panel-icon">↗</span></div><div className="status-list"><StatusRow label="Pending" value={summary.pendingOrders} tone="amber" /><StatusRow label="Accepted" value={summary.acceptedOrders} tone="green" /><StatusRow label="Completed" value={summary.completedOrders} tone="slate" /></div></article>
        <article className="panel"><div className="panel-heading"><div><span className="eyebrow">BUSINESS TOTALS</span><h3>Trade summary</h3></div><span className="panel-icon">₹</span></div><div className="trade-row"><span>Sales</span><strong>{money(summary.totalSales)}</strong></div><div className="trade-row"><span>Purchases</span><strong>{money(summary.totalPurchases)}</strong></div><div className="low-stock"><span className="low-stock-dot" /><span><strong>{summary.lowStockItems} low-stock batches</strong><small>Check stock before accepting new orders.</small></span></div></article>
      </section>
      <section className="panel recent-panel"><div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h3>Recent orders</h3></div><span className="muted">{data.orders.totalElements} total</span></div>
        {data.recentOrders.content.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Other business</th><th>Direction</th><th>Placed</th><th>Total</th><th>Status</th></tr></thead><tbody>{data.recentOrders.content.map((order) => <tr key={order.id}><td className="mono">#{order.id.slice(0, 8).toUpperCase()}</td><td>{order.counterpartyBusinessName}</td><td>{order.role === "BUYER" ? "Purchase" : "Sale"}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td>{money(order.totalAmount)}</td><td><span className={`status-badge ${order.status.toLowerCase()}`}>{order.status}</span></td></tr>)}</tbody></table></div> : <EmptyState title="No orders yet" text="Orders you place or receive will show up here." />}
      </section>
    </>
  );
}

function StatusRow({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className="status-row"><span><i className={`status-dot ${tone}`} />{label}</span><strong>{value}</strong></div>;
}

function ProductsView({ data, busy, imageUrl, onImage, onSubmit, onInventory, onUpdateInventory }: {
  data: DataState;
  busy: boolean;
  imageUrl: string;
  onImage: (file: File | undefined) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onInventory: (event: FormEvent<HTMLFormElement>) => void;
  onUpdateInventory: (item: InventoryItem, quantity: number) => void;
}) {
  return <div className="content-grid">
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">CATALOG</span><h3>Add a product</h3></div></div>
      <form className="stack-form" onSubmit={onSubmit}>
        <label>Product name<input name="name" required /></label><div className="form-grid"><label>SKU<input name="sku" required /></label><label>Category<input name="category" required /></label></div>
        <div className="form-grid"><label>Unit<input name="unit" placeholder="KG, EACH…" required /></label><label>Product image<input type="file" accept="image/png,image/jpeg" onChange={(event) => onImage(event.target.files?.[0])} /></label></div>
        <label>Description<textarea name="description" rows={2} /></label>
        {imageUrl && <span className="inline-note">Image uploaded and ready to attach.</span>}
        <button className="button button-primary" disabled={busy || !data.business.canSell}>Add product</button>
      </form>
      <div className="subsection-title">Add inventory batch</div>
      <form className="stack-form" onSubmit={onInventory}>
        <label>Product name<input name="name" required /></label><div className="form-grid"><label>SKU<input name="sku" required /></label><label>Category<input name="category" required /></label></div>
        <div className="form-grid"><label>Unit<input name="unit" defaultValue="KG" required /></label><label>Quantity<input name="quantity" type="number" min="0" step="0.001" required /></label></div>
        <div className="form-grid"><label>Unit price<input name="unitPrice" type="number" min="0.01" step="0.01" required /></label><label>Batch number<input name="batchNumber" required /></label></div>
        <label>Expiry date<input name="expiryDate" type="date" /></label><button className="button button-dark" disabled={busy || !data.business.canSell}>Add stock</button>
      </form>
    </section>
    <section className="panel"><div className="panel-heading"><div><span className="eyebrow">ON HAND</span><h3>Your inventory</h3></div><span className="count-pill">{data.inventory.totalElements}</span></div>
      {data.inventory.content.length ? <div className="inventory-list">{data.inventory.content.map((item) => <article className="inventory-item inventory-item-edit" key={item.id}><div className="product-avatar">{item.product.name.slice(0, 1)}</div><div className="inventory-copy"><strong>{item.product.name}</strong><small>{item.product.sku} · {item.batchNumber}</small><span className={`status-badge ${item.status.toLowerCase()}`}>{item.status.replaceAll("_", " ")}</span></div><form className="adjust-stock" onSubmit={(event) => { event.preventDefault(); onUpdateInventory(item, Number(new FormData(event.currentTarget).get("quantity"))); }}><strong>{item.quantity} {item.product.unit}</strong><div><input name="quantity" type="number" min="0" step="0.001" defaultValue={item.quantity} aria-label={`Set ${item.product.name} stock`} /><button className="button button-light button-small" disabled={busy}>Save</button></div></form></article>)}</div> : <EmptyState title="No stock recorded" text="Add a product batch to start tracking inventory." />}
      <div className="subsection-title">Product catalog <span className="count-pill">{data.products.totalElements}</span></div>
      {data.products.content.map((product) => <article className="inventory-item" key={product.id}>{product.imageUrl ? <img className="product-thumb" src={product.imageUrl} alt="" /> : <div className="product-avatar">{product.name.slice(0, 1)}</div>}<div className="inventory-copy"><strong>{product.name}</strong><small>{product.sku} · {product.category}</small></div><span className="muted">{product.unit}</span></article>)}
    </section>
  </div>;
}

function MarketplaceView({ data, busy, imageUrl, inventory, onImage, onCreate, onOrder, onListingAction, onFilter }: {
  data: DataState;
  busy: boolean;
  imageUrl: string;
  inventory: InventoryItem[];
  onImage: (file: File | undefined) => void;
  onCreate: (event: FormEvent<HTMLFormElement>) => void;
  onOrder: (listingId: string, quantity: number) => void;
  onListingAction: (listing: Listing, status: string) => void;
  onFilter: (search: string, category: string, city: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  return <div className="market-layout">
    <section className="panel create-listing-panel"><div className="panel-heading"><div><span className="eyebrow">SELL SURPLUS</span><h3>Create a listing</h3></div></div>
      <form className="stack-form" onSubmit={onCreate}>
        <label>Inventory batch<select name="inventoryItemId" required defaultValue=""><option value="" disabled>Select a batch</option>{inventory.map((item) => <option key={item.id} value={item.id}>{item.product.name} · {item.batchNumber} · {item.quantity} {item.product.unit}</option>)}</select></label>
        <div className="form-grid"><label>Quantity<input name="quantityAvailable" type="number" min="0.001" step="0.001" required /></label><label>Discounted price<input name="discountedPrice" type="number" min="0.01" step="0.01" required /></label></div>
        <label>Reason<select name="reason"><option value="EXCESS_STOCK">Excess stock</option><option value="NEAR_EXPIRY">Near expiry</option><option value="SEASONAL">Seasonal stock</option><option value="OTHER">Other</option></select></label>
        <label>Listing image<input type="file" accept="image/png,image/jpeg" onChange={(event) => onImage(event.target.files?.[0])} /></label>
        {imageUrl && <span className="inline-note">Image uploaded and ready to attach.</span>}
        <button className="button button-primary" disabled={busy || inventory.length === 0 || !data.business.canSell}>Publish listing</button>
      </form>
    </section>
    <section className="market-results"><div className="panel-heading market-title"><div><span className="eyebrow">DISCOVER</span><h3>Active surplus nearby</h3></div><span className="count-pill">{data.listings.totalElements}</span></div>
      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); onFilter(search, category, city); }}>
        <input aria-label="Search products" placeholder="Search products or SKU" value={search} onChange={(event) => setSearch(event.target.value)} />
        <input aria-label="Filter by category" placeholder="Category" value={category} onChange={(event) => setCategory(event.target.value)} />
        <input aria-label="Filter by city" placeholder="City" value={city} onChange={(event) => setCity(event.target.value)} />
        <button className="button button-dark" disabled={busy}>Search</button>
      </form>
      {data.listings.content.length ? <div className="listing-grid">{data.listings.content.map((listing) => {
        const owned = listing.sellerBusinessId === data.business.id;
        return <article className="listing-card" key={listing.id}>
          {listing.imageUrl || listing.product.imageUrl ? <img className="listing-image" src={listing.imageUrl || listing.product.imageUrl} alt={listing.product.name} /> : <div className="listing-image listing-placeholder"><span>{listing.product.name.slice(0, 1)}</span><small>SURPLUS STOCK</small></div>}
          <div className="listing-body"><div className="listing-meta"><span className="discount-tag">{Math.round(listing.discountPercentage)}% off</span><span>{listing.city || "Local seller"}</span></div><h4>{listing.product.name}</h4><p>{listing.sellerBusinessName} · {listing.quantityAvailable} {listing.product.unit} available</p><div className="listing-price"><strong>{money(listing.discountedPrice)}</strong><del>{money(listing.originalPrice)}</del></div>
            {owned ? <span className="status-badge active">Your listing</span> : <form className="order-quick" onSubmit={(event) => { event.preventDefault(); const amount = Number(new FormData(event.currentTarget).get("quantity")); onOrder(listing.id, amount); }}><input name="quantity" type="number" min="0.001" max={listing.quantityAvailable} step="0.001" defaultValue="1" aria-label="Quantity to order" /><button className="button button-dark" disabled={busy || !data.business.canBuy}>Request</button></form>}
          </div>
        </article>;
      })}</div> : <div className="panel"><EmptyState title="No active listings" text="Surplus listings from other businesses will appear here." /></div>}
      {data.business.canSell && <section className="panel own-listings"><div className="panel-heading"><div><span className="eyebrow">SELLER WORKSPACE</span><h3>Your listings</h3></div><span className="count-pill">{data.myListings.totalElements}</span></div>
        {data.myListings.content.length ? <div className="table-wrap"><table><thead><tr><th>Product</th><th>Available</th><th>Status</th><th>Expiry</th><th>Manage</th></tr></thead><tbody>{data.myListings.content.map((listing) => <tr key={listing.id}><td>{listing.product.name}</td><td>{listing.quantityAvailable} {listing.product.unit}</td><td><span className={`status-badge ${listing.status.toLowerCase()}`}>{listing.status.replaceAll("_", " ")}</span></td><td>{listing.expiryDate || "—"}</td><td>{(listing.status === "ACTIVE" || listing.status === "PAUSED") && <div className="button-row"><button className="button button-light button-small" disabled={busy} onClick={() => onListingAction(listing, listing.status === "PAUSED" ? "ACTIVE" : "PAUSED")}>{listing.status === "PAUSED" ? "Activate" : "Pause"}</button><button className="button button-quiet button-small" disabled={busy} onClick={() => onListingAction(listing, "CANCELLED")}>Close</button></div>}</td></tr>)}</tbody></table></div> : <EmptyState title="No listings to manage" text="Your active, paused, and past listings appear here." />}
      </section>}
    </section>
  </div>;
}

function OrdersView({ data, busy, onAction, onDetails }: {
  data: DataState;
  busy: boolean;
  onAction: (order: Order, action: "accept" | "reject" | "cancel" | "complete") => void;
  onDetails: (order: Order) => Promise<OrderDetail>;
}) {
  const [selected, setSelected] = useState<OrderDetail | null>(null);
  const [detailError, setDetailError] = useState("");
  const [loadingDetail, setLoadingDetail] = useState(false);
  const openDetails = async (order: Order) => {
    setDetailError("");
    setLoadingDetail(true);
    try {
      setSelected(await onDetails(order));
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : "Could not load order details.");
    } finally {
      setLoadingDetail(false);
    }
  };
  return <section className="panel"><div className="panel-heading"><div><span className="eyebrow">BUYING & SELLING</span><h3>Order management</h3></div><span className="count-pill">{data.orders.totalElements} orders</span></div>
    {detailError && <div className="alert alert-error" role="alert">{detailError}</div>}
    {data.orders.content.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Direction</th><th>Business</th><th>Date</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.orders.content.map((order) => {
      const asBuyer = order.buyerBusinessId === data.business.id;
      return <tr key={order.id}><td className="mono">#{order.id.slice(0, 8).toUpperCase()}</td><td>{asBuyer ? "Purchase" : "Sale"}</td><td>{asBuyer ? order.sellerBusinessName : order.buyerBusinessName}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td><td>{money(order.totalAmount)}</td><td><span className={`status-badge ${order.status.toLowerCase()}`}>{order.status}</span></td><td><div className="button-row">
        <button className="button button-light button-small" disabled={loadingDetail} onClick={() => void openDetails(order)}>Details</button>
        {!asBuyer && order.status === "PENDING" && <><button className="button button-primary button-small" disabled={busy} onClick={() => onAction(order, "accept")}>Accept</button><button className="button button-light button-small" disabled={busy} onClick={() => onAction(order, "reject")}>Reject</button></>}
        {asBuyer && order.status === "PENDING" && <button className="button button-light button-small" disabled={busy} onClick={() => onAction(order, "cancel")}>Cancel</button>}
        {!asBuyer && order.status === "ACCEPTED" && <button className="button button-light button-small" disabled={busy} onClick={() => onAction(order, "complete")}>Complete</button>}
      </div></td></tr>;
    })}</tbody></table></div> : <EmptyState title="No orders yet" text="Place an order from the marketplace or publish a listing to get started." />}
    {selected && <div className="modal-backdrop" role="presentation"><section className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title"><div className="panel-heading"><div><span className="eyebrow">ORDER DETAILS</span><h3 id="order-detail-title">#{selected.id.slice(0, 8).toUpperCase()}</h3></div><button className="button button-light button-small" onClick={() => setSelected(null)}>Close</button></div><div className="detail-meta"><span>{selected.buyerBusinessName} → {selected.sellerBusinessName}</span><span className={`status-badge ${selected.status.toLowerCase()}`}>{selected.status}</span></div><div className="detail-lines">{selected.items.map((item) => <div className="trade-row" key={item.listingId}><span>{item.productName} · {item.quantity} × {money(item.unitPrice)}</span><strong>{money(item.subtotal)}</strong></div>)}</div><div className="detail-total"><span>Order total</span><strong>{money(selected.totalAmount)}</strong></div><h4>History</h4><div className="history-list">{selected.history.map((entry, index) => <div className="history-entry" key={`${entry.toStatus}-${entry.createdAt}-${index}`}><i className="status-dot green" /><span><strong>{entry.fromStatus ? `${entry.fromStatus} → ` : ""}{entry.toStatus}</strong><small>{new Date(entry.createdAt).toLocaleString()}{entry.note ? ` · ${entry.note}` : ""}</small></span></div>)}</div></section></div>}
  </section>;
}

function BusinessView({ data, busy, onSubmit }: { data: DataState; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const business = data.business;
  return <div className="content-grid business-layout"><section className="panel"><div className="panel-heading"><div><span className="eyebrow">BUSINESS PROFILE</span><h3>Business details</h3></div></div>
    <form className="stack-form" onSubmit={onSubmit}>
      <label>Business name<input name="businessName" defaultValue={business.businessName} required /></label>
      <div className="form-grid"><label>Business type<input name="businessType" defaultValue={business.businessType} required /></label><label>Phone<input name="phone" defaultValue={business.phone} required /></label></div>
      <label>Address<input name="address" defaultValue={business.address} required /></label>
      <div className="form-grid"><label>City<input name="city" defaultValue={business.city} required /></label><label>State<input name="state" defaultValue={business.state} required /></label></div>
      <label>PIN code<input name="pincode" defaultValue={business.pincode} required /></label>
      <div className="check-row"><label><input type="checkbox" name="canBuy" defaultChecked={business.canBuy} /> Can buy</label><label><input type="checkbox" name="canSell" defaultChecked={business.canSell} /> Can sell</label></div>
      <button className="button button-primary" disabled={busy}>Save business profile</button>
    </form>
  </section><section className="panel business-summary"><span className="eyebrow">YOUR BUSINESS</span><div className="business-monogram">{business.businessName.slice(0, 1)}</div><h3>{business.businessName}</h3><p>{business.businessType}</p><div className="trade-row"><span>Buying access</span><strong>{business.canBuy ? "Enabled" : "Disabled"}</strong></div><div className="trade-row"><span>Selling access</span><strong>{business.canSell ? "Enabled" : "Disabled"}</strong></div></section></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon">✳</div><strong>{title}</strong><p>{text}</p></div>;
}

export default App;
