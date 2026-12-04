import { NextFunction, Request, Response } from "express";
import { UserService } from "@api/modules/user/UserService.js";
import { AuthService } from "@api/modules/auth/AuthService.js";
import {
  cookiesAccessOptions,
  cookiesRefreshOptions,
} from "@api/utils/cookieUtils.js";
import {
  AuthenticationError,
  ConflictError,
  ValidationError,
} from "@api/errors/AppError.js";
import { getAuthUser } from "@api/middlewares/authMiddleware.js";
import { validateEmail, validatePassword } from "@api/utils/validationUtils.js";

export class AuthController {
  private userService: UserService;
  private authService: AuthService;

  constructor() {
    this.userService = new UserService();
    this.authService = new AuthService();
  }

  signup = async (req: Request, res: Response) => {
    const email = validateEmail(req.body.email);
    const password = validatePassword(req.body.password);

    const existingUser = await this.userService.findUserByEmail(email);

    if (existingUser) {
      throw new ConflictError("User already registered");
    }

    const newUser = await this.userService.createUser(email, password);

    if (!newUser) {
      throw new Error();
    }

    const accessToken = this.authService.createAccessToken(
      newUser.id,
      newUser.email,
    );
    const refreshToken = this.authService.createRefreshToken(
      newUser.id,
      newUser.email,
      newUser.tokenVersion ?? 0,
    );

    res.cookie("accessToken", accessToken, cookiesAccessOptions);
    res.cookie("refreshToken", refreshToken, cookiesRefreshOptions);
    return res.status(201).json({
      message: "Created user",
      user: { id: newUser.id, email: newUser.email },
    });
  };

  login = async (req: Request, res: Response) => {
    const email = validateEmail(req.body.email);
    const enteredPassword: unknown = req.body.enteredPassword;

    if (typeof enteredPassword !== "string" || enteredPassword.length === 0) {
      throw new AuthenticationError("Invalid credentials");
    }

    const existingUser = await this.userService.findUserByEmail(email);
    //checking if email is registered in db
    if (!existingUser) {
      throw new AuthenticationError("Invalid credentials");
    }
    const doPasswordsMatch = await this.authService.verifyPassword(
      existingUser.password,
      enteredPassword,
    );
    if (!doPasswordsMatch) {
      throw new AuthenticationError("Invalid credentials");
    }

    const accessToken = this.authService.createAccessToken(
      existingUser.id,
      existingUser.email,
    );
    const refreshToken = this.authService.createRefreshToken(
      existingUser.id,
      existingUser.email,
      existingUser.tokenVersion ?? 0,
    );

    res.cookie("accessToken", accessToken, cookiesAccessOptions);
    res.cookie("refreshToken", refreshToken, cookiesRefreshOptions);
    return res.status(200).json({ message: "User logged in" });
  };

  refresh = async (req: Request, res: Response, next: NextFunction) => {
    const refreshToken: string = req.cookies.refreshToken;
    if (!refreshToken) {
      throw new AuthenticationError("No refresh token");
    }

    this.authService.validateRefreshToken(
      refreshToken,
      async (error, decodedUser) => {
        if (error || !decodedUser) {
          return this.rejectRefresh(res, next);
        }

        try {
          const user = await this.userService.findUserById(decodedUser.userId);

          // A password reset bumps the version, which invalidates every
          // refresh token issued before the reset.
          if (
            !user ||
            (decodedUser.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)
          ) {
            return this.rejectRefresh(res, next);
          }

          //refresh token validated, can create new access token
          const accessToken = this.authService.createAccessToken(
            user.id,
            user.email,
          );
          res.cookie("accessToken", accessToken, cookiesAccessOptions);
          return res.status(200).json({
            message: "User refresh token validated. Can create new access token.",
          });
        } catch (refreshError) {
          return next(refreshError);
        }
      },
    );
  };

  logout = async (req: Request, res: Response) => {
    this.clearAuthCookies(res);

    return res.status(200).json({ message: "Successfully logged out" });
  };

  resetPassword = async (req: Request, res: Response) => {
    const userId: number = getAuthUser(res).userId;
    const oldPassword: string = req.body.oldPassword;
    const newPassword = validatePassword(req.body.newPassword, "New password");

    if (typeof oldPassword !== "string" || oldPassword.length === 0) {
      throw new ValidationError("Old password is required");
    }

    await this.authService.resetPassword(userId, oldPassword, newPassword);

    res.status(200).json({message: 'Password resetted successfully'});
  }

  private clearAuthCookies = (res: Response): void => {
    res.clearCookie("accessToken", cookiesAccessOptions);
    res.clearCookie("refreshToken", cookiesRefreshOptions);
    // legacy Path='/auth/refresh' cleanup for users with old cookie
    res.clearCookie("refreshToken", { ...cookiesRefreshOptions, path: '/auth/refresh' });
  }

  private rejectRefresh = (res: Response, next: NextFunction): void => {
    this.clearAuthCookies(res);
    next(new AuthenticationError("No refresh token"));
  }
}
