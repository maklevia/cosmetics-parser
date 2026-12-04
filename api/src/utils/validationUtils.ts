import { ValidationError } from "@api/errors/AppError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 255;
const PASSWORD_MIN_LENGTH = 8;
// bcrypt only processes the first 72 bytes of a password.
const PASSWORD_MAX_BYTES = 72;

export function validateEmail(email: unknown): string {
  if (typeof email !== "string") {
    throw new ValidationError("A valid email is required");
  }

  const trimmedEmail = email.trim();

  if (trimmedEmail.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(trimmedEmail)) {
    throw new ValidationError("A valid email is required");
  }

  return trimmedEmail;
}

export function validatePassword(password: unknown, fieldName = "Password"): string {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    throw new ValidationError(
      `${fieldName} must be at least ${PASSWORD_MIN_LENGTH} characters`,
    );
  }

  if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    throw new ValidationError(`${fieldName} must be at most ${PASSWORD_MAX_BYTES} bytes`);
  }

  return password;
}
