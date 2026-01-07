const mongoose = require('mongoose');
require('dotenv').config();

// Load models after dotenv
const Rider = require('./models/RiderSchema');
const User = require('./models/User'); // Preload to avoid schema error
const Referral = require('./models/Referral');
const ReferralCampaign = require('./models/ReferralCampaign');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ridodrop';

async function simulateReferralRides() {
  try {
    await mongoose.connect(MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000
    });
    
    console.log('✅ Connected to MongoDB\n');
    
    const targetPhone = '7788556699';
    
    // Find the rider
    const rider = await Rider.findOne({ phone: targetPhone });
    
    if (!rider) {
      console.log('❌ Rider not found with phone:', targetPhone);
      await mongoose.disconnect();
      process.exit(1);
    }
    
    console.log('📋 Found Rider:');
    console.log('   Name:', rider.name);
    console.log('   Rider ID:', rider.riderId);
    console.log('   Phone:', rider.phone);
    console.log('');
    
    // Find the referral record for this rider
    const referralRecord = await Referral.findOne({ referredUserId: rider._id })
      .populate('referrerId', 'name phone riderId referralCode walletBalance');
    
    if (!referralRecord) {
      console.log('❌ No referral record found for this rider');
      console.log('   This rider was not registered using a referral code');
      await mongoose.disconnect();
      process.exit(1);
    }
    
    console.log('🎁 Found Referral Record:');
    console.log('   Referrer:', referralRecord.referrerName, '(' + referralRecord.referrerPhone + ')');
    console.log('   Referral Code:', referralRecord.referralCode);
    console.log('   Current Rides:', referralRecord.totalRidesCompleted);
    console.log('   Status:', referralRecord.status);
    console.log('   Total Rewards Earned:', '₹' + referralRecord.totalRewardsEarned);
    console.log('   Pending Rewards:', '₹' + referralRecord.pendingRewards);
    console.log('');
    
    // Get the referral campaign
    const campaign = await ReferralCampaign.findOne({
      vehicleType: referralRecord.vehicleType || '2W',
      isActive: true
    });
    
    if (!campaign) {
      console.log('⚠️ No active campaign found, using default milestones');
    } else {
      console.log('📊 Active Campaign:', campaign.name);
      console.log('   Vehicle Type:', campaign.vehicleType);
      console.log('   Milestones:');
      campaign.milestones.forEach(m => {
        console.log(`   - ${m.rides} rides: ₹${m.reward}`);
      });
      console.log('');
    }
    
    // Set rides to 15
    const targetRides = 15;
    console.log(`🚀 Simulating ${targetRides} completed rides...\n`);
    
    // Update the referral record
    referralRecord.totalRidesCompleted = targetRides;
    
    // Calculate milestones and rewards
    if (campaign && campaign.milestones) {
      let totalRewards = 0;
      const milestonesCompleted = [];
      
      campaign.milestones.forEach(milestone => {
        if (targetRides >= milestone.rides) {
          totalRewards += milestone.reward;
          milestonesCompleted.push({
            rides: milestone.rides,
            rewardAmount: milestone.reward,
            completedAt: new Date()
          });
          console.log(`✅ Milestone ${milestone.rides} rides: +₹${milestone.reward}`);
        }
      });
      
      referralRecord.milestonesCompleted = milestonesCompleted;
      referralRecord.totalRewardsEarned = totalRewards;
      referralRecord.pendingRewards = totalRewards; // In real system, this would be reduced as rewards are paid
      
      // Check if all milestones are completed
      const allMilestonesCompleted = milestonesCompleted.length === campaign.milestones.length;
      referralRecord.status = allMilestonesCompleted ? 'completed' : 'pending';
      
      console.log('\n💰 Total Rewards: ₹' + totalRewards);
    }
    
    await referralRecord.save();
    console.log('\n✅ Referral record updated successfully!');
    
    // Update referrer's wallet balance (optional - for testing)
    if (referralRecord.totalRewardsEarned > 0) {
      const referrer = await Rider.findById(referralRecord.referrerId);
      if (referrer) {
        const oldBalance = referrer.walletBalance || 0;
        referrer.walletBalance = oldBalance + referralRecord.totalRewardsEarned;
        await referrer.save();
        console.log(`\n💳 Updated ${referrer.name}'s wallet:`);
        console.log(`   Old Balance: ₹${oldBalance}`);
        console.log(`   Reward Added: ₹${referralRecord.totalRewardsEarned}`);
        console.log(`   New Balance: ₹${referrer.walletBalance}`);
      }
    }
    
    console.log('\n📊 Final Referral Status:');
    console.log('   Rides Completed:', referralRecord.totalRidesCompleted);
    console.log('   Milestones Achieved:', referralRecord.milestonesCompleted.length);
    console.log('   Total Rewards:', '₹' + referralRecord.totalRewardsEarned);
    console.log('   Status:', referralRecord.status);
    
    await mongoose.disconnect();
    console.log('\n✅ Done! Check the admin dashboard to see the updated referral.');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

simulateReferralRides();
