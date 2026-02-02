import {
  validateEmail,
  validateLocalPart,
  validateDomainPart,
  validateDomainLabel,
  isValidTLD,
  extractLocalPart,
  extractDomainPart,
  MAX_EMAIL_LENGTH,
  MAX_LOCAL_PART_LENGTH,
  MIN_TLD_LENGTH,
} from './emailValidator';

describe('Email Validator', () => {
  // ============================================
  // Main validateEmail function tests
  // ============================================
  describe('validateEmail', () => {
    describe('valid emails', () => {
      const validEmails = [
        'simple@example.com',
        'very.common@example.com',
        'disposable.style.email.with+symbol@example.com',
        'other.email-with-hyphen@example.com',
        'fully-qualified-domain@example.com',
        'user.name+tag+sorting@example.com',
        'x@example.com', // one-letter local part
        'example-indeed@strange-example.com',
        'example@s.example', // short subdomain
        'user@mail.example.com', // subdomain
        'user@subdomain.mail.example.com', // multiple subdomains
        'user+mailbox@example.com', // plus addressing
        'user+mailbox/department=shipping@example.com',
        'customer/department=shipping@example.com',
        '!def!xyz%abc@example.com', // special characters allowed in local
        '_somename@example.com', // underscore at start
        'user@example.co', // two-letter TLD
        'user@example.museum', // long TLD
        'user@123.example.com', // numeric subdomain
        'user@example-domain.com', // hyphen in domain
        'test.email.with.dots@example.com',
      ];

      test.each(validEmails)('should validate: %s', (email) => {
        expect(validateEmail(email)).toBe(true);
      });
    });

    describe('invalid emails', () => {
      const invalidEmails = [
        '', // empty
        '   ', // whitespace only
        'plainaddress', // no @ symbol
        '@no-local-part.com', // no local part
        'no-domain@', // no domain
        'user@', // no domain
        '@', // just @
        'user@@example.com', // double @
        'user@example@example.com', // multiple @
        '.startswithdot@example.com', // starts with dot
        'endswithdot.@example.com', // ends with dot
        'two..dots@example.com', // consecutive dots in local
        'user@.example.com', // domain starts with dot
        'user@example.com.', // domain ends with dot
        'user@example..com', // consecutive dots in domain
        'user@-example.com', // domain starts with hyphen
        'user@example-.com', // domain label ends with hyphen
        'user@example.c', // TLD too short (1 char)
        'user@example.123', // numeric TLD
        'user@example', // no TLD
        'user@.com', // no domain name
        'user name@example.com', // space in local part
        'user@exam ple.com', // space in domain
        '<user>@example.com', // angle brackets
        'user@[123.123.123.123]', // IP literal (not supported in this impl)
        '"user"@example.com', // quoted string (not supported)
      ];

      test.each(invalidEmails)('should reject: "%s"', (email) => {
        expect(validateEmail(email)).toBe(false);
      });
    });

    describe('edge cases', () => {
      test('should reject null', () => {
        expect(validateEmail(null as unknown as string)).toBe(false);
      });

      test('should reject undefined', () => {
        expect(validateEmail(undefined as unknown as string)).toBe(false);
      });

      test('should reject non-string types', () => {
        expect(validateEmail(123 as unknown as string)).toBe(false);
        expect(validateEmail({} as unknown as string)).toBe(false);
        expect(validateEmail([] as unknown as string)).toBe(false);
      });

      test('should handle emails with leading/trailing whitespace', () => {
        expect(validateEmail('  user@example.com  ')).toBe(true);
      });

      test('should reject email exceeding max length', () => {
        const longLocal = 'a'.repeat(65);
        const email = `${longLocal}@example.com`;
        expect(validateEmail(email)).toBe(false);
      });

      test('should reject email with total length exceeding 254 characters', () => {
        const longLocal = 'a'.repeat(64);
        const longDomain = 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(63) + '.com';
        const email = `${longLocal}@${longDomain}`;
        expect(email.length).toBeGreaterThan(MAX_EMAIL_LENGTH);
        expect(validateEmail(email)).toBe(false);
      });
    });

    describe('plus addressing', () => {
      test('should accept plus addressing', () => {
        expect(validateEmail('user+tag@example.com')).toBe(true);
        expect(validateEmail('user+@example.com')).toBe(true);
        expect(validateEmail('user+tag+subtag@example.com')).toBe(true);
        expect(validateEmail('test+newsletter@gmail.com')).toBe(true);
      });
    });

    describe('subdomains', () => {
      test('should accept emails with subdomains', () => {
        expect(validateEmail('user@mail.example.com')).toBe(true);
        expect(validateEmail('user@subdomain.mail.example.com')).toBe(true);
        expect(validateEmail('user@a.b.c.d.example.com')).toBe(true);
      });
    });
  });

  // ============================================
  // validateLocalPart tests
  // ============================================
  describe('validateLocalPart', () => {
    describe('valid local parts', () => {
      test('should accept simple alphanumeric', () => {
        expect(validateLocalPart('user')).toBe(true);
        expect(validateLocalPart('user123')).toBe(true);
        expect(validateLocalPart('123user')).toBe(true);
      });

      test('should accept dots in middle', () => {
        expect(validateLocalPart('user.name')).toBe(true);
        expect(validateLocalPart('first.middle.last')).toBe(true);
      });

      test('should accept special characters', () => {
        expect(validateLocalPart('user+tag')).toBe(true);
        expect(validateLocalPart('user-name')).toBe(true);
        expect(validateLocalPart('user_name')).toBe(true);
        expect(validateLocalPart("user!#$%&'*+/=?^_`{|}~-name")).toBe(true);
      });

      test('should accept single character', () => {
        expect(validateLocalPart('x')).toBe(true);
      });
    });

    describe('invalid local parts', () => {
      test('should reject empty string', () => {
        expect(validateLocalPart('')).toBe(false);
      });

      test('should reject null/undefined', () => {
        expect(validateLocalPart(null as unknown as string)).toBe(false);
        expect(validateLocalPart(undefined as unknown as string)).toBe(false);
      });

      test('should reject starting with dot', () => {
        expect(validateLocalPart('.user')).toBe(false);
      });

      test('should reject ending with dot', () => {
        expect(validateLocalPart('user.')).toBe(false);
      });

      test('should reject consecutive dots', () => {
        expect(validateLocalPart('user..name')).toBe(false);
      });

      test('should reject exceeding max length', () => {
        const longLocal = 'a'.repeat(65);
        expect(validateLocalPart(longLocal)).toBe(false);
      });

      test('should reject invalid characters', () => {
        expect(validateLocalPart('user name')).toBe(false); // space
        expect(validateLocalPart('user<name')).toBe(false); // angle bracket
        expect(validateLocalPart('user>name')).toBe(false);
        expect(validateLocalPart('user(name')).toBe(false); // parentheses
        expect(validateLocalPart('user)name')).toBe(false);
        expect(validateLocalPart('user[name')).toBe(false); // brackets
        expect(validateLocalPart('user]name')).toBe(false);
        expect(validateLocalPart('user\\name')).toBe(false); // backslash
        expect(validateLocalPart('user,name')).toBe(false); // comma
        expect(validateLocalPart('user;name')).toBe(false); // semicolon
        expect(validateLocalPart('user:name')).toBe(false); // colon
        expect(validateLocalPart('user"name')).toBe(false); // quote
      });
    });
  });

  // ============================================
  // validateDomainPart tests
  // ============================================
  describe('validateDomainPart', () => {
    describe('valid domains', () => {
      test('should accept standard domains', () => {
        expect(validateDomainPart('example.com')).toBe(true);
        expect(validateDomainPart('example.org')).toBe(true);
        expect(validateDomainPart('example.net')).toBe(true);
      });

      test('should accept domains with subdomains', () => {
        expect(validateDomainPart('mail.example.com')).toBe(true);
        expect(validateDomainPart('a.b.c.example.com')).toBe(true);
      });

      test('should accept two-letter TLDs', () => {
        expect(validateDomainPart('example.co')).toBe(true);
        expect(validateDomainPart('example.uk')).toBe(true);
      });

      test('should accept long TLDs', () => {
        expect(validateDomainPart('example.museum')).toBe(true);
        expect(validateDomainPart('example.photography')).toBe(true);
      });

      test('should accept hyphens in middle of labels', () => {
        expect(validateDomainPart('my-example.com')).toBe(true);
        expect(validateDomainPart('example-domain.com')).toBe(true);
      });

      test('should accept numeric subdomains', () => {
        expect(validateDomainPart('123.example.com')).toBe(true);
        expect(validateDomainPart('sub1.sub2.example.com')).toBe(true);
      });
    });

    describe('invalid domains', () => {
      test('should reject empty string', () => {
        expect(validateDomainPart('')).toBe(false);
      });

      test('should reject null/undefined', () => {
        expect(validateDomainPart(null as unknown as string)).toBe(false);
        expect(validateDomainPart(undefined as unknown as string)).toBe(false);
      });

      test('should reject domain without TLD', () => {
        expect(validateDomainPart('localhost')).toBe(false);
        expect(validateDomainPart('example')).toBe(false);
      });

      test('should reject single-character TLD', () => {
        expect(validateDomainPart('example.c')).toBe(false);
      });

      test('should reject numeric TLD', () => {
        expect(validateDomainPart('example.123')).toBe(false);
      });

      test('should reject starting with dot', () => {
        expect(validateDomainPart('.example.com')).toBe(false);
      });

      test('should reject ending with dot', () => {
        expect(validateDomainPart('example.com.')).toBe(false);
      });

      test('should reject consecutive dots', () => {
        expect(validateDomainPart('example..com')).toBe(false);
      });

      test('should reject label starting with hyphen', () => {
        expect(validateDomainPart('-example.com')).toBe(false);
      });

      test('should reject label ending with hyphen', () => {
        expect(validateDomainPart('example-.com')).toBe(false);
      });

      test('should reject label exceeding 63 characters', () => {
        const longLabel = 'a'.repeat(64);
        expect(validateDomainPart(`${longLabel}.com`)).toBe(false);
      });
    });
  });

  // ============================================
  // validateDomainLabel tests
  // ============================================
  describe('validateDomainLabel', () => {
    describe('valid labels', () => {
      test('should accept alphanumeric labels', () => {
        expect(validateDomainLabel('example')).toBe(true);
        expect(validateDomainLabel('example123')).toBe(true);
        expect(validateDomainLabel('123example')).toBe(true);
      });

      test('should accept single character', () => {
        expect(validateDomainLabel('a')).toBe(true);
        expect(validateDomainLabel('1')).toBe(true);
      });

      test('should accept hyphens in middle', () => {
        expect(validateDomainLabel('my-domain')).toBe(true);
        expect(validateDomainLabel('a-b-c')).toBe(true);
      });
    });

    describe('invalid labels', () => {
      test('should reject empty', () => {
        expect(validateDomainLabel('')).toBe(false);
      });

      test('should reject starting with hyphen', () => {
        expect(validateDomainLabel('-example')).toBe(false);
      });

      test('should reject ending with hyphen', () => {
        expect(validateDomainLabel('example-')).toBe(false);
      });
    });

    describe('TLD-specific validation', () => {
      test('should reject single character TLD', () => {
        expect(validateDomainLabel('c', true)).toBe(false);
      });

      test('should reject numeric TLD', () => {
        expect(validateDomainLabel('123', true)).toBe(false);
      });

      test('should accept valid TLD', () => {
        expect(validateDomainLabel('com', true)).toBe(true);
        expect(validateDomainLabel('co', true)).toBe(true);
        expect(validateDomainLabel('museum', true)).toBe(true);
      });
    });
  });

  // ============================================
  // isValidTLD tests
  // ============================================
  describe('isValidTLD', () => {
    test('should return true for valid TLDs', () => {
      expect(isValidTLD('example.com')).toBe(true);
      expect(isValidTLD('example.co')).toBe(true);
      expect(isValidTLD('example.museum')).toBe(true);
    });

    test('should return false for single-char TLD', () => {
      expect(isValidTLD('example.c')).toBe(false);
    });

    test('should return false for numeric TLD', () => {
      expect(isValidTLD('example.123')).toBe(false);
    });

    test('should return false for domain without dot', () => {
      expect(isValidTLD('localhost')).toBe(false);
    });

    test('should return false for empty/null', () => {
      expect(isValidTLD('')).toBe(false);
      expect(isValidTLD(null as unknown as string)).toBe(false);
    });
  });

  // ============================================
  // extractLocalPart tests
  // ============================================
  describe('extractLocalPart', () => {
    test('should extract local part correctly', () => {
      expect(extractLocalPart('user@example.com')).toBe('user');
      expect(extractLocalPart('user.name+tag@example.com')).toBe('user.name+tag');
    });

    test('should return null for invalid input', () => {
      expect(extractLocalPart('')).toBe(null);
      expect(extractLocalPart('noemail')).toBe(null);
      expect(extractLocalPart(null as unknown as string)).toBe(null);
    });
  });

  // ============================================
  // extractDomainPart tests
  // ============================================
  describe('extractDomainPart', () => {
    test('should extract domain part correctly', () => {
      expect(extractDomainPart('user@example.com')).toBe('example.com');
      expect(extractDomainPart('user@mail.example.com')).toBe('mail.example.com');
    });

    test('should return null for invalid input', () => {
      expect(extractDomainPart('')).toBe(null);
      expect(extractDomainPart('noemail')).toBe(null);
      expect(extractDomainPart(null as unknown as string)).toBe(null);
    });
  });

  // ============================================
  // Constants tests
  // ============================================
  describe('Constants', () => {
    test('should have correct constant values', () => {
      expect(MAX_EMAIL_LENGTH).toBe(254);
      expect(MAX_LOCAL_PART_LENGTH).toBe(64);
      expect(MIN_TLD_LENGTH).toBe(2);
    });
  });
});
