const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');
const moment = require('moment');
const crypto = require('crypto');
const { uploadToCloudinary } = require('./cloudinaryHelper');

/**
 * Generate invoice PDF for a booking
 * @param {Object} booking - Booking object from database
 * @param {Object} customerData - Customer information
 * @param {Object} riderData - Rider information
 * @returns {Promise<Object>} - Generated invoice details
 */
const generateInvoicePDF = async (booking, customerData, riderData) => {
  try {
    console.log('🧾 Starting invoice generation for booking:', booking._id);

    // Generate unique invoice number (format: RDO-YYYY-XXXXXX)
    const invoiceNumber = `RDO-${moment().format('YYYY')}-${String(Math.floor(100000 + Math.random() * 900000))}`;
    const currentDate = moment().format('DD MMM YYYY');
    const currentTime = moment().format('hh:mm A');

    // Calculate pricing details from fee breakdown if available
    const feeBreakdown = booking.feeBreakdown || {};
    const tripFare = parseFloat(booking.price || booking.amountPay || 0);
    const platformFee = parseFloat(feeBreakdown.platformFee || 0);
    const gstAmount = parseFloat(feeBreakdown.gstAmount || 0);
    const quickFee = parseFloat(booking.quickFee || 0);
    const discount = 0; // Can be added later
    const roundingOff = 0; // Can be added later
    const riderEarnings = parseFloat(feeBreakdown.riderEarnings || (tripFare - platformFee + gstAmount));
    const totalFare = tripFare + quickFee - discount + roundingOff;

    // Prepare address data
    const fromAddress = booking.fromAddress || {};
    const dropLocations = booking.dropLocation || [];

    // Get parcel photos if available
    const parcelPhotos = booking.parcelPhotos || [];
    const pickupPhoto = parcelPhotos.find(p => p.type === 'pickup')?.url || '';
    const deliveryPhoto = parcelPhotos.find(p => p.type === 'delivery')?.url || '';
    
    // Nature of goods and quantity
    const natureOfGoods = booking.goodsType || booking.itemDescription || 'General Goods';
    const quantity = booking.quantity || booking.itemCount || '1';
    
    // Coupon discount
    const couponDiscount = booking.couponDiscount || 0;
    
    // Toll charges
    const tollCharges = booking.tollCharges || 0;

    // Read header image and convert to base64
    const headerImagePath = path.join(__dirname, '..', 'public', 'assets', 'invoice_header.png');
    let headerImageBase64 = '';
    try {
      const imageBuffer = await fs.readFile(headerImagePath);
      headerImageBase64 = `data:image/png;base64,${imageBuffer.toString('base64')}`;
    } catch (err) {
      console.log('⚠️ Could not load header image:', err.message);
    }

    // Create HTML template for invoice
    const htmlTemplate = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Ridodrop Invoice</title>
        <style>
            @page {
                margin: 0;
                padding: 0;
            }
            
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            html {
                margin: 0 !important;
                padding: 0 !important;
                width: 100%;
                height: 100%;
            }
            
            body {
                font-family: 'Arial', sans-serif;
                font-size: 13px;
                color: #000;
                line-height: 1.4;
                background: white;
                margin: 0 !important;
                padding: 0 !important;
                width: 100%;
                height: 100%;
                position: relative;
            }
            
            .invoice-container {
                width: 100%;
                margin: 0;
                padding: 0;
                background: white;
                border: none;
                position: relative;
                min-height: 100vh;
                display: flex;
                flex-direction: column;
            }
            
            .content {
                flex: 1;
            }
            
            .header-image {
                width: 100%;
                height: auto;
                max-height: 250px;
                display: block;
                margin: 0;
                padding: 0 0 10px 0;
                border: none;
                border-bottom: 2px solid #000;
                object-fit: contain;
                object-position: top center;
                vertical-align: top;
            }
            
            .invoice-info-bar {
                display: flex;
                justify-content: space-between;
                padding: 15px 30px;
                background: #fff;
                border-bottom: 2px solid #000;
            }
            
            .invoice-info-bar .info-item {
                font-weight: bold;
                font-size: 14px;
            }
            
            .details-section {
                display: flex;
                border-bottom: 2px solid #000;
            }
            
            .order-details, .payment-details {
                flex: 1;
                padding: 15px 30px;
            }
            
            .order-details {
                border-right: 2px solid #000;
            }
            
            .section-title {
                font-size: 16px;
                font-weight: bold;
                margin-bottom: 10px;
                text-align: left;
                color: #000;
            }
            
            .detail-row {
                display: flex;
                justify-content: space-between;
                padding: 5px 0;
                font-size: 13px;
            }
            
            .detail-label {
                color: #666;
                flex: 1;
            }
            
            .detail-value {
                font-weight: normal;
                color: #000;
                text-align: right;
                flex: 1;
            }
            
            .total-row {
                background: #f5f5f5;
                padding: 8px;
                margin-top: 8px;
                font-weight: bold;
                font-size: 15px;
            }
            
            .parcel-section {
                padding: 12px 30px;
                border-bottom: 2px solid #000;
            }
            
            .parcel-photo {
                width: 100%;
                max-height: 200px;
                object-fit: cover;
                border: 1px solid #ddd;
                margin-top: 10px;
            }
            
            .placeholder-photo {
                width: 100%;
                height: 180px;
                background: #f0f0f0;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #999;
                font-size: 14px;
                margin-top: 10px;
                border: 1px dashed #ccc;
            }
            
            .address-section {
                padding: 15px 30px;
                border-bottom: 2px solid #000;
            }
            
            .address-item {
                display: flex;
                align-items: flex-start;
                margin-bottom: 12px;
                padding-left: 30px;
                position: relative;
            }
            
            .address-item:last-child {
                margin-bottom: 0;
            }
            
            .address-item.compact {
                margin-bottom: 8px;
            }
            
            .address-marker {
                position: absolute;
                left: 0;
                top: 2px;
                width: 16px;
                height: 16px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            
            .pickup-marker {
                background: #4CAF50;
            }
            
            .drop-marker {
                background: #EC4D4A;
            }
            
            .address-item::before {
                content: '';
                position: absolute;
                left: 7px;
                top: 18px;
                bottom: -12px;
                width: 2px;
                background: #ddd;
            }
            
            .address-item.compact::before {
                bottom: -8px;
            }
            
            .address-item:last-child::before {
                display: none;
            }
            
            .address-label {
                font-weight: bold;
                font-size: 13px;
                margin-bottom: 3px;
            }
            
            .address-text {
                color: #333;
                font-size: 11px;
                line-height: 1.3;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 100%;
            }
            
            .footer {
                padding: 20px 30px;
                background: #fff;
                text-align: center;
            }
            
            .gst-info {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                font-size: 11px;
                color: #333;
                margin-bottom: 10px;
            }
            
            .gst-info .left {
                text-align: left;
            }
            
            .gst-info .right {
                text-align: right;
            }
            
            .company-info {
                font-size: 12px;
                color: #333;
                line-height: 1.6;
                margin-top: 10px;
            }
            
            .disclaimer {
                margin-top: 10px;
                padding-top: 10px;
                border-top: 1px solid #ddd;
                color: #999;
                font-size: 10px;
                font-style: italic;
            }
        </style>
    </head>
    <body>
        <div class="invoice-container">
            <!-- Header Image -->
            ${headerImageBase64 ? `<img src="${headerImageBase64}" alt="Invoice Header" class="header-image" />` : ''}
            
            <!-- Invoice Info Bar -->
            <div class="invoice-info-bar">
                <div class="info-item">Invoice no : ${invoiceNumber.split('-').pop()}</div>
                <div class="info-item">${currentDate}</div>
            </div>
            
            <!-- Main Content -->
            <div class="content">
                <!-- Order & Payment Details -->
                <div class="details-section">
                    <div class="order-details">
                        <h3 class="section-title">Order Details</h3>
                        
                        <div class="detail-row">
                            <span class="detail-label">Customer Name</span>
                            <span class="detail-value">${customerData?.name || fromAddress.receiverName || 'N/A'}</span>
                        </div>
                        
                        <div class="detail-row">
                            <span class="detail-label">Vehicle Details</span>
                            <span class="detail-value">${riderData?.vehicleregisterNumber || 'N/A'}</span>
                        </div>
                        
                        <div class="detail-row">
                            <span class="detail-label">Driver Name</span>
                            <span class="detail-value">${riderData?.name || riderData?.driverName || 'N/A'}</span>
                        </div>
                        
                        <div class="detail-row">
                            <span class="detail-label">Nature Of Goods</span>
                            <span class="detail-value">${natureOfGoods}</span>
                        </div>
                        
                        <div class="detail-row">
                            <span class="detail-label">Quantities</span>
                            <span class="detail-value">${quantity}</span>
                        </div>
                    </div>
                    
                    <div class="payment-details">
                        <h3 class="section-title">Payment Details</h3>
                        
                        <div class="detail-row">
                            <span class="detail-label">Trip Fare</span>
                            <span class="detail-value">₹${tripFare.toFixed(0)}</span>
                        </div>
                        
                        ${couponDiscount > 0 ? `
                        <div class="detail-row">
                            <span class="detail-label">Coupon Discount</span>
                            <span class="detail-value">-₹${couponDiscount.toFixed(0)}</span>
                        </div>
                        ` : `
                        <div class="detail-row">
                            <span class="detail-label">Coupon Discount</span>
                            <span class="detail-value">₹0</span>
                        </div>
                        `}
                        
                        <div class="detail-row">
                            <span class="detail-label">Rounding Off</span>
                            <span class="detail-value">₹${roundingOff.toFixed(0)}</span>
                        </div>
                        
                        ${tollCharges > 0 ? `
                        <div class="detail-row">
                            <span class="detail-label">Toll Charges</span>
                            <span class="detail-value">₹${tollCharges.toFixed(0)}</span>
                        </div>
                        ` : `
                        <div class="detail-row">
                            <span class="detail-label">Toll Charges</span>
                            <span class="detail-value">₹0</span>
                        </div>
                        `}
                        
                        <div class="detail-row total-row">
                            <span class="detail-label">Total Fare</span>
                            <span class="detail-value">₹${(tripFare - couponDiscount + roundingOff + tollCharges).toFixed(0)}</span>
                        </div>
                    </div>
                </div>
                
                <!-- Parcel Photo -->
                <div class="parcel-section">
                    <h3 class="section-title">Parcel Photo</h3>
                    ${deliveryPhoto || pickupPhoto ? 
                        `<img src="${deliveryPhoto || pickupPhoto}" alt="Parcel Photo" class="parcel-photo" />` :
                        `<div class="placeholder-photo">No parcel photo available</div>`
                    }
                </div>
                
                <!-- Address Details -->
                <div class="address-section">
                    <h3 class="section-title">ADDRESS DETAILS</h3>
                    
                    <div class="address-item">
                        <div class="address-marker pickup-marker"></div>
                        <div>
                            <div class="address-label">PICKUP LOCATION</div>
                            <div class="address-text">${fromAddress.address || 'Address not provided'}</div>
                        </div>
                    </div>
                    
                    ${dropLocations.map((dropLocation, index) => `
                    <div class="address-item ${dropLocations.length > 2 ? 'compact' : ''}">
                        <div class="address-marker drop-marker"></div>
                        <div style="flex: 1;">
                            <div class="address-label">DROP LOCATION ${dropLocations.length > 1 ? (index + 1) : ''}</div>
                            <div class="address-text">${dropLocation.address || dropLocation.Address || dropLocation.Address1 || 'Address not provided'}</div>
                        </div>
                    </div>
                    `).join('')}
                </div>
            </div>
            
            <!-- Footer -->
            <div class="footer">
                <div class="gst-info">
                    <div class="left">
                        <strong>GST Category :</strong><br>
                        <strong>GST ID :</strong><br>
                        <strong>CIN Code :</strong><br>
                        <strong>SAN Code :</strong>
                    </div>
                    <div class="right">
                        <strong>RIDODROP LOGISTICS SOLUTIONS PRIVATE LIMITED</strong><br>
                        Road/Street: 6th Cross, Jayanagar 1st Block,<br>
                        Someshwaranagar, Bengaluru, 560011
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>
    `;

    console.log('📄 HTML template generated, launching puppeteer...');

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    // Set content and wait for it to load
    await page.setContent(htmlTemplate, { waitUntil: 'networkidle0' });
    
    // Generate BOTH image and PDF
    console.log('📸 Generating invoice image...');
    const imageBuffer = await page.screenshot({
      type: 'png',
      fullPage: true,
      omitBackground: false
    });

    console.log('📄 Generating invoice PDF...');
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      scale: 0.95,
      margin: {
        top: '0mm',
        right: '0mm',
        bottom: '0mm',
        left: '0mm'
      }
    });

    await browser.close();

    console.log('✅ Invoice files generated, uploading to Cloudinary...');

    // Create temp directory
    const tempDir = path.join(__dirname, '..', 'temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    // Save image temporarily
    const imageFileName = `invoice_${invoiceNumber}_${Date.now()}.png`;
    const imageTempPath = path.join(tempDir, imageFileName);
    await fs.writeFile(imageTempPath, imageBuffer);

    // Save PDF temporarily
    const pdfFileName = `invoice_${invoiceNumber}_${Date.now()}.pdf`;
    const pdfTempPath = path.join(tempDir, pdfFileName);
    await fs.writeFile(pdfTempPath, pdfBuffer);

    // Upload IMAGE to Cloudinary
    const imageResult = await uploadToCloudinary(imageTempPath, 'ridodrop/invoices/images', {
      resource_type: 'image',
      format: 'png',
      public_id: `invoice_img_${invoiceNumber}_${Date.now()}`,
      quality: 'auto:best',
      flags: 'preserve_transparency'
    });

    // Upload PDF to Cloudinary
    const pdfResult = await uploadToCloudinary(pdfTempPath, 'ridodrop/invoices/pdfs', {
      resource_type: 'raw',
      format: 'pdf',
      public_id: `invoice_pdf_${invoiceNumber}_${Date.now()}`
    });

    // Delete temporary files
    try {
      await fs.unlink(imageTempPath);
      await fs.unlink(pdfTempPath);
      console.log('🗑️ Temporary files deleted');
    } catch (unlinkError) {
      console.warn('⚠️ Could not delete temporary files:', unlinkError.message);
    }
    
    console.log('✅ Invoice uploaded - Image:', imageResult.secure_url);
    console.log('✅ Invoice uploaded - PDF:', pdfResult.secure_url);

    return {
      invoiceNumber,
      invoiceUrl: imageResult.secure_url, // Image URL for viewing
      invoicePdfUrl: pdfResult.secure_url, // PDF URL for downloading
      invoiceCloudinaryId: imageResult.public_id, // Image public ID
      invoicePdfCloudinaryId: pdfResult.public_id, // PDF public ID
      generatedAt: new Date(),
      totalAmount: (tripFare - couponDiscount + roundingOff + tollCharges),
      fileName: pdfFileName
    };

  } catch (error) {
    console.error('❌ Error generating invoice PDF:', error);
    throw new Error(`Invoice generation failed: ${error.message}`);
  }
};

module.exports = {
  generateInvoicePDF
};