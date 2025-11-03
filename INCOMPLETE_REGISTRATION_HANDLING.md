# Handling Incomplete Registration

## Problem Statement

**Scenario:**
```
Day 1, 9:00 AM: User registers → Status: 'pending', OTP sent
Day 1, 9:01 AM: User closes app (doesn't verify)
Day 2, 10:00 AM: User tries to register again
                 ❓ What should happen?
```

---

## Solution Options

### **Option 1: Resend OTP (Recommended ⭐)**

**Flow:**
1. User tries to register with existing mobile
2. Check if user exists
3. If user exists with status='pending':
   - ✅ Update user data (if changed)
   - ✅ Send new OTP
   - ✅ Return success with message
4. User continues registration

**Pros:**
- ✅ Best user experience
- ✅ User doesn't need to remember they started before
- ✅ Handles accidental closures gracefully
- ✅ User can update info (name, email) if they made a mistake

**Cons:**
- ⚠️ Potential for OTP spam (mitigated with rate limiting)

---

### **Option 2: Return Existing User with Instruction**

**Flow:**
1. User tries to register
2. Check if user exists with status='pending'
3. Return error: "Registration already started. Please verify OTP."
4. Frontend shows "Verify OTP" screen instead of register

**Pros:**
- ✅ Clear indication that registration was started
- ✅ Forces user to complete the flow

**Cons:**
- ❌ User might not have the OTP anymore
- ❌ Requires separate "resend OTP" endpoint
- ❌ Confusing if user doesn't remember registering

---

### **Option 3: Allow Re-registration with OTP Verification**

**Flow:**
1. User tries to register
2. Check if user exists with status='pending' or 'otp_verified'
3. Allow re-registration with same mobile
4. Send new OTP
5. Continue normal flow

**Pros:**
- ✅ Flexible for all pending states
- ✅ Handles both 'pending' and 'otp_verified' states

**Cons:**
- ⚠️ Slightly more complex logic

---

### **Option 4: Auto-cleanup Old Pending Users**

**Flow:**
1. Periodic cleanup job (cron)
2. Delete users with status='pending' older than 24 hours
3. User can freely register again

**Pros:**
- ✅ Clean database
- ✅ Simple registration logic

**Cons:**
- ❌ Requires cron/scheduler setup
- ❌ User loses data if they come back after 24 hours

---

## Recommended Implementation

### **Option 1 + Rate Limiting (Best Solution)**

Combine the flexibility of resending OTP with protection against abuse.

---

## Code Implementation

### **Step 1: Update Register Method**

**File:** `src/auth/auth.service.ts`

```typescript
async register(registerDto: RegisterDto) {
  // 1. Check if user already exists
  const existingUser = await this.usersService.findByMobile(registerDto.mobile);
  
  if (existingUser) {
    // Handle different statuses
    switch (existingUser.status) {
      case UserStatus.ACTIVE:
        // User is fully registered and active
        throw new ConflictException(
          'This mobile number is already registered. Please login instead.'
        );
      
      case UserStatus.OTP_VERIFIED:
        // User verified OTP but didn't set PIN
        throw new ConflictException(
          'Registration incomplete. Please set your PIN to complete registration.',
          'OTP_VERIFIED' // Error code for frontend
        );
      
      case UserStatus.PENDING:
        // User started registration but didn't verify OTP
        // ✅ ALLOW RE-REGISTRATION: Update user and resend OTP
        return await this.handlePendingRegistration(existingUser, registerDto);
      
      case UserStatus.BLOCKED:
      case UserStatus.INACTIVE:
        throw new ConflictException(
          'This account has been disabled. Please contact support.'
        );
    }
  }

  // 2. New user - proceed with normal registration
  const userId = uuidv4();

  const user = await this.usersService.createUser({
    userId,
    mobile: registerDto.mobile,
    firstName: registerDto.firstName,
    lastName: registerDto.lastName,
    email: registerDto.email,
    roles: [registerDto.role],
    status: UserStatus.PENDING,
    isPhoneVerified: false,
  });

  // 3. Send OTP
  const otpResult = await this.notificationService.sendOTP(registerDto.mobile);

  return {
    message: 'OTP sent successfully. Please verify OTP and set PIN to complete registration.',
    request_id: otpResult.request_id,
    userId: user.userId,
    otp: otpResult.otp,
  };
}

/**
 * Handle re-registration for pending users
 */
private async handlePendingRegistration(
  existingUser: User,
  registerDto: RegisterDto
) {
  // 1. Update user data (in case they want to correct info)
  await this.usersService.updateUser(registerDto.mobile, {
    firstName: registerDto.firstName,
    lastName: registerDto.lastName,
    email: registerDto.email,
    roles: [registerDto.role],
  });

  // 2. Send new OTP
  const otpResult = await this.notificationService.sendOTP(registerDto.mobile);

  return {
    message: 'Registration was incomplete. A new OTP has been sent. Please verify to continue.',
    request_id: otpResult.request_id,
    userId: existingUser.userId,
    otp: otpResult.otp,
    isRetry: true, // Flag to indicate this is a retry
  };
}
```

---

### **Step 2: Handle OTP Verified State**

When user verified OTP but didn't set PIN, provide a way to continue:

**Add a new endpoint:**

```typescript
/**
 * Resend OTP for pending registrations
 */
@Public()
@Post('resend-registration-otp')
@HttpCode(HttpStatus.OK)
async resendRegistrationOTP(@Body() body: { mobile: string }) {
  return await this.authService.resendRegistrationOTP(body.mobile);
}
```

**Service method:**

```typescript
async resendRegistrationOTP(mobile: string) {
  const user = await this.usersService.findByMobile(mobile);
  
  if (!user) {
    throw new NotFoundException('User not found. Please register first.');
  }

  if (user.status === UserStatus.ACTIVE) {
    throw new ConflictException('User already active. Please login instead.');
  }

  // For both PENDING and OTP_VERIFIED states
  if (user.status === UserStatus.PENDING || user.status === UserStatus.OTP_VERIFIED) {
    // Reset to pending if was otp_verified
    if (user.status === UserStatus.OTP_VERIFIED) {
      await this.usersService.updateUser(mobile, {
        status: UserStatus.PENDING,
        isPhoneVerified: false,
      });
    }

    const otpResult = await this.notificationService.sendOTP(mobile);

    return {
      message: 'OTP sent successfully.',
      request_id: otpResult.request_id,
      otp: otpResult.otp,
    };
  }

  throw new BadRequestException('Invalid user status.');
}
```

---

### **Step 3: Add Rate Limiting (Security)**

Prevent OTP spam by limiting requests:

**Install package:**
```bash
npm install @nestjs/throttler
```

**Update auth.module.ts:**

```typescript
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([{
      ttl: 60000, // 60 seconds
      limit: 3,   // 3 requests per minute
    }]),
    // ... other imports
  ],
  // ...
})
export class AuthModule {}
```

**Apply to register endpoint:**

```typescript
import { Throttle } from '@nestjs/throttler';

@Public()
@Throttle({ default: { limit: 3, ttl: 60000 } }) // 3 requests per minute
@Post('register')
@HttpCode(HttpStatus.OK)
async register(@Body() registerDto: RegisterDto) {
  return await this.authService.register(registerDto);
}
```

---

### **Step 4: Frontend Handling**

**Register Screen Logic:**

```typescript
async function handleRegister(data) {
  try {
    const response = await axios.post('/auth/register', data);
    
    if (response.data.isRetry) {
      // Show message: "We found your incomplete registration"
      showMessage('Registration incomplete. New OTP sent!');
    } else {
      showMessage('OTP sent successfully!');
    }
    
    // Navigate to OTP verification screen
    navigate('/verify-otp', { 
      mobile: data.mobile,
      userId: response.data.userId 
    });
    
  } catch (error) {
    if (error.response?.status === 409) {
      const errorCode = error.response.data.error;
      
      switch (errorCode) {
        case 'ACTIVE':
          // User already registered
          showError('This number is already registered. Please login.');
          navigate('/login');
          break;
          
        case 'OTP_VERIFIED':
          // User verified OTP but didn't set PIN
          showMessage('Please complete your registration by setting a PIN.');
          navigate('/set-pin', { mobile: data.mobile });
          break;
          
        default:
          showError(error.response.data.message);
      }
    }
  }
}
```

---

## User Flow Examples

### **Scenario 1: User Registers, Forgets, Tries Again**

```
Day 1, 9:00 AM:
├─ POST /auth/register { mobile: "+919137319804", ... }
├─ User created: status='pending'
├─ OTP sent: "123456"
└─ User closes app ❌

Day 2, 10:00 AM:
├─ POST /auth/register { mobile: "+919137319804", ... }
├─ System detects: User exists with status='pending'
├─ System updates: User data (if changed)
├─ System sends: New OTP "789012"
├─ Response: { message: "Registration incomplete. New OTP sent.", isRetry: true }
└─ User can now verify OTP ✅
```

---

### **Scenario 2: User Verifies OTP but Doesn't Set PIN**

```
Day 1, 9:00 AM:
├─ POST /auth/register
├─ POST /auth/verify-registration-otp
├─ User status: 'otp_verified'
└─ User closes app (didn't set PIN) ❌

Day 1, 10:00 PM:
├─ POST /auth/register { mobile: "+919137319804", ... }
├─ Response: 409 Conflict
├─ Error: "Registration incomplete. Please set PIN."
├─ Frontend detects error code: 'OTP_VERIFIED'
└─ Frontend navigates to: /set-pin ✅
```

---

### **Scenario 3: User Completes Registration**

```
Day 1, 9:00 AM:
├─ POST /auth/register
├─ POST /auth/verify-registration-otp  
├─ POST /auth/set-registration-pin
└─ User status: 'active' ✅

Day 2, 10:00 AM:
├─ POST /auth/register { mobile: "+919137319804", ... }
├─ Response: 409 Conflict
├─ Message: "Mobile number already registered. Please login."
└─ Frontend navigates to: /login ✅
```

---

## Database State Management

### **User Status Transitions**

```
Registration Started
    ↓
status = 'pending'
isPhoneVerified = false
    ↓
    ├─ Scenario A: User verifies OTP
    │   ↓
    │   status = 'otp_verified'
    │   isPhoneVerified = true
    │   ↓
    │   ├─ User sets PIN → status = 'active' ✅
    │   └─ User doesn't set PIN → Can retry later
    │
    └─ Scenario B: User doesn't verify OTP
        ↓
        status = 'pending'
        ↓
        User tries to register again → Resend OTP ✅
```

---

## Additional Features

### **1. OTP Expiry Tracking**

Add `otpSentAt` field to track when OTP was last sent:

```typescript
// In users table
otpSentAt: DateTime

// When sending OTP
await this.usersService.updateUser(mobile, {
  otpSentAt: new Date(),
});

// When user tries to register again quickly
const timeSinceLastOTP = Date.now() - user.otpSentAt.getTime();
if (timeSinceLastOTP < 60000) { // 1 minute
  throw new BadRequestException(
    `Please wait ${60 - Math.floor(timeSinceLastOTP / 1000)} seconds before requesting a new OTP.`
  );
}
```

---

### **2. Registration Attempt Counter**

Track how many times user tried to register:

```typescript
// In users table
registrationAttempts: UInt8 DEFAULT 0

// On each registration retry
if (existingUser.registrationAttempts >= 5) {
  throw new TooManyRequestsException(
    'Too many registration attempts. Please contact support.'
  );
}

await this.usersService.updateUser(mobile, {
  registrationAttempts: existingUser.registrationAttempts + 1,
});
```

---

### **3. Auto-cleanup Job (Optional)**

Clean up old pending registrations:

```typescript
// Create a cron job
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class CleanupService {
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupPendingUsers() {
    // Delete users pending for more than 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    await this.clickhouse.delete(
      `DELETE FROM users 
       WHERE status = 'pending' 
       AND createdOn < '${formatDateTimeForDB(sevenDaysAgo)}'`
    );
  }
}
```

---

## API Endpoints Summary

| Endpoint | Purpose | Status Handled |
|----------|---------|----------------|
| `POST /auth/register` | Start/retry registration | pending, active, otp_verified |
| `POST /auth/verify-registration-otp` | Verify OTP | pending |
| `POST /auth/set-registration-pin` | Set PIN & activate | otp_verified |
| `POST /auth/resend-registration-otp` | Resend OTP | pending, otp_verified |
| `POST /auth/login` | Login | active only |

---

## Error Responses

### **Already Active**
```json
{
  "statusCode": 409,
  "message": "This mobile number is already registered. Please login instead.",
  "error": "ALREADY_ACTIVE"
}
```

### **OTP Verified, Need PIN**
```json
{
  "statusCode": 409,
  "message": "Registration incomplete. Please set your PIN to complete registration.",
  "error": "OTP_VERIFIED"
}
```

### **Pending, Resend OTP**
```json
{
  "statusCode": 200,
  "message": "Registration was incomplete. A new OTP has been sent.",
  "userId": "...",
  "request_id": "...",
  "otp": "...",
  "isRetry": true
}
```

---

## Recommended Solution Summary

✅ **Implement Option 1 with enhancements:**

1. **Allow re-registration for 'pending' users**
   - Update user data if changed
   - Send new OTP
   - Clear indication it's a retry

2. **Handle 'otp_verified' users**
   - Direct them to set PIN
   - Or allow OTP resend if they want

3. **Add rate limiting**
   - Prevent OTP spam
   - 3 requests per minute

4. **Track attempts**
   - Prevent abuse
   - Auto-cleanup after 7 days (optional)

5. **Clear error messages**
   - Tell user exactly what to do
   - Different messages for different states

---

## Benefits

✅ **User-Friendly:**
- User never gets "stuck"
- Can retry without confusion
- Works even after app closure

✅ **Secure:**
- Rate limiting prevents spam
- Old OTPs expire
- Each state is validated

✅ **Clean:**
- Database doesn't fill with incomplete registrations
- Auto-cleanup removes old data
- Clear state transitions

---

**This is the production-ready approach used by major apps like WhatsApp, Telegram, etc!** 🚀

