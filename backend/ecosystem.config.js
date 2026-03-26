module.exports = {
    apps: [
        {
            name: "foodtiger-api",
            script: "./server.js",
            instances: "max", // Utilize all CPU cores for clustering
            exec_mode: "cluster",
            autorestart: true,
            watch: false,
            max_memory_restart: "1G",
            env: {
                NODE_ENV: "development",
            },
            env_production: {
                NODE_ENV: "production",
            }
        }
    ]
};
