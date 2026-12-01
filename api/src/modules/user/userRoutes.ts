import { UserController } from "@api/modules/user/UserController.js";
import { authMiddleware } from "@api/middlewares/authMiddleware.js";
import { Router } from "express";

export const userRoutes = Router();

const userController = new UserController();

userRoutes.get('/profile', authMiddleware, userController.getUserInfo);
userRoutes.patch('/updateName', authMiddleware, userController.updateUserName);
userRoutes.patch('/notification-settings', authMiddleware, userController.updateNotificationSettings);
