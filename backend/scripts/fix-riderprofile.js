const mongoose = require('mongoose');
const User = require('../models/User');
const RiderProfile = require('../models/RiderProfile');
require('dotenv').config();

async function fixRiderProfile() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ MongoDB Connected\n');

    // 1. Check all indexes on riderprofiles collection
    const indexes = await mongoose.connection.collection('riderprofiles').indexes();
    console.log('📌 CURRENT RIDERPROFILE INDEXES:');
    indexes.forEach(idx => {
      console.log(`- ${idx.name}: ${JSON.stringify(idx.key)}`);
      console.log(`  Unique: ${idx.unique || false}, Sparse: ${idx.sparse || false}`);
    });

    // 2. Find RiderProfiles with null userId or user
    const nullUserProfiles = await RiderProfile.find({
      $or: [
        { userId: null },
        { userId: { $exists: false } },
        { user: null },
        { user: { $exists: false } }
      ]
    });
    console.log(`\n⚠️ RiderProfiles with null/missing userId: ${nullUserProfiles.length}`);

    // 3. Find orphaned RiderProfiles (user doesn't exist)
    const allProfiles = await RiderProfile.find();
    let orphanedProfiles = [];
    for (const profile of allProfiles) {
      if (profile.userId) {
        const user = await User.findById(profile.userId);
        if (!user) {
          orphanedProfiles.push(profile);
        }
      }
    }
    console.log(`🔗 Orphaned RiderProfiles (user deleted): ${orphanedProfiles.length}`);

    // 4. Find orphaned Users (created but RiderProfile failed)
    const riders = await User.find({ role: 'rider' });
    let orphanedUsers = [];
    for (const rider of riders) {
      const profile = await RiderProfile.findOne({ userId: rider._id });
      if (!profile) {
        orphanedUsers.push(rider);
      }
    }
    console.log(`👤 Orphaned Riders (no profile): ${orphanedUsers.length}`);
    orphanedUsers.forEach((u, i) => {
      console.log(`  ${i + 1}. ${u.phone} - ${u.email}`);
    });

    // 5. Drop the problematic user_1 index
    console.log('\n🔧 Dropping old user_1 index...');
    try {
      await mongoose.connection.collection('riderprofiles').dropIndex('user_1');
      console.log('✅ Dropped user_1 index');
    } catch (e) {
      console.log('⚠️ user_1 index not found or already dropped');
    }

    // 6. Delete orphaned profiles with null userId
    if (nullUserProfiles.length > 0) {
      console.log('\n🧹 Cleaning up null userId profiles...');
      await RiderProfile.deleteMany({
        $or: [
          { userId: null },
          { userId: { $exists: false } }
        ]
      });
      console.log(`✅ Deleted ${nullUserProfiles.length} profiles with null userId`);
    }

    // 7. Delete orphaned users (riders without profiles)
    if (orphanedUsers.length > 0) {
      console.log('\n🧹 Cleaning up orphaned riders...');
      const orphanedIds = orphanedUsers.map(u => u._id);
      await User.deleteMany({ _id: { $in: orphanedIds } });
      console.log(`✅ Deleted ${orphanedUsers.length} orphaned riders`);
    }

    // 8. Show remaining riders
    const remainingRiders = await User.find({ role: 'rider' }, 'phone email');
    console.log(`\n📊 Remaining riders: ${remainingRiders.length}`);
    remainingRiders.forEach((u, i) => {
      console.log(`${i + 1}. ${u.phone} - ${u.email}`);
    });

    console.log('\n✅ Fix complete!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

fixRiderProfile();
