const SavedAddress = require('../models/SavedAddress');
const User = require('../models/User');

// Get all saved addresses for a user
exports.getUserSavedAddresses = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ message: 'userId is required' });
    }

    const savedAddresses = await SavedAddress.find({
      userId,
      isActive: true
    }).sort({ isDefault: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      savedAddresses,
      count: savedAddresses.length
    });
  } catch (err) {
    console.error('Error fetching saved addresses:', err);
    return res.status(500).json({ message: 'Failed to fetch saved addresses' });
  }
};

// Get single saved address by ID
exports.getSavedAddressById = async (req, res) => {
  try {
    const { addressId } = req.params;

    const savedAddress = await SavedAddress.findById(addressId);

    if (!savedAddress || !savedAddress.isActive) {
      return res.status(404).json({ message: 'Saved address not found' });
    }

    return res.status(200).json({ success: true, savedAddress });
  } catch (err) {
    console.error('Error fetching saved address:', err);
    return res.status(500).json({ message: 'Failed to fetch saved address' });
  }
};

// Create new saved address
exports.createSavedAddress = async (req, res) => {
  try {
    const {
      userId,
      tag,
      address,
      latitude,
      longitude,
      house,
      receiverName,
      receiverMobile,
      displayName,
      isDefault
    } = req.body;

    // Validation
    if (!userId || !tag || !address || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        message: 'userId, tag, address, latitude, and longitude are required'
      });
    }

    if (!['Home', 'Shop', 'Office', 'Other'].includes(tag)) {
      return res.status(400).json({
        message: 'tag must be one of: Home, Shop, Office, Other'
      });
    }

    // Check if user already has a saved address with same tag and address
    const existingAddress = await SavedAddress.findOne({
      userId,
      tag,
      address,
      isActive: true
    });

    if (existingAddress) {
      return res.status(409).json({
        message: 'This address is already saved with the same tag'
      });
    }

    // If setting as default, unset other defaults for this user
    if (isDefault) {
      await SavedAddress.updateMany(
        { userId, _id: { $ne: null } },
        { isDefault: false }
      );
    }

    const savedAddress = new SavedAddress({
      userId,
      tag,
      address,
      latitude,
      longitude,
      house: house || null,
      receiverName: receiverName || null,
      receiverMobile: receiverMobile || null,
      displayName: displayName || null,
      isDefault: isDefault || false
    });

    await savedAddress.save();

    // Update user's default address if set
    if (isDefault) {
      await User.findByIdAndUpdate(userId, {
        defaultSavedAddressId: savedAddress._id
      });
    }

    // Update saved addresses count
    const count = await SavedAddress.countDocuments({ userId, isActive: true });
    await User.findByIdAndUpdate(userId, { savedAddressesCount: count });

    console.log(`✅ Saved address created for user ${userId}:`, savedAddress._id);

    return res.status(201).json({
      success: true,
      message: 'Address saved successfully',
      savedAddress
    });
  } catch (err) {
    console.error('Error creating saved address:', err);
    return res.status(500).json({ message: 'Failed to save address' });
  }
};

// Update saved address
exports.updateSavedAddress = async (req, res) => {
  try {
    const { addressId } = req.params;
    const {
      tag,
      address,
      latitude,
      longitude,
      house,
      receiverName,
      receiverMobile,
      displayName,
      isDefault
    } = req.body;

    const savedAddress = await SavedAddress.findById(addressId);

    if (!savedAddress || !savedAddress.isActive) {
      return res.status(404).json({ message: 'Saved address not found' });
    }

    // Check for duplicate if changing address or tag
    if (address || tag) {
      const existing = await SavedAddress.findOne({
        userId: savedAddress.userId,
        tag: tag || savedAddress.tag,
        address: address || savedAddress.address,
        _id: { $ne: addressId },
        isActive: true
      });

      if (existing) {
        return res.status(409).json({
          message: 'Another saved address with this tag and address already exists'
        });
      }
    }

    // Update fields
    if (tag) savedAddress.tag = tag;
    if (address) savedAddress.address = address;
    if (latitude !== undefined) savedAddress.latitude = latitude;
    if (longitude !== undefined) savedAddress.longitude = longitude;
    if (house !== undefined) savedAddress.house = house;
    if (receiverName !== undefined) savedAddress.receiverName = receiverName;
    if (receiverMobile !== undefined) savedAddress.receiverMobile = receiverMobile;
    if (displayName !== undefined) savedAddress.displayName = displayName;

    // Handle default address change
    if (isDefault && !savedAddress.isDefault) {
      await SavedAddress.updateMany(
        { userId: savedAddress.userId, _id: { $ne: addressId } },
        { isDefault: false }
      );
      savedAddress.isDefault = true;

      await User.findByIdAndUpdate(savedAddress.userId, {
        defaultSavedAddressId: addressId
      });
    }

    await savedAddress.save();

    console.log(`✅ Saved address updated: ${addressId}`);

    return res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      savedAddress
    });
  } catch (err) {
    console.error('Error updating saved address:', err);
    return res.status(500).json({ message: 'Failed to update address' });
  }
};

// Delete (soft delete) saved address
exports.deleteSavedAddress = async (req, res) => {
  try {
    const { addressId } = req.params;

    const savedAddress = await SavedAddress.findByIdAndUpdate(
      addressId,
      { isActive: false },
      { new: true }
    );

    if (!savedAddress) {
      return res.status(404).json({ message: 'Saved address not found' });
    }

    // If this was the default, clear it
    const user = await User.findById(savedAddress.userId);
    if (user && user.defaultSavedAddressId?.toString() === addressId) {
      await User.findByIdAndUpdate(savedAddress.userId, {
        defaultSavedAddressId: null
      });
    }

    // Update saved addresses count
    const count = await SavedAddress.countDocuments({
      userId: savedAddress.userId,
      isActive: true
    });
    await User.findByIdAndUpdate(savedAddress.userId, { savedAddressesCount: count });

    console.log(`✅ Saved address deleted: ${addressId}`);

    return res.status(200).json({
      success: true,
      message: 'Address deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting saved address:', err);
    return res.status(500).json({ message: 'Failed to delete address' });
  }
};

// Set address as default
exports.setDefaultAddress = async (req, res) => {
  try {
    const { addressId } = req.params;

    const savedAddress = await SavedAddress.findById(addressId);

    if (!savedAddress || !savedAddress.isActive) {
      return res.status(404).json({ message: 'Saved address not found' });
    }

    // Unset other defaults for this user
    await SavedAddress.updateMany(
      { userId: savedAddress.userId, _id: { $ne: addressId } },
      { isDefault: false }
    );

    // Set this as default
    savedAddress.isDefault = true;
    await savedAddress.save();

    // Update user's default address
    await User.findByIdAndUpdate(savedAddress.userId, {
      defaultSavedAddressId: addressId
    });

    console.log(`✅ Address set as default: ${addressId}`);

    return res.status(200).json({
      success: true,
      message: 'Address set as default',
      savedAddress
    });
  } catch (err) {
    console.error('Error setting default address:', err);
    return res.status(500).json({ message: 'Failed to set default address' });
  }
};

// Get default saved address for a user
exports.getDefaultAddress = async (req, res) => {
  try {
    const { userId } = req.params;

    const defaultAddress = await SavedAddress.findOne({
      userId,
      isDefault: true,
      isActive: true
    });

    if (!defaultAddress) {
      // Return the first saved address if no default is set
      const firstAddress = await SavedAddress.findOne({
        userId,
        isActive: true
      }).sort({ createdAt: 1 });

      return res.status(200).json({
        success: true,
        defaultAddress: firstAddress || null,
        message: firstAddress ? 'First saved address returned' : 'No saved addresses found'
      });
    }

    return res.status(200).json({
      success: true,
      defaultAddress
    });
  } catch (err) {
    console.error('Error fetching default address:', err);
    return res.status(500).json({ message: 'Failed to fetch default address' });
  }
};

// Quick save address (used during booking)
exports.quickSaveAddress = async (req, res) => {
  try {
    const {
      userId,
      address,
      latitude,
      longitude,
      house,
      receiverName,
      receiverMobile,
      tag
    } = req.body;

    if (!userId || !address || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        message: 'userId, address, latitude, and longitude are required'
      });
    }

    // Check if exact address already exists
    const existingAddress = await SavedAddress.findOne({
      userId,
      address,
      isActive: true
    });

    if (existingAddress) {
      return res.status(200).json({
        success: true,
        message: 'Address already saved',
        savedAddress: existingAddress,
        isNew: false
      });
    }

    // Create new saved address
    const savedAddress = new SavedAddress({
      userId,
      tag: tag || 'Other',
      address,
      latitude,
      longitude,
      house: house || null,
      receiverName: receiverName || null,
      receiverMobile: receiverMobile || null,
      isDefault: false
    });

    await savedAddress.save();

    // Update saved addresses count
    const count = await SavedAddress.countDocuments({ userId, isActive: true });
    await User.findByIdAndUpdate(userId, { savedAddressesCount: count });

    console.log(`✅ Address quick saved for user ${userId}`);

    return res.status(201).json({
      success: true,
      message: 'Address saved successfully',
      savedAddress,
      isNew: true
    });
  } catch (err) {
    console.error('Error quick saving address:', err);
    return res.status(500).json({ message: 'Failed to save address' });
  }
};
