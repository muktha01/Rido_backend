const User = require('../models/User');
const Rider = require('../models/RiderSchema');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const Admin = require('../models/Admin');

const otpStoree = new Map();

// Generate JWT tokens
const generateTokens = (userId, role) => {
  const accessToken = jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: '24h' }); // 24 hours

  const refreshToken = jwt.sign({ userId, role }, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, { expiresIn: '7d' });

  return { accessToken, refreshToken };
};

// Set cookie options
const getCookieOptions = (isProduction = false) => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'strict' : 'lax',
  path: '/'
});

// Admin Registration
exports.adminRegister = async (req, res) => {
  try {
    const { email, password, firstName, lastName, role, mobile } = req.body;

    // Validation
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        message: 'All fields are required',
        required: ['email', 'password', 'firstName', 'lastName']
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters long'
      });
    }

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({
      $or: [{ email }, { mobile }]
    });

    if (existingAdmin) {
      return res.status(409).json({
        message: 'Admin with this email or mobile already exists'
      });
    }

    // Generate username from email
    const username = email.split('@')[0] + '_' + Date.now();

    // Create new admin
    const admin = new Admin({
      username,
      email,
      password,
      firstName,
      lastName,
      mobile,
      role: role || 'admin'
    });

    // Set default permissions
    admin.permissions = admin.getDefaultPermissions();
    await admin.save();

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(admin._id, admin.role);

    // Save refresh token
    admin.refreshToken = refreshToken;
    await admin.save();

    // Set cookies
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, {
      ...getCookieOptions(isProduction),
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });
    res.cookie('refreshToken', refreshToken, {
      ...getCookieOptions(isProduction),
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      admin: {
        id: admin._id,
        username: admin.username,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        fullName: admin.fullName || admin.displayName, // Use real field or virtual fallback
        displayName: admin.displayName, // Virtual field for display
        mobile: admin.mobile,
        role: admin.role,
        permissions: admin.permissions
      },
      tokens: { accessToken, refreshToken }
    });
  } catch (error) {
    console.error('Admin registration error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    res.status(500).json({
      message: 'Internal server error',
      error: error.message // Temporarily show error message
    });
  }
};

// Admin Login
exports.adminLogin = async (req, res) => {
  try {
    const { identifier, password } = req.body; // Changed from username to identifier

    if (!identifier || !password) {
      return res.status(400).json({
        message: 'Email/Mobile and password are required'
      });
    }

    // Find admin (identifier can be email or mobile)
    const admin = await Admin.findOne({
      $or: [{ email: identifier }, { mobile: identifier }],
      isActive: true
    });

    if (!admin) {
      return res.status(401).json({
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await admin.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Invalid credentials'
      });
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(admin._id, admin.role);

    // Update admin without triggering validation on the entire document
    await Admin.findByIdAndUpdate(
      admin._id,
      {
        refreshToken: refreshToken,
        lastLogin: new Date()
      },
      {
        runValidators: false // Skip validation for existing documents
      }
    );

    // Set cookies
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, {
      ...getCookieOptions(isProduction),
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });
    res.cookie('refreshToken', refreshToken, {
      ...getCookieOptions(isProduction),
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      admin: {
        id: admin._id,
        username: admin.username,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        fullName: admin.fullName || admin.displayName, // Use real field or virtual fallback
        displayName: admin.displayName, // Virtual field for display
        mobile: admin.mobile,
        role: admin.role,
        permissions: admin.permissions,
        lastLogin: admin.lastLogin
      },
      tokens: { accessToken, refreshToken }
    });
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Validate Referral Code
exports.validateReferralCode = async (req, res) => {
  try {
    const { referralCode } = req.body;

    if (!referralCode || !referralCode.trim()) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Referral code is required'
      });
    }

    const trimmedCode = referralCode.trim().toUpperCase();

    // Find user with this referral code in User collection
    let user = await User.findOne({ 
      referralCode: trimmedCode 
    }).select('_id name phone referralCode role');

    // If not found in User collection, check Rider collection
    if (!user) {
      const Rider = require('../models/RiderSchema');
      const rider = await Rider.findOne({ 
        referralCode: trimmedCode 
      }).select('_id name phone referralCode');

      if (rider) {
        // Return rider data formatted as user
        return res.status(200).json({
          success: true,
          valid: true,
          message: 'Valid referral code',
          referrer: {
            name: rider.name,
            role: 'rider'
          }
        });
      }

      // Not found in either collection
      return res.status(200).json({
        success: true,
        valid: false,
        message: 'Invalid referral code'
      });
    }

    // Referral code is valid (found in User collection)
    return res.status(200).json({
      success: true,
      valid: true,
      message: 'Valid referral code',
      referrer: {
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Validate referral code error:', error);
    res.status(500).json({
      success: false,
      valid: false,
      message: 'Error validating referral code',
      error: error.message
    });
  }
};

// Admin Logout
exports.adminLogout = async (req, res) => {
  try {
    const { refreshToken } = req.cookies;

    if (refreshToken) {
      // Remove refresh token from database
      await Admin.findOneAndUpdate({ refreshToken }, { $unset: { refreshToken: 1 } });
    }

    // Clear cookies
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');

    res.status(200).json({
      message: 'Logout successful'
    });
  } catch (error) {
    console.error('Admin logout error:', error);
    res.status(500).json({
      message: 'Internal server error'
    });
  }
};

// Refresh Token
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.cookies;

    if (!refreshToken) {
      return res.status(401).json({
        message: 'Refresh token not provided'
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);

    // Find admin
    const admin = await Admin.findOne({
      _id: decoded.userId,
      refreshToken,
      isActive: true
    });

    if (!admin) {
      return res.status(401).json({
        message: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(admin._id, admin.role);

    // Update refresh token
    admin.refreshToken = newRefreshToken;
    await admin.save();

    // Set new cookies
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', accessToken, {
      ...getCookieOptions(isProduction),
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });
    res.cookie('refreshToken', newRefreshToken, {
      ...getCookieOptions(isProduction),
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.status(200).json({
      message: 'Token refreshed successfully',
      tokens: { accessToken, refreshToken: newRefreshToken }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(401).json({
      message: 'Invalid refresh token'
    });
  }
};

// Get Current Admin Profile
exports.getAdminProfile = async (req, res) => {
  try {
    const admin = await Admin.findById(req.admin.userId);

    if (!admin) {
      return res.status(404).json({
        message: 'Admin not found'
      });
    }

    res.status(200).json({
      admin: {
        id: admin._id,
        username: admin.username,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        fullName: admin.fullName || admin.displayName, // Use real field or virtual fallback
        displayName: admin.displayName, // Virtual field for display
        mobile: admin.mobile,
        role: admin.role,
        permissions: admin.permissions,
        profilePhoto: admin.profilePhoto,
        lastLogin: admin.lastLogin,
        createdAt: admin.createdAt
      }
    });
  } catch (error) {
    console.error('Get admin profile error:', error);
    res.status(500).json({
      message: 'Internal server error'
    });
  }
};

// Update Admin Profile
exports.updateAdminProfile = async (req, res) => {
  try {
    const { firstName, lastName, email, mobile } = req.body;
    const adminId = req.admin.userId;

    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (email) updateData.email = email;
    if (mobile) updateData.mobile = mobile;

    // Handle profile photo upload
    if (req.file) {
      const filePath = req.file.path.replace(/\\/g, '/');
      updateData.profilePhoto = `${req.protocol}://${req.get('host')}/${filePath}`;
    }

    const admin = await Admin.findByIdAndUpdate(adminId, updateData, { new: true, runValidators: true });

    if (!admin) {
      return res.status(404).json({
        message: 'Admin not found'
      });
    }

    res.status(200).json({
      message: 'Profile updated successfully',
      admin
    });
  } catch (error) {
    console.error('Update admin profile error:', error);
    res.status(500).json({
      message: 'Internal server error'
    });
  }
};

// Change Password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const adminId = req.admin.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: 'Current password and new password are required'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters long'
      });
    }

    const admin = await Admin.findById(adminId);
    if (!admin) {
      return res.status(404).json({
        message: 'Admin not found'
      });
    }

    // Verify current password
    const isPasswordValid = await admin.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Current password is incorrect'
      });
    }

    // Update password
    admin.password = newPassword;
    await admin.save();

    res.status(200).json({
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      message: 'Internal server error'
    });
  }
};

exports.sendmobileOTP = async (req, res) => {
  const { number } = req.body;

  console.log(number, 'number in send mobile otp');
  if (!number) return res.status(400).json({ message: 'Phone number is required' });

  // ============ DEVELOPMENT MODE: STATIC OTP FOR ALL NUMBERS ============
  // Using static OTP 1234 for all phone numbers during development
  // TODO: Uncomment SMS OTP service below for production
  console.log('🔓 DEVELOPMENT MODE: Using static OTP 1234 for all numbers');
  otpStoree.set(number, '1234');
  return res.status(200).json({ 
    message: 'OTP sent successfully (Development Mode - OTP: 1234)',
    success: true,
    dev_mode: true
  });
  // ======================================================================

  /* ============ PRODUCTION: SMS OTP SERVICE (COMMENTED OUT) ============
  // Generate random 4-digit OTP
  const otp = Math.floor(1000 + Math.random() * 9000).toString();
  otpStoree.set(number, otp);

  console.log(otp, 'Generated OTP');

  try {
    // alots.in SMS API Configuration
    const username = 'MohammedNihaz';
    const apikey = 'DAC87-26286';
    const sender = 'RIDODP'; // Your approved Sender ID
    const route = 'TRANS'; // Transactional route for OTP
    const templateId = '1707176657319690836'; // Your DLT Template ID (OTP Test)
    
    // Message must match DLT template exactly
    const message = `Hello, ${otp} is the OTP for Ridodrop login using your phone number. Do not share it to anyone. Ridodrop`;

    // Format number - remove + if present
    const formattedNumber = number.replace('+', '');

    // Build alots.in API URL
    const apiUrl = `https://www.alots.in/sms-panel/api/http/index.php?username=${username}&apikey=${apikey}&apirequest=Text&sender=${sender}&mobile=${formattedNumber}&message=${encodeURIComponent(message)}&route=${route}&TemplateID=${templateId}&format=JSON`;

    console.log('Sending OTP via alots.in SMS API...');
    const response = await axios.get(apiUrl);
    
    console.log('alots.in API Response:', response.data);

    // Check for successful response
    if (response.data && (response.data.status === 'success' || response.data.status === '1' || response.data.success === true)) {
      console.log('OTP sent successfully via SMS');
      return res.status(200).json({ 
        message: 'OTP sent successfully via SMS',
        success: true 
      });
    } else {
      console.error('alots.in API Error:', response.data);
      // Fallback: Still save OTP for testing even if SMS fails
      return res.status(200).json({ 
        message: 'OTP generated (SMS delivery pending)',
        success: true,
        warning: 'SMS service may be unavailable'
      });
    }
    
  } catch (err) {
    console.error('Send OTP Error:', err.message);
    console.error('Error details:', err.response?.data || err);
    
    // Fallback: Return success since OTP is stored, but log the error
    return res.status(200).json({ 
      message: 'OTP generated successfully',
      success: true,
      warning: 'SMS delivery may have failed, but OTP is valid for verification'
    });
  }
  */ // ============ END SMS OTP SERVICE ============
};

exports.verifymobileOTP = async (req, res) => {
  const { number, otp } = req.body;

  if (!number || !otp) {
    return res.status(400).json({ message: 'Phone number and OTP are required' });
  }

  // ============ DEVELOPMENT MODE: STATIC OTP VERIFICATION ============
  // All numbers use OTP: 1234 during development
  console.log('🔓 DEVELOPMENT MODE: Verifying static OTP 1234');
  
  // Normal OTP verification
  const storedOtp = otpStoree.get(number);

  if (storedOtp !== otp) {
    return res.status(401).json({ message: 'Invalid OTP' });
  }

  otpStoree.delete(number); // OTP is used, remove it
  // ===================================================================

  try {
    let user = await User.findOne({ phone: number });

    console.log(user);

    if (!user) {
      // User is new - return response indicating new user
      return res.status(200).json({
        isNewUser: true,
        message: 'New user detected. Please provide your name.'
      });
    }
    // Existing user - generate token and return
    const token = jwt.sign({ number, userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: '30d' // Token valid for 30 days
    });

    return res.status(200).json({
      isNewUser: false,
      token,
      userId: user._id,
      user: {
        name: user.name,
        number: user.number,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Error during OTP verification:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
// Helper function to check if registration is complete
const checkRegistrationComplete = (rider) => {
  return !!(
    rider.name &&
    rider.phone &&
    rider.images?.FrontaadharCard &&
    rider.images?.BackaadharCard &&
    rider.images?.panCard &&
    rider.images?.profilePhoto &&
    rider.vehicleregisterNumber &&
    rider.vehicleType &&
    rider.selectCity &&
    rider.images?.vehicleRcFront &&
    rider.images?.vehicleRcBack &&
    rider.images?.vehicleInsurence &&
    rider.driverName &&
    rider.driverPhone &&
    rider.images?.drivingLicenseFront &&
    rider.images?.drivingLicenseBack
  );
};

// Helper function to determine which registration step user is on
const determineRegistrationStep = (rider) => {
  const hasPersonalDocs = rider.name && rider.images?.FrontaadharCard && rider.images?.BackaadharCard;
  const hasVehicleDetails = rider.vehicleregisterNumber && rider.vehicleType && rider.images?.vehicleRcFront;
  const hasDriverDetails = rider.driverName && rider.images?.drivingLicenseFront;
  
  if (!hasPersonalDocs) return 'personal';
  if (!hasVehicleDetails) return 'vehicle';
  if (!hasDriverDetails) return 'driver';
  return 'complete';
};

exports.verifyRiderMobileOTP = async (req, res) => {
  const { number, otp } = req.body;

  console.log(number, otp, 'number and otp in verify rider mobile otp');
  if (!number || !otp) {
    return res.status(400).json({ message: 'Phone number and OTP are required' });
  }

  // ============ DEVELOPMENT MODE: STATIC OTP VERIFICATION ============
  // All numbers use OTP: 1234 during development
  console.log('🔓 DEVELOPMENT MODE: Verifying static OTP 1234 for rider');
  
  // Normal OTP verification
  const storedOtp = otpStoree.get(number);
  console.log(storedOtp, 'stored otp in verify mobile otp');

  if (storedOtp !== otp) {
    return res.status(401).json({ message: 'Invalid OTP' });
  }

  otpStoree.delete(number); // OTP is used, remove it
  // ===================================================================

  try {
    let rider = await Rider.findOne({ phone: number });

    if (!rider) {
      // User is new - return response indicating new user
      return res.status(200).json({
        isNewUser: true,
        message: 'New user detected. Please provide your name.'
      });
    }

    // IMPORTANT: Check blocked status first before any other validations
    const isBlocked = rider.isBlocked === 'true' || rider.isBlocked === true || rider.status === 'blocked';
    
    if (isBlocked) {
      const token = jwt.sign({ number, userId: rider._id }, process.env.JWT_SECRET, {
        expiresIn: '30d'
      });
      
      return res.status(200).json({
        isNewUser: false,
        registrationComplete: true,
        documentStatus: rider.documentStatus || 'Pending',
        isDocumentApproved: false,
        canAcceptOrders: false,
        isBlocked: true,
        blockReason: rider.blockReason || 'Your account has been temporarily blocked',
        token,
        userId: rider._id,
        rider: {
          name: rider.name,
          phone: rider.phone,
          vehicleType: rider.vehicleType,
          vehicleNumber: rider.vehicleregisterNumber,
          driverName: rider.driverName,
          status: rider.status
        },
        message: rider.blockReason || 'Your account has been temporarily blocked. Please contact support.'
      });
    }

    // Check if registration is complete
    const isComplete = checkRegistrationComplete(rider);
    const registrationStep = determineRegistrationStep(rider);
    
    // Check document approval status
    const documentStatus = rider.documentStatus || 'Pending';
    const isDocumentApproved = documentStatus === 'Approved';
    const canAcceptOrders = isComplete && isDocumentApproved && !isBlocked;

    // Existing user - generate token
    const token = jwt.sign({ number, userId: rider._id }, process.env.JWT_SECRET, {
      expiresIn: '30d' // Token valid for 30 days
    });

    console.log('✅ User login - Registration status:', {
      phone: number,
      isComplete,
      registrationStep,
      documentStatus,
      canAcceptOrders,
      isBlocked
    });

    let message = 'Login successful';
    if (!isComplete) {
      message = 'Please complete your registration';
    } else if (!isDocumentApproved) {
      if (documentStatus === 'Rejected') {
        message = 'Your documents have been rejected. Please resubmit.';
      } else {
        message = 'Your documents are pending admin approval';
      }
    }

    return res.status(200).json({
      isNewUser: false,
      registrationComplete: isComplete,
      registrationStep: registrationStep,
      documentStatus: documentStatus,
      isDocumentApproved: isDocumentApproved,
      canAcceptOrders: canAcceptOrders,
      isBlocked: false,
      rejectionReason: rider.rejectionReason || null,
      token,
      userId: rider._id,
      rider: {
        name: rider.name,
        phone: rider.phone,
        vehicleType: rider.vehicleType,
        vehicleNumber: rider.vehicleregisterNumber,
        driverName: rider.driverName,
        status: rider.status
      },
      message: message
    });
  } catch (error) {
    console.error('Error during OTP verification:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// Get all admins
exports.getAllAdmins = async (req, res) => {
  try {
    const { page = 1, limit = 20, search, role, status } = req.query;

    console.log('📥 getAllAdmins - Query params:', { role, status, search });

    // Build filter object
    const filter = {};

    if (role) filter.role = role;
    if (status) filter.status = status;

    // Search filter
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } }
      ];
    }

    console.log('🔍 Filter object:', filter);

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const admins = await Admin.find(filter)
      .select('-password -refreshToken') // Exclude sensitive fields
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    console.log('📦 Found', admins.length, 'admins');

    // Format admins for frontend
    const formattedAdmins = admins.map((admin) => ({
      ...admin,
      id: admin._id,
      fullName: `${admin.firstName} ${admin.lastName}`,
      mobile: admin.mobile || 'N/A',
      status: admin.status || 'Active'
    }));

    const total = await Admin.countDocuments(filter);

    res.json({
      admins: formattedAdmins,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Get all admins error:', err);
    res.status(500).json({ error: err.message });
  }
};

// Update admin
exports.updateAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, mobile, role, status } = req.body;

    console.log('📝 Updating admin:', id, req.body);

    const admin = await Admin.findByIdAndUpdate(
      id,
      {
        firstName,
        lastName,
        email,
        mobile,
        role,
        status
      },
      { new: true, runValidators: true }
    ).select('-password -refreshToken');

    if (!admin) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    console.log('✅ Admin updated:', admin);
    res.json(admin);
  } catch (err) {
    console.error('Update admin error:', err);
    res.status(500).json({ error: err.message });
  }
};

// Delete admin
exports.deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    console.log('🗑️ Deleting admin:', id);

    const admin = await Admin.findByIdAndDelete(id);

    if (!admin) {
      return res.status(404).json({ error: 'Admin not found' });
    }

    console.log('✅ Admin deleted');
    res.json({ message: 'Admin deleted successfully' });
  } catch (err) {
    console.error('Delete admin error:', err);
    res.status(500).json({ error: err.message });
  }
};
