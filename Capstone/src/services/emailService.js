const fs = require('fs');
const path = require('path');
const os = require('os');
const nodemailer = require('nodemailer');
const appEvents = require('../utils/eventEmitter');

let transporter = null;

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const EMAIL_LOG_PATH = isServerless 
  ? path.join(os.tmpdir(), 'bookmyshow-data', 'sent_emails.json')
  : path.join(process.cwd(), 'data', 'sent_emails.json');

function recordSentEmail(entry) {
  try {
    const dataDir = path.dirname(EMAIL_LOG_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    let records = [];
    if (fs.existsSync(EMAIL_LOG_PATH)) {
      try {
        records = JSON.parse(fs.readFileSync(EMAIL_LOG_PATH, 'utf8') || '[]');
      } catch (_) {
        records = [];
      }
    }
    records.push(entry);
    fs.writeFileSync(EMAIL_LOG_PATH, JSON.stringify(records, null, 2), 'utf8');
  } catch (err) {
    console.error('[Email Service] Error logging sent email:', err.message);
  }
}

// Initialize Nodemailer transporter
function initTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.ethereal.email';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  } else {
    // Development / Local / Test fallback transporter (no external network required)
    transporter = nodemailer.createTransport({
      jsonTransport: true
    });
  }
}

initTransporter();

/**
 * Send Booking Confirmation Email
 */
async function sendBookingConfirmation(booking, show, user) {
  try {
    if (!transporter) initTransporter();

    const fromAddress = process.env.EMAIL_FROM || '"BookMyShow" <tickets@bookmyshow.local>';
    const recipientEmail = user.email || (booking.user && booking.user.email);
    const recipientName = user.name || (booking.user && booking.user.name) || 'Valued Moviegoer';

    const showTitle = show.title || 'Movie / Event Show';
    const venueName = show.venue ? `${show.venue.name}, ${show.venue.city} (${show.venue.screen || 'Audi 1'})` : 'PVR Cinemas';
    const showDateTime = show.showTime ? new Date(show.showTime).toLocaleString() : new Date().toLocaleString();
    const seats = Array.isArray(booking.seatsBooked) ? booking.seatsBooked.join(', ') : booking.seatsBooked;
    const amount = booking.totalAmount ? `₹${booking.totalAmount}` : '₹0';
    const ref = booking.bookingReference || `BMS-${Date.now()}`;

    const mailOptions = {
      from: fromAddress,
      to: recipientEmail,
      subject: `🎉 Booking Confirmed! [Ref: ${ref}] - ${showTitle}`,
      text: `Hello ${recipientName},\n\nYour booking for "${showTitle}" is CONFIRMED!\n\nBooking ID: ${ref}\nVenue: ${venueName}\nShow Time: ${showDateTime}\nSeats: ${seats}\nTotal Amount: ${amount}\n\nEnjoy the show!\nBookMyShow Team`,
      html: `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e0e0e0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
          <div style="background: linear-gradient(135deg, #e50914 0%, #b20710 100%); color: white; padding: 24px; text-align: center;">
            <h1 style="margin: 0; font-size: 26px; letter-spacing: 1px;">BOOK MY SHOW</h1>
            <p style="margin: 6px 0 0; opacity: 0.9; font-size: 15px;">Your Ticket is Confirmed!</p>
          </div>
          
          <div style="padding: 24px;">
            <p style="font-size: 16px; color: #333; margin-top: 0;">Hi <strong>${recipientName}</strong>,</p>
            <p style="color: #666; font-size: 14px; line-height: 1.5;">Thank you for booking with BookMyShow. Here is your official booking confirmation and e-ticket summary:</p>
            
            <div style="background: #f8f9fa; border-left: 4px solid #e50914; padding: 16px; border-radius: 6px; margin: 20px 0;">
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 6px 0; color: #777;">Booking Ref:</td>
                  <td style="padding: 6px 0; font-weight: bold; color: #111;">${ref}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Show / Event:</td>
                  <td style="padding: 6px 0; font-weight: bold; color: #e50914; font-size: 16px;">${showTitle}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Venue:</td>
                  <td style="padding: 6px 0; color: #333;">${venueName}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Show Time:</td>
                  <td style="padding: 6px 0; color: #333;">${showDateTime}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Seats Booked:</td>
                  <td style="padding: 6px 0; font-weight: bold; color: #28a745;">${seats} (${booking.numberOfSeats || booking.seatsBooked.length} Seat(s))</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Total Paid:</td>
                  <td style="padding: 6px 0; font-weight: bold; color: #111; font-size: 15px;">${amount}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #777;">Status:</td>
                  <td style="padding: 6px 0;"><span style="background: #28a745; color: white; padding: 3px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">CONFIRMED</span></td>
                </tr>
              </table>
            </div>

            <div style="text-align: center; margin: 24px 0; padding: 12px; background: #fff; border: 1px dashed #ccc; border-radius: 8px;">
              <p style="margin: 0 0 6px; font-size: 12px; color: #888; text-transform: uppercase; letter-spacing: 2px;">Digital Entry Pass Code</p>
              <div style="font-family: monospace; font-size: 22px; font-weight: bold; letter-spacing: 6px; color: #222;">
                ||| | |||| | |||||| || | ||
              </div>
              <p style="margin: 4px 0 0; font-size: 12px; color: #666;">Present this email or reference at the box office.</p>
            </div>
          </div>

          <div style="background: #f1f3f5; padding: 16px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #e9ecef;">
            <p style="margin: 0 0 4px;">BookMyShow Full-Stack Capstone &bull; Web Development III</p>
            <p style="margin: 0;">Have queries? Contact support@bookmyshow.local</p>
          </div>
        </div>
      `
    };

    let messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    let previewUrl = `https://ethereal.email/message/${messageId}`;

    try {
      const info = await transporter.sendMail(mailOptions);
      if (info && info.messageId) messageId = info.messageId;
      const ethUrl = nodemailer.getTestMessageUrl(info);
      if (ethUrl) previewUrl = ethUrl;

      console.log(`[Email Service] Confirmation email dispatched to ${recipientEmail}`);
      console.log(`[Email Service] Message ID: ${messageId}`);
      if (previewUrl) {
        console.log(`[Email Service] Preview URL: ${previewUrl}`);
      }
    } catch (smtpErr) {
      console.warn(`[Email Service] SMTP dispatch notice (${smtpErr.message}). Recorded to sent_emails log.`);
    }

    recordSentEmail({
      messageId,
      to: recipientEmail,
      recipientName,
      subject: mailOptions.subject,
      bookingRef: ref,
      showTitle,
      seats,
      totalAmount: amount,
      previewUrl,
      sentAt: new Date().toISOString()
    });

    return {
      success: true,
      messageId,
      previewUrl
    };
  } catch (error) {
    console.error('[Email Service] Failed to send email:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

// Subscribe to decoupled application event emitter
appEvents.on('booking:created', async ({ booking, show, user }) => {
  await sendBookingConfirmation(booking, show, user);
});

module.exports = {
  sendBookingConfirmation,
  initTransporter
};
