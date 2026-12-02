# ShelfSense — Final Backend–Frontend API Contract

**Version:** 1.1  
**Status:** Development baseline  
**Backend:** Java 25 + Spring Boot 4.2  
**Frontend:** React + TypeScript + Vite  
**Database:** PostgreSQL 16  
**API style:** REST + JSON  
**Backend base URL:** `http://localhost:8080/api`  
**Frontend URL:** `http://localhost:5173`

---

# 1. Purpose

This document defines the complete API agreement between the ShelfSense frontend and backend teams.

Both teams must follow the same:
- API endpoints
- Request and response structures
- Database field names
- Authentication rules
- User permissions
- Order workflow
- Error formats
- Pagination and filtering rules

The backend is responsible for business logic, authentication, authorization, validation and database operations.

The frontend is responsible for displaying data, collecting user input and communicating with backend APIs.

**The frontend must never access PostgreSQL directly.**

# 2. Business Rules

These rules are mandatory for V1.

1. A business can act as both a buyer and a seller.
2. A registered business can browse the marketplace.
3. A business can add and manage its own inventory.
4. Sellers can publish surplus inventory as marketplace listings.
5. Buyers can place orders against active listings.
6. Every new order requires seller acceptance.
7. Inventory is NOT deducted when an order is placed.
8. Inventory is deducted only after seller acceptance.
9. If a seller rejects an order, inventory remains unchanged.
10. If a seller cannot fulfil an order because stock is insufficient, acceptance must fail.
11. Buyers cannot purchase their own listings.
12. The backend calculates all prices and totals.
13. Only authorized users can view or modify their business records and orders.

# 3. User and Business Permissions

A business can have both capabilities:

- BUY: Browse and purchase surplus inventory.
- SELL: Manage inventory and publish surplus listings.

These are business capabilities, not mutually exclusive account roles.

The ADMIN role is reserved for platform administration.

## Permissions

| Feature | Buyer capability | Seller capability | Admin |
|---|---|---|---|
| Browse marketplace | Yes | Yes | Yes |
| Place orders | Yes | Yes | Yes |
| Manage inventory | No | Yes | Yes |
| Create listings | No | Yes | Yes |
| Accept/reject incoming orders | No | Yes | Yes |
| View own orders | Yes | Yes | Yes |
| Manage platform users | No | No | Yes |

A user associated with a business that has both capabilities can use both sides of the platform.

# 4. Database Entities

Use UUID primary keys, PostgreSQL foreign keys and appropriate indexes.

## 4.1 User

| Field | Type |
|---|---|
| id | UUID |
| fullName | String |
| email | String, unique |
| passwordHash | String |
| phone | String |
| businessId | UUID |
| role | ADMIN / USER |
| active | Boolean |
| createdAt | Timestamp |
| updatedAt | Timestamp |

## 4.2 Business

| Field | Type |
|---|---|
| id | UUID |
| businessName | String |
| businessType | String |
| email | String |
| phone | String |
| address | String |
| city | String |
| state | String |
| pincode | String |
| canBuy | Boolean |
| canSell | Boolean |
| createdAt | Timestamp |
| updatedAt | Timestamp |

## 4.3 Product

| Field | Type |
|---|---|
| id | UUID |
| name | String |
| sku | String |
| category | String |
| description | String |
| unit | String |
| imageUrl | String |
| createdAt | Timestamp |

Product records represent reusable product information. Inventory records represent stock owned by a particular business.

## 4.4 InventoryItem

| Field | Type |
|---|---|
| id | UUID |
| businessId | UUID |
| productId | UUID |
| quantity | Decimal |
| unitPrice | Decimal |
| batchNumber | String |
| expiryDate | Date |
| status | ACTIVE / LOW_STOCK / OUT_OF_STOCK |
| createdAt | Timestamp |
| updatedAt | Timestamp |

## 4.5 SurplusListing

| Field | Type |
|---|---|
| id | UUID |
| inventoryItemId | UUID |
| sellerBusinessId | UUID |
| quantityAvailable | Decimal |
| originalPrice | Decimal |
| discountedPrice | Decimal |
| discountPercentage | Decimal |
| reason | String |
| expiryDate | Date |
| status | ACTIVE / PAUSED / SOLD_OUT / EXPIRED / CANCELLED |
| createdAt | Timestamp |
| updatedAt | Timestamp |

## 4.6 Order

| Field | Type |
|---|---|
| id | UUID |
| buyerBusinessId | UUID |
| sellerBusinessId | UUID |
| totalAmount | Decimal |
| status | PENDING / ACCEPTED / REJECTED / CANCELLED / COMPLETED |
| createdAt | Timestamp |
| updatedAt | Timestamp |

## 4.7 OrderItem

| Field | Type |
|---|---|
| id | UUID |
| orderId | UUID |
| listingId | UUID |
| quantity | Decimal |
| unitPrice | Decimal |
| subtotal | Decimal |

OrderItem must retain the price at the time of ordering, even if the listing price changes later.

## 4.8 Relationships

- Business → User: One-to-Many
- Business → InventoryItem: One-to-Many
- Product → InventoryItem: One-to-Many
- InventoryItem → SurplusListing: One-to-Many
- Business → Order as buyer: One-to-Many
- Business → Order as seller: One-to-Many
- Order → OrderItem: One-to-Many
- SurplusListing → OrderItem: One-to-Many

# 5. Authentication Contract

Use Spring Security and JWT authentication.

## Authentication endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Register user and business |
| POST | /auth/login | Login |
| POST | /auth/refresh | Refresh access token |
| POST | /auth/logout | Logout |
| GET | /auth/me | Get logged-in user |

## Register request

```json
{
  "fullName": "Rahul Sharma",
  "email": "rahul@example.com",
  "password": "StrongPassword123",
  "phone": "9876543210",
  "business": {
    "businessName": "FreshMart",
    "businessType": "RETAILER",
    "email": "freshmart@example.com",
    "phone": "9876543210",
    "address": "Thane",
    "city": "Thane",
    "state": "Maharashtra",
    "pincode": "400601",
    "canBuy": true,
    "canSell": true
  }
}
```

## Login request

```json
{
  "email": "rahul@example.com",
  "password": "StrongPassword123"
}
```

## Login response

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "jwt-token",
    "user": {
      "id": "UUID",
      "fullName": "Rahul Sharma",
      "email": "rahul@example.com",
      "role": "USER",
      "businessId": "UUID",
      "business": {
        "businessName": "FreshMart",
        "canBuy": true,
        "canSell": true
      }
    }
  }
}
```

## Authentication rules

- Use the `Authorization: Bearer <accessToken>` header for protected API calls.
- Access tokens should have a limited lifetime.
- Refresh tokens should be handled securely using an HttpOnly cookie.
- Passwords must be hashed using a secure password hashing algorithm such as BCrypt.
- Never return password hashes from any API.
- Frontend must redirect unauthenticated users to `/login`.
- Backend must independently verify permissions for every protected operation.

# 6. Business APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /businesses/me | Get own business |
| PUT | /businesses/me | Update own business |
| GET | /businesses/{id} | View public business profile |

Business update request:

```json
{
  "businessName": "FreshMart Updated",
  "businessType": "RETAILER",
  "phone": "9876543210",
  "address": "Thane West",
  "city": "Thane",
  "state": "Maharashtra",
  "pincode": "400601",
  "canBuy": true,
  "canSell": true
}
```

# 7. Product APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /products | Browse products |
| GET | /products/{id} | Product details |
| POST | /products | Create product |
| PUT | /products/{id} | Update product |

Product creation request:

```json
{
  "name": "Organic Rice",
  "sku": "RICE001",
  "category": "Grocery",
  "description": "Premium organic rice",
  "unit": "KG",
  "imageUrl": "https://example.com/rice.jpg"
}
```

Product creation and editing must be restricted to authorized users. Product ownership and business associations must be validated where applicable.

Products are shared catalog records identified by a case-insensitive, globally unique SKU. The business that creates a product owns its catalog details and is the only business allowed to update them. Browsing and referencing a product from another business's inventory does not transfer ownership.

# 8. Inventory APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /inventory | Get own inventory |
| POST | /inventory | Add inventory |
| GET | /inventory/{id} | Get inventory details |
| PUT | /inventory/{id} | Update inventory |
| DELETE | /inventory/{id} | Delete inventory |

## Add inventory request

```json
{
  "product": {
    "name": "Organic Rice",
    "sku": "RICE001",
    "category": "Grocery",
    "description": "Premium organic rice",
    "unit": "KG"
  },
  "quantity": 100,
  "unitPrice": 80,
  "batchNumber": "BATCH001",
  "expiryDate": "2027-06-30"
}
```

The backend must:
- Associate inventory with the logged-in user's business.
- Validate quantity and price.
- Calculate stock status.
- Prevent users from modifying another business's inventory.

The `product` object uses the Product creation fields shown above. When its SKU already exists, inventory references that shared catalog record without changing its details; otherwise, the request creates a product owned by the logged-in business. A batch is unique for each business and product, ignoring batch-number case.

Inventory status is calculated per batch from its quantity: `OUT_OF_STOCK` at zero, `LOW_STOCK` above zero through 10 units, and `ACTIVE` above 10 units. Expiry dates are retained on the batch and do not alter this quantity-based status.

# 9. Surplus Marketplace APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/listings | Browse active listings |
| GET | /api/listings/mine | Get the authenticated seller's listings |
| GET | /api/listings/{id} | Get listing details |
| POST | /api/listings | Create listing |
| PUT | /api/listings/{id} | Update listing |
| PATCH | /api/listings/{id}/status | Pause or activate a listing |
| DELETE | /api/listings/{id} | Close (cancel) a listing |

## Create listing request

```json
{
  "inventoryItemId": "UUID",
  "quantityAvailable": 50,
  "discountedPrice": 55,
  "reason": "EXCESS_STOCK",
  "imageUrl": "https://example.com/uploads/uuid.png"
}
```

The backend must:
- Verify inventory ownership.
- Verify listing quantity does not exceed available inventory.
- Verify discounted price is valid.
- Calculate original price and discount percentage from inventory data.
- Allow multiple listings for one inventory item while limiting their aggregate active quantity to that item's available quantity.
- Do not deduct inventory when a listing is created, updated, activated, paused or closed.
- Only the owning seller may manage a listing. Listing changes are serialized against inventory changes.
- Keep expired and unavailable listings out of marketplace discovery; report their effective `EXPIRED` or `SOLD_OUT` status to the seller.

The status request body supports `ACTIVE` and `PAUSED`. Deleting a listing closes it by setting its status to `CANCELLED`; listings are retained for audit. Paused and cancelled listings do not count toward the active quantity limit. Inventory quantity cannot be reduced below its active listing total, and inventory referenced by any listing cannot be deleted.

## Marketplace filters

Example:

`GET /api/listings?search=rice&category=Grocery&city=Thane&minPrice=20&maxPrice=100&minDiscount=10&sortBy=discountPercentage&sortDirection=DESC&page=0&size=10`

Supported filters:

| Parameter | Purpose |
|---|---|
| search | Search product name or SKU |
| category | Product category |
| city | Seller city |
| minPrice | Minimum discounted price |
| maxPrice | Maximum discounted price |
| minDiscount | Minimum discount percentage |
| businessId | Seller business UUID |
| sortBy | Price, createdAt, discountPercentage |
| sortDirection | ASC / DESC |
| page | Page number, starting at 0 |
| size | Page size |

Only active and non-expired listings should appear in the default marketplace results.
`GET /api/listings/mine?page=0&size=20` is authenticated and seller-only; it includes
paused and historical listings so the owner can manage or reactivate eligible listings.

# 10. Order APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /orders | Place order |
| GET | /orders | Get own orders |
| GET | /orders/{id} | View order details |
| POST | /orders/{id}/accept | Seller accepts order |
| POST | /orders/{id}/reject | Seller rejects order |
| POST | /orders/{id}/cancel | Buyer cancels pending order |
| POST | /orders/{id}/complete | Mark accepted order completed |

All routes are under `/api`. Buyers and sellers can view their own orders with
`GET /api/orders?view=BUYER|SELLER|ALL&page=0&size=20`; page size is limited to
100. `ALL` returns every order visible to the authenticated business, according
to its buyer/seller capabilities. Order details are visible only to the buyer
or seller business. A buyer can only create orders, and a seller can only
manage orders received by that seller.

## Place order request

```json
{
  "items": [
    {
      "listingId": "UUID",
      "quantity": 10
    }
  ]
}
```

## Place order response

```json
{
  "success": true,
  "message": "Order placed successfully. Waiting for seller acceptance.",
  "data": {
    "id": "UUID",
    "buyerBusinessId": "UUID",
    "buyerBusinessName": "Buyer Business",
    "sellerBusinessId": "UUID",
    "sellerBusinessName": "Seller Business",
    "totalAmount": 550.00,
    "status": "PENDING",
    "items": [
      {
        "listingId": "UUID",
        "productName": "Organic Rice",
        "quantity": 10,
        "unitPrice": 55.00,
        "subtotal": 550.00
      }
    ],
    "history": [
      {
        "fromStatus": null,
        "toStatus": "PENDING",
        "actorBusinessId": "UUID",
        "note": null,
        "createdAt": "2026-12-02T10:00:00Z"
      }
    ],
    "createdAt": "2026-12-02T10:00:00Z",
    "updatedAt": "2026-12-02T10:00:00Z"
  }
}
```

The server snapshots the listing's product name, unit price, line subtotal and
order total when the order is placed. Monetary line totals are rounded to two
decimal places. One order may contain multiple listings, but they must belong
to the same seller; mixed-seller orders are rejected. Each listing may appear
only once in an order.

## Accept order request

`POST /api/orders/{id}/accept`

No request body is required for the basic V1 workflow.

The backend must:
1. Verify that the logged-in business is the seller.
2. Verify that the order is PENDING.
3. Check that every listing is still active.
4. Recheck available inventory for every order item.
5. Deduct the accepted quantities from inventory and listing quantities.
6. Update inventory and listing statuses as required.
7. Update order status to ACCEPTED.
8. Save all changes within one database transaction.

If any item cannot be fulfilled, the entire acceptance must fail without partially deducting stock.
Inventory rows are locked in deterministic order while acceptance rechecks stock.
Accepted quantities reduce both inventory and listing quantity. A sold-out
listing is set to quantity zero and status `SOLD_OUT`; Flyway V5 permits zero
quantity for this terminal listing state.

## Reject order request

`POST /api/orders/{id}/reject`

```json
{
  "reason": "Stock unavailable"
}
```

The backend must:
- Verify seller ownership.
- Verify order status is PENDING.
- Change status to REJECTED.
- Leave inventory unchanged.

## Cancel order request

`POST /api/orders/{id}/cancel`

Only the buyer can cancel a PENDING order in V1.

Since stock has not been deducted for pending orders, cancellation does not change inventory.

## Complete order request

`POST /api/orders/{id}/complete`

Only the seller can mark an ACCEPTED order as COMPLETED in the basic V1 workflow.

## Order status transitions

```text
                 PENDING
                /   |   \
               /    |    \
       ACCEPTED   REJECTED  CANCELLED
           |
        COMPLETED
```

Invalid transitions must return HTTP 409.

## Important stock concurrency rule

Inventory is not reserved when an order is placed.

Example:
- Available listing quantity: 100
- Buyer A orders 60.
- Buyer B orders 50.
- Both orders remain PENDING.
- Seller attempts to accept Buyer A's order: succeeds, quantity becomes 40.
- Seller attempts to accept Buyer B's order: fails with insufficient stock.

The backend must use database transactions and appropriate row-level locking or equivalent concurrency control to prevent two sellers' acceptance operations from overselling the same stock.

# 11. Dashboard APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/dashboard/summary | Dashboard statistics |
| GET | /api/dashboard/recent-orders | Recent orders |
| GET | /api/dashboard/inventory-summary | Inventory overview |
| GET | /api/dashboard/listing-summary | Listing overview |

Example summary response:

```json
{
  "success": true,
  "message": "Dashboard summary retrieved",
  "data": {
    "totalProducts": 120,
    "totalInventoryQuantity": 4500,
    "activeListings": 18,
    "pendingOrders": 6,
    "completedOrders": 32,
    "totalSales": 25000.00,
    "totalPurchases": 12000.00
  }
}
```

Dashboard statistics must be calculated from database records belonging to the authenticated business.
The summary includes product and inventory totals, low-stock indicators, active and expired listings,
pending/accepted/completed and active order counts, and accepted/completed sales and purchase totals.
`recent-orders` is paginated with `page` (starting at 0) and `size` (1–100). The inventory and listing
summary endpoints expose the corresponding per-business breakdowns.

# 12. Image Upload API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/uploads/images | Upload product or listing image |

Request:
- Content-Type: `multipart/form-data`
- Field name: `file`

Response:

```json
{
  "success": true,
  "message": "Image uploaded successfully",
  "data": { "imageUrl": "https://example.com/uploads/uuid.png" }
}
```

Only authenticated users can upload images. The `file` part accepts valid JPEG or PNG content with a
matching MIME type and `.jpg`, `.jpeg` or `.png` filename extension. The server enforces the configured
maximum upload size, decodes the image, generates a unique filename, and returns a public URL; the
provided filename is never used for storage. Uploaded images are served under `/uploads/**`.
Product and listing create/update requests may store the returned URL in `imageUrl`. The Flyway V6
migration adds listing image persistence without changing V1–V5.

Local development uses configurable filesystem storage. The storage interface can be replaced by
object storage for production; filesystem paths are never included in API responses.

# 13. Standard API Response Format

All APIs must follow one response structure.

## Success

```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {},
  "timestamp": "2026-12-02T10:00:00Z"
}
```

## Paginated success

```json
{
  "success": true,
  "message": "Listings retrieved successfully",
  "data": {
    "content": [],
    "page": 0,
    "size": 10,
    "totalElements": 25,
    "totalPages": 3
  },
  "timestamp": "2026-12-02T10:00:00Z"
}
```

## Error

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "quantity",
      "message": "Quantity must be greater than zero"
    }
  ],
  "timestamp": "2026-12-02T10:00:00Z"
}
```

## HTTP status codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 204 | Successful deletion |
| 400 | Invalid input |
| 401 | Authentication required |
| 403 | Insufficient permission |
| 404 | Resource not found |
| 409 | Business conflict or insufficient stock |
| 413 | Uploaded file too large |
| 415 | Unsupported file format |
| 500 | Internal server error |

# 14. Shared Data Conventions

- IDs: UUID strings.
- Dates: ISO 8601, `YYYY-MM-DD`.
- Timestamps: ISO 8601 UTC.
- Money: decimal values; backend uses Java BigDecimal and PostgreSQL NUMERIC.
- Quantity: decimal values, with unit specified.
- JSON property names: camelCase.
- Enum values: uppercase.
- Empty collections: `[]`, not `null`.
- Missing optional values: `null`.
- All prices and order totals must be calculated by the backend.

# 15. Frontend Routes

| Route | Page | Access |
|---|---|---|
| /login | Login | Public |
| /register | Register | Public |
| /dashboard | Dashboard | Authenticated |
| /inventory | Inventory | canSell |
| /marketplace | Marketplace | canBuy or canSell |
| /marketplace/:id | Listing details | Authenticated |
| /listings | My listings | canSell |
| /orders | My orders | Authenticated |
| /orders/:id | Order details | Authenticated |
| /profile | Business profile | Authenticated |

# 16. Frontend Integration Requirements

The frontend must:

1. Use a central API service.
2. Read the backend base URL from `VITE_API_BASE_URL`.
3. Attach access tokens to protected API calls.
4. Handle expired tokens.
5. Handle 401, 403, 404 and 409 responses.
6. Display loading, empty and error states.
7. Use the backend response structure.
8. Use TypeScript interfaces matching backend DTOs.
9. Never calculate final order prices independently.
10. Never assume an order has been accepted until the backend confirms it.

Suggested environment file:

```env
VITE_API_BASE_URL=http://localhost:8080/api
```

# 17. Backend Package Structure

```text
com.shelvesense
  config/
  common/
    dto/
    exception/
  auth/
    controller/
    service/
    dto/
  user/
    entity/
    repository/
    service/
    controller/
  business/
    entity/
    repository/
    service/
    controller/
  product/
    entity/
    repository/
    service/
    controller/
  inventory/
    entity/
    repository/
    service/
    controller/
  listing/
    entity/
    repository/
    service/
    controller/
  order/
    entity/
    repository/
    service/
    controller/
  dashboard/
    controller/
    service/
  upload/
    controller/
    service/
```

Controllers must use DTOs rather than exposing database entities directly.

# 18. Team Ownership

| Member | Module |
|---|---|
| Member 1 — Project Lead | Architecture, Docker, API contract, integration, dashboard foundation, testing |
| Member 2 | Authentication, users, businesses |
| Member 3 | Products, inventory, listings |
| Member 4 | Frontend, marketplace UI, orders UI and integration |

Members must coordinate before changing shared DTOs, entity relationships or endpoints.

# 19. Phase 1 Completion Criteria

The MVP is considered integrated when:

1. A user registers a business.
2. A user logs in.
3. A business can act as both buyer and seller.
4. A seller adds products and inventory.
5. A seller publishes surplus listings.
6. A buyer browses and filters listings.
7. A buyer places an order.
8. The order remains PENDING.
9. Inventory remains unchanged while pending.
10. The seller accepts or rejects the order.
11. Stock is deducted only after acceptance.
12. Insufficient stock prevents acceptance.
13. Buyer and seller can view the correct order status.
14. All records persist in PostgreSQL after restart.

# 20. Future Compatibility

The architecture should allow later addition of:

**Phase 2 — Inventory Intelligence**
- Stock risk analysis.
- Unsold stock prediction.
- Discount recommendations.
- Buyer-product matching.
- Analytics.

**Phase 3 — Developer Integration Toolkit**
- POS/ERP integrations.
- API keys.
- External inventory synchronization.
- Webhooks.
- Integration logs.
- Developer simulator.
- OpenAPI documentation.

**Phase 4 — Advanced Features**
- Collective buying.
- Logistics.
- Multi-warehouse inventory.
- Barcode/OCR.
- Optional machine learning.

These features are not required to complete Phase 1.

# 21. Contract Change Policy

1. No member should independently change shared API field names.
2. Changes to endpoints must be communicated to all affected developers.
3. Update this contract whenever a change is approved.
4. Frontend developers may use mock data, but the mock structure must match this contract.
5. Backend developers must implement the documented response formats.
6. Member 1 coordinates integration and approves contract changes.

---

**SHELFSENSE — BACKEND & FRONTEND INTEGRATION CONTRACT V1.1**

One shared contract. Four development owners. One integrated application.