# FoodTiger API Documentation

This document outlines the core endpoints for the FoodTiger platform.

## Base URL
`/api`

## Authentication

All endpoints requiring authentication must include a Bearer token in the `Authorization` header.

`Authorization: Bearer <your_jwt_token>`

---

## 1. Authentication Endpoints

### Register User
- **URL**: `/api/auth/register`
- **Method**: `POST`
- **Access**: Public
- **Body**:
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "role": "customer",           // "customer", "restaurant", "rider"
  "phone": "+923001234567"
}
```
- **Response**: `201 Created`
```json
{
  "success": true,
  "token": "eyJhbGci...",
  "user": {
    "_id": "60d5ec...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "customer"
  }
}
```

### Login User
- **URL**: `/api/auth/login`
- **Method**: `POST`
- **Access**: Public
- **Body**:
```json
{
  "email": "john@example.com",
  "password": "password123"
}
```
- **Response**: `200 OK` (Same as Register)

---

## 2. Restaurant Endpoints

### Get Nearby Restaurants
- **URL**: `/api/restaurants/nearby?lat=xx.xx&lng=yy.yy&radius=5`
- **Method**: `GET`
- **Access**: Public
- **Query Params**:
  - `lat` (Required): Latitude
  - `lng` (Required): Longitude
  - `radius`: Distance in km (Default: 5)
- **Response**: `200 OK`
```json
{
  "success": true,
  "count": 10,
  "data": [
     {
        "_id": "60d5ed...",
        "name": "Pizza Palace",
        "cuisine": ["Italian", "Pizza"],
        ...
     }
  ]
}
```

### Get Restaurant Menu
- **URL**: `/api/restaurants/:id/menu`
- **Method**: `GET`
- **Access**: Public
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": [
    {
       "_id": "...",
       "name": "Pizzas",
       "items": [
          {
             "name": "Margherita",
             "price": 800
          }
       ]
    }
  ]
}
```

---

## 3. Order Endpoints

### Create Order
- **URL**: `/api/orders`
- **Method**: `POST`
- **Access**: Private (Customer)
- **Body**:
```json
{
  "restaurant": "60d5ed...",
  "items": [
    {
      "menuItem": "60d5ee...",
      "name": "Margherita",
      "price": 800,
      "quantity": 2
    }
  ],
  "deliveryAddress": {
    "street": "123 Main St",
    "city": "Lahore",
    "lat": 31.5204,
    "lng": 74.3587
  },
  "paymentMethod": "card", // "cash", "card"
  "paymentIntentId": "pi_12345..." // If card payment
}
```
- **Response**: `201 Created`

### Get My Orders (Customer/Restaurant/Rider specific)
- **URL**: `/api/orders/me`
- **Method**: `GET`
- **Access**: Private
- **Response**: `200 OK`

---

## 4. Payment Endpoints

### Create Stripe Payment Intent
- **URL**: `/api/payments/create-intent`
- **Method**: `POST`
- **Access**: Private
- **Body**:
```json
{
  "amount": 1600,
  "currency": "pkr"
}
```
- **Response**: `200 OK`
```json
{
  "success": true,
  "clientSecret": "pi_12345_secret_abcde"
}
```
