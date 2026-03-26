# FoodTiger Testing Credentials

Use these credentials to manually test the various dashboard roles within the application locally or once deployed.

**(Note: These are only applicable if you run the `node seeder.js -i` or `npm run data:import` script located in `/backend/package.json` to populate the DB).**

## 1. Super Admin Role
- **Email:** admin@foodtiger.com
- **Password:** admin123
- **Access:** Reaches `/admin/dashboard`. Can approve/reject restaurants, view system metrics, mass manage users.

## 2. Restaurant Owner Role
- **Email:** owner@kababjees.com
- **Password:** 123456
- **Access:** Reaches `/restaurant/dashboard`. Can create menu items, view incoming real-time orders, manage business hours.

## 3. Rider (Courier) Role
- **Email:** rider@delivery.com
- **Password:** 123456
- **Access:** Reaches `/rider/dashboard`. Can view active local deliveries, accept orders, trace maps, and track earnings per delivery.

## 4. Customer Role
- **Email:** customer@gmail.com
- **Password:** 123456
- **Access:** Standard entry points. Has an order history dashboard `/dashboard`, can leave reviews, check out carts.
