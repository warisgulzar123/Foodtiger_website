// TigerPanda Rider PWA Service Worker
const CACHE_NAME = 'tigerpanda-rider-v1';
const STATIC_CACHE = 'tigerpanda-rider-static-v1';
const DYNAMIC_CACHE = 'tigerpanda-rider-dynamic-v1';

// Assets to cache on install
const STATIC_ASSETS = [
  '/rider/login',
  '/index.html',
  '/offline.html',
  '/logo-v.png'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[Service Worker] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
      .catch((err) => console.error('[Service Worker] Install failed:', err))
  );
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
            .map((key) => {
              console.log('[Service Worker] Removing old cache:', key);
              return caches.delete(key);
            })
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip API calls (except for specific cached endpoints)
  if (url.pathname.startsWith('/api/') && !url.pathname.includes('/api/health')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // For navigation requests, use network first
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  // For static assets, use cache first
  event.respondWith(cacheFirst(request));
});

// Cache-first strategy
async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.error('[Service Worker] Fetch failed:', error);
    return caches.match('/offline.html');
  }
}

// Network-first strategy
async function networkFirst(request) {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('[Service Worker] Network failed, trying cache');
    const cachedResponse = await caches.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return offline page for navigation requests
    if (request.mode === 'navigate') {
      return caches.match('/offline.html');
    }
    
    throw error;
  }
}

// Push notification handler
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push received');
  
  let data = {};
  if (event.data) {
    data = event.data.json();
  }

  const options = {
    body: data.body || 'New notification from TigerPanda',
    icon: '/icons/rider-icon-192.png',
    badge: '/icons/badge-72.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'default',
    requireInteraction: true,
    data: {
      url: data.url || '/rider/dashboard',
      orderId: data.orderId
    },
    actions: [
      {
        action: 'accept',
        title: '✓ Accept Order',
        icon: '/icons/accept-icon.png'
      },
      {
        action: 'decline',
        title: '✗ Decline',
        icon: '/icons/decline-icon.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'TigerPanda Rider', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification clicked');
  
  event.notification.close();

  const action = event.action;
  const data = event.notification.data;

  if (action === 'accept' && data.orderId) {
    // Handle accept action
    event.waitUntil(
      fetch(`/api/rider/order/${data.orderId}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })
        .then(() => {
          return self.clients.openWindow(`/rider/delivery/${data.orderId}`);
        })
        .catch((err) => {
          console.error('[Service Worker] Accept failed:', err);
          return self.clients.openWindow('/rider/orders');
        })
    );
  } else if (action === 'decline' && data.orderId) {
    // Handle decline action
    event.waitUntil(
      fetch(`/api/rider/order/${data.orderId}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })
        .then(() => {
          return self.clients.openWindow('/rider/orders');
        })
        .catch((err) => {
          console.error('[Service Worker] Decline failed:', err);
        })
    );
  } else {
    // Default: open the app
    event.waitUntil(
      self.clients.openWindow(data.url || '/rider/dashboard')
    );
  }
});

// Background sync for offline order updates
self.addEventListener('sync', (event) => {
  console.log('[Service Worker] Background sync:', event.tag);
  
  if (event.tag === 'sync-location') {
    event.waitUntil(syncLocation());
  }
  
  if (event.tag === 'sync-order-status') {
    event.waitUntil(syncOrderStatus());
  }
});

// Sync location updates
async function syncLocation() {
  try {
    const db = await openIndexedDB();
    const pendingLocations = await getPendingData(db, 'pendingLocations');
    
    for (const location of pendingLocations) {
      await fetch('/api/rider/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(location.data)
      });
      
      await removePendingData(db, 'pendingLocations', location.id);
    }
  } catch (error) {
    console.error('[Service Worker] Location sync failed:', error);
  }
}

// Sync order status updates
async function syncOrderStatus() {
  try {
    const db = await openIndexedDB();
    const pendingStatuses = await getPendingData(db, 'pendingStatuses');
    
    for (const status of pendingStatuses) {
      await fetch(`/api/rider/order/${status.orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(status.data)
      });
      
      await removePendingData(db, 'pendingStatuses', status.id);
    }
  } catch (error) {
    console.error('[Service Worker] Status sync failed:', error);
  }
}

// IndexedDB helpers
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('TigerPandaRider', 1);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('pendingLocations')) {
        db.createObjectStore('pendingLocations', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('pendingStatuses')) {
        db.createObjectStore('pendingStatuses', { keyPath: 'id', autoIncrement: true });
      }
    };
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getPendingData(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function removePendingData(db, storeName, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Message handler for communication with main app
self.addEventListener('message', (event) => {
  console.log('[Service Worker] Message received:', event.data);
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data.type === 'CACHE_LOCATION') {
    // Store location for offline sync
    cacheLocationForSync(event.data.location);
  }
});

async function cacheLocationForSync(location) {
  try {
    const db = await openIndexedDB();
    const transaction = db.transaction('pendingLocations', 'readwrite');
    const store = transaction.objectStore('pendingLocations');
    store.add({ data: location, timestamp: Date.now() });
  } catch (error) {
    console.error('[Service Worker] Failed to cache location:', error);
  }
}
