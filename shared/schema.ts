import { pgTable, text, serial, integer, boolean, timestamp, jsonb, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  role: text("role").default("user").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
});

// Service schema
export const services = pgTable("services", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  icon: text("icon").notNull(),
  features: jsonb("features").notNull(),
});

export const insertServiceSchema = createInsertSchema(services).pick({
  title: true,
  description: true,
  icon: true,
  features: true,
});

// Training Program schema
export const trainingPrograms = pgTable("training_programs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(), // SEO-friendly URL slug
  description: text("description").notNull(),
  category: text("category").notNull(),
  duration: text("duration").notNull(),
  price: integer("price").notNull(), // Keep for backward compatibility (will be online_price)
  online_price: integer("online_price"),
  offline_price: integer("offline_price"),
  delivery_mode: text("delivery_mode").default("both").notNull(), // 'online', 'offline', 'both'
  image_path: text("image_path"),
});

export const insertTrainingProgramSchema = createInsertSchema(trainingPrograms).pick({
  title: true,
  slug: true,
  description: true,
  category: true,
  duration: true,
  price: true,
  online_price: true,
  offline_price: true,
  delivery_mode: true,
  image_path: true,
});

// Participant schema
export const participants = pgTable("participants", {
  id: serial("id").primaryKey(),
  participantId: text("participant_id").notNull().unique(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  username: text("username"),
  password: text("password"),
  trainingProgramId: integer("training_program_id"),
  enrollmentDate: timestamp("enrollment_date"),
  status: text("status").default("active").notNull(),
  participantType: text("participant_type").default("registered").notNull(),
  otp: text("otp"),
  otpExpiry: timestamp("otp_expiry"),
  emailVerified: boolean("email_verified").default(false).notNull(),
  resetPasswordToken: text("reset_password_token"),
  resetPasswordExpiry: timestamp("reset_password_expiry"),
});

export const insertParticipantSchema = createInsertSchema(participants).pick({
  participantId: true,
  fullName: true,
  email: true,
  phone: true,
  username: true,
  password: true,
  trainingProgramId: true,
  enrollmentDate: true,
  status: true,
  participantType: true,
  otp: true,
  otpExpiry: true,
  emailVerified: true,
});

// Certificate schema
export const certificates = pgTable("certificates", {
  id: serial("id").primaryKey(),
  certificateId: text("certificate_id").notNull().unique(),
  participantId: integer("participant_id").notNull(),
  trainingProgramId: integer("training_program_id").notNull(),
  issueDate: timestamp("issue_date").notNull(),
  expiryDate: timestamp("expiry_date"),
  certificatePath: text("certificate_path"),
});

export const insertCertificateSchema = createInsertSchema(certificates).pick({
  certificateId: true,
  participantId: true,
  trainingProgramId: true,
  issueDate: true,
  expiryDate: true,
  certificatePath: true,
});

// Contact schema
export const contacts = pgTable("contacts", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull(),
  status: text("status").default("pending").notNull(),
});

export const insertContactSchema = createInsertSchema(contacts).pick({
  fullName: true,
  email: true,
  phone: true,
  subject: true,
  message: true,
  createdAt: true,
  status: true,
});

// Payment schema
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
  participantEmail: text("participant_email").notNull(),
  trainingProgramId: integer("training_program_id").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").default("inr").notNull(),
  status: text("status").default("pending").notNull(),
  paymentMethod: text("payment_method").default("online").notNull(), // 'online' or 'offline'
  deliveryMode: text("delivery_mode").notNull(),
  adminVerified: boolean("admin_verified").default(false).notNull(),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at"),
  transactionReference: text("transaction_reference"), // For offline payments
  paymentNotes: text("payment_notes"), // Admin notes for verification
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPaymentSchema = createInsertSchema(payments).pick({
  stripePaymentIntentId: true,
  participantEmail: true,
  trainingProgramId: true,
  amount: true,
  currency: true,
  status: true,
  paymentMethod: true,
  deliveryMode: true,
  adminVerified: true,
  verifiedBy: true,
  verifiedAt: true,
  transactionReference: true,
  paymentNotes: true,
});

// Enrollment schema
export const enrollments = pgTable("enrollments", {
  id: serial("id").primaryKey(),
  participantId: integer("participant_id").notNull(),
  trainingProgramId: integer("training_program_id").notNull(),
  paymentId: integer("payment_id"),
  enrollmentStatus: text("enrollment_status").default("pending").notNull(),
  paymentStatus: text("payment_status").default("pending").notNull(),
  testCompleted: boolean("test_completed").default(false).notNull(),
  testScore: integer("test_score"),
  certificateIssued: boolean("certificate_issued").default(false).notNull(),
  deliveryMode: text("delivery_mode").notNull(),
  enrolledAt: timestamp("enrolled_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertEnrollmentSchema = createInsertSchema(enrollments).pick({
  participantId: true,
  trainingProgramId: true,
  paymentId: true,
  enrollmentStatus: true,
  paymentStatus: true,
  testCompleted: true,
  testScore: true,
  certificateIssued: true,
  deliveryMode: true,
});

// Test Submission schema
export const testSubmissions = pgTable("test_submissions", {
  id: serial("id").primaryKey(),
  participantId: integer("participant_id").notNull(),
  testId: integer("test_id").notNull(),
  enrollmentId: integer("enrollment_id").notNull(),
  answers: jsonb("answers").notNull(),
  score: integer("score").notNull(),
  totalPoints: integer("total_points").notNull(),
  passed: boolean("passed").notNull(),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
}, (table) => ({
  uniqueSubmission: unique("unique_test_submission").on(table.enrollmentId, table.testId, table.participantId)
}));

export const insertTestSubmissionSchema = createInsertSchema(testSubmissions).pick({
  participantId: true,
  testId: true,
  enrollmentId: true,
  answers: true,
  score: true,
  totalPoints: true,
  passed: true,
});

// Test Session schema - for tracking active test-taking sessions
export const testSessions = pgTable("test_sessions", {
  id: serial("id").primaryKey(),
  sessionToken: text("session_token").notNull().unique(), // UUID for security
  participantId: integer("participant_id").notNull(),
  testId: integer("test_id").notNull(),
  enrollmentId: integer("enrollment_id").notNull(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(), // Based on test time limit
  completedAt: timestamp("completed_at"),
  status: text("status").notNull().default("active"), // active, completed, expired, abandoned
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
}, (table) => ({
  uniqueActiveSession: unique("unique_active_test_session").on(table.participantId, table.testId, table.enrollmentId)
}));

export const insertTestSessionSchema = createInsertSchema(testSessions).pick({
  sessionToken: true,
  participantId: true,
  testId: true,
  enrollmentId: true,
  expiresAt: true,
  status: true,
  ipAddress: true,
  userAgent: true,
});

// Test schema
export const tests = pgTable("tests", {
  id: serial("id").primaryKey(),
  trainingProgramId: integer("training_program_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  passingScore: integer("passing_score").notNull().default(70),
  timeLimitMinutes: integer("time_limit_minutes"),
  isPublished: boolean("is_published").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertTestSchema = createInsertSchema(tests).pick({
  trainingProgramId: true,
  title: true,
  description: true,
  passingScore: true,
  timeLimitMinutes: true,
  isPublished: true,
});

// Test Question schema
export const testQuestions = pgTable("test_questions", {
  id: serial("id").primaryKey(),
  testId: integer("test_id").notNull(),
  questionText: text("question_text").notNull(),
  questionType: text("question_type").notNull(),
  options: jsonb("options"),
  correctAnswer: text("correct_answer"),
  points: integer("points").notNull().default(1),
  displayOrder: integer("display_order").notNull().default(0),
});

export const insertTestQuestionSchema = createInsertSchema(testQuestions).pick({
  testId: true,
  questionText: true,
  questionType: true,
  options: true,
  correctAnswer: true,
  points: true,
  displayOrder: true,
});

// Define types from schemas
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertService = z.infer<typeof insertServiceSchema>;
export type Service = typeof services.$inferSelect;

export type InsertTrainingProgram = z.infer<typeof insertTrainingProgramSchema>;
export type TrainingProgram = typeof trainingPrograms.$inferSelect;

export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type Participant = typeof participants.$inferSelect;

export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type Certificate = typeof certificates.$inferSelect;

export type InsertContact = z.infer<typeof insertContactSchema>;
export type Contact = typeof contacts.$inferSelect;

export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

export type InsertEnrollment = z.infer<typeof insertEnrollmentSchema>;
export type Enrollment = typeof enrollments.$inferSelect;

// Enrollment status update schema
export const enrollmentStatusSchema = z.object({
  enrollmentStatus: z.enum(['pending', 'enrolled', 'completed', 'cancelled']),
});

export type EnrollmentStatus = z.infer<typeof enrollmentStatusSchema>;

export type InsertTestSubmission = z.infer<typeof insertTestSubmissionSchema>;
export type TestSubmission = typeof testSubmissions.$inferSelect;

export type InsertTestSession = z.infer<typeof insertTestSessionSchema>;
export type TestSession = typeof testSessions.$inferSelect;

export type InsertTest = z.infer<typeof insertTestSchema>;
export type Test = typeof tests.$inferSelect;

export type InsertTestQuestion = z.infer<typeof insertTestQuestionSchema>;
export type TestQuestion = typeof testQuestions.$inferSelect;

// Certificate verification schema
export const certificateVerificationSchema = z.object({
  certificateId: z.string().min(1, "Certificate ID is required"),
  participantName: z.string().min(1, "Participant name is required"),
});

export type CertificateVerification = z.infer<typeof certificateVerificationSchema>;

// Status check schema
export const statusCheckSchema = z.object({
  participantId: z.string().min(1, "Participant ID is required"),
  email: z.string().email("Invalid email address"),
});

export type StatusCheck = z.infer<typeof statusCheckSchema>;

// Contact form schema
export const contactFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  subject: z.string().min(1, "Subject is required"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});

export type ContactForm = z.infer<typeof contactFormSchema>;

// Test validation schemas
export const testCreateSchema = z.object({
  trainingProgramId: z.number().int().positive("Training program ID is required"),
  title: z.string().min(1, "Title is required").max(200, "Title too long"),
  description: z.string().optional(),
  passingScore: z.number().int().min(0, "Passing score must be at least 0").max(100, "Passing score cannot exceed 100").default(70),
  timeLimitMinutes: z.number().int().positive("Time limit must be positive").optional(),
  isPublished: z.boolean().default(false),
});

export const testUpdateSchema = testCreateSchema.partial().omit({ trainingProgramId: true });

const testQuestionBaseSchema = z.object({
  testId: z.number().int().positive("Test ID is required"),
  questionText: z.string().min(1, "Question text is required"),
  questionType: z.enum(['multiple_choice', 'true_false', 'short_answer'], {
    errorMap: () => ({ message: "Invalid question type" }),
  }),
  options: z.array(z.string()).optional(),
  correctAnswer: z.string().optional(),
  points: z.number().int().positive("Points must be positive").default(1),
  displayOrder: z.number().int().min(0, "Display order must be non-negative").default(0),
});

export const testQuestionCreateSchema = testQuestionBaseSchema.refine(
  (data) => {
    if (data.questionType === 'multiple_choice') {
      return data.options && data.options.length >= 2 && data.options.length <= 6;
    }
    return true;
  },
  {
    message: "Multiple choice questions must have between 2 and 6 options",
  }
);

export const testQuestionUpdateSchema = testQuestionBaseSchema.partial().omit({ testId: true });

export type TestCreate = z.infer<typeof testCreateSchema>;
export type TestUpdate = z.infer<typeof testUpdateSchema>;
export type TestQuestionCreate = z.infer<typeof testQuestionCreateSchema>;
export type TestQuestionUpdate = z.infer<typeof testQuestionUpdateSchema>;

// Participant authentication schemas
export const participantRegisterSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters").max(50, "Username too long"),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
});

export const participantLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const participantOtpVerifySchema = z.object({
  email: z.string().email("Invalid email address"),
  otp: z.string().length(8, "OTP must be 8 digits"),
});

export const participantResendOtpSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
});

export type ParticipantRegister = z.infer<typeof participantRegisterSchema>;
export type ParticipantLogin = z.infer<typeof participantLoginSchema>;
export type ParticipantOtpVerify = z.infer<typeof participantOtpVerifySchema>;
export type ParticipantResendOtp = z.infer<typeof participantResendOtpSchema>;
export type ForgotPassword = z.infer<typeof forgotPasswordSchema>;
export type ResetPassword = z.infer<typeof resetPasswordSchema>;
export type ChangePassword = z.infer<typeof changePasswordSchema>;
