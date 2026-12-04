import { Router } from "express";
import { AuthController } from "@api/modules/auth/AuthController.js";
import { authMiddleware } from "@api/middlewares/authMiddleware.js";
import {
  loginLimiter,
  refreshLimiter,
  signupLimiter,
} from "@api/middlewares/rateLimiters.js";

export const authRoutes = Router();

const authController = new AuthController();

authRoutes.post('/login', loginLimiter, authController.login);
authRoutes.post('/signup', signupLimiter, authController.signup);
authRoutes.post('/refresh', refreshLimiter, authController.refresh);
authRoutes.post('/logout',authMiddleware, authController.logout);
authRoutes.patch('/resetPassword', authMiddleware, authController.resetPassword);
