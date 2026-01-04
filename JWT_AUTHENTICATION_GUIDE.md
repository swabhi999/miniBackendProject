# JWT Authentication with Bcrypt & Cookies - Complete Guide

## Overview

This application implements **JWT (JSON Web Token) authentication** with the following features:
- User registration with password hashing (bcrypt)
- User login with JWT token generation
- Protected routes using middleware
- User logout with cookie clearing

---

## Architecture & Control Flow

### Complete Authentication Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    USER AUTHENTICATION FLOW                 │
└─────────────────────────────────────────────────────────────┘

1. REGISTRATION FLOW
   ┌─────────────┐
   │   Register  │  (POST /register)
   │   Form      │
   └──────┬──────┘
          │
          ▼
   ┌──────────────────────┐
   │ Check if user exists │
   │ (findOne by email)   │
   └──────┬───────────────┘
          │ No? Continue
          ▼
   ┌──────────────────────┐
   │ Hash password using  │
   │ bcrypt.genSalt &     │
   │ bcrypt.hash          │
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Save user with       │
   │ hashed password      │
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Create JWT token     │
   │ jwt.sign()           │
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Set cookie with token│
   │ res.cookie()         │
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Success Response     │
   └──────────────────────┘

2. LOGIN FLOW
   ┌─────────────┐
   │  Login Form │  (POST /login)
   │(email/pass) │
   └──────┬──────┘
          │
          ▼
   ┌──────────────────────┐
   │ Find user by email   │
   │ findOne()            │
   └──────┬───────────────┘
          │ User found?
          ▼
   ┌──────────────────────┐
   │ Compare passwords    │
   │ bcrypt.compare()     │
   └──────┬───────────────┘
          │ Match?
          ├─ YES ─────────────┐
          │                   │
          │           ┌───────▼────────┐
          │           │ Create JWT     │
          │           │ jwt.sign()     │
          │           └───────┬────────┘
          │                   │
          │           ┌───────▼────────┐
          │           │ Set cookie     │
          │           │ res.cookie()   │
          │           └───────┬────────┘
          │                   │
          │           ┌───────▼────────┐
          │           │ Login Success  │
          │           └────────────────┘
          │
          └─ NO ──────────────┐
                              │
                      ┌───────▼────────┐
                      │ Redirect to    │
                      │ login page     │
                      └────────────────┘

3. PROTECTED ROUTE FLOW (/profile)
   ┌──────────────────────┐
   │ Request to /profile  │
   │ (with cookie)        │
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Middleware:isloggedIn
   │ Check for token      │
   │ in req.cookies.token │
   └──────┬───────────────┘
          │ Token exists?
          ├─ YES ──────────────┐
          │                    │
          │            ┌───────▼──────────┐
          │            │ Verify JWT token │
          │            │ jwt.verify()     │
          │            └───────┬──────────┘
          │                    │ Valid?
          │                    ├─ YES ─┐
          │                    │       │
          │                    │   ┌───▼──────────┐
          │                    │   │ Attach user  │
          │                    │   │ data to req  │
          │                    │   │ req.user     │
          │                    │   └───┬──────────┘
          │                    │       │
          │                    │   ┌───▼──────────┐
          │                    │   │ Call next()  │
          │                    │   │ Continue to  │
          │                    │   │ route        │
          │                    │   └──────────────┘
          │                    │
          │                    └─ NO (invalid) ─┐
          │                                     │
          │                            ┌────────▼────────┐
          │                            │ Return 403      │
          │                            │ Invalid token   │
          │                            └─────────────────┘
          │
          └─ NO (no token) ────────────┐
                                        │
                               ┌────────▼────────┐
                               │ Return 401      │
                               │ Must be logged in
                               └─────────────────┘

4. LOGOUT FLOW
   ┌──────────────┐
   │ GET /logout  │
   └──────┬───────┘
          │
          ▼
   ┌──────────────────────┐
   │ Clear token cookie   │
   │ res.cookie('token','')
   └──────┬───────────────┘
          │
          ▼
   ┌──────────────────────┐
   │ Redirect to home (/) │
   └──────────────────────┘
```

---

## Detailed Code Breakdown

### 1. REGISTRATION (/register)

```javascript

app.post("/register", async (req, res) => {
    
  // Step 1: Extract form data
  const { username, name, email, age, password } = req.body;

  // Step 2: Validate all fields are present
  if (!username || !name || !email || !age || !password) {
    return res.status(400).send("All fields are required!");
  }

  // Step 3: Check if user already exists
  let user = await userModel.findOne({ email });
  if (user) {
    return res.status(500).send("User with this email is already registered!");
  }

  // Step 4: Hash the password using bcrypt
  // 4a. Generate salt (10 rounds)
  bcrypt.genSalt(10, (err, salt) => {
    if (err) {
      return res.status(500).send("Error generating salt: " + err.message);
    }

    // 4b. Hash password with salt
    bcrypt.hash(password, salt, async (err, hash) => {
      if (err) {
        return res.status(500).send("Error hashing password: " + err.message);
      }

      // Step 5: Create user with hashed password
      let userData = await userModel.create({
        username,
        name,
        email,
        age,
        password: hash,  // Store HASHED password, not plain text
      });

      // Step 6: Generate JWT token
      let token = jwt.sign(
        { email: email, userid: userData._id },  // Payload (data in token)
        'secretKey'  // Secret key (for signing & verification)
      );

      // Step 7: Set token as cookie
      res.cookie('token', token);  // Cookie name: 'token', value: JWT token

      // Step 8: Send success response
      res.send("Registration successful! You can now login.");
    });
  });
});
```

**Control Flow:**
```
Form Data → Validate → Check Duplicate → Hash Password → Save User → 
Create JWT → Set Cookie → Success
```

**What's Happening:**
- User submits registration form with plain text password
- Password is hashed using bcrypt (one-way encryption)
- Only the hash is stored in database (never store plain password!)
- JWT token is created with user's email and ID
- Token is stored in a cookie for future requests

---

### 2. LOGIN (/login)

```javascript
app.post("/login", async (req, res) => {
  // Step 1: Extract email and password from form
  const { email, password } = req.body;

  // Step 2: Validate fields
  if (!email || !password) {
    return res.status(400).send("All fields are required!");
  }

  // Step 3: Find user by email in database
  let user = await userModel.findOne({ email });
  if (!user) {
    return res.status(500).send("User not found!");
  }

  // Step 4: Compare submitted password with stored hash
  bcrypt.compare(password, user.password, (err, result) => {
    // bcrypt.compare returns true if password matches hash

    if (result) {
      // Password is correct!

      // Step 5a: Create JWT token
      let token = jwt.sign(
        { email: email, userid: user._id },
        'secretKey'
      );

      // Step 5b: Set token as cookie
      res.cookie('token', token);

      // Step 5c: Send success response
      res.status(200).send("you can login");
    } else {
      // Password is incorrect
      res.redirect('/login');  // Redirect back to login page
    }
  });
});
```

**Control Flow:**
```
Email/Password → Find User → Compare Passwords → 
  If Match: Create JWT + Set Cookie + Success
  If Not Match: Redirect to Login
```

**Key Difference from Registration:**
- In registration: plain password → hash it → store
- In login: plain password → compare with stored hash → create token if match

---

### 3. PROTECTED ROUTE with MIDDLEWARE (/profile)

```javascript
// Middleware function to check if user is logged in
function isloggedIn(req, res, next) {
  // Step 1: Get token from cookie
  let token = req.cookies.token;

  // Step 2: Check if token exists
  if (!token) {
    return res.status(401).send("you must be logged in");
  }

  // Step 3: Verify and decode token
  try {
    // jwt.verify() checks if token is valid and not expired
    // It returns the decoded payload (email and userid)
    let data = jwt.verify(token, 'secretKey');

    // Step 4: Attach user data to request object
    req.user = data;  // Now req.user contains { email, userid }

    // Step 5: Allow access to next route/middleware
    next();
  } catch (err) {
    // Token is invalid or expired
    return res.status(403).send("invalid or expired token!");
  }
}

// Protected route - only accessible if user is logged in
app.get('/profile', isloggedIn, (req, res) => {
  // At this point, user is verified and req.user contains user data
  console.log(req.user);  // { email: 'user@example.com', userid: '507f...' }
  res.redirect('/');
});
```

**Control Flow:**
```
Request to /profile → Check Token in Cookie → 
  If No Token: Return 401 (Unauthorized)
  If Token Exists: Verify JWT → 
    If Valid: Attach user to req → Call next()
    If Invalid: Return 403 (Forbidden)
```

**How Middleware Works:**
1. Client sends request with cookie (token automatically included by browser)
2. `isloggedIn` middleware intercepts the request
3. Middleware checks token, verifies it, attaches user data to `req`
4. If valid, calls `next()` to proceed to route handler
5. If invalid, returns error without calling `next()`

---

### 4. LOGOUT (/logout)

```javascript
app.get('/logout', (req, res) => {
  // Step 1: Clear the token cookie by setting it to empty string
  res.cookie('token', '');

  // Step 2: Redirect to home page
  res.redirect('/');
});
```

**Control Flow:**
```
GET /logout → Clear Cookie → Redirect to Home
```

---

## Key Concepts

### Bcrypt (Password Hashing)

```javascript
// Why bcrypt?
// - One-way hashing (can't decrypt)
// - Salted (adds random data for extra security)
// - Slow by design (prevents brute force attacks)

// Process:
1. bcrypt.genSalt(10)       // Generate random salt (10 rounds)
2. bcrypt.hash(password, salt)  // Hash password with salt
3. Store hash in database    // Never store plain password!

// Later for login:
bcrypt.compare(enteredPassword, storedHash)  // Returns true/false
```

### JWT (JSON Web Token)

```javascript
// Structure: header.payload.signature
// Example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20ifQ.signature

// Create token:
jwt.sign(payload, secretKey)
// Output: eyJhbGci...

// Verify token:
jwt.verify(token, secretKey)
// Returns: { email: 'user@example.com', userid: '507f...' }

// If token is invalid or tampered with, jwt.verify() throws error!
```

### Cookies

```javascript
// Set cookie:
res.cookie('token', tokenValue);
// Browser stores cookie and sends it with every request

// Clear cookie:
res.cookie('token', '');
// Browser removes the cookie

// Access cookie:
req.cookies.token
// Extracted by cookieParser middleware
```

---

## Complete Request-Response Cycle Example

### Scenario: User Registration → Login → Access Protected Route

```
┌─────────────────────────────────────────────────────────────┐
│                    COMPLETE USER JOURNEY                    │
└─────────────────────────────────────────────────────────────┘

1. USER REGISTERS
   ├─ POST /register
   ├─ Body: { username: 'john', email: 'john@mail.com', password: '123456' }
   │
   └─> Server:
       ├─ Validates all fields exist
       ├─ Checks if email already registered
       ├─ Hashes '123456' → 'asdfjhkl23423...' (bcrypt hash)
       ├─ Saves user with hash in DB
       ├─ Creates JWT: { email, userid } + secretKey
       ├─ Sets cookie: { token: 'eyJhbGc...' }
       └─ Returns: "Registration successful!"

2. USER LOGS IN
   ├─ POST /login
   ├─ Body: { email: 'john@mail.com', password: '123456' }
   │
   └─> Server:
       ├─ Finds user by email
       ├─ Compares '123456' with stored hash 'asdfjhkl...'
       ├─ Match found! ✓
       ├─ Creates new JWT token
       ├─ Sets cookie: { token: 'newtoken123...' }
       └─ Returns: "you can login"

3. USER REQUESTS PROTECTED ROUTE
   ├─ GET /profile
   ├─ Cookie: { token: 'newtoken123...' } (sent automatically by browser)
   │
   └─> Server (isloggedIn middleware):
       ├─ Reads token from req.cookies.token
       ├─ Verifies JWT with secretKey
       ├─ JWT is valid ✓
       ├─ Attaches user data: req.user = { email, userid }
       ├─ Calls next() → proceeds to route handler
       │
       └─> Route handler:
           ├─ Access req.user
           ├─ Returns profile page
           └─ Success!

4. USER LOGS OUT
   ├─ GET /logout
   │
   └─> Server:
       ├─ Clears token cookie
       ├─ Redirects to home
       └─ User can no longer access /profile

5. USER TRIES TO ACCESS /profile WITHOUT LOGIN
   ├─ GET /profile
   ├─ Cookie: empty (no token)
   │
   └─> Server (isloggedIn middleware):
       ├─ Checks req.cookies.token
       ├─ Token is empty/undefined
       ├─ Returns 401: "you must be logged in"
       └─ Does NOT call next() → route never executes
```

---

## Error Handling Scenarios

### Scenario 1: Invalid Password
```javascript
// User enters wrong password
bcrypt.compare('wrongPassword', storedHash)
// Returns: false
// Action: res.redirect('/login')
```

### Scenario 2: Token Expired
```javascript
// JWT can be set with expiration:
jwt.sign(payload, secretKey, { expiresIn: '1h' })

// After 1 hour, verification fails:
jwt.verify(expiredToken, secretKey)
// Throws error → catch block → "invalid or expired token!"
```

### Scenario 3: Tampered Token
```javascript
// If user modifies token in cookie
// jwt.verify() detects signature mismatch
// Throws error → catch block → "invalid or expired token!"
```

---

## Security Best Practices

1. **Never store plain passwords** ✓ (using bcrypt)
2. **Use HTTPS in production** (cookies can be intercepted over HTTP)
3. **Set HttpOnly flag** on cookies (prevents JavaScript access)
   ```javascript
   res.cookie('token', token, { httpOnly: true })
   ```
4. **Use strong secret key** (not 'secretKey')
   ```javascript
   jwt.sign(payload, process.env.JWT_SECRET)  // Use environment variable
   ```
5. **Set token expiration** 
   ```javascript
   jwt.sign(payload, secretKey, { expiresIn: '7d' })
   ```
6. **Use HTTPS URLs** (not HTTP)

---

## Summary

| Operation | Function | Purpose |
|-----------|----------|---------|
| `bcrypt.genSalt()` | Generate salt | Add randomness for security |
| `bcrypt.hash()` | Hash password | One-way encryption |
| `bcrypt.compare()` | Compare passwords | Verify password on login |
| `jwt.sign()` | Create token | Generate authentication token |
| `jwt.verify()` | Verify token | Check if token is valid |
| `res.cookie()` | Set cookie | Store token in browser |
| `req.cookies` | Read cookie | Access token from request |

---

## Code Flow in One Sentence

**Registration:** Plain password → Hash → Store. **Login:** Plain password → Compare with hash → Create JWT → Store in cookie. **Protected Route:** Middleware intercepts → Verify JWT from cookie → Attach user → Allow access.

