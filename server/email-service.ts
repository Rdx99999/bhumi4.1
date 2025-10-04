import { createTransport } from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { randomBytes } from 'crypto';

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    const gmailUser = process.env.GMAIL_USER;
    const gmailAppPass = process.env.GMAIL_APP_PASS;

    if (!gmailUser || !gmailAppPass) {
      throw new Error('Email configuration missing. Please set GMAIL_USER and GMAIL_APP_PASS environment variables.');
    }

    transporter = createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: gmailUser,
        pass: gmailAppPass
      }
    });
  }

  return transporter;
}

export function generateOTP(): string {
  const buffer = randomBytes(4);
  const num = buffer.readUInt32BE(0);
  const otp = (num % 90000000 + 10000000).toString();
  return otp;
}

export function getOTPExpiry(): Date {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + 10);
  return expiry;
}

export async function sendOTPEmail(email: string, fullName: string, otp: string): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Email - Bhumi Consultancy',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .otp-box { background-color: white; border: 2px dashed #2563eb; padding: 20px; margin: 20px 0; text-align: center; border-radius: 5px; }
            .otp-code { font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 5px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Email Verification</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>Thank you for registering with Bhumi Consultancy! To complete your registration, please verify your email address using the OTP code below:</p>

              <div class="otp-box">
                <p style="margin: 0; color: #6b7280;">Your OTP Code</p>
                <div class="otp-code">${otp}</div>
                <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 14px;">Valid for 10 minutes</p>
              </div>

              <p>If you didn't create an account with Bhumi Consultancy, please ignore this email.</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

Thank you for registering with Bhumi Consultancy! To complete your registration, please verify your email address using the OTP code below:

OTP Code: ${otp}
(Valid for 10 minutes)

If you didn't create an account with Bhumi Consultancy, please ignore this email.

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ OTP Email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending OTP email:', error);
    return false;
  }
}

export async function sendWelcomeEmail(email: string, fullName: string): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Welcome to Bhumi Consultancy',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #10b981; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎉 Welcome to Bhumi Consultancy!</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>Your email has been successfully verified! Welcome to Bhumi Consultancy.</p>

              <p>You can now log in to your account and explore our training programs, track your progress, and access exclusive resources.</p>

              <p>If you have any questions or need assistance, feel free to contact us.</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

Your email has been successfully verified! Welcome to Bhumi Consultancy.

You can now log in to your account and explore our training programs, track your progress, and access exclusive resources.

If you have any questions or need assistance, feel free to contact us.

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Welcome email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending welcome email:', error);
    return false;
  }
}

export async function sendPaymentApprovalEmail(email: string, fullName: string, trainingTitle: string, amount: number): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Payment Approved - Access Your Training',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #10b981; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .info-box { background-color: white; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Payment Approved!</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>Great news! Your offline payment has been verified and approved by our admin team.</p>

              <div class="info-box">
                <p><strong>Training Program:</strong> ${trainingTitle}</p>
                <p><strong>Amount:</strong> ₹${amount.toFixed(2)}</p>
                <p><strong>Status:</strong> Approved ✓</p>
              </div>

              <p>You can now access your training program and take the assessment test. Log in to your account to get started!</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

Great news! Your offline payment has been verified and approved by our admin team.

Training Program: ${trainingTitle}
Amount: ₹${amount.toFixed(2)}
Status: Approved ✓

You can now access your training program and take the assessment test. Log in to your account to get started!

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Payment approval email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending payment approval email:', error);
    return false;
  }
}

export async function sendPaymentRejectionEmail(
  email: string,
  participantName: string,
  trainingProgram: string,
  amount: number,
  reason?: string
): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Payment Not Approved - Action Required',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #ef4444; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .info-box { background-color: white; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Payment Not Approved</h1>
            </div>
            <div class="content">
              <h2>Hello ${participantName},</h2>
              <p>We regret to inform you that your offline payment could not be verified.</p>

              <div class="info-box">
                <p><strong>Training Program:</strong> ${trainingProgram}</p>
                <p><strong>Amount:</strong> ₹${amount.toFixed(2)}</p>
                <p><strong>Status:</strong> Not Approved</p>
                ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
              </div>

              <p>Please contact our support team or try submitting your payment details again with the correct information.</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${participantName},

We regret to inform you that your offline payment could not be verified.

Training Program: ${trainingProgram}
Amount: ₹${amount.toFixed(2)}
Status: Not Approved
${reason ? `Reason: ${reason}` : ''}

Please contact our support team or try submitting your payment details again with the correct information.

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Payment rejection email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending payment rejection email:', error);
    return false;
  }
}

export async function sendTestCompletionEmail(
  email: string, 
  fullName: string, 
  trainingTitle: string, 
  score: number, 
  passingScore: number, 
  passed: boolean
): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: passed ? 'Congratulations! Test Passed' : 'Test Completion Report',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: ${passed ? '#10b981' : '#f59e0b'}; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .score-box { background-color: white; border-left: 4px solid ${passed ? '#10b981' : '#f59e0b'}; padding: 20px; margin: 20px 0; text-align: center; }
            .score-number { font-size: 48px; font-weight: bold; color: ${passed ? '#10b981' : '#f59e0b'}; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>${passed ? '🎉 Congratulations!' : '📋 Test Completed'}</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>${passed 
                ? 'Excellent work! You have successfully passed the test.' 
                : 'Thank you for completing the test. Your results are ready.'
              }</p>

              <div class="score-box">
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Your Score</p>
                <div class="score-number">${score}%</div>
                <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 14px;">Passing Score: ${passingScore}%</p>
              </div>

              <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px;">
                <p><strong>Training Program:</strong> ${trainingTitle}</p>
                <p><strong>Status:</strong> ${passed ? '✅ Passed' : '❌ Not Passed'}</p>
                ${passed ? '<p><strong>Certificate:</strong> Your certificate will be issued shortly and available in your dashboard.</p>' : '<p><strong>Next Steps:</strong> Please contact your instructor for guidance on improving your performance.</p>'}
              </div>

              <p>${passed 
                ? 'Log in to your dashboard to view and download your certificate.' 
                : 'You may be eligible to retake the test. Please contact support for more information.'
              }</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

${passed 
  ? 'Excellent work! You have successfully passed the test.' 
  : 'Thank you for completing the test. Your results are ready.'
}

Your Score: ${score}%
Passing Score: ${passingScore}%
Training Program: ${trainingTitle}
Status: ${passed ? 'Passed ✓' : 'Not Passed'}

${passed 
  ? 'Your certificate will be issued shortly and available in your dashboard. Log in to view and download it.' 
  : 'You may be eligible to retake the test. Please contact support for more information.'
}

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Test completion email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending test completion email:', error);
    return false;
  }
}

export async function sendCertificateIssuedEmail(
  email: string,
  fullName: string,
  trainingTitle: string,
  certificateId: string,
  issueDate: string
): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: '🎓 Your Certificate is Ready!',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #7c3aed; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .certificate-box { background-color: white; border: 3px solid #7c3aed; padding: 20px; margin: 20px 0; border-radius: 8px; text-align: center; }
            .certificate-id { font-size: 24px; font-weight: bold; color: #7c3aed; font-family: monospace; letter-spacing: 2px; }
            .button { display: inline-block; background-color: #7c3aed; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin-top: 15px; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎓 Certificate Issued!</h1>
            </div>
            <div class="content">
              <h2>Congratulations ${fullName}!</h2>
              <p>Your certificate for completing <strong>${trainingTitle}</strong> has been issued and is now available for download.</p>

              <div class="certificate-box">
                <p style="margin: 0; color: #6b7280; font-size: 14px;">Certificate ID</p>
                <div class="certificate-id">${certificateId}</div>
                <p style="margin: 10px 0 0 0; color: #6b7280; font-size: 14px;">Issue Date: ${issueDate}</p>
              </div>

              <div style="background-color: white; padding: 15px; margin: 20px 0; border-radius: 5px;">
                <p><strong>📋 Training Program:</strong> ${trainingTitle}</p>
                <p><strong>📅 Issue Date:</strong> ${issueDate}</p>
                <p><strong>🔒 Verification:</strong> Anyone can verify your certificate authenticity using the Certificate ID</p>
              </div>

              <div style="text-align: center; margin: 30px 0;">
                <p style="margin-bottom: 15px;">Log in to your account to download your certificate:</p>
                <a href="${process.env.APP_URL || 'http://localhost:5000'}/participant/login" class="button">Download Certificate</a>
              </div>

              <p>Share your achievement with your network and showcase your new skills!</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Congratulations ${fullName}!

Your certificate for completing ${trainingTitle} has been issued and is now available for download.

Certificate ID: ${certificateId}
Issue Date: ${issueDate}

Training Program: ${trainingTitle}
Verification: Anyone can verify your certificate authenticity using the Certificate ID

Log in to your account to download your certificate.

Share your achievement with your network and showcase your new skills!

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Certificate issued email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending certificate issued email:', error);
    return false;
  }
}

export function generateResetToken(): string {
  return randomBytes(32).toString('hex');
}

export function getResetTokenExpiry(): Date {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + 1);
  return expiry;
}

export async function sendPasswordResetEmail(email: string, fullName: string, resetToken: string): Promise<boolean> {
  try {
    const transport = getTransporter();
    const resetLink = `${process.env.APP_URL || 'http://localhost:5000'}/participant/reset-password?token=${resetToken}`;

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Reset Your Password - Bhumi Consultancy',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #f59e0b; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .button { display: inline-block; padding: 12px 30px; background-color: #f59e0b; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .warning { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔑 Password Reset Request</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>We received a request to reset your password for your Bhumi Consultancy account.</p>

              <div style="text-align: center;">
                <a href="${resetLink}" class="button">Reset Password</a>
              </div>

              <div class="warning">
                <p><strong>⚠️ Important:</strong></p>
                <ul>
                  <li>This link will expire in 1 hour</li>
                  <li>If you didn't request this, please ignore this email</li>
                  <li>Never share this link with anyone</li>
                </ul>
              </div>

              <p>If the button doesn't work, copy and paste this link into your browser:</p>
              <p style="word-break: break-all; color: #6b7280; font-size: 14px;">${resetLink}</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

We received a request to reset your password for your Bhumi Consultancy account.

Click the link below to reset your password:
${resetLink}

⚠️ Important:
- This link will expire in 1 hour
- If you didn't request this, please ignore this email
- Never share this link with anyone

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Password reset email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending password reset email:', error);
    return false;
  }
}

export async function sendPasswordChangedEmail(email: string, fullName: string): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Password Changed Successfully - Bhumi Consultancy',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #10b981; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .security-notice { background-color: #dcfce7; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✅ Password Changed</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>Your password has been successfully changed.</p>

              <div class="security-notice">
                <p><strong>🔒 Security Notice:</strong></p>
                <p>If you didn't make this change, please contact our support team immediately.</p>
              </div>

              <p>You can now log in to your account using your new password.</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

Your password has been successfully changed.

🔒 Security Notice:
If you didn't make this change, please contact our support team immediately.

You can now log in to your account using your new password.

Best regards,
Bhumi Consultancy Team
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Password changed email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending password changed email:', error);
    return false;
  }
}

async function sendEmail(email: string, subject: string, html: string): Promise<boolean> {
  try {
    const transport = getTransporter();
    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: subject,
      html: html,
    };
    const info = await transport.sendMail(mailOptions);
    console.log('✅ Email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending email:', error);
    return false;
  }
}


export async function sendTrainingCompletedEmail(
  email: string,
  participantName: string,
  trainingProgram: string
): Promise<boolean> {
  const subject = '🎓 Training Completed - Test Now Available';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #16a34a;">Training Completed! 🎉</h2>
      <p>Dear ${participantName},</p>
      <p>Congratulations! Your training has been marked as completed by the administrator.</p>
      <div style="background-color: #dcfce7; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <strong>Training Program:</strong> ${trainingProgram}<br>
        <strong>Status:</strong> Completed ✅
      </div>
      <p><strong>You can now take the certification test!</strong></p>
      <p>Log in to your participant dashboard to access the test.</p>
      <p>Best regards,<br>Bhumi Consultancy Team</p>
    </div>
  `;

  return sendEmail(email, subject, html);
}

export async function sendParticipantCredentialsEmail(
  email: string,
  fullName: string,
  username: string,
  password: string,
  trainingProgram: string
): Promise<boolean> {
  try {
    const transport = getTransporter();

    const mailOptions = {
      from: `"Bhumi Consultancy" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Your Participant Login Credentials - Bhumi Consultancy',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 5px 5px; }
            .credentials-box { background-color: white; border: 2px solid #2563eb; padding: 20px; margin: 20px 0; border-radius: 5px; }
            .credential-item { margin: 10px 0; }
            .credential-label { font-weight: bold; color: #6b7280; }
            .credential-value { font-size: 16px; color: #2563eb; font-weight: bold; }
            .warning-box { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎓 Welcome to Bhumi Consultancy!</h1>
            </div>
            <div class="content">
              <h2>Hello ${fullName},</h2>
              <p>Your participant account has been created by our admin team. You can now access your dashboard and start your training journey!</p>

              <div class="credentials-box">
                <h3 style="margin-top: 0; color: #2563eb;">Your Login Credentials</h3>
                <div class="credential-item">
                  <div class="credential-label">Training Program:</div>
                  <div class="credential-value">${trainingProgram}</div>
                </div>
                <div class="credential-item">
                  <div class="credential-label">Username:</div>
                  <div class="credential-value">${username}</div>
                </div>
                <div class="credential-item">
                  <div class="credential-label">Temporary Password:</div>
                  <div class="credential-value">${password}</div>
                </div>
              </div>

              <div class="warning-box">
                <strong>⚠️ Important Security Note:</strong><br>
                Please change your password after your first login for security purposes.
              </div>

              <p>To access your participant dashboard:</p>
              <ol>
                <li>Visit the participant login page</li>
                <li>Enter your username and password</li>
                <li>Access your training materials and tests</li>
              </ol>

              <p>If you have any questions or need assistance, please contact our support team.</p>

              <p>Best regards,<br>Bhumi Consultancy Team</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
              <p>For support, please contact us through our website.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
Hello ${fullName},

Your participant account has been created by our admin team. You can now access your dashboard and start your training journey!

YOUR LOGIN CREDENTIALS
----------------------
Training Program: ${trainingProgram}
Username: ${username}
Temporary Password: ${password}

⚠️ IMPORTANT SECURITY NOTE:
Please change your password after your first login for security purposes.

To access your participant dashboard:
1. Visit the participant login page
2. Enter your username and password
3. Access your training materials and tests

If you have any questions or need assistance, please contact our support team.

Best regards,
Bhumi Consultancy Team

---
This is an automated email. Please do not reply to this message.
For support, please contact us through our website.
      `
    };

    const info = await transport.sendMail(mailOptions);
    console.log('✅ Participant credentials email sent successfully! Message ID:', info.messageId);
    return true;
  } catch (error) {
    console.error('❌ Error sending participant credentials email:', error);
    return false;
  }
}

export function generateRandomPassword(): string {
  const length = 12;
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  const randomValues = randomBytes(length);
  let password = '';

  for (let i = 0; i < length; i++) {
    password += charset[randomValues[i] % charset.length];
  }

  return password;
}