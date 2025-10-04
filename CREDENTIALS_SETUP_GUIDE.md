
# Credentials Setup Guide

This guide will help you set up all required credentials for the Bhumi Consultancy platform.

## 🚀 Quick Start

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Follow the sections below to fill in each credential

---

## 1️⃣ Cloudflare Worker API Code (REQUIRED)

**Purpose:** Admin authentication for API endpoints

**How to generate:**
```bash
openssl rand -base64 32
```

**Where to add:**
- `.env`: `CLOUDFLARE_WORKER_API_CODE=<generated-value>`
- `.env`: `API_CODE=<same-generated-value>`

**Security:** Keep this secret! Anyone with this code has admin access.

---

## 2️⃣ JWT Secret (REQUIRED)

**Purpose:** Signing JWT tokens for participant authentication

**How to generate:**
```bash
openssl rand -base64 32
```

**Where to add:**
- `.env`: `JWT_SECRET=<generated-value>`

---

## 3️⃣ Gmail SMTP (REQUIRED)

**Purpose:** Sending OTP verification and notification emails

### Step-by-step setup:

1. **Use a Gmail account** (create new one recommended for security)
   - Email: `noreply@yourdomain.com` or `notifications@yourdomain.com`

2. **Enable 2-Step Verification:**
   - Go to https://myaccount.google.com/security
   - Click "2-Step Verification"
   - Follow the setup process

3. **Generate App Password:**
   - Go to https://myaccount.google.com/apppasswords
   - Select app: "Mail"
   - Select device: "Other (Custom name)" → Enter "Bhumi Consultancy"
   - Click "Generate"
   - Copy the 16-character password (format: xxxx xxxx xxxx xxxx)

4. **Add to .env:**
   ```env
   GMAIL_USER=your-email@gmail.com
   GMAIL_APP_PASS=abcdabcdabcdabcd
   ```

**Note:** Remove spaces from app password when adding to .env

---

## 4️⃣ Stripe Payment Integration (REQUIRED)

**Purpose:** Processing online payments for training programs

### Step-by-step setup:

1. **Create Stripe Account:**
   - Go to https://dashboard.stripe.com/register
   - Complete business verification

2. **Get Test API Keys** (for development):
   - Go to https://dashboard.stripe.com/test/apikeys
   - Copy "Publishable key" (starts with `pk_test_`)
   - Copy "Secret key" (starts with `sk_test_`)

3. **Add to .env:**
   ```env
   VITE_STRIPE_PUBLIC_KEY=pk_test_xxxxxxxxxxxxx
   STRIPE_SECRET_KEY=sk_test_xxxxxxxxxxxxx
   ```

4. **Set up Webhook (for local testing):**
   
   Install Stripe CLI:
   ```bash
   npm install -g stripe
   stripe login
   ```
   
   Forward webhooks to local server:
   ```bash
   stripe listen --forward-to localhost:5000/api/stripe/webhook
   ```
   
   Copy the webhook signing secret (starts with `whsec_`)
   
   Add to .env:
   ```env
   STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxxxxxxx
   ```

5. **For Production:**
   - Switch to live API keys from https://dashboard.stripe.com/apikeys
   - Set up production webhook at https://dashboard.stripe.com/webhooks
   - Point to: `https://yourdomain.com/api/stripe/webhook`

---

## 5️⃣ Telegram Notifications (OPTIONAL)

**Purpose:** Real-time notifications for contact form submissions

### Step-by-step setup:

1. **Create Telegram Bot:**
   - Open Telegram app
   - Search for `@BotFather`
   - Send `/newbot`
   - Follow prompts to name your bot
   - Copy the token provided (format: `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

2. **Get Your Chat ID:**
   - Send any message to your bot
   - Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
   - Look for `"chat":{"id":123456789}`
   - Copy the chat ID number

3. **Add to .env:**
   ```env
   TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
   TELEGRAM_CHAT_ID=123456789
   ```

4. **Test:**
   - Restart your server
   - Visit: http://localhost:5000/api/test-telegram
   - You should receive a test message in Telegram

---

## 6️⃣ Domain Configuration (REQUIRED)

**Purpose:** Configure your application domain for email links and redirects

### Setup:

Add to .env:
```env
# Your production domain
DOMAIN=https://bhumiconsultancy.in
VITE_DOMAIN=https://bhumiconsultancy.in

# Application URL (used in password reset emails, certificate links, etc.)
# For local development use: http://localhost:5000
# For production use your actual domain:
APP_URL=https://bhumiconsultancy.in
```

**Important:** 
- The `APP_URL` is used in password reset links sent via email
- For local testing, use `http://localhost:5000`
- For production, use your actual domain without trailing slash

---

## 7️⃣ Cloudflare Worker Deployment

### For Local Development:
```env
USE_LOCAL_WORKER=true
LOCAL_WORKER_URL=http://localhost:8000
```

### For Production:

1. **Deploy Worker:**
   ```bash
   cd cloudflare-worker
   wrangler deploy
   ```

2. **Copy the worker URL** (e.g., `https://bhumi-consultancy.your-subdomain.workers.dev`)

3. **Update .env:**
   ```env
   CLOUDFLARE_WORKER_URL=https://your-worker.workers.dev
   USE_LOCAL_WORKER=false
   ```

---

## 8️⃣ Session Secret (REQUIRED)

**Purpose:** Express session encryption

**How to generate:**
```bash
openssl rand -base64 32
```

**Where to add:**
```env
SESSION_SECRET=<generated-value>
```

---

## ✅ Verification Checklist

After setting up all credentials, verify each integration:

### Email Service:
```bash
# Should send OTP email successfully
curl -X POST http://localhost:5000/api/participants/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"Test1234!","fullName":"Test User","email":"your-test-email@gmail.com"}'
```

### Stripe Payment:
- Visit: http://localhost:5000/training-programs
- Try enrolling in a program
- Use test card: `4242 4242 4242 4242`

### Telegram:
- Visit: http://localhost:5000/api/test-telegram
- Check for message in Telegram

### Admin Access:
- Visit: http://localhost:5000/admin
- Enter your `CLOUDFLARE_WORKER_API_CODE`

---

## 🔒 Security Best Practices

1. **Never commit .env to git**
   - Already in .gitignore
   - Double-check before pushing

2. **Use different credentials for production**
   - Test Stripe keys for development
   - Live Stripe keys for production
   - Different JWT secrets

3. **Rotate secrets regularly**
   - Change passwords every 90 days
   - Update JWT secret quarterly

4. **Backup credentials securely**
   - Use password manager (1Password, LastPass)
   - Store in team vault for production

5. **Monitor for breaches**
   - Enable 2FA on all accounts
   - Use strong, unique passwords

---

## 🆘 Troubleshooting

### Email not sending:
- Check Gmail App Password is correct (no spaces)
- Verify 2-Step Verification is enabled
- Check Gmail security settings allow less secure apps

### Stripe webhook failing:
- Ensure Stripe CLI is running: `stripe listen`
- Check webhook secret matches
- Verify endpoint is accessible

### Telegram not working:
- Test bot token: https://api.telegram.org/bot<TOKEN>/getMe
- Verify chat ID is correct
- Check bot isn't blocked

---

## 📝 Notes

- All `VITE_*` prefixed variables are exposed to frontend
- Keep sensitive keys (STRIPE_SECRET_KEY, JWT_SECRET) server-side only
- Local development uses port 5000 (frontend + backend)
- Local Cloudflare Worker uses port 8000

---

## ✨ Next Steps

After completing setup:
1. Test participant registration
2. Test payment flow
3. Verify email notifications
4. Test admin panel access
5. Deploy to production
