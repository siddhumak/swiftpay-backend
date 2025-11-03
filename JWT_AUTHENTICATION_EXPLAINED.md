# JWT Authentication - Complete Explanation

## 🔐 Overview

Your authentication system uses **JWT (JSON Web Tokens)** for stateless authentication. Tokens are stored in **HTTP-only cookies** for security.

---

## 📦 Token Types in Your System

Your system uses **3 types of JWT tokens**:

### 1. **Access Token** (Regular Authentication)
- **Purpose**: Authenticate API requests
- **Expiry**: 15 minutes (configurable via `JWT_ACCESS_TOKEN_EXPIRATION_TIME`)
- **Stored**: HTTP-only cookie named `access_token`
- **Usage**: Sent automatically with every request via cookie

### 2. **Refresh Token** (Token Renewal)
- **Purpose**: Get new access tokens without re-login
- **Expiry**: 7 days (configurable via `JWT_REFRESH_TOKEN_EXPIRATION_TIME`)
- **Stored**: HTTP-only cookie named `refresh_token`
- **Usage**: Used to refresh expired access tokens

### 3. **Session Token** (Registration Flow)
- **Purpose**: Complete registration after OTP verification
- **Expiry**: 10 minutes (hardcoded)
- **Stored**: Returned in response body (not cookie)
- **Usage**: Single-use token to complete registration

---

## 🔄 Complete JWT Flow

### Flow 1: Registration & Token Generation

```
┌─────────────────────────────────────────────────────────────┐
│ STEP 1: User Registers                                      │
├─────────────────────────────────────────────────────────────┤
│ POST /auth/register                                          │
│   → Creates registration session                            │
│   → Sends OTP                                               │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ STEP 2: User Verifies OTP                                   │
├─────────────────────────────────────────────────────────────┤
│ POST /auth/verify-registration-otp                         │
│   → Validates OTP                                           │
│   → Generates SESSION TOKEN (10 min expiry)                │
│   → Returns session_token in response                       │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ STEP 3: User Completes Registration                         │
├─────────────────────────────────────────────────────────────┤
│ POST /auth/complete-registration                            │
│   Authorization: Bearer {session_token}                       │
│   → Validates session token                                 │
│   → Creates user in database                                │
│   → Generates ACCESS TOKEN + REFRESH TOKEN                │
│   → Sets cookies (access_token, refresh_token)            │
│   → Returns user data                                       │
└─────────────────────────────────────────────────────────────┘
```

---

### Flow 2: Login & Token Generation

```
┌─────────────────────────────────────────────────────────────┐
│ POST /auth/login                                             │
├─────────────────────────────────────────────────────────────┤
│ Body: { mobile, pin }                                        │
│   → Validates mobile + PIN                                   │
│   → Generates ACCESS TOKEN + REFRESH TOKEN                 │
│   → Sets HTTP-only cookies                                   │
│   → Returns user data                                         │
└─────────────────────────────────────────────────────────────┘
```

---

### Flow 3: Accessing Protected Routes

```
┌─────────────────────────────────────────────────────────────┐
│ Client Request to Protected Route                           │
├─────────────────────────────────────────────────────────────┤
│ GET /api/protected-endpoint                                  │
│   Cookie: access_token=eyJhbGciOiJIUzI1NiIs...              │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ JwtAuthGuard (Global Guard)                                 │
├─────────────────────────────────────────────────────────────┤
│   → Checks if route is @Public()                            │
│   → If public, allow access                                  │
│   → If protected, proceed to JwtStrategy                    │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ JwtStrategy (Passport Strategy)                             │
├─────────────────────────────────────────────────────────────┤
│   → Extracts token from cookie (access_token)               │
│   → Verifies token signature with JWT_SECRET               │
│   → Checks token expiration                                 │
│   → Extracts payload: { sub, email, roles }               │
│   → Calls validate() method                                 │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ validate() Method                                            │
├─────────────────────────────────────────────────────────────┤
│   → Returns user object:                                    │
│     { mobile, email, roles }                                │
│   → Attaches to req.user                                     │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ Controller Handler                                           │
├─────────────────────────────────────────────────────────────┤
│   → Access req.user (already authenticated)                  │
│   → Execute business logic                                   │
│   → Return response                                          │
└─────────────────────────────────────────────────────────────┘
```

---

### Flow 4: Token Refresh

```
┌─────────────────────────────────────────────────────────────┐
│ GET /auth/refresh                                            │
├─────────────────────────────────────────────────────────────┤
│   Cookie: refresh_token=eyJhbGciOiJIUzI1NiIs...            │
│   → Extracts refresh_token from cookie                      │
│   → Verifies token with JWT_SECRET                         │
│   → Checks expiration                                        │
│   → Gets user from database (by mobile)                     │
│   → Generates NEW access_token + refresh_token             │
│   → Sets new cookies                                         │
│   → Returns success message                                  │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔑 Token Generation Process

### Code Location: `src/auth/auth.service.ts`

```typescript
private async generateTokens(user: User) {
  // 1. Create JWT Payload
  const payload: JwtPayload = {
    sub: user.mobile,        // Subject (user identifier)
    email: user.email,        // User email
    roles: user.roles || [],  // User roles
  };

  // 2. Generate Access Token (15 minutes)
  const accessToken = await this.jwtService.signAsync(payload, {
    secret: this.configService.jwtSecret,  // From .env
    expiresIn: '15m',                       // From .env
  });

  // 3. Generate Refresh Token (7 days)
  const refreshToken = await this.jwtService.signAsync(payload, {
    secret: this.configService.jwtSecret,  // Same secret
    expiresIn: '7d',                        // From .env
  });

  return { accessToken, refreshToken };
}
```

### Token Structure (JWT Format)

A JWT has 3 parts separated by dots (`.`):

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIrMTIzNDU2Nzg5MCIsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSIsInJvbGVzIjpbImN1c3RvbWVyIl0sImlhdCI6MTY5OTk5OTk5OSwiZXhwIjoxNzAwMDAwOTk5fQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
│──────────────────────│ │──────────────────────────────────────────────────────────────────────│ │─────────────────────────────────────────│
         Header                           Payload                                                          Signature
```

1. **Header** (Base64 encoded):
   ```json
   {
     "alg": "HS256",  // Algorithm: HMAC SHA-256
     "typ": "JWT"     // Type: JSON Web Token
   }
   ```

2. **Payload** (Base64 encoded):
   ```json
   {
     "sub": "+1234567890",           // Subject (mobile number)
     "email": "john@example.com",    // User email
     "roles": ["customer"],           // User roles
     "iat": 1699999999,               // Issued at (timestamp)
     "exp": 1700000999                // Expiration (timestamp)
   }
   ```

3. **Signature** (HMAC SHA-256):
   ```
   HMACSHA256(
     base64UrlEncode(header) + "." + base64UrlEncode(payload),
     JWT_SECRET
   )
   ```

---

## 🍪 Cookie Storage

### Code Location: `src/auth/auth.controller.ts`

```typescript
private setTokenCookies(res: Response, accessToken: string, refreshToken: string) {
  const isProduction = process.env.NODE_ENV === 'production';

  // Access Token Cookie (15 minutes)
  res.cookie('access_token', accessToken, {
    httpOnly: true,        // ✅ Prevents JavaScript access (XSS protection)
    secure: isProduction,   // ✅ HTTPS only in production
    sameSite: isProduction ? 'strict' : 'lax',  // ✅ CSRF protection
    maxAge: 15 * 60 * 1000, // 15 minutes in milliseconds
  });

  // Refresh Token Cookie (7 days)
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
  });
}
```

### Cookie Security Features:

1. **`httpOnly: true`**
   - ✅ Prevents JavaScript access (no `document.cookie`)
   - ✅ Protects against XSS attacks

2. **`secure: true`** (in production)
   - ✅ Only sent over HTTPS
   - ✅ Prevents man-in-the-middle attacks

3. **`sameSite: 'strict'`** (in production)
   - ✅ Only sent with same-site requests
   - ✅ Protects against CSRF attacks

---

## 🛡️ Token Validation

### Step 1: JwtAuthGuard (`src/auth/guards/jwt-auth.guard.ts`)

```typescript
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    // Check if route is marked as @Public()
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    
    // If public, skip authentication
    if (isPublic) {
      return true;
    }
    
    // Otherwise, validate JWT
    return super.canActivate(context);
  }
}
```

**Purpose**: 
- Checks if route needs authentication
- Routes with `@Public()` decorator bypass JWT validation

---

### Step 2: JwtStrategy (`src/auth/strategies/jwt.strategy.ts`)

```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService) {
    super({
      // Extract token from cookie
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          return request?.cookies?.access_token || null;
        },
      ]),
      ignoreExpiration: false,  // Check expiration
      secretOrKey: configService.jwtSecret,  // Verify signature
    });
  }

  // Called after token is verified
  async validate(payload: JwtPayload) {
    if (!payload.sub) {
      throw new UnauthorizedException();
    }
    
    // Return user object (attached to req.user)
    return {
      mobile: payload.sub,      // From token payload
      email: payload.email,      // From token payload
      roles: payload.roles || [], // From token payload
    };
  }
}
```

**Process**:
1. Extracts `access_token` from cookies
2. Verifies token signature using `JWT_SECRET`
3. Checks token expiration
4. Decodes payload
5. Calls `validate()` method
6. Returns user object → attached to `req.user`

---

## 🔄 Token Refresh Mechanism

### Code Location: `src/auth/auth.service.ts`

```typescript
async refreshToken(refreshToken: string) {
  try {
    // 1. Verify refresh token
    const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
      secret: this.configService.jwtSecret,
    });

    // 2. Get user from database
    const user = await this.usersService.findByMobile(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // 3. Generate new tokens
    return await this.generateTokens(user);
  } catch (error) {
    throw new UnauthorizedException('Invalid refresh token');
  }
}
```

**Flow**:
1. Client sends request to `/auth/refresh`
2. Server extracts `refresh_token` from cookie
3. Verifies refresh token signature
4. Checks expiration
5. Gets user from database (by mobile)
6. Generates new access_token + refresh_token
7. Sets new cookies
8. Client now has fresh tokens

---

## 📍 Where Tokens Are Used

### 1. **Registration Flow**

```
register() → verifyRegistrationOTP() → completeRegistration()
                                      ↓
                              generateTokens()
                                      ↓
                              setTokenCookies()
```

### 2. **Login Flow**

```
login() → validateUser() → generateTokens() → setTokenCookies()
```

### 3. **Protected Routes**

```
Request → JwtAuthGuard → JwtStrategy → validate() → req.user → Controller
```

### 4. **Token Refresh**

```
refresh() → verify refresh_token → generateTokens() → setTokenCookies()
```

---

## 🔐 Security Features

### 1. **Token Signature Verification**
- Every token is signed with `JWT_SECRET`
- Invalid signatures are rejected
- Prevents token tampering

### 2. **Token Expiration**
- Access tokens expire in 15 minutes
- Refresh tokens expire in 7 days
- Expired tokens are rejected

### 3. **HTTP-only Cookies**
- Tokens stored in cookies, not localStorage
- JavaScript cannot access tokens
- XSS attack protection

### 4. **Same-Site Cookies** (Production)
- Only sent with same-site requests
- CSRF attack protection

### 5. **HTTPS Only** (Production)
- Cookies only sent over HTTPS
- Prevents interception

---

## 🎯 Example: Complete Request Flow

### Request to Protected Endpoint

```http
GET /api/users/profile
Cookie: access_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Step-by-Step:

1. **Request arrives** → NestJS receives request

2. **JwtAuthGuard checks** → Is route `@Public()`?
   - If yes → Allow
   - If no → Continue

3. **JwtStrategy extracts token** → `req.cookies.access_token`

4. **Token verified** → Signature checked with `JWT_SECRET`

5. **Payload decoded**:
   ```json
   {
     "sub": "+1234567890",
     "email": "john@example.com",
     "roles": ["customer"]
   }
   ```

6. **validate() called** → Returns user object

7. **req.user set**:
   ```javascript
   req.user = {
     mobile: "+1234567890",
     email: "john@example.com",
     roles: ["customer"]
   }
   ```

8. **Controller handler** → Can access `req.user`

9. **Response sent** → User data returned

---

## 🔧 Configuration

### Environment Variables (`.env`)

```env
JWT_SECRET=your-secret-key-here
JWT_ACCESS_TOKEN_EXPIRATION_TIME=15m
JWT_REFRESH_TOKEN_EXPIRATION_TIME=7d
```

### How They're Used:

1. **JWT_SECRET**: Used to sign and verify all tokens
2. **JWT_ACCESS_TOKEN_EXPIRATION_TIME**: Default expiry for access tokens
3. **JWT_REFRESH_TOKEN_EXPIRATION_TIME**: Default expiry for refresh tokens

---

## 📝 Key Files

| File | Purpose |
|------|---------|
| `src/auth/auth.service.ts` | Token generation (`generateTokens()`) |
| `src/auth/auth.controller.ts` | Cookie setting (`setTokenCookies()`) |
| `src/auth/strategies/jwt.strategy.ts` | Token extraction & validation |
| `src/auth/guards/jwt-auth.guard.ts` | Route protection guard |
| `src/config/configuration.ts` | JWT config from env variables |
| `src/auth/auth.module.ts` | JWT module setup |

---

## 🎓 Summary

**JWT Flow in Your System**:

1. **User logs in/registers** → Tokens generated
2. **Tokens stored in HTTP-only cookies**
3. **Client makes request** → Cookies sent automatically
4. **JwtAuthGuard intercepts** → Checks if route needs auth
5. **JwtStrategy validates** → Extracts & verifies token
6. **User object attached** → `req.user` available in controller
7. **Controller executes** → Can access authenticated user
8. **Token expires** → Client uses refresh token to get new one

**Security**:
- ✅ HTTP-only cookies (XSS protection)
- ✅ Token signatures (tamper-proof)
- ✅ Token expiration (limited lifetime)
- ✅ HTTPS in production (interception protection)
- ✅ Same-site cookies (CSRF protection)

---

This is how JWT authentication works in your system! 🚀

