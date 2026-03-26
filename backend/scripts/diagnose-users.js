const mongoose = require('mongoose');
const User = require('../models/User');
require('dotenv').config();

async function diagnose() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected');

    // 1. Count total users
    const totalUsers = await User.countDocuments();
    console.log(`📊 Total users: ${totalUsers}`);

    // 2. List all users with their phone and email
    const users = await User.find({}, 'name email phone role status');
    console.log('\n📋 ALL REGISTERED USERS:');
    users.forEach((u, i) => {
      console.log(`${i + 1}. Phone: ${u.phone}, Email: ${u.email}, Name: ${u.name}, Role: ${u.role}, Status: ${u.status}`);
    });

    // 3. Check for duplicate phones
    const phoneCounts = {};
    users.forEach(u => {
      const phone = u.phone || 'null';
      phoneCounts[phone] = (phoneCounts[phone] || 0) + 1;
    });

    const duplicates = Object.entries(phoneCounts).filter(([_, count]) => count > 1);
    if (duplicates.length > 0) {
      console.log('\n⚠️ DUPLICATE PHONES FOUND:');
      duplicates.forEach(([phone, count]) => {
        console.log(`Phone "${phone}" appears ${count} times`);
      });
    } else {
      console.log('\n✅ No duplicate phones found');
    }

    // 4. Check indexes
    const indexes = await mongoose.connection.collection('users').indexes();
    console.log('\n📌 CURRENT INDEXES:');
    indexes.forEach(idx => {
      console.log(`- ${idx.name}: ${JSON.stringify(idx.key)} ${idx.unique ? '(unique)' : ''} ${idx.sparse ? '(sparse)' : ''}`);
    });

    // 5. Check for null/undefined values
    const nullPhones = await User.countDocuments({ phone: null });
    const nullEmails = await User.countDocuments({ email: null });
    console.log(`\n📊 NULL VALUES:`);
    console.log(`- Null phones: ${nullPhones}`);
    console.log(`- Null emails: ${nullEmails}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

diagnose();
