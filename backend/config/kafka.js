const { Kafka } = require('kafkajs');

const isKafkaEnabled = process.env.KAFKA_ENABLED === 'true';

let kafka, producer, consumer;

if (isKafkaEnabled) {
    kafka = new Kafka({
        clientId: 'FoodTiger-delivery',
        brokers: [process.env.KAFKA_BROKER || 'localhost:9092'],
        ssl: process.env.KAFKA_SSL === 'true',
        sasl: process.env.KAFKA_USERNAME ? {
            mechanism: 'scram-sha-256',
            username: process.env.KAFKA_USERNAME,
            password: process.env.KAFKA_PASSWORD,
        } : undefined,
    });

    producer = kafka.producer();
    consumer = kafka.consumer({ groupId: 'delivery-group' });
} else {
    // Mock for dev
    producer = {
        connect: async () => { },
        send: async () => { console.log('[Kafka-Mock] Message sent (dry-run)'); },
        disconnect: async () => { },
    };
    consumer = {
        connect: async () => { },
        subscribe: async () => { },
        run: async () => { console.log('[Kafka-Mock] Consumer running (dry-run)'); },
        disconnect: async () => { },
    };
}

const connectKafka = async () => {
    if (!isKafkaEnabled) {
        console.log('Kafka is disabled via .env: skipping connection.');
        return;
    }
    try {
        await producer.connect();
        console.log('Kafka Producer connected');

        await consumer.connect();
        console.log('Kafka Consumer connected');
    } catch (err) {
        console.warn('Kafka connection failed (likely skipped in dev):', err.message);
    }
};

const sendMessage = async (topic, message) => {
    try {
        await producer.send({
            topic,
            messages: [{ value: JSON.stringify(message) }],
        });
    } catch (err) {
        if (isKafkaEnabled) {
            console.error(`Failed to send message to Kafka topic ${topic}:`, err.message);
        }
    }
};

module.exports = {
    connectKafka,
    sendMessage,
    consumer,
};
