const User = require('../models/User');
const jwt = require('jsonwebtoken');
const path = require('path');
const XLSX = require('xlsx');
const Referral = require('../models/Referral');
const CustomerReferralSettings = require('../models/CustomerReferralSettings');

// Get all users with filters (for admin)
exports.getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, role, status } = req.query;

    // Build filter object
    const filter = {};

    if (role) {
      filter.role = role;
    }

    if (status) {
      filter.status = status;
    }

    // Search filter
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { customerId: { $regex: search, $options: 'i' } }
      ];
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get users
    const users = await User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).select('-password'); // Exclude password field

    // Get total count for pagination
    const total = await User.countDocuments(filter);

    res.status(200).json({
      success: true,
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Error in getAllUsers:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching users',
      error: error.message
    });
  }
};

// Get user by ID
exports.getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    let user;

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findById(id).select('-password');
    } else {
      // Assume it's a customerId
      user = await User.findOne({ customerId: id }).select('-password');
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Error in getUserById:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user',
      error: error.message
    });
  }
};

exports.getProfile = async (req, res) => {
  try {
    // req.user is already the complete user object from auth middleware
    console.log('User profile:', req.user);
    res.json(req.user);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    console.log('📝 Request body:', req.body);
    console.log('📝 Request files:', req.file);
    const { name, lname, phone, gender, role, usedReferralCode } = req.body;
    console.log(`📝 Extracted usedReferralCode: "${usedReferralCode}"`);

    // Check if user already exists by phone
    const existingUser = await User.findOne({ phone });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this phone already exists' });
    }

    // Handle profile photo - accept Cloudinary URL or uploaded file
    let profilePhoto;
    if (req.body.profilePhoto && typeof req.body.profilePhoto === 'string' && req.body.profilePhoto.includes('cloudinary')) {
      // Cloudinary URL provided directly
      profilePhoto = req.body.profilePhoto;
      console.log('✅ Using Cloudinary URL for profile photo:', profilePhoto);
    } else if (req.file) {
      // Legacy: File uploaded directly to backend
      const filePath = req.file.path.replace(/\\/g, '/'); // normalize Windows paths
      profilePhoto = `${req.protocol}://${req.get('host')}/${filePath}`;
      console.log('⚠️ Using local file upload (legacy):', profilePhoto);
    }

    // Generate unique customerId and referralCode
    const customerId = `CUST${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const referralCode = `REF${Date.now()}${Math.floor(Math.random() * 10000)}`;

    const newUser = new User({
      name,
      lname,
      // Email field removed to avoid database index issues
      phone,
      gender,
      role,
      profilePhoto,
      customerId,
      referralCode
    });

    await newUser.save();

    // Handle customer referral code if provided
    if (usedReferralCode) {
      console.log(`🔍 UsedReferralCode provided: ${usedReferralCode}`);
      await createCustomerReferralRecord(newUser, usedReferralCode);
    } else {
      console.log('ℹ️ No referral code provided during registration');
    }

    // Generate JWT
    const token = jwt.sign({ userId: newUser._id, role: newUser.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

    console.log('✅ User created successfully with token');
    
    // Return user data without password
    const userResponse = {
      _id: newUser._id,
      name: newUser.name,
      lname: newUser.lname,
      phone: newUser.phone,
      gender: newUser.gender,
      role: newUser.role,
      profilePhoto: newUser.profilePhoto,
      customerId: newUser.customerId,
      referralCode: newUser.referralCode,
      walletBalance: newUser.walletBalance || 0
    };
    
    res.status(201).json({
      message: 'User created successfully',
      token,
      user: userResponse
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Helper function to create customer referral record
async function createCustomerReferralRecord(referredUser, usedReferralCode) {
  try {
    // Find the referrer by their referral code
    const referrer = await User.findOne({ referralCode: usedReferralCode });
    
    if (!referrer) {
      console.log(`Referral code ${usedReferralCode} not found - skipping referral creation`);
      return;
    }

    // Don't allow self-referrals
    if (referrer._id.toString() === referredUser._id.toString()) {
      console.log('Self-referral attempt detected - skipping');
      return;
    }

    // Check if referral settings exist
    let settings = await CustomerReferralSettings.findOne();
    if (!settings) {
      // Create default settings if none exist
      settings = await CustomerReferralSettings.create({
        referrerReward: 100,
        referredDiscount: 50,
        maxDiscountAmount: 50,
        minBookingAmount: 100,
        isActive: true
      });
    }

    // Check if settings are active
    if (!settings.isActive) {
      console.log('Customer referral program is currently inactive');
      return;
    }

    // Create the referral record
    const referral = new Referral({
      referrerId: referrer._id,
      referrerPhone: referrer.phone,
      referrerName: referrer.name,
      referralCode: usedReferralCode,
      referredUserId: referredUser._id,
      referredUserPhone: referredUser.phone,
      referredUserName: referredUser.name,
      referredUserRole: 'customer',
      referralType: 'customer',
      vehicleType: null, // Not applicable for customer referrals
      rewardAmount: settings.referrerReward,
      status: 'pending',
      campaignType: 'Customer Referral Program'
    });

    await referral.save();
    console.log(`✅ Customer referral record created: ${referrer.customerId} → ${referredUser.customerId}`);

    // Create personal referral coupon for the new user
    await createReferralCouponForUser(referredUser, settings);

  } catch (error) {
    console.error('Error creating customer referral record:', error);
  }
}

// Helper function to create a personal referral coupon for referred user
async function createReferralCouponForUser(user, settings) {
  try {
    const Coupon = require('../models/Coupon');
    
    // Generate unique coupon code
    const couponCode = `WELCOME${user.customerId || user.phone.slice(-4)}`;
    
    // Check if coupon already exists
    const existingCoupon = await Coupon.findOne({ couponCode });
    if (existingCoupon) {
      console.log(`⚠️ Referral coupon ${couponCode} already exists`);
      return;
    }

    // Create coupon valid for 30 days
    const validityStart = new Date();
    const validityEnd = new Date();
    validityEnd.setDate(validityEnd.getDate() + 30);

    const coupon = new Coupon({
      couponCode: couponCode,
      description: `Referral Reward - Get ₹${settings.referredDiscount} off on your first booking!`,
      discountType: 'Flat Amount',
      value: settings.referredDiscount,
      usageLimit: '1', // Single use
      usageLimitNumber: 1,
      used: 0,
      status: 'Active',
      validityStart: validityStart,
      validityEnd: validityEnd,
      createdBy: 'System - Referral Program',
      minOrderAmount: settings.minBookingAmount,
      maxDiscountAmount: settings.maxDiscountAmount,
      applicableFor: ['customer'],
      vehicleTypes: ['All'],
      isFirstTimeUser: true,
      isActive: true
    });

    await coupon.save();
    
    // Store coupon code in user record
    user.referralCouponCode = couponCode;
    await user.save();

    console.log(`🎁 Created referral coupon ${couponCode} for user ${user.customerId}`);
    console.log(`   Discount: ₹${settings.referredDiscount}, Valid until: ${validityEnd.toDateString()}`);
  } catch (error) {
    console.error('Error creating referral coupon:', error);
    // Don't throw - coupon creation failure shouldn't block registration
  }
}

// Block user
exports.blockUser = async (req, res) => {
  try {
    const { id } = req.params;
    let user;

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findByIdAndUpdate(id, { isBlocked: 'true', status: 'blocked' }, { new: true }).select('-password');
    } else {
      // Assume it's a customerId
      user = await User.findOneAndUpdate({ customerId: id }, { isBlocked: 'true', status: 'blocked' }, { new: true }).select('-password');
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User blocked successfully',
      data: user
    });
  } catch (error) {
    console.error('Error in blockUser:', error);
    res.status(500).json({
      success: false,
      message: 'Error blocking user',
      error: error.message
    });
  }
};

// Unblock user
exports.unblockUser = async (req, res) => {
  try {
    const { id } = req.params;
    let user;

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findByIdAndUpdate(id, { isBlocked: 'false', status: 'active' }, { new: true }).select('-password');
    } else {
      // Assume it's a customerId
      user = await User.findOneAndUpdate({ customerId: id }, { isBlocked: 'false', status: 'active' }, { new: true }).select('-password');
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User unblocked successfully',
      data: user
    });
  } catch (error) {
    console.error('Error in unblockUser:', error);
    res.status(500).json({
      success: false,
      message: 'Error unblocking user',
      error: error.message
    });
  }
};

// Update user
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Remove sensitive fields that shouldn't be updated this way
    delete updateData.password;
    delete updateData.customerId;
    delete updateData.referralCode;

    // Handle profile photo - accept Cloudinary URL or uploaded file
    if (req.body.profilePhoto && typeof req.body.profilePhoto === 'string' && req.body.profilePhoto.includes('cloudinary')) {
      // Cloudinary URL provided directly
      updateData.profilePhoto = req.body.profilePhoto;
      console.log('✅ Using Cloudinary URL for profile photo update:', updateData.profilePhoto);
    } else if (req.file) {
      // Legacy: File uploaded directly to backend
      const filePath = req.file.path.replace(/\\/g, '/');
      updateData.profilePhoto = `${req.protocol}://${req.get('host')}/${filePath}`;
      console.log('⚠️ Using local file upload (legacy):', updateData.profilePhoto);
    }

    let user;

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findByIdAndUpdate(id, { $set: updateData }, { new: true, runValidators: true }).select('-password');
    } else {
      // Assume it's a customerId
      user = await User.findOneAndUpdate({ customerId: id }, { $set: updateData }, { new: true, runValidators: true }).select('-password');
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: user
    });
  } catch (error) {
    console.error('Error in updateUser:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating user',
      error: error.message
    });
  }
};

// Delete user
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    let user;

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findByIdAndDelete(id);
    } else {
      // Assume it's a customerId
      user = await User.findOneAndDelete({ customerId: id });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Error in deleteUser:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting user',
      error: error.message
    });
  }
};

// Export customers data to Excel
exports.exportCustomersToExcel = async (req, res) => {
  try {
    console.log('📊 Exporting customers to Excel...');

    const { search, role, status } = req.query;
    const query = {};

    if (role) query.role = role;
    if (status) query.status = status;

    // Search filter
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { customerId: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query).select('customerId name email phone address city role status createdAt').lean();

    console.log(`📊 Found ${users.length} customers to export`);

    // Check if there are users to export
    if (users.length === 0) {
      console.log('⚠️ No customers found to export');
      const excelData = [
        {
          'S.No': '',
          'Customer ID': '',
          Name: '',
          Email: '',
          Phone: '',
          Address: '',
          City: '',
          Role: '',
          Status: '',
          'Registration Date': ''
        }
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Customers');
      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=customers_data_${new Date().toISOString().split('T')[0]}.xlsx`);
      return res.send(excelBuffer);
    }

    // Transform data for Excel export
    const excelData = users.map((user, index) => ({
      'S.No': index + 1,
      'Customer ID': user.customerId || 'N/A',
      Name: user.name || 'N/A',
      Email: user.email || 'N/A',
      Phone: user.phone || 'N/A',
      Address: user.address || 'N/A',
      City: user.city || 'N/A',
      Role: user.role || 'customer',
      Status: user.status || 'Active',
      'Registration Date': user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=customers_data_${new Date().toISOString().split('T')[0]}.xlsx`);

    // Send the Excel file
    res.send(excelBuffer);
    console.log(`✅ Excel file sent successfully with ${excelData.length} customers`);
  } catch (error) {
    console.error('❌ Error exporting customers to Excel:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting customers data',
      error: error.message
    });
  }
};

// Export customers detailed data to Excel
exports.exportCustomersDocuments = async (req, res) => {
  try {
    console.log('📄 Exporting customers detailed data...');

    const { search, role, status } = req.query;
    const query = {};

    if (role) query.role = role;
    if (status) query.status = status;

    // Search filter
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { customerId: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .select('customerId name email phone altMobile address city pincode role status createdAt referralCode')
      .lean();

    console.log(`📄 Found ${users.length} customers with detailed data to export`);

    // Check if there are users to export
    if (users.length === 0) {
      console.log('⚠️ No customers found to export');
      const documentsData = [
        {
          'S.No': '',
          'Customer ID': '',
          Name: '',
          Email: '',
          Phone: '',
          'Alternative Phone': '',
          Address: '',
          City: '',
          Pincode: '',
          Role: '',
          Status: '',
          'Referral Code': '',
          'Registration Date': ''
        }
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(documentsData);
      XLSX.utils.book_append_sheet(wb, ws, 'Customer Details');
      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=customers_documents_${new Date().toISOString().split('T')[0]}.xlsx`);
      return res.send(excelBuffer);
    }

    // Transform data for document export
    const documentsData = users.map((user, index) => ({
      'S.No': index + 1,
      'Customer ID': user.customerId || 'N/A',
      Name: user.name || 'N/A',
      Email: user.email || 'N/A',
      Phone: user.phone || 'N/A',
      'Alternative Phone': user.altMobile || 'N/A',
      Address: user.address || 'N/A',
      City: user.city || 'N/A',
      Pincode: user.pincode || 'N/A',
      Role: user.role || 'customer',
      Status: user.status || 'Active',
      'Referral Code': user.referralCode || 'N/A',
      'Registration Date': user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(documentsData);

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Customer Details');

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=customers_documents_${new Date().toISOString().split('T')[0]}.xlsx`);

    // Send the Excel file
    res.send(excelBuffer);
    console.log(`✅ Documents Excel file sent successfully with ${documentsData.length} customers`);
  } catch (error) {
    console.error('❌ Error exporting customers documents:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting customers documents',
      error: error.message
    });
  }
};

// Get customer orders by vehicle type
exports.getCustomerOrders = async (req, res) => {
  try {
    const { id } = req.params;
    const Booking = require('../models/Booking');
    const Rider = require('../models/RiderSchema');

    // Find user first
    let user;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findById(id);
    } else {
      user = await User.findOne({ customerId: id });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get all bookings for this user
    const bookings = await Booking.find({ userId: user._id.toString() })
      .populate('driver', 'name phone')
      .sort({ createdAt: -1 })
      .lean();

    // Group bookings by vehicle type
    const groupedOrders = {
      '2W': [],
      '3W': [],
      'Truck': []
    };

    bookings.forEach(booking => {
      const vehicleType = booking.vehicleType || 'Other';
      const order = {
        orderId: booking.bookingId || booking._id,
        date: new Date(booking.createdAt).toLocaleDateString(),
        amount: parseFloat(booking.amountPay || 0).toFixed(2),
        status: booking.bookingStatus === 'completed' ? 'Completed' : 
                booking.bookingStatus === 'cancelled' ? 'Canceled' : 
                booking.bookingStatus === 'ongoing' ? 'Ongoing' : 'Pending',
        driver: booking.driver?.name || null,
        driverMobile: booking.driver?.phone || null
      };

      if (groupedOrders[vehicleType]) {
        groupedOrders[vehicleType].push(order);
      }
    });

    res.status(200).json({
      success: true,
      data: groupedOrders
    });
  } catch (error) {
    console.error('Error in getCustomerOrders:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching customer orders',
      error: error.message
    });
  }
};

// Get customer wallet details with transactions
exports.getCustomerWalletDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const Transaction = require('../models/Transaction');

    // Find user first
    let user;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findById(id);
    } else {
      user = await User.findOne({ customerId: id });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get all transactions for this user
    const transactions = await Transaction.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .lean();

    // Format transactions
    const formattedTransactions = transactions.map(txn => ({
      _id: txn._id,
      type: txn.type === 'credit' ? 'Top Up' : 'Debit',
      amount: txn.type === 'credit' ? Math.abs(txn.amount) : -Math.abs(txn.amount),
      date: new Date(txn.createdAt).toLocaleDateString(),
      createdAt: txn.createdAt,
      description: txn.description || 'Wallet transaction'
    }));

    res.status(200).json({
      success: true,
      data: {
        balance: user.walletBalance || 0,
        transactions: formattedTransactions
      }
    });
  } catch (error) {
    console.error('Error in getCustomerWalletDetails:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching wallet details',
      error: error.message
    });
  }
};

// Get customer referral details
exports.getCustomerReferralDetails = async (req, res) => {
  try {
    const { id } = req.params;

    // Find user first
    let user;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      user = await User.findById(id);
    } else {
      user = await User.findOne({ customerId: id });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.referralCode) {
      return res.status(200).json({
        success: true,
        data: {
          totalReferrals: 0,
          referrals: []
        }
      });
    }

    // Get referrals made by this user
    const referrals = await Referral.find({ referredBy: user._id })
      .populate('referee', 'name phone email customerId')
      .sort({ createdAt: -1 })
      .lean();

    // Format referrals
    const formattedReferrals = referrals.map(ref => ({
      id: ref._id,
      customerName: ref.referee?.name || 'Unknown',
      customerId: ref.referee?.customerId || 'N/A',
      phone: ref.referee?.phone || 'N/A',
      status: ref.status || 'pending',
      rewardEarned: ref.rewardAmount || 0,
      date: new Date(ref.createdAt).toLocaleDateString()
    }));

    res.status(200).json({
      success: true,
      data: {
        totalReferrals: referrals.length,
        referrals: formattedReferrals
      }
    });
  } catch (error) {
    console.error('Error in getCustomerReferralDetails:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching referral details',
      error: error.message
    });
  }
};

// Update customer's push token
exports.updatePushToken = async (req, res) => {
  try {
    const { phone, expoPushToken } = req.body;

    if (!phone || !expoPushToken) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and push token are required'
      });
    }

    console.log(`📲 Updating push token for customer: ${phone}`);

    // Find and update user
    const user = await User.findOneAndUpdate(
      { phone },
      { expoPushToken },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    console.log(`✅ Push token updated for customer: ${phone}`);

    res.status(200).json({
      success: true,
      message: 'Push token updated successfully',
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        expoPushToken: user.expoPushToken
      }
    });
  } catch (error) {
    console.error('Error in updatePushToken:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating push token',
      error: error.message
    });
  }
};
