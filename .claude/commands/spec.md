# /spec

Generate a precise, testable feature spec and save it to `specs/<feature-name>.md`.

## Usage
/spec <feature-name>

## What to produce

A spec document at `specs/<feature-name>.md` with these sections:

### 1. Overview
One paragraph: what the feature does and why.

### 2. Acceptance Criteria
Numbered list of testable statements. Each criterion must be falsifiable — "the user can X" not "the feature should support X".

### 3. Edge Cases
Explicit list of boundary conditions and how each should behave.

### 4. API Contract (backend changes)
For each new or modified endpoint:
- Method + path
- Auth required (yes/no)
- Request body schema
- Success response shape `{ success, message, data }`
- Error responses (status + message)

### 5. State Shape (frontend changes)
New Redux slice state shape and thunk signatures.

### 6. File List
Exhaustive list of files to create or modify, one per line, with a one-line description of the change.

## Rules
- Follow the existing architecture: routes → controllers → services → models (backend); config → service → Redux slice → component (frontend)
- Use `createAppError(message, statusCode)` for all thrown backend errors
- All responses use `{ success: boolean, message: string, data: any }`
- Auth checks in services, not controllers
- Do NOT write any code — spec only
