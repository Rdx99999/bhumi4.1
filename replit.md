# Bhumi Consultancy Website

## Overview
A full-stack consultancy website for Bhumi Consultancy Services. It offers business consulting, training programs, and certificate verification. The application features a React frontend, an Express.js development server, and Cloudflare Workers for production deployment. Key capabilities include services showcase, training program management, a robust certificate verification system, participant status tracking, and integrated contact forms, all optimized for SEO. The project aims to provide a comprehensive digital platform for Bhumi Consultancy's operations.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React.js with TypeScript.
- **Styling**: Tailwind CSS with Shadcn/UI.
- **State Management**: TanStack Query.
- **Routing**: Wouter.
- **Forms**: React Hook Form with Zod validation.
- **Animation**: Framer Motion.
- **SEO**: React Helmet for dynamic meta tags.
- **Participant Dashboard**: Features a redesigned UI with admin-style sidebar navigation, new dedicated pages (My Programs, Certificates, Tests & Assessments, Learning Progress, Resources, Help & Support, Account Settings), and responsive design.

### Backend Architecture
- **Development**: Express.js server with TypeScript.
- **Production**: Cloudflare Workers for serverless deployment.
- **Database**: PostgreSQL with Drizzle ORM (development), Cloudflare D1 (SQLite) (production).
- **API Design**: RESTful endpoints with standardized JSON responses.
- **Authentication**: API key-based for admin operations.
- **Error Handling**: Centralized with Zod validation.

### Data Storage Solutions
- **Primary Database**: PostgreSQL (development) / Cloudflare D1 SQLite (production).
- **ORM**: Drizzle ORM.
- **Connection**: Neon serverless for PostgreSQL development.

### Authentication and Authorization
- **Admin Access**: API key-based authentication.
- **Participant Registration**: Two-step verification requiring admin approval. Auto-generated login credentials for admin-created participants via email.
- **Password Management**: Comprehensive forgot/reset password flow with secure token generation, strong password validation, and change password functionality in the participant dashboard.
- **Session Management**: Client-side storage for authentication state.

### Key Features Architecture
- **Services Management**: CRUD operations for consultancy services.
- **Training Programs**: Category-based program management with multi-enrollment support for participants.
- **Test Management**: Comprehensive system for creating, managing, and delivering tests with server-side scoring and secure test sessions.
- **Certificate System**: Verification by certificate ID and participant name with download functionality.
- **Participant Tracking**: Status checking and detailed progress tracking.
- **Contact System**: Form submissions with validation.
- **SEO System**: Dynamic sitemap generation and structured data.
- **Enrollment Workflow**: Three-stage process (Enrolled -> Completed -> Test Accessible) enforced server-side.
- **Payment Verification**: Offline/cash payment verification workflow for admins, triggering enrollment status updates.

## External Dependencies

### Third-party Services
- **Neon Database**: PostgreSQL serverless database.
- **Cloudflare Workers**: Serverless compute platform.
- **Cloudflare D1**: SQLite database service.
- **Email Service**: For sending participant credentials and password reset links.

### APIs and Integrations
- **Cloudflare Workers API**: Custom API endpoints.
- **Certificate Verification API**: Custom endpoints.
- **Contact Form API**: Message submission and management endpoints.

### Development Tools
- **Vite**: Build tool and development server.
- **TypeScript**: Type checking.
- **Drizzle Kit**: Database migrations.
- **ESBuild**: Fast bundling.

### UI Libraries
- **Radix UI**: Accessible component primitives.
- **Tailwind CSS**: Utility-first CSS framework.
- **Lucide React**: Icon library.
- **Framer Motion**: Animation library.