const Redis = require('ioredis');

// In-memory fallback cache
const memoryCache = new Map();
const memoryCacheExpiry = new Map();
const memoryGeoSet = new Map(); // For GEO operations: key -> Map<riderId, {lng, lat}>
const memorySets = new Map(); // For SET operations: key -> Set<value>
const memorySortedSets = new Map(); // For ZSET operations: key -> Map<member, score>

const memoryFallback = {
    get: (key) => {
        const value = memoryCache.get(key);
        const expiry = memoryCacheExpiry.get(key);
        if (expiry && Date.now() > expiry) {
            memoryCache.delete(key);
            memoryCacheExpiry.delete(key);
            return null;
        }
        return value;
    },
    set: (key, value, ttlSeconds = 3600) => {
        memoryCache.set(key, value);
        memoryCacheExpiry.set(key, Date.now() + (ttlSeconds * 1000));
        return 'OK';
    },
    setex: (key, ttlSeconds, value) => {
        memoryCache.set(key, value);
        memoryCacheExpiry.set(key, Date.now() + (ttlSeconds * 1000));
        return 'OK';
    },
    del: (key) => {
        memoryCache.delete(key);
        memoryCacheExpiry.delete(key);
        return 1;
    },
    keys: () => Array.from(memoryCache.keys()),
    // GEO commands - simplified in-memory implementation
    geoadd: (key, lng, lat, member) => {
        if (!memoryGeoSet.has(key)) {
            memoryGeoSet.set(key, new Map());
        }
        memoryGeoSet.get(key).set(member, { lng, lat });
        return 1;
    },
    georadius: (key, lng, lat, radius, unit, ...options) => {
        const geoSet = memoryGeoSet.get(key);
        if (!geoSet) return [];

        const results = [];
        const radiusKm = unit === 'km' ? radius : (unit === 'm' ? radius / 1000 : radius);

        for (const [member, coords] of geoSet) {
            const distance = calculateDistance(lat, lng, coords.lat, coords.lng);
            if (distance <= radiusKm) {
                results.push([member, distance, [coords.lng, coords.lat]]);
            }
        }

        // Sort by distance
        results.sort((a, b) => a[1] - b[1]);
        return results;
    },
    // SET commands
    sadd: (key, member) => {
        if (!memorySets.has(key)) {
            memorySets.set(key, new Set());
        }
        const set = memorySets.get(key);
        const isNew = !set.has(member);
        set.add(member);
        return isNew ? 1 : 0;
    },
    srem: (key, member) => {
        const set = memorySets.get(key);
        if (!set) return 0;
        const existed = set.has(member);
        set.delete(member);
        return existed ? 1 : 0;
    },
    // Sorted set commands
    zrem: (key, member) => {
        const zset = memorySortedSets.get(key);
        if (!zset) return 0;
        const existed = zset.has(member);
        zset.delete(member);
        return existed ? 1 : 0;
    }
};

// Haversine distance calculation
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(deg) {
    return deg * (Math.PI / 180);
}

let redis = null;
let isRedisConnected = false;
let reconnectAttempts = 0;
const maxReconnectAttempts = 10;

try {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
        connectTimeout: 10000,
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => {
            if (times > maxReconnectAttempts) {
                console.warn('⚠️ Redis max reconnect attempts reached, using memory fallback');
                return null; // Stop retrying
            }
            const delay = Math.min(times * 500, 5000); // Exponential backoff
            console.log(`Redis reconnecting in ${delay}ms (attempt ${times})`);
            return delay;
        }
    });

    redis.on('connect', () => {
        console.log('✅ Redis connected successfully');
        isRedisConnected = true;
        reconnectAttempts = 0;
    });

    redis.on('ready', () => {
        isRedisConnected = true;
    });

    redis.on('error', (err) => {
        // Only log once per connection failure, not every retry
        if (isRedisConnected || reconnectAttempts === 0) {
            console.warn('⚠️ Redis connection error:', err.message);
        }
        isRedisConnected = false;
        reconnectAttempts++;
    });

    redis.on('close', () => {
        isRedisConnected = false;
    });

} catch (err) {
    console.warn('⚠️ Redis initialization failed, using memory fallback:', err.message);
}

// Export wrapper with fallback
const redisWrapper = {
    get: async (key) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.get(key);
            } catch (err) {
                return memoryFallback.get(key);
            }
        }
        return memoryFallback.get(key);
    },
    set: async (key, value, ttlSeconds) => {
        if (isRedisConnected && redis) {
            try {
                if (ttlSeconds) {
                    return await redis.set(key, value, 'EX', ttlSeconds);
                }
                return await redis.set(key, value);
            } catch (err) {
                return memoryFallback.set(key, value, ttlSeconds);
            }
        }
        return memoryFallback.set(key, value, ttlSeconds);
    },
    setex: async (key, ttlSeconds, value) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.setex(key, ttlSeconds, value);
            } catch (err) {
                return memoryFallback.setex(key, ttlSeconds, value);
            }
        }
        return memoryFallback.setex(key, ttlSeconds, value);
    },
    del: async (key) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.del(key);
            } catch (err) {
                return memoryFallback.del(key);
            }
        }
        return memoryFallback.del(key);
    },
    keys: async (pattern) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.keys(pattern);
            } catch (err) {
                return memoryFallback.keys();
            }
        }
        return memoryFallback.keys();
    },
    // GEO commands
    geoadd: async (key, lng, lat, member) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.geoadd(key, lng, lat, member);
            } catch (err) {
                console.log('⚠️ Redis geoadd failed, using memory fallback');
                return memoryFallback.geoadd(key, lng, lat, member);
            }
        }
        return memoryFallback.geoadd(key, lng, lat, member);
    },
    georadius: async (key, lng, lat, radius, unit, ...options) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.georadius(key, lng, lat, radius, unit, ...options);
            } catch (err) {
                console.log('⚠️ Redis georadius failed, using memory fallback');
                return memoryFallback.georadius(key, lng, lat, radius, unit, ...options);
            }
        }
        return memoryFallback.georadius(key, lng, lat, radius, unit, ...options);
    },
    // SET commands
    sadd: async (key, member) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.sadd(key, member);
            } catch (err) {
                return memoryFallback.sadd(key, member);
            }
        }
        return memoryFallback.sadd(key, member);
    },
    srem: async (key, member) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.srem(key, member);
            } catch (err) {
                return memoryFallback.srem(key, member);
            }
        }
        return memoryFallback.srem(key, member);
    },
    // Sorted set commands
    zrem: async (key, member) => {
        if (isRedisConnected && redis) {
            try {
                return await redis.zrem(key, member);
            } catch (err) {
                return memoryFallback.zrem(key, member);
            }
        }
        return memoryFallback.zrem(key, member);
    },
    isConnected: () => isRedisConnected,
    // Direct access for pub/sub
    raw: redis
};

module.exports = redisWrapper;
