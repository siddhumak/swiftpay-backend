# JWT Authentication Flow - Visual Diagrams

## 🎯 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Application                        │
│  (Browser / Mobile App)                                          │
└─────────────────────────────────────────────────────────────────┘
                            │
                            │ HTTP Request
                            │ (with cookies)
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                      NestJS Application                          │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Global JwtAuthGuard (app.module.ts)                      │  │
│  │  - Applied to ALL routes by default                        │  │
│  │  - Checks @Public() decorator                              │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            │ If not @Public()                     │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  JwtStrategy (Passport Strategy)                          │  │
│  │  - Extracts token from cookie                             │  │
│  │  - Verifies signature with JWT_SECRET                    │  │
│  │  - Validates expiration                                   │  │
│  │  - Calls validate() method                               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            │ Returns user object                  │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Controller Handler                                        │  │
│  │  - req.user available                                      │  │
│  │  - Execute business logic                                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            │ Response                             │
│                            ↓                                     │
└─────────────────────────────────────────────────────────────────┘
                            │
                            │ HTTP Response
                            │ (with new cookies if refreshed)
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                        Client Application                        │
│  - Receives response                                            │
│  - Cookies automatically stored by browser                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔐 Token Generation Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    User Registration / Login                    │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│  AuthService.generateTokens(user)                              │
│                                                                   │
│  1. Create JWT Payload:                                         │
│     {                                                           │
│       sub: user.mobile,      // Subject identifier             │
│       email: user.email,       // User email                     │
│       roles: user.roles       // User roles array               │
│     }                                                           │
│                                                                   │
│  2. Sign Access Token:                                          │
│     jwtService.signAsync(payload, {                             │
│       secret: JWT_SECRET,                                       │
│       expiresIn: '15m'                                          │
│     })                                                          │
│                                                                   │
│  3. Sign Refresh Token:                                         │
│     jwtService.signAsync(payload, {                             │
│       secret: JWT_SECRET,                                       │
│       expiresIn: '7d'                                           │
│     })                                                          │
│                                                                   │
│  4. Return:                                                    │
│     {                                                           │
│       accessToken: "eyJhbGci...",                              │
│       refreshToken: "eyJhbGci..."                               │
│     }                                                           │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│  AuthController.setTokenCookies()                               │
│                                                                   │
│  1. Set access_token cookie:                                    │
│     - httpOnly: true                                            │
│     - secure: production only                                   │
│     - sameSite: 'strict'                                        │
│     - maxAge: 15 minutes                                        │
│                                                                   │
│  2. Set refresh_token cookie:                                   │
│     - httpOnly: true                                            │
│     - secure: production only                                   │
│     - sameSite: 'strict'                                        │
│     - maxAge: 7 days                                            │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    HTTP Response Sent                            │
│  - Cookies set in response headers                              │
│  - Browser automatically stores cookies                         │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛡️ Token Validation Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Client Request                                │
│  GET /api/protected-endpoint                                     │
│  Cookie: access_token=eyJhbGci...                               │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│         Global JwtAuthGuard (Every Request)                     │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 1: Check if route is @Public()                      │  │
│  │                                                           │  │
│  │  if (@Public()) {                                        │  │
│  │    return true;  // Skip authentication                   │  │
│  │  }                                                        │  │
│  │                                                           │  │
│  │  return super.canActivate();  // Continue validation      │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    JwtStrategy                                    │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 2: Extract Token from Cookie                       │  │
│  │                                                           │  │
│  │  token = request.cookies.access_token                     │  │
│  │                                                           │  │
│  │  if (!token) {                                            │  │
│  │    throw UnauthorizedException;                           │  │
│  │  }                                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 3: Verify Token Signature                          │  │
│  │                                                           │  │
│  │  jwt.verify(token, JWT_SECRET)                            │  │
│  │                                                           │  │
│  │  Verification:                                            │  │
│  │  1. Decode header & payload                               │  │
│  │  2. Recreate signature:                                   │  │
│  │     HMACSHA256(header.payload, JWT_SECRET)                │  │
│  │  3. Compare with token signature                          │  │
│  │  4. Check expiration (exp claim)                          │  │
│  │                                                           │  │
│  │  if (invalid || expired) {                                │  │
│  │    throw UnauthorizedException;                           │  │
│  │  }                                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 4: Decode Payload                                   │  │
│  │                                                           │  │
│  │  payload = {                                              │  │
│  │    sub: "+1234567890",                                    │  │
│  │    email: "john@example.com",                             │  │
│  │    roles: ["customer"],                                   │  │
│  │    iat: 1699999999,                                       │  │
│  │    exp: 1700000999                                        │  │
│  │  }                                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 5: Call validate() Method                          │  │
│  │                                                           │  │
│  │  validate(payload) {                                      │  │
│  │    if (!payload.sub) {                                    │  │
│  │      throw UnauthorizedException;                         │  │
│  │    }                                                      │  │
│  │                                                           │  │
│  │    return {                                               │  │
│  │      mobile: payload.sub,                                 │  │
│  │      email: payload.email,                                │  │
│  │      roles: payload.roles                                 │  │
│  │    };                                                     │  │
│  │  }                                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                            │                                     │
│                            ↓                                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Step 6: Attach to Request                                │  │
│  │                                                           │  │
│  │  request.user = {                                         │  │
│  │    mobile: "+1234567890",                                 │  │
│  │    email: "john@example.com",                             │  │
│  │    roles: ["customer"]                                    │  │
│  │  }                                                        │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    Controller Handler                            │
│                                                                   │
│  @Get('profile')                                                  │
│  getProfile(@Req() req) {                                        │
│    // req.user is available here!                               │
│    const mobile = req.user.mobile;                              │
│    const roles = req.user.roles;                               │
│    return this.usersService.getUserProfile(mobile);             │
│  }                                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Token Refresh Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    Access Token Expired                          │
│  (15 minutes passed)                                             │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│              Client Request to Protected Route                   │
│  GET /api/users/profile                                          │
│  Cookie: access_token=expired_token...                           │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│                    JwtStrategy Validation                         │
│  → Token verification fails (expired)                            │
│  → Throws UnauthorizedException                                  │
│  → Client receives 401 Unauthorized                             │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│              Client Calls Refresh Endpoint                       │
│  GET /auth/refresh                                               │
│  Cookie: refresh_token=valid_token...                            │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│         AuthService.refreshToken(refreshToken)                   │
│                                                                   │
│  1. Verify refresh_token:                                        │
│     jwt.verify(refreshToken, JWT_SECRET)                        │
│                                                                   │
│  2. Extract payload:                                             │
│     { sub: mobile, email, roles }                               │
│                                                                   │
│  3. Get user from database:                                      │
│     user = await usersService.findByMobile(payload.sub)         │
│                                                                   │
│  4. Generate new tokens:                                         │
│     tokens = await generateTokens(user)                         │
│                                                                   │
│  5. Return new tokens                                            │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│            AuthController.refresh()                               │
│  → Sets new cookies (access_token, refresh_token)              │
│  → Returns success message                                       │
└─────────────────────────────────────────────────────────────────┘
                            │
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│            Client Retries Original Request                       │
│  GET /api/users/profile                                          │
│  Cookie: access_token=new_valid_token...                        │
│  → Request succeeds!                                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📦 Token Storage Comparison

### ❌ localStorage (NOT Used - Insecure)
```javascript
// BAD: JavaScript can access
localStorage.setItem('token', accessToken);
const token = localStorage.getItem('token');  // XSS vulnerability!
```

### ✅ HTTP-only Cookies (Used - Secure)
```javascript
// GOOD: JavaScript cannot access
res.cookie('access_token', accessToken, {
  httpOnly: true,  // ✅ No JavaScript access
  secure: true,    // ✅ HTTPS only
  sameSite: 'strict' // ✅ CSRF protection
});

// JavaScript cannot read:
// document.cookie  // ❌ Won't show httpOnly cookies
```

---

## 🔐 Security Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                        Security Layers                           │
│                                                                   │
│  Layer 1: Token Signature                                        │
│  ───────────────────────────────                                  │
│  ✓ Signed with JWT_SECRET                                        │
│  ✓ Tamper-proof (any change = invalid signature)                │
│                                                                   │
│  Layer 2: Token Expiration                                        │
│  ───────────────────────────────                                  │
│  ✓ Access token: 15 minutes                                      │
│  ✓ Refresh token: 7 days                                        │
│  ✓ Expired tokens rejected                                       │
│                                                                   │
│  Layer 3: HTTP-only Cookies                                      │
│  ───────────────────────────────                                  │
│  ✓ No JavaScript access                                          │
│  ✓ XSS attack protection                                         │
│                                                                   │
│  Layer 4: HTTPS (Production)                                     │
│  ───────────────────────────────                                  │
│  ✓ Encrypted transmission                                         │
│  ✓ Man-in-the-middle protection                                  │
│                                                                   │
│  Layer 5: Same-Site Cookies (Production)                         │
│  ───────────────────────────────                                  │
│  ✓ Same-origin requests only                                     │
│  ✓ CSRF attack protection                                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🎯 Summary

**Key Points:**

1. **Global Guard**: `JwtAuthGuard` is registered globally in `app.module.ts`
   - All routes protected by default
   - Use `@Public()` to bypass authentication

2. **Cookie-based**: Tokens stored in HTTP-only cookies
   - Automatically sent with requests
   - Not accessible via JavaScript

3. **Three Token Types**:
   - Access Token (15 min) - Regular auth
   - Refresh Token (7 days) - Token renewal
   - Session Token (10 min) - Registration completion

4. **Validation Process**:
   - Extract from cookie → Verify signature → Check expiration → Attach to request

5. **Security**: Multiple layers of protection against XSS, CSRF, and token tampering

