
/**
 * Email Service for Cloudflare Worker
 * Sends OTP emails to participants
 */

async function sendOTPEmail(email, otp, participantName) {
  // In production, integrate with email service like SendGrid, Mailgun, or AWS SES
  // For now, we'll log it (in real implementation, this would send actual email)
  
  console.log(`
    ========================================
    OTP Email for: ${email}
    Participant: ${participantName}
    OTP Code: ${otp}
    Valid for: 10 minutes
    ========================================
  `);
  
  // TODO: Integrate with actual email service
  // Example with fetch to email API:
  /*
  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.SENDGRID_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      personalizations: [{
        to: [{ email: email }]
      }],
      from: { email: 'noreply@bhumiconsultancy.com' },
      subject: 'Your OTP Verification Code',
      content: [{
        type: 'text/html',
        value: `
          <h1>Hello ${participantName},</h1>
          <p>Your OTP verification code is: <strong>${otp}</strong></p>
          <p>This code will expire in 10 minutes.</p>
          <p>If you didn't request this code, please ignore this email.</p>
        `
      }]
    })
  });
  */
  
  return true;
}

// Export for use in worker.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { sendOTPEmail };
}
