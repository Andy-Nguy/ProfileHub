import { Injectable, ConflictException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { User } from '../../entities/user.entity';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async findByEmailWithPassword(email: string): Promise<User | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.repo.findOne({
      where: { email: normalizedEmail },
      select: ['id', 'email', 'username', 'role', 'isActive', 'passwordHash'],
    });
  }

  async findActiveUserById(userId: string): Promise<User | null> {
    return this.repo.findOne({
      where: { id: userId },
      withDeleted: true, // Fetch soft-deleted users so callers can explicitly reject them
    });
  }

  /**
   * Check if email or username is already taken in a single database query.
   * Throws ConflictException if so.
   */
  async assertUnique(email: string, username: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.repo
      .createQueryBuilder('u')
      .select(['u.id', 'u.email', 'u.username'])
      .where('LOWER(u.email) = LOWER(:email) OR u.username = :username', {
        email: normalizedEmail,
        username,
      })
      .getOne();

    if (existing) {
      if (existing.email.toLowerCase() === normalizedEmail) {
        throw new ConflictException('Email is already registered');
      }
      throw new ConflictException('Username is already taken');
    }

    this.logger.debug('Email and username uniqueness successfully validated');
  }

  /**
   * Create a new inactive user.
   * Password must be pre-hashed before calling this method.
   * Accepts an optional EntityManager to participate in a caller-owned transaction.
   */
  async createInactiveUser(
    params: {
      email: string;
      username: string;
      passwordHash: string;
    },
    entityManager?: EntityManager,
  ): Promise<User> {
    const repo = entityManager ? entityManager.getRepository(User) : this.repo;
    const normalizedEmail = params.email.trim().toLowerCase();

    const user = repo.create({
      email: normalizedEmail,
      username: params.username,
      passwordHash: params.passwordHash,
      isActive: false,
    });

    const savedUser = await repo.save(user);
    this.logger.debug('Successfully created inactive user record', { userId: savedUser.id });
    return savedUser;
  }

  /**
   * Update last_login_at timestamp.
   */
  async updateLastLogin(userId: string): Promise<void> {
    this.logger.debug(`Updating last login timestamp for user ID: ${userId}`);
    await this.repo.update(userId, { lastLoginAt: new Date() });
    this.logger.debug(`Last login timestamp updated successfully for user ID: ${userId}`);
  }
}
