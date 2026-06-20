import axiosInstance from "../api/axiosInstance.js";
import { USER_API } from "../config/config.js";

export const toggleBookmark = async (questionId, token) => {
  const res = await axiosInstance.post(
    USER_API.TOGGLE_BOOKMARK(questionId),
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return res.data.data;
};

export const getBookmarkedQuestions = async (token) => {
  const res = await axiosInstance.get(USER_API.GET_BOOKMARKS, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.data;
};
