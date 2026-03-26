// Firebase configuration for push notifications
// This is a placeholder file - replace with actual Firebase config in production

// Mock Firebase for development
const mockMessaging = {
    send: async (message) => {
        console.log('📱 Mock notification sent:', message.notification?.title);
        return { success: true, messageId: 'mock-' + Date.now() };
    },
    sendMulticast: async (message) => {
        console.log('📱 Mock multicast notification sent to', message.tokens?.length || 0, 'devices');
        return { success: true, successCount: message.tokens?.length || 1, failureCount: 0 };
    }
};

let firebaseApp = null;

try {
    const admin = require('firebase-admin');
    
    // Check if service account is configured
    if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
        try {
            const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
            firebaseApp = admin.initializeApp({
                credential: admin.credential.cert(serviceAccount)
            });
            console.log('🔥 Firebase initialized successfully');
        } catch (e) {
            console.log('⚠️ Firebase service account file not found - using mock mode');
        }
    } else {
        console.log('⚠️ Firebase not configured - using mock mode');
    }
} catch (error) {
    console.log('⚠️ firebase-admin not installed - using mock mode');
}

// Use mock if Firebase not initialized
if (!firebaseApp) {
    firebaseApp = { messaging: () => mockMessaging };
}

// Helper function to send notification to a specific device
const sendToDevice = async (deviceToken, payload) => {
    try {
        if (!deviceToken) {
            console.log('📱 No device token provided');
            return { success: false, error: 'No device token' };
        }

        const message = {
            token: deviceToken,
            notification: {
                title: payload.title || 'FoodTiger',
                body: payload.body || '',
            },
            data: payload.data || {},
        };

        const response = await firebaseApp.messaging().send(message);
        return { success: true, response };
    } catch (error) {
        console.error('Error sending notification:', error.message);
        return { success: false, error: error.message };
    }
};

// Helper function to send notification to multiple devices
const sendToMultipleDevices = async (deviceTokens, payload) => {
    try {
        if (!deviceTokens || deviceTokens.length === 0) {
            console.log('📱 No device tokens provided');
            return { success: false, error: 'No device tokens' };
        }

        const message = {
            tokens: deviceTokens,
            notification: {
                title: payload.title || 'FoodTiger',
                body: payload.body || '',
            },
            data: payload.data || {},
        };

        const response = await firebaseApp.messaging().sendMulticast(message);
        return {
            success: true,
            successCount: response.successCount,
            failureCount: response.failureCount
        };
    } catch (error) {
        console.error('Error sending multicast notification:', error.message);
        return { success: false, error: error.message };
    }
};

module.exports = {
    sendToDevice,
    sendToMultipleDevices,
    firebaseApp
};
