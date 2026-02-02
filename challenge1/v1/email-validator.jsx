import React, { useState } from 'react';

// ============================================
// EMAIL VALIDATION IMPLEMENTATION
// ============================================

/**
 * Validates an email address according to common email format rules.
 */
function validateEmail(email) {
  if (typeof email !== 'string' || email.length === 0) {
    return false;
  }

  const trimmedEmail = email.trim();
  
  if (trimmedEmail.length > 254) {
    return false;
  }

  const atIndex = trimmedEmail.lastIndexOf('@');
  
  if (atIndex <= 0 || atIndex === trimmedEmail.length - 1) {
    return false;
  }
  
  if (trimmedEmail.indexOf('@') !== atIndex) {
    return false;
  }

  const localPart = trimmedEmail.substring(0, atIndex);
  const domainPart = trimmedEmail.substring(atIndex + 1);

  if (!isValidLocalPart(localPart)) {
    return false;
  }

  if (!isValidDomain(domainPart)) {
    return false;
  }

  return true;
}

function isValidLocalPart(local) {
  if (local.length === 0 || local.length > 64) {
    return false;
  }

  if (local.startsWith('.') || local.endsWith('.')) {
    return false;
  }

  if (local.includes('..')) {
    return false;
  }

  const localPartRegex = /^[a-zA-Z0-9._%+-]+$/;
  return localPartRegex.test(local);
}

function isValidDomain(domain) {
  if (domain.length === 0 || domain.length > 253) {
    return false;
  }

  if (domain.startsWith('.') || domain.endsWith('.') ||
      domain.startsWith('-') || domain.endsWith('-')) {
    return false;
  }

  if (domain.includes('..')) {
    return false;
  }

  if (!domain.includes('.')) {
    return false;
  }

  const labels = domain.split('.');
  
  const tld = labels[labels.length - 1];
  if (tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) {
    return false;
  }

  for (const label of labels) {
    if (!isValidDomainLabel(label)) {
      return false;
    }
  }

  return true;
}

function isValidDomainLabel(label) {
  if (label.length === 0 || label.length > 63) {
    return false;
  }

  if (label.startsWith('-') || label.endsWith('-')) {
    return false;
  }

  const labelRegex = /^[a-zA-Z0-9-]+$/;
  return labelRegex.test(label);
}

// ============================================
// TEST CASES
// ============================================

const testCases = [
  // Valid emails
  { email: 'user@example.com', expected: true, category: 'Valid - Standard' },
  { email: 'john.doe@example.com', expected: true, category: 'Valid - Standard' },
  { email: 'user+tag@example.com', expected: true, category: 'Valid - Plus Addressing' },
  { email: 'user+newsletter@example.com', expected: true, category: 'Valid - Plus Addressing' },
  { email: 'user@mail.example.com', expected: true, category: 'Valid - Subdomains' },
  { email: 'user@subdomain.mail.example.com', expected: true, category: 'Valid - Subdomains' },
  { email: 'user_name@example.com', expected: true, category: 'Valid - Special Chars' },
  { email: 'user-name@example.com', expected: true, category: 'Valid - Special Chars' },
  { email: 'user%name@example.com', expected: true, category: 'Valid - Special Chars' },
  { email: 'a@b.co', expected: true, category: 'Valid - Minimal' },
  { email: 'User@Example.COM', expected: true, category: 'Valid - Mixed Case' },
  
  // Invalid emails
  { email: '', expected: false, category: 'Invalid - Empty' },
  { email: 'userexample.com', expected: false, category: 'Invalid - Missing @' },
  { email: 'user@@example.com', expected: false, category: 'Invalid - Multiple @' },
  { email: 'user@name@example.com', expected: false, category: 'Invalid - Multiple @' },
  { email: '@example.com', expected: false, category: 'Invalid - @ Position' },
  { email: 'user@', expected: false, category: 'Invalid - @ Position' },
  { email: '.user@example.com', expected: false, category: 'Invalid - Dots' },
  { email: 'user.@example.com', expected: false, category: 'Invalid - Dots' },
  { email: 'user..name@example.com', expected: false, category: 'Invalid - Dots' },
  { email: 'user name@example.com', expected: false, category: 'Invalid - Characters' },
  { email: 'user<name>@example.com', expected: false, category: 'Invalid - Characters' },
  { email: 'user@example', expected: false, category: 'Invalid - No TLD' },
  { email: 'user@example.c', expected: false, category: 'Invalid - Short TLD' },
  { email: 'user@example.123', expected: false, category: 'Invalid - Numeric TLD' },
  { email: 'user@-example.com', expected: false, category: 'Invalid - Domain Hyphen' },
  { email: 'user@example-.com', expected: false, category: 'Invalid - Domain Hyphen' },
];

// ============================================
// REACT COMPONENT
// ============================================

export default function EmailValidator() {
  const [email, setEmail] = useState('');
  const [showTests, setShowTests] = useState(false);

  const isValid = email.length > 0 ? validateEmail(email) : null;
  
  const testResults = testCases.map(tc => ({
    ...tc,
    result: validateEmail(tc.email),
    passed: validateEmail(tc.email) === tc.expected
  }));
  
  const passedCount = testResults.filter(t => t.passed).length;
  const totalCount = testResults.length;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-6 text-blue-400">Email Validator</h1>
        
        {/* Interactive Tester */}
        <div className="bg-gray-800 rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Test an Email</h2>
          <input
            type="text"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter an email to validate..."
            className="w-full px-4 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
          />
          {isValid !== null && (
            <div className={`mt-3 px-4 py-2 rounded ${isValid ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
              {isValid ? '✓ Valid email address' : '✗ Invalid email address'}
            </div>
          )}
        </div>

        {/* Test Suite Toggle */}
        <button
          onClick={() => setShowTests(!showTests)}
          className="mb-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded font-medium transition-colors"
        >
          {showTests ? 'Hide' : 'Show'} Test Suite ({passedCount}/{totalCount} passing)
        </button>

        {/* Test Results */}
        {showTests && (
          <div className="bg-gray-800 rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Test Results</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {testResults.map((test, idx) => (
                <div 
                  key={idx}
                  className={`p-3 rounded text-sm font-mono ${test.passed ? 'bg-green-900/30' : 'bg-red-900/30'}`}
                >
                  <span className={test.passed ? 'text-green-400' : 'text-red-400'}>
                    {test.passed ? '✓' : '✗'}
                  </span>
                  <span className="ml-2 text-gray-400">{test.category}:</span>
                  <span className="ml-2">"{test.email || '(empty)'}"</span>
                  <span className="ml-2 text-gray-500">
                    → expected {test.expected.toString()}, got {test.result.toString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Code Section */}
        <div className="mt-6 bg-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Implementation Code</h2>
          <pre className="bg-gray-950 p-4 rounded overflow-x-auto text-sm text-gray-300">
{`function validateEmail(email) {
  if (typeof email !== 'string' || email.length === 0) {
    return false;
  }

  const trimmedEmail = email.trim();
  
  if (trimmedEmail.length > 254) return false;

  const atIndex = trimmedEmail.lastIndexOf('@');
  
  if (atIndex <= 0 || atIndex === trimmedEmail.length - 1) {
    return false;
  }
  
  if (trimmedEmail.indexOf('@') !== atIndex) return false;

  const localPart = trimmedEmail.substring(0, atIndex);
  const domainPart = trimmedEmail.substring(atIndex + 1);

  return isValidLocalPart(localPart) && isValidDomain(domainPart);
}

function isValidLocalPart(local) {
  if (local.length === 0 || local.length > 64) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (local.includes('..')) return false;
  return /^[a-zA-Z0-9._%+-]+$/.test(local);
}

function isValidDomain(domain) {
  if (domain.length === 0 || domain.length > 253) return false;
  if (domain.startsWith('.') || domain.endsWith('.')) return false;
  if (domain.startsWith('-') || domain.endsWith('-')) return false;
  if (domain.includes('..') || !domain.includes('.')) return false;

  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  
  if (tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) return false;

  return labels.every(isValidDomainLabel);
}

function isValidDomainLabel(label) {
  if (label.length === 0 || label.length > 63) return false;
  if (label.startsWith('-') || label.endsWith('-')) return false;
  return /^[a-zA-Z0-9-]+$/.test(label);
}`}
          </pre>
        </div>
      </div>
    </div>
  );
}
