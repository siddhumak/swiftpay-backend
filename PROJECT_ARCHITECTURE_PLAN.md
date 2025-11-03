# AutoPay Service v2 - Complete Architecture & Implementation Plan

## 🎯 Project Overview

**AutoPay Service v2** - Multi-tenant B2B2C recurring payment and EMI management platform for India.

**Purpose**: Enable merchants to onboard customers and process recurring payments/EMIs through UPI, NACH, and other payment methods.

---

## 👥 User Roles & Hierarchy

```
Platform Admin (Super Admin)
    │
    ├── Merchant 1 (Business Owner)
    │   │
    │   ├── Merchant Staff (Support/Operations)
    │   │
    │   └── Customer 1 (End Consumer)
    │   │   ├── EMI Plan 1
    │   │   └── Mandate 1 (UPI/NACH)
    │   │
    │   └── Customer 2
    │       └── ...
    │
    └── Merchant 2
        └── ...
```

### Role Definitions

| Role | Description | Permissions |
|------|-------------|-------------|
| **SUPER_ADMIN** | Platform operator | Full system access, merchant management |
| **MERCHANT** | Business owner | Manage customers, plans, mandates, own analytics |
| **MERCHANT_STAFF** | Merchant employee | Limited merchant operations, customer support |
| **CUSTOMER** | End consumer | Self-onboarding, view own data, make payments |

---

## 📋 Phase-by-Phase Implementation Plan

### **Phase 1: Enhanced Authentication & Authorization** ✅ (Current - Enhance)

**Status**: Basic auth exists, need to enhance for multi-tenant

#### 1.1 Enhance User Model
- Add `merchantId` (for merchants & customers)
- Add `parentMerchantId` (for merchant staff)
- Add tenant isolation
- Add profile completion flags

#### 1.2 Role-Based Access Control
- Implement role hierarchy
- Merchant-scoped data access
- Customer-scoped data access

#### 1.3 Auth Endpoints
- `POST /auth/signup` - Register (Admin/Merchant/Customer)
- `POST /auth/login` - Login
- `POST /auth/logout` - Logout
- `GET /auth/profile` - Get user profile
- `PUT /auth/profile` - Update profile
- `POST /auth/refresh` - Refresh token

**Files to Create/Update**:
- `src/users/models/user.model.ts` - Enhanced user model
- `src/auth/dtos/register-user.dto.ts` - Add merchant/customer types
- `src/auth/guards/roles.guard.ts` - Enhanced role checking
- `src/auth/guards/tenant.guard.ts` - Tenant isolation guard

---

### **Phase 2: Merchant Management Module**

#### 2.1 Merchant Domain
**Purpose**: Manage merchants (businesses)

**Endpoints**:
- `POST /merchants` - Create merchant (Admin only)
- `GET /merchants` - List merchants (Admin only)
- `GET /merchants/:id` - Get merchant details
- `PUT /merchants/:id` - Update merchant
- `POST /merchants/:id/verify-gst` - Verify GST number
- `GET /merchants/:id/settings` - Get merchant settings
- `PUT /merchants/:id/settings` - Update merchant settings

**Files Structure**:
```
src/merchants/
├── merchants.module.ts
├── merchants.controller.ts
├── merchants.service.ts
├── merchants.repository.ts
├── dtos/
│   ├── create-merchant.dto.ts
│   ├── update-merchant.dto.ts
│   └── merchant-settings.dto.ts
└── models/
    └── merchant.model.ts
```

**ClickHouse Tables**:
- `merchants` - Merchant information
- `merchant_settings` - Merchant configuration & branding

---

### **Phase 3: Customer Management Module**

#### 3.1 Customer Domain
**Purpose**: Manage customers (end consumers)

**Endpoints**:
- `POST /customers` - Create customer (Walk-in onboarding)
- `GET /customers` - List customers (Merchant scoped)
- `GET /customers/:id` - Get customer details
- `PUT /customers/:id` - Update customer
- `GET /customers/:id/mandates` - Get customer mandates
- `GET /customers/:id/transactions` - Get customer transactions

**Files Structure**:
```
src/customers/
├── customers.module.ts
├── customers.controller.ts
├── customers.service.ts
├── customers.repository.ts
├── dtos/
│   ├── create-customer.dto.ts
│   ├── update-customer.dto.ts
│   └── customer-filter.dto.ts
└── models/
    └── customer.model.ts
```

**ClickHouse Tables**:
- `customers` - Customer information
- `customer_addresses` - Customer addresses

---

### **Phase 4: Invitation & Self-Onboarding Module**

#### 4.1 Invitation System
**Purpose**: Merchant sends invitation links/SMS to customers

**Endpoints**:
- `POST /invitations` - Create invitation (Merchant)
- `GET /invitations/:token` - Get invitation details (Public)
- `POST /invitations/:token/accept` - Accept invitation (Customer self-onboarding)
- `GET /invitations` - List invitations (Merchant)

**Files Structure**:
```
src/invitations/
├── invitations.module.ts
├── invitations.controller.ts
├── invitations.service.ts
├── invitations.repository.ts
├── dtos/
│   ├── create-invitation.dto.ts
│   └── accept-invitation.dto.ts
└── models/
    └── invitation.model.ts
```

**ClickHouse Tables**:
- `invitations` - Invitation records with tokens

---

### **Phase 5: KYC & Verification Module**

#### 5.1 KYC Management
**Purpose**: Handle KYC verification (Aadhaar, PAN, GST, Bank)

**Endpoints**:
- `POST /kyc/aadhaar` - Verify Aadhaar
- `POST /kyc/pan` - Verify PAN
- `POST /kyc/gst` - Verify GST (Merchant)
- `POST /kyc/bank` - Verify bank account
- `POST /kyc/documents` - Upload documents
- `GET /kyc/status/:customerId` - Get KYC status

**Files Structure**:
```
src/kyc/
├── kyc.module.ts
├── kyc.controller.ts
├── kyc.service.ts
├── verification/
│   ├── aadhaar-verification.service.ts
│   ├── pan-verification.service.ts
│   ├── gst-verification.service.ts
│   └── bank-verification.service.ts
├── dtos/
│   ├── verify-aadhaar.dto.ts
│   ├── verify-pan.dto.ts
│   └── upload-document.dto.ts
└── models/
    └── kyc-status.model.ts
```

**ClickHouse Tables**:
- `aadhaar_verifications` - Aadhaar verification records
- `pan_verifications` - PAN verification records
- `gst_verifications` - GST verification records
- `verify_bank_mobile` - Bank verification records
- `customer_verifications` - Customer KYC status
- `customer_documents` - Document uploads

---

### **Phase 6: EMI Plan Management Module**

#### 6.1 EMI Plans
**Purpose**: Manage EMI plans for merchants

**Endpoints**:
- `POST /emi-plans` - Create EMI plan (Merchant)
- `GET /emi-plans` - List EMI plans (Merchant scoped)
- `GET /emi-plans/:id` - Get EMI plan details
- `PUT /emi-plans/:id` - Update EMI plan
- `DELETE /emi-plans/:id` - Delete EMI plan
- `POST /emi-plans/:id/assign` - Assign plan to customer

**Files Structure**:
```
src/emi-plans/
├── emi-plans.module.ts
├── emi-plans.controller.ts
├── emi-plans.service.ts
├── emi-plans.repository.ts
├── dtos/
│   ├── create-emi-plan.dto.ts
│   ├── update-emi-plan.dto.ts
│   └── assign-plan.dto.ts
└── models/
    └── emi-plan.model.ts
```

**ClickHouse Tables**:
- `emi_plans` - EMI plan configurations
- `customer_emiplans` - Customer-Plan mappings

---

### **Phase 7: Payment Mandate Management Module**

#### 7.1 Mandate System
**Purpose**: Manage recurring payment mandates (UPI/NACH/ECS)

**Endpoints**:
- `POST /mandates` - Create mandate
- `GET /mandates` - List mandates (Scoped by role)
- `GET /mandates/:id` - Get mandate details
- `PUT /mandates/:id` - Update mandate
- `POST /mandates/:id/cancel` - Cancel mandate
- `POST /mandates/upi/qr` - Generate UPI QR for mandate setup
- `POST /mandates/nach/register` - Register NACH mandate

**Files Structure**:
```
src/mandates/
├── mandates.module.ts
├── mandates.controller.ts
├── mandates.service.ts
├── mandates.repository.ts
├── providers/
│   ├── upi-provider.service.ts
│   ├── nach-provider.service.ts
│   └── ecs-provider.service.ts
├── dtos/
│   ├── create-mandate.dto.ts
│   └── mandate-filter.dto.ts
└── models/
    └── mandate.model.ts
```

**ClickHouse Tables**:
- `mandates` - Payment mandates (UPI/NACH/ECS)

---

### **Phase 8: Transaction Management Module**

#### 8.1 Transaction Processing
**Purpose**: Handle payment transactions

**Endpoints**:
- `POST /transactions` - Create transaction
- `GET /transactions` - List transactions (Scoped)
- `GET /transactions/:id` - Get transaction details
- `POST /transactions/:id/process` - Process payment
- `POST /transactions/webhook` - Payment gateway webhook
- `GET /transactions/analytics` - Transaction analytics

**Files Structure**:
```
src/transactions/
├── transactions.module.ts
├── transactions.controller.ts
├── transactions.service.ts
├── transactions.repository.ts
├── processors/
│   ├── payment-processor.service.ts
│   └── webhook-handler.service.ts
├── dtos/
│   └── create-transaction.dto.ts
└── models/
    └── transaction.model.ts
```

**ClickHouse Tables**:
- `transactions` - Payment transactions

---

### **Phase 9: Documents & File Storage Module**

#### 9.1 Document Management
**Purpose**: Handle document uploads and storage

**Endpoints**:
- `POST /documents/upload` - Upload document
- `GET /documents/:id` - Get document
- `DELETE /documents/:id` - Delete document
- `GET /documents` - List documents (Scoped)

**Files Structure**:
```
src/documents/
├── documents.module.ts
├── documents.controller.ts
├── documents.service.ts
├── documents.repository.ts
└── models/
    └── document.model.ts
```

**ClickHouse Tables**:
- `documents` - Document metadata
- File storage: S3/Cloud Storage (external)

---

### **Phase 10: Analytics & Reporting Module**

#### 10.1 Analytics Service
**Purpose**: Provide analytics and reports

**Endpoints**:
- `GET /analytics/overview` - Dashboard overview (Role-based)
- `GET /analytics/transactions` - Transaction analytics
- `GET /analytics/customers` - Customer analytics
- `GET /analytics/reports/export` - Export reports

**Files Structure**:
```
src/analytics/
├── analytics.module.ts
├── analytics.controller.ts
├── analytics.service.ts
└── reports/
    ├── merchant-report.service.ts
    └── admin-report.service.ts
```

---

## 🗄️ Database Schema Overview (ClickHouse)

### Core Tables

| Table | Purpose |
|-------|---------|
| `users` | User accounts (admin, merchant, customer) |
| `merchants` | Merchant information |
| `merchant_settings` | Merchant configuration |
| `customers` | Customer information |
| `customer_addresses` | Customer addresses |
| `emi_plans` | EMI plan configurations |
| `customer_emiplans` | Customer-Plan assignments |
| `mandates` | Payment mandates (UPI/NACH/ECS) |
| `transactions` | Payment transactions |
| `invitations` | Merchant invitations |
| `aadhaar_verifications` | Aadhaar verification |
| `pan_verifications` | PAN verification |
| `gst_verifications` | GST verification |
| `verify_bank_mobile` | Bank verification |
| `customer_verifications` | Customer KYC status |
| `customer_documents` | Document metadata |
| `documents` | Document storage metadata |
| `sms` | SMS records (OTP, invitations) |

---

## 🔐 Security & Compliance

### Multi-Tenant Isolation
- Row-level security based on `merchantId`
- Tenant guard ensures data isolation
- Admin can access all tenants
- Merchant can only access own data
- Customer can only access own data

### KYC Compliance
- Automated verification workflows
- Document storage and retention
- Audit trails for compliance
- Status tracking and notifications

---

## 📦 Module Dependencies

```
AppModule
├── ConfigModule (Global)
├── DatabaseModule (Global)
├── AuthModule
│   ├── UsersModule
│   └── NotificationModule
├── MerchantsModule
├── CustomersModule
├── InvitationsModule
├── KYCModule
├── EMIPlansModule
├── MandatesModule
├── TransactionsModule
├── DocumentsModule
└── AnalyticsModule
```

---

## 🚀 Implementation Roadmap

### Sprint 1: Enhanced Auth (Week 1)
- ✅ Basic auth exists
- ⏳ Enhance for multi-tenant
- ⏳ Add tenant guards
- ⏳ Add profile endpoints

### Sprint 2: Merchant Module (Week 2)
- Create merchant domain
- Merchant CRUD operations
- Merchant settings

### Sprint 3: Customer Module (Week 3)
- Create customer domain
- Walk-in onboarding
- Customer management

### Sprint 4: Invitations (Week 4)
- Invitation system
- Self-onboarding flow
- SMS/Link generation

### Sprint 5: KYC Module (Week 5-6)
- Aadhaar verification
- PAN verification
- Bank verification
- Document upload

### Sprint 6: EMI Plans (Week 7)
- EMI plan management
- Plan assignment
- Interest calculations

### Sprint 7: Mandates (Week 8-9)
- UPI mandate setup
- NACH mandate registration
- Mandate management

### Sprint 8: Transactions (Week 10-11)
- Transaction processing
- Payment gateway integration
- Webhook handling

### Sprint 9: Documents & Analytics (Week 12)
- Document storage
- Analytics & reporting

---

## 🎯 Next Steps (Immediate)

### Step 1: Enhance Auth for Multi-Tenant

1. **Update User Model**:
   - Add `merchantId` (nullable - only for merchants & customers)
   - Add `parentMerchantId` (for merchant staff)
   - Add `tenantType` (platform, merchant, customer)

2. **Create Tenant Guard**:
   - Ensures merchants can only access their own data
   - Customers can only access their own data
   - Admins can access all data

3. **Update Auth Endpoints**:
   - Registration with role and merchant assignment
   - Profile endpoints with tenant scoping

4. **Update Roles**:
   - Add MERCHANT, MERCHANT_STAFF roles
   - Implement role hierarchy

---

This is your complete architecture plan. Should I start with **Phase 1: Enhanced Authentication & Authorization** for multi-tenant support?

