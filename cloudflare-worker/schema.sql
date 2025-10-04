

CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    features TEXT NOT NULL
);


CREATE TABLE IF NOT EXISTS training_programs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    duration TEXT NOT NULL,
    price REAL DEFAULT 0,
    online_price REAL DEFAULT 0,
    offline_price REAL DEFAULT 0,
    delivery_mode TEXT DEFAULT 'both',
    image_path TEXT
);


CREATE INDEX IF NOT EXISTS idx_training_programs_slug ON training_programs(slug);


CREATE TABLE IF NOT EXISTS participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant_id TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, 
    status TEXT DEFAULT 'pending_verification', 
    participant_type TEXT DEFAULT 'registered', 
    training_program_id INTEGER,
    enrollment_date TEXT, 
    email_verified INTEGER DEFAULT 0,
    otp TEXT,
    otp_expiry TEXT, 
    reset_password_token TEXT,
    reset_password_expiry TEXT, 
    FOREIGN KEY (training_program_id) REFERENCES training_programs(id)
);

CREATE INDEX IF NOT EXISTS idx_participants_email ON participants(email);
CREATE INDEX IF NOT EXISTS idx_participants_username ON participants(username);
CREATE INDEX IF NOT EXISTS idx_participants_participant_id ON participants(participant_id);


CREATE TABLE IF NOT EXISTS otp_verifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    otp TEXT NOT NULL, 
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL 
);

CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_verifications(email);
CREATE INDEX IF NOT EXISTS idx_otp_created_at ON otp_verifications(created_at);


CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stripe_payment_intent_id TEXT,
    participant_email TEXT NOT NULL,
    training_program_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    currency TEXT DEFAULT 'inr',
    status TEXT DEFAULT 'pending',
    payment_method TEXT DEFAULT 'online',
    delivery_mode TEXT NOT NULL,
    admin_verified INTEGER DEFAULT 0,
    verified_by TEXT,
    verified_at TEXT, 
    transaction_reference TEXT,
    payment_notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL, 
    FOREIGN KEY (training_program_id) REFERENCES training_programs(id)
);

CREATE INDEX IF NOT EXISTS idx_payments_email ON payments(participant_email);
CREATE INDEX IF NOT EXISTS idx_payments_stripe_pi ON payments(stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);


CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant_id INTEGER NOT NULL,
    training_program_id INTEGER NOT NULL,
    payment_id INTEGER,
    enrollment_status TEXT DEFAULT 'pending', 
    payment_status TEXT DEFAULT 'pending',
    test_completed INTEGER DEFAULT 0,
    test_score REAL,
    certificate_issued INTEGER DEFAULT 0,
    delivery_mode TEXT NOT NULL,
    enrolled_at TEXT NOT NULL, 
    updated_at TEXT NOT NULL, 
    FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
    FOREIGN KEY (training_program_id) REFERENCES training_programs(id),
    FOREIGN KEY (payment_id) REFERENCES payments(id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_participant ON enrollments(participant_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_program ON enrollments(training_program_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_payment ON enrollments(payment_id);


CREATE TABLE IF NOT EXISTS certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    certificate_id TEXT UNIQUE NOT NULL,
    enrollment_id INTEGER,
    participant_id INTEGER NOT NULL,
    training_program_id INTEGER NOT NULL,
    full_name TEXT, 
    training_title TEXT, 
    issue_date TEXT NOT NULL, 
    expiry_date TEXT, 
    certificate_path TEXT,
    created_at TEXT, 
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
    FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
    FOREIGN KEY (training_program_id) REFERENCES training_programs(id)
);

CREATE INDEX IF NOT EXISTS idx_certificates_certificate_id ON certificates(certificate_id);
CREATE INDEX IF NOT EXISTS idx_certificates_participant ON certificates(participant_id);
CREATE INDEX IF NOT EXISTS idx_certificates_enrollment ON certificates(enrollment_id);


CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TEXT NOT NULL 
);

CREATE INDEX IF NOT EXISTS idx_contacts_status ON contacts(status);
CREATE INDEX IF NOT EXISTS idx_contacts_created_at ON contacts(created_at);


CREATE TABLE IF NOT EXISTS tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    training_program_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    passing_score INTEGER DEFAULT 70, 
    time_limit_minutes INTEGER, 
    is_published INTEGER DEFAULT 0, 
    created_at TEXT NOT NULL, 
    updated_at TEXT NOT NULL, 
    FOREIGN KEY (training_program_id) REFERENCES training_programs(id)
);

CREATE INDEX IF NOT EXISTS idx_tests_program ON tests(training_program_id);
CREATE INDEX IF NOT EXISTS idx_tests_published ON tests(is_published);


CREATE TABLE IF NOT EXISTS test_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_id INTEGER NOT NULL,
    question_text TEXT NOT NULL,
    question_type TEXT NOT NULL, 
    options TEXT, 
    correct_answer TEXT, 
    points INTEGER DEFAULT 1,
    display_order INTEGER DEFAULT 0,
    FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_test_questions_test ON test_questions(test_id);
CREATE INDEX IF NOT EXISTS idx_test_questions_order ON test_questions(test_id, display_order);


CREATE TABLE IF NOT EXISTS test_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_token TEXT UNIQUE NOT NULL,
    participant_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    enrollment_id INTEGER NOT NULL,
    program_id INTEGER,
    expires_at TEXT NOT NULL, 
    status TEXT DEFAULT 'active',
    ip_address TEXT,
    user_agent TEXT,
    browser_fingerprint TEXT,
    completed_at TEXT, 
    FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
    FOREIGN KEY (test_id) REFERENCES tests(id),
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_test_sessions_token ON test_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_test_sessions_participant ON test_sessions(participant_id);
CREATE INDEX IF NOT EXISTS idx_test_sessions_status ON test_sessions(status);


CREATE TABLE IF NOT EXISTS test_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    participant_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    enrollment_id INTEGER NOT NULL,
    session_id INTEGER,
    answers TEXT NOT NULL, 
    score REAL NOT NULL, 
    total_points INTEGER NOT NULL,
    earned_points INTEGER,
    passed INTEGER DEFAULT 0, 
    submitted_at TEXT NOT NULL, 
    FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
    FOREIGN KEY (test_id) REFERENCES tests(id),
    FOREIGN KEY (enrollment_id) REFERENCES enrollments(id) ON DELETE CASCADE,
    FOREIGN KEY (session_id) REFERENCES test_sessions(id)
);

CREATE INDEX IF NOT EXISTS idx_test_submissions_participant ON test_submissions(participant_id);
CREATE INDEX IF NOT EXISTS idx_test_submissions_test ON test_submissions(test_id);
CREATE INDEX IF NOT EXISTS idx_test_submissions_enrollment ON test_submissions(enrollment_id);


CREATE TABLE IF NOT EXISTS security_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL, 
    session_id INTEGER,
    participant_id INTEGER,
    test_id INTEGER,
    details TEXT, 
    severity TEXT DEFAULT 'medium', 
    created_at TEXT NOT NULL, 
    FOREIGN KEY (session_id) REFERENCES test_sessions(id),
    FOREIGN KEY (participant_id) REFERENCES participants(id),
    FOREIGN KEY (test_id) REFERENCES tests(id)
);

CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(event_type);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity);
CREATE INDEX IF NOT EXISTS idx_security_events_created_at ON security_events(created_at);