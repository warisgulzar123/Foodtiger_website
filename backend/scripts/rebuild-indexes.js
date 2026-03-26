const mongoose = require('mongoose');
require('dotenv').config();

async function rebuildIndexes() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    const db = mongoose.connection.db;
    const collection = db.collection('users');

    // Get current indexes
    const currentIndexes = await collection.indexes();
    console.log('\n📌 Current indexes:');
    currentIndexes.forEach(idx => console.log(`- ${idx.name}`));

    // Drop existing phone and email indexes
    console.log('\n🔧 Dropping old indexes...');
    try {
      await collection.dropIndex('phone_1');
      console.log('✅ Dropped phone_1 index');
    } catch (e) {
      console.log('⚠️ phone_1 index not found');
    }

    try {
      await collection.dropIndex('email_1');
      console.log('✅ Dropped email_1 index');
    } catch (e) {
      console.log('⚠️ email_1 index not found');
    }

    // Create new indexes with proper options
    console.log('\n🔨 Creating new indexes...');

    await collection.createIndex(
      { phone: 1 },
      { unique: true, background: true, name: 'phone_1' }
    );
    console.log('✅ Created phone index (unique)');

    await collection.createIndex(
      { email: 1 },
      { unique: true, sparse: true, background: true, name: 'email_1' }
    );
    console.log('✅ Created email index (unique, sparse)');

    // Verify new indexes
    const newIndexes = await collection.indexes();
    console.log('\n📌 New indexes:');
    newIndexes.forEach(idx => {
      console.log(`- ${idx.name}: ${JSON.stringify(idx.key)} (unique: ${idx.unique || false}, sparse: ${idx.sparse || false})`);
    });

    console.log('\n🎉 All indexes rebuilt successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

rebuildIndexes();
