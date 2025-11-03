# 🔑 Token Guide - Visual Explanation

## Where to Find Each Token

### 🎯 session_token

**When**: After Step 2 (verify-registration-otp)

**Where**: In the JSON response body

**How to get it**:
```
1. Make request to POST /auth/verify-registration-otp
2. Look at the response:
   
   {
     "message": "...",
     "session_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI..."
   }
   
3. Copy the entire value after "session_token": 
   eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI...
   
4. Use it in Step 3 Authorization header:
   Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Visual**:
```
Step 2 Response:
┌─────────────────────────────────────────┐
│ {                                        │
│   "message": "OTP verified...",         │
│   "session_token": "eyJhbGci...xxx"    │ ← COPY THIS
│ }                                        │
└─────────────────────────────────────────┘
          ↓
     Use in Step 3:
     Authorization: Bearer eyJhbGci...xxx
```

---

### 🍪 access_token

**When**: After Step 3 (complete-registration) or after login

**Where**: In HTTP-only cookies (NOT in response body!)

**Why you can't see it**: 
- It's stored in `Set-Cookie` header (response headers)
- It's HTTP-only (JavaScript can't access it)
- REST Client handles it automatically

**How to verify it's working**:
```
1. After complete-registration or login, cookies are set
2. Try accessing a protected route:
   GET /auth/profile
   
3. If you get 200 OK → Cookies are working! ✅
   If you get 401 Unauthorized → Cookies not set or expired
```

**Visual**:
```
Step 3 Response Headers (not in body):
┌─────────────────────────────────────────┐
│ HTTP/1.1 200 OK                         │
│ Set-Cookie: access_token=eyJhbGci...    │ ← In HEADERS, not body
│ Set-Cookie: refresh_token=eyJhbGci...   │
│                                          │
│ Response Body:                           │
│ {                                        │
│   "user": {...},                         │
│   "message": "..."                       │
│ }                                        │ ← No tokens here!
└─────────────────────────────────────────┘
```

---

## 📋 Complete Flow with Token Locations

### Flow Diagram:

```
┌─────────────────────────────────────────────────────┐
│ STEP 1: Register                                    │
│ POST /auth/register                                 │
├─────────────────────────────────────────────────────┤
│ Response Body:                                      │
│ {                                                   │
│   "message": "OTP sent...",                       │
│   "otp": "123456"  ← Copy this                     │
│ }                                                   │
└─────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────┐
│ STEP 2: Verify OTP                                 │
│ POST /auth/verify-registration-otp                 │
│ Body: { mobile: "...", otp: "123456" }              │
├─────────────────────────────────────────────────────┤
│ Response Body:                                      │
│ {                                                   │
│   "message": "OTP verified...",                   │
│   "session_token": "eyJhbGci..."  ← COPY THIS!    │
│ }                                                   │
└─────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────┐
│ STEP 3: Complete Registration                      │
│ POST /auth/complete-registration                    │
│ Authorization: Bearer eyJhbGci...  ← Paste here   │
│ Body: { pin: "1234" }                               │
├─────────────────────────────────────────────────────┤
│ Response Headers:                                    │
│ Set-Cookie: access_token=eyJhbGci...  ← In headers│
│ Set-Cookie: refresh_token=eyJhbGci...  ← In headers│
│                                                     │
│ Response Body:                                      │
│ {                                                   │
│   "user": {...},                                    │
│   "message": "..."                                 │
│ }  ← No tokens in body!                            │
└─────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────┐
│ STEP 4: Access Protected Route                     │
│ GET /auth/profile                                   │
│ Cookie: access_token=eyJhbGci...  ← Sent auto      │
├─────────────────────────────────────────────────────┤
│ Cookies sent automatically by REST Client!         │
│ No manual token needed!                             │
└─────────────────────────────────────────────────────┘
```

---

## 🔍 How to Find Tokens in REST Client

### VS Code REST Client:

1. **After Step 2**:
   - Look at the response panel
   - Find the JSON response
   - Look for `"session_token": "..."` 
   - Copy the entire value (the long string)

2. **After Step 3**:
   - Look at Response Headers (not body)
   - Or just try a protected route - if it works, cookies are set!

3. **To see cookies**:
   - Response → Headers tab
   - Look for `Set-Cookie` entries

---

## ✅ Quick Checklist

- [ ] **Step 1**: Got OTP from response body → ✅
- [ ] **Step 2**: Got session_token from response body → Copy it!
- [ ] **Step 3**: Used session_token in Authorization header → ✅
- [ ] **Step 3**: Cookies set automatically (check by accessing protected route)
- [ ] **access_token**: Don't look for it - it's in cookies (automatic)!

---

## 💡 Key Points

1. **session_token**: ✅ Visible in response body → Copy manually
2. **access_token**: ❌ NOT in response body → It's in cookies (automatic)
3. **REST Client**: Handles cookies automatically → No manual work needed
4. **Test**: Try protected route → If 200 OK, cookies working!

---

**Remember**: 
- `session_token` = Copy from response
- `access_token` = Don't worry, it's automatic! 🚀

