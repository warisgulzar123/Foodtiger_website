const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // Connection timeout settings
      serverSelectionTimeoutMS: 30000, // Timeout for server selection (30s)
      socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
      connectTimeoutMS: 30000, // Connection timeout (30s)
      
      // Connection pool settings
      maxPoolSize: 50, // Maximum number of sockets
      minPoolSize: 5, // Minimum number of sockets
      maxIdleTimeMS: 30000, // Close idle connections after 30s
      
      // Heartbeat settings
      heartbeatFrequencyMS: 10000, // Check connection every 10s
      
      // Retry settings
      retryWrites: true,
      retryReads: true,
      
      // Buffer settings
      bufferCommands: false, // Disable mongoose buffering
    });
    
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected - attempting to reconnect...');
    });
    
    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });
    
    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('👋 MongoDB connection closed (SIGINT)');
      process.exit(0);
    });
    
    process.on('SIGTERM', async () => {
      await mongoose.connection.close();
      console.log('👋 MongoDB connection closed (SIGTERM)');
      process.exit(0);
    });
    
  } catch (error) {
    console.error(`❌ MongoDB Connection Failed: ${error.message}`);
    
    // Retry connection after 5 seconds
    console.log('🔄 Retrying connection in 5 seconds...');
    setTimeout(() => {
      connectDB();
    }, 5000);
  }
};

module.exports = connectDB;
