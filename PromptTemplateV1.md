# Prompt Engineering Template
## Based on Anthropic's Complex Prompt Structure (Chapter 9)

This template follows the 10-element structure from the Anthropic prompt engineering tutorial. Use this for each challenge iteration (v1, v2, v3...).

---

## Template Structure

### Element 1: Task Context
*Give Claude context about the role and overarching goals. Place early in the prompt.*

```
You are an expert [ROLE] specializing in [DOMAIN]. Your goal is to [PRIMARY_OBJECTIVE].
```

---

### Element 2: Tone Context
*Optional. Define the tone if important to the task.*

```
Maintain a [professional/technical/friendly] tone. [Additional tone instructions if needed].
```

---

### Element 3: Detailed Task Description & Rules
*Expand on specific tasks and rules. Give Claude an "out" if uncertain.*

```
Here are the requirements for this task:
- [REQUIREMENT_1]
- [REQUIREMENT_2]
- [REQUIREMENT_3]

Important rules:
- [RULE_1]
- [RULE_2]
- If you are unsure about any requirement, state your assumptions clearly.
```

---

### Element 4: Examples
*Provide at least one ideal example. Use XML tags. More examples = better results.*

```
<example>
[SHOW_IDEAL_INPUT_AND_OUTPUT]
</example>
```

---

### Element 5: Input Data
*Include any data Claude needs to process, wrapped in XML tags.*

```
<input_data>
[YOUR_VARIABLE_CONTENT_HERE]
</input_data>
```

---

### Element 6: Immediate Task Description
*Remind Claude exactly what to do. Place near end of prompt.*

```
Now, [SPECIFIC_ACTION_TO_TAKE].
```

---

### Element 7: Precognition (Think Step-by-Step)
*For complex tasks, ask Claude to reason before answering.*

```
Before writing the code, think through your approach step by step in <thinking></thinking> tags.
```

---

### Element 8: Output Formatting
*Specify exact format for response. Place near end.*

```
Format your response as follows:
- Put your reasoning in <thinking></thinking> tags
- Put the complete code in <code></code> tags
- Put test cases in <tests></tests> tags
```

---

### Element 9: Prefill (Optional)
*Start Claude's response to guide format. Goes in assistant turn.*

```
<thinking>
```

---

## Full Prompt Template for Code Generation Challenges

```
You are an expert software developer specializing in [LANGUAGE/FRAMEWORK]. Your goal is to write clean, well-structured, production-ready code.

Maintain a technical and precise tone. Include comments only where they add clarity.

Here are the requirements for this task:
<requirements>
- [REQUIREMENT_1]
- [REQUIREMENT_2]
- [REQUIREMENT_3]
- [REQUIREMENT_4]
</requirements>

Important rules:
- Write complete, runnable code with all necessary imports
- Follow best practices for [LANGUAGE/FRAMEWORK]
- Handle edge cases appropriately
- Include TypeScript types if applicable
- If any requirement is ambiguous, state your assumption and proceed

<example>
[OPTIONAL: Show an example of similar code or expected behavior]
</example>

Now, implement the solution that meets all requirements above.

Before writing the code, think through your approach step by step.

Format your response as follows:
- Put your step-by-step reasoning in <thinking></thinking> tags
- Put the complete implementation code in <code></code> tags
- Put comprehensive test cases in <tests></tests> tags
```

# Revised Prompt Template 
The above is the template that I used at the beginning of the assignment, having created this template based on the Anthropic prompt engineering tutorial. However, I found that the formatting requirements at the end of the prompt caused serious issues in the outputs. I think these might be helpful for using API calls to clause, I think they confuse claude on the web. 