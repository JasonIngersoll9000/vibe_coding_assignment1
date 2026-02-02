# Challenge 2: React Data Table - Version Summary

## Version 1

A minimal prompt asking for a data table with sorting, filtering, and pagination. Produced a working 291-line JSX component with Tailwind CSS and sample data. However, it used plain JavaScript instead of TypeScript, hardcoded the data structure, and had no project configuration.

## Version 2

Used the full Anthropic-style template with detailed context and XML formatting. Got proper TypeScript with generics and a package.json, but the output bloated to 562 lines with inline styles. The project was missing CRA boilerplate and could not run. More structure in the prompt led to worse usability.

## Version 3

A concise prompt requesting TypeScript, Tailwind, generics, and a single file. Produced a 373-line component with proper types, clean styling, sample data, and exported interfaces. It combined v1's simplicity with v2's type safety.

## What Made Prompts Better

Prompt complexity did not improve output quality. V3 worked best by being specific about what mattered (TypeScript, Tailwind, single file) without over-constraining the model. Explicit output format requests ("single working file") were more effective than listing config files.

## Code Quality Comparison

V1 was readable but lacked types. V2 was type-safe but bloated and incomplete. V3 achieved the best balance: type-safe, well-styled, and immediately runnable. The simpler prompt led to better code.
