import { UserService } from "@api/modules/user/UserService.js";
import { User } from "@api/modules/user/User.js";
import { Request, Response } from "express";
import { getAuthUser } from "@api/middlewares/authMiddleware.js";
import { ValidationError } from "@api/errors/AppError.js";

const userService = new UserService();

export class UserController {
  getUserInfo = async (req: Request, res: Response) => {
    const userId: number = getAuthUser(res).userId;
    const userInfo = await userService.getUserInfo(userId);

    res.status(200).json(userInfo);
  };

  updateUserName = async (req: Request, res: Response) => {
    const userId: number = getAuthUser(res).userId;
    const newName: string = req.body.newName;

    await userService.updateUser(userId, { name: newName });

    res.status(200).json({message: 'User name updated successfully'});
  };

  updateNotificationSettings = async (req: Request, res: Response) => {
    const userId: number = getAuthUser(res).userId;
    const { notifyPriceDrop, notifyBackInStock } = req.body;

    const updateData: Partial<User> = {};
    if (typeof notifyPriceDrop === 'boolean') {
      updateData.notifyPriceDrop = notifyPriceDrop;
    }
    if (typeof notifyBackInStock === 'boolean') {
      updateData.notifyBackInStock = notifyBackInStock;
    }

    if (Object.keys(updateData).length === 0) {
      throw new ValidationError('At least one notification setting is required');
    }

    await userService.updateUser(userId, updateData);

    res.status(200).json({message: 'Notification settings updated successfully'});
  };
}
