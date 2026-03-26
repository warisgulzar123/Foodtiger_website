# TigerPanda API Documentation - New Endpoints

## Overview
This document covers all new API endpoints added for the TigerPanda food delivery platform enhancements.

---

## 🔐 Rider Authentication APIs

### Send OTP
```
POST /api/rider/send-otp
```
**Body:**
```json
{
  "phone": "+923001234567"
}
```
**Response:**
```json
{
  "success": true,
  "message": "OTP sent successfully"
}
```

### Verify OTP
```
POST /api/rider/verify-otp
```
**Body:**
```json
{
  "phone": "+923001234567",
  "otp": "123456"
}
```
**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": "...", "name": "...", "role": "rider" }
}
```

### Resend OTP (60-second cooldown)
```
POST /api/rider/resend-otp
```
**Body:**
```json
{
  "phone": "+923001234567"
}
```
**Response:**
```json
{
  "success": true,
  "message": "OTP resent successfully"
}
```
**Error (cooldown active):**
```json
{
  "success": false,
  "error": "Please wait 45 seconds before requesting a new OTP",
  "retryAfter": 45
}
```

---

## 🛵 Rider System APIs

### Update Rider Location (Redis Geo)
```
POST /api/rider/location
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "lat": 24.8607,
  "lng": 67.0011,
  "heading": 180,
  "orderId": "optional_order_id"
}
```
**Response:**
```json
{
  "success": true,
  "message": "Location updated"
}
```

### Get Rider Stats
```
GET /api/rider/stats
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": {
    "totalDeliveries": 156,
    "todayDeliveries": 8,
    "totalEarnings": 45000,
    "todayEarnings": 2400,
    "averageRating": 4.8,
    "completionRate": 98.5,
    "onlineHours": 6.5
  }
}
```

### Get Active Delivery
```
GET /api/rider/active-delivery
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "order_id",
    "restaurant": { "name": "...", "location": {...} },
    "customer": { "name": "...", "phone": "..." },
    "deliveryAddress": { "address": "...", "lat": 24.86, "lng": 67.00 },
    "status": "on_the_way",
    "totalAmount": 1500
  }
}
```

### Get Delivery History
```
GET /api/rider/history?page=1&limit=20
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": [...orders],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 156,
    "pages": 8
  }
}
```

### Reject Order
```
POST /api/rider/order/:id/reject
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "reason": "Too far from current location"
}
```
**Response:**
```json
{
  "success": true,
  "message": "Order rejected"
}
```

### Find Nearby Riders (Admin/System)
```
POST /api/rider/find-nearby
```
**Body:**
```json
{
  "lat": 24.8607,
  "lng": 67.0011,
  "radius": 5
}
```
**Response:**
```json
{
  "success": true,
  "data": [
    { "riderId": "...", "name": "...", "distance": 1.2, "lat": 24.86, "lng": 67.00 },
    { "riderId": "...", "name": "...", "distance": 2.5, "lat": 24.85, "lng": 67.01 }
  ]
}
```

---

## 💬 Chat APIs

### Get Chat History
```
GET /api/chat/:orderId
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "msg_id",
      "sender": { "_id": "...", "name": "..." },
      "receiver": { "_id": "...", "name": "..." },
      "message": "Hello!",
      "type": "text",
      "isRead": true,
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ]
}
```

### Send Message
```
POST /api/chat/:orderId/message
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "receiverId": "user_id",
  "message": "I'm on my way!",
  "type": "text"
}
```
**For location sharing:**
```json
{
  "receiverId": "user_id",
  "type": "location",
  "location": { "lat": 24.8607, "lng": 67.0011, "address": "..." }
}
```
**For image sharing:**
```json
{
  "receiverId": "user_id",
  "type": "image",
  "imageUrl": "https://cloudinary.com/..."
}
```

### Mark Messages as Read
```
PUT /api/chat/:orderId/read
```
**Headers:** `Authorization: Bearer <token>`

### Get Unread Count
```
GET /api/chat/unread-count
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": {
    "total": 5,
    "byOrder": [
      { "orderId": "...", "count": 3 },
      { "orderId": "...", "count": 2 }
    ]
  }
}
```

### Get Chat Participants
```
GET /api/chat/:orderId/participants
```
**Headers:** `Authorization: Bearer <token>`
**Response:**
```json
{
  "success": true,
  "data": [
    { "id": "...", "name": "Customer", "role": "customer", "phone": "..." },
    { "id": "...", "name": "Rider", "role": "rider", "phone": "..." },
    { "id": "...", "name": "Restaurant", "role": "restaurant", "phone": "..." }
  ]
}
```

---

## ⭐ Review APIs

### Get Restaurant Reviews
```
GET /api/reviews/restaurant/:restaurantId?page=1&limit=10
```
**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "review_id",
      "user": { "name": "...", "avatar": "..." },
      "rating": 5,
      "comment": "Great food!",
      "photos": [...],
      "restaurantReply": { "comment": "...", "createdAt": "..." },
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 50, "pages": 5 },
  "ratingDistribution": [
    { "_id": 5, "count": 30 },
    { "_id": 4, "count": 15 }
  ]
}
```

### Create Review
```
POST /api/reviews
```
**Headers:** `Authorization: Bearer <token>` (Customer only)
**Body:**
```json
{
  "restaurantId": "restaurant_id",
  "orderId": "order_id",
  "rating": 5,
  "comment": "Excellent food and fast delivery!",
  "photos": [{ "url": "...", "public_id": "..." }]
}
```

### Respond to Review (Restaurant)
```
POST /api/reviews/:id/respond
```
**Headers:** `Authorization: Bearer <token>` (Restaurant owner)
**Body:**
```json
{
  "comment": "Thank you for your feedback!"
}
```

### Get My Reviews
```
GET /api/reviews/my-reviews
```
**Headers:** `Authorization: Bearer <token>`

### Delete Review
```
DELETE /api/reviews/:id
```
**Headers:** `Authorization: Bearer <token>`

---

## 🎁 Promotion APIs

### Get Active Promotions (Public)
```
GET /api/promotions/active
```
**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "promo_id",
      "code": "WELCOME20",
      "title": "20% Off First Order",
      "type": "percentage",
      "value": 20,
      "minOrderAmount": 500,
      "validUntil": "2024-12-31"
    }
  ]
}
```

### Validate Promotion Code
```
POST /api/promotions/validate
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "code": "WELCOME20",
  "orderAmount": 1500,
  "restaurantId": "optional"
}
```
**Response:**
```json
{
  "success": true,
  "data": {
    "promotion": { "code": "WELCOME20", "type": "percentage", "value": 20 },
    "discount": 300,
    "freeDelivery": false,
    "finalAmount": 1200
  }
}
```

### Create Promotion (Admin)
```
POST /api/promotions
```
**Headers:** `Authorization: Bearer <token>` (Admin)
**Body:**
```json
{
  "code": "SUMMER25",
  "title": "Summer Sale",
  "description": "25% off all orders",
  "type": "percentage",
  "value": 25,
  "minOrderAmount": 1000,
  "maxDiscount": 500,
  "usageLimit": 1000,
  "perUserLimit": 2,
  "validFrom": "2024-06-01",
  "validUntil": "2024-08-31",
  "applicableTo": "all"
}
```

### Get All Promotions (Admin)
```
GET /api/promotions?page=1&limit=20&isActive=true
```
**Headers:** `Authorization: Bearer <token>` (Admin)

### Update Promotion (Admin)
```
PUT /api/promotions/:id
```
**Headers:** `Authorization: Bearer <token>` (Admin)

### Delete Promotion (Admin)
```
DELETE /api/promotions/:id
```
**Headers:** `Authorization: Bearer <token>` (Admin)

### Get Promotion Stats (Admin)
```
GET /api/promotions/:id/stats
```
**Headers:** `Authorization: Bearer <token>` (Admin)
**Response:**
```json
{
  "success": true,
  "data": {
    "promotion": {...},
    "usageCount": 450,
    "totalSavings": 125000,
    "recentOrders": [...]
  }
}
```

---

## 🔍 Search APIs

### Search Restaurants & Menu Items
```
GET /api/search?q=biryani&lat=24.86&lng=67.00&radius=5&cuisine= Pakistani&minRating=4&sort=rating
```
**Response:**
```json
{
  "success": true,
  "data": {
    "restaurants": [...],
    "menuItems": [
      {
        "itemId": "...",
        "name": "Chicken Biryani",
        "price": 350,
        "image": "...",
        "restaurantName": "Biryani House",
        "restaurantId": "..."
      }
    ],
    "total": 25
  }
}
```

### Get Search Suggestions
```
GET /api/search/suggestions?q=bur
```
**Response:**
```json
{
  "success": true,
  "data": {
    "restaurants": [{ "name": "Burger Lab", "cuisine": ["Fast Food"] }],
    "cuisines": ["Burgers"],
    "dishes": ["Burger", "Burrito"]
  }
}
```

### Get Popular Searches
```
GET /api/search/popular
```
**Response:**
```json
{
  "success": true,
  "data": {
    "cuisines": [{ "name": "Biryani", "count": 45 }],
    "restaurants": [...top rated restaurants...]
  }
}
```

---

## 🔌 Socket.io Events

### Client → Server Events

| Event | Data | Description |
|-------|------|-------------|
| `join_user_room` | `userId` | Join personal notification room |
| `join_order_room` | `orderId` | Join order tracking room |
| `join_chat` | `orderId` | Join chat room for order |
| `leave_chat` | `orderId` | Leave chat room |
| `send_message` | `{ orderId, senderId, receiverId, message, type, imageUrl, location }` | Send chat message |
| `typing` | `{ orderId, userId, isTyping }` | Typing indicator |
| `update_location` | `{ orderId, riderId, lat, lng, heading }` | Update rider location |
| `rider_online` | `{ riderId, lat, lng }` | Rider goes online |
| `rider_offline` | `{ riderId }` | Rider goes offline |
| `join_restaurant_room` | `restaurantId` | Restaurant joins their room |
| `order_status_update` | `{ orderId, status, restaurantId, customerId, riderId }` | Order status changed |
| `new_order` | `{ restaurantId, order }` | New order notification |
| `rider_accepted_order` | `{ orderId, riderId, restaurantId, customerId }` | Rider accepted order |
| `delivery_completed` | `{ riderId }` | Delivery completed |

### Server → Client Events

| Event | Data | Description |
|-------|------|-------------|
| `new_message` | `MessageObject` | New chat message |
| `chat_notification` | `{ orderId, message, senderName }` | Chat notification |
| `display_typing` | `{ orderId, userId, isTyping }` | Someone is typing |
| `messages_read` | `{ orderId, readBy }` | Messages marked read |
| `unread_update` | `{ orderId }` | Unread count changed |
| `rider_location_update` | `{ lat, lng, heading, timestamp }` | Rider location update |
| `order_status_changed` | `{ orderId, status }` | Order status changed |
| `new_order_received` | `OrderObject` | New order for restaurant |
| `rider_assigned` | `{ orderId, riderId }` | Rider assigned to order |

---

## 📊 Order Status Flow

```
pending → accepted → preparing → ready_for_pickup → rider_assigned → rider_arrived → picked_up → on_the_way → delivered
                                                    ↘ cancelled
```

### Status Descriptions:
- `pending` - Order placed by customer
- `accepted` - Restaurant accepted order
- `preparing` - Food being prepared
- `ready_for_pickup` - Food ready, waiting for rider
- `rider_assigned` - Rider assigned, heading to restaurant
- `rider_arrived` - Rider arrived at restaurant
- `picked_up` - Rider picked up order
- `on_the_way` - Rider on the way to customer
- `delivered` - Order delivered
- `cancelled` - Order cancelled

---

## 🔑 Redis Keys

| Key | Type | Description |
|-----|------|-------------|
| `riders:online` | GEOSET | Online riders with locations |
| `rider:{id}:status` | STRING | Rider status (online/offline) |
| `rider:{id}:location` | STRING (JSON) | Rider's last location |
| `rider:{id}:stats` | STRING (JSON) | Cached rider stats |
| `chat:{orderId}:unread` | HASH | Unread message counts |
| `otp:cooldown:{phone}` | STRING | OTP cooldown timestamp |
| `promotions:active` | STRING (JSON) | Cached active promotions |
| `search:{query}` | STRING (JSON) | Cached search results |
| `suggestions:{query}` | STRING (JSON) | Cached suggestions |

---

## 🚀 Environment Variables Required

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGO_URI=mongodb://localhost:27017/tigerpanda

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your_jwt_secret
JWT_COOKIE_EXPIRE=7

# Twilio
TWILIO_ACCOUNT_SID=your_sid
TWILIO_AUTH_TOKEN=your_token
TWILIO_PHONE_NUMBER=+1234567890

# Google Maps
GOOGLE_MAPS_API_KEY=your_api_key

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud
CLOUDINARY_API_KEY=your_key
CLOUDINARY_API_SECRET=your_secret

# VAPID (Push Notifications)
VITE_VAPID_PUBLIC_KEY=your_vapid_key
```

---

## 📝 Notes

1. All protected routes require `Authorization: Bearer <token>` header
2. Location updates should be sent every 5 seconds when rider is on active delivery
3. OTP cooldown is 60 seconds enforced via Redis
4. Chat messages support text, image, and location types
5. Promotion codes are case-insensitive
6. Search results are cached for 2 minutes
7. Rider stats are cached for 5 minutes in Redis
