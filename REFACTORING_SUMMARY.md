# Authentication Refactoring Summary

## Overview
Successfully refactored the authentication module to use a **2-step registration flow** where user data is stored directly in the `users` table with a `pending` status, eliminating the need for a separate `registration_sessions` table.

## Key Changes

### 1. User Model Updates (`src/users/models/user.model.ts`)
Added new fields to the User interface:
- `userId`: UUID for unique user identification
- `status`: User status ('pending' | 'active' | 'inactive' | 'blocked')
- `isPhoneVerified`: Boolean flag for phone verification status

### 2. Database Schema Updates (`src/common/services/clickhouse.service.ts`)
**Users Table:**
- Added `userId String` as PRIMARY KEY (replaces `mobile`)
- Added `status String DEFAULT 'pending'`
- Added `isPhoneVerified UInt8 DEFAULT 0`
- Changed PRIMARY KEY from `mobile` to `userId`

**Removed:**
- `registration_sessions` table (no longer needed)

### 3. Repository Updates (`src/users/users.repository.ts`)
**New Methods:**
- `activateUser(mobile, pinHash)`: Sets status='active', isPhoneVerified=true, and pinHash

**Updated Methods:**
- `findByMobile()`: Now selects userId, status, isPhoneVerified
- `updateUser()`: Added support for status and isPhoneVerified updates

### 4. Service Updates

**Users Service (`src/users/users.service.ts`):**
- Added `activateUser()` method

**Auth Service (`src/auth/auth.service.ts`):**
- **Removed:** `RegistrationSessionService` dependency
- **Removed:** 3-step registration flow (register → verify-otp → complete-registration)
- **Added:** 2-step registration flow:
  1. `register()`: Creates user with status='pending', sends OTP
  2. `verifyOtpAndSetPin()`: Verifies OTP, sets PIN, activates user
- **Updated:** `validateUser()`: Now checks if user status is 'active' before allowing login

### 5. Controller Updates (`src/auth/auth.controller.ts`)
**Removed Endpoints:**
- `POST /auth/verify-registration-otp`
- `POST /auth/complete-registration`

**New Endpoint:**
- `POST /auth/verify-otp-and-set-pin`: Combines OTP verification and PIN setup

**Updated Endpoint:**
- `POST /auth/register`: Now creates pending user immediately

### 6. DTOs
**Created:**
- `verify-otp-and-set-pin.dto.ts`: Combined DTO for OTP verification and PIN setup

**Removed:**
- `verify-registration-otp.dto.ts`
- `complete-registration.dto.ts`

### 7. Removed Files
- `src/common/services/registration-session.service.ts`
- `src/auth/dtos/verify-registration-otp.dto.ts`
- `src/auth/dtos/complete-registration.dto.ts`

### 8. Module Updates (`src/common/database.module.ts`)
Removed `RegistrationSessionService` from providers and exports.

### 9. API Tests (`api-tests.http`)
Updated to reflect the new 2-step flow:
- **Step 1:** Register (creates pending user, sends OTP)
- **Step 2:** Verify OTP and Set PIN (activates user, returns tokens)

## New Registration Flow

### Step 1: Register
```http
POST /auth/register
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "mobile": "+919137319805",
  "role": "merchant"
}
```

**Response:**
```json
{
  "message": "OTP sent successfully. Please verify OTP and set PIN to complete registration.",
  "request_id": "...",
  "userId": "uuid-here",
  "otp": "123456"  // Only in development
}
```

**Backend Actions:**
1. Generates UUID for userId
2. Creates user with status='pending', isPhoneVerified=false
3. Sends OTP to mobile

### Step 2: Verify OTP and Set PIN
```http
POST /auth/verify-otp-and-set-pin
{
  "mobile": "+919137319805",
  "otp": "123456",
  "pin": "1234"
}
```

**Response:**
```json
{
  "user": {
    "userId": "uuid",
    "mobile": "+919137319805",
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "roles": ["merchant"],
    "status": "active",
    "isPhoneVerified": true
  },
  "message": "Registration completed successfully. You are now logged in."
}
```

**Backend Actions:**
1. Verifies OTP
2. Checks user exists and is in 'pending' status
3. Hashes PIN
4. Updates user: status='active', isPhoneVerified=true, pinHash=hashed
5. Generates JWT tokens and sets HTTP-only cookies
6. Returns user data and tokens

## Benefits of New Approach

1. **Simpler Flow:** 2 steps instead of 3
2. **No Temporary Storage:** No need for registration_sessions table
3. **Data Integrity:** User data stored immediately in main table
4. **Clear User States:** Easy to track pending vs active users
5. **Cleaner Code:** Removed unnecessary service and DTOs
6. **Better UX:** Fewer API calls required

## User Lifecycle States

```
Register → PENDING (OTP sent, no PIN)
         ↓
Verify OTP & Set PIN → ACTIVE (ready to login)
                      ↓
                 Can be set to INACTIVE or BLOCKED by admin
```

## Security Considerations

1. Users in 'pending' status **cannot login** (validated in `validateUser()`)
2. OTP must be verified before activation
3. PIN is hashed using bcrypt before storage
4. Only 'active' users can authenticate
5. All tokens are stored as HTTP-only cookies

## Database Consistency

- ClickHouse uses UInt8 (0/1) for boolean fields
- Automatic conversion in repository layer
- userId is now the PRIMARY KEY for better performance
- Status field uses String type for flexibility

## Testing

The application has been built successfully and is running. Use the `api-tests.http` file to test the complete flow:

1. Run Step 1 (Register)
2. Copy the OTP from response
3. Run Step 2 (Verify OTP and Set PIN) with the copied OTP
4. User should be activated and logged in
5. Test login with the same credentials

## Migration Notes

**For existing deployments:**
1. Backup existing `users` table
2. The new schema will be created automatically on first run
3. No existing users will be affected (already have userId from previous implementation)
4. Old registration sessions will be ignored (table removed)

## Files Modified

- `src/users/models/user.model.ts`
- `src/common/services/clickhouse.service.ts`
- `src/users/users.repository.ts`
- `src/users/users.service.ts`
- `src/auth/auth.service.ts`
- `src/auth/auth.controller.ts`
- `src/auth/dtos/roles.enum.ts`
- `src/common/database.module.ts`
- `api-tests.http`

## Files Created

- `src/auth/dtos/verify-otp-and-set-pin.dto.ts`

## Files Removed

- `src/common/services/registration-session.service.ts`
- `src/auth/dtos/verify-registration-otp.dto.ts`
- `src/auth/dtos/complete-registration.dto.ts`

---

**Refactoring completed successfully! ✅**

All TypeScript compilation errors resolved.
Application running without issues.

