# /plan-feature

Turn a reviewed spec into a bottom-up, ordered implementation plan and save it to `specs/<feature-name>-plan.md`.

## Usage
/plan-feature <feature-name>

Requires an existing spec at `specs/<feature-name>.md`.

## What to produce

A plan document at `specs/<feature-name>-plan.md` with these sections:

### 1. What Already Exists (Do Not Rebuild)
List any existing routes, services, models, config constants, or components that can be reused as-is.

### 2. Ordered Implementation Steps
Numbered, bottom-up steps (models → services → controllers → routes → frontend config → frontend services → Redux → components). Each step must name:
- The exact file to create or edit
- The exact change (field to add, function to write, import to add)

### 3. Tests to Write (tests-first recommended)
For each new backend endpoint: one integration test file entry.
For each new frontend thunk/component: one unit test entry.

### 4. Verification Checklist
Manual steps to confirm the feature works end-to-end in the running app.

## Rules
- Bottom-up only: never add a route before its service exists
- Reuse existing patterns — do not invent new abstractions
- Each step should be independently reviewable
- Do NOT write any code — plan only
