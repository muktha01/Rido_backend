#!/usr/bin/env node

/**
 * Test script to send push notifications to customers
 * Usage: node test-customer-notification.js <phone_number>
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const { sendCustomerNotification } = require('./utils/pushNotifications');

const phoneNumber = process.argv[2];

if (!phoneNumber) {
  console.error('❌ Usage: node test-customer-notification.js <phone_number>');
  console.error('   Example: node test-customer-notification.js 8340866868');
  process.exit(1);
}

async function testCustomerNotification() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Find customer by phone
    const customer = await User.findOne({ phone: phoneNumber })
      .select('name phone expoPushToken');

    if (!customer) {
      console.error(`❌ Customer not found with phone: ${phoneNumber}`);
      process.exit(1);
    }

    console.log('📱 Customer found:');
    console.log(`   Name: ${customer.name}`);
    console.log(`   Phone: ${customer.phone}`);
    console.log(`   Push Token: ${customer.expoPushToken || 'NOT REGISTERED'}\n`);

    if (!customer.expoPushToken) {
      console.error('❌ Customer does not have a push token registered');
      console.error('   Please login to the customer app on a PHYSICAL DEVICE first');
      process.exit(1);
    }

    if (customer.expoPushToken.includes('TEST')) {
      console.error('❌ Customer has a TEST token (not valid for real notifications)');
      console.error('   This means the app is running in simulator/emulator');
      console.error('   Please login on a PHYSICAL DEVICE to get a valid token');
      process.exit(1);
    }

    // Send test notification
    console.log('📤 Sending test notification...\n');

    const notification = {
      title: '🎉 Test Notification',
      body: 'This is a test notification from Ridodrop!',
      data: {
        type: 'test',
        message: 'Testing customer push notifications',
        timestamp: new Date().toISOString()
      },
      priority: 'high',
      channelId: 'orders',
      badge: 1
    };

    const result = await sendCustomerNotification(customer.expoPushToken, notification);

    if (result.success) {
      console.log('✅ Notification sent successfully!');
      console.log('   Check your phone for the notification\n');
      console.log('📋 Ticket details:', result.tickets);
    } else {
      console.error('❌ Failed to send notification:', result.error);
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

testCustomerNotification();
