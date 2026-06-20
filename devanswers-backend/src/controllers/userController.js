import { toggleBookmarkService, getBookmarkedQuestionsService } from "../services/userService.js";

export const toggleBookmark = async (req, res, next) => {
  try {
    const data = await toggleBookmarkService(req.user.id, req.params.questionId);
    const message = data.bookmarked ? "Question bookmarked" : "Bookmark removed";
    res.status(200).json({ success: true, message, data });
  } catch (error) {
    next(error);
  }
};

export const getBookmarkedQuestions = async (req, res, next) => {
  try {
    const data = await getBookmarkedQuestionsService(req.user.id);
    res.status(200).json({ success: true, message: "Bookmarked questions retrieved", data });
  } catch (error) {
    next(error);
  }
};
