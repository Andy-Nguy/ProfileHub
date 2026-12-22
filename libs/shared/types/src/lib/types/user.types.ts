import { UserRole } from '../enums/user.enum';

export interface IUser {
  id: string;
  email: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
