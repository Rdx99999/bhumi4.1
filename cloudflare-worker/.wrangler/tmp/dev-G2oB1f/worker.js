var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/bundle-GElwdN/checked-fetch.js
var urls = /* @__PURE__ */ new Set();
function checkURL(request, init) {
  const url = request instanceof URL ? request : new URL(
    (typeof request === "string" ? new Request(request, init) : request).url
  );
  if (url.port && url.port !== "443" && url.protocol === "https:") {
    if (!urls.has(url.toString())) {
      urls.add(url.toString());
      console.warn(
        `WARNING: known issue with \`fetch()\` requests to custom HTTPS ports in published Workers:
 - ${url.toString()} - the custom port will be ignored when the Worker is published using the \`wrangler deploy\` command.
`
      );
    }
  }
}
__name(checkURL, "checkURL");
globalThis.fetch = new Proxy(globalThis.fetch, {
  apply(target, thisArg, argArray) {
    const [request, init] = argArray;
    checkURL(request, init);
    return Reflect.apply(target, thisArg, argArray);
  }
});

// worker.js
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-API-Code"
    }
  });
}
__name(jsonResponse, "jsonResponse");
function errorResponse(message, status = 400) {
  return jsonResponse({ success: false, error: message }, status);
}
__name(errorResponse, "errorResponse");
function successResponse(data) {
  return jsonResponse({ success: true, data });
}
__name(successResponse, "successResponse");
function authenticateApiRequest(request, env) {
  const apiCode = request.headers.get("X-API-Code");
  const requiredApiCode = env.CLOUDFLARE_WORKER_API_CODE || env.API_CODE;
  if (!apiCode || !requiredApiCode || apiCode !== requiredApiCode) {
    return false;
  }
  return true;
}
__name(authenticateApiRequest, "authenticateApiRequest");
function checkAdminAuth(request, env) {
  if (authenticateApiRequest(request, env)) {
    return { authorized: true, message: "Authorized" };
  } else {
    return { authorized: false, message: "Authentication failed. Invalid or missing API code." };
  }
}
__name(checkAdminAuth, "checkAdminAuth");
function validateCertificateVerification(data) {
  if (!data || !data.certificateId || !data.participantName) {
    return false;
  }
  return true;
}
__name(validateCertificateVerification, "validateCertificateVerification");
function validateStatusCheck(data) {
  if (!data || !data.participantId && !data.email) {
    return false;
  }
  return true;
}
__name(validateStatusCheck, "validateStatusCheck");
function validateContactForm(data) {
  if (!data || !data.name || !data.email || !data.subject || !data.message) {
    return false;
  }
  return true;
}
__name(validateContactForm, "validateContactForm");
function validateParticipant(data) {
  if (!data || !data.participantId || !data.fullName || !data.email) {
    return false;
  }
  return true;
}
__name(validateParticipant, "validateParticipant");
function validateCertificate(data) {
  if (!data || !data.certificateId || !data.participantId || !data.trainingProgramId || !data.issueDate) {
    return false;
  }
  return true;
}
__name(validateCertificate, "validateCertificate");
function validateTest(data) {
  if (!data || !data.trainingProgramId || !data.title) {
    return false;
  }
  if (data.passingScore !== void 0 && (data.passingScore < 0 || data.passingScore > 100)) {
    return false;
  }
  if (data.timeLimitMinutes !== void 0 && data.timeLimitMinutes <= 0) {
    return false;
  }
  return true;
}
__name(validateTest, "validateTest");
function validateTestQuestion(data) {
  if (!data || !data.testId || !data.questionText || !data.questionType) {
    return false;
  }
  const validTypes = ["multiple_choice", "true_false", "short_answer"];
  if (!validTypes.includes(data.questionType)) {
    return false;
  }
  if (data.questionType === "multiple_choice") {
    if (!data.options || !Array.isArray(data.options) || data.options.length < 2 || data.options.length > 6) {
      return false;
    }
    if (data.correctAnswer === void 0 || data.correctAnswer === null) {
      return false;
    }
    const correctIndex = parseInt(data.correctAnswer);
    if (isNaN(correctIndex) || correctIndex < 0 || correctIndex >= data.options.length) {
      return false;
    }
  }
  if (data.questionType === "true_false") {
    if (data.correctAnswer === void 0 || data.correctAnswer === null) {
      return false;
    }
  }
  return true;
}
__name(validateTestQuestion, "validateTestQuestion");
function validateParticipantRegister(data) {
  if (!data || !data.username || !data.password || !data.fullName || !data.email) {
    return false;
  }
  if (data.username.length < 3 || data.username.length > 50) {
    return false;
  }
  if (data.password.length < 8) {
    return false;
  }
  if (!data.otp || !data.otpExpiry) {
    return false;
  }
  return true;
}
__name(validateParticipantRegister, "validateParticipantRegister");
function validateParticipantLogin(data) {
  if (!data || !data.username || !data.password) {
    return false;
  }
  return true;
}
__name(validateParticipantLogin, "validateParticipantLogin");
async function hashPassword(password, salt = null) {
  const encoder = new TextEncoder();
  if (!salt) {
    const saltBuffer = crypto.getRandomValues(new Uint8Array(16));
    salt = Array.from(saltBuffer).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: 1e5,
      // 100k iterations
      hash: "SHA-256"
    },
    passwordKey,
    256
    // 256 bits
  );
  const hashArray = Array.from(new Uint8Array(derivedBits));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${salt}$${hashHex}`;
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, storedHash) {
  const [salt, hash] = storedHash.split("$");
  const newHash = await hashPassword(password, salt);
  return newHash === storedHash;
}
__name(verifyPassword, "verifyPassword");
function generateOTP() {
  return Math.floor(1e7 + Math.random() * 9e7).toString();
}
__name(generateOTP, "generateOTP");
async function checkOTPAttempts(env, email) {
  const attempts = await env.DB.prepare(
    `SELECT COUNT(*) as count FROM otp_verifications 
     WHERE email = ? AND created_at > datetime('now', '-1 hour')`
  ).bind(email).first();
  if (attempts && attempts.count >= 5) {
    throw new Error("Too many OTP verification attempts. Please request a new OTP.");
  }
}
__name(checkOTPAttempts, "checkOTPAttempts");
async function hashOTP(otp) {
  const encoder = new TextEncoder();
  const data = encoder.encode(otp);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hashOTP, "hashOTP");
async function checkOTPRateLimit(env, email) {
  const count = await env.DB.prepare(
    `SELECT COUNT(*) as count FROM otp_verifications 
     WHERE email = ? AND created_at > datetime('now', '-1 hour')`
  ).bind(email).first();
  if (count && count.count >= 3) {
    throw new Error("Too many OTP requests. Please try again in an hour.");
  }
}
__name(checkOTPRateLimit, "checkOTPRateLimit");
function generateSessionToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(generateSessionToken, "generateSessionToken");
function generateCSRFToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(generateCSRFToken, "generateCSRFToken");
function validateCSRFToken(request) {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) {
    console.log("CSRF validation failed: No cookie header present");
    return false;
  }
  const cookies = cookieHeader.split(";").reduce((acc, cookie) => {
    const [key, value] = cookie.trim().split("=");
    acc[key] = value;
    return acc;
  }, {});
  const cookieToken = cookies["csrf_token"];
  const headerToken = request.headers.get("X-CSRF-Token");
  const cookieStatus = cookieToken ? "present" : "missing";
  const headerStatus = headerToken ? "present" : "missing";
  const isMatch = cookieToken && headerToken && cookieToken === headerToken;
  console.log(`CSRF validation: cookie=${cookieStatus}, header=${headerStatus}, match=${isMatch}`);
  return cookieToken && headerToken && cookieToken === headerToken;
}
__name(validateCSRFToken, "validateCSRFToken");
function setCSRFCookie(response, token, isLocal = false) {
  const secureFlag = isLocal ? "" : " Secure;";
  const cookie = `csrf_token=${token};${secureFlag} SameSite=Strict; Path=/; Max-Age=86400`;
  const existingCookies = response.headers.get("Set-Cookie");
  if (existingCookies) {
    response.headers.append("Set-Cookie", cookie);
  } else {
    response.headers.set("Set-Cookie", cookie);
  }
  return response;
}
__name(setCSRFCookie, "setCSRFCookie");
async function generateJWT(payload, secret, expiresIn = 86400) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1e3);
  const jwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresIn
  };
  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const encodedPayload = btoa(JSON.stringify(jwtPayload)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const message = `${encodedHeader}.${encodedPayload}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  const encodedSignature = btoa(String.fromCharCode(...new Uint8Array(signature))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${message}.${encodedSignature}`;
}
__name(generateJWT, "generateJWT");
async function verifyJWT(token, secret) {
  try {
    const [encodedHeader, encodedPayload, encodedSignature] = token.split(".");
    if (!encodedHeader || !encodedPayload || !encodedSignature) {
      throw new Error("Invalid token format");
    }
    const message = `${encodedHeader}.${encodedPayload}`;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const signature = Uint8Array.from(
      atob(encodedSignature.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0)
    );
    const isValid = await crypto.subtle.verify("HMAC", key, signature, encoder.encode(message));
    if (!isValid) {
      throw new Error("Invalid signature");
    }
    const payload = JSON.parse(atob(encodedPayload.replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1e3)) {
      throw new Error("Token expired");
    }
    return payload;
  } catch (error) {
    throw new Error(`JWT verification failed: ${error.message}`);
  }
}
__name(verifyJWT, "verifyJWT");
function setAuthCookie(response, token, maxAge = 86400, isLocal = false) {
  const secureFlag = isLocal ? "" : " Secure;";
  const cookie = `auth_token=${token}; HttpOnly;${secureFlag} SameSite=Strict; Max-Age=${maxAge}; Path=/`;
  response.headers.set("Set-Cookie", cookie);
  return response;
}
__name(setAuthCookie, "setAuthCookie");
function clearAuthCookie(response, isLocal = false) {
  const secureFlag = isLocal ? "" : " Secure;";
  const cookie = `auth_token=; HttpOnly;${secureFlag} SameSite=Strict; Max-Age=0; Path=/`;
  response.headers.set("Set-Cookie", cookie);
  return response;
}
__name(clearAuthCookie, "clearAuthCookie");
async function verifyAuthToken(request, env) {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) {
    return null;
  }
  const cookies = cookieHeader.split(";").reduce((acc, cookie) => {
    const [key, value] = cookie.trim().split("=");
    acc[key] = value;
    return acc;
  }, {});
  const token = cookies["auth_token"];
  if (!token) {
    return null;
  }
  try {
    const secret = env.JWT_SECRET || env.CLOUDFLARE_WORKER_API_CODE || "default-secret";
    return await verifyJWT(token, secret);
  } catch (error) {
    return null;
  }
}
__name(verifyAuthToken, "verifyAuthToken");
async function createTestSession(env, participantId, testId, enrollmentId, programId, ipAddress, userAgent) {
  const existingSession = await env.DB.prepare(
    `SELECT id FROM test_sessions 
     WHERE participant_id = ? AND test_id = ? AND status = 'active'`
  ).bind(participantId, testId).first();
  if (existingSession) {
    throw new Error("You already have an active test session. Please complete or close it first.");
  }
  const test = await env.DB.prepare(
    "SELECT time_limit_minutes FROM tests WHERE id = ?"
  ).bind(testId).first();
  const sessionToken = generateSessionToken();
  const timeLimitMinutes = test?.time_limit_minutes || 60;
  const expiresAt = new Date(Date.now() + timeLimitMinutes * 6e4).toISOString();
  await env.DB.prepare(`
    INSERT INTO test_sessions (
      session_token, participant_id, test_id, enrollment_id,
      expires_at, status, ip_address, user_agent
    ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)
  `).bind(
    sessionToken,
    participantId,
    testId,
    enrollmentId,
    expiresAt,
    ipAddress,
    userAgent
  ).run();
  return { sessionToken, expiresAt };
}
__name(createTestSession, "createTestSession");
function generateParticipantId() {
  const currentYear = (/* @__PURE__ */ new Date()).getFullYear();
  const currentMonth = String((/* @__PURE__ */ new Date()).getMonth() + 1).padStart(2, "0");
  const randomNumber = String(Math.floor(Math.random() * 9e3) + 1e3);
  return `BHM${currentYear}${currentMonth}${randomNumber}`;
}
__name(generateParticipantId, "generateParticipantId");
function generateSlug(title) {
  if (!title) return "";
  return title.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
__name(generateSlug, "generateSlug");
async function handleGetServices(env) {
  try {
    const services = await env.DB.prepare(
      "SELECT * FROM services"
    ).all();
    const servicesWithParsedFeatures = services.results.map((service) => ({
      ...service,
      features: JSON.parse(service.features)
    }));
    return successResponse(servicesWithParsedFeatures);
  } catch (error) {
    return errorResponse(`Failed to fetch services: ${error.message}`);
  }
}
__name(handleGetServices, "handleGetServices");
async function handleGetService(env, id) {
  try {
    const service = await env.DB.prepare(
      "SELECT * FROM services WHERE id = ?"
    ).bind(id).first();
    if (!service) {
      return errorResponse("Service not found", 404);
    }
    service.features = JSON.parse(service.features);
    return successResponse(service);
  } catch (error) {
    return errorResponse(`Failed to fetch service: ${error.message}`);
  }
}
__name(handleGetService, "handleGetService");
async function handleGetTrainingPrograms(env) {
  try {
    const programs = await env.DB.prepare(
      "SELECT * FROM training_programs"
    ).all();
    return successResponse(programs.results);
  } catch (error) {
    return errorResponse(`Failed to fetch training programs: ${error.message}`);
  }
}
__name(handleGetTrainingPrograms, "handleGetTrainingPrograms");
async function handleGetTrainingProgram(env, identifier) {
  try {
    let program;
    if (/^\d+$/.test(identifier)) {
      program = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE id = ?"
      ).bind(parseInt(identifier)).first();
    } else {
      program = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE slug = ?"
      ).bind(identifier).first();
    }
    if (!program) {
      return errorResponse("Training program not found", 404);
    }
    return successResponse(program);
  } catch (error) {
    return errorResponse(`Failed to fetch training program: ${error.message}`);
  }
}
__name(handleGetTrainingProgram, "handleGetTrainingProgram");
async function handleVerifyCertificate(env, data) {
  try {
    if (!validateCertificateVerification(data)) {
      return errorResponse("Invalid certificate verification request", 400);
    }
    const query = `
      SELECT 
        c.certificate_id, c.issue_date, c.expiry_date, c.certificate_path,
        p.full_name, p.id as participant_id,
        tp.title as training_name, tp.id as training_id
      FROM certificates c
      JOIN participants p ON c.participant_id = p.id
      JOIN training_programs tp ON c.training_program_id = tp.id
      WHERE c.certificate_id = ? AND p.full_name = ?
    `;
    const result = await env.DB.prepare(query).bind(data.certificateId, data.participantName).first();
    if (!result) {
      return errorResponse("Certificate not found or details do not match", 404);
    }
    let status = "active";
    const now = /* @__PURE__ */ new Date();
    const expiryDate = result.expiry_date ? new Date(result.expiry_date) : null;
    if (expiryDate && now > expiryDate) {
      status = "expired";
    }
    const verificationResult = {
      certificate: {
        certificateId: result.certificate_id,
        issueDate: result.issue_date,
        status,
        certificatePath: result.certificate_path
      },
      participant: {
        name: result.full_name,
        id: result.participant_id
      },
      training: {
        name: result.training_name,
        id: result.training_id
      }
    };
    return successResponse(verificationResult);
  } catch (error) {
    return errorResponse(`Failed to verify certificate: ${error.message}`);
  }
}
__name(handleVerifyCertificate, "handleVerifyCertificate");
async function handleCheckParticipantStatus(env, data) {
  try {
    if (!validateStatusCheck(data)) {
      return errorResponse("Invalid status check request", 400);
    }
    let participantQuery = "";
    let queryParam = "";
    if (data.participantId) {
      participantQuery = "SELECT * FROM participants WHERE participant_id = ?";
      queryParam = data.participantId;
    } else {
      participantQuery = "SELECT * FROM participants WHERE email = ?";
      queryParam = data.email;
    }
    const participant = await env.DB.prepare(participantQuery).bind(queryParam).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    const enrolledProgramsQuery = `
      SELECT 
        tp.id, tp.title, c.issue_date as completion_date, c.certificate_id
      FROM training_programs tp
      JOIN participants p ON p.training_program_id = tp.id
      LEFT JOIN certificates c ON c.participant_id = p.id AND c.training_program_id = tp.id
      WHERE p.id = ?
    `;
    const enrolledPrograms = await env.DB.prepare(enrolledProgramsQuery).bind(participant.id).all();
    const formattedPrograms = enrolledPrograms.results.map((program) => ({
      id: program.id,
      name: program.title,
      completionDate: program.completion_date || void 0,
      certificateId: program.certificate_id || void 0
    }));
    const statusResult = {
      participant: {
        participantId: participant.participant_id,
        name: participant.full_name,
        status: participant.status
      },
      enrolledPrograms: formattedPrograms
    };
    return successResponse(statusResult);
  } catch (error) {
    return errorResponse(`Failed to check participant status: ${error.message}`);
  }
}
__name(handleCheckParticipantStatus, "handleCheckParticipantStatus");
async function handleContactForm(env, data) {
  try {
    if (!validateContactForm(data)) {
      return errorResponse("Invalid contact form data", 400);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const result = await env.DB.prepare(`
      INSERT INTO contacts (full_name, email, phone, subject, message, created_at, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `).bind(
      data.name,
      data.email,
      data.phone || null,
      data.subject,
      data.message,
      now
    ).run();
    return successResponse({ id: result.meta?.last_row_id });
  } catch (error) {
    return errorResponse(`Failed to submit contact form: ${error.message}`);
  }
}
__name(handleContactForm, "handleContactForm");
async function handleCertificateDownload(env, certificateId) {
  try {
    const certificate = await env.DB.prepare(
      "SELECT c.*, p.full_name, tp.title as training_title FROM certificates c JOIN participants p ON c.participant_id = p.id JOIN training_programs tp ON c.training_program_id = tp.id WHERE c.certificate_id = ?"
    ).bind(certificateId).first();
    if (!certificate) {
      return errorResponse("Certificate not found", 404);
    }
    if (!certificate.certificate_path || certificate.certificate_path.trim() === "") {
      return errorResponse("Certificate is not yet available. Please contact admin to upload the certificate.", 404);
    }
    const certificateData = {
      downloadUrl: certificate.certificate_path,
      url: certificate.certificate_path,
      // Include url for compatibility with current frontend
      certificateId: certificate.certificate_id,
      participantName: certificate.full_name,
      trainingProgram: certificate.training_title
    };
    console.log("Certificate download - returning URL:", certificate.certificate_path);
    return successResponse(certificateData);
  } catch (error) {
    console.error("Certificate download error:", error);
    return errorResponse(`Failed to download certificate: ${error.message}`, 500);
  }
}
__name(handleCertificateDownload, "handleCertificateDownload");
async function handleCreateService(env, data) {
  try {
    if (!data || !data.title || !data.description || !data.icon || !data.features) {
      return errorResponse("Invalid service data. Title, description, icon, and features are required.", 400);
    }
    const featuresJson = Array.isArray(data.features) ? JSON.stringify(data.features) : data.features;
    const result = await env.DB.prepare(`
      INSERT INTO services (title, description, icon, features)
      VALUES (?, ?, ?, ?)
    `).bind(
      data.title,
      data.description,
      data.icon,
      featuresJson
    ).run();
    const newService = await env.DB.prepare(
      "SELECT * FROM services WHERE id = ?"
    ).bind(result.meta?.last_row_id).first();
    newService.features = JSON.parse(newService.features);
    return successResponse(newService);
  } catch (error) {
    return errorResponse(`Failed to create service: ${error.message}`);
  }
}
__name(handleCreateService, "handleCreateService");
async function handleCreateTrainingProgram(env, data) {
  try {
    if (!data || !data.title || !data.description || !data.category || !data.duration) {
      return errorResponse("Invalid training program data. Title, description, category, and duration are required.", 400);
    }
    let slug = data.slug || generateSlug(data.title);
    let slugExists = await env.DB.prepare(
      "SELECT COUNT(*) as count FROM training_programs WHERE slug = ?"
    ).bind(slug).first();
    let counter = 1;
    let originalSlug = slug;
    while (slugExists.count > 0) {
      slug = `${originalSlug}-${counter}`;
      slugExists = await env.DB.prepare(
        "SELECT COUNT(*) as count FROM training_programs WHERE slug = ?"
      ).bind(slug).first();
      counter++;
    }
    let price, onlinePrice, offlinePrice, deliveryMode;
    if (data.online_price || data.offline_price) {
      onlinePrice = data.online_price || 0;
      offlinePrice = data.offline_price || 0;
      deliveryMode = data.delivery_mode || "both";
      price = onlinePrice;
    } else if (data.price) {
      price = data.price;
      onlinePrice = data.price;
      offlinePrice = data.price;
      deliveryMode = "both";
    } else {
      return errorResponse("Either price or online_price/offline_price is required.", 400);
    }
    const result = await env.DB.prepare(`
      INSERT INTO training_programs (title, slug, description, category, duration, price, online_price, offline_price, delivery_mode, image_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.title,
      slug,
      data.description,
      data.category,
      data.duration,
      price,
      onlinePrice,
      offlinePrice,
      deliveryMode,
      // Handle both naming conventions for image_path
      (data.image_path !== void 0 ? data.image_path : data.imagePath) || null
    ).run();
    const newProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(result.meta?.last_row_id).first();
    return successResponse(newProgram);
  } catch (error) {
    return errorResponse(`Failed to create training program: ${error.message}`);
  }
}
__name(handleCreateTrainingProgram, "handleCreateTrainingProgram");
async function handleDeleteService(env, id) {
  try {
    const service = await env.DB.prepare(
      "SELECT * FROM services WHERE id = ?"
    ).bind(id).first();
    if (!service) {
      return errorResponse("Service not found", 404);
    }
    await env.DB.prepare(
      "DELETE FROM services WHERE id = ?"
    ).bind(id).run();
    return successResponse({ message: `Service with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete service: ${error.message}`);
  }
}
__name(handleDeleteService, "handleDeleteService");
async function handleDeleteTrainingProgram(env, id) {
  try {
    const program = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(id).first();
    if (!program) {
      return errorResponse("Training program not found", 404);
    }
    const deletedEnrollments = await env.DB.prepare(
      "DELETE FROM enrollments WHERE training_program_id = ? AND participant_id NOT IN (SELECT id FROM participants)"
    ).bind(id).run();
    console.log(`Deleted ${deletedEnrollments.meta?.changes || 0} orphaned enrollments for program ${id}`);
    const deletedCertificates = await env.DB.prepare(
      "DELETE FROM certificates WHERE training_program_id = ? AND participant_id NOT IN (SELECT id FROM participants)"
    ).bind(id).run();
    console.log(`Deleted ${deletedCertificates.meta?.changes || 0} orphaned certificates for program ${id}`);
    const deletedPayments = await env.DB.prepare(
      "DELETE FROM payments WHERE training_program_id = ? AND participant_email NOT IN (SELECT email FROM participants)"
    ).bind(id).run();
    console.log(`Deleted ${deletedPayments.meta?.changes || 0} orphaned payments for program ${id}`);
    const deletedTests = await env.DB.prepare(
      "DELETE FROM tests WHERE training_program_id = ?"
    ).bind(id).run();
    console.log(`Deleted ${deletedTests.meta?.changes || 0} tests for program ${id}`);
    const activeEnrollments = await env.DB.prepare(`
      SELECT COUNT(*) as count 
      FROM enrollments e
      INNER JOIN participants p ON e.participant_id = p.id
      WHERE e.training_program_id = ?
    `).bind(id).first();
    const enrolledParticipantsOld = await env.DB.prepare(
      "SELECT COUNT(*) as count FROM participants WHERE training_program_id = ?"
    ).bind(id).first();
    const totalEnrolled = (enrolledParticipantsOld?.count || 0) + (activeEnrollments?.count || 0);
    console.log(`Active enrollments remaining: ${totalEnrolled}`);
    if (totalEnrolled > 0) {
      return errorResponse(`Cannot delete training program: ${totalEnrolled} active participant enrollment(s) exist for this program.`, 400);
    }
    const deleteResult = await env.DB.prepare(
      "DELETE FROM training_programs WHERE id = ?"
    ).bind(id).run();
    console.log(`Training program ${id} deleted successfully`);
    return successResponse({ message: `Training program with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete training program: ${error.message}`);
  }
}
__name(handleDeleteTrainingProgram, "handleDeleteTrainingProgram");
async function handleUpdateService(env, id, data) {
  try {
    const service = await env.DB.prepare(
      "SELECT * FROM services WHERE id = ?"
    ).bind(id).first();
    if (!service) {
      return errorResponse("Service not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    const featuresJson = data.features ? Array.isArray(data.features) ? JSON.stringify(data.features) : data.features : void 0;
    let updateFields = [];
    let values = [];
    if (data.title !== void 0) {
      updateFields.push("title = ?");
      values.push(data.title);
    }
    if (data.description !== void 0) {
      updateFields.push("description = ?");
      values.push(data.description);
    }
    if (data.icon !== void 0) {
      updateFields.push("icon = ?");
      values.push(data.icon);
    }
    if (featuresJson !== void 0) {
      updateFields.push("features = ?");
      values.push(featuresJson);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    values.push(id);
    await env.DB.prepare(
      `UPDATE services SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedService = await env.DB.prepare(
      "SELECT * FROM services WHERE id = ?"
    ).bind(id).first();
    updatedService.features = JSON.parse(updatedService.features);
    return successResponse(updatedService);
  } catch (error) {
    return errorResponse(`Failed to update service: ${error.message}`);
  }
}
__name(handleUpdateService, "handleUpdateService");
async function handleGetParticipants(env) {
  try {
    const participants = await env.DB.prepare(`
      SELECT 
        p.*,
        CASE 
          WHEN p.training_program_id IS NOT NULL THEN tp.title
          ELSE (
            SELECT GROUP_CONCAT(t.title, ', ')
            FROM enrollments e
            JOIN training_programs t ON e.training_program_id = t.id
            WHERE e.participant_id = p.id
            LIMIT 1
          )
        END as training_program_name
      FROM participants p 
      LEFT JOIN training_programs tp ON p.training_program_id = tp.id
    `).all();
    return successResponse(participants.results);
  } catch (error) {
    return errorResponse(`Failed to fetch participants: ${error.message}`);
  }
}
__name(handleGetParticipants, "handleGetParticipants");
async function handleGetParticipant(env, id) {
  try {
    const participant = await env.DB.prepare(`
      SELECT 
        p.*,
        CASE 
          WHEN p.training_program_id IS NOT NULL THEN tp.title
          ELSE (
            SELECT GROUP_CONCAT(t.title, ', ')
            FROM enrollments e
            JOIN training_programs t ON e.training_program_id = t.id
            WHERE e.participant_id = p.id
            LIMIT 1
          )
        END as training_program_name
      FROM participants p 
      LEFT JOIN training_programs tp ON p.training_program_id = tp.id 
      WHERE p.id = ?
    `).bind(id).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    return successResponse(participant);
  } catch (error) {
    return errorResponse(`Failed to fetch participant: ${error.message}`);
  }
}
__name(handleGetParticipant, "handleGetParticipant");
function generateRandomPassword() {
  const length = 12;
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
  const randomValues = crypto.getRandomValues(new Uint8Array(length));
  let password = "";
  for (let i = 0; i < length; i++) {
    password += charset[randomValues[i] % charset.length];
  }
  return password;
}
__name(generateRandomPassword, "generateRandomPassword");
function generateUsername(email) {
  const emailPrefix = email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const randomSuffix = Math.floor(1e3 + Math.random() * 9e3);
  return `${emailPrefix}${randomSuffix}`;
}
__name(generateUsername, "generateUsername");
async function handleCreateParticipant(env, data) {
  try {
    if (!validateParticipant(data)) {
      return errorResponse("Invalid participant data. Required fields are missing.", 400);
    }
    let trainingProgram = null;
    if (data.trainingProgramId) {
      trainingProgram = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE id = ?"
      ).bind(data.trainingProgramId).first();
      if (!trainingProgram) {
        return errorResponse("Training program not found", 404);
      }
    }
    const existingParticipant = await env.DB.prepare(
      "SELECT * FROM participants WHERE participant_id = ?"
    ).bind(data.participantId).first();
    if (existingParticipant) {
      return errorResponse("Participant ID already exists", 400);
    }
    const temporaryPassword = generateRandomPassword();
    const hashedPassword = await hashPassword(temporaryPassword);
    let participantId;
    let username;
    const maxAttempts = 10;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      username = generateUsername(data.email);
      try {
        const insertResult = await env.DB.prepare(`
          INSERT INTO participants (participant_id, full_name, email, phone, training_program_id, enrollment_date, status, username, password, participant_type, email_verified)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          data.participantId,
          data.fullName,
          data.email,
          data.phone || null,
          data.trainingProgramId,
          data.enrollmentDate,
          data.status || "active",
          username,
          hashedPassword,
          "registered",
          1
        ).run();
        participantId = insertResult.meta?.last_row_id;
        break;
      } catch (error) {
        const errorMessage = error.message || "";
        if (errorMessage.includes("UNIQUE constraint failed") && errorMessage.includes("username")) {
          if (attempt === maxAttempts - 1) {
            return errorResponse("Failed to generate unique username after multiple attempts. Please try again.", 500);
          }
          continue;
        } else {
          throw error;
        }
      }
    }
    if (data.trainingProgramId && trainingProgram) {
      const paymentStatus = data.paymentStatus || "pending";
      const paymentMethod = data.paymentMethod || "offline";
      const deliveryMode = data.deliveryMode || "online";
      const enrollmentStatus = data.enrollmentStatus || "pending";
      const adminVerified = paymentStatus === "verified" || paymentStatus === "succeeded" ? 1 : 0;
      const verifiedAt = adminVerified ? (/* @__PURE__ */ new Date()).toISOString() : null;
      const paymentResult = await env.DB.prepare(`
        INSERT INTO payments (
          participant_email, 
          training_program_id, 
          amount, 
          currency, 
          status, 
          payment_method, 
          delivery_mode,
          admin_verified,
          verified_by,
          verified_at,
          transaction_reference,
          payment_notes,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        data.email,
        data.trainingProgramId,
        trainingProgram.price || 0,
        "inr",
        paymentStatus,
        paymentMethod,
        deliveryMode,
        adminVerified,
        adminVerified ? "Admin (Manual)" : null,
        verifiedAt,
        data.transactionReference || null,
        data.paymentNotes || null,
        (/* @__PURE__ */ new Date()).toISOString(),
        (/* @__PURE__ */ new Date()).toISOString()
      ).run();
      const paymentId = paymentResult.meta?.last_row_id;
      await env.DB.prepare(`
        INSERT INTO enrollments (
          participant_id,
          training_program_id,
          payment_id,
          enrollment_status,
          payment_status,
          delivery_mode,
          enrolled_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        participantId,
        data.trainingProgramId,
        paymentId,
        enrollmentStatus,
        paymentStatus,
        deliveryMode,
        (/* @__PURE__ */ new Date()).toISOString(),
        (/* @__PURE__ */ new Date()).toISOString()
      ).run();
    }
    const newParticipant = await env.DB.prepare(
      "SELECT p.*, tp.title as training_program_name FROM participants p LEFT JOIN training_programs tp ON p.training_program_id = tp.id WHERE p.id = ?"
    ).bind(participantId).first();
    return successResponse({
      participant: newParticipant,
      credentials: {
        username,
        temporaryPassword,
        trainingProgram: trainingProgram ? trainingProgram.title : "No program assigned"
      }
    });
  } catch (error) {
    return errorResponse(`Failed to create participant: ${error.message}`);
  }
}
__name(handleCreateParticipant, "handleCreateParticipant");
async function handleUpdateParticipant(env, id, data) {
  try {
    const participant = await env.DB.prepare(
      "SELECT * FROM participants WHERE id = ?"
    ).bind(id).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    if (data.trainingProgramId) {
      const trainingProgram = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE id = ?"
      ).bind(data.trainingProgramId).first();
      if (!trainingProgram) {
        return errorResponse("Training program not found", 404);
      }
    }
    if (data.participantId && data.participantId !== participant.participant_id) {
      const existingParticipant = await env.DB.prepare(
        "SELECT * FROM participants WHERE participant_id = ?"
      ).bind(data.participantId).first();
      if (existingParticipant) {
        return errorResponse("Participant ID already exists", 400);
      }
    }
    let updateFields = [];
    let values = [];
    if (data.participantId !== void 0) {
      updateFields.push("participant_id = ?");
      values.push(data.participantId);
    }
    if (data.fullName !== void 0) {
      updateFields.push("full_name = ?");
      values.push(data.fullName);
    }
    if (data.email !== void 0) {
      updateFields.push("email = ?");
      values.push(data.email);
    }
    if (data.phone !== void 0) {
      updateFields.push("phone = ?");
      values.push(data.phone);
    }
    if (data.trainingProgramId !== void 0) {
      updateFields.push("training_program_id = ?");
      values.push(data.trainingProgramId);
    }
    if (data.enrollmentDate !== void 0) {
      updateFields.push("enrollment_date = ?");
      values.push(data.enrollmentDate);
    }
    if (data.status !== void 0) {
      updateFields.push("status = ?");
      values.push(data.status);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    values.push(id);
    await env.DB.prepare(
      `UPDATE participants SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedParticipant = await env.DB.prepare(
      "SELECT p.*, tp.title as training_program_name FROM participants p LEFT JOIN training_programs tp ON p.training_program_id = tp.id WHERE p.id = ?"
    ).bind(id).first();
    return successResponse(updatedParticipant);
  } catch (error) {
    return errorResponse(`Failed to update participant: ${error.message}`);
  }
}
__name(handleUpdateParticipant, "handleUpdateParticipant");
async function handleDeleteParticipant(env, id) {
  try {
    const participant = await env.DB.prepare(
      "SELECT * FROM participants WHERE id = ?"
    ).bind(id).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    const result = await env.DB.batch([
      env.DB.prepare("DELETE FROM certificates WHERE participant_id = ?").bind(id),
      env.DB.prepare("DELETE FROM test_submissions WHERE participant_id = ?").bind(id),
      env.DB.prepare("DELETE FROM test_sessions WHERE participant_id = ?").bind(id),
      env.DB.prepare("DELETE FROM enrollments WHERE participant_id = ?").bind(id),
      env.DB.prepare("DELETE FROM participants WHERE id = ?").bind(id)
    ]);
    for (let i = 0; i < result.length; i++) {
      if (!result[i].success) {
        throw new Error(`Failed to delete related records: ${result[i].error || "Unknown error"}`);
      }
    }
    return successResponse({ message: `Participant with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete participant: ${error.message}`);
  }
}
__name(handleDeleteParticipant, "handleDeleteParticipant");
async function handleGetCertificates(env) {
  try {
    const certificates = await env.DB.prepare(`
      SELECT c.*, 
        p.full_name as participant_name, 
        tp.title as training_program_name 
      FROM certificates c 
      JOIN participants p ON c.participant_id = p.id 
      JOIN training_programs tp ON c.training_program_id = tp.id
    `).all();
    return successResponse(certificates.results);
  } catch (error) {
    return errorResponse(`Failed to fetch certificates: ${error.message}`);
  }
}
__name(handleGetCertificates, "handleGetCertificates");
async function handleGetCertificate(env, id) {
  try {
    const certificate = await env.DB.prepare(`
      SELECT c.*, 
        p.full_name as participant_name, 
        tp.title as training_program_name 
      FROM certificates c 
      JOIN participants p ON c.participant_id = p.id 
      JOIN training_programs tp ON c.training_program_id = tp.id
      WHERE c.id = ?
    `).bind(id).first();
    if (!certificate) {
      return errorResponse("Certificate not found", 404);
    }
    return successResponse(certificate);
  } catch (error) {
    return errorResponse(`Failed to fetch certificate: ${error.message}`);
  }
}
__name(handleGetCertificate, "handleGetCertificate");
async function handleCreateCertificate(env, data) {
  try {
    if (!validateCertificate(data)) {
      return errorResponse("Invalid certificate data. Required fields are missing.", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT * FROM participants WHERE id = ?"
    ).bind(data.participantId).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    const trainingProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(data.trainingProgramId).first();
    if (!trainingProgram) {
      return errorResponse("Training program not found", 404);
    }
    const existingCertificate = await env.DB.prepare(
      "SELECT * FROM certificates WHERE certificate_id = ?"
    ).bind(data.certificateId).first();
    if (existingCertificate) {
      return errorResponse("Certificate ID already exists", 400);
    }
    const result = await env.DB.prepare(`
      INSERT INTO certificates (certificate_id, participant_id, training_program_id, issue_date, expiry_date, certificate_path)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      data.certificateId,
      data.participantId,
      data.trainingProgramId,
      data.issueDate,
      data.expiryDate || null,
      data.certificatePath || null
    ).run();
    const newCertificate = await env.DB.prepare(`
      SELECT c.*, 
        p.full_name as participant_name, 
        tp.title as training_program_name 
      FROM certificates c 
      JOIN participants p ON c.participant_id = p.id 
      JOIN training_programs tp ON c.training_program_id = tp.id
      WHERE c.id = ?
    `).bind(result.meta?.last_row_id).first();
    return successResponse(newCertificate);
  } catch (error) {
    return errorResponse(`Failed to create certificate: ${error.message}`);
  }
}
__name(handleCreateCertificate, "handleCreateCertificate");
async function handleUpdateCertificate(env, id, data) {
  try {
    const certificate = await env.DB.prepare(
      "SELECT * FROM certificates WHERE id = ?"
    ).bind(id).first();
    if (!certificate) {
      return errorResponse("Certificate not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    if (data.participantId) {
      const participant = await env.DB.prepare(
        "SELECT * FROM participants WHERE id = ?"
      ).bind(data.participantId).first();
      if (!participant) {
        return errorResponse("Participant not found", 404);
      }
    }
    if (data.trainingProgramId) {
      const trainingProgram = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE id = ?"
      ).bind(data.trainingProgramId).first();
      if (!trainingProgram) {
        return errorResponse("Training program not found", 404);
      }
    }
    if (data.certificateId && data.certificateId !== certificate.certificate_id) {
      const existingCertificate = await env.DB.prepare(
        "SELECT * FROM certificates WHERE certificate_id = ?"
      ).bind(data.certificateId).first();
      if (existingCertificate) {
        return errorResponse("Certificate ID already exists", 400);
      }
    }
    let updateFields = [];
    let values = [];
    if (data.certificateId !== void 0) {
      updateFields.push("certificate_id = ?");
      values.push(data.certificateId);
    }
    if (data.participantId !== void 0) {
      updateFields.push("participant_id = ?");
      values.push(data.participantId);
    }
    if (data.trainingProgramId !== void 0) {
      updateFields.push("training_program_id = ?");
      values.push(data.trainingProgramId);
    }
    if (data.issueDate !== void 0) {
      updateFields.push("issue_date = ?");
      values.push(data.issueDate);
    }
    if (data.expiryDate !== void 0) {
      updateFields.push("expiry_date = ?");
      values.push(data.expiryDate);
    }
    if (data.certificatePath !== void 0) {
      updateFields.push("certificate_path = ?");
      values.push(data.certificatePath);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    values.push(id);
    await env.DB.prepare(
      `UPDATE certificates SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedCertificate = await env.DB.prepare(`
      SELECT c.*, 
        p.full_name as participant_name, 
        tp.title as training_program_name 
      FROM certificates c 
      JOIN participants p ON c.participant_id = p.id 
      JOIN training_programs tp ON c.training_program_id = tp.id
      WHERE c.id = ?
    `).bind(id).first();
    return successResponse(updatedCertificate);
  } catch (error) {
    return errorResponse(`Failed to update certificate: ${error.message}`);
  }
}
__name(handleUpdateCertificate, "handleUpdateCertificate");
async function handleDeleteCertificate(env, id) {
  try {
    const certificate = await env.DB.prepare(
      "SELECT * FROM certificates WHERE id = ?"
    ).bind(id).first();
    if (!certificate) {
      return errorResponse("Certificate not found", 404);
    }
    await env.DB.prepare(
      "DELETE FROM certificates WHERE id = ?"
    ).bind(id).run();
    return successResponse({ message: `Certificate with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete certificate: ${error.message}`);
  }
}
__name(handleDeleteCertificate, "handleDeleteCertificate");
async function handleGetContacts(env) {
  try {
    const contacts = await env.DB.prepare(
      "SELECT * FROM contacts ORDER BY created_at DESC"
    ).all();
    return successResponse(contacts.results);
  } catch (error) {
    return errorResponse(`Failed to fetch contacts: ${error.message}`);
  }
}
__name(handleGetContacts, "handleGetContacts");
async function handleGetContact(env, id) {
  try {
    const contact = await env.DB.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).bind(id).first();
    if (!contact) {
      return errorResponse("Contact not found", 404);
    }
    return successResponse(contact);
  } catch (error) {
    return errorResponse(`Failed to fetch contact: ${error.message}`);
  }
}
__name(handleGetContact, "handleGetContact");
async function handleDeleteContact(env, id) {
  try {
    const contact = await env.DB.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).bind(id).first();
    if (!contact) {
      return errorResponse("Contact not found", 404);
    }
    await env.DB.prepare(
      "DELETE FROM contacts WHERE id = ?"
    ).bind(id).run();
    return successResponse({ message: `Contact with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete contact: ${error.message}`);
  }
}
__name(handleDeleteContact, "handleDeleteContact");
async function handleUpdateContactStatus(env, id, data) {
  try {
    const contact = await env.DB.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).bind(id).first();
    if (!contact) {
      return errorResponse("Contact not found", 404);
    }
    if (!data || !data.status) {
      return errorResponse("Status is required", 400);
    }
    await env.DB.prepare(
      "UPDATE contacts SET status = ? WHERE id = ?"
    ).bind(data.status, id).run();
    const updatedContact = await env.DB.prepare(
      "SELECT * FROM contacts WHERE id = ?"
    ).bind(id).first();
    return successResponse(updatedContact);
  } catch (error) {
    return errorResponse(`Failed to update contact status: ${error.message}`);
  }
}
__name(handleUpdateContactStatus, "handleUpdateContactStatus");
async function handleGetTests(env, trainingProgramId = null, publishedOnly = false) {
  try {
    let query = "SELECT t.*, tp.title as training_program_name FROM tests t LEFT JOIN training_programs tp ON t.training_program_id = tp.id";
    let params = [];
    let conditions = [];
    if (trainingProgramId) {
      conditions.push("t.training_program_id = ?");
      params.push(trainingProgramId);
    }
    if (publishedOnly) {
      conditions.push("t.is_published = 1");
    }
    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }
    query += " ORDER BY t.created_at DESC";
    const tests = params.length > 0 ? await env.DB.prepare(query).bind(...params).all() : await env.DB.prepare(query).all();
    return successResponse(tests.results);
  } catch (error) {
    return errorResponse(`Failed to fetch tests: ${error.message}`);
  }
}
__name(handleGetTests, "handleGetTests");
async function handleGetTest(env, id) {
  try {
    const test = await env.DB.prepare(
      "SELECT t.*, tp.title as training_program_name FROM tests t LEFT JOIN training_programs tp ON t.training_program_id = tp.id WHERE t.id = ?"
    ).bind(id).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    return successResponse(test);
  } catch (error) {
    return errorResponse(`Failed to fetch test: ${error.message}`);
  }
}
__name(handleGetTest, "handleGetTest");
async function handleCreateTest(env, data) {
  try {
    if (!validateTest(data)) {
      return errorResponse("Invalid test data. Required fields: trainingProgramId, title", 400);
    }
    const trainingProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(data.trainingProgramId).first();
    if (!trainingProgram) {
      return errorResponse("Training program not found", 404);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const result = await env.DB.prepare(`
      INSERT INTO tests (training_program_id, title, description, passing_score, time_limit_minutes, is_published, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.trainingProgramId,
      data.title,
      data.description ?? null,
      data.passingScore ?? 70,
      data.timeLimitMinutes ?? null,
      data.isPublished ? 1 : 0,
      now,
      now
    ).run();
    const newTest = await env.DB.prepare(
      "SELECT t.*, tp.title as training_program_name FROM tests t LEFT JOIN training_programs tp ON t.training_program_id = tp.id WHERE t.id = ?"
    ).bind(result.meta?.last_row_id).first();
    return successResponse(newTest);
  } catch (error) {
    return errorResponse(`Failed to create test: ${error.message}`);
  }
}
__name(handleCreateTest, "handleCreateTest");
async function handleUpdateTest(env, id, data) {
  try {
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(id).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    let updateFields = [];
    let values = [];
    if (data.title !== void 0) {
      updateFields.push("title = ?");
      values.push(data.title);
    }
    if (data.description !== void 0) {
      updateFields.push("description = ?");
      values.push(data.description);
    }
    if (data.passingScore !== void 0) {
      updateFields.push("passing_score = ?");
      values.push(data.passingScore);
    }
    if (data.timeLimitMinutes !== void 0) {
      updateFields.push("time_limit_minutes = ?");
      values.push(data.timeLimitMinutes);
    }
    if (data.isPublished !== void 0) {
      updateFields.push("is_published = ?");
      values.push(data.isPublished ? 1 : 0);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    updateFields.push("updated_at = ?");
    values.push((/* @__PURE__ */ new Date()).toISOString());
    values.push(id);
    await env.DB.prepare(
      `UPDATE tests SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedTest = await env.DB.prepare(
      "SELECT t.*, tp.title as training_program_name FROM tests t LEFT JOIN training_programs tp ON t.training_program_id = tp.id WHERE t.id = ?"
    ).bind(id).first();
    return successResponse(updatedTest);
  } catch (error) {
    return errorResponse(`Failed to update test: ${error.message}`);
  }
}
__name(handleUpdateTest, "handleUpdateTest");
async function handleDeleteTest(env, id) {
  try {
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(id).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    await env.DB.prepare(
      "DELETE FROM test_questions WHERE test_id = ?"
    ).bind(id).run();
    await env.DB.prepare(
      "DELETE FROM tests WHERE id = ?"
    ).bind(id).run();
    return successResponse({ message: `Test with ID ${id} and its questions have been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete test: ${error.message}`);
  }
}
__name(handleDeleteTest, "handleDeleteTest");
async function handleGetTestQuestions(env, testId, participantId, enrollmentId) {
  try {
    if (participantId && enrollmentId) {
      const test = await env.DB.prepare(
        "SELECT * FROM tests WHERE id = ?"
      ).bind(testId).first();
      if (!test) {
        return errorResponse("Test not found", 404);
      }
      if (!test.is_published) {
        return errorResponse("This test is not yet available. Please contact the administrator.", 403);
      }
      const enrollment = await env.DB.prepare(
        "SELECT * FROM enrollments WHERE id = ? AND participant_id = ?"
      ).bind(enrollmentId, participantId).first();
      if (!enrollment) {
        return errorResponse("Enrollment not found or does not belong to this participant", 403);
      }
      if (enrollment.payment_id) {
        const payment = await env.DB.prepare(
          "SELECT * FROM payments WHERE id = ?"
        ).bind(enrollment.payment_id).first();
        if (!payment) {
          return errorResponse("Payment record not found. Please complete payment to access the test.", 403);
        }
        if (payment.payment_method === "online") {
          if (payment.status !== "succeeded") {
            return errorResponse("Payment not completed. Please complete your payment to access the test.", 403);
          }
        } else if (payment.payment_method === "offline") {
          if (!payment.admin_verified || payment.status !== "verified") {
            return errorResponse("Your payment is pending admin verification. Please wait for approval before accessing the test.", 403);
          }
        }
      } else {
        return errorResponse("No payment found for this enrollment. Please complete payment to access the test.", 403);
      }
      const existingSubmission = await env.DB.prepare(
        "SELECT * FROM test_submissions WHERE enrollment_id = ? AND test_id = ? AND participant_id = ?"
      ).bind(enrollmentId, testId, participantId).first();
      if (existingSubmission) {
        return errorResponse("You have already completed this test. Test retakes are not allowed.", 403);
      }
    }
    const questions = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE test_id = ? AND question_type = ? ORDER BY display_order ASC"
    ).bind(testId, "multiple_choice").all();
    const questionsWithParsedOptions = questions.results.map((q) => {
      const cleanQuestion = {
        id: q.id,
        test_id: q.test_id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options ? JSON.parse(q.options) : null,
        points: q.points,
        display_order: q.display_order
      };
      return cleanQuestion;
    });
    console.log(`Returning ${questionsWithParsedOptions.length} questions for test ${testId}`);
    return successResponse(questionsWithParsedOptions);
  } catch (error) {
    return errorResponse(`Failed to fetch test questions: ${error.message}`);
  }
}
__name(handleGetTestQuestions, "handleGetTestQuestions");
async function handleCreateTestQuestion(env, testId, data) {
  try {
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(testId).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    data.testId = testId;
    if (!validateTestQuestion(data)) {
      return errorResponse("Invalid question data. Required fields: questionText, questionType", 400);
    }
    const optionsJson = data.options ? JSON.stringify(data.options) : null;
    const result = await env.DB.prepare(`
      INSERT INTO test_questions (test_id, question_text, question_type, options, correct_answer, points, display_order)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      testId,
      data.questionText,
      data.questionType,
      optionsJson,
      data.correctAnswer ?? null,
      data.points ?? 1,
      data.displayOrder ?? 0
    ).run();
    const newQuestion = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE id = ?"
    ).bind(result.meta?.last_row_id).first();
    if (newQuestion.options) {
      newQuestion.options = JSON.parse(newQuestion.options);
    }
    return successResponse(newQuestion);
  } catch (error) {
    return errorResponse(`Failed to create question: ${error.message}`);
  }
}
__name(handleCreateTestQuestion, "handleCreateTestQuestion");
async function handleUpdateTestQuestion(env, id, data) {
  try {
    const question = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE id = ?"
    ).bind(id).first();
    if (!question) {
      return errorResponse("Question not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    let updateFields = [];
    let values = [];
    if (data.questionText !== void 0) {
      updateFields.push("question_text = ?");
      values.push(data.questionText);
    }
    if (data.questionType !== void 0) {
      updateFields.push("question_type = ?");
      values.push(data.questionType);
    }
    if (data.options !== void 0) {
      updateFields.push("options = ?");
      values.push(Array.isArray(data.options) ? JSON.stringify(data.options) : data.options);
    }
    if (data.correctAnswer !== void 0) {
      updateFields.push("correct_answer = ?");
      values.push(data.correctAnswer);
    }
    if (data.points !== void 0) {
      updateFields.push("points = ?");
      values.push(data.points);
    }
    if (data.displayOrder !== void 0) {
      updateFields.push("display_order = ?");
      values.push(data.displayOrder);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    values.push(id);
    await env.DB.prepare(
      `UPDATE test_questions SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedQuestion = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE id = ?"
    ).bind(id).first();
    if (updatedQuestion.options) {
      updatedQuestion.options = JSON.parse(updatedQuestion.options);
    }
    return successResponse(updatedQuestion);
  } catch (error) {
    return errorResponse(`Failed to update question: ${error.message}`);
  }
}
__name(handleUpdateTestQuestion, "handleUpdateTestQuestion");
async function handleDeleteTestQuestion(env, id) {
  try {
    const question = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE id = ?"
    ).bind(id).first();
    if (!question) {
      return errorResponse("Question not found", 404);
    }
    await env.DB.prepare(
      "DELETE FROM test_questions WHERE id = ?"
    ).bind(id).run();
    return successResponse({ message: `Question with ID ${id} has been deleted successfully` });
  } catch (error) {
    return errorResponse(`Failed to delete question: ${error.message}`);
  }
}
__name(handleDeleteTestQuestion, "handleDeleteTestQuestion");
async function handleSubmitTest(env, data) {
  try {
    if (!data || !data.enrollmentId || !data.testId || !data.participantId) {
      return errorResponse("Invalid submission data. Required fields: enrollmentId, testId, participantId", 400);
    }
    const enrollment = await env.DB.prepare(
      "SELECT * FROM enrollments WHERE id = ?"
    ).bind(data.enrollmentId).first();
    if (!enrollment) {
      return errorResponse("Enrollment not found", 404);
    }
    if (enrollment.participant_id !== data.participantId) {
      return errorResponse("Enrollment does not belong to this participant", 403);
    }
    if (enrollment.payment_id) {
      const payment = await env.DB.prepare(
        "SELECT * FROM payments WHERE id = ?"
      ).bind(enrollment.payment_id).first();
      if (!payment) {
        return errorResponse("Payment record not found. Please complete payment to access the test.", 403);
      }
      if (payment.payment_method === "online") {
        if (payment.status !== "succeeded") {
          return errorResponse("Payment not completed. Please complete your payment to access the test.", 403);
        }
      } else if (payment.payment_method === "offline") {
        if (!payment.admin_verified || payment.status !== "verified") {
          return errorResponse("Your payment is pending admin verification. Please wait for approval before accessing the test.", 403);
        }
      }
    } else {
      return errorResponse("No payment found for this enrollment. Please complete payment to access the test.", 403);
    }
    const existingSubmission = await env.DB.prepare(
      "SELECT * FROM test_submissions WHERE enrollment_id = ? AND test_id = ? AND participant_id = ?"
    ).bind(data.enrollmentId, data.testId, data.participantId).first();
    if (existingSubmission) {
      return errorResponse("You have already completed this test. Test retakes are not allowed.", 403);
    }
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(data.testId).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existingSubmissionForUpsert = await env.DB.prepare(`
      SELECT id FROM test_submissions 
      WHERE participant_id = ? AND test_id = ?
    `).bind(data.participantId, data.testId).first();
    let submissionResult;
    if (existingSubmissionForUpsert) {
      submissionResult = await env.DB.prepare(`
        UPDATE test_submissions 
        SET score = ?, passed = ?, total_points = ?,
            correct_answers = ?, answers = ?, submitted_at = ?
        WHERE participant_id = ? AND test_id = ?
      `).bind(
        data.score || 0,
        data.passed ? 1 : 0,
        data.totalPoints || 0,
        data.correctAnswers || 0,
        JSON.stringify(data.answers || []),
        now,
        data.participantId,
        data.testId
      ).run();
      submissionResult.meta = { last_row_id: existingSubmissionForUpsert.id };
    } else {
      submissionResult = await env.DB.prepare(`
        INSERT INTO test_submissions (
          enrollment_id, test_id, participant_id, answers, score, 
          earned_points, total_points, passed, submitted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        data.enrollmentId,
        data.testId,
        data.participantId,
        JSON.stringify(data.answers || []),
        data.score || 0,
        data.earnedPoints || 0,
        data.totalPoints || 0,
        data.passed ? 1 : 0,
        now
      ).run();
    }
    await env.DB.prepare(`
      UPDATE enrollments 
      SET test_completed = ?, test_score = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      1,
      data.score || 0,
      now,
      data.enrollmentId
    ).run();
    const submission = await env.DB.prepare(
      "SELECT * FROM test_submissions WHERE id = ?"
    ).bind(submissionResult.meta.last_row_id).first();
    if (submission && submission.answers) {
      submission.answers = JSON.parse(submission.answers);
    }
    if (data.passed) {
      const participant = await env.DB.prepare(
        "SELECT * FROM participants WHERE id = ?"
      ).bind(data.participantId).first();
      const trainingProgram = await env.DB.prepare(
        "SELECT * FROM training_programs WHERE id = ?"
      ).bind(enrollment.training_program_id).first();
      if (participant && trainingProgram) {
        const certificateId = `CERT-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
        await env.DB.prepare(`
          INSERT INTO certificates (
            certificate_id, enrollment_id, participant_id, training_program_id,
            full_name, training_title, issue_date, certificate_path, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          certificateId,
          data.enrollmentId,
          data.participantId,
          enrollment.training_program_id,
          participant.full_name,
          trainingProgram.title,
          now,
          null,
          // Admin will manually add certificate URL later
          now
        ).run();
      }
    }
    return successResponse(submission);
  } catch (error) {
    return errorResponse(`Failed to submit test: ${error.message}`);
  }
}
__name(handleSubmitTest, "handleSubmitTest");
async function handleCreateTestSession(env, data, request) {
  try {
    if (!data || !data.enrollmentId || !data.testId || !data.participantId) {
      return errorResponse("Invalid session data. Required fields: enrollmentId, testId, participantId", 400);
    }
    const enrollment = await env.DB.prepare(
      "SELECT * FROM enrollments WHERE id = ? AND participant_id = ?"
    ).bind(data.enrollmentId, data.participantId).first();
    if (!enrollment) {
      console.error(`Enrollment verification failed: enrollment ${data.enrollmentId} not found for participant ${data.participantId}`);
      return errorResponse("Enrollment not found or does not belong to this participant", 403);
    }
    console.log(`Enrollment ${data.enrollmentId} status: ${enrollment.enrollment_status}, payment: ${enrollment.payment_status}`);
    if (enrollment.enrollment_status !== "completed") {
      if (enrollment.enrollment_status === "enrolled") {
        return errorResponse("Your training is in progress. The admin must mark your training as completed before you can take the test.", 403);
      } else if (enrollment.enrollment_status === "pending") {
        return errorResponse("Your enrollment is pending. Please complete payment to activate your training.", 403);
      } else {
        return errorResponse(`Enrollment status is ${enrollment.enrollment_status}. Only participants with completed training can take tests.`, 403);
      }
    }
    if (enrollment.payment_id) {
      const payment = await env.DB.prepare(
        "SELECT * FROM payments WHERE id = ?"
      ).bind(enrollment.payment_id).first();
      if (!payment) {
        return errorResponse("Payment record not found. Please complete payment to access the test.", 403);
      }
      console.log(`Payment ${payment.id}: method=${payment.payment_method}, status=${payment.status}`);
      if (payment.payment_method === "online" && payment.status !== "succeeded") {
        console.log(`Payment failed: online payment status is ${payment.status}, expected 'succeeded'`);
        return errorResponse("Payment not completed. Please complete your payment to access the test.", 403);
      } else if (payment.payment_method === "offline" && payment.status !== "verified") {
        console.log(`Payment failed: offline payment status is ${payment.status}, expected 'verified'`);
        return errorResponse("Your payment is pending admin verification. Please wait for approval before accessing the test.", 403);
      }
    } else {
      return errorResponse("No payment found for this enrollment. Please complete payment to access the test.", 403);
    }
    const existingSubmission = await env.DB.prepare(
      "SELECT * FROM test_submissions WHERE enrollment_id = ? AND test_id = ? AND participant_id = ?"
    ).bind(data.enrollmentId, data.testId, data.participantId).first();
    if (existingSubmission) {
      return errorResponse("You have already completed this test. Test retakes are not allowed.", 403);
    }
    const existingSession = await env.DB.prepare(
      "SELECT * FROM test_sessions WHERE enrollment_id = ? AND test_id = ? AND participant_id = ? AND status = ?"
    ).bind(data.enrollmentId, data.testId, data.participantId, "active").first();
    if (existingSession) {
      const now = /* @__PURE__ */ new Date();
      const expiresAt2 = new Date(existingSession.expires_at);
      if (now < expiresAt2) {
        return successResponse({
          sessionToken: existingSession.session_token,
          expiresAt: existingSession.expires_at,
          message: "Resuming existing test session"
        });
      } else {
        await env.DB.prepare(
          "UPDATE test_sessions SET status = ? WHERE id = ?"
        ).bind("expired", existingSession.id).run();
      }
    }
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(data.testId).first();
    if (!test) {
      return errorResponse("Test not found", 404);
    }
    const sessionToken = crypto.randomUUID();
    const timeLimitMinutes = test.time_limit_minutes || 60;
    const expiresAt = new Date(Date.now() + timeLimitMinutes * 6e4).toISOString();
    const ipAddress = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";
    const browserFingerprint = data.browserFingerprint || "unavailable";
    if (browserFingerprint === "unavailable") {
      console.warn(`SECURITY_REJECTION: Attempted to create test session without browser fingerprint. Participant: ${data.participantId}, Test: ${data.testId}. This is required for security.`);
      return errorResponse("Browser fingerprint is required to start a test session. Please ensure JavaScript is enabled and try again. If the problem persists, try a different browser.", 400);
    }
    await env.DB.prepare(`
      INSERT INTO test_sessions (
        session_token, participant_id, test_id, enrollment_id, program_id,
        expires_at, status, ip_address, user_agent, browser_fingerprint
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      sessionToken,
      data.participantId,
      data.testId,
      data.enrollmentId,
      enrollment.training_program_id,
      expiresAt,
      "active",
      ipAddress,
      userAgent,
      browserFingerprint
    ).run();
    return successResponse({
      sessionToken,
      expiresAt,
      timeLimitMinutes,
      message: "Test session created successfully"
    });
  } catch (error) {
    return errorResponse(`Failed to create test session: ${error.message}`);
  }
}
__name(handleCreateTestSession, "handleCreateTestSession");
async function handleValidateTestSession(env, sessionToken) {
  try {
    const session = await env.DB.prepare(
      "SELECT * FROM test_sessions WHERE session_token = ?"
    ).bind(sessionToken).first();
    if (!session) {
      return errorResponse("Test session not found", 404);
    }
    const now = /* @__PURE__ */ new Date();
    const expiresAt = new Date(session.expires_at);
    if (now > expiresAt) {
      if (session.status === "active") {
        await env.DB.prepare(
          "UPDATE test_sessions SET status = ? WHERE id = ?"
        ).bind("expired", session.id).run();
      }
      return errorResponse("Test session has expired", 403);
    }
    if (session.status === "completed") {
      return errorResponse("Test session has already been completed", 403);
    }
    if (session.status !== "active") {
      return errorResponse(`Test session is ${session.status}`, 403);
    }
    return successResponse({
      valid: true,
      expiresAt: session.expires_at,
      testId: session.test_id,
      enrollmentId: session.enrollment_id,
      participantId: session.participant_id
    });
  } catch (error) {
    return errorResponse(`Failed to validate test session: ${error.message}`);
  }
}
__name(handleValidateTestSession, "handleValidateTestSession");
async function handleGetSessionTimeRemaining(env, sessionToken) {
  try {
    const session = await env.DB.prepare(
      "SELECT * FROM test_sessions WHERE session_token = ?"
    ).bind(sessionToken).first();
    if (!session) {
      return errorResponse("Test session not found", 404);
    }
    if (session.status !== "active") {
      return errorResponse(`Test session is ${session.status}`, 403);
    }
    const now = /* @__PURE__ */ new Date();
    const expiresAt = new Date(session.expires_at);
    const remainingSeconds = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1e3));
    if (remainingSeconds === 0 && session.status === "active") {
      await env.DB.prepare(
        "UPDATE test_sessions SET status = ? WHERE id = ?"
      ).bind("expired", session.id).run();
      return successResponse({
        remainingSeconds: 0,
        expired: true,
        message: "Test session has expired"
      });
    }
    return successResponse({
      remainingSeconds,
      expiresAt: session.expires_at,
      expired: false
    });
  } catch (error) {
    return errorResponse(`Failed to get session time: ${error.message}`);
  }
}
__name(handleGetSessionTimeRemaining, "handleGetSessionTimeRemaining");
async function handleSubmitTestWithSession(env, sessionToken, data, request) {
  console.log("=== TEST SUBMISSION START ===");
  console.log("Session token:", sessionToken);
  console.log("Received data:", JSON.stringify(data));
  try {
    const session = await env.DB.prepare(
      "SELECT * FROM test_sessions WHERE session_token = ?"
    ).bind(sessionToken).first();
    console.log("Session found:", session ? "yes" : "no");
    if (!session) {
      console.error("Session not found");
      return errorResponse("Test session not found", 404);
    }
    const now = /* @__PURE__ */ new Date();
    const expiresAt = new Date(session.expires_at);
    console.log("Time check:", { now: now.toISOString(), expiresAt: session.expires_at });
    if (now > expiresAt) {
      await env.DB.prepare(
        "UPDATE test_sessions SET status = ? WHERE id = ?"
      ).bind("expired", session.id).run();
      console.error("Session expired");
      return errorResponse("Test session has expired", 403);
    }
    if (session.status === "completed") {
      console.error("Session already completed");
      return errorResponse("Test has already been submitted", 403);
    }
    if (session.status !== "active") {
      console.error("Session not active:", session.status);
      return errorResponse(`Test session is ${session.status}`, 403);
    }
    const currentIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
    const currentUserAgent = request.headers.get("user-agent") || "unknown";
    if (session.ip_address && session.ip_address !== "unknown" && currentIp !== "unknown") {
      if (session.ip_address !== currentIp) {
        const securityEvent = {
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          event_type: "ip_mismatch",
          session_token: sessionToken,
          participant_id: session.participant_id,
          test_id: session.test_id,
          expected_ip: session.ip_address,
          actual_ip: currentIp,
          severity: "high"
        };
        console.warn("SECURITY_EVENT:", JSON.stringify(securityEvent));
        try {
          await env.DB.prepare(`
            INSERT INTO security_events (
              event_type, session_id, participant_id, test_id,
              details, severity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            "ip_mismatch",
            session.id,
            session.participant_id,
            session.test_id,
            JSON.stringify({ expected: session.ip_address, actual: currentIp }),
            "high",
            (/* @__PURE__ */ new Date()).toISOString()
          ).run();
        } catch (error) {
          console.error("Failed to log security event to database:", error.message);
        }
        return errorResponse("Session validation failed: IP address mismatch. This activity has been logged.", 403);
      }
    }
    if (session.user_agent && session.user_agent !== "unknown" && currentUserAgent !== "unknown") {
      if (session.user_agent !== currentUserAgent) {
        const securityEvent = {
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          event_type: "user_agent_mismatch",
          session_token: sessionToken,
          participant_id: session.participant_id,
          test_id: session.test_id,
          expected_ua: session.user_agent,
          actual_ua: currentUserAgent,
          severity: "medium"
        };
        console.warn("SECURITY_EVENT:", JSON.stringify(securityEvent));
        try {
          await env.DB.prepare(`
            INSERT INTO security_events (
              event_type, session_id, participant_id, test_id,
              details, severity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            "user_agent_mismatch",
            session.id,
            session.participant_id,
            session.test_id,
            JSON.stringify({ expected: session.user_agent, actual: currentUserAgent }),
            "medium",
            (/* @__PURE__ */ new Date()).toISOString()
          ).run();
        } catch (error) {
          console.error("Failed to log security event to database:", error.message);
        }
        return errorResponse("Session validation failed: Browser or device changed. Please restart the test.", 403);
      }
    }
    const currentFingerprint = data.browserFingerprint || "unavailable";
    if (session.browser_fingerprint === "unavailable" && currentFingerprint !== "unavailable") {
      try {
        await env.DB.prepare(`
          UPDATE test_sessions 
          SET browser_fingerprint = ?
          WHERE id = ?
        `).bind(currentFingerprint, session.id).run();
        session.browser_fingerprint = currentFingerprint;
        console.log(`Updated browser fingerprint for session ${sessionToken} on first submission`);
      } catch (error) {
        console.error("Failed to update browser fingerprint:", error.message);
      }
    } else if (session.browser_fingerprint && session.browser_fingerprint !== "unavailable" && currentFingerprint === "unavailable") {
      const securityEvent = {
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        event_type: "fingerprint_missing",
        session_token: sessionToken,
        participant_id: session.participant_id,
        test_id: session.test_id,
        expected_fingerprint: session.browser_fingerprint.substring(0, 16) + "...",
        // Truncate for logging
        severity: "critical"
      };
      console.warn("SECURITY_EVENT:", JSON.stringify(securityEvent));
      try {
        await env.DB.prepare(`
          INSERT INTO security_events (
            event_type, session_id, participant_id, test_id,
            details, severity, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).bind(
          "fingerprint_missing",
          session.id,
          session.participant_id,
          session.test_id,
          JSON.stringify({ expected: session.browser_fingerprint, received: "none" }),
          "critical",
          (/* @__PURE__ */ new Date()).toISOString()
        ).run();
      } catch (error) {
        console.error("Failed to log security event to database:", error.message);
      }
      return errorResponse("Session validation failed: Browser fingerprint required but not provided. This activity has been logged.", 403);
    } else if (session.browser_fingerprint && session.browser_fingerprint !== "unavailable" && currentFingerprint !== "unavailable") {
      if (session.browser_fingerprint !== currentFingerprint) {
        const securityEvent = {
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          event_type: "fingerprint_mismatch",
          session_token: sessionToken,
          participant_id: session.participant_id,
          test_id: session.test_id,
          expected_fingerprint: session.browser_fingerprint.substring(0, 16) + "...",
          // Truncate for logging
          actual_fingerprint: currentFingerprint.substring(0, 16) + "...",
          severity: "high"
        };
        console.warn("SECURITY_EVENT:", JSON.stringify(securityEvent));
        try {
          await env.DB.prepare(`
            INSERT INTO security_events (
              event_type, session_id, participant_id, test_id,
              details, severity, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).bind(
            "fingerprint_mismatch",
            session.id,
            session.participant_id,
            session.test_id,
            JSON.stringify({ expected: session.browser_fingerprint, actual: currentFingerprint }),
            "high",
            (/* @__PURE__ */ new Date()).toISOString()
          ).run();
        } catch (error) {
          console.error("Failed to log security event to database:", error.message);
        }
        return errorResponse("Session validation failed: Browser fingerprint mismatch. This may indicate session hijacking or browser changes. Please restart the test.", 403);
      }
    } else if (session.browser_fingerprint === "unavailable" && currentFingerprint === "unavailable") {
      console.warn(`SECURITY_WARNING: Browser fingerprint unavailable for session ${sessionToken} at submission. Fingerprint protection disabled for this session.`);
    }
    console.log("Validating answers:", {
      hasData: !!data,
      hasAnswers: !!(data && data.answers),
      isArray: !!(data && data.answers && Array.isArray(data.answers)),
      answersLength: data && data.answers ? data.answers.length : 0
    });
    if (!data || !data.answers || !Array.isArray(data.answers)) {
      console.error("Invalid answers format");
      return errorResponse("Invalid submission. Answers must be provided as an array", 400);
    }
    console.log("Fetching questions for test:", session.test_id);
    const questions = await env.DB.prepare(
      "SELECT * FROM test_questions WHERE test_id = ?"
    ).bind(session.test_id).all();
    console.log("Questions retrieved:", questions.results.length);
    if (!questions || questions.results.length === 0) {
      console.error("No questions found");
      return errorResponse("No questions found for this test", 404);
    }
    let totalPoints = 0;
    let earnedPoints = 0;
    const scoredAnswers = [];
    console.log("Starting test scoring:", {
      sessionId: session.id,
      testId: session.test_id,
      questionCount: questions.results.length,
      answerCount: data.answers.length
    });
    for (const question of questions.results) {
      totalPoints += question.points || 0;
      const participantAnswer = data.answers.find((a) => a.questionId === question.id);
      let isCorrect = false;
      console.log(`Scoring question ${question.id}: type=${question.question_type}, correct=${question.correct_answer}, given=${participantAnswer ? participantAnswer.answer : "null"}`);
      if (participantAnswer) {
        const correctAnswer = question.correct_answer;
        const givenAnswer = participantAnswer.answer;
        if (question.question_type === "multiple_choice") {
          if (question.options) {
            const options = JSON.parse(question.options);
            const correctOptionText = options[parseInt(correctAnswer)];
            isCorrect = givenAnswer === correctOptionText;
            console.log(`MC comparison: correctOption="${correctOptionText}", given="${givenAnswer}", match=${isCorrect}`);
          }
        } else if (question.question_type === "true_false") {
          const correctValue = correctAnswer === "0" || correctAnswer === 0 ? "true" : "false";
          const givenValue = String(givenAnswer).toLowerCase();
          isCorrect = correctValue === givenValue;
          console.log(`TF comparison: correct="${correctValue}", given="${givenValue}", match=${isCorrect}`);
        } else if (question.question_type === "short_answer") {
          isCorrect = String(correctAnswer).toLowerCase().trim() === String(givenAnswer).toLowerCase().trim();
          console.log(`SA comparison: correct="${correctAnswer}", given="${givenAnswer}", match=${isCorrect}`);
        }
        if (isCorrect) {
          earnedPoints += question.points || 0;
        }
      }
      scoredAnswers.push({
        questionId: question.id,
        answer: participantAnswer ? participantAnswer.answer : null,
        isCorrect,
        points: isCorrect ? question.points || 0 : 0
      });
    }
    const percentageScore = totalPoints > 0 ? Math.round(earnedPoints / totalPoints * 100) : 0;
    console.log("Test scoring completed:", {
      totalPoints,
      earnedPoints,
      percentageScore,
      correctAnswers: scoredAnswers.filter((a) => a.isCorrect).length,
      totalQuestions: scoredAnswers.length
    });
    const test = await env.DB.prepare(
      "SELECT * FROM tests WHERE id = ?"
    ).bind(session.test_id).first();
    const passingScore = test.passing_score || 70;
    const passed = percentageScore >= passingScore;
    const nowISO = (/* @__PURE__ */ new Date()).toISOString();
    const batch = [
      // Insert or Update test submission
      // Check if submission already exists for the participant and test
      env.DB.prepare(`
        SELECT id FROM test_submissions 
        WHERE participant_id = ? AND test_id = ?
      `).bind(session.participant_id, session.test_id)
      // The actual INSERT or UPDATE will be performed based on the result of the above SELECT
      // This part will be dynamically executed within the batch context or handled with a conditional logic before batching if necessary.
      // For now, we'll insert and let the constraint handle duplicates or add a specific upsert query.
      // A more robust approach for upsert would be to fetch first, then conditionally insert/update.
      // For simplicity and to adhere to the prompt's intent of adding upsert logic:
      // we'll perform a SELECT first, then conditionally prepare INSERT or UPDATE statement.
    ];
    const existingSubmission = await env.DB.prepare(`
      SELECT id FROM test_submissions 
      WHERE participant_id = ? AND test_id = ?
    `).bind(session.participant_id, session.test_id).first();
    if (existingSubmission) {
      batch.push(
        env.DB.prepare(`
          UPDATE test_submissions 
          SET score = ?, passed = ?, total_points = ?,
              earned_points = ?, answers = ?, submitted_at = ?
          WHERE id = ?
        `).bind(
          percentageScore,
          passed ? 1 : 0,
          totalPoints,
          earnedPoints,
          JSON.stringify(data.answers),
          nowISO,
          existingSubmission.id
        )
      );
    } else {
      batch.push(
        env.DB.prepare(`
          INSERT INTO test_submissions (
            enrollment_id, test_id, participant_id, answers, score, 
            earned_points, total_points, passed, submitted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          session.enrollment_id,
          session.test_id,
          session.participant_id,
          JSON.stringify(data.answers),
          percentageScore,
          earnedPoints,
          totalPoints,
          passed ? 1 : 0,
          nowISO
        )
      );
    }
    batch.push(
      env.DB.prepare(`
        UPDATE enrollments 
        SET test_completed = ?, test_score = ?, updated_at = ?
        WHERE id = ?
      `).bind(1, percentageScore, nowISO, session.enrollment_id)
    );
    batch.push(
      env.DB.prepare(`
        UPDATE test_sessions 
        SET status = ?, completed_at = ?
        WHERE id = ?
      `).bind("completed", nowISO, session.id)
    );
    if (passed) {
      const enrollment = await env.DB.prepare(
        "SELECT * FROM enrollments WHERE id = ?"
      ).bind(session.enrollment_id).first();
      if (enrollment) {
        const certificateId = `CERT-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
        const participant = await env.DB.prepare(
          "SELECT full_name FROM participants WHERE id = ?"
        ).bind(session.participant_id).first();
        const program = await env.DB.prepare(
          "SELECT title FROM training_programs WHERE id = ?"
        ).bind(enrollment.training_program_id).first();
        batch.push(
          env.DB.prepare(`
            INSERT INTO certificates (
              certificate_id, enrollment_id, participant_id, 
              training_program_id, full_name, training_title, 
              issue_date, certificate_path, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            certificateId,
            session.enrollment_id,
            session.participant_id,
            enrollment.training_program_id,
            participant?.full_name || "Unknown",
            program?.title || "Unknown Program",
            nowISO,
            null,
            // Admin will manually add certificate URL later
            nowISO
          ),
          env.DB.prepare(`
            UPDATE enrollments 
            SET certificate_issued = ?, updated_at = ?
            WHERE id = ?
          `).bind(1, nowISO, session.enrollment_id)
        );
      }
    }
    try {
      const batchResults = await env.DB.batch(batch);
      console.log("Batch update completed successfully:", batchResults);
    } catch (batchError) {
      console.error("Batch update failed:", batchError);
      throw new Error(`Database update failed: ${batchError.message}`);
    }
    const responseData = {
      score: percentageScore,
      earnedPoints,
      totalPoints,
      passed,
      passingScore,
      message: passed ? "Congratulations! You passed the test." : "You did not pass the test. Please try again."
    };
    console.log("=== TEST SUBMISSION SUCCESS ===");
    console.log("Response data:", responseData);
    return successResponse(responseData);
  } catch (error) {
    console.error("=== TEST SUBMISSION ERROR ===");
    console.error("Error type:", error.constructor.name);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);
    return errorResponse(`Failed to submit test: ${error.message}`, 500);
  }
}
__name(handleSubmitTestWithSession, "handleSubmitTestWithSession");
async function handleUpdateTrainingProgram(env, id, data) {
  try {
    const program = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(id).first();
    if (!program) {
      return errorResponse("Training program not found", 404);
    }
    if (!data || Object.keys(data).length === 0) {
      return errorResponse("No update data provided", 400);
    }
    let updateFields = [];
    let values = [];
    if (data.title !== void 0) {
      updateFields.push("title = ?");
      values.push(data.title);
    }
    if (data.description !== void 0) {
      updateFields.push("description = ?");
      values.push(data.description);
    }
    if (data.category !== void 0) {
      updateFields.push("category = ?");
      values.push(data.category);
    }
    if (data.duration !== void 0) {
      updateFields.push("duration = ?");
      values.push(data.duration);
    }
    if (data.slug !== void 0) {
      let slug = data.slug;
      if (!slug && data.title) {
        slug = generateSlug(data.title);
      }
      if (slug) {
        const slugExists = await env.DB.prepare(
          "SELECT COUNT(*) as count FROM training_programs WHERE slug = ? AND id != ?"
        ).bind(slug, id).first();
        if (slugExists.count > 0) {
          let counter = 1;
          let originalSlug = slug;
          let uniqueSlugCheck;
          do {
            slug = `${originalSlug}-${counter}`;
            uniqueSlugCheck = await env.DB.prepare(
              "SELECT COUNT(*) as count FROM training_programs WHERE slug = ? AND id != ?"
            ).bind(slug, id).first();
            counter++;
          } while (uniqueSlugCheck.count > 0);
        }
        updateFields.push("slug = ?");
        values.push(slug);
      }
    }
    if (data.price !== void 0) {
      updateFields.push("price = ?");
      values.push(data.price);
    }
    if (data.online_price !== void 0) {
      updateFields.push("online_price = ?");
      values.push(data.online_price);
    }
    if (data.offline_price !== void 0) {
      updateFields.push("offline_price = ?");
      values.push(data.offline_price);
    }
    if (data.delivery_mode !== void 0) {
      updateFields.push("delivery_mode = ?");
      values.push(data.delivery_mode);
    }
    if (data.imagePath !== void 0 || data.image_path !== void 0) {
      updateFields.push("image_path = ?");
      const imagePathValue = data.image_path !== void 0 ? data.image_path : data.imagePath;
      values.push(imagePathValue);
      console.log("Setting image_path to:", imagePathValue);
    }
    if (updateFields.length === 0) {
      return errorResponse("No valid fields to update", 400);
    }
    values.push(id);
    await env.DB.prepare(
      `UPDATE training_programs SET ${updateFields.join(", ")} WHERE id = ?`
    ).bind(...values).run();
    const updatedProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(id).first();
    return successResponse(updatedProgram);
  } catch (error) {
    return errorResponse(`Failed to update training program: ${error.message}`);
  }
}
__name(handleUpdateTrainingProgram, "handleUpdateTrainingProgram");
async function handleParticipantRegister(env, data) {
  try {
    if (!validateParticipantRegister(data)) {
      return errorResponse("Invalid registration data. Username (3-50 chars), password (min 6 chars), full name, and email are required.", 400);
    }
    const existingUser = await env.DB.prepare(
      "SELECT id FROM participants WHERE username = ?"
    ).bind(data.username).first();
    if (existingUser) {
      return errorResponse("Username already exists", 400);
    }
    const existingEmail = await env.DB.prepare(
      "SELECT id FROM participants WHERE email = ?"
    ).bind(data.email).first();
    if (existingEmail) {
      return errorResponse("Email already registered", 400);
    }
    try {
      await checkOTPRateLimit(env, data.email);
    } catch (error) {
      return errorResponse(error.message, 429);
    }
    if (!data.otp || !data.otpExpiry) {
      return errorResponse("OTP data missing from request", 400);
    }
    const hashedOTP = await hashOTP(data.otp);
    if (data.password.length < 8) {
      return errorResponse("Password must be at least 8 characters long for security", 400);
    }
    const hashedPassword = await hashPassword(data.password);
    const participantId = generateParticipantId();
    const firstProgram = await env.DB.prepare(
      "SELECT id FROM training_programs ORDER BY id ASC LIMIT 1"
    ).first();
    const result = await env.DB.prepare(`
      INSERT INTO participants (participant_id, full_name, email, phone, username, password, status, participant_type, training_program_id, enrollment_date, otp, otp_expiry, email_verified)
      VALUES (?, ?, ?, ?, ?, ?, 'pending_verification', 'registered', ?, ?, ?, ?, 0)
    `).bind(
      participantId,
      data.fullName,
      data.email,
      data.phone || null,
      data.username,
      hashedPassword,
      firstProgram ? firstProgram.id : null,
      firstProgram ? (/* @__PURE__ */ new Date()).toISOString().split("T")[0] : null,
      hashedOTP,
      data.otpExpiry
    ).run();
    await env.DB.prepare(`
      INSERT INTO otp_verifications (email, otp, expires_at, created_at)
      VALUES (?, ?, datetime('now', '+10 minutes'), datetime('now'))
    `).bind(data.email, hashedOTP).run();
    console.log(`OTP for ${data.email}: ${data.otp} (8-digit code, valid for 10 minutes)`);
    const newParticipant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, participant_type FROM participants WHERE id = ?"
    ).bind(result.meta?.last_row_id).first();
    return successResponse({
      participant: newParticipant,
      message: "Registration successful! Please check your email for the OTP verification code."
    });
  } catch (error) {
    return errorResponse(`Failed to register participant: ${error.message}`);
  }
}
__name(handleParticipantRegister, "handleParticipantRegister");
async function handleParticipantLogin(env, data) {
  try {
    if (!validateParticipantLogin(data)) {
      return errorResponse("Invalid login data. Username and password are required.", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, password, status, participant_type, training_program_id FROM participants WHERE username = ?"
    ).bind(data.username).first();
    if (!participant) {
      return errorResponse("Invalid username or password", 401);
    }
    let isValid = false;
    let needsRehash = false;
    if (participant.password.includes("$")) {
      isValid = await verifyPassword(data.password, participant.password);
    } else {
      const encoder = new TextEncoder();
      const passwordData = encoder.encode(data.password);
      const hashBuffer = await crypto.subtle.digest("SHA-256", passwordData);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
      isValid = hashHex === participant.password;
      needsRehash = true;
    }
    if (!isValid) {
      return errorResponse("Invalid username or password", 401);
    }
    if (participant.status === "pending_verification") {
      return errorResponse("Please verify your email address first. Check your inbox for the OTP verification code.", 403);
    }
    if (participant.status === "rejected") {
      return errorResponse("Your account has been rejected. Please contact support for more information.", 403);
    }
    if (participant.status !== "verified" && participant.status !== "active") {
      return errorResponse("Your account status does not allow login. Please contact support.", 403);
    }
    if (!participant.training_program_id) {
      const firstProgram = await env.DB.prepare(
        "SELECT id FROM training_programs ORDER BY id ASC LIMIT 1"
      ).first();
      if (firstProgram) {
        await env.DB.prepare(
          "UPDATE participants SET training_program_id = ?, enrollment_date = ? WHERE id = ?"
        ).bind(firstProgram.id, (/* @__PURE__ */ new Date()).toISOString().split("T")[0], participant.id).run();
        participant.training_program_id = firstProgram.id;
      }
    }
    if (!participant.training_program_id) {
      const firstProgram = await env.DB.prepare(
        "SELECT id FROM training_programs ORDER BY id ASC LIMIT 1"
      ).first();
      if (firstProgram) {
        await env.DB.prepare(
          "UPDATE participants SET training_program_id = ?, enrollment_date = ? WHERE id = ?"
        ).bind(firstProgram.id, (/* @__PURE__ */ new Date()).toISOString().split("T")[0], participant.id).run();
        participant.training_program_id = firstProgram.id;
      }
    }
    if (!participant.training_program_id) {
      const firstProgram = await env.DB.prepare(
        "SELECT id FROM training_programs ORDER BY id ASC LIMIT 1"
      ).first();
      if (firstProgram) {
        await env.DB.prepare(
          "UPDATE participants SET training_program_id = ?, enrollment_date = ? WHERE id = ?"
        ).bind(firstProgram.id, (/* @__PURE__ */ new Date()).toISOString().split("T")[0], participant.id).run();
        participant.training_program_id = firstProgram.id;
      }
    }
    if (needsRehash) {
      const newHash = await hashPassword(data.password);
      await env.DB.prepare(
        "UPDATE participants SET password = ? WHERE id = ?"
      ).bind(newHash, participant.id).run();
    }
    delete participant.password;
    const secret = env.JWT_SECRET || env.CLOUDFLARE_WORKER_API_CODE || "default-secret";
    const token = await generateJWT({
      participantId: participant.id,
      email: participant.email,
      type: "participant"
    }, secret, 86400);
    const csrfToken = generateCSRFToken();
    let response = successResponse({
      participant,
      csrfToken,
      message: "Login successful!"
    });
    response = setAuthCookie(response, token, 86400);
    response = setCSRFCookie(response, csrfToken);
    return response;
  } catch (error) {
    return errorResponse(`Failed to login: ${error.message}`);
  }
}
__name(handleParticipantLogin, "handleParticipantLogin");
async function handleVerifyOTP(env, data) {
  try {
    if (!data.email || !data.otp) {
      return errorResponse("Email and OTP are required", 400);
    }
    try {
      await checkOTPAttempts(env, data.email);
    } catch (error) {
      return errorResponse(error.message, 429);
    }
    if (!/^\d{8}$/.test(data.otp)) {
      return errorResponse("Invalid OTP format. OTP must be 8 digits.", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, otp, otp_expiry, email_verified FROM participants WHERE email = ?"
    ).bind(data.email).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    if (participant.email_verified) {
      return errorResponse("Email already verified. You can now login.", 400);
    }
    const verification = await env.DB.prepare(
      'SELECT * FROM otp_verifications WHERE email = ? AND expires_at > datetime("now") ORDER BY created_at DESC LIMIT 1'
    ).bind(data.email).first();
    if (!verification) {
      return errorResponse("No valid OTP found. Please request a new one.", 400);
    }
    const hashedSubmittedOTP = await hashOTP(data.otp);
    if (hashedSubmittedOTP !== verification.otp) {
      await env.DB.prepare(
        `INSERT INTO otp_verifications (email, otp, expires_at, created_at) 
         VALUES (?, ?, datetime('now', '-1 hour'), datetime('now'))`
      ).bind(data.email, "FAILED_ATTEMPT").run();
      return errorResponse("Invalid OTP", 400);
    }
    await env.DB.prepare(`
      UPDATE participants 
      SET status = 'verified', email_verified = 1, otp = NULL, otp_expiry = NULL 
      WHERE id = ?
    `).bind(participant.id).run();
    await env.DB.prepare(
      "DELETE FROM otp_verifications WHERE email = ?"
    ).bind(data.email).run();
    const updatedParticipant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, participant_type FROM participants WHERE id = ?"
    ).bind(participant.id).first();
    return successResponse({
      success: true,
      participant: updatedParticipant,
      message: "Email verified successfully! You can now login."
    });
  } catch (error) {
    return errorResponse(`Failed to verify OTP: ${error.message}`);
  }
}
__name(handleVerifyOTP, "handleVerifyOTP");
async function handleResendOTP(env, data) {
  try {
    if (!data.email) {
      return errorResponse("Email is required", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, email_verified FROM participants WHERE email = ?"
    ).bind(data.email).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    if (participant.email_verified) {
      return errorResponse("Email already verified. You can now login.", 400);
    }
    try {
      await checkOTPRateLimit(env, data.email);
    } catch (error) {
      return errorResponse(error.message, 429);
    }
    const otp = generateOTP();
    const hashedOTP = await hashOTP(otp);
    await env.DB.prepare(`
      UPDATE participants 
      SET otp = ?, otp_expiry = ?
      WHERE id = ?
    `).bind(hashedOTP, data.otpExpiry, participant.id).run();
    await env.DB.prepare(`
      INSERT INTO otp_verifications (email, otp, expires_at, created_at)
      VALUES (?, ?, datetime('now', '+10 minutes'), datetime('now'))
    `).bind(data.email, hashedOTP).run();
    console.log(`Resent OTP for ${data.email}: ${otp} (8-digit code, valid for 10 minutes)`);
    return successResponse({
      success: true,
      participant: {
        fullName: participant.full_name,
        email: participant.email
      },
      message: "OTP resent successfully! Please check your email."
    });
  } catch (error) {
    return errorResponse(`Failed to resend OTP: ${error.message}`);
  }
}
__name(handleResendOTP, "handleResendOTP");
async function handleForgotPassword(env, data) {
  try {
    if (!data.email) {
      return errorResponse("Email is required", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email FROM participants WHERE email = ?"
    ).bind(data.email).first();
    if (!participant) {
      return successResponse({
        message: "If an account exists with this email, you will receive password reset instructions."
      });
    }
    await env.DB.prepare(`
      UPDATE participants 
      SET reset_password_token = ?, reset_password_expiry = ?
      WHERE id = ?
    `).bind(data.resetPasswordToken, data.resetPasswordExpiry, participant.id).run();
    console.log(`Password reset requested for ${data.email}`);
    return successResponse({
      participant: {
        full_name: participant.full_name,
        fullName: participant.full_name,
        email: participant.email
      },
      message: "If an account exists with this email, you will receive password reset instructions."
    });
  } catch (error) {
    return errorResponse(`Failed to process password reset request: ${error.message}`);
  }
}
__name(handleForgotPassword, "handleForgotPassword");
async function handleResetPassword(env, data) {
  try {
    if (!data.token || !data.newPassword) {
      return errorResponse("Reset token and new password are required", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, reset_password_expiry FROM participants WHERE reset_password_token = ?"
    ).bind(data.token).first();
    if (!participant) {
      return errorResponse("Invalid or expired reset token", 400);
    }
    const expiryDate = new Date(participant.reset_password_expiry);
    const now = /* @__PURE__ */ new Date();
    if (now > expiryDate) {
      return errorResponse("Reset token has expired. Please request a new one.", 400);
    }
    const hashedPassword = await hashPassword(data.newPassword);
    await env.DB.prepare(`
      UPDATE participants 
      SET password = ?, reset_password_token = NULL, reset_password_expiry = NULL
      WHERE id = ?
    `).bind(hashedPassword, participant.id).run();
    console.log(`Password reset successful for ${participant.email}`);
    return successResponse({
      participant: {
        full_name: participant.full_name,
        fullName: participant.full_name,
        email: participant.email
      },
      message: "Password reset successfully!"
    });
  } catch (error) {
    return errorResponse(`Failed to reset password: ${error.message}`);
  }
}
__name(handleResetPassword, "handleResetPassword");
async function handleChangePassword(env, request, data) {
  try {
    if (!data.currentPassword || !data.newPassword) {
      return errorResponse("Current password and new password are required", 400);
    }
    const cookies = request.headers.get("Cookie") || "";
    const jwtMatch = cookies.match(/jwt=([^;]+)/);
    if (!jwtMatch) {
      return errorResponse("Authentication required", 401);
    }
    const jwt = jwtMatch[1];
    const payload = await verifyJWT(jwt, env);
    if (!payload) {
      return errorResponse("Invalid or expired session", 401);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, password FROM participants WHERE id = ?"
    ).bind(payload.participantId).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    const isValidPassword = await verifyPassword(data.currentPassword, participant.password);
    if (!isValidPassword) {
      return errorResponse("Current password is incorrect", 400);
    }
    const hashedPassword = await hashPassword(data.newPassword);
    await env.DB.prepare(`
      UPDATE participants 
      SET password = ?
      WHERE id = ?
    `).bind(hashedPassword, participant.id).run();
    console.log(`Password changed successfully for ${participant.email}`);
    return successResponse({
      participant: {
        full_name: participant.full_name,
        fullName: participant.full_name,
        email: participant.email
      },
      message: "Password changed successfully!"
    });
  } catch (error) {
    return errorResponse(`Failed to change password: ${error.message}`);
  }
}
__name(handleChangePassword, "handleChangePassword");
async function handleGetCurrentParticipant(env, participantId) {
  try {
    if (!participantId) {
      return errorResponse("Participant ID is required", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, participant_type FROM participants WHERE participant_id = ?"
    ).bind(participantId).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    return successResponse(participant);
  } catch (error) {
    return errorResponse(`Failed to fetch participant: ${error.message}`);
  }
}
__name(handleGetCurrentParticipant, "handleGetCurrentParticipant");
async function handleApproveParticipant(env, id) {
  try {
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, status FROM participants WHERE id = ?"
    ).bind(id).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    await env.DB.prepare(
      "UPDATE participants SET status = ? WHERE id = ?"
    ).bind("verified", id).run();
    const updatedParticipant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, participant_type FROM participants WHERE id = ?"
    ).bind(id).first();
    return successResponse({
      participant: updatedParticipant,
      message: "Participant approved successfully"
    });
  } catch (error) {
    return errorResponse(`Failed to approve participant: ${error.message}`);
  }
}
__name(handleApproveParticipant, "handleApproveParticipant");
async function handleRejectParticipant(env, id) {
  try {
    const participant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, status FROM participants WHERE id = ?"
    ).bind(id).first();
    if (!participant) {
      return errorResponse("Participant not found", 404);
    }
    await env.DB.prepare(
      "UPDATE participants SET status = ? WHERE id = ?"
    ).bind("rejected", id).run();
    const updatedParticipant = await env.DB.prepare(
      "SELECT id, participant_id, full_name, email, phone, username, status, participant_type FROM participants WHERE id = ?"
    ).bind(id).first();
    return successResponse({
      participant: updatedParticipant,
      message: "Participant rejected successfully"
    });
  } catch (error) {
    return errorResponse(`Failed to reject participant: ${error.message}`);
  }
}
__name(handleRejectParticipant, "handleRejectParticipant");
async function handleCreatePayment(env, data) {
  try {
    const paymentMethod = data.paymentMethod || "online";
    if (!data || !data.participantEmail || !data.trainingProgramId || !data.amount || !data.deliveryMode) {
      return errorResponse("Invalid payment data. Required fields: participantEmail, trainingProgramId, amount, deliveryMode", 400);
    }
    if (paymentMethod === "online" && !data.stripePaymentIntentId) {
      return errorResponse("Stripe Payment Intent ID is required for online payments", 400);
    }
    const trainingProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(data.trainingProgramId).first();
    if (!trainingProgram) {
      return errorResponse("Training program not found", 404);
    }
    const participant = await env.DB.prepare(
      "SELECT * FROM participants WHERE email = ?"
    ).bind(data.participantEmail).first();
    if (!participant) {
      return errorResponse("Participant not found with this email", 404);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const paymentResult = await env.DB.prepare(
      `INSERT INTO payments (stripe_payment_intent_id, participant_email, training_program_id, amount, currency, status, payment_method, delivery_mode, admin_verified, transaction_reference, payment_notes, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      data.stripePaymentIntentId || null,
      data.participantEmail,
      data.trainingProgramId,
      data.amount,
      data.currency || "inr",
      data.status || "pending",
      paymentMethod,
      data.deliveryMode,
      data.adminVerified ? 1 : 0,
      data.transactionReference || null,
      data.paymentNotes || null,
      now,
      now
    ).run();
    const paymentId = paymentResult.meta.last_row_id;
    const enrollmentResult = await env.DB.prepare(
      `INSERT INTO enrollments (participant_id, training_program_id, payment_id, enrollment_status, payment_status, test_completed, certificate_issued, delivery_mode, enrolled_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      participant.id,
      data.trainingProgramId,
      paymentId,
      "pending",
      // Will be updated when payment is verified
      data.status || "pending",
      0,
      0,
      data.deliveryMode,
      now,
      now
    ).run();
    const payment = await env.DB.prepare(
      "SELECT * FROM payments WHERE id = ?"
    ).bind(paymentId).first();
    const enrollment = await env.DB.prepare(
      "SELECT * FROM enrollments WHERE id = ?"
    ).bind(enrollmentResult.meta.last_row_id).first();
    return successResponse({
      payment,
      enrollment,
      message: "Payment and enrollment created successfully"
    });
  } catch (error) {
    return errorResponse(`Failed to create payment: ${error.message}`);
  }
}
__name(handleCreatePayment, "handleCreatePayment");
async function handleUpdatePaymentStatus(env, data) {
  try {
    if (!data || !data.stripePaymentIntentId || !data.status) {
      return errorResponse("Invalid request. Required fields: stripePaymentIntentId, status", 400);
    }
    const payment = await env.DB.prepare(
      "SELECT * FROM payments WHERE stripe_payment_intent_id = ?"
    ).bind(data.stripePaymentIntentId).first();
    if (!payment) {
      return errorResponse("Payment not found", 404);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (data.status === "succeeded") {
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE payments SET status = ?, updated_at = ? WHERE stripe_payment_intent_id = ?"
        ).bind(data.status, now, data.stripePaymentIntentId),
        env.DB.prepare(
          `UPDATE enrollments 
           SET enrollment_status = 'enrolled',
               payment_status = 'succeeded',
               updated_at = ?
           WHERE payment_id = ?`
        ).bind(now, payment.id)
      ]);
    } else {
      await env.DB.prepare(
        "UPDATE payments SET status = ?, updated_at = ? WHERE stripe_payment_intent_id = ?"
      ).bind(data.status, now, data.stripePaymentIntentId).run();
    }
    const updatedPayment = await env.DB.prepare(
      "SELECT * FROM payments WHERE stripe_payment_intent_id = ?"
    ).bind(data.stripePaymentIntentId).first();
    return successResponse(updatedPayment);
  } catch (error) {
    return errorResponse(`Failed to update payment status: ${error.message}`);
  }
}
__name(handleUpdatePaymentStatus, "handleUpdatePaymentStatus");
async function handleGetAllPayments(env) {
  try {
    const payments = await env.DB.prepare(`
      SELECT 
        p.*,
        part.full_name,
        tp.title as program_title
      FROM payments p
      LEFT JOIN participants part ON p.participant_email = part.email
      LEFT JOIN training_programs tp ON p.training_program_id = tp.id
      ORDER BY p.created_at DESC
    `).all();
    return successResponse(payments.results);
  } catch (error) {
    return errorResponse(`Failed to fetch payments: ${error.message}`);
  }
}
__name(handleGetAllPayments, "handleGetAllPayments");
async function handleGetPendingOfflinePayments(env) {
  try {
    const payments = await env.DB.prepare(`
      SELECT 
        p.*,
        part.full_name,
        tp.title as program_title
      FROM payments p
      LEFT JOIN participants part ON p.participant_email = part.email
      LEFT JOIN training_programs tp ON p.training_program_id = tp.id
      WHERE p.payment_method = 'offline' AND p.status = 'pending'
      ORDER BY p.created_at DESC
    `).all();
    return successResponse(payments.results);
  } catch (error) {
    return errorResponse(`Failed to fetch pending offline payments: ${error.message}`);
  }
}
__name(handleGetPendingOfflinePayments, "handleGetPendingOfflinePayments");
async function handleVerifyOfflinePayment(env, id, data) {
  try {
    const payment = await env.DB.prepare(
      "SELECT * FROM payments WHERE id = ?"
    ).bind(id).first();
    if (!payment) {
      return errorResponse("Payment not found", 404);
    }
    if (payment.payment_method !== "offline") {
      return errorResponse("Only offline payments can be verified through this endpoint", 400);
    }
    if (payment.admin_verified) {
      return errorResponse("Payment has already been verified", 400);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE payments 
         SET admin_verified = 1, 
             status = 'verified', 
             verified_by = ?, 
             verified_at = ?,
             payment_notes = ?,
             updated_at = ?
         WHERE id = ?`
      ).bind(
        data.verifiedBy || "Admin",
        now,
        data.paymentNotes || null,
        now,
        id
      ),
      env.DB.prepare(
        `UPDATE enrollments 
         SET enrollment_status = 'enrolled',
             payment_status = 'verified',
             updated_at = ?
         WHERE payment_id = ?`
      ).bind(now, id)
    ]);
    const updatedPayment = await env.DB.prepare(
      "SELECT * FROM payments WHERE id = ?"
    ).bind(id).first();
    return successResponse(updatedPayment);
  } catch (error) {
    return errorResponse(`Failed to verify offline payment: ${error.message}`);
  }
}
__name(handleVerifyOfflinePayment, "handleVerifyOfflinePayment");
async function handleRejectOfflinePayment(env, id, data) {
  try {
    const payment = await env.DB.prepare(
      "SELECT * FROM payments WHERE id = ?"
    ).bind(id).first();
    if (!payment) {
      return errorResponse("Payment not found", 404);
    }
    if (payment.payment_method !== "offline") {
      return errorResponse("Only offline payments can be rejected through this endpoint", 400);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE payments 
         SET status = 'rejected', 
             verified_by = ?, 
             verified_at = ?,
             payment_notes = ?,
             updated_at = ?
         WHERE id = ?`
      ).bind(
        data.rejectedBy || "Admin",
        now,
        data.paymentNotes || null,
        now,
        id
      ),
      env.DB.prepare(
        `UPDATE enrollments 
         SET enrollment_status = 'cancelled',
             payment_status = 'rejected',
             updated_at = ?
         WHERE payment_id = ?`
      ).bind(now, id)
    ]);
    const updatedPayment = await env.DB.prepare(
      "SELECT * FROM payments WHERE id = ?"
    ).bind(id).first();
    return successResponse(updatedPayment);
  } catch (error) {
    return errorResponse(`Failed to reject offline payment: ${error.message}`);
  }
}
__name(handleRejectOfflinePayment, "handleRejectOfflinePayment");
async function handleCreateEnrollment(env, data) {
  try {
    console.log("Creating enrollment with data:", JSON.stringify(data));
    if (!data || !data.participantId || !data.trainingProgramId || !data.deliveryMode) {
      console.error("Missing required fields:", {
        hasParticipantId: !!data?.participantId,
        hasTrainingProgramId: !!data?.trainingProgramId,
        hasDeliveryMode: !!data?.deliveryMode
      });
      return errorResponse("Invalid enrollment data. Required fields: participantId, trainingProgramId, deliveryMode", 400);
    }
    const existingEnrollment = await env.DB.prepare(
      "SELECT * FROM enrollments WHERE participant_id = ? AND training_program_id = ?"
    ).bind(data.participantId, data.trainingProgramId).first();
    if (existingEnrollment) {
      console.log("Participant already enrolled:", existingEnrollment);
      return errorResponse("Participant is already enrolled in this training program", 400);
    }
    const participant = await env.DB.prepare(
      "SELECT * FROM participants WHERE id = ?"
    ).bind(data.participantId).first();
    if (!participant) {
      console.error("Participant not found:", data.participantId);
      return errorResponse("Participant not found", 404);
    }
    const trainingProgram = await env.DB.prepare(
      "SELECT * FROM training_programs WHERE id = ?"
    ).bind(data.trainingProgramId).first();
    if (!trainingProgram) {
      console.error("Training program not found:", data.trainingProgramId);
      return errorResponse("Training program not found", 404);
    }
    console.log("Found participant and program:", { participantId: participant.id, programId: trainingProgram.id });
    let paymentId = null;
    let enrollmentStatus = data.enrollmentStatus || "pending";
    let paymentStatus = data.paymentStatus || "pending";
    if (data.paymentId) {
      const payment = await env.DB.prepare(
        "SELECT * FROM payments WHERE id = ? AND participant_email = ?"
      ).bind(data.paymentId, participant.email).first();
      if (!payment) {
        return errorResponse("Payment not found or does not belong to this participant", 403);
      }
      if (payment.training_program_id !== data.trainingProgramId) {
        return errorResponse("Payment is for a different training program", 403);
      }
      paymentId = data.paymentId;
      paymentStatus = payment.status;
      if (payment.status === "succeeded" || payment.status === "verified") {
        enrollmentStatus = "enrolled";
      }
    } else {
      const paymentMethod = data.paymentMethod || "offline";
      const adminVerified = paymentStatus === "verified" || paymentStatus === "succeeded" ? 1 : 0;
      const verifiedAt = adminVerified ? (/* @__PURE__ */ new Date()).toISOString() : null;
      let amount = trainingProgram.price || 0;
      if (data.deliveryMode === "online" && trainingProgram.online_price) {
        amount = trainingProgram.online_price;
      } else if (data.deliveryMode === "offline" && trainingProgram.offline_price) {
        amount = trainingProgram.offline_price;
      }
      try {
        const paymentResult = await env.DB.prepare(`
          INSERT INTO payments (
            participant_email, 
            training_program_id, 
            amount, 
            currency, 
            status, 
            payment_method, 
            delivery_mode,
            admin_verified,
            verified_by,
            verified_at,
            transaction_reference,
            payment_notes,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          participant.email,
          data.trainingProgramId,
          amount,
          "inr",
          paymentStatus,
          paymentMethod,
          data.deliveryMode,
          adminVerified,
          adminVerified ? "Admin (Manual Enrollment)" : null,
          verifiedAt,
          data.transactionReference || null,
          data.paymentNotes || null,
          (/* @__PURE__ */ new Date()).toISOString(),
          (/* @__PURE__ */ new Date()).toISOString()
        ).run();
        paymentId = paymentResult.meta?.last_row_id;
      } catch (paymentError) {
        console.error("Payment creation error:", paymentError);
        return errorResponse(`Failed to create payment record: ${paymentError.message}`, 500);
      }
    }
    try {
      const result = await env.DB.prepare(
        "INSERT INTO enrollments (participant_id, training_program_id, payment_id, enrollment_status, payment_status, test_completed, certificate_issued, delivery_mode, enrolled_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(
        data.participantId,
        data.trainingProgramId,
        paymentId,
        enrollmentStatus,
        paymentStatus,
        0,
        0,
        data.deliveryMode,
        (/* @__PURE__ */ new Date()).toISOString(),
        (/* @__PURE__ */ new Date()).toISOString()
      ).run();
      const enrollment = await env.DB.prepare(
        "SELECT * FROM enrollments WHERE id = ?"
      ).bind(result.meta.last_row_id).first();
      return successResponse(enrollment);
    } catch (enrollmentError) {
      console.error("Enrollment creation error:", enrollmentError);
      return errorResponse(`Failed to create enrollment record: ${enrollmentError.message}`, 500);
    }
  } catch (error) {
    console.error("Create enrollment error:", error);
    return errorResponse(`Failed to create enrollment: ${error.message}`, 500);
  }
}
__name(handleCreateEnrollment, "handleCreateEnrollment");
async function handleGetEnrollments(env, participantId = null, paymentId = null) {
  try {
    let query = `
      SELECT 
        e.*,
        p.full_name as participant_name,
        p.email as participant_email,
        tp.title as program_title,
        ts.score as test_score,
        ts.id as test_submission_id,
        CASE WHEN ts.id IS NOT NULL THEN 1 ELSE 0 END as test_completed,
        t.id as test_id,
        t.passing_score
      FROM enrollments e
      LEFT JOIN participants p ON e.participant_id = p.id
      LEFT JOIN training_programs tp ON e.training_program_id = tp.id
      LEFT JOIN test_submissions ts ON e.id = ts.enrollment_id
      LEFT JOIN tests t ON t.training_program_id = e.training_program_id AND t.is_published = 1
      WHERE 1=1
    `;
    const params = [];
    if (participantId) {
      query += " AND e.participant_id = ?";
      params.push(participantId);
    }
    if (paymentId) {
      query += " AND e.payment_id = ?";
      params.push(paymentId);
    }
    query += " ORDER BY e.enrolled_at DESC";
    const stmt = params.length > 0 ? env.DB.prepare(query).bind(...params) : env.DB.prepare(query);
    const { results } = await stmt.all();
    return successResponse(results);
  } catch (error) {
    return errorResponse(`Failed to get enrollments: ${error.message}`);
  }
}
__name(handleGetEnrollments, "handleGetEnrollments");
async function handleGetEnrollment(env, id, request) {
  try {
    const enrollment = await env.DB.prepare(
      "SELECT e.*, p.full_name as participant_name, p.email as participant_email, tp.title as program_title FROM enrollments e LEFT JOIN participants p ON e.participant_id = p.id LEFT JOIN training_programs tp ON e.training_program_id = tp.id WHERE e.id = ?"
    ).bind(id).first();
    if (!enrollment) {
      console.error(`Enrollment ${id} not found in database`);
      return errorResponse("Enrollment not found", 404);
    }
    const participantSession = await verifyAuthToken(request, env);
    if (participantSession && participantSession.participantId) {
      if (enrollment.participant_id !== participantSession.participantId) {
        return errorResponse("Access denied. This enrollment does not belong to you.", 403);
      }
      console.log(`Successfully retrieved enrollment ${id} for participant ${participantSession.participantId}`);
      return successResponse(enrollment);
    }
    console.log(`Successfully retrieved enrollment ${id} (Admin access)`);
    return successResponse(enrollment);
  } catch (error) {
    console.error(`Error fetching enrollment ${id}:`, error);
    return errorResponse(`Failed to fetch enrollment: ${error.message}`, 500);
  }
}
__name(handleGetEnrollment, "handleGetEnrollment");
async function handleUpdateEnrollmentStatus(env, enrollmentId, data) {
  try {
    const { enrollmentStatus } = data;
    if (!enrollmentStatus) {
      return errorResponse("enrollmentStatus is required", 400);
    }
    const validStatuses = ["pending", "enrolled", "completed", "cancelled", "rejected"];
    if (!validStatuses.includes(enrollmentStatus)) {
      return errorResponse("Invalid enrollment status", 400);
    }
    const enrollment = await env.DB.prepare(
      "SELECT * FROM enrollments WHERE id = ?"
    ).bind(enrollmentId).first();
    if (!enrollment) {
      return errorResponse("Enrollment not found", 404);
    }
    if (enrollmentStatus === "completed" && enrollment.payment_status !== "succeeded" && enrollment.payment_status !== "verified") {
      return errorResponse("Payment must be verified before marking training as completed", 400);
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await env.DB.prepare(
      "UPDATE enrollments SET enrollment_status = ?, updated_at = ? WHERE id = ?"
    ).bind(enrollmentStatus, now, enrollmentId).run();
    const updatedEnrollment = await env.DB.prepare(`
      SELECT 
        e.*,
        p.full_name as participant_name,
        p.email as participant_email,
        tp.title as program_title
      FROM enrollments e
      JOIN participants p ON e.participant_id = p.id
      JOIN training_programs tp ON e.training_program_id = tp.id
      WHERE e.id = ?
    `).bind(enrollmentId).first();
    return successResponse(updatedEnrollment);
  } catch (error) {
    return errorResponse(`Failed to update enrollment status: ${error.message}`);
  }
}
__name(handleUpdateEnrollmentStatus, "handleUpdateEnrollmentStatus");
async function handleRefreshToken(env, request) {
  try {
    const payload = await verifyAuthToken(request, env);
    if (!payload || payload.type !== "participant") {
      return errorResponse("Invalid or expired session", 401);
    }
    const participant = await env.DB.prepare(
      "SELECT id, status, participant_id, full_name, email FROM participants WHERE id = ?"
    ).bind(payload.participantId).first();
    if (!participant || participant.status !== "verified" && participant.status !== "active") {
      return errorResponse("Account no longer valid", 401);
    }
    const secret = env.JWT_SECRET || env.CLOUDFLARE_WORKER_API_CODE || "default-secret";
    const newToken = await generateJWT({
      participantId: participant.id,
      email: participant.email,
      type: "participant"
    }, secret, 86400);
    const csrfToken = generateCSRFToken();
    let response = successResponse({
      participant: {
        id: participant.id,
        participant_id: participant.participant_id,
        full_name: participant.full_name,
        email: participant.email,
        status: participant.status
      },
      csrfToken,
      message: "Token refreshed successfully"
    });
    response = setAuthCookie(response, newToken, 86400);
    response = setCSRFCookie(response, csrfToken);
    return response;
  } catch (error) {
    return errorResponse(`Token refresh failed: ${error.message}`, 401);
  }
}
__name(handleRefreshToken, "handleRefreshToken");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;
    if (method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-API-Code"
        }
      });
    }
    if (pathname.startsWith("/api/")) {
      if (method === "GET") {
        if (pathname === "/api/admin/stats") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          try {
            const enrollmentStats = await env.DB.prepare(`
              SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN enrollment_status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN enrollment_status = 'enrolled' THEN 1 ELSE 0 END) as active,
                SUM(CASE WHEN enrollment_status = 'completed' THEN 1 ELSE 0 END) as completed
              FROM enrollments
            `).first();
            const paymentStats = await env.DB.prepare(`
              SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN payment_status = 'succeeded' OR payment_status = 'verified' THEN 1 ELSE 0 END) as completed
              FROM payments
            `).first();
            const recentActivity = await env.DB.prepare(`
              SELECT 
                e.id,
                e.enrollment_status,
                e.enrolled_at,
                p.full_name as participant_name,
                tp.title as program_title
              FROM enrollments e
              LEFT JOIN participants p ON e.participant_id = p.id
              LEFT JOIN training_programs tp ON e.training_program_id = tp.id
              ORDER BY e.enrolled_at DESC
              LIMIT 10
            `).all();
            return successResponse({
              enrollments: enrollmentStats,
              payments: paymentStats,
              recentActivity: recentActivity.results
            });
          } catch (error) {
            return errorResponse("Failed to fetch dashboard statistics", 500);
          }
        }
        if (pathname === "/api/services") {
          return handleGetServices(env);
        }
        if (pathname.match(/^\/api\/services\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleGetService(env, id);
        }
        if (pathname === "/api/training-programs") {
          return handleGetTrainingPrograms(env);
        }
        if (pathname.match(/^\/api\/training-programs\/[\w-]+$/)) {
          const identifier = pathname.split("/").pop();
          return handleGetTrainingProgram(env, identifier);
        }
        if (pathname === "/api/participants") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetParticipants(env);
        }
        if (pathname.match(/^\/api\/participants\/\d+$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/").pop());
          return handleGetParticipant(env, id);
        }
        if (pathname === "/api/certificates") {
          const isAdminRequest = authenticateApiRequest(request, env);
          const authPayload = await verifyAuthToken(request, env);
          if (!isAdminRequest && (!authPayload || authPayload.type !== "participant")) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetCertificates(env);
        }
        if (pathname.match(/^\/api\/certificates\/\d+$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/").pop());
          return handleGetCertificate(env, id);
        }
        if (pathname.match(/^\/api\/certificates\/download\/(.+)$/)) {
          const certificateId = pathname.match(/^\/api\/certificates\/download\/(.+)$/)[1];
          return handleCertificateDownload(env, certificateId);
        }
        if (pathname === "/api/contacts") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetContacts(env);
        }
        if (pathname.match(/^\/api\/contacts\/\d+$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/").pop());
          return handleGetContact(env, id);
        }
        if (pathname === "/api/tests") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const trainingProgramId = url.searchParams.get("trainingProgramId");
          const publishedParam = url.searchParams.get("published");
          const publishedOnly = publishedParam === "true";
          return handleGetTests(env, trainingProgramId ? parseInt(trainingProgramId) : null, publishedOnly);
        }
        if (pathname.match(/^\/api\/tests\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          const authPayload = await verifyAuthToken(request, env);
          const hasParticipantAuth = authPayload && authPayload.type === "participant";
          if (!hasParticipantAuth && !authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetTest(env, id);
        }
        if (pathname.match(/^\/api\/tests\/\d+\/questions$/)) {
          const testId = parseInt(pathname.split("/")[3]);
          const authPayload = await verifyAuthToken(request, env);
          const isParticipant = authPayload && authPayload.type === "participant";
          const isAdmin = authenticateApiRequest(request, env);
          if (!isParticipant && !isAdmin) {
            return errorResponse("Authentication failed. Please log in to access test questions.", 401);
          }
          const participantId = isParticipant ? authPayload.participantId : url.searchParams.get("participantId") ? parseInt(url.searchParams.get("participantId")) : null;
          const enrollmentId = url.searchParams.get("enrollmentId") ? parseInt(url.searchParams.get("enrollmentId")) : null;
          return handleGetTestQuestions(env, testId, participantId, enrollmentId);
        }
        if (pathname.match(/^\/api\/test-sessions\/[^/]+\/time-remaining$/)) {
          const sessionToken = pathname.split("/")[3];
          return handleGetSessionTimeRemaining(env, sessionToken);
        }
        if (pathname.match(/^\/api\/test-sessions\/[^/]+$/)) {
          const sessionToken = pathname.split("/")[3];
          return handleValidateTestSession(env, sessionToken);
        }
        if (pathname === "/api/participants/me") {
          const participantId = url.searchParams.get("participantId");
          return handleGetCurrentParticipant(env, participantId);
        }
        if (pathname === "/api/participants/verify-session") {
          try {
            const payload = await verifyAuthToken(request, env);
            if (!payload || payload.type !== "participant") {
              return jsonResponse({ success: true, valid: false }, 200);
            }
            const participant = await env.DB.prepare(
              "SELECT id, status FROM participants WHERE id = ?"
            ).bind(payload.participantId).first();
            if (!participant || participant.status !== "verified" && participant.status !== "active") {
              return jsonResponse({ success: true, valid: false }, 200);
            }
            return successResponse({ valid: true, participantId: payload.participantId });
          } catch (error) {
            console.error("Session verification error:", error);
            return jsonResponse({ success: true, valid: false }, 200);
          }
        }
        if (pathname === "/api/payments") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetAllPayments(env);
        }
        if (pathname === "/api/payments/offline/pending") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          return handleGetPendingOfflinePayments(env);
        }
        if (url.pathname.match(/^\/api\/enrollments\/\d+$/) && request.method === "GET") {
          const id = parseInt(url.pathname.split("/").pop() || "0");
          const participantSession = await verifyAuthToken(request, env);
          if (participantSession && participantSession.participantId) {
            return await handleGetEnrollment(env, id, request);
          }
          const authCheck = checkAdminAuth(request, env);
          if (!authCheck.authorized) {
            return errorResponse(authCheck.message, 401);
          }
          return await handleGetEnrollment(env, id, request);
        }
        if (pathname.startsWith("/api/enrollments") && method === "GET") {
          const participantId = url.searchParams.get("participantId");
          const paymentId = url.searchParams.get("paymentId");
          if (!participantId && !paymentId) {
            const authResult = checkAdminAuth(request, env);
            if (!authResult.authorized) {
              return errorResponse(authResult.message, 401);
            }
          } else {
            const authPayload = await verifyAuthToken(request, env);
            if (!authPayload || authPayload.type !== "participant") {
              return errorResponse("Authentication required", 401);
            }
            if (participantId && parseInt(participantId) !== authPayload.participantId) {
              return errorResponse("Unauthorized access to other participant data", 403);
            }
          }
          return handleGetEnrollments(
            env,
            participantId ? parseInt(participantId) : null,
            paymentId ? parseInt(paymentId) : null
          );
        }
      }
      if (method === "POST") {
        if (pathname === "/api/participants/logout") {
          let response = successResponse({ message: "Logged out successfully" });
          response = clearAuthCookie(response);
          return response;
        }
        const authExemptPaths = [
          "/api/participants/login",
          "/api/participants/register",
          "/api/participants/verify-otp",
          "/api/participants/resend-otp",
          "/api/participants/forgot-password",
          "/api/participants/reset-password",
          "/api/contact",
          "/api/verify-certificate",
          "/api/check-status",
          "/api/participants/refresh-token",
          // Exempt refresh token endpoint
          "/api/test-sessions/create"
          // Exempt test session creation - protected by JWT auth
        ];
        const isAdminRequest = authenticateApiRequest(request, env);
        const isTestSubmission = pathname.match(/^\/api\/test-sessions\/[^/]+\/submit$/);
        if (!authExemptPaths.includes(pathname) && !isAdminRequest && !isTestSubmission) {
          const authPayload = await verifyAuthToken(request, env);
          if (authPayload && authPayload.type === "participant") {
            if (!validateCSRFToken(request)) {
              return errorResponse("CSRF token validation failed", 403);
            }
          }
        }
        let data;
        try {
          data = await request.json();
        } catch (error) {
          return errorResponse("Invalid JSON in request body", 400);
        }
        if (pathname === "/api/verify-certificate") {
          return handleVerifyCertificate(env, data);
        }
        if (pathname === "/api/check-status") {
          return handleCheckParticipantStatus(env, data);
        }
        if (pathname === "/api/contact") {
          return handleContactForm(env, data);
        }
        if (pathname === "/api/participants/register") {
          return handleParticipantRegister(env, data);
        }
        if (pathname === "/api/participants/login") {
          return handleParticipantLogin(env, data);
        }
        if (pathname === "/api/participants/verify-otp") {
          return handleVerifyOTP(env, data);
        }
        if (pathname === "/api/participants/resend-otp") {
          return handleResendOTP(env, data);
        }
        if (pathname === "/api/participants/forgot-password") {
          return handleForgotPassword(env, data);
        }
        if (pathname === "/api/participants/reset-password") {
          return handleResetPassword(env, data);
        }
        if (pathname === "/api/participants/change-password") {
          return handleChangePassword(env, request, data);
        }
        if (pathname === "/api/participants/refresh-token") {
          return handleRefreshToken(env, request);
        }
        if (pathname.match(/^\/api\/participants\/\d+\/approve$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/")[3]);
          return handleApproveParticipant(env, id);
        }
        if (pathname.match(/^\/api\/participants\/\d+\/reject$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/")[3]);
          return handleRejectParticipant(env, id);
        }
        if (pathname === "/api/payments/create") {
          return handleCreatePayment(env, data);
        }
        if (pathname === "/api/payments/update-status") {
          return handleUpdatePaymentStatus(env, data);
        }
        if (pathname.match(/^\/api\/payments\/\d+\/verify$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/")[3]);
          return handleVerifyOfflinePayment(env, id, data);
        }
        if (pathname.match(/^\/api\/payments\/\d+\/reject$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const id = parseInt(pathname.split("/")[3]);
          return handleRejectOfflinePayment(env, id, data);
        }
        if (pathname === "/api/enrollments/create") {
          return handleCreateEnrollment(env, data);
        }
        if (pathname === "/api/test-sessions/create") {
          const authPayload = await verifyAuthToken(request, env);
          if (!authPayload || authPayload.type !== "participant") {
            return errorResponse("Authentication required. Please log in to create a test session.", 401);
          }
          return handleCreateTestSession(env, data, request);
        }
        if (pathname.includes("/create") || pathname.includes("/add")) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          if (pathname === "/api/services/create") {
            return handleCreateService(env, data);
          }
          if (pathname === "/api/training-programs/create") {
            return handleCreateTrainingProgram(env, data);
          }
          if (pathname === "/api/participants/create") {
            return handleCreateParticipant(env, data);
          }
          if (pathname === "/api/certificates/create") {
            return handleCreateCertificate(env, data);
          }
          if (pathname === "/api/tests/create") {
            return handleCreateTest(env, data);
          }
        }
        if (pathname.match(/^\/api\/tests\/\d+\/questions$/)) {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Authentication failed. Invalid or missing API code.", 401);
          }
          const testId = parseInt(pathname.split("/")[3]);
          return handleCreateTestQuestion(env, testId, data);
        }
        if (pathname === "/api/test-submissions/submit") {
          return handleSubmitTest(env, data);
        }
        if (pathname.match(/^\/api\/test-sessions\/[^/]+\/submit$/)) {
          const sessionToken = pathname.split("/")[3];
          return handleSubmitTestWithSession(env, sessionToken, data, request);
        }
        if (pathname === "/api/tests/start" && request.method === "POST") {
          const { testId, participantId, enrollmentId, programId } = data;
          const ipAddress = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
          const userAgent = request.headers.get("user-agent") || "unknown";
          try {
            const enrollment = await env.DB.prepare(`
              SELECT e.*, p.status as payment_status 
              FROM enrollments e
              LEFT JOIN payments p ON e.payment_id = p.id
              WHERE e.id = ? AND e.participant_id = ?
            `).bind(enrollmentId, participantId).first();
            if (!enrollment) {
              return errorResponse("Enrollment not found", 404);
            }
            if (enrollment.payment_status !== "verified" && enrollment.payment_status !== "succeeded") {
              return errorResponse("Payment not verified", 403);
            }
            const existing = await env.DB.prepare(
              "SELECT id FROM test_submissions WHERE participant_id = ? AND test_id = ?"
            ).bind(participantId, testId).first();
            if (existing) {
              return errorResponse("Test already completed", 400);
            }
            const { sessionToken, expiresAt } = await createTestSession(
              env,
              participantId,
              testId,
              enrollmentId,
              programId,
              ipAddress,
              userAgent
            );
            return successResponse({ sessionToken, expiresAt });
          } catch (error) {
            return errorResponse(error.message, 400);
          }
        }
      }
      if (method === "DELETE") {
        if (!authenticateApiRequest(request, env)) {
          return errorResponse("Authentication failed. Invalid or missing API code.", 401);
        }
        const authPayload = await verifyAuthToken(request, env);
        if (authPayload && authPayload.type === "participant") {
          if (!validateCSRFToken(request)) {
            return errorResponse("CSRF token validation failed", 403);
          }
        }
        if (pathname.match(/^\/api\/services\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteService(env, id);
        }
        if (pathname.match(/^\/api\/training-programs\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteTrainingProgram(env, id);
        }
        if (pathname.match(/^\/api\/participants\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteParticipant(env, id);
        }
        if (pathname.match(/^\/api\/certificates\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteCertificate(env, id);
        }
        if (pathname.match(/^\/api\/contacts\/\d+$/)) {
          const id = parseInt(pathname.split("/")[3]);
          return handleDeleteContact(env, id);
        }
        if (pathname.match(/^\/api\/tests\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteTest(env, id);
        }
        if (pathname.match(/^\/api\/test-questions\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleDeleteTestQuestion(env, id);
        }
      }
      if (method === "PUT" || method === "PATCH") {
        if (!authenticateApiRequest(request, env)) {
          return errorResponse("Authentication failed. Invalid or missing API code.", 401);
        }
        const authPayload = await verifyAuthToken(request, env);
        if (authPayload && authPayload.type === "participant") {
          if (!validateCSRFToken(request)) {
            return errorResponse("CSRF token validation failed", 403);
          }
        }
        let data;
        try {
          data = await request.json();
        } catch (error) {
          return errorResponse("Invalid JSON in request body", 400);
        }
        if (pathname.match(/^\/api\/services\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateService(env, id, data);
        }
        if (pathname.match(/^\/api\/training-programs\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateTrainingProgram(env, id, data);
        }
        if (pathname.match(/^\/api\/participants\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateParticipant(env, id, data);
        }
        if (pathname.match(/^\/api\/certificates\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateCertificate(env, id, data);
        }
        if (pathname.match(/^\/api\/contacts\/\d+$/)) {
          const id = parseInt(pathname.split("/")[3]);
          return handleUpdateContactStatus(env, id, data);
        }
        if (pathname.match(/^\/api\/tests\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateTest(env, id, data);
        }
        if (pathname.match(/^\/api\/test-questions\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateTestQuestion(env, id, data);
        }
        if (pathname.match(/^\/api\/enrollments\/\d+$/)) {
          const id = parseInt(pathname.split("/").pop());
          return handleUpdateEnrollmentStatus(env, id, data);
        }
        if (pathname.match(/^\/api\/enrollments\/\d+\/status$/) && method === "PUT") {
          if (!authenticateApiRequest(request, env)) {
            return errorResponse("Unauthorized - Admin access required", 401);
          }
          const enrollmentId = parseInt(url.pathname.split("/")[3]);
          return handleUpdateEnrollmentStatus(env, enrollmentId, data);
        }
      }
      if (pathname.startsWith("/api/")) {
        return errorResponse(`API endpoint not found: ${method} ${pathname}`, 404);
      }
      return new Response("Not Found", { status: 404 });
    }
    return errorResponse("Not found", 404);
  }
};

// ../node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    return Response.json(error, {
      status: 500,
      headers: { "MF-Experimental-Error-Stack": "true" }
    });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-GElwdN/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-GElwdN/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
