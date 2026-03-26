# TigerPanda Production Deployment Guide

Complete guide for deploying the TigerPanda food delivery platform to production.

---

## 1. SYSTEM REQUIREMENTS

- **Node.js**: v18.x or higher
- **MongoDB**: v6.x or Atlas cloud
- **Redis**: v7.x or Redis Cloud
- **Nginx**: v1.18+
- **SSL Certificate**: Let's Encrypt

---

## 2. DEPLOYMENT INSTRUCTIONS

### Step 1: VPS Setup
```bash
# SSH into your VPS
ssh root@your_server_ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install essential tools
sudo apt install git nginx redis-server -y

# Start Redis
sudo systemctl enable redis-server
sudo systemctl start redis-server
```

### Step 2: Clone & Install
```bash
# Create directory
sudo mkdir -p /var/www/tigerpanda
sudo chown -R $USER:$USER /var/www/tigerpanda

# Clone repository
git clone <your_repo> /var/www/tigerpanda

# Install backend dependencies
cd /var/www/tigerpanda/backend
npm install --production

# Install frontend dependencies and build
cd /var/www/tigerpanda/frontend
npm install
npm run build
```

### Step 3: Environment Variables

**Backend** (`/var/www/tigerpanda/backend/.env`):
```env
NODE_ENV=production
PORT=5000

# MongoDB
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/tigerpanda

# JWT
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRE=7d

# Redis
REDIS_URL=redis://localhost:6379

# Cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud
CLOUDINARY_API_KEY=your-key
CLOUDINARY_API_SECRET=your-secret

# Google Maps
GOOGLE_MAPS_API_KEY=your-google-maps-key

# Firebase (Push Notifications)
FIREBASE_PROJECT_ID=your-project
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com

# Frontend URL
FRONTEND_URL=https://tigerpanda.pk
```

**Frontend** (`/var/www/tigerpanda/frontend/.env.production`):
```env
VITE_API_URL=https://api.tigerpanda.pk/api
VITE_GOOGLE_MAPS_KEY=your-google-maps-key
VITE_SOCKET_URL=https://api.tigerpanda.pk
VITE_CLOUDINARY_CLOUD_NAME=your-cloud
```

### Step 4: PM2 Configuration
```bash
# Install PM2
sudo npm install -g pm2

# Start backend
cd /var/www/tigerpanda/backend
pm2 start ecosystem.config.js --env production

# Save PM2 config
pm2 startup
pm2 save
```

### Step 5: Nginx Configuration

Create `/etc/nginx/sites-available/tigerpanda`:
```nginx
# Frontend
server {
    server_name tigerpanda.pk www.tigerpanda.pk;
    root /var/www/tigerpanda/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://localhost:5000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }

    # Socket.io proxy
    location /socket.io/ {
        proxy_pass http://localhost:5000/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header Host $host;
    }

    # Static files caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}

# API subdomain (optional)
server {
    server_name api.tigerpanda.pk;
    
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/tigerpanda /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 6: SSL Certificate
```bash
# Install Certbot
sudo apt install python3-certbot-nginx -y

# Generate SSL
sudo certbot --nginx -d tigerpanda.pk -d www.tigerpanda.pk -d api.tigerpanda.pk

# Auto-renewal test
sudo certbot renew --dry-run
```

---

## 3. PRODUCTION CHECKLIST

### Security
- [ ] Change all default passwords and secrets
- [ ] Enable MongoDB IP whitelist (or use VPC peering)
- [ ] Configure firewall (UFW) - only allow 22, 80, 443
- [ ] Enable HTTPS redirect
- [ ] Set secure cookie flags in production
- [ ] Configure CORS to only allow your domain

### Performance
- [ ] Enable Gzip compression in Nginx
- [ ] Configure CDN for static assets
- [ ] Enable Redis for caching and sessions
- [ ] Set up MongoDB indexes
- [ ] Configure rate limiting

### Monitoring
- [ ] Set up PM2 monitoring (`pm2 monit`)
- [ ] Configure log rotation
- [ ] Set up error tracking (Sentry)
- [ ] Configure uptime monitoring (UptimeRobot)
- [ ] Set up MongoDB monitoring

### Backups
- [ ] Enable MongoDB Atlas automated backups
- [ ] Configure VPS snapshots (daily/weekly)
- [ ] Set up Redis persistence (AOF)
- [ ] Document restore procedures

---

## 4. KARACHI SERVICE AREA

The platform is restricted to Karachi with these bounds:
- **North**: 25.1°N
- **South**: 24.7°N
- **East**: 67.3°E
- **West**: 66.8°E

Google Places API is configured with country restriction to Pakistan (`components=country:pk`).

---

## 5. KEY FEATURES DEPLOYED

### Live Tracking System
- Real-time rider location updates via Redis (5-second intervals)
- Google Maps integration with pink route (#E21B70)
- ETA calculation with Karachi traffic estimates
- Socket.io for real-time updates

### Real-time Notifications
- Socket.io events for order status changes
- Sound notifications for restaurants (new orders)
- Sound notifications for customers (status updates)
- Browser push notifications via Firebase

### Live Chat System
- Chat between customer, rider, and restaurant
- Typing indicators
- Read receipts (✓✓)
- Image sharing via Cloudinary
- Push notifications for offline users

### Rider Order Flow
- 30-second accept window with fullscreen modal
- Navigation to restaurant with Google Maps
- Photo proof upload for pickup/delivery
- COD collection workflow

### Financial Systems
- Restaurant commission tracking (default 22%)
- Rider earnings (80% of delivery fee)
- Withdrawal to Bank, JazzCash, EasyPaisa
- Invoice generation (PDF)

---

## 6. TROUBLESHOOTING

### Common Issues

**Socket.io not connecting:**
```bash
# Check Nginx socket.io proxy config
sudo nginx -t
# Check PM2 logs
pm2 logs tigerpanda-backend
```

**Redis connection errors:**
```bash
# Check Redis status
sudo systemctl status redis-server
# Test connection
redis-cli ping
```

**Google Maps not loading:**
- Verify API key has correct restrictions
- Check billing is enabled
- Verify Maps JavaScript API is enabled

**MongoDB connection issues:**
- Check IP whitelist includes server IP
- Verify connection string format
- Check network access logs

---

## 7. SUPPORT

For issues or questions:
- GitHub Issues: <your_repo>/issues
- Email: support@tigerpanda.pk
