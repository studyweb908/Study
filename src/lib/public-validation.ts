export type ValidationResult = {
  valid: boolean;
  errors: Record<string, string>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function validateLoginInput(input: {
  email: string;
  password: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const email = input.email.trim();
  if (!email) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (!input.password) {
    errors.password = "Password is required.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSignupInput(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const email = input.email.trim();

  if (name.length < 2) {
    errors.name = "Please enter your full name (at least 2 characters).";
  } else if (name.length > 80) {
    errors.name = "Name must be 80 characters or fewer.";
  }

  if (!email) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (input.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  } else if (input.password.length > 128) {
    errors.password = "Password must be 128 characters or fewer.";
  }

  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (!input.acceptedTerms) {
    errors.acceptedTerms =
      "You must accept the Terms and Conditions and Privacy Policy to continue.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateResetPasswordInput(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.token.trim()) {
    errors.token = "A valid reset token is required.";
  }
  if (input.password.length < 6) {
    errors.password = "New password must be at least 6 characters.";
  } else if (input.password.length > 128) {
    errors.password = "New password must be 128 characters or fewer.";
  }
  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = "Passwords do not match.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateContactInput(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
  website?: string; // honeypot field
}): ValidationResult & { isSpam: boolean } {
  if (input.website && input.website.trim().length > 0) {
    return { valid: false, isSpam: true, errors: {} };
  }

  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const subject = input.subject.trim();
  const message = input.message.trim();

  if (name.length < 2) {
    errors.name = "Please enter your name.";
  } else if (name.length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }

  if (!email) {
    errors.email = "Email address is required.";
  } else if (!isValidEmail(email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (subject.length < 3) {
    errors.subject = "Please enter a brief subject (at least 3 characters).";
  } else if (subject.length > 140) {
    errors.subject = "Subject must be 140 characters or fewer.";
  }

  if (message.length < 15) {
    errors.message = "Please enter a message of at least 15 characters.";
  } else if (message.length > 3000) {
    errors.message = "Message must be 3,000 characters or fewer.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    isSpam: false,
    errors,
  };
}

export type RateLimitState = {
  timestamps: number[];
};

export function checkSlidingWindowRateLimit(
  state: RateLimitState,
  nowMs: number,
  windowMs: number,
  maxRequests: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const cutoff = nowMs - windowMs;
  state.timestamps = state.timestamps.filter((t) => t > cutoff);
  if (state.timestamps.length >= maxRequests) {
    const oldest = state.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  state.timestamps.push(nowMs);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - state.timestamps.length),
    retryAfterSeconds: 0,
  };
}
