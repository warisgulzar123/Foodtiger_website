const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

async function deleteUser() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    // Delete users with specific phones
    const phonesToDelete = ['03198511706', '03198511345'];
    const result = await User.deleteMany({ phone: { $in: phonesToDelete } });
    
    console.log(`✅ Deleted ${result.deletedCount} users`);

    // Show remaining users
    const users = await User.find({}, 'phone email name role');
    console.log(`\n📊 Remaining users: ${users.length}`);
    users.forEach((u, i) => {
      console.log(`${i + 1}. ${u.phone} - ${u.email} (${u.role})`);
    });

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

deleteUser();
