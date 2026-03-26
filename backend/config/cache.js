const NodeCache = require('node-cache');
const Redis = require('ioredis');

let redisClient = null;

if (process.env.REDIS_URL) {
    redisClient = new Redis(process.env.REDIS_URL, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false
    });

    redisClient.on('error', (err) => console.error('Redis Client Error', err));
    redisClient.on('connect', () => console.log('Redis connected successfully'));
}

const localCache = new NodeCache({
    stdTTL: 600,
    checkperiod: 120,
    useClones: false,
});

module.exports = {
    get: async (key) => {
        if (redisClient) return JSON.parse(await redisClient.get(key));
        return localCache.get(key);
    },
    set: async (key, value, ttl) => {
        if (redisClient) {
            const stringValue = JSON.stringify(value);
            if (ttl) return await redisClient.set(key, stringValue, 'EX', ttl);
            return await redisClient.set(key, stringValue);
        }
        return localCache.set(key, value, ttl);
    },
    del: async (key) => {
        if (redisClient) return await redisClient.del(key);
        return localCache.del(key);
    },
    flush: async () => {
        if (redisClient) return await redisClient.flushall();
        return localCache.flushAll();
    },
    has: async (key) => {
        if (redisClient) return (await redisClient.exists(key)) === 1;
        return localCache.has(key);
    },
};
