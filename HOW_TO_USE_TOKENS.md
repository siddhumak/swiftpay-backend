# How to Get and Use Tokens

## 🔑 Token Types Explained

### 1. **session_token** (Registration Flow)
- **When**: After Step 2 (verify-registration-otp)
- **Where**: In the response body
- **Lifetime**: 10 minutes
- **Usage**: Complete registration (Step 3)

### 2. **access_token** (After Login/Registration)
- **When**: After login or complete-registration
- **Where**: In HTTP-only cookie (NOT in response body)
- **Lifetime**: 15 minutes
- **Usage**: Automatically sent with requests via cookie

---

## 📋 Step-by-Step Guide

### Step 1: Register (Get OTP)

```http
POST http://localhost:3000/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "mobile": "+919137319804",
  "role": "customer"
}
```

**Response:**
```json
{
  "message": "OTP sent successfully",
  "request_id": "abc-123-def",
  "otp": "123456"
}
```

**Action**: Copy the `otp` value (e.g., `123456`)

---

### Step 2: Verify OTP (Get session_token)

```http
POST http://localhost:3000/auth/verify-registration-otp
Content-Type: application/json

{
  "mobile": "+919137319804",
  "otp": "123456"  // ← Use OTP from Step 1
}
```

**Response:**
```json
{
  "message": "OTP verified successfully. Please set your PIN to complete registration.",
  "session_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhYmMtMTIzIiwibW9iaWxlIjoiKzkxOTEzNzMxOTgwNCIsInR5cGUiOiJyZWdpc3RyYXRpb25fc2Vzc2lvbiIsImlhdCI6MTY5OTk5OTk5OSwiZXhwIjoxNzAwMDA1OTk5fQ.xxxxx"
}
```

**Action**: 
1. **Copy the entire `session_token` value** (the long JWT string)
2. Use it in Step 3 Authorization header

---

### Step 3: Complete Registration (Use session_token)

```http
POST http://localhost:3000/auth/complete-registration
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhYmMtMTIzIiwibW9iaWxlIjoiKzkxOTEzNzMxOTgwNCIsInR5cGUiOiJyZWdpc3RyYXRpb25fc2Vzc2lvbiIsImlhdCI6MTY5OTk5OTk5OSwiZXhwIjoxNzAwMDA1OTk5fQ.xxxxx
Content-Type: application/json

{
  "pin": "1234"
}
```

**Response:**
```json
{
  "user": {
    "mobile": "+919137319804",
    "firstName": "John",
    "lastName": "Doe",
    "email": "john@example.com",
    "roles": ["customer"]
  },
  "message": "Registration completed successfully"
}
```

**Important**: 
- ✅ `access_token` and `refresh_token` are **automatically set in cookies**
- ✅ Cookies are HTTP-only (you can't see them in response)
- ✅ REST Client should automatically send cookies in future requests

---

## 🍪 About Cookies (access_token & refresh_token)

### Why You Can't See Them:

1. **Cookies are HTTP-only** - They're set in response headers, not in the JSON body
2. **REST Client handles them automatically** - You don't need to manually copy them
3. **They're sent automatically** - On next request, cookies are included automatically

### How to Verify Cookies Are Set:

1. **Check Response Headers** (in REST Client):
   ```
   Set-Cookie: access_token=eyJhbG...; HttpOnly; Path=/; Max-Age=900
   Set-Cookie: refresh_token=eyJhbG...; HttpOnly; Path=/; Max-Age=604800
   ```

2. **Check if Next Request Works**:
   - Try a protected endpoint
   - If it works, cookies are being sent correctly

3. **Use Browser DevTools** (if testing in browser):
   - Application → Cookies
   - You'll see `access_token` and `refresh_token`

---

## 🔧 REST Client Setup

### VS Code REST Client

REST Client automatically handles cookies. No setup needed!

Just make requests and cookies are:
- ✅ Stored automatically after login/registration
- ✅ Sent automatically with each request
- ✅ Managed in the background

### If Cookies Aren't Working:

1. **Check REST Client Extension**:
   - Install: "REST Client" by Huachao Mao
   - Should automatically handle cookies

2. **Alternative: Use Postman/Thunder Client**:
   - These also handle cookies automatically

3. **Manual Cookie Handling** (if needed):
   ```http
   Cookie: access_token=your_token_here
   ```

---

## 📝 Complete Example Flow

### Example 1: Full Registration Flow

```http
### Step 1: Register
POST http://localhost:3000/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "mobile": "+919137319804",
  "role": "customer"
}

### Step 2: Verify OTP (use OTP from Step 1)
POST http://localhost:3000/auth/verify-registration-otp
Content-Type: application/json

{
  "mobile": "+919137319804",
  "otp": "123456"
}

### Step 3: Complete Registration (copy session_token from Step 2 response)
POST http://localhost:3000/auth/complete-registration
Authorization: Bearer PASTE_SESSION_TOKEN_HERE
Content-Type: application/json

{
  "pin": "1234"
}

### Step 4: Test Protected Route (cookies sent automatically)
GET http://localhost:3000/auth/profile
```

---

## 🎯 Quick Reference

| Token Type | Where to Get | How to Use |
|------------|--------------|------------|
| **OTP** | Step 1 response body | Copy from `response.otp` |
| **session_token** | Step 2 response body | Copy from `response.session_token`, use in Authorization header |
| **access_token** | Cookie (automatic) | Automatically sent with requests (can't see it) |
| **refresh_token** | Cookie (automatic) | Automatically sent with requests (can't see it) |

---

## 💡 Pro Tips

### Tip 1: Copy Token Easily

In REST Client, after Step 2:
1. Look at the response
2. Find `"session_token": "eyJhbGci..."`
3. Copy the entire value (with quotes)
4. Paste it in Step 3 Authorization header

### Tip 2: Use Variables

You can create a variable in REST Client:
```http
@sessionToken = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

POST http://localhost:3000/auth/complete-registration
Authorization: Bearer {{sessionToken}}
```

### Tip 3: Check if You're Authenticated

Try accessing a protected route:
```http
GET http://localhost:3000/auth/profile
```

- ✅ **200 OK** = Cookies are working, you're authenticated
- ❌ **401 Unauthorized** = Cookies not set or expired

---

## ❓ Troubleshooting

### Q: "session_token not found"

**A**: Make sure you:
1. Completed Step 2 (verify-registration-otp)
2. Copied the token from the response body
3. Token is in the response (check the JSON)

**Check**: Look at the response from Step 2 - do you see `"session_token"`?

---

### Q: "access_token not found"

**A**: This is normal! `access_token` is in cookies, not in the response body.

**Solution**: 
1. Don't try to see it - it's HTTP-only
2. It's automatically sent with requests
3. If requests work, cookies are working ✅

**Test**: Try a protected route - if it works, access_token is being sent correctly!

---

### Q: Cookies not being sent

**A**: Check:
1. REST Client extension is installed
2. You completed registration/login (which sets cookies)
3. Next request includes cookies automatically

**Manual Fix**: If needed, check response headers for `Set-Cookie` values

---

## 🎓 Summary

- **session_token**: Copy from Step 2 response → Use in Step 3 Authorization header
- **access_token**: In cookie (automatic) → Don't worry about it, REST Client handles it
- **Cookies**: Set automatically → Sent automatically → You don't need to manually manage them

**The key**: session_token you copy manually, access_token is automatic! 🚀

