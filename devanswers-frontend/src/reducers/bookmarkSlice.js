import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { toggleBookmark as toggleBookmarkAPI, getBookmarkedQuestions } from "../services/bookmarkService.js";
import { logout } from "./userSlice.js";

const initialState = {
  bookmarkedIds: [],
  bookmarkedQuestions: [],
  loading: false,
  error: null,
};

export const fetchBookmarks = createAsyncThunk(
  "bookmarks/fetchBookmarks",
  async (_, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo;
      return await getBookmarkedQuestions(token);
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

export const toggleBookmark = createAsyncThunk(
  "bookmarks/toggleBookmark",
  async ({ questionId, question }, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo;
      const data = await toggleBookmarkAPI(questionId, token);
      return { questionId, bookmarked: data.bookmarked, question };
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message);
    }
  }
);

const bookmarkSlice = createSlice({
  name: "bookmarks",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBookmarks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBookmarks.fulfilled, (state, action) => {
        state.loading = false;
        state.bookmarkedQuestions = action.payload;
        state.bookmarkedIds = action.payload.map((q) => q._id.toString());
      })
      .addCase(fetchBookmarks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(toggleBookmark.fulfilled, (state, action) => {
        const { questionId, bookmarked, question } = action.payload;
        if (bookmarked) {
          if (!state.bookmarkedIds.includes(questionId)) {
            state.bookmarkedIds.push(questionId);
          }
          if (question && !state.bookmarkedQuestions.find((q) => q._id.toString() === questionId)) {
            state.bookmarkedQuestions.push(question);
          }
        } else {
          state.bookmarkedIds = state.bookmarkedIds.filter((id) => id !== questionId);
          state.bookmarkedQuestions = state.bookmarkedQuestions.filter(
            (q) => q._id.toString() !== questionId
          );
        }
      })
      .addCase(logout, () => initialState);
  },
});

export default bookmarkSlice.reducer;
