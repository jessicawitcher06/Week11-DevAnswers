# Spec: Bookmark Questions

## 1. Overview

Logged-in users can bookmark (save) questions they want to return to, and unsave them at any time. The bookmark state is per-user and persists across sessions. Saved questions are visible in a dedicated section on the user's profile page. Bookmark icons appear on both the question list and the question detail page, and immediately reflect the current saved state without a full page reload.

---

## 2. Acceptance Criteria

1. A logged-in user sees a bookmark icon on every question card in the list view and on the individual question detail page.
2. The bookmark icon has two distinct visual states: unfilled (not saved) and filled/active (saved).
3. Clicking the bookmark icon on an unsaved question saves it; clicking again unsaves it. The icon updates immediately without a full page reload.
4. An anonymous (unauthenticated) user does not see bookmark icons.
5. Bookmarking requires authentication — a request without a valid token is rejected with HTTP 401.
6. Saved questions are per-user: user A's bookmarks have no effect on user B's bookmarks.
7. The user's profile page has a "Saved Questions" section that lists all bookmarked questions using the existing question-list UI (same visual pattern as the home feed).
8. From the Saved Questions section, the user can click a question to open its detail page, or unsave it via the bookmark icon. Unsaving immediately removes the question from the list without a full page reload.
9. When the user has no saved questions, the profile shows a friendly empty-state message (e.g., "No saved questions yet.").
10. On login or app load with a valid session, the frontend fetches the user's bookmarks so all bookmark icons render in the correct saved state right away.
11. A bookmark that has been saved persists after the user logs out and back in.
12. Bookmarking a question that does not exist returns HTTP 404.

---

## 3. Edge Cases

| Scenario | Expected behaviour |
|---|---|
| User bookmarks the same question twice (double-click) | Second call unsaves it (toggle); idempotent on the DB side |
| User is not logged in and tries to bookmark | No icon rendered; direct API call returns 401 |
| Question is deleted after being bookmarked | The bookmark entry remains in the User document but the question won't appear in the populated list (filter out nulls) |
| User has 0 saved questions | Profile shows "No saved questions yet." |
| `fetchBookmarks` called but user is not logged in | Thunk is not dispatched; no network call made |
| Network error while toggling | Icon reverts to pre-click state; error handled gracefully |
| User logs out | Bookmark state (`bookmarkedIds`, `bookmarkedQuestions`) is cleared so a subsequent login shows a clean slate |

---

## 4. API Contract

### `POST /api/users/bookmarks/:questionId`
Toggle bookmark for the authenticated user.

- **Auth required**: yes (`authHandler` middleware)
- **URL params**: `questionId` — MongoDB ObjectId
- **Request body**: none
- **Success (200)**:
  ```json
  { "success": true, "message": "Question bookmarked", "data": { "bookmarked": true } }
  ```
  or when unsaving:
  ```json
  { "success": true, "message": "Bookmark removed", "data": { "bookmarked": false } }
  ```
- **Errors**:
  - `401` — no/invalid token
  - `404` — question does not exist

---

### `GET /api/users/bookmarks`
Return all bookmarked questions for the authenticated user.

- **Auth required**: yes
- **Request body**: none
- **Success (200)**:
  ```json
  {
    "success": true,
    "message": "Bookmarked questions retrieved",
    "data": [ /* array of populated Question documents (author, tags) */ ]
  }
  ```
- **Errors**:
  - `401` — no/invalid token

---

## 5. State Shape (Frontend)

### New slice: `bookmarkSlice`
```js
{
  bookmarkedIds: [],        // string[] — question IDs the user has saved
  bookmarkedQuestions: [],  // Question[] — full populated documents for profile display
  loading: false,
  error: null
}
```

### Thunks
```js
fetchBookmarks()                        // GET /api/users/bookmarks
toggleBookmark({ questionId })         // POST /api/users/bookmarks/:questionId
```

### Reducer logic for `toggleBookmark` fulfilled
- If response `data.bookmarked === true`: add `questionId` to `bookmarkedIds`
- If response `data.bookmarked === false`: remove `questionId` from `bookmarkedIds` and remove the matching entry from `bookmarkedQuestions`

### On logout
The `bookmarkSlice` must listen for the `logout` action (from `userSlice`) and reset all bookmark state to its initial value.

### Selectors used by components
- `state.bookmarks.bookmarkedIds.includes(questionId)` — to determine icon fill state

---

## 6. File List

### Backend — new files
| File | Change |
|---|---|
| `devanswers-backend/src/routes/userRoutes.js` | New — defines POST and GET bookmark routes with `authHandler` |
| `devanswers-backend/src/controllers/userController.js` | New — `toggleBookmark`, `getBookmarkedQuestions` controller functions |

### Backend — modified files
| File | Change |
|---|---|
| `devanswers-backend/src/models/User.js` | Add `bookmarkedQuestions` array field |
| `devanswers-backend/src/services/userService.js` | Add `toggleBookmarkService`, `getBookmarkedQuestionsService` |
| `devanswers-backend/src/routes/index.js` | Register `/users` → `userRoutes` |

### Frontend — new files
| File | Change |
|---|---|
| `devanswers-frontend/src/services/bookmarkService.js` | New — `toggleBookmark`, `getBookmarkedQuestions` API calls |
| `devanswers-frontend/src/reducers/bookmarkSlice.js` | New — Redux slice with thunks and reducers |

### Frontend — modified files
| File | Change |
|---|---|
| `devanswers-frontend/src/config/config.js` | Add `USER_API.TOGGLE_BOOKMARK`, `USER_API.GET_BOOKMARKS` |
| `devanswers-frontend/src/store/store.js` | Register `bookmarkSlice` reducer |
| `devanswers-frontend/src/App.jsx` | Dispatch `fetchBookmarks` on load if user is already logged in, and watch auth state to dispatch on login (avoids circular imports between slices) |
| `devanswers-frontend/src/components/Question/QuestionCard.jsx` | Add bookmark icon (logged-in users only) |
| `devanswers-frontend/src/components/Question/QuestionContent.jsx` | Add bookmark icon (logged-in users only) |
| `devanswers-frontend/src/pages/Profile/Profile.jsx` | Add "Saved Questions" section with empty state |

---

## 7. Implementation Plan

Ordered bottom-up: data layer first, then business logic, then API surface, then frontend wiring, then UI.

### Step 1 — User model (`devanswers-backend/src/models/User.js`)
Add `bookmarkedQuestions: [{ type: Schema.Types.ObjectId, ref: 'Question' }]` to the schema. This is the only persistence change and everything else depends on it.

### Step 2 — User service (`devanswers-backend/src/services/userService.js`)
Add two functions:
- `toggleBookmarkService(userId, questionId)` — verify question exists (404 if not), pull questionId from the array if present, push it if absent, return `{ bookmarked: boolean }`.
- `getBookmarkedQuestionsService(userId)` — find user, populate `bookmarkedQuestions` with author name and tag names, filter out any nulls (deleted questions), return the array.

### Step 3 — User controller (`devanswers-backend/src/controllers/userController.js`) — new file
Thin controller functions that call the service and return the standard `{ success, message, data }` envelope:
- `toggleBookmark` — calls `toggleBookmarkService`, message is "Question bookmarked" or "Bookmark removed".
- `getBookmarkedQuestions` — calls `getBookmarkedQuestionsService`.

### Step 4 — User routes (`devanswers-backend/src/routes/userRoutes.js`) — new file
```
POST  /bookmarks/:questionId   authenticate → toggleBookmark
GET   /bookmarks               authenticate → getBookmarkedQuestions
```

### Step 5 — Route index (`devanswers-backend/src/routes/index.js`)
Register: `router.use('/users', userRouter)`. Both bookmark endpoints are now live at `/api/users/bookmarks`.

### Step 6 — Frontend config (`devanswers-frontend/src/config/config.js`)
Add to `USER_API`:
```js
TOGGLE_BOOKMARK: (questionId) => `/users/bookmarks/${questionId}`,
GET_BOOKMARKS: '/users/bookmarks',
```

### Step 7 — Bookmark service (`devanswers-frontend/src/services/bookmarkService.js`) — new file
Two thin API functions using `axiosInstance` with `Authorization: Bearer <token>` headers — `toggleBookmark(questionId, token)` and `getBookmarkedQuestions(token)`.

### Step 8 — Bookmark slice (`devanswers-frontend/src/reducers/bookmarkSlice.js`) — new file
- State: `{ bookmarkedIds: [], bookmarkedQuestions: [], loading: false, error: null }`
- `fetchBookmarks` thunk: GET bookmarks, populate both `bookmarkedIds` (array of ID strings) and `bookmarkedQuestions`.
- `toggleBookmark({ questionId, question })` thunk: POST toggle; on fulfilled, push to or filter from both arrays based on `data.bookmarked`.
- Listen for `logout` action from `userSlice` and reset to initial state (avoids circular import — use `addCase(logout, ...)` in `extraReducers`).

### Step 9 — Store (`devanswers-frontend/src/store.js`)
Add `bookmarks: bookmarkReducer` to the reducer map.

### Step 10 — App-level fetch (`devanswers-frontend/src/App.jsx`)
Add a `useEffect` that watches `userInfo.userId`. When it changes to a truthy value, dispatch `fetchBookmarks`. Use a `useRef` to track the previous userId so the thunk is only dispatched on genuine login events, not on every re-render.

### Step 11 — QuestionCard (`devanswers-frontend/src/components/Question/QuestionCard.jsx`)
- Read `bookmarkedIds` from `state.bookmarks`.
- Render `<FaBookmark>` (filled, yellow) or `<FaRegBookmark>` (outline) based on `bookmarkedIds.includes(question._id.toString())`.
- Show only when `userInfo` is truthy.
- On click, dispatch `toggleBookmark({ questionId, question })` — pass the full `question` object so the reducer can immediately update `bookmarkedQuestions` without a second API call.

### Step 12 — QuestionContent (`devanswers-frontend/src/components/Question/QuestionContent.jsx`)
Same bookmark icon as QuestionCard, placed in the question header alongside the timestamp.

### Step 13 — Profile (`devanswers-frontend/src/pages/Profile/Profile.jsx`)
Add a "Saved Questions" section below the stats that reads `bookmarkedQuestions` from Redux. Render each question with the existing `QuestionCard` component (which already carries its own bookmark icon for unsaving). Show "No saved questions yet." when the array is empty.
