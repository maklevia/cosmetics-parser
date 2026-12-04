import { JwtPayload } from "jsonwebtoken";

export interface UserPayload extends JwtPayload {
  userId: number;
  userEmail: string;
  tokenVersion?: number;
}
