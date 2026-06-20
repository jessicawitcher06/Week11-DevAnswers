import express from "express";
import { toggleBookmark, getBookmarkedQuestions } from "../controllers/userController.js";
import authenticate from "../middleware/authHandler.js";

const router = express.Router();

router.post("/bookmarks/:questionId", authenticate, toggleBookmark);
router.get("/bookmarks", authenticate, getBookmarkedQuestions);

export default router;
