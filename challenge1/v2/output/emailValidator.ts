/**
 * Email Validation Module
 * 
 * Validates email addresses according to common standards with support for:
 * - Plus addressing (user+tag@example.com)
 * - Subdomains (user@mail.example.com)
 * - Standard valid characters
 * 
 * Assumptions:
 * - TLD must be at least 2 characters (e.g., .co, .com, .museum)
 * - We follow a practical subset of RFC 5321/5322 (not the full spec which allows quoted strings)
 * - International domain names (IDN) are not supported in this implementation
 * - Maximum email length is 254 characters (per RFC 5321)
 * - Local part maximum is 64 characters
 */

// Constants for validation
export const MAX_EMAIL_LENGTH = 254;
export const MAX_LOCAL_PART_LENGTH = 64;
export const MIN_TLD_LENGTH = 2;

/**
 * Regex pattern for valid characters in the local part of an email
 * Allows: letters, numbers, dots, hyphens, underscores, plus signs
 */
export const LOCAL_PART_CHAR_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

/**
 * Regex pattern for valid domain label (part between dots)
 * Must start and end with alphanumeric, can contain hyphens in middle
 */
export const DOMAIN_LABEL_REGEX = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

/**
 * Regex pattern for single character domain labels
 */
export const SINGLE_CHAR_DOMAIN_LABEL_REGEX = /^[a-zA-Z0-9]$/;

/**
 * Validates the local part of an email address (before the @)
 * 
 * Rules:
 * - Cannot be empty
 * - Cannot exceed 64 characters
 * - Cannot start or end with a dot
 * - Cannot have consecutive dots
 * - Must contain only valid characters
 * 
 * @param localPart - The local part of the email to validate
 * @returns boolean indicating if the local part is valid
 */
export function validateLocalPart(localPart: string): boolean {
  // Check for empty or undefined
  if (!localPart || localPart.length === 0) {
    return false;
  }

  // Check maximum length
  if (localPart.length > MAX_LOCAL_PART_LENGTH) {
    return false;
  }

  // Cannot start or end with a dot
  if (localPart.startsWith('.') || localPart.endsWith('.')) {
    return false;
  }

  // Cannot have consecutive dots
  if (localPart.includes('..')) {
    return false;
  }

  // Must contain only valid characters
  if (!LOCAL_PART_CHAR_REGEX.test(localPart)) {
    return false;
  }

  return true;
}

/**
 * Validates a single domain label (part between dots in domain)
 * 
 * Rules:
 * - Cannot be empty
 * - Must start and end with alphanumeric character
 * - Can contain hyphens in the middle
 * - Cannot be all numeric (for TLD)
 * 
 * @param label - The domain label to validate
 * @param isTLD - Whether this label is the TLD (top-level domain)
 * @returns boolean indicating if the label is valid
 */
export function validateDomainLabel(label: string, isTLD: boolean = false): boolean {
  // Check for empty
  if (!label || label.length === 0) {
    return false;
  }

  // TLD must be at least MIN_TLD_LENGTH characters
  if (isTLD && label.length < MIN_TLD_LENGTH) {
    return false;
  }

  // TLD cannot be all numeric
  if (isTLD && /^\d+$/.test(label)) {
    return false;
  }

  // Single character labels just need to be alphanumeric
  if (label.length === 1) {
    return SINGLE_CHAR_DOMAIN_LABEL_REGEX.test(label);
  }

  // Multi-character labels: must match the domain label pattern
  return DOMAIN_LABEL_REGEX.test(label);
}

/**
 * Validates the domain part of an email address (after the @)
 * 
 * Rules:
 * - Cannot be empty
 * - Must have at least one dot (domain + TLD)
 * - Each label must be valid
 * - TLD must be at least 2 characters and not all numeric
 * - Cannot have consecutive dots
 * - Each label cannot exceed 63 characters
 * 
 * @param domain - The domain part of the email to validate
 * @returns boolean indicating if the domain is valid
 */
export function validateDomainPart(domain: string): boolean {
  // Check for empty or undefined
  if (!domain || domain.length === 0) {
    return false;
  }

  // Cannot start or end with a dot
  if (domain.startsWith('.') || domain.endsWith('.')) {
    return false;
  }

  // Cannot have consecutive dots
  if (domain.includes('..')) {
    return false;
  }

  // Split into labels
  const labels = domain.split('.');

  // Must have at least 2 labels (domain + TLD)
  if (labels.length < 2) {
    return false;
  }

  // Validate each label
  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    const isTLD = i === labels.length - 1;

    // Each label cannot exceed 63 characters
    if (label.length > 63) {
      return false;
    }

    if (!validateDomainLabel(label, isTLD)) {
      return false;
    }
  }

  return true;
}

/**
 * Checks if the TLD (top-level domain) is valid
 * 
 * Note: This performs structural validation only, not checking against
 * a list of actual TLDs (as new TLDs are added regularly)
 * 
 * @param domain - The full domain to extract and validate TLD from
 * @returns boolean indicating if the TLD structure is valid
 */
export function isValidTLD(domain: string): boolean {
  if (!domain || !domain.includes('.')) {
    return false;
  }

  const parts = domain.split('.');
  const tld = parts[parts.length - 1];

  // TLD must be at least 2 characters
  if (tld.length < MIN_TLD_LENGTH) {
    return false;
  }

  // TLD cannot be all numeric
  if (/^\d+$/.test(tld)) {
    return false;
  }

  // TLD must be alphanumeric (hyphens allowed in middle for IDN ASCII)
  return DOMAIN_LABEL_REGEX.test(tld) || SINGLE_CHAR_DOMAIN_LABEL_REGEX.test(tld);
}

/**
 * Extracts the local part from an email address
 * 
 * @param email - The email address
 * @returns The local part or null if invalid format
 */
export function extractLocalPart(email: string): string | null {
  if (!email || typeof email !== 'string') {
    return null;
  }

  const atIndex = email.indexOf('@');
  if (atIndex === -1) {
    return null;
  }

  return email.substring(0, atIndex);
}

/**
 * Extracts the domain part from an email address
 * 
 * @param email - The email address
 * @returns The domain part or null if invalid format
 */
export function extractDomainPart(email: string): string | null {
  if (!email || typeof email !== 'string') {
    return null;
  }

  const atIndex = email.indexOf('@');
  if (atIndex === -1) {
    return null;
  }

  return email.substring(atIndex + 1);
}

/**
 * Main email validation function
 * 
 * Validates an email address according to practical standards
 * 
 * @param email - The email address to validate
 * @returns boolean indicating if the email is valid
 */
export function validateEmail(email: string): boolean {
  // Check for null, undefined, or non-string
  if (!email || typeof email !== 'string') {
    return false;
  }

  // Trim whitespace
  const trimmedEmail = email.trim();

  // Check for empty string after trim
  if (trimmedEmail.length === 0) {
    return false;
  }

  // Check maximum email length
  if (trimmedEmail.length > MAX_EMAIL_LENGTH) {
    return false;
  }

  // Must contain exactly one @
  const atCount = (trimmedEmail.match(/@/g) || []).length;
  if (atCount !== 1) {
    return false;
  }

  // Extract parts
  const localPart = extractLocalPart(trimmedEmail);
  const domainPart = extractDomainPart(trimmedEmail);

  // Validate both parts exist
  if (!localPart || !domainPart) {
    return false;
  }

  // Validate local part
  if (!validateLocalPart(localPart)) {
    return false;
  }

  // Validate domain part
  if (!validateDomainPart(domainPart)) {
    return false;
  }

  return true;
}

// Default export for convenience
export default validateEmail;
