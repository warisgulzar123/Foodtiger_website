const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log('MongoDB Connected');
    
    // List all registered phones
    const users = await User.find({}, 'phone email role');
    console.log('\n=== Registered Users ===');
    console.log('Total users:', users.length);
    users.forEach(u => {
      console.log(`- Phone: ${u.phone}, Email: ${u.email}, Role: ${u.role}`);
    });
    
    // Check indexes
    const indexes = await mongoose.connection.collection('users').indexes();
    console.log('\n=== Indexes on users collection ===');
    indexes.forEach(idx => {
      console.log(`- ${idx.name}: ${JSON.stringify(idx.key)} (unique: ${idx.unique || false}, sparse: ${idx.sparse || false})`);
    });
    
    // Check for duplicate phones
    const duplicates = await User.aggregate([
      { $group: { _id: '$phone', count: { $sum: 1 }, docs: { $push: '$_id' } } },
      { $match: { count: { $gt: 1 } } }
    ]);
    
    if (duplicates.length > 0) {
      console.log('\n=== DUPLICATE PHONES FOUND ===');
      duplicates.forEach(d => {
        console.log(`Phone: ${d._id}, Count: ${d.count}, IDs: ${d.docs.join(', ')}`);
      });
    } else {
      console.log('\n✅ No duplicate phones found');
    }
    
    // Check for null/undefined phones
    const nullPhones = await User.countDocuments({ phone: null });
    const undefinedPhones = await User.countDocuments({ phone: { $exists: false } });
    console.log(`\n=== Phone Field Status ===`);
    console.log(`Null phones: ${nullPhones}`);
    console.log(`Undefined phones: ${undefinedPhones}`);
    
    process.exit();
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
