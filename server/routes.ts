import dotenv from "dotenv";
import type { Express, Request, Response, NextFunction } from "express";

dotenv.config();
dotenv.config({ path: '.env.local', override: true });
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  insertServiceSchema,
  insertTrainingProgramSchema,
  insertParticipantSchema,
  insertCertificateSchema,
  contactFormSchema,
  certificateVerificationSchema,
  statusCheckSchema,
  participantOtpVerifySchema,
  participantResendOtpSchema,
  participantRegisterSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
} from "@shared/schema";
import { ZodError } from "zod";
import { fromZodError } from "zod-validation-error";
import fetch from "node-fetch";
import { SitemapStream, streamToPromise } from "sitemap";
import { createGzip } from "zlib";
import { sendContactNotification } from "./telegram-notifications";
import { generateOTP, getOTPExpiry, sendOTPEmail, sendWelcomeEmail, sendPaymentApprovalEmail, sendPaymentRejectionEmail, generateResetToken, getResetTokenExpiry, sendPasswordResetEmail, sendPasswordChangedEmail } from "./email-service";
import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required environment variable: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-09-30.clover",
});

// Determine which Cloudflare Worker URL to use based on environment
const USE_LOCAL_WORKER = process.env.USE_LOCAL_WORKER === 'true';
const LOCAL_WORKER_URL = process.env.LOCAL_WORKER_URL || "http://localhost:8787";
const PRODUCTION_WORKER_URL = process.env.CLOUDFLARE_WORKER_URL || "https://apiv2.bhumiconsultancy120.workers.dev";
const CLOUDFLARE_WORKER_URL = USE_LOCAL_WORKER ? LOCAL_WORKER_URL : PRODUCTION_WORKER_URL;

// Log which backend is being used
console.log(`🔧 Backend Mode: ${USE_LOCAL_WORKER ? 'LOCAL DEVELOPMENT' : 'PRODUCTION'}`);
console.log(`📡 Using Cloudflare Worker at: ${CLOUDFLARE_WORKER_URL}`);

// Site domain for sitemap
const DOMAIN = process.env.DOMAIN || "https://bhumiconsultancy.in";

// Helper function to get the Cloudflare Worker URL
function getCloudflareWorkerUrl(): string {
  return CLOUDFLARE_WORKER_URL;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // API route prefix
  const apiPrefix = "/api";

  // Health check endpoint for ping service
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  });

  // Error handler middleware
  const handleError = (err: unknown, res: Response) => {
    console.error("API Error:", err);

    if (err instanceof ZodError) {
      const validationError = fromZodError(err);
      return res.status(400).json({
        success: false,
        error: validationError.message
      });
    }

    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : "Unknown error occurred"
    });
  };

  // Add a middleware to set proper caching headers for assets
  app.use((req, res, next) => {
    // Only handle specific static assets that should be cached
    if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)) {
      res.setHeader('Cache-Control', 'public, max-age=86400'); // 1 day
    }
    next();
  });

  // GET services
  app.get(`${apiPrefix}/services`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, '/api/services');
  });

  // GET single service
  app.get(`${apiPrefix}/services/:id`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, `/api/services/${req.params.id}`);
  });

  // GET training programs
  app.get(`${apiPrefix}/training-programs`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, '/api/training-programs');
  });

  // GET single training program
  app.get(`${apiPrefix}/training-programs/:id`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, `/api/training-programs/${req.params.id}`);
  });

  // POST verify certificate
  app.post(`${apiPrefix}/verify-certificate`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, '/api/verify-certificate');
  });

  // POST check participant status
  app.post(`${apiPrefix}/check-status`, (req: Request, res: Response) => {
    // Always proxy to Cloudflare Worker API
    proxyToCloudflareWorker(req, res, '/api/check-status');
  });

  // POST contact form with Telegram notification
  app.post(`${apiPrefix}/contact`, async (req: Request, res: Response) => {
    try {
      // Validate the contact form data
      const validatedData = contactFormSchema.parse(req.body);

      // First, save to database via Cloudflare Worker
      const response = await fetch(`${CLOUDFLARE_WORKER_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validatedData)
      });

      const data = await response.json() as any;

      // If successful, send Telegram notification immediately
      if (response.ok && data.success) {
        // Send notification in the background (don't wait for it)
        sendContactNotification({
          name: validatedData.name,
          email: validatedData.email,
          phone: validatedData.phone,
          subject: validatedData.subject,
          message: validatedData.message
        }).catch(error => {
          console.error('Failed to send Telegram notification:', error);
        });

        console.log(`📬 New contact from ${validatedData.name} (${validatedData.email}) - Telegram notification sent`);
      }

      // Return the response to the client
      return res.status(response.status).json(data);
    } catch (error) {
      // If validation fails or other error, fall back to proxy BUT still try to send notification
      if (error instanceof ZodError) {
        console.log('⚠️ Contact form validation failed, using proxy method');
      } else {
        console.error('Contact form error, falling back to proxy:', error);
      }

      // Proxy to Cloudflare Worker with notification wrapper
      await proxyToCloudflareWorkerWithNotification(req, res, '/api/contact');
    }
  });

  // Test endpoint for Telegram notifications
  app.get(`${apiPrefix}/test-telegram`, async (req: Request, res: Response) => {
    try {
      const { testTelegramBot } = await import('./telegram-notifications');
      const result = await testTelegramBot();
      res.json(result);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Telegram bot status endpoint
  app.get(`${apiPrefix}/telegram-status`, async (req: Request, res: Response) => {
    try {
      const { getTelegramBotStatus } = await import('./telegram-notifications');
      const status = getTelegramBotStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Special proxy function for contact forms that also sends Telegram notifications
  async function proxyToCloudflareWorkerWithNotification(req: Request, res: Response, endpoint: string) {
    try {
      // Add cache busting parameter to avoid stale data
      const cacheBuster = `_t=${Date.now()}`;
      const urlWithCacheBuster = endpoint.includes('?')
        ? `${endpoint}&${cacheBuster}`
        : `${endpoint}?${cacheBuster}`;

      // Get the method and body
      const method = req.method;
      const requestInit: any = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': req.get('User-Agent') || 'Express-Proxy/1.0'
        }
      };

      // Add body for POST/PUT requests
      if (method === 'POST' || method === 'PUT') {
        requestInit.body = JSON.stringify(req.body);
      }

      // Make request to Cloudflare Worker
      const response = await fetch(`${CLOUDFLARE_WORKER_URL}${urlWithCacheBuster}`, requestInit);
      const data = await response.json() as any;

      // If the contact was successfully saved, send Telegram notification
      if (response.ok && data.success && endpoint === '/api/contact') {
        const contactData = req.body;
        if (contactData && contactData.name && contactData.email) {
          // Send notification in the background (don't wait for it)
          sendContactNotification({
            name: contactData.name || 'Unknown',
            email: contactData.email || 'unknown@email.com',
            phone: contactData.phone,
            subject: contactData.subject || 'Contact Form',
            message: contactData.message || ''
          }).catch(error => {
            console.error('Failed to send Telegram notification for proxied contact:', error);
          });

          console.log(`📬 New contact from ${contactData.name} (${contactData.email}) - Telegram notification sent (via proxy)`);
        }
      }

      // Set appropriate headers and return response
      res.status(response.status);
      res.set('Content-Type', response.headers.get('Content-Type') || 'application/json');
      res.json(data);

    } catch (error) {
      console.error('Error proxying to Cloudflare Worker:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // Cloudflare Worker Proxy
  // Helper function to proxy requests to Cloudflare Worker
  async function proxyToCloudflareWorker(req: Request, res: Response, endpoint: string) {
    try {
      // Add cache busting parameter to avoid stale data
      const cacheBuster = `_t=${Date.now()}`;
      const urlWithCacheBuster = endpoint.includes('?')
        ? `${endpoint}&${cacheBuster}`
        : `${endpoint}?${cacheBuster}`;

      const url = `${CLOUDFLARE_WORKER_URL}${urlWithCacheBuster}`;

      // Set up headers for the proxy request
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      // Add authentication header if in request
      if (req.headers['x-api-code']) {
        headers['X-API-Code'] = req.headers['x-api-code'] as string;
      }

      // Forward cookies from client to Cloudflare Worker (for authentication)
      if (req.headers.cookie) {
        headers['Cookie'] = req.headers.cookie as string;
      }

      // Forward CSRF token header if present
      if (req.headers['x-csrf-token']) {
        headers['X-CSRF-Token'] = req.headers['x-csrf-token'] as string;
      }

      // Make the request to Cloudflare Worker
      const response = await fetch(url, {
        method: req.method,
        headers,
        body: ['POST', 'PUT', 'PATCH'].includes(req.method) ? JSON.stringify(req.body) : undefined
      });

      // Check if response is JSON before parsing
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        console.error('Non-JSON response from worker:', {
          url,
          status: response.status,
          contentType,
          method: req.method,
          endpoint
        });
        const text = await response.text();
        console.error('Response body (first 500 chars):', text.substring(0, 500));
        
        // Try to extract error message from HTML if present
        let errorMessage = 'Invalid response from backend API';
        if (text.includes('<!DOCTYPE html>')) {
          // It's an HTML error page - try to extract useful info
          const titleMatch = text.match(/<title>(.*?)<\/title>/i);
          if (titleMatch) {
            errorMessage = `Backend error: ${titleMatch[1]}`;
          }
        }
        
        return res.status(502).json({
          success: false,
          error: errorMessage,
          details: 'The backend returned an HTML error page instead of JSON'
        });
      }

      // Get the response data
      const data = await response.json();

      // Forward ALL Set-Cookie headers from worker response to client
      const setCookieHeaders: string[] = [];
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') {
          setCookieHeaders.push(value);
        }
      });

      if (setCookieHeaders.length > 0) {
        res.setHeader('Set-Cookie', setCookieHeaders);
      }

      // Log successful proxy for debugging
      console.log(`Proxied ${req.method} ${endpoint} -> ${response.status}`);

      // Return the response with the same status code
      return res.status(response.status).json(data);
    } catch (error) {
      console.error('Error proxying to Cloudflare Worker:', {
        endpoint,
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined
      });
      return res.status(500).json({
        success: false,
        error: 'Failed to connect to Cloudflare Worker API',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  // CRUD operations for Services (via Cloudflare Worker)
  app.post(`${apiPrefix}/services/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/services/create');
  });

  app.put(`${apiPrefix}/services/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/services/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/services/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/services/${req.params.id}`);
  });

  // CRUD operations for Training Programs (via Cloudflare Worker)
  app.post(`${apiPrefix}/training-programs/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/training-programs/create');
  });

  app.put(`${apiPrefix}/training-programs/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/training-programs/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/training-programs/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/training-programs/${req.params.id}`);
  });

  // CRUD operations for Participants (via Cloudflare Worker)
  app.get(`${apiPrefix}/participants`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants');
  });

  app.get(`${apiPrefix}/participants/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/participants/${req.params.id}`);
  });

  app.post(`${apiPrefix}/participants/create`, async (req: Request, res: Response) => {
    try {
      // Send request to Cloudflare Worker
      const apiCode = Array.isArray(req.headers['x-api-code']) 
        ? req.headers['x-api-code'][0] 
        : (req.headers['x-api-code'] || '');
      
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': apiCode,
        },
        body: JSON.stringify(req.body),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success && data.data.credentials) {
        // Send credentials email
        console.log(`📧 Attempting to send credentials email to: ${req.body.email}`);
        const { sendParticipantCredentialsEmail } = await import('./email-service');
        const emailSent = await sendParticipantCredentialsEmail(
          req.body.email,
          req.body.fullName,
          data.data.credentials.username,
          data.data.credentials.temporaryPassword,
          data.data.credentials.trainingProgram
        );

        if (emailSent) {
          console.log(`✅ Credentials email sent successfully to: ${req.body.email}`);
        } else {
          console.error(`❌ Failed to send credentials email to: ${req.body.email}`);
        }
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      console.error('❌ Create participant error:', err);
      handleError(err, res);
    }
  });

  app.put(`${apiPrefix}/participants/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/participants/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/participants/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/participants/${req.params.id}`);
  });

  // Participant Registration (handled by Express server with email service)
  app.post(`${apiPrefix}/participants/register`, async (req: Request, res: Response) => {
    try {
      const validatedData = participantRegisterSchema.parse(req.body);

      // Generate OTP and expiry
      const otp = generateOTP();
      const otpExpiry = getOTPExpiry().toISOString();

      console.log(`🔑 Generated OTP: ${otp} for email: ${validatedData.email}`);

      // Add OTP data to the request body for Cloudflare Worker
      const dataWithOtp = {
        ...validatedData,
        otp,
        otpExpiry
      };

      // Send request to Cloudflare Worker
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dataWithOtp),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        console.log(`📧 Attempting to send OTP email to: ${validatedData.email}`);
        const emailSent = await sendOTPEmail(validatedData.email, validatedData.fullName, otp);

        if (emailSent) {
          console.log(`✅ OTP email sent successfully to: ${validatedData.email}`);
        } else {
          console.error(`❌ Failed to send OTP email to: ${validatedData.email}`);
        }

        // Return success even if email fails (user can resend)
        res.status(workerResponse.status).json(data);
      } else {
        console.error(`❌ Worker registration failed:`, data);
        res.status(workerResponse.status).json(data);
      }
    } catch (err) {
      console.error('❌ Registration error:', err);
      handleError(err, res);
    }
  });

  app.post(`${apiPrefix}/participants/login`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants/login');
  });

  // Participant session management endpoints
  app.get(`${apiPrefix}/participants/verify-session`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants/verify-session');
  });

  app.post(`${apiPrefix}/participants/refresh-token`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants/refresh-token');
  });

  app.post(`${apiPrefix}/participants/logout`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants/logout');
  });

  app.get(`${apiPrefix}/participants/me`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/participants/me');
  });

  // Participant Approval/Rejection (Admin only - via Cloudflare Worker)
  app.post(`${apiPrefix}/participants/:id/approve`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/participants/${req.params.id}/approve`);
  });

  app.post(`${apiPrefix}/participants/:id/reject`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/participants/${req.params.id}/reject`);
  });

  // OTP Verification endpoints (handled by Express server with email service)
  app.post(`${apiPrefix}/participants/verify-otp`, async (req: Request, res: Response) => {
    try {
      const validatedData = participantOtpVerifySchema.parse(req.body);

      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validatedData),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        await sendWelcomeEmail(validatedData.email, data.data.participant.full_name || data.data.participant.fullName);
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      handleError(err, res);
    }
  });

  // OTP Resend endpoint (handled by Express server with email service)
  app.post(`${apiPrefix}/participants/resend-otp`, async (req: Request, res: Response) => {
    try {
      const validatedData = participantResendOtpSchema.parse(req.body);

      // Generate new OTP and expiry
      const otp = generateOTP();
      const otpExpiry = getOTPExpiry().toISOString();

      console.log(`🔑 Generated new OTP: ${otp} for email: ${validatedData.email}`);

      // Add OTP data to the request body for Cloudflare Worker
      const dataWithOtp = {
        ...validatedData,
        otp,
        otpExpiry
      };

      // Send request to Cloudflare Worker to update the participant with new OTP
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/resend-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dataWithOtp),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        console.log(`📧 Attempting to resend OTP email to: ${validatedData.email}`);
        const emailSent = await sendOTPEmail(validatedData.email, data.data.participant.fullName, otp);

        if (emailSent) {
          console.log(`✅ OTP email resent successfully to: ${validatedData.email}`);
        } else {
          console.error(`❌ Failed to resend OTP email to: ${validatedData.email}`);
        }
      } else {
        console.error(`❌ Worker resend OTP failed:`, data);
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      console.error('❌ Resend OTP error:', err);
      handleError(err, res);
    }
  });

  // Password Reset - Forgot Password endpoint
  app.post(`${apiPrefix}/participants/forgot-password`, async (req: Request, res: Response) => {
    try {
      const validatedData = forgotPasswordSchema.parse(req.body);

      // Generate reset token and expiry
      const resetToken = generateResetToken();
      const resetExpiry = getResetTokenExpiry().toISOString();

      console.log(`🔑 Generated password reset token for email: ${validatedData.email}`);

      // Add reset token data to the request body for Cloudflare Worker
      const dataWithToken = {
        ...validatedData,
        resetPasswordToken: resetToken,
        resetPasswordExpiry: resetExpiry
      };

      // Send request to Cloudflare Worker to update the participant with reset token
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(dataWithToken),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        console.log(`📧 Attempting to send password reset email to: ${validatedData.email}`);
        const emailSent = await sendPasswordResetEmail(
          validatedData.email, 
          data.data.participant.full_name || data.data.participant.fullName, 
          resetToken
        );

        if (emailSent) {
          console.log(`✅ Password reset email sent successfully to: ${validatedData.email}`);
        } else {
          console.error(`❌ Failed to send password reset email to: ${validatedData.email}`);
        }
      } else {
        console.error(`❌ Worker forgot password failed:`, data);
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      console.error('❌ Forgot password error:', err);
      handleError(err, res);
    }
  });

  // Password Reset - Reset Password with token endpoint
  app.post(`${apiPrefix}/participants/reset-password`, async (req: Request, res: Response) => {
    try {
      const validatedData = resetPasswordSchema.parse(req.body);

      // Send request to Cloudflare Worker to reset password
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(validatedData),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        console.log(`✅ Password reset successful for participant`);
        // Send confirmation email
        await sendPasswordChangedEmail(
          data.data.participant.email, 
          data.data.participant.full_name || data.data.participant.fullName
        );
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      console.error('❌ Reset password error:', err);
      handleError(err, res);
    }
  });

  // Password Change - Change Password (authenticated) endpoint
  app.post(`${apiPrefix}/participants/change-password`, async (req: Request, res: Response) => {
    try {
      const validatedData = changePasswordSchema.parse(req.body);

      // Send request to Cloudflare Worker to change password
      const workerResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': req.headers.cookie || '',
        },
        body: JSON.stringify(validatedData),
      });

      const data = await workerResponse.json() as any;

      if (workerResponse.ok && data.success) {
        console.log(`✅ Password changed successful for participant`);
        // Send confirmation email
        await sendPasswordChangedEmail(
          data.data.participant.email, 
          data.data.participant.full_name || data.data.participant.fullName
        );
      }

      res.status(workerResponse.status).json(data);
    } catch (err) {
      console.error('❌ Change password error:', err);
      handleError(err, res);
    }
  });

  // Stripe Payment Integration
  app.post(`${apiPrefix}/create-payment-intent`, async (req: Request, res: Response) => {
    try {
      const { trainingProgramId, participantEmail, deliveryMode } = req.body;

      if (!trainingProgramId || !participantEmail || !deliveryMode) {
        return res.status(400).json({
          success: false,
          error: "Training program ID, participant email, and delivery mode are required"
        });
      }

      const programResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/training-programs/${trainingProgramId}`);
      const programData = await programResponse.json() as any;

      if (!programData.success || !programData.data) {
        return res.status(404).json({
          success: false,
          error: "Training program not found"
        });
      }

      const program = programData.data;
      const amount = deliveryMode === 'online' ? (program.online_price || program.price) : (program.offline_price || program.price);

      const paymentIntent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency: "inr",
        metadata: {
          trainingProgramId: trainingProgramId.toString(),
          participantEmail,
          deliveryMode,
        },
      });

      const paymentData = {
        stripePaymentIntentId: paymentIntent.id,
        participantEmail,
        trainingProgramId,
        amount,
        currency: 'inr',
        status: 'pending',
        deliveryMode,
      };

      const savePaymentResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData),
      });

      const savedPayment = await savePaymentResponse.json() as any;

      if (!savePaymentResponse.ok || !savedPayment.success) {
        return res.status(500).json({
          success: false,
          error: savedPayment.error || "Failed to save payment record"
        });
      }

      res.json({
        success: true,
        data: {
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
          payment: savedPayment.data
        }
      });
    } catch (error) {
      console.error('Payment Intent Error:', error);
      handleError(error, res);
    }
  });

  // Stripe webhook handler for automatic payment processing
  app.post(`${apiPrefix}/webhook`, async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];

    if (!sig) {
      return res.status(400).send('Missing Stripe signature');
    }

    if (!process.env.STRIPE_WEBHOOK_SECRET) {
      console.error('STRIPE_WEBHOOK_SECRET not configured');
      return res.status(500).send('Webhook secret not configured');
    }

    let event;

    try {
      // req.body is a raw Buffer due to express.raw() middleware
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle payment_intent.succeeded event
    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object;

      try {
        // Update payment status (worker now atomically updates enrollment too)
        const updatePaymentResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/update-status`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            stripePaymentIntentId: paymentIntent.id,
            status: 'succeeded'
          }),
        });

        const result = await updatePaymentResponse.json() as any;

        if (!result.success) {
          console.error('Failed to process payment webhook:', result.error);
        }
      } catch (error) {
        console.error('Webhook processing error:', error);
      }
    }

    res.json({ received: true });
  });

  app.post(`${apiPrefix}/verify-payment`, async (req: Request, res: Response) => {
    try {
      const { paymentIntentId } = req.body;

      if (!paymentIntentId) {
        return res.status(400).json({
          success: false,
          error: "Payment Intent ID is required"
        });
      }

      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

      const updatePaymentResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/update-status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stripePaymentIntentId: paymentIntentId,
          status: paymentIntent.status
        }),
      });

      const updatedPayment = await updatePaymentResponse.json() as any;

      if (!updatePaymentResponse.ok || !updatedPayment.success) {
        return res.status(500).json({
          success: false,
          error: updatedPayment.error || "Failed to update payment status"
        });
      }

      const paymentSuccess = paymentIntent.status === 'succeeded';

      // Update enrollment status if payment succeeded
      if (paymentSuccess && updatedPayment.data) {
        const enrollmentResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/enrollments?paymentId=${updatedPayment.data.id}`);
        const enrollments = await enrollmentResponse.json() as any;

        if (enrollmentResponse.ok && enrollments.success && enrollments.data.length > 0) {
          const enrollment = enrollments.data[0];

          await fetch(`${CLOUDFLARE_WORKER_URL}/api/enrollments/${enrollment.id}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'X-API-Code': process.env.CLOUDFLARE_WORKER_API_CODE || ''
            },
            body: JSON.stringify({
              enrollment_status: 'enrolled',
              payment_status: 'succeeded'
            })
          });
        }
      }

      res.json({
        success: paymentSuccess,
        data: {
          paymentIntent,
          payment: updatedPayment.data,
          paymentStatus: paymentIntent.status
        }
      });
    } catch (error) {
      console.error('Payment Verification Error:', error);
      handleError(error, res);
    }
  });

  // Payment endpoints (proxy to Cloudflare Worker)
  app.get(`${apiPrefix}/payments`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/payments');
  });

  app.post(`${apiPrefix}/payments/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/payments/create');
  });

  // Offline/Cash Payment Endpoints
  app.post(`${apiPrefix}/create-offline-payment`, async (req: Request, res: Response) => {
    try {
      const { trainingProgramId, participantEmail, deliveryMode, transactionReference } = req.body;

      if (!trainingProgramId || !participantEmail || !deliveryMode) {
        return res.status(400).json({
          success: false,
          error: "Training program ID, participant email, and delivery mode are required"
        });
      }

      const programResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/training-programs/${trainingProgramId}`);
      const programData = await programResponse.json() as any;

      if (!programData.success || !programData.data) {
        return res.status(404).json({
          success: false,
          error: "Training program not found"
        });
      }

      const program = programData.data;
      const amount = deliveryMode === 'online' ? (program.online_price || program.price) : (program.offline_price || program.price);

      const paymentData = {
        participantEmail,
        trainingProgramId,
        amount,
        currency: 'inr',
        status: 'pending',
        paymentMethod: 'offline',
        deliveryMode,
        transactionReference: transactionReference || null,
        adminVerified: false
      };

      const savePaymentResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paymentData),
      });

      const savedPayment = await savePaymentResponse.json() as any;

      if (!savePaymentResponse.ok || !savedPayment.success) {
        return res.status(500).json({
          success: false,
          error: savedPayment.error || "Failed to save payment record"
        });
      }

      res.json({
        success: true,
        data: {
          payment: savedPayment.data,
          message: "Offline payment record created. Awaiting admin verification."
        }
      });
    } catch (error) {
      console.error('Offline Payment Creation Error:', error);
      handleError(error, res);
    }
  });

  // Admin: Get pending offline payments
  app.get(`${apiPrefix}/payments/offline/pending`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/payments/offline/pending');
  });

  // Admin: Verify offline payment
  app.post(`${apiPrefix}/payments/:id/verify`, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { verifiedBy, paymentNotes } = req.body;

      // Call worker to verify payment (worker now atomically updates enrollment too)
      const verifyResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/${id}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': req.headers['x-api-code'] as string
        },
        body: JSON.stringify({
          verifiedBy,
          paymentNotes
        }),
      });

      const result = await verifyResponse.json() as any;

      if (!verifyResponse.ok || !result.success) {
        return res.status(verifyResponse.status).json(result);
      }

      // Send approval email notification to participant
      if (result.data) {
        const payment = result.data;

        // Get participant details
        const participantResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants?email=${payment.participant_email}`);
        const participants = await participantResponse.json() as any;

        // Get training program details
        const programResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/training-programs/${payment.training_program_id}`);
        const program = await programResponse.json() as any;

        if (participants.success && participants.data.length > 0 && program.success) {
          const participant = participants.data[0];
          await sendPaymentApprovalEmail(
            payment.participant_email,
            participant.full_name,
            program.data.title,
            payment.amount
          );
        }
      }

      res.status(verifyResponse.status).json(result);
    } catch (error) {
      console.error('Offline Payment Verification Error:', error);
      handleError(error, res);
    }
  });

  // Admin: Reject offline payment
  app.post(`${apiPrefix}/payments/:id/reject`, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { rejectedBy, paymentNotes } = req.body;

      // Call worker to reject payment (worker now atomically updates enrollment too)
      const rejectResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/payments/${id}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': req.headers['x-api-code'] as string
        },
        body: JSON.stringify({
          rejectedBy,
          paymentNotes
        }),
      });

      const result = await rejectResponse.json() as any;

      if (!rejectResponse.ok || !result.success) {
        return res.status(rejectResponse.status).json(result);
      }

      // Send rejection email notification to participant
      if (result.data) {
        const payment = result.data;

        // Get participant details
        const participantResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/participants?email=${payment.participant_email}`);
        const participants = await participantResponse.json() as any;

        // Get training program details
        const programResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/training-programs/${payment.training_program_id}`);
        const program = await programResponse.json() as any;

        if (participants.success && participants.data.length > 0 && program.success) {
          const participant = participants.data[0];
          await sendPaymentRejectionEmail(
            payment.participant_email,
            participant.full_name,
            program.data.title,
            payment.amount,
            paymentNotes || 'No reason specified'
          );
        }
      }

      res.status(rejectResponse.status).json(result);
    } catch (error) {
      console.error('Offline Payment Rejection Error:', error);
      handleError(error, res);
    }
  });

  // Admin: Mark training as completed
  app.post(`${apiPrefix}/enrollments/:id/mark-completed`, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      // Update enrollment status to 'completed' via worker
      const updateResponse = await fetch(`${CLOUDFLARE_WORKER_URL}/api/enrollments/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': req.headers['x-api-code'] as string
        },
        body: JSON.stringify({
          enrollmentStatus: 'completed'
        }),
      });

      const result = await updateResponse.json() as any;

      if (!updateResponse.ok || !result.success) {
        return res.status(updateResponse.status).json(result);
      }

      // Send training completion email
      if (result.data) {
        const enrollment = result.data;
        try {
          const { sendTrainingCompletedEmail } = await import('./email-service');
          await sendTrainingCompletedEmail(
            enrollment.participant_email,
            enrollment.participant_name,
            enrollment.program_title
          );
        } catch (emailError) {
          console.error('Failed to send training completion email:', emailError);
          // Don't fail the request if email fails
        }
      }

      res.status(updateResponse.status).json({
        success: true,
        message: 'Training marked as completed. Participant can now take the test.',
        data: result.data
      });
    } catch (error) {
      console.error('Mark Training Completed Error:', error);
      handleError(error, res);
    }
  });

  // CRUD operations for Certificates (via Cloudflare Worker)
  app.get(`${apiPrefix}/certificates`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/certificates');
  });

  app.get(`${apiPrefix}/certificates/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/certificates/${req.params.id}`);
  });

  app.post(`${apiPrefix}/certificates/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/certificates/create');
  });

  app.put(`${apiPrefix}/certificates/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/certificates/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/certificates/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/certificates/${req.params.id}`);
  });

  // GET enrollments (added for completeness, though not directly requested)
  app.get(`${apiPrefix}/enrollments`, (req: Request, res: Response) => {
    // Log CSRF token status for debugging
    const csrfToken = req.headers['x-csrf-token'];
    console.log('Enrollment request - CSRF token present:', !!csrfToken);
    
    // Forward query parameters (e.g., participantId)
    const queryString = new URLSearchParams(req.query as any).toString();
    const endpoint = queryString ? `/api/enrollments?${queryString}` : '/api/enrollments';
    proxyToCloudflareWorker(req, res, endpoint);
  });

  // POST create enrollment - proxy to Cloudflare Worker
  app.post(`${apiPrefix}/enrollments/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/enrollments/create');
  });

  // PUT update enrollment - proxy to Cloudflare Worker
  app.put(`${apiPrefix}/enrollments/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/enrollments/${req.params.id}`);
  });

  // GET single enrollment - explicit route before general enrollments route
  app.get(`${apiPrefix}/enrollments/:id`, async (req: Request, res: Response) => {
    const { id } = req.params;
    const csrfToken = req.headers['x-csrf-token'];
    console.log(`Fetching enrollment ${id} - CSRF token present:`, !!csrfToken);

    try {
      await proxyToCloudflareWorker(req, res, `/api/enrollments/${id}`);
    } catch (error) {
      console.error(`Error fetching enrollment ${id}:`, error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch enrollment'
      });
    }
  });

  // Add PUT /api/enrollments/:id/status proxy route
  app.put(`${apiPrefix}/enrollments/:id/status`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/enrollments/${req.params.id}/status`);
  });

  app.get(`${apiPrefix}/certificates/download/:certificateId`, async (req: Request, res: Response) => {
    try {
      // Simply proxy to worker which returns the admin-provided certificate URL
      proxyToCloudflareWorker(req, res, `/api/certificates/download/${req.params.certificateId}`);
    } catch (error) {
      console.error('Certificate download error:', error);
      handleError(error, res);
    }
  });

  // Contact management operations (via Cloudflare Worker)
  app.get(`${apiPrefix}/contacts`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/contacts');
  });

  app.get(`${apiPrefix}/contacts/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/contacts/${req.params.id}`);
  });

  app.put(`${apiPrefix}/contacts/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/contacts/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/contacts/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/contacts/${req.params.id}`);
  });

  // CRUD operations for Tests (via Cloudflare Worker)
  app.get(`${apiPrefix}/tests`, (req: Request, res: Response) => {
    const query = req.query.trainingProgramId ? `?trainingProgramId=${req.query.trainingProgramId}` : '';
    proxyToCloudflareWorker(req, res, `/api/tests${query}`);
  });

  app.get(`${apiPrefix}/tests/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/tests/${req.params.id}`);
  });

  app.post(`${apiPrefix}/tests/create`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/tests/create');
  });

  app.put(`${apiPrefix}/tests/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/tests/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/tests/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/tests/${req.params.id}`);
  });

  // CRUD operations for Test Questions (via Cloudflare Worker)
  app.get(`${apiPrefix}/tests/:testId/questions`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/tests/${req.params.testId}/questions`);
  });

  app.post(`${apiPrefix}/tests/:testId/questions`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/tests/${req.params.testId}/questions`);
  });

  app.put(`${apiPrefix}/test-questions/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/test-questions/${req.params.id}`);
  });

  app.delete(`${apiPrefix}/test-questions/:id`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/test-questions/${req.params.id}`);
  });

  // Test Submissions
  app.post(`${apiPrefix}/test-submissions/submit`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, '/api/test-submissions/submit');
  });

  // Test Sessions
  // Create test session - MUST be before the submit route
  app.post(`${apiPrefix}/test-sessions/create`, (req: Request, res: Response) => {
    console.log('Express: POST /api/test-sessions/create - proxying to worker');
    console.log('Request body:', req.body);
    proxyToCloudflareWorker(req, res, '/api/test-sessions/create');
  });

  // Special handling for test session submission (must use POST with session token in URL)
  app.post(`${apiPrefix}/test-sessions/:sessionToken/submit`, async (req: Request, res: Response) => {
    const cloudflareUrl = getCloudflareWorkerUrl();
    const sessionToken = req.params.sessionToken;
    const targetUrl = `${cloudflareUrl}/api/test-sessions/${sessionToken}/submit`;

    console.log(`Proxying test submission: POST ${req.originalUrl} -> ${targetUrl}`);

    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Code': req.headers['x-api-code'] as string || '',
          'X-CSRF-Token': req.headers['x-csrf-token'] as string || '',
          'Cookie': req.headers['cookie'] || '',
        },
        body: JSON.stringify(req.body),
      });

      const data = await response.json();
      console.log(`Test submission response: ${response.status}`, data);

      res.status(response.status).json(data);
    } catch (error) {
      console.error('Test submission proxy error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to submit test. Please try again.',
      });
    }
  });

  app.get(`${apiPrefix}/test-sessions/:token/time-remaining`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/test-sessions/${req.params.token}/time-remaining`);
  });

  app.get(`${apiPrefix}/test-sessions/:token`, (req: Request, res: Response) => {
    proxyToCloudflareWorker(req, res, `/api/test-sessions/${req.params.token}`);
  });

  // Cloudflare Worker Documentation
  app.get(`${apiPrefix}/demo/cloudflare-worker`, (_req: Request, res: Response) => {
    res.json({
      success: true,
      message: "This application is now connected to a live Cloudflare Worker API",
      worker: {
        url: CLOUDFLARE_WORKER_URL,
        authentication: {
          required: "For POST (create), PUT, PATCH and DELETE operations",
          header: "X-API-Code",
          value: process.env.API_CODE ? "[CONFIGURED]" : "[MISSING - API_CODE env variable required]"
        },
        endpoints: [
          // Services
          { path: "/api/services", method: "GET", description: "Get all services" },
          { path: "/api/services/create", method: "POST", description: "Create a new service (requires authentication)" },
          { path: "/api/services/:id", method: "PUT/PATCH", description: "Update a service (requires authentication)" },
          { path: "/api/services/:id", method: "DELETE", description: "Delete a service (requires authentication)" },

          // Training Programs
          { path: "/api/training-programs", method: "GET", description: "Get all training programs" },
          { path: "/api/training-programs/:id", method: "GET", description: "Get a specific training program by ID" },
          { path: "/api/training-programs/create", method: "POST", description: "Create a new training program (requires authentication)" },
          { path: "/api/training-programs/:id", method: "PUT/PATCH", description: "Update a training program (requires authentication)" },
          { path: "/api/training-programs/:id", method: "DELETE", description: "Delete a training program (requires authentication)" },

          // Participants
          { path: "/api/participants", method: "GET", description: "Get all participants (requires authentication)" },
          { path: "/api/participants/:id", method: "GET", description: "Get a specific participant by ID (requires authentication)" },
          { path: "/api/participants/create", method: "POST", description: "Create a new participant (requires authentication)" },
          { path: "/api/participants/:id", method: "PUT/PATCH", description: "Update a participant (requires authentication)" },
          { path: "/api/participants/:id", method: "DELETE", description: "Delete a participant (requires authentication)" },

          // Certificates
          { path: "/api/certificates", method: "GET", description: "Get all certificates (requires authentication)" },
          { path: "/api/certificates/:id", method: "GET", description: "Get a specific certificate by ID (requires authentication)" },
          { path: "/api/certificates/create", method: "POST", description: "Create a new certificate (requires authentication)" },
          { path: "/api/certificates/:id", method: "PUT/PATCH", description: "Update a certificate (requires authentication)" },
          { path: "/api/certificates/:id", method: "DELETE", description: "Delete a certificate (requires authentication)" },
          { path: "/api/certificates/download/:certificateId", method: "GET", description: "Get download URL for a certificate (public access, no authentication required)" },

          // Verification & Status
          { path: "/api/verify-certificate", method: "POST", description: "Verify a certificate's authenticity" },
          { path: "/api/check-status", method: "POST", description: "Check a participant's training status" },

          // Contacts
          { path: "/api/contacts", method: "GET", description: "Get all contact submissions (requires authentication)" },
          { path: "/api/contacts/:id", method: "PUT", description: "Update contact status (requires authentication)" },
          { path: "/api/contact", method: "POST", description: "Submit a contact form" }
        ]
      }
    });
  });

  // Dynamic sitemap generation with cache invalidation
  let sitemap: Buffer | null = null;
  let sitemapLastGenerated: number = 0;
  const SITEMAP_CACHE_DURATION = 3600000; // 1 hour in milliseconds

  // Helper function to fetch live data from Cloudflare Worker
  async function fetchLiveData() {
    try {
      const [servicesRes, trainingProgramsRes] = await Promise.all([
        fetch(`${CLOUDFLARE_WORKER_URL}/api/services`),
        fetch(`${CLOUDFLARE_WORKER_URL}/api/training-programs`)
      ]);

      const servicesData = await servicesRes.json() as any;
      const trainingProgramsData = await trainingProgramsRes.json() as any;

      return {
        services: servicesData.success ? servicesData.data : [],
        trainingPrograms: trainingProgramsData.success ? trainingProgramsData.data : []
      };
    } catch (error) {
      console.warn('Failed to fetch live data for sitemap, using fallback:', error);
      // Fallback to local storage if API fails
      return {
        services: await storage.getAllServices(),
        trainingPrograms: await storage.getAllTrainingPrograms()
      };
    }
  }

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    res.header('Content-Type', 'application/xml');
    res.header('Content-Encoding', 'gzip');

    try {
      const now = Date.now();
      const cacheExpired = now - sitemapLastGenerated > SITEMAP_CACHE_DURATION;

      // Check for cache query parameter to force refresh
      const forceRefresh = req.query.refresh === 'true';

      if (sitemap && !cacheExpired && !forceRefresh) {
        // Return cached sitemap if available and not expired
        res.send(sitemap);
        return;
      }

      console.log('🗺️ Generating fresh sitemap with live data...');

      // Create a sitemap stream
      const smStream = new SitemapStream({ hostname: DOMAIN });
      const pipeline = smStream.pipe(createGzip());

      // Fetch live data from Cloudflare Worker
      const { services, trainingPrograms } = await fetchLiveData();

      console.log(`📊 Sitemap includes: ${services.length} services, ${trainingPrograms.length} training programs`);

      // Static routes with SEO priorities
      smStream.write({
        url: '/',
        changefreq: 'weekly',
        priority: 1.0,
        lastmod: new Date().toISOString().split('T')[0]
      });
      smStream.write({
        url: '/about',
        changefreq: 'monthly',
        priority: 0.8,
        lastmod: new Date().toISOString().split('T')[0]
      });
      smStream.write({
        url: '/training-programs',
        changefreq: 'weekly',
        priority: 0.9,
        lastmod: new Date().toISOString().split('T')[0]
      });
      smStream.write({
        url: '/contact',
        changefreq: 'monthly',
        priority: 0.7,
        lastmod: new Date().toISOString().split('T')[0]
      });
      smStream.write({
        url: '/verify-certificate',
        changefreq: 'monthly',
        priority: 0.6,
        lastmod: new Date().toISOString().split('T')[0]
      });

      // Dynamic routes for services
      services.forEach((service: any) => {
        smStream.write({
          url: `/services/${service.id}`,
          changefreq: 'monthly',
          priority: 0.7,
          lastmod: new Date().toISOString().split('T')[0]
        });
      });

      // Dynamic routes for training programs (high priority for SEO)
      trainingPrograms.forEach((program: any) => {
        smStream.write({
          url: `/training-programs/${program.id}`,
          changefreq: 'weekly', // More frequent updates for training programs
          priority: 0.8, // Higher priority for training content
          lastmod: new Date().toISOString().split('T')[0]
        });
      });

      // Add category-based training program pages if categories exist
      const uniqueCategories = Array.from(new Set(trainingPrograms.map((p: any) => p.category).filter(Boolean))) as string[];
      uniqueCategories.forEach((category: string) => {
        smStream.write({
          url: `/training-programs?category=${encodeURIComponent(category)}`,
          changefreq: 'weekly',
          priority: 0.6,
          lastmod: new Date().toISOString().split('T')[0]
        });
      });

      // End the stream
      smStream.end();

      // Store the sitemap in memory for caching
      const sitemapData = await streamToPromise(pipeline);
      sitemap = sitemapData;
      sitemapLastGenerated = now;

      console.log('✅ Sitemap generated successfully');

      // Send the sitemap to the client
      res.send(sitemap);
    } catch (error) {
      console.error('❌ Error generating sitemap:', error);
      res.status(500).send('Error generating sitemap');
    }
  });

  // Clear sitemap cache endpoint for admin use
  app.post(`${apiPrefix}/sitemap/refresh`, (req: Request, res: Response) => {
    sitemap = null;
    sitemapLastGenerated = 0;
    res.json({
      success: true,
      message: 'Sitemap cache cleared. Next request will generate fresh sitemap.'
    });
  });

  // Add a catch-all route to handle client-side routing
  // NOTE: This MUST be registered after all API routes
  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    // Skip API routes and static assets which already have handlers
    if (req.path.startsWith('/api/') || req.path.includes('.')) {
      return next();
    }

    // Log client-side route access for debugging
    console.log(`Client-side route accessed: ${req.path}`);

    // Let the Vite middleware handle it in development
    // It will serve index.html for client-side routes
    next();
  });

  const httpServer = createServer(app);
  return httpServer;
}