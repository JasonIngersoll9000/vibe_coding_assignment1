# Challenge 1: Email Validation - Version Summary

## V1: Baseline Prompt

**Prompt approach:** Used the basic template structure with `<requirements>` tags and requested `<thinking>`, `<code>`, and `<tests>` output formatting. Followed the provided prompt template closely.

**Code quality:** Generated solid TypeScript with good separation of concerns (helper functions for local part, domain, and label validation). Included 26 test cases covering standard emails, plus addressing, subdomains, and common invalid patterns. However, required a follow-up prompt to get runnable output—the initial response was documentation-style code blocks rather than an executable artifact.

**What worked:** Clear requirements, step-by-step thinking request, structured output tags.
**What didn't:** No configuration files, helper functions weren't exported, needed manual intervention to run.

---

## V2: Improved Testability

**Prompt changes:** Added explicit requirements for exported helper functions, configuration files (package.json, tsconfig.json, jest.config.js), and requested an executable artifact upfront instead of requiring a follow-up.

**Code quality:** Significantly better—102 tests with 100% line coverage. Proper project structure with all config files included. Added utility functions (`extractLocalPart`, `extractDomainPart`) and exported constants for limits. Code was immediately runnable with `npm install && npm test` (after minor config path fixes).

**What made it better:** Being explicit about deliverables (config files, exports) and requesting executable output upfront eliminated the back-and-forth from v1.

---

## V3: Attempted Enhancement

**Prompt changes:** Added concrete input/output examples using `<example>` tags, requested structured error reporting (returning `{ isValid: boolean, error?: string }` instead of just boolean), and asked for a README.md with documentation.

**Code quality:** The prompt was too complex—Claude failed to complete the request in a single response. This represents the upper limit of what can be achieved in one prompt for this task.

**Lesson learned:** There's a trade-off between prompt comprehensiveness and successful execution. V2 hit the sweet spot; V3 overreached. A better approach would be to implement v3's features incrementally across multiple prompts rather than all at once.

---

## Key Takeaways

| Version | Tests | Coverage | Config Files | Runnable First Try |
|---------|-------|----------|--------------|-------------------|
| V1      | 26    | N/A      | None         | No                |
| V2      | 102   | 100%     | Complete     | Yes (minor fixes) |
| V3      | -     | -        | -            | Failed            |

**Best practices identified:**
1. Be explicit about all expected output files
2. Request executable/runnable output directly
3. Export functions for testability
4. Don't overload a single prompt—iterate incrementally
