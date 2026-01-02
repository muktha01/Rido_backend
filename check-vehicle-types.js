const mongoose = require('mongoose');
const DynamicPricing = require('./models/DynamicPricing');

mongoose.connect('mongodb+srv://muktharsayyad9945:8nVB6CLDX4KGZuRE@ridoo.0ugih.mongodb.net/Ridodrop?retryWrites=true&w=majority&appName=Ridoo')
  .then(async () => {
    console.log('✅ Connected to MongoDB\n');
    
    // Get all active vehicle types
    const vehicleTypes = await DynamicPricing.find({ isActive: true })
      .select('vehicleType category subType displayName')
      .sort({ category: 1, subType: 1 })
      .lean();
    
    console.log('📋 Active Vehicle Types in DynamicPricing:');
    console.log('═'.repeat(80));
    
    vehicleTypes.forEach((type, index) => {
      console.log(`\n${index + 1}. Vehicle Type:`);
      console.log(`   vehicleType: "${type.vehicleType}"`);
      console.log(`   category: "${type.category}"`);
      console.log(`   subType: "${type.subType}"`);
      console.log(`   displayName: "${type.displayName}"`);
    });
    
    console.log('\n' + '═'.repeat(80));
    console.log('\n💡 The "vehicleType" field is what gets sent to customer app as "id"');
    console.log('💡 Customer app sends this back as "vehicleSubType" in booking request');
    console.log('💡 This must match rider\'s "vehicleSubType" field for filtering\n');
    
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Error:', err.message);
    process.exit(1);
  });
