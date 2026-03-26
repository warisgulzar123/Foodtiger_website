const sendSMS = async (phoneNumber, message) => {
    // In development, just log the SMS
    if (process.env.NODE_ENV !== 'production') {
        console.log(`[DEV SMS] To: ${phoneNumber} | Message: ${message}`);
        return { success: true, dev: true };
    }

    try {
        const client = require('twilio')(
            process.env.TWILIO_ACCOUNT_SID,
            process.env.TWILIO_AUTH_TOKEN
        );

        const result = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: phoneNumber,
        });

        return { success: true, sid: result.sid };
    } catch (error) {
        console.error('SMS Error:', error.message);
        return { success: false, error: error.message };
    }
};

module.exports = sendSMS;
