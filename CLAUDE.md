# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**DevAnswers** — a full-stack Stack Overflow-style Q&A platform for developers with AI-powered features. Two packages: `devanswers-frontend` (React + Redux) and `devanswers-backend` (Express + MongoDB).

## Commands

### Backend (`cd devanswers-backend`)
```bash
npm install
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, GEMINI_API_KEY
npm run dev                 # nodemon dev server on port 3000
npm start                   # production
npm run populate            # seed database
npm test                    # Vitest suite
npx vitest run tests/integration/questions.test.js  # single test file
```

### Frontend (`cd devanswers-frontend`)
```bash
npm install
npm run dev                 # Vite dev server on http://localhost:5173
npm run build
npm run lint
npm test                    # Vitest suite
npx vitest run tests/unit/components/QuestionCard.test.jsx  # single test file
```

### Required Environment Variables (backend `.env`)
| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 3000) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing key |
| `JWT_EXPIRATION` | Token TTL (e.g. `7d`) |
| `GEMINI_API_KEY` | Google Gemini AI (only for AI features) |

## Architecture

### Backend: Request Flow
```
HTTP → Route (src/routes/) → Controller (src/controllers/) → Service (src/services/) → Mongoose Model (src/models/) → MongoDB
```
All responses use `{ success: boolean, message: string, data: any }`. Errors go through `src/middleware/errorHandler.js` with the same shape.

- **Routes** define endpoints and apply `authHandler` middleware to protected routes.
- **Controllers** are thin: extract params from `req`, call a service, return JSON.
- **Services** contain all business logic, DB queries, and authorization checks.
- `createAppError(message, statusCode)` (`src/utils/createAppError.js`) is used for all thrown errors.
- `req.user` (set by `authHandler`) provides `{ id, isAdmin }` for auth checks.

Authorization pattern in services:
```javascript
if (item.author.toString() !== user.id.toString() && !user.isAdmin)
  throw createAppError("Not authorized", 403);
```

### Frontend: Data Flow
```
Component → Redux async thunk (src/reducers/) → Service (src/services/) → axiosInstance → Backend
```
- **`src/api/axiosInstance.js`** — Axios instance with base URL `http://localhost:3000/api`; add `Authorization: Bearer <token>` header in service calls.
- **`src/config/config.js`** — All API endpoint path constants (`AUTH_API`, `QUESTION_API`, `ANSWER_API`, `TAG_API`, `AI_API`, `USER_API`).
- **Redux slices** (`src/reducers/`): `userSlice` (auth), `questionSlice` (questions + answers), `themeSlice` (dark/light mode), `bookmarkSlice` (saved questions).
- Thunks read token from `getState().user.userInfo.token`.

Thunk pattern:
```javascript
export const doSomething = createAsyncThunk(
  "slice/doSomething",
  async (arg, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo;
      return await someAPI(arg, token);
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);
```

### Testing

**Backend** — Vitest + Supertest + `mongodb-memory-server`. Integration tests spin up an in-memory MongoDB; 60s timeout configured. Unit tests in `tests/unit/`, integration in `tests/integration/`.

**Frontend** — Vitest + React Testing Library + MSW (Mock Service Worker). Mock handlers in `tests/mocks/handlers.js`. Unit tests in `tests/unit/`, integration in `tests/integration/`.

## Key Models

| Model | Key fields |
|---|---|
| `User` | `name`, `email`, `password` (hashed), `isAdmin`, `bookmarkedQuestions[]→Question` |
| `Question` | `title`, `description`, `tags[]→Tag`, `author→User`, `upvotes[]→User`, `downvotes[]→User`, `voteCount`, `views`, `isEdited` |
| `Answer` | `questionId→Question`, `answerText`, `author→User`, `upvotes[]→User`, `downvotes[]→User`, `voteCount`, `isEdited` |
| `Tag` | `name` |

## AI Features

- **Improve Question** — `POST /api/questions/improve` uses Gemini to enhance title/description/tags.
- **Summarize Answers** — `POST /api/answers/summarize` uses Gemini to summarize 3+ answers into 3-5 sentences.
- Client: `src/utils/geminiClient.js`; AI service calls in `src/services/questionService.js` and `answerService.js`.

## In-Scope Features (Assignment)

Two features to implement per `assignment/assignment.md`:
1. **Bookmark Questions** — save/unsave per user, visible on profile, auth required, bookmark icon reflects state.
2. **Edit Posts** — authors can edit questions (title/description/tags) and answers (text) on the detail page only, with pencil icon and "edited" indicator.

Follow existing patterns: backend (routes → controllers → services → models), frontend (config endpoint → service → Redux thunk → component).

## Codebase State (from brainstorm exploration)

### What already exists — do NOT rebuild
- `PUT /api/questions/:id` → `updateQuestion` controller → `updateQuestionService` (auth-checked, updates title/description/tags)
- `PUT /api/answers/:answerId` → `updateAnswer` controller → `updateAnswerService` (auth-checked, updates answerText)
- `QUESTION_API.UPDATE(id)` and `ANSWER_API.UPDATE(answerId)` already in `devanswers-frontend/src/config/config.js`
- No `/api/users` routes exist yet — create `src/routes/userRoutes.js` and register in `src/routes/index.js`

### What needs to be added

**Bookmarks (backend):**
- `User` model: add `bookmarkedQuestions: [{ type: Schema.Types.ObjectId, ref: 'Question' }]`
- New functions in `src/services/userService.js`: `toggleBookmarkService`, `getBookmarkedQuestionsService`
- New `src/controllers/userController.js`: `toggleBookmark`, `getBookmarkedQuestions`
- New `src/routes/userRoutes.js`: `POST /bookmarks/:questionId` and `GET /bookmarks` (both protected)

**Edit indicator (backend):**
- `Question` model: add `isEdited: { type: Boolean, default: false }`
- `Answer` model: add `isEdited: { type: Boolean, default: false }`
- `updateQuestionService`: include `isEdited: true` in the `findByIdAndUpdate` payload
- `updateAnswerService`: set `answer.isEdited = true` before saving

**Bookmarks (frontend):**
- Add `USER_API.TOGGLE_BOOKMARK` and `USER_API.GET_BOOKMARKS` to `src/config/config.js`
- New `src/services/bookmarkService.js`
- New `src/reducers/bookmarkSlice.js` (state: `bookmarkedIds`, `bookmarkedQuestions`)
- Bookmark icon in `QuestionCard` and `QuestionContent` (logged-in users only)
- "Saved Questions" section in `src/pages/Profile/Profile.jsx`
- Dispatch `fetchBookmarks` on app load when user is logged in

**Edit UI (frontend):**
- Add `updateQuestion` and `updateAnswer` service functions
- Add `updateQuestion` and `updateAnswer` thunks to `questionSlice`
- Pencil icon + inline edit form in `QuestionContent` (question author only, detail page only)
- Pencil icon + inline edit form in `AnswerList` (answer author only, detail page only)
- `(edited)` badge when `isEdited === true`
