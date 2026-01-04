# Post Management System - Complete Implementation Guide

## Overview

This guide covers the **Post Creation, Display, and Liking** features built on top of the JWT authentication system. It includes data associations between Users and Posts, complete control flow, and EJS rendering.

---

## Architecture

### Data Models Relationship

```
┌──────────────┐                    ┌──────────────┐
│    USER      │                    │     POST     │
├──────────────┤                    ├──────────────┤
│ _id          │◄───── posts ─────┬─│ _id          │
│ username     │                  │ │ user ────────┤──┐
│ name         │                  │ │ content      │  │
│ email        │                  │ │ likes ───────┤──┼──┐
│ age          │                  │ │ date         │  │  │
│ password     │                  │ │              │  │  │
│ posts: []    │──────────────────┘ │              │  │  │
│              │                    │              │  │  │
└──────────────┘                    └──────────────┘  │  │
                                           ▲          │  │
                                           │          │  │
                                    References to    │  │
                                    user IDs who     │  │
                                    liked the post ──┴──┘
```

### Complete Feature Flow

```
┌──────────────────────────────────────────────────┐
│        POST MANAGEMENT SYSTEM FLOW               │
└──────────────────────────────────────────────────┘

1. USER VIEWS PROFILE
   ├─ GET /profile (protected)
   ├─ isloggedIn middleware checks JWT
   └─ Fetch user with .populate('posts')
      ├─ Replaces post IDs with actual post documents
      └─ Pass user to profile.ejs template

2. USER CREATES POST
   ├─ POST /post (protected)
   ├─ Extract content from form
   ├─ Create new post with:
   │  ├─ user: user._id (who created it)
   │  ├─ content: textarea value
   │  ├─ likes: [] (empty array)
   │  └─ date: current timestamp
   ├─ Push post._id to user.posts array
   ├─ Save user document
   └─ Redirect to /profile

3. USER LIKES POST
   ├─ GET /like/:id (protected)
   ├─ Find post by ID
   ├─ Add user._id to post.likes array
   ├─ Save post document
   └─ Redirect to /profile

4. DISPLAY POSTS (EJS)
   ├─ Loop through user.posts (already populated)
   ├─ For each post (val):
   │  ├─ Display val.content (post text)
   │  ├─ Show val.likes.length (number of likes)
   │  └─ Like button: /like/<%=val._id%>
   └─ Render on profile page
```

---

## Detailed Implementation

### 1. POST SCHEMA

```javascript
// models/post.js
const mongoose = require('mongoose');

let postSchema = mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user'  // Reference to User model
  },
  content: String,  // Post text content
  date: {
    type: Date,
    default: Date.now()
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'user'  // Array of user IDs who liked
  }]
});

let post = mongoose.model('post', postSchema);
module.exports = post;
```

**Fields Explanation:**
- `user`: Foreign key to User (who created post)
- `content`: The actual post text
- `date`: Timestamp (auto-set to now)
- `likes`: Array of user IDs that liked this post

---

### 2. CREATE POST ROUTE (/post)

```javascript
app.post("/post", isloggedIn, async (req, res) => {
  // Step 1: Find current user
  let user = await userModel.findOne({ email: req.user.email });

  // Step 2: Extract post content from form
  const { content } = req.body;

  // Step 3: Create new post document
  let userPost = await postModel.create({
    user: user._id,      // Set post author
    content: content,    // Set post text
    // likes and date are auto-set
  });

  // Step 4: Add post reference to user's posts array
  user.posts.push(userPost._id);  // Push only the ID, not full document

  // Step 5: Save updated user
  await user.save();

  // Step 6: Redirect back to profile
  res.redirect("/profile");
});
```

**Control Flow:**
```
Form submission → Find user → Create post → Push post ID to user.posts 
→ Save user → Redirect to /profile
```

**Data Saved:**
```javascript
// Post document created:
{
  _id: ObjectId("..."),
  user: ObjectId("695a81a45d47914eee4927f3"),  // User's ID
  content: "This is my first post!",
  likes: [],
  date: 2026-01-05T10:30:00.000Z
}

// User document updated:
{
  _id: ObjectId("695a81a45d47914eee4927f3"),
  username: "Ryan999",
  posts: [
    ObjectId("695a81bf5d47914eee4927f8"),
    ObjectId("695a8288acbe317030bf1279")  // <-- NEW post ID added
  ]
}
```

---

### 3. DISPLAY POSTS ROUTE (/profile)

```javascript
app.get("/profile", isloggedIn, async (req, res) => {
  // Step 1: Find user by email (from JWT token)
  // Step 2: POPULATE posts array (replace IDs with actual documents)
  let user = await userModel
    .findOne({ email: req.user.email })
    .populate('posts');  // KEY: This replaces ObjectIds with full post documents

  // Step 3: Pass user to EJS template
  res.render("profile", { user });
});
```

**Why `.populate('posts')`?**

```javascript
// WITHOUT populate:
user.posts = [
  ObjectId("695a81bf5d47914eee4927f8"),
  ObjectId("695a8288acbe317030bf1279")
]
// In EJS: val would be just an ObjectId, can't access val.content

// WITH populate:
user.posts = [
  {
    _id: ObjectId("695a81bf5d47914eee4927f8"),
    user: ObjectId("695a81a45d47914eee4927f3"),
    content: "My first post!",
    likes: [],
    date: 2026-01-05T10:30:00.000Z
  },
  {
    _id: ObjectId("695a8288acbe317030bf1279"),
    user: ObjectId("695a81a45d47914eee4927f3"),
    content: "My second post!",
    likes: [ObjectId("695a81a45d47914eee4927f4")],
    date: 2026-01-05T10:35:00.000Z
  }
]
// In EJS: val is full post object, can access val.content, val.likes, etc.
```

---

### 4. LIKE POST ROUTE (/like/:id)

```javascript
app.get('/like/:id', isloggedIn, async (req, res) => {
  // Step 1: Find post by ID from URL parameter
  let posts = await postModel.findOne({ _id: req.params.id }).populate('user');

  // Step 2: Log current user info
  console.log(req.user);
  // Output: { email: 'user@example.com', userid: ObjectId('...') }

  // Step 3: Add current user's ID to post.likes array
  posts.likes.push(req.user.userid);

  // Step 4: Save updated post
  await posts.save();

  // Step 5: Redirect back to profile
  res.redirect('/profile');
});
```

**Control Flow:**
```
Click like button → GET /like/[postId] → Find post → Add user to likes 
→ Save post → Redirect to /profile
```

**Post before liking:**
```javascript
{
  _id: ObjectId("695a81bf5d47914eee4927f8"),
  content: "Check this out!",
  likes: []
}
```

**Post after liking:**
```javascript
{
  _id: ObjectId("695a81bf5d47914eee4927f8"),
  content: "Check this out!",
  likes: [
    ObjectId("695a81a45d47914eee4927f3")  // <-- User's ID added
  ]
}
```

---

### 5. FRONTEND - PROFILE PAGE (EJS)

```html
<!-- profile.ejs -->
<!DOCTYPE html>
<html>
<head>
    <title>Profile</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-zinc-900">
    <div class="w-full min-h-screen bg-zinc-900 p-5 md:p-20 text-white">
        
        <!-- HEADER -->
        <div class="w-full flex justify-end">
            <a href="/logout" class="bg-red-500 py-3 px-3 mb-5 rounded-md">logout</a>
        </div>

        <!-- USER GREETING -->
        <h3 class="text-3xl mb-5">
            Hello, <span class="font-light"><%= user.name %></span> 🖐️
        </h3>

        <!-- CREATE POST FORM -->
        <h5 class="mb-5">Create new post</h5>
        <form action="/post" method="post">
            <textarea 
                placeholder="What's on your mind ?" 
                name="content"
                class="w-1/3 bg-transparent border-2 border-zinc-800 rounded-md p-3"
            ></textarea>
            <input 
                type="submit" 
                value="Create new post"
                class="bg-blue-500 py-3 px-2 rounded-md mt-2"
            >
        </form>

        <!-- DISPLAY POSTS -->
        <div class="posts mt-20">
            <h3 class="text-zinc-400 text-xl">Your posts</h3>
            <div class="post-container mt-5">
                <!-- Loop through all posts (reversed = newest first) -->
                <% user.posts.reverse().forEach(function(val){ %>
                    <div class="post w-1/3 p-4 mb-4 bg-zinc-800 rounded-md">
                        
                        <!-- POST AUTHOR -->
                        <h4 class="text-blue-500 mb-3">
                            @<%= user.username %>
                        </h4>

                        <!-- POST CONTENT -->
                        <p class="text-sm">
                            <%= val.content %>
                        </p>

                        <!-- LIKE BUTTON -->
                        <div class="btns flex mt-5 gap-5">
                            <!-- Link to like route with post ID -->
                            <a href="/like/<%= val._id %>" class="text-blue-500">
                                Like (<%= val.likes.length %>)
                            </a>
                            <a href="" class="text-zinc-600">Edit</a>
                        </div>

                    </div>
                <% }) %>
            </div>
        </div>

    </div>
</body>
</html>
```

**Key EJS Parts:**

1. **Loop through posts:**
   ```ejs
   <% user.posts.reverse().forEach(function(val){ %>
     <!-- val is the FULL post object -->
   <% }) %>
   ```

2. **Access post data:**
   ```ejs
   <%= val.content %>        <!-- Post text -->
   <%= val.likes.length %>   <!-- Number of likes -->
   <%= val._id %>            <!-- Post ID for like link -->
   ```

3. **Like button:**
   ```ejs
   <a href="/like/<%= val._id %>">Like</a>
   <!-- Generates: /like/695a81bf5d47914eee4927f8 -->
   ```

---

## Complete Data Flow Example

### Scenario: User Creates Post → Likes It

```
1. USER AT /profile
   ├─ Server: Find user with .populate('posts')
   ├─ User object:
   │  ├─ name: "Aaryan"
   │  ├─ username: "Ryan999"
   │  └─ posts: [
   │     {
   │       _id: "post1",
   │       user: "user1",
   │       content: "Hello World",
   │       likes: []
   │     }
   │  ]
   └─ Render profile.ejs with this user object

2. USER FILLS FORM AND SUBMITS
   ├─ Form data: { content: "Check this out!" }
   ├─ POST /post
   ├─ Server:
   │  ├─ Create post: { user: user1, content: "Check this out!", likes: [] }
   │  ├─ Push post._id to user.posts array
   │  └─ Save user
   └─ Redirect to /profile

3. PAGE RELOADS - NEW POST SHOWS UP
   ├─ Server: Find user with .populate('posts')
   ├─ User.posts now includes new post
   └─ EJS renders all posts including new one

4. USER CLICKS "LIKE"
   ├─ Link: /like/post1
   ├─ Server:
   │  ├─ Find post by ID
   │  ├─ Push user._id to post.likes
   │  └─ Save post
   └─ Redirect to /profile

5. PAGE RELOADS - LIKES INCREASED
   ├─ Post now has: likes: [user1]
   ├─ EJS shows: "Like (1)"
   └─ Success!
```

---

## File Structure

```
dataAssociationProject/
├── models/
│   ├── userModel.js    (User schema with posts array)
│   └── post.js         (Post schema with user & likes)
├── views/
│   ├── index.ejs       (Register page)
│   ├── loginPage.ejs   (Login page)
│   └── profile.ejs     (Post feed & creation)
├── public/
│   ├── images/
│   ├── javascripts/
│   └── stylesheets/
├── app.js              (All routes)
└── package.json
```

---

## Key Concepts

### Populate vs Lean

```javascript
// With .populate('posts')
const user = await User.findOne({ email }).populate('posts');
user.posts = [{ _id, content, likes }]  // Full documents
// Can access: post.content, post.likes

// Without populate
const user = await User.findOne({ email });
user.posts = [ObjectId(...), ObjectId(...)]  // Just IDs
// Cannot access: post.content, post.likes
```

### Array Push with IDs

```javascript
// Store only the ID, not full document
user.posts.push(newPost._id);  // ✓ Efficient

// NOT this:
user.posts.push(newPost);      // ✗ Redundant (stores full object)
```

### Middleware Protection

```javascript
// Public routes (anyone can access)
app.get('/');
app.get('/login');
app.post('/register');

// Protected routes (only logged-in users)
app.get('/profile', isloggedIn, ...);
app.post('/post', isloggedIn, ...);
app.get('/like/:id', isloggedIn, ...);
```

---

## Error Handling

### Common Issues & Fixes

| Issue | Cause | Fix |
|-------|-------|-----|
| `val.content` is undefined | Posts not populated | Add `.populate('posts')` |
| Like button not working | Wrong URL format | Use `/like/<%= val._id %>` |
| Post not saving | Not pushing to user.posts | Add `user.posts.push()` |
| EJS syntax error | Missing `/` in URL | Check template syntax |

---

## Security Considerations

1. **Authentication on sensitive routes** ✓
   ```javascript
   app.post('/post', isloggedIn, ...)  // Protected
   app.get('/like/:id', isloggedIn, ...)  // Protected
   ```

2. **JWT verification** ✓
   - Token checked via middleware
   - User ID extracted from JWT

3. **Data isolation** ✓
   - Users only see own posts
   - Each like tracks who liked it

---

## Summary Table

| Operation | Route | Method | Protected | Returns |
|-----------|-------|--------|-----------|---------|
| Get profile | /profile | GET | Yes | Renders profile.ejs |
| Create post | /post | POST | Yes | Redirects to /profile |
| Like post | /like/:id | GET | Yes | Redirects to /profile |
| View home | / | GET | No | Renders index.ejs |
| Login | /login | POST | No | Sets cookie, redirects |

---

## Next Steps

Potential features to add:
- **Edit post** - Update post content
- **Delete post** - Remove post and reference from user
- **Unlike** - Remove user ID from likes array
- **Comments** - Add nested comments to posts
- **Search** - Find posts by content
- **Follow users** - Subscribe to user's posts

