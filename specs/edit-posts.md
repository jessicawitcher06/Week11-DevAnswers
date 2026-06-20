# Spec: Edit Your Own Posts

## 1. Overview

Authors can edit the content of their own questions and answers directly on the individual question detail page. An edit affordance (pencil icon) is shown only to the author of a post. Editing happens inline — the content is replaced with a pre-filled form, and saving persists the change immediately without a full page reload. After a post has been edited, it shows an "edited" indicator. Editing is intentionally restricted to the question detail page and is not available from list/feed views.

---

## 2. Acceptance Criteria

1. On the question detail page, a logged-in user who is the author of the question sees a pencil icon near the question title/metadata.
2. Clicking the pencil icon replaces the question display with an inline edit form pre-filled with the current title, description, and tags.
3. Saving a valid edit persists the changes to the backend and immediately updates the displayed content without a full page reload.
4. After saving, the question shows an "edited" indicator (e.g., small italic text "edited"). A question loaded from the server with `isEdited: true` (edited in a previous session) also shows the indicator immediately on page load.
5. Clicking Cancel discards changes and restores the original display.
6. Submitting an empty title or empty description is prevented (client-side validation with an error message).
7. On the same question detail page, a logged-in user who is the author of an answer sees a pencil icon next to their answer.
8. Clicking the pencil icon on an answer replaces the answer display with an inline edit form pre-filled with the current answer text.
9. Saving a valid answer edit persists the change and immediately updates the displayed answer.
10. After saving, the answer shows an "edited" indicator. An answer loaded with `isEdited: true` also shows the indicator immediately on page load.
11. Submitting an empty answer text is prevented.
12. Only the author sees the pencil icon — a different logged-in user sees no edit affordance on another user's question or answer.
13. The server rejects an edit by a non-author with HTTP 403.
14. The pencil icon does not appear on question cards in the home feed or any list view — only on the detail page.
15. A post that has never been edited does not show the "edited" indicator.

---

## 3. Edge Cases

| Scenario | Expected behaviour |
|---|---|
| Author submits blank title | Form shows validation error; no network request sent |
| Author submits blank answer text | Form shows validation error; no network request sent |
| Non-author sends `PUT /api/questions/:id` directly | Server returns 403 |
| Non-author sends `PUT /api/answers/:answerId` directly | Server returns 403 |
| Unauthenticated user sends PUT request | Server returns 401 |
| Edit question with tags — add/remove tags | Tags array updated correctly; orphan tags not cleaned up (out of scope) |
| User edits a post, then edits it again | `isEdited` stays `true`; "edited" indicator stays |
| Admin edits another user's post | Server accepts (admin bypass in existing auth pattern) |

---

## 4. API Contract

Both endpoints already exist. The only change is backend model and service to support the `isEdited` flag.

### `PUT /api/questions/:id` *(existing, extended)*
- **Auth required**: yes
- **Request body**: `{ title, description, tags }` where `tags` is an array of tag name strings. The backend service resolves these names to Tag ObjectIds (finding existing tags or creating new ones), matching the same pattern used in question creation.
- **Success (200)**:
  ```json
  { "success": true, "message": "Question updated", "data": { /* updated Question document */ } }
  ```
  The returned document now includes `"isEdited": true`.
- **Errors**:
  - `401` — no/invalid token
  - `403` — requester is not the author (and not admin)
  - `404` — question not found

---

### `PUT /api/answers/:answerId` *(existing, extended)*
- **Auth required**: yes
- **Request body**: `{ answerText }`
- **Success (200)**:
  ```json
  { "success": true, "message": "Answer updated", "data": { /* updated Answer document */ } }
  ```
  The returned document now includes `"isEdited": true`.
- **Errors**:
  - `401` — no/invalid token
  - `403` — requester is not the author (and not admin)
  - `404` — answer not found

---

## 5. State Shape (Frontend)

No new Redux slice needed. The existing `questionSlice` is extended.

### New thunks added to `questionSlice`
```js
updateQuestion({ questionId, title, description, tags })
// → merges updated fields (title, description, tags, isEdited) into state.currentQuestion
// → does NOT replace the entire currentQuestion object (answers array must be preserved)

updateAnswer({ answerId, answerText })
// → replaces the matching answer by _id inside the answers array in state
```

### State changes
`currentQuestion` and its answers already live in `questionSlice`. After a successful question edit, merge only the returned fields into `currentQuestion` — do not overwrite the answers array. After a successful answer edit, replace the matching answer object in the answers array by `_id`.

---

## 6. File List

### Backend — modified files
| File | Change |
|---|---|
| `devanswers-backend/src/models/Question.js` | Add `isEdited: { type: Boolean, default: false }` |
| `devanswers-backend/src/models/Answer.js` | Add `isEdited: { type: Boolean, default: false }` |
| `devanswers-backend/src/services/questionService.js` | In `updateQuestionService`: resolve tag name strings to ObjectIds (find-or-create, same as create flow), include `isEdited: true` in the update payload |
| `devanswers-backend/src/services/answerService.js` | Set `answer.isEdited = true` before saving in `updateAnswerService` |

### Frontend — modified files
| File | Change |
|---|---|
| `devanswers-frontend/src/config/config.js` | `QUESTION_API.UPDATE` and `ANSWER_API.UPDATE` already exist — no change needed |
| `devanswers-frontend/src/services/questionService.js` | Add `updateQuestion(questionId, data, token)` function |
| `devanswers-frontend/src/services/answerService.js` | Add `updateAnswer(answerId, data, token)` function |
| `devanswers-frontend/src/reducers/questionSlice.js` | Add `updateQuestion` and `updateAnswer` async thunks; handle fulfilled cases |
| `devanswers-frontend/src/components/Question/QuestionContent.jsx` | Add pencil icon, inline edit form, Cancel/Save, `(edited)` badge |
| `devanswers-frontend/src/components/Answer/AnswerList.jsx` | Add pencil icon per answer, inline edit form, Cancel/Save, `(edited)` badge |

---

## 7. Implementation Plan

Ordered bottom-up: data model first, then backend service changes, then frontend service/Redux layer, then UI.

### Step 1 — Question model (`devanswers-backend/src/models/Question.js`)
Add `isEdited: { type: Boolean, default: false }`. This field tracks whether a question has ever been saved via the edit endpoint.

### Step 2 — Answer model (`devanswers-backend/src/models/Answer.js`)
Add `isEdited: { type: Boolean, default: false }`. Same purpose for answers.

### Step 3 — Question service (`devanswers-backend/src/services/questionService.js`)
In `updateQuestionService`, add `isEdited: true` to the `findByIdAndUpdate` payload alongside `title`, `description`, and `tags`. The existing service already handles tag name → ObjectId resolution (find-or-create), so no change to that logic is needed — only the extra field is added.

### Step 4 — Answer service (`devanswers-backend/src/services/answerService.js`)
In `updateAnswerService`, set `answer.isEdited = true` before calling `answer.save()`. The existing service already fetches the answer document and validates authorship, so this is a one-line addition.

*At this point the backend is complete. Both PUT endpoints now return `isEdited: true` on every successful edit, and the server-side authorship check (403 for non-authors) was already in place.*

### Step 5 — Frontend question service (`devanswers-frontend/src/services/questionService.js`)
Add `updateQuestion(questionId, { title, description, tags }, token)` — a PUT call to `QUESTION_API.UPDATE(questionId)` with an `Authorization` header. Tags are passed as a comma-separated string (matching what `updateQuestionService` expects).

### Step 6 — Frontend answer service (`devanswers-frontend/src/services/answerService.js`)
Add `updateAnswer(answerId, { answerText }, token)` — a PUT call to `ANSWER_API.UPDATE(answerId)` with an `Authorization` header.

### Step 7 — Question slice (`devanswers-frontend/src/reducers/questionSlice.js`)
Add two async thunks:
- `updateQuestion({ questionId, title, description, tags })` — calls the question service; on fulfilled, merges only `{ title, description, tags, isEdited }` into `state.currentQuestion` without replacing the whole object (preserves the answers array).
- `updateAnswer({ answerId, answerText })` — calls the answer service; on fulfilled, finds the matching answer by `_id` in `state.currentQuestion.answers` and replaces it.

### Step 8 — QuestionContent (`devanswers-frontend/src/components/Question/QuestionContent.jsx`)
- Compute `isAuthor`: `userInfo && userInfo.userId === question.author._id.toString()`.
- Add local state: `isEditing`, `editTitle`, `editDescription`, `editTags`, `editError`.
- `handleEditOpen`: set all edit fields from current question values; join tags array with `", "`.
- `handleEditSave`: validate non-empty title and description; dispatch `updateQuestion` with tags as the comma-separated string from the form field; close form on success.
- Render: pencil icon (`FaPencilAlt`) shown to author when not editing; `(edited)` badge (`question.isEdited`) in the title; inline form (three `Form.Control` fields + Save/Cancel) replaces the read view when `isEditing` is true.

### Step 9 — AnswerList (`devanswers-frontend/src/components/Answer/AnswerList.jsx`)
- Add local state: `editingAnswerId`, `editText`, `editError`.
- `handleEditOpen(answer)`: set `editingAnswerId` to `answer._id` and `editText` to `answer.answerText`.
- `handleEditSave(answerId)`: validate non-empty text; dispatch `updateAnswer`; clear `editingAnswerId` on success.
- In the `answers.map()`: when `editingAnswerId === answer._id`, render a textarea + Save/Cancel; otherwise render the normal read view with the pencil icon (shown only when `userInfo.userId === answer.author._id.toString()`) and the `(edited)` badge (`answer.isEdited`).
