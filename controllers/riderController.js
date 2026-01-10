// const Rider = require("../models/RiderSchema");
// const jwt = require("jsonwebtoken");

// // ...existing code...

// exports.createRider = async (req, res) => {
//   try {
//     const { phone } = req.body;

//     if (!phone) {
//       return res.status(400).json({ error: "Phone number is required" });
//     }

//     // Use findOne for a single document
//     const existingRider = await Rider.findOne({ phone: phone });
//     if (existingRider) {
//       return res
//         .status(400)
//         .json({ error: "Rider with this phone number already exists" });
//     }

//     // Build images object from uploaded files
//     const images = {};
//     ["BackaadharCard", "FrontaadharCard", "profilePhoto", "panCard"].forEach(
//       (field) => {
//         if (req.files && req.files[field]) {
//           images[field] = req.files[field][0].path.replace(/\\/g, "/"); // Normalize path for consistency
//         }
//       }
//     );

//     const riderData = {
//       ...req.body,
//       images,
//     };

//     const rider = new Rider(riderData);
//     await rider.save();

//     const token = jwt.sign(
//       { number, userId: rider._id },
//       process.env.JWT_SECRET,
//       {
//         expiresIn: "30d", // Token valid for 30 days
//       }
//     );

//     res.status(201).json(rider, token);
//   } catch (err) {
//     console.log(err);
//     res.status(400).json({ error: err.message });
//   }
// };

// exports.updateRider = async (req, res) => {
//   try {
//     const { phone } = req.body;

//     if (!phone) {
//       return res
//         .status(400)
//         .json({ error: "Phone number is required for update" });
//     }

//     // Prepare update object
//     const updateData = { ...req.body };

//     // Handle new uploaded images
//     if (req.files) {
//       updateData.images = {};
//       [
//         "vehicleimageFront",
//         "vehicleimageBack",
//         "vehicleRcFront",
//         "vehicleRcBack",
//         "vehicleInsurence",

//         "drivingLicenseFront",
//         "drivingLicenseBack",
//       ].forEach((field) => {
//         if (req.files[field]) {
//           updateData.images[field] = req.files[field][0].path;
//         }
//       });
//     }

//     // Update rider using phone number
//     const rider = await Rider.findOneAndUpdate(
//       { phone },
//       { $set: updateData },
//       { new: true, runValidators: true }
//     );

//     if (!rider) return res.status(404).json({ error: "Rider not found" });
//     res.json(rider);
//   } catch (err) {
//     res.status(400).json({ error: err.message });
//   }
// };

// // ...existing code...

// // // Get a single rider by ID
// exports.getRiderById = async (req, res) => {
//   try {
//     // For GET requests, use req.query
//     const number = req.query.number || req.body?.number || req.params?.number || req.headers['number'];

//     const rider = await Rider.findOne({ phone: number });

//     if (!rider) return res.status(404).json({ error: "Rider not found" });
//     res.json(rider);
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// };

// // // Update a rider by ID
// // exports.updateRider = async (req, res) => {
// //   try {
// //     const rider = await Rider.findByIdAndUpdate(req.params.id, req.body, {
// //       new: true,
// //     });
// //     if (!rider) return res.status(404).json({ error: "Rider not found" });
// //     res.json(rider);
// //   } catch (err) {
// //     res.status(400).json({ error: err.message });
// //   }
// // };

// // // Delete a rider by ID
// // exports.deleteRider = async (req, res) => {
// //   try {
// //     const rider = await Rider.findByIdAndDelete(req.params.id);
// //     if (!rider) return res.status(404).json({ error: "Rider not found" });
// //     res.json({ message: "Rider deleted" });
// //   } catch (err) {
// //     res.status(500).json({ error: err.message });
// //   }
// // };

const Rider = require('../models/RiderSchema');
const jwt = require('jsonwebtoken');
const XLSX = require('xlsx');
const { sendPushNotification } = require('../utils/pushNotifications');

// Upload rider document to Cloudflare R2
exports.uploadRiderDocument = async (req, res) => {
  try {
    const { documentType, phone } = req.body;
    
    console.log('📥 Upload request received:', {
      documentType,
      phone,
      hasFile: !!req.file,
      fileSize: req.file?.size,
      mimetype: req.file?.mimetype
    });
    
    if (!req.file) {
      console.error('❌ No file in request');
      return res.status(400).json({ success: false, message: 'No image file provided' });
    }

    if (!documentType) {
      console.error('❌ No document type provided');
      return res.status(400).json({ success: false, message: 'Document type is required' });
    }

    if (!phone) {
      console.error('❌ No phone number provided');
      return res.status(400).json({ success: false, message: 'Phone number is required' });
    }

    console.log(`📸 Uploading ${documentType} for rider:`, phone);

    // Upload to Cloudinary using helper function
    try {
      const { uploadToCloudinary } = require('../utils/cloudinaryHelper');
      
      if (!req.file.buffer) {
        throw new Error('No file buffer found. Ensure multer is using memory storage.');
      }
      
      console.log(`🚀 Starting Cloudinary upload for ${documentType}...`);
      
      const result = await uploadToCloudinary(
        req.file.buffer,
        `ridodrop/riders/${phone}/documents`,
        {
          public_id: `${phone}_${documentType}_${Date.now()}`,
          resource_type: 'image'
        }
      );

      const imageUrl = result.secure_url;

      console.log(`✅ ${documentType} uploaded to Cloudinary:`, imageUrl);

      // Find and update the rider's document in the database
      const rider = await Rider.findOne({ phone });
      
      if (rider) {
        console.log(`🔄 Updating rider ${rider._id} document: ${documentType}`);
        
        // Update the document URL in the images field
        if (!rider.images) {
          rider.images = {};
        }
        rider.images[documentType] = imageUrl;
        
        // Reset approval status to pending for this document
        if (!rider.documentApprovals) {
          rider.documentApprovals = new Map();
        }
        
        console.log(`📋 Before update - documentApprovals for ${documentType}:`, rider.documentApprovals.get(documentType));
        rider.documentApprovals.set(documentType, 'pending');
        console.log(`📋 After update - documentApprovals for ${documentType}:`, rider.documentApprovals.get(documentType));
        
        // Clear rejection reason if exists
        if (rider.documentRejectionReasons && rider.documentRejectionReasons.has(documentType)) {
          console.log(`🗑️ Clearing rejection reason for ${documentType}`);
          rider.documentRejectionReasons.delete(documentType);
          rider.markModified('documentRejectionReasons');
        }
        
        rider.markModified('images');
        rider.markModified('documentApprovals');
        
        const savedRider = await rider.save();
        
        console.log(`✅ Successfully saved rider document update`);
        console.log(`📋 Saved documentApprovals:`, Object.fromEntries(savedRider.documentApprovals || new Map()));
        console.log(`🖼️ Saved image URL:`, savedRider.images[documentType]);
      } else {
        console.warn(`⚠️ Rider not found with phone: ${phone}`);
        console.log(`🔄 Auto-creating new rider for phone: ${phone}`);
        
        // Auto-create a basic rider with the uploaded document
        const newRider = new Rider({
          phone: phone,
          name: '', // Will be filled during registration
          email: '', // Will be filled during registration
          status: 'pending',
          isActive: false,
          images: {
            [documentType]: imageUrl
          },
          documentApprovals: new Map([[documentType, 'pending']]),
          createdAt: new Date(),
          updatedAt: new Date()
        });
        
        const savedNewRider = await newRider.save();
        
        console.log(`✅ Auto-created new rider ${savedNewRider._id} with document: ${documentType}`);
        console.log(`📋 New rider documentApprovals:`, Object.fromEntries(savedNewRider.documentApprovals || new Map()));
        console.log(`🖼️ New rider image URL:`, savedNewRider.images[documentType]);
      }

      res.json({ 
        success: true,
        message: `${documentType} uploaded successfully and pending approval`, 
        imagePath: imageUrl,
        imageData: {
          url: imageUrl,
          secure_url: result.secure_url,
          public_id: result.public_id,
          format: result.format,
          width: result.width,
          height: result.height,
          bytes: result.bytes,
          type: documentType,
          storage: 'cloudinary'
        },
        cloudinaryResult: {
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes
        }
      });
    } catch (cloudinaryError) {
      console.error('❌ Cloudinary upload error details:', {
        message: cloudinaryError.message,
        code: cloudinaryError.code,
        name: cloudinaryError.name,
        stack: cloudinaryError.stack
      });
      res.status(500).json({ 
        success: false,
        message: 'Failed to upload document to cloud storage', 
        error: cloudinaryError.message,
        details: cloudinaryError.code || 'UPLOAD_ERROR'
      });
    }

  } catch (err) {
    console.error('❌ Upload rider document error:', err);
    res.status(500).json({ 
      success: false,
      message: 'Error processing document upload', 
      error: err.message 
    });
  }
};

// ...existing code...

exports.createRider = async (req, res) => {
  try {
    const { phone, usedReferralCode, aadhaarFrontUrl, aadhaarBackUrl, panCardUrl, selfieUrl } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }

    // Use findOne for a single document
    const existingRider = await Rider.findOne({ phone: phone });
    if (existingRider) {
      console.log(`🔄 Updating existing rider ${existingRider._id} with registration details`);
      
      // Update the existing rider instead of creating a new one
      // This handles the case where a rider was auto-created during document upload
      const updateData = {};
      
      // Update basic info from request body
      Object.keys(req.body).forEach(key => {
        if (key !== 'phone' && req.body[key] !== undefined && req.body[key] !== '') {
          updateData[key] = req.body[key];
        }
      });

      // Build images object - prefer Cloudinary URLs if provided, otherwise use uploaded files
      const images = { ...existingRider.images }; // Keep existing images
      
      if (aadhaarFrontUrl) {
        images.FrontaadharCard = aadhaarFrontUrl;
      } else if (req.files && req.files['FrontaadharCard']) {
        images.FrontaadharCard = req.files['FrontaadharCard'][0].path.replace(/\\/g, '/');
      }
      
      if (aadhaarBackUrl) {
        images.BackaadharCard = aadhaarBackUrl;
      } else if (req.files && req.files['BackaadharCard']) {
        images.BackaadharCard = req.files['BackaadharCard'][0].path.replace(/\\/g, '/');
      }
      
      if (panCardUrl) {
        images.panCard = panCardUrl;
      } else if (req.files && req.files['panCard']) {
        images.panCard = req.files['panCard'][0].path.replace(/\\/g, '/');
      }
      
      if (selfieUrl) {
        images.profilePhoto = selfieUrl;
      } else if (req.files && req.files['profilePhoto']) {
        images.profilePhoto = req.files['profilePhoto'][0].path.replace(/\\/g, '/');
      }

      // Update the existing rider
      updateData.images = images;
      updateData.status = 'pending';
      updateData.documentStatus = 'Pending';
      updateData.isOnline = false;
      updateData.updatedAt = new Date();

      const updatedRider = await Rider.findByIdAndUpdate(
        existingRider._id,
        updateData,
        { new: true, runValidators: true }
      );

      console.log('✅ Existing rider updated successfully with registration details:', {
        riderId: updatedRider._id,
        phone: updatedRider.phone,
        name: updatedRider.name,
        images: Object.keys(updatedRider.images || {})
      });

      // Create referral record if rider used someone's referral code
      if (usedReferralCode) {
        try {
          console.log('🎁 Creating referral record for existing rider:', updatedRider.phone, 'with code:', usedReferralCode);
          await createReferralRecord(usedReferralCode, updatedRider);
          console.log('✅ Referral record created successfully for existing rider');
        } catch (refErr) {
          console.error('⚠️ Failed to create referral record for existing rider:', refErr.message);
          console.error('⚠️ Full error:', refErr);
          // Don't fail registration if referral creation fails
        }
      } else {
        console.log('ℹ️ No referral code provided during registration (existing rider)');
      }

      return res.status(201).json({
        message: 'Rider registration completed successfully',
        rider: {
          _id: updatedRider._id,
          phone: updatedRider.phone,
          name: updatedRider.name,
          email: updatedRider.email,
          status: updatedRider.status,
          documentStatus: updatedRider.documentStatus,
          images: updatedRider.images
        }
      });
    }

    // Create new rider if one doesn't exist
    console.log('🆕 Creating new rider for phone:', phone);

    // Build images object - prefer Cloudinary URLs if provided, otherwise use uploaded files
    const images = {};
    
    if (aadhaarFrontUrl) {
      images.FrontaadharCard = aadhaarFrontUrl;
    } else if (req.files && req.files['FrontaadharCard']) {
      images.FrontaadharCard = req.files['FrontaadharCard'][0].path.replace(/\\/g, '/');
    }
    
    if (aadhaarBackUrl) {
      images.BackaadharCard = aadhaarBackUrl;
    } else if (req.files && req.files['BackaadharCard']) {
      images.BackaadharCard = req.files['BackaadharCard'][0].path.replace(/\\/g, '/');
    }
    
    if (panCardUrl) {
      images.panCard = panCardUrl;
    } else if (req.files && req.files['panCard']) {
      images.panCard = req.files['panCard'][0].path.replace(/\\/g, '/');
    }
    
    if (selfieUrl) {
      images.profilePhoto = selfieUrl;
    } else if (req.files && req.files['profilePhoto']) {
      images.profilePhoto = req.files['profilePhoto'][0].path.replace(/\\/g, '/');
    }

    const riderData = {
      ...req.body,
      images
    };

    const rider = new Rider(riderData);
    rider.status = 'pending';
    rider.documentStatus = 'Pending';
    rider.isOnline = false;
    
    // Retry mechanism for handling race conditions in riderId generation
    let saveAttempts = 0;
    const maxAttempts = 3;
    let savedRider = null;
    
    while (saveAttempts < maxAttempts && !savedRider) {
      try {
        await rider.save();
        savedRider = rider;
        console.log('✅ Rider created successfully with images. Documents pending verification:', images);
      } catch (saveError) {
        saveAttempts++;
        if (saveError.code === 11000 && saveError.keyPattern?.riderId) {
          console.log(`⚠️ Duplicate riderId detected, retry attempt ${saveAttempts}/${maxAttempts}`);
          // Force regeneration by clearing riderId
          rider.riderId = undefined;
          if (saveAttempts >= maxAttempts) {
            // Use timestamp-based fallback on final attempt
            rider.riderId = `RDR${Date.now()}`;
            console.log('🔄 Using timestamp-based riderId as fallback:', rider.riderId);
          }
        } else {
          throw saveError; // Re-throw if it's not a riderId duplicate error
        }
      }
    }
    
    if (!savedRider) {
      throw new Error('Failed to create rider after multiple attempts');
    }

    // Create referral record if rider used someone's referral code
    if (usedReferralCode) {
      try {
        console.log('🎁 Creating referral record for:', savedRider.phone, 'with code:', usedReferralCode);
        await createReferralRecord(usedReferralCode, savedRider);
        console.log('✅ Referral record created successfully');
      } catch (refErr) {
        console.error('⚠️ Failed to create referral record:', refErr.message);
        console.error('⚠️ Full error:', refErr);
        // Don't fail registration if referral creation fails
      }
    } else {
      console.log('ℹ️ No referral code provided during registration');
    }

    const token = jwt.sign({ phone, userId: savedRider._id }, process.env.JWT_SECRET, {
      expiresIn: '30d' // Token valid for 30 days
    });

    res.status(201).json({ rider, token });
  } catch (err) {
    console.log(err);
    res.status(400).json({ error: err.message });
  }
};

// Helper function to create referral record
async function createReferralRecord(referralCode, referredRider) {
  const User = require('../models/User');
  const Referral = require('../models/Referral');
  const ReferralCampaign = require('../models/ReferralCampaign');

  // Find referrer by code (could be User or Rider)
  let referrer = await User.findOne({ referralCode });
  let referrerModel = 'User';
  
  if (!referrer) {
    referrer = await Rider.findOne({ referralCode });
    referrerModel = 'Rider';
  }

  if (!referrer) {
    console.log('⚠️ Invalid referral code:', referralCode);
    throw new Error('Invalid referral code');
  }

  // Get active campaign - For riders, we'll use a generic campaign or create without it
  // Vehicle type will be updated later when rider completes vehicle registration
  let campaign = null;
  let rewardAmount = 0;
  let campaignType = 'Default Rider Referral';
  
  if (referredRider.vehicleType) {
    campaign = await ReferralCampaign.findOne({
      vehicleType: referredRider.vehicleType,
      isActive: true
    });
    
    if (campaign) {
      rewardAmount = campaign.maxReward || 0;
      campaignType = campaign.name;
      console.log('✅ Found campaign for vehicle type:', referredRider.vehicleType, '- Max reward: ₹' + rewardAmount);
    } else {
      console.log('⚠️ No active campaign found for vehicle type:', referredRider.vehicleType);
    }
  } else {
    // No vehicle type yet - rider is just registering, vehicle details come later
    console.log('ℹ️ Rider has no vehicle type yet - using default campaign');
    // Try to find any active rider campaign as fallback
    campaign = await ReferralCampaign.findOne({
      vehicleType: '2W', // Default to 2W campaign as fallback
      isActive: true
    });
    if (campaign) {
      rewardAmount = campaign.maxReward || 0;
      campaignType = campaign.name + ' (Pending Vehicle)';
    }
  }

  // Create referral record
  const newReferral = new Referral({
    referrerId: referrer._id,
    referrerPhone: referrer.phone,
    referrerName: referrer.name || 'N/A',
    referralCode: referralCode,
    referredUserId: referredRider._id,
    referredUserPhone: referredRider.phone,
    referredUserName: referredRider.name || 'N/A',
    referredUserRole: 'rider',
    referralType: 'rider',
    vehicleType: referredRider.vehicleType || null,
    rewardAmount: rewardAmount,
    campaignId: campaign ? campaign._id : null,
    campaignType: campaignType,
    status: 'pending',
    totalRidesCompleted: 0,
    activationDate: new Date(),
    milestonesCompleted: []
  });

  await newReferral.save();
  console.log('✅ Referral record created:', newReferral._id);
  console.log('   Referrer:', referrer.name, '(' + referrer.phone + ')');
  console.log('   Referred:', referredRider.name, '(' + referredRider.phone + ')');
  console.log('   Vehicle:', referredRider.vehicleType || 'Not set yet');
  console.log('   Max Reward: ₹' + rewardAmount);
  console.log('   Campaign:', campaignType);
  
  return newReferral;
}

exports.updateRider = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required for update' });
    }

    // Get existing rider to preserve current images
    const existingRider = await Rider.findOne({ phone });
    if (!existingRider) {
      return res.status(404).json({ error: 'Rider not found' });
    }

    // Prepare update object with all vehicle details
    const updateData = { ...req.body };

    console.log('📝 Updating rider with data:', {
      phone: updateData.phone,
      vehicleType: updateData.vehicleType,
      vehicleSubType: updateData.vehicleSubType,
      vehicleregisterNumber: updateData.vehicleregisterNumber,
      selectCity: updateData.selectCity,
      fueltype: updateData.fueltype,
      truckSize: updateData.truckSize,
      threeWType: updateData.threeWType,
      truckBodyType: updateData.truckBodyType,
      driverName: updateData.driverName,
      driverPhone: updateData.driverPhone,
      filesReceived: req.files ? Object.keys(req.files) : [],
      existingImages: Object.keys(existingRider.images || {})
    });

    // Handle new uploaded images - upload to R2 and merge with existing images
    if (req.files && Object.keys(req.files).length > 0) {
      const { uploadToR2 } = require('../utils/r2Helper');
      
      // Start with existing images
      updateData.images = { ...(existingRider.images || {}) };

      // Upload new images to R2
      const imageFields = [
        'vehicleimageFront',
        'vehicleimageBack',
        'vehicleRcFront',
        'vehicleRcBack',
        'vehicleInsurence',
        'drivingLicenseFront',
        'drivingLicenseBack'
      ];

      for (const field of imageFields) {
        if (req.files[field] && req.files[field][0] && req.files[field][0].buffer) {
          try {
            const file = req.files[field][0];
            console.log(`📤 Uploading ${field} to R2...`);
            
            const result = await uploadToR2(
              file.buffer,
              `ridodrop/riders/${phone}/vehicle`,
              {
                contentType: file.mimetype,
                originalFilename: file.originalname
              }
            );
            
            updateData.images[field] = result.url;
            console.log(`✅ ${field} uploaded to R2:`, result.url);
          } catch (uploadError) {
            console.error(`❌ Failed to upload ${field} to R2:`, uploadError);
            // Continue with other files even if one fails
          }
        }
      }

      console.log('📸 Images to be saved:', {
        total: Object.keys(updateData.images).length,
        images: Object.keys(updateData.images),
        hasVehicleRc: !!(updateData.images.vehicleRcFront || updateData.images.vehicleRcBack),
        hasDrivingLicense: !!(updateData.images.drivingLicenseFront || updateData.images.drivingLicenseBack)
      });
    } else if (updateData.images && typeof updateData.images === 'object') {
      // If images object is provided in JSON format, merge with existing
      console.log('📸 Merging images from JSON payload with existing images');
      console.log('📸 Existing images:', Object.keys(existingRider.images || {}));
      console.log('📸 New images:', Object.keys(updateData.images));
      
      // Merge: existing images + new images (new ones override)
      updateData.images = {
        ...(existingRider.images || {}),
        ...updateData.images
      };
      
      console.log('📸 Merged result:', Object.keys(updateData.images));
    } else {
      console.log('⚠️ No files or images received in request');
      console.log('🔍 updateData.images value:', updateData.images);
      console.log('🔍 updateData.images type:', typeof updateData.images);
    }

    // Get current rider to check if blocked before resetting status
    const currentRider = await Rider.findOne({ phone });
    if (!currentRider) {
      return res.status(404).json({ error: 'Rider not found' });
    }

    const isBlocked = currentRider.isBlocked === 'true' || currentRider.isBlocked === true || currentRider.status === 'blocked';
    
    // Determine if this is a document/image update or just a status change
    const isDocumentUpdate = (req.files && Object.keys(req.files).length > 0) || 
                            (updateData.images && typeof updateData.images === 'object' && 
                             Object.keys(updateData.images).some(key => 
                               key.includes('vehicle') || key.includes('License') || key.includes('aadhar') || 
                               key.includes('panCard') || key.includes('profilePhoto')
                             ));
    
    const isStatusUpdate = updateData.status && ['active', 'inactive', 'blocked'].includes(updateData.status);
    
    console.log('📝 Update analysis:', {
      isDocumentUpdate,
      isStatusUpdate,
      filesReceived: req.files ? Object.keys(req.files).length : 0,
      hasImages: updateData.images ? Object.keys(updateData.images).length : 0,
      statusField: updateData.status,
      isBlockedField: updateData.isBlocked
    });
    
    if (isDocumentUpdate) {
      // Only reset document status when actual documents are being uploaded
      console.log('📄 Document update detected - resetting documentStatus to Pending');
      updateData.documentStatus = 'Pending';
      
      if (isBlocked) {
        // IMPORTANT: Don't reset status for blocked riders - keep them blocked
        console.log(`🚫 Rider ${phone} is blocked - preserving blocked status despite document update`);
        updateData.status = 'blocked'; // Keep blocked status
        updateData.isBlocked = 'true'; // Ensure blocked flag is maintained
      } else {
        // Only reset to pending if rider is not blocked
        updateData.status = 'pending';
        updateData.isOnline = false;
      }
    } else if (isStatusUpdate) {
      // This is just a status change from admin panel - preserve document status
      console.log(`⚙️ Status-only update detected - preserving documentStatus: ${currentRider.documentStatus}`);
      // Remove documentStatus from updateData to preserve current value
      delete updateData.documentStatus;
      
      // Handle blocking/unblocking properly
      if (updateData.status === 'blocked') {
        updateData.isBlocked = 'true';
        updateData.isOnline = false;
        console.log('🚫 Blocking rider - setting isBlocked=true and isOnline=false');
      } else if (updateData.status === 'active') {
        updateData.isBlocked = 'false';
        // Normalize: 'active' means the same as 'approved' - rider can go online
        updateData.status = 'approved'; // Store as 'approved' for consistency
        console.log('✅ Activating rider - normalizing status to approved, setting isBlocked=false');
      } else if (updateData.status === 'inactive') {
        updateData.isBlocked = 'false';
        updateData.isOnline = false;
        console.log('⏸️ Setting rider inactive - setting isBlocked=false and isOnline=false');
      }
    } else {
      // Generic update - preserve both status and documentStatus unless explicitly provided
      console.log('🔄 Generic update - preserving existing status and documentStatus');
      if (!updateData.status) {
        delete updateData.status;
      }
      if (!updateData.documentStatus) {
        delete updateData.documentStatus;
      }
      if (!updateData.isBlocked) {
        delete updateData.isBlocked;
      }
    }

    // Update rider using phone number - do everything in one operation
    const rider = await Rider.findOneAndUpdate(
      { phone }, 
      { $set: updateData }, 
      { new: true, runValidators: true }
    );

    if (!rider) {
      return res.status(404).json({ error: 'Rider not found after update' });
    }

    console.log('✅ Rider updated successfully. Documents pending verification:', {
      phone: rider.phone,
      vehicleType: rider.vehicleType,
      vehicleSubType: rider.vehicleSubType,
      vehicleregisterNumber: rider.vehicleregisterNumber,
      selectCity: rider.selectCity,
      fueltype: rider.fueltype,
      truckSize: rider.truckSize,
      threeWType: rider.threeWType,
      truckBodyType: rider.truckBodyType,
      driverName: rider.driverName,
      driverPhone: rider.driverPhone,
      imagesStored: Object.keys(rider.images || {}),
      documentStatus: rider.documentStatus
    });

    // Update referral record if vehicle type was added
    if (updateData.vehicleType && updateData.vehicleType !== existingRider.vehicleType) {
      try {
        console.log('🎁 Vehicle type updated, checking referral record...');
        const Referral = require('../models/Referral');
        const ReferralCampaign = require('../models/ReferralCampaign');
        
        // Find referral record for this rider
        const referralRecord = await Referral.findOne({ referredUserId: rider._id });
        
        if (referralRecord && (!referralRecord.vehicleType || referralRecord.vehicleType === null)) {
          console.log('🎁 Found referral record without vehicle type, updating...');
          
          // Get the appropriate campaign for this vehicle type
          const campaign = await ReferralCampaign.findOne({
            vehicleType: updateData.vehicleType,
            isActive: true
          });
          
          if (campaign) {
            // Update referral with vehicle type and campaign details
            referralRecord.vehicleType = updateData.vehicleType;
            referralRecord.campaignId = campaign._id;
            referralRecord.campaignType = campaign.name;
            referralRecord.rewardAmount = campaign.maxReward || campaign.rewardAmount;
            
            await referralRecord.save();
            
            console.log('✅ Referral record updated with vehicle type:', {
              referralId: referralRecord._id,
              vehicleType: updateData.vehicleType,
              campaign: campaign.name,
              maxReward: campaign.maxReward
            });
          } else {
            console.log('⚠️ No active campaign found for vehicle type:', updateData.vehicleType);
          }
        } else if (referralRecord) {
          console.log('ℹ️ Referral record already has vehicle type:', referralRecord.vehicleType);
        } else {
          console.log('ℹ️ No referral record found for this rider');
        }
      } catch (refErr) {
        console.error('⚠️ Error updating referral record:', refErr.message);
        // Don't fail the rider update if referral update fails
      }
    }

    res.json({
      message: 'Rider vehicle details and documents updated successfully. Pending admin verification.',
      rider: rider,
      success: true,
      requiresVerification: true,
      vehicleDetails: {
        vehicleType: rider.vehicleType,
        vehicleSubType: rider.vehicleSubType,
        vehicleregisterNumber: rider.vehicleregisterNumber,
        selectCity: rider.selectCity,
        fueltype: rider.fueltype
      },
      documentsUploaded: Object.keys(rider.images || {}).filter(key => 
        key.startsWith('vehicle') || key.startsWith('driving')
      )
    });
  } catch (err) {
    console.error('❌ Error updating rider:', err);
    res.status(400).json({ error: err.message });
  }
};

// ...existing code...

// // Get a single rider by ID or phone number
exports.getRiderById = async (req, res) => {
  try {
    // Support multiple ways to identify rider
    const identifier = req.query.number || req.body?.number || req.params?.id || req.params?.number || req.headers['number'];

    console.log('🔍 getRiderById called with identifier:', identifier);
    console.log('🔍 Query params:', req.query);
    console.log('🔍 Body:', req.body);
    console.log('🔍 Params:', req.params);

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: 'Rider ID or phone number is required'
      });
    }

    let rider;

    // Check if identifier looks like a MongoDB ObjectId (24 hex characters)
    if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
      console.log('🔍 Fetching rider by MongoDB ID:', identifier);
      // Use read preference 'primary' to ensure fresh data
      rider = await Rider.findById(identifier).read('primary');
    } else {
      // Assume it's a phone number or customerId
      console.log('🔍 Fetching rider by phone/customerId:', identifier);
      
      // Try exact match first with primary read for fresh data
      rider = await Rider.findOne({
        $or: [{ phone: identifier }, { customerId: identifier }]
      }).read('primary');
      
      // If not found, try with cleaned phone number (remove spaces, dashes, etc.)
      if (!rider) {
        const cleanedPhone = identifier.replace(/[\s\-()]/g, '');
        console.log('🔍 Trying with cleaned phone:', cleanedPhone);
        rider = await Rider.findOne({
          $or: [
            { phone: cleanedPhone },
            { phone: identifier },
            { customerId: identifier }
          ]
        }).read('primary');
      }
      
      // If still not found, log all riders with similar phone numbers for debugging
      if (!rider) {
        console.log('⚠️ Rider not found. Checking for similar phone numbers...');
        const similarRiders = await Rider.find({
          phone: { $regex: identifier.slice(-4), $options: 'i' }
        }).select('phone name riderId').limit(5);
        console.log('📱 Riders with similar phone numbers:', similarRiders);
      }
    }

    if (!rider) {
      console.log('❌ Rider not found for identifier:', identifier);
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log('✅ Rider found:', {
      id: rider._id,
      phone: rider.phone,
      name: rider.name,
      riderId: rider.riderId
    });

    res.status(200).json({
      success: true,
      data: rider
    });
  } catch (err) {
    console.error('Error in getRiderById:', err);
    res.status(500).json({
      success: false,
      message: 'Error fetching rider',
      error: err.message
    });
  }
};

// // Update a rider by ID
// exports.updateRider = async (req, res) => {
//   try {
//     const rider = await Rider.findByIdAndUpdate(req.params.id, req.body, {
//       new: true,
//     });
//     if (!rider) return res.status(404).json({ error: "Rider not found" });
//     res.json(rider);
//   } catch (err) {
//     res.status(400).json({ error: err.message });
//   }
// };

// Get all riders
exports.getAllRiders = async (req, res) => {
  try {
    const { page = 1, limit = 50, search, vehicleType, vehicleSubType, isBlocked, city, truckSize, fuelType } = req.query;

    console.log('📥 getAllRiders - Query params:', { vehicleType, vehicleSubType, fuelType, truckSize, city, isBlocked });

    // Build filter object
    const filter = {};

    if (isBlocked !== undefined) filter.isBlocked = isBlocked === 'true';
    if (vehicleType) filter.vehicleType = vehicleType;
    if (vehicleSubType) filter.vehicleSubType = vehicleSubType;
    if (city) filter.selectCity = { $regex: city, $options: 'i' };
    if (truckSize) filter.truckSize = truckSize;
    if (fuelType) filter.fueltype = { $regex: fuelType, $options: 'i' };

    console.log('🔍 Filter object:', filter);

    // Search filter
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { driverName: { $regex: search, $options: 'i' } }
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Execute query
    const riders = await Rider.find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).lean();

    console.log('📦 Found', riders.length, 'riders');
    if (riders.length > 0) {
      console.log('🚗 First rider sample:', {
        name: riders[0].name,
        vehicleregisterNumber: riders[0].vehicleregisterNumber,
        vehicleType: riders[0].vehicleType,
        vehicleSubType: riders[0].vehicleSubType,
        documentStatus: riders[0].documentStatus,
        rejectionReason: riders[0].rejectionReason
      });
    }

    // Format riders for frontend compatibility
    const formattedRiders = riders.map((rider, index) => {
      // Convert Map types to plain objects
      const documentApprovals = rider.documentApprovals instanceof Map 
        ? Object.fromEntries(rider.documentApprovals) 
        : (rider.documentApprovals || {});
      
      const documentRejectionReasons = rider.documentRejectionReasons instanceof Map 
        ? Object.fromEntries(rider.documentRejectionReasons) 
        : (rider.documentRejectionReasons || {});

      return {
        ...rider,
        id: rider._id,
        driverId: `DRV${rider._id.toString().slice(-6)}`,
        fullName: rider.name || 'Unknown Driver',
        altMobile: rider.phone,
        photo: rider.images?.profilePhoto ? `${req.protocol}://${req.get('host')}/${rider.images.profilePhoto}` : null,
        status: rider.isBlocked === 'true' ? 'Blocked' : 'Active',
        online: rider.isOnline || false, // Read from database
        isOnline: rider.isOnline || false, // Include both fields for compatibility
        lastSeen: rider.lastSeen || null,
        lastLocationUpdate: rider.lastLocationUpdate || null,
        rating: 0, // You can add rating logic here
        // Use actual documentStatus from database, or default based on images
        documentStatus: rider.documentStatus || (rider.images && Object.keys(rider.images).length > 2 ? 'Pending' : 'Pending'),
        rejectionReason: rider.rejectionReason || null,
        documentApprovals: documentApprovals,
        documentRejectionReasons: documentRejectionReasons,
        blockReason: rider.blockReason || null
      };
    });

    const total = await Rider.countDocuments(filter);

    res.json({
      riders: formattedRiders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Get all riders error:', err);
    res.status(500).json({ error: err.message });
  }
};

// Block a rider by ID
exports.blockRider = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    let rider;

    console.log('🚫 Blocking rider with ID:', id, 'Reason:', reason);

    // IMPORTANT: First get the current rider to preserve document status
    let currentRider;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      currentRider = await Rider.findById(id);
    } else {
      currentRider = await Rider.findOne({ phone: id });
    }

    if (!currentRider) {
      console.log('❌ Rider not found');
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Preserve the current document status - NEVER change it when blocking
    const updateData = {
      isBlocked: 'true',
      status: 'blocked', // IMPORTANT: Set status to blocked so auth logic works correctly
      blockReason: reason || 'No reason provided',
      blockedAt: new Date(),
      isOnline: false, // Also set them offline when blocking
      // EXPLICITLY preserve document status - don't let it change
      documentStatus: currentRider.documentStatus
    };

    console.log('📋 Preserving document status:', currentRider.documentStatus);

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      rider = await Rider.findByIdAndUpdate(id, updateData, { new: true });
    } else {
      // Assume it's a phone number
      rider = await Rider.findOneAndUpdate({ phone: id }, updateData, { new: true });
    }

    if (!rider) {
      console.log('❌ Rider not found');
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log('✅ Rider blocked successfully:', rider.phone);
    
    // Send push notification to rider about blocking
    if (rider.expoPushToken) {
      try {
        const isWalletBlock = rider.negativeBalanceGrace?.isBlockedForNegativeBalance === true;
        await sendPushNotification(
          rider.expoPushToken,
          'Account Blocked',
          isWalletBlock 
            ? 'Your wallet balance is negative. Please recharge to continue.'
            : (rider.blockReason || 'Your account has been blocked. Contact support.'),
          {
            type: 'ACCOUNT_BLOCKED',
            isWalletBlock: isWalletBlock,
            blockReason: rider.blockReason,
            timestamp: new Date().toISOString()
          }
        );
        console.log(`📲 Block notification sent to rider ${rider.phone}`);
      } catch (pushError) {
        console.error('❌ Failed to send push notification:', pushError);
        // Don't fail the blocking operation if push fails
      }
    }
    
    res.status(200).json({
      success: true,
      message: 'Rider blocked successfully',
      data: rider
    });
  } catch (error) {
    console.error('❌ Error in blockRider:', error);
    res.status(500).json({
      success: false,
      message: 'Error blocking rider',
      error: error.message
    });
  }
};

// Unblock a rider by ID
exports.unblockRider = async (req, res) => {
  try {
    const { id } = req.params;
    let rider;

    console.log('✅ Unblocking rider with ID:', id);

    // IMPORTANT: First get the current rider to preserve document status
    let currentRider;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      currentRider = await Rider.findById(id);
    } else {
      currentRider = await Rider.findOne({ phone: id });
    }

    if (!currentRider) {
      console.log('❌ Rider not found');
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Preserve document status and determine appropriate unblocked status
    const shouldBeApproved = currentRider.documentStatus === 'Approved';
    
    const updateData = {
      isBlocked: 'false',
      status: shouldBeApproved ? 'approved' : 'pending', // Set based on document status
      blockReason: null,
      unblockedAt: new Date(),
      // EXPLICITLY preserve document status - don't let it change
      documentStatus: currentRider.documentStatus
    };

    console.log('📋 Preserving document status:', currentRider.documentStatus);
    console.log('📋 Setting status to:', updateData.status);

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      rider = await Rider.findByIdAndUpdate(id, updateData, { new: true });
    } else {
      // Assume it's a phone number  
      rider = await Rider.findOneAndUpdate({ phone: id }, updateData, { new: true });
    }

    if (!rider) {
      console.log('❌ Rider not found');
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log('✅ Rider unblocked successfully:', rider.phone);
    res.status(200).json({
      success: true,
      message: 'Rider unblocked successfully',
      data: rider
    });
  } catch (error) {
    console.error('❌ Error in unblockRider:', error);
    res.status(500).json({
      success: false,
      message: 'Error unblocking rider',
      error: error.message
    });
  }
};

// Delete a rider by ID
exports.deleteRider = async (req, res) => {
  try {
    const { id } = req.params;
    let rider;

    console.log('🗑️ Deleting rider with ID:', id);

    // Check if ID looks like a MongoDB ObjectId (24 hex characters)
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      rider = await Rider.findByIdAndDelete(id);
    } else {
      // Assume it's a phone number
      rider = await Rider.findOneAndDelete({ phone: id });
    }

    if (!rider) {
      console.log('❌ Rider not found');
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log('✅ Rider deleted successfully:', rider.phone);
    res.status(200).json({
      success: true,
      message: 'Rider deleted successfully'
    });
  } catch (error) {
    console.error('❌ Error in deleteRider:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting rider',
      error: error.message
    });
  }
};

// Update rider's online status and location (called when rider goes ON DUTY or updates location)
exports.updateOnlineStatus = async (req, res) => {
  try {
    const { phone, isOnline, latitude, longitude } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    // First, fetch the rider to check document approval status
    const rider = await Rider.findOne({ phone });

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // IMPORTANT: Check if rider is blocked FIRST before any other checks
    if (isOnline === true) {
      const isBlocked = rider.isBlocked === 'true' || rider.isBlocked === true || rider.status === 'blocked';
      
      if (isBlocked) {
        return res.status(403).json({
          success: false,
          message: rider.blockReason || 'Your account has been temporarily blocked. Please contact support.',
          isBlocked: true,
          blockReason: rider.blockReason
        });
      }
    }

    // If trying to go online, check if ALL documents are individually approved
    if (isOnline === true) {
      // List of all required documents - CORRECTED FIELD NAMES
      const requiredDocs = [
        'FrontaadharCard',
        'BackaadharCard',
        'drivingLicenseFront',
        'drivingLicenseBack',
        'panCard',
        'vehicleRcFront',
        'vehicleRcBack',
        'vehicleInsurence',
        'vehicleimageFront',
        'vehicleimageBack',
        'profilePhoto'
      ];

      // Check if documentApprovals Map exists and has all required docs approved
      const documentApprovals = rider.documentApprovals || new Map();
      const rejectedDocs = [];
      const pendingDocs = [];

      console.log(`🔍 Checking document approvals for rider ${phone}:`, Object.fromEntries(documentApprovals));

      for (const doc of requiredDocs) {
        const status = documentApprovals.get(doc);
        console.log(`📋 ${doc}: ${status || 'not found'}`);
        
        if (status === 'rejected') {
          rejectedDocs.push(doc);
        } else if (status !== 'approved') {
          pendingDocs.push(doc);
        }
      }

      // If any document is rejected, block going online
      if (rejectedDocs.length > 0) {
        return res.status(403).json({
          success: false,
          message: 'Cannot go online: Some documents are rejected',
          rejectedDocuments: rejectedDocs,
          documentStatus: 'Rejected'
        });
      }

      // If any document is not approved yet, block going online
      if (pendingDocs.length > 0) {
        return res.status(403).json({
          success: false,
          message: 'Cannot go online: Document verification pending',
          pendingDocuments: pendingDocs,
          documentStatus: 'Pending'
        });
      }

      // All documents approved - allow going online
      console.log(`✅ All documents approved for rider ${phone}. Allowing online status.`);
    }

    // ============================================
    // CHECK WALLET BALANCE BEFORE GOING ONLINE
    // ============================================
    if (isOnline === true) {
      const walletBalance = rider.walletBalance || 0;

      console.log(`💰 Wallet Check for ${phone}:`, { 
        balance: walletBalance,
        isBlocked: rider.isBlocked,
        blockReason: rider.blockReason
      });

      // Block immediately if wallet is negative
      if (walletBalance < 0) {
        // Ensure rider is blocked
        if (rider.isBlocked !== 'true') {
          rider.isBlocked = 'true';
          rider.blockReason = `Negative wallet balance (₹${walletBalance}). Recharge minimum ₹100 to continue`;
          rider.blockedAt = new Date();
          rider.negativeBalanceGrace = rider.negativeBalanceGrace || {};
          rider.negativeBalanceGrace.isBlockedForNegativeBalance = true;
          await rider.save();
        }
        
        return res.status(403).json({
          success: false,
          message: `Wallet balance negative (₹${walletBalance}). Recharge minimum ₹100 to go online`,
          walletBalance: walletBalance,
          minimumRecharge: 100,
          isBlocked: true,
          blockReason: rider.blockReason || 'negative_wallet_balance'
        });
      }

      // Positive balance - all good
      console.log(`✅ Wallet balance check passed`);
    }

    const updateData = {
      lastSeen: new Date()
    };

    // Update isOnline status if provided WITH DEBOUNCING
    if (typeof isOnline === 'boolean') {
      // Prevent rapid status changes (debounce to 5 seconds)
      const lastStatusChange = rider.lastStatusChangeAt;
      const now = new Date();
      
      if (lastStatusChange && (now - lastStatusChange) < 5000) {
        console.log(`⏸️ Status change too frequent for ${phone} (last change: ${(now - lastStatusChange)/1000}s ago), ignoring`);
        // Don't update isOnline, but still update other fields
      } else {
        // Only update if status actually changed or enough time passed
        if (rider.isOnline !== isOnline) {
          updateData.isOnline = isOnline;
          updateData.lastStatusChangeAt = now;
          console.log(`📱 Setting rider ${phone} online status to:`, isOnline);
        } else {
          console.log(`✓ Rider ${phone} already at status ${isOnline}, skipping update`);
        }
      }
    }

    // Update location if provided
    if (latitude !== undefined && longitude !== undefined) {
      updateData.currentLocation = {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      };
      updateData.lastLocationUpdate = new Date();
      console.log(`📍 Updating location for ${phone}:`, { latitude, longitude });
    }

    // Update Expo push token if provided
    if (req.body.expoPushToken) {
      updateData.expoPushToken = req.body.expoPushToken;
      console.log(`📲 Updating Expo push token for ${phone}:`, req.body.expoPushToken);
    }

    // Update the rider with new data
    Object.assign(rider, updateData);
    const savedRider = await rider.save();

    console.log('✅ Rider status updated:', {
      phone: savedRider.phone,
      isOnline: savedRider.isOnline,
      location: savedRider.currentLocation?.coordinates
    });

    // IMPORTANT: Return the SAVED rider data to ensure client gets latest state
    res.status(200).json({
      success: true,
      message: 'Rider status updated successfully',
      data: {
        isOnline: savedRider.isOnline,
        lastSeen: savedRider.lastSeen,
        currentLocation: savedRider.currentLocation,
        _id: savedRider._id,
        phone: savedRider.phone
      }
    });
  } catch (error) {
    console.error('❌ Error updating rider status:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating rider status',
      error: error.message
    });
  }
};

// Approve individual document
exports.approveIndividualDocument = async (req, res) => {
  try {
    const { id } = req.params;
    // Accept both documentField and documentType for compatibility
    const { documentField, documentType } = req.body;
    const fieldName = documentField || documentType;

    console.log('✅ Approving individual document:', { riderId: id, documentField: fieldName, body: req.body });

    if (!fieldName) {
      return res.status(400).json({
        success: false,
        message: 'Document field is required (documentField or documentType)'
      });
    }

    const rider = await Rider.findById(id);

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Initialize documentApprovals if it doesn't exist
    if (!rider.documentApprovals) {
      rider.documentApprovals = new Map();
    }

    // Approve the specific document - use Map.set() method
    rider.documentApprovals.set(fieldName, 'approved');
    rider.markModified('documentApprovals');

    // Check if ALL required documents are now approved
    const requiredDocs = [
      'FrontaadharCard',
      'BackaadharCard',
      'FrontlicenseCard',
      'BacklicenseCard',
      'FrontpanCard',
      'FrontvehicleRcCard',
      'BackvehicleRcCard',
      'FrontvehicleInsurence',
      'FrontvehicleimageCard',
      'BackvehicleimageCard',
      'profilePhoto'
    ];

    let allApproved = true;
    let anyRejected = false;

    for (const doc of requiredDocs) {
      const status = rider.documentApprovals.get(doc);
      if (status === 'rejected') {
        anyRejected = true;
        allApproved = false;
        break;
      } else if (status !== 'approved') {
        allApproved = false;
      }
    }

    // Update overall documentStatus based on individual approvals
    // IMPORTANT: Check if rider is blocked before updating status
    const isBlocked = rider.isBlocked === 'true' || rider.isBlocked === true || rider.status === 'blocked';
    
    if (anyRejected) {
      rider.documentStatus = 'Rejected';
      // Only change to pending if not blocked
      if (!isBlocked) {
        rider.status = 'pending';
      }
    } else if (allApproved) {
      rider.documentStatus = 'Approved';
      // Only change to approved if not blocked
      if (!isBlocked) {
        rider.status = 'approved';
      }
    } else {
      rider.documentStatus = 'Pending';
      // Only change to pending if not blocked
      if (!isBlocked) {
        rider.status = 'pending';
      }
    }

    await rider.save();

    console.log('✅ Document approved successfully:', { riderId: id, documentField: fieldName, overallStatus: rider.documentStatus });

    res.status(200).json({
      success: true,
      message: 'Document approved successfully',
      data: {
        documentField: fieldName,
        status: 'approved'
      }
    });
  } catch (error) {
    console.error('❌ Error approving document:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving document',
      error: error.message
    });
  }
};

// Reject individual document
exports.rejectIndividualDocument = async (req, res) => {
  try {
    const { id } = req.params;
    // Accept both documentField and documentType for compatibility
    const { documentField, documentType, reason, comment } = req.body;
    const fieldName = documentField || documentType;
    const rejectionReason = reason || comment;

    console.log('❌ Rejecting individual document:', { riderId: id, documentField: fieldName, reason: rejectionReason, body: req.body });

    if (!fieldName) {
      return res.status(400).json({
        success: false,
        message: 'Document field is required (documentField or documentType)'
      });
    }

    if (!rejectionReason || rejectionReason.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required'
      });
    }

    const rider = await Rider.findById(id);

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Initialize fields if they don't exist
    if (!rider.documentApprovals) {
      rider.documentApprovals = new Map();
    }
    if (!rider.documentRejectionReasons) {
      rider.documentRejectionReasons = new Map();
    }

    // Reject the specific document and store reason - use Map.set() method
    rider.documentApprovals.set(fieldName, 'rejected');
    rider.documentRejectionReasons.set(fieldName, rejectionReason);
    rider.markModified('documentApprovals');
    rider.markModified('documentRejectionReasons');

    // Update overall documentStatus - if ANY document is rejected, set to Rejected
    // IMPORTANT: Check if rider is blocked before updating status
    const isBlocked = rider.isBlocked === 'true' || rider.isBlocked === true || rider.status === 'blocked';
    
    rider.documentStatus = 'Rejected';
    // Only change to pending if not blocked
    if (!isBlocked) {
      rider.status = 'pending';
    }
    rider.rejectionReason = rejectionReason;

    await rider.save();

    console.log('✅ Document rejected successfully:', { riderId: id, documentField: fieldName, reason: rejectionReason, overallStatus: rider.documentStatus });

    res.status(200).json({
      success: true,
      message: 'Document rejected successfully',
      data: {
        documentField: fieldName,
        status: 'rejected',
        reason: rejectionReason
      }
    });
  } catch (error) {
    console.error('❌ Error rejecting document:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting document',
      error: error.message
    });
  }
};

// Reject all documents for a rider
exports.rejectAllDocuments = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    console.log('❌ Rejecting all documents for rider:', id, 'Reason:', reason);

    if (!reason || reason.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required'
      });
    }

    const rider = await Rider.findById(id);

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Store the overall rejection reason and deactivate rider
    // IMPORTANT: Check if rider is blocked before updating status
    const isBlocked = rider.isBlocked === 'true' || rider.isBlocked === true || rider.status === 'blocked';
    
    rider.rejectionReason = reason;
    rider.documentStatus = 'Rejected';
    
    // Only change to pending if not blocked - blocked riders stay blocked
    if (!isBlocked) {
      rider.status = 'pending'; // Deactivate until documents are re-submitted and approved
    }
    rider.isOnline = false; // Force offline

    await rider.save();

    console.log('✅ All documents rejected successfully for rider:', id);
    console.log('✅ Rider deactivated until documents are resubmitted');

    res.status(200).json({
      success: true,
      message: 'All documents rejected successfully. Rider cannot accept orders until resubmission and approval.',
      data: {
        riderId: id,
        rejectionReason: reason,
        documentStatus: 'Rejected',
        status: 'pending',
        canAcceptOrders: false
      }
    });
  } catch (error) {
    console.error('❌ Error rejecting all documents:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting all documents',
      error: error.message
    });
  }
};

// Approve all documents for a rider
exports.approveAllDocuments = async (req, res) => {
  try {
    const { id } = req.params;

    console.log('✅ Approving all documents for rider:', id);

    const rider = await Rider.findById(id);

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    // Check if all required documents are uploaded
    const requiredDocuments = [
      'FrontaadharCard',
      'BackaadharCard',
      'panCard',
      'profilePhoto',
      'vehicleRcFront',
      'vehicleRcBack',
      'vehicleInsurence',
      'drivingLicenseFront',
      'drivingLicenseBack'
    ];

    const missingDocuments = requiredDocuments.filter(doc => !rider.images || !rider.images[doc]);

    if (missingDocuments.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve: Missing required documents',
        missingDocuments: missingDocuments
      });
    }

    // Check if registration is complete
    const registrationComplete = !!(
      rider.name &&
      rider.phone &&
      rider.vehicleregisterNumber &&
      rider.vehicleType &&
      rider.selectCity &&
      rider.driverName &&
      rider.driverPhone
    );

    if (!registrationComplete) {
      return res.status(400).json({
        success: false,
        message: 'Cannot approve: Registration is incomplete',
        details: 'Rider must complete all registration steps first'
      });
    }

    // Update document status to Approved and activate rider
    rider.documentStatus = 'Approved';
    rider.rejectionReason = null;
    rider.status = 'approved'; // Activate rider for accepting orders
    rider.isBlocked = 'false'; // Ensure not blocked

    // Also update individual document approvals Map
    const allDocuments = [
      'FrontaadharCard',
      'BackaadharCard',
      'panCard',
      'profilePhoto',
      'vehicleRcFront',
      'vehicleRcBack',
      'vehicleInsurence',
      'drivingLicenseFront',
      'drivingLicenseBack',
      'vehicleimageFront',
      'vehicleimageBack'
    ];

    // Initialize documentApprovals if it doesn't exist
    if (!rider.documentApprovals) {
      rider.documentApprovals = new Map();
    }

    // Set all documents to approved in the Map
    allDocuments.forEach(doc => {
      if (rider.images && rider.images[doc]) {
        rider.documentApprovals.set(doc, 'approved');
        console.log(`✅ Set ${doc} to approved in Map`);
      }
    });

    // Clear any rejection reasons
    if (rider.documentRejectionReasons) {
      rider.documentRejectionReasons.clear();
    }

    await rider.save();

    console.log('✅ All documents approved successfully for rider:', id);
    console.log('✅ Rider activated and can now accept orders');
    console.log('✅ DocumentApprovals Map size:', rider.documentApprovals.size);

    res.status(200).json({
      success: true,
      message: 'All documents approved successfully. Rider is now active.',
      data: {
        riderId: id,
        documentStatus: 'Approved',
        status: 'approved',
        canAcceptOrders: true,
        approvedDocuments: allDocuments.filter(doc => rider.images && rider.images[doc])
      }
    });
  } catch (error) {
    console.error('❌ Error approving all documents:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving all documents',
      error: error.message
    });
  }
};

// Export drivers data to Excel
exports.exportDriversToExcel = async (req, res) => {
  try {
    console.log('📊 Exporting drivers to Excel...');

    const { vehicleType, city, isBlocked } = req.query;
    const query = {};

    if (vehicleType) query.vehicleType = vehicleType;
    if (city) query.selectCity = city;
    if (isBlocked !== undefined) query.isBlocked = isBlocked === 'true';

    const riders = await Rider.find(query)
      .select('name phone email driverId vehicleType selectCity isBlocked documentStatus createdAt images vehiclenumber')
      .lean();

    console.log(`📊 Found ${riders.length} drivers to export`);

    // Check if there are riders to export
    if (riders.length === 0) {
      console.log('⚠️ No drivers found to export');
      // Still create an Excel file with headers only
      const excelData = [
        {
          'S.No': '',
          'Driver ID': '',
          Name: '',
          Phone: '',
          Email: '',
          'Vehicle Type': '',
          'Vehicle Number': '',
          City: '',
          Status: '',
          'Document Status': '',
          'Registration Date': '',
          'Aadhar Front': '',
          'Aadhar Back': '',
          'PAN Card': '',
          'Driving License': '',
          'Vehicle RC': '',
          'Vehicle Insurance': ''
        }
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(excelData);
      XLSX.utils.book_append_sheet(wb, ws, 'Drivers');
      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=drivers_data_${new Date().toISOString().split('T')[0]}.xlsx`);
      return res.send(excelBuffer);
    }

    // Transform data for Excel export
    const excelData = riders.map((rider, index) => ({
      'S.No': index + 1,
      'Driver ID': rider.driverId || 'N/A',
      Name: rider.name || 'N/A',
      Phone: rider.phone || 'N/A',
      Email: rider.email || 'N/A',
      'Vehicle Type': rider.vehicleType || 'N/A',
      'Vehicle Number': rider.vehiclenumber || 'N/A',
      City: rider.selectCity || 'N/A',
      Status: rider.isBlocked ? 'Blocked' : 'Active',
      'Document Status': rider.documentStatus || 'Pending',
      'Registration Date': rider.createdAt ? new Date(rider.createdAt).toLocaleDateString() : 'N/A',
      'Aadhar Front': rider.images?.FrontaadharCard ? 'Yes' : 'No',
      'Aadhar Back': rider.images?.BackaadharCard ? 'Yes' : 'No',
      'PAN Card': rider.images?.panCard ? 'Yes' : 'No',
      'Driving License': rider.images?.drivingLicenseFront ? 'Yes' : 'No',
      'Vehicle RC': rider.images?.vehicleRcFront ? 'Yes' : 'No',
      'Vehicle Insurance': rider.images?.vehicleInsurence ? 'Yes' : 'No'
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Drivers');

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=drivers_data_${new Date().toISOString().split('T')[0]}.xlsx`);

    // Send the Excel file
    res.send(excelBuffer);
    console.log(`✅ Excel file sent successfully with ${excelData.length} drivers`);
  } catch (error) {
    console.error('❌ Error exporting drivers to Excel:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting drivers data',
      error: error.message
    });
  }
};

// Export drivers documents data
exports.exportDriversDocuments = async (req, res) => {
  try {
    console.log('📄 Exporting drivers documents...');

    const { vehicleType, city, documentStatus } = req.query;
    const query = {};

    if (vehicleType) query.vehicleType = vehicleType;
    if (city) query.selectCity = city;
    if (documentStatus) query.documentStatus = documentStatus;

    const riders = await Rider.find(query).select('name phone driverId vehicleType selectCity documentStatus images createdAt').lean();

    console.log(`📄 Found ${riders.length} drivers with documents to export`);

    // Check if there are riders to export
    if (riders.length === 0) {
      console.log('⚠️ No drivers found to export documents');
      // Still create an Excel file with headers only
      const documentsData = [
        {
          'S.No': '',
          'Driver ID': '',
          Name: '',
          Phone: '',
          'Vehicle Type': '',
          City: '',
          'Document Status': '',
          'Registration Date': '',
          'Aadhar Front': '',
          'Aadhar Back': '',
          'PAN Card': '',
          'Driving License Front': '',
          'Driving License Back': '',
          'Vehicle RC Front': '',
          'Vehicle RC Back': '',
          'Vehicle Image Front': '',
          'Vehicle Image Back': '',
          'Vehicle Insurance': '',
          'Bank Passbook': '',
          'Owner Selfie': ''
        }
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(documentsData);
      XLSX.utils.book_append_sheet(wb, ws, 'Driver Documents');
      const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=drivers_documents_${new Date().toISOString().split('T')[0]}.xlsx`);
      return res.send(excelBuffer);
    }

    // Transform data for document export
    const documentsData = riders.map((rider, index) => ({
      'S.No': index + 1,
      'Driver ID': rider.driverId || 'N/A',
      Name: rider.name || 'N/A',
      Phone: rider.phone || 'N/A',
      'Vehicle Type': rider.vehicleType || 'N/A',
      City: rider.selectCity || 'N/A',
      'Document Status': rider.documentStatus || 'Pending',
      'Registration Date': rider.createdAt ? new Date(rider.createdAt).toLocaleDateString() : 'N/A',
      'Aadhar Front': rider.images?.FrontaadharCard || 'Not Uploaded',
      'Aadhar Back': rider.images?.BackaadharCard || 'Not Uploaded',
      'PAN Card': rider.images?.panCard || 'Not Uploaded',
      'Driving License Front': rider.images?.drivingLicenseFront || 'Not Uploaded',
      'Driving License Back': rider.images?.drivingLicenseBack || 'Not Uploaded',
      'Vehicle RC Front': rider.images?.vehicleRcFront || 'Not Uploaded',
      'Vehicle RC Back': rider.images?.vehicleRcBack || 'Not Uploaded',
      'Vehicle Image Front': rider.images?.vehicleimageFront || 'Not Uploaded',
      'Vehicle Image Back': rider.images?.vehicleimageBack || 'Not Uploaded',
      'Vehicle Insurance': rider.images?.vehicleInsurence || 'Not Uploaded',
      'Bank Passbook': rider.images?.bankPassbook || 'Not Uploaded',
      'Owner Selfie': rider.images?.ownerSelfie || 'Not Uploaded'
    }));

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(documentsData);

    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Driver Documents');

    // Generate Excel file buffer
    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // Set headers for file download
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=drivers_documents_${new Date().toISOString().split('T')[0]}.xlsx`);

    // Send the Excel file
    res.send(excelBuffer);
    console.log(`✅ Documents Excel file sent successfully with ${documentsData.length} drivers`);
  } catch (error) {
    console.error('❌ Error exporting drivers documents:', error);
    res.status(500).json({
      success: false,
      message: 'Error exporting drivers documents',
      error: error.message
    });
  }
};

// Save or update rider's Expo push token
exports.savePushToken = async (req, res) => {
  try {
    const { phone, expoPushToken } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    if (!expoPushToken) {
      return res.status(400).json({
        success: false,
        message: 'Push token is required'
      });
    }

    console.log(`[Push] 💾 Saving push token for rider: ${phone}`);

    const rider = await Rider.findOneAndUpdate(
      { phone },
      { expoPushToken },
      { new: true }
    ).select('_id name phone expoPushToken');

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log(`[Push] ✅ Push token saved successfully for rider: ${rider._id}`);

    res.status(200).json({
      success: true,
      message: 'Push token saved successfully',
      rider: {
        id: rider._id,
        name: rider.name,
        phone: rider.phone
      }
    });
  } catch (error) {
    console.error('[Push] ❌ Error saving push token:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving push token',
      error: error.message
    });
  }
};

// Save or update rider's preferred area
exports.setPreferredArea = async (req, res) => {
  try {
    const { phone, enabled, name, latitude, longitude, address } = req.body;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    console.log(`[Preferred Area] 📍 Setting preferred area for rider: ${phone}`, {
      enabled,
      name,
      latitude,
      longitude
    });

    const updateData = {
      'preferredArea.enabled': enabled || false,
      'preferredArea.updatedAt': new Date()
    };

    if (name) updateData['preferredArea.name'] = name;
    if (latitude !== undefined) updateData['preferredArea.latitude'] = latitude;
    if (longitude !== undefined) updateData['preferredArea.longitude'] = longitude;
    if (address) updateData['preferredArea.address'] = address;

    const rider = await Rider.findOneAndUpdate(
      { phone },
      { $set: updateData },
      { new: true }
    ).select('_id name phone preferredArea');

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    console.log(`[Preferred Area] ✅ Preferred area ${enabled ? 'enabled' : 'disabled'} for rider: ${rider._id}`);

    res.status(200).json({
      success: true,
      message: 'Preferred area updated successfully',
      preferredArea: rider.preferredArea
    });
  } catch (error) {
    console.error('[Preferred Area] ❌ Error setting preferred area:', error);
    res.status(500).json({
      success: false,
      message: 'Error setting preferred area',
      error: error.message
    });
  }
};

// Get rider's preferred area
exports.getPreferredArea = async (req, res) => {
  try {
    const { phone } = req.query;

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    const rider = await Rider.findOne({ phone }).select('preferredArea');

    if (!rider) {
      return res.status(404).json({
        success: false,
        message: 'Rider not found'
      });
    }

    res.status(200).json({
      success: true,
      preferredArea: rider.preferredArea || {
        enabled: false,
        name: null,
        latitude: null,
        longitude: null,
        address: null
      }
    });
  } catch (error) {
    console.error('[Preferred Area] ❌ Error getting preferred area:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting preferred area',
      error: error.message
    });
  }
};
