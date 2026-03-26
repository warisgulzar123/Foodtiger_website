const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

async function cleanup() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    // 1. Find and remove duplicate phones (keep only the first one)
    const users = await User.find({}, 'phone email role createdAt').sort({ createdAt: 1 });
    const seenPhones = new Set();
    const duplicatesToRemove = [];

    for (const user of users) {
      const phone = user.phone || 'null';
      if (seenPhones.has(phone)) {
        duplicatesToRemove.push(user._id);
        console.log(`⚠️ Duplicate found: ${user.phone} (${user.email}) - will remove`);
      } else {
        seenPhones.add(phone);
      }
    }

    if (duplicatesToRemove.length > 0) {
      await User.deleteMany({ _id: { $in: duplicatesToRemove } });
      console.log(`✅ Removed ${duplicatesToRemove.length} duplicate users`);
    } else {
      console.log('✅ No duplicates to remove');
    }

    // 2. Delete test/temp users
    const testUsers = await User.deleteMany({
      $or: [
        { email: { $regex: /test|temp|demo/i } },
        { name: { $regex: /test|demo/i } }
      ]
    });
    console.log(`✅ Cleaned ${testUsers.deletedCount} test users`);

    // 3. Show remaining users
    const remaining = await User.countDocuments();
    console.log(`📊 Remaining users: ${remaining}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

cleanup();
