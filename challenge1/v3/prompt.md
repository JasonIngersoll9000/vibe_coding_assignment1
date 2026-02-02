## Changes from V2

For v3, I made three main changes:

- I included sample inputs/outputs so the model knows exactly what to expect
- I asked for better error messages - Instead of just returning true/false, I asked for an object that explains *why* an email is invalid (like "consecutive dots not allowed")
- I asked for a README.md So the output includes documentation on how to use the code

Prompt:

You are an expert TypeScript developer specializing in validation libraries. Your goal is to write clean, well-documented, production-ready code.

Maintain a technical and precise tone.

<requirements>
- Create an email validation module with:
  - Main [validateEmail](cci:1://file:///c:/Users/Jason%20Ingersoll/OneDrive%20-%20Northeastern%20University/assignment%201%20Vibe%20Coding/challenge1/v1/email-validator.jsx:6:0-42:1) function returning `{ isValid: boolean, error?: string }`
  - Exported helper functions for unit testing: [validateLocalPart](cci:1://file:///c:/Users/Jason%20Ingersoll/OneDrive%20-%20Northeastern%20University/assignment%201%20Vibe%20Coding/challenge1/v2/output/emailValidator.ts:38:0-78:1), [validateDomainPart](cci:1://file:///c:/Users/Jason%20Ingersoll/OneDrive%20-%20Northeastern%20University/assignment%201%20Vibe%20Coding/challenge1/v2/output/emailValidator.ts:118:0-172:1), [isValidTLD](cci:1://file:///c:/Users/Jason%20Ingersoll/OneDrive%20-%20Northeastern%20University/assignment%201%20Vibe%20Coding/challenge1/v2/output/emailValidator.ts:174:0-203:1)
  - Exported constants for limits (MAX_EMAIL_LENGTH, etc.)
- Handle edge cases:
  - Plus addressing (user+tag@example.com)
  - Subdomains (user@mail.example.com)  
  - Consecutive dots, leading/trailing dots
  - Invalid characters with specific error messages
- Include JSDoc comments on all exported functions
- Provide 100% test coverage with Jest
</requirements>

<example>
validateEmail("user+tag@mail.example.com") 
→ { isValid: true }

validateEmail("user..name@example.com")
→ { isValid: false, error: "Local part cannot contain consecutive dots" }
</example>

Important rules:
- Write complete, runnable TypeScript code
- Include ALL configuration files (package.json, tsconfig.json, jest.config.js)
- Include a README.md with usage examples
- If any requirement is ambiguous, state your assumption

Now, implement the email validation module.

Before writing code, think through your approach step by step.

Format your response:
- Put reasoning in <thinking></thinking> tags
- Put each file in separate <file path="..."></file> tags
- Put test results summary in <results></results> tags


The result was that claude failed to complete the request, due to the complexity of the prompt. I think this is about the upper end of what can be achieved through a single prompt. 