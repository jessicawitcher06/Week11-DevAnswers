import User from "../models/User.js";
import Question from "../models/Question.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createAppError } from "../utils/createAppError.js";

export const register = async (name, email, password, isAdmin) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw createAppError('User already exists', 409); 
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    isAdmin,
  });

  const { password: _, ...userWithoutPassword } = user.toObject();
  return userWithoutPassword;
};

export const login = async (email, password) => {
  const user = await User.findOne({ email });

  if (!user) {
    throw createAppError("Invalid email or password", 400);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw createAppError("Invalid email or password", 400);
  }

  const token = jwt.sign(
    {
      id: user._id,
      isAdmin: user.isAdmin,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRATION,
    }
  );

  return { token, userId: user._id, name: user.name };
};

export const toggleBookmarkService = async (userId, questionId) => {
  const question = await Question.findById(questionId);
  if (!question) throw createAppError("Question not found", 404);

  const user = await User.findById(userId);
  const alreadyBookmarked = user.bookmarkedQuestions.some(
    (id) => id.toString() === questionId.toString()
  );

  if (alreadyBookmarked) {
    user.bookmarkedQuestions = user.bookmarkedQuestions.filter(
      (id) => id.toString() !== questionId.toString()
    );
    await user.save();
    return { bookmarked: false };
  } else {
    user.bookmarkedQuestions.push(questionId);
    await user.save();
    return { bookmarked: true };
  }
};

export const getBookmarkedQuestionsService = async (userId) => {
  const user = await User.findById(userId).populate({
    path: "bookmarkedQuestions",
    populate: [
      { path: "author", select: "name" },
      { path: "tags", select: "name" },
    ],
  });
  return user.bookmarkedQuestions.filter(Boolean);
};