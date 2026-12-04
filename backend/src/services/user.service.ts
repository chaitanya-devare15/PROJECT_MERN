import type { AccountProfile } from '../models/types.js';
import { toAccountProfile, type UserRepository } from '../repositories/user.repository.js';
import { notFound } from '../utils/errors.js';
import { deriveInitials } from '../utils/time.js';
import type { UpdateProfileBody } from '../validators/user.validator.js';

export class UserService {
  constructor(private readonly userRepo: UserRepository) {}

  async getMe(userId: string): Promise<AccountProfile> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw notFound('User not found.');
    return toAccountProfile(user);
  }

  async updateMe(userId: string, updates: UpdateProfileBody): Promise<AccountProfile> {
    const current = await this.userRepo.findById(userId);
    if (!current) throw notFound('User not found.');

    const nextName = updates.name ?? current.name;
    const updated = await this.userRepo.updateProfile(userId, {
      name: nextName,
      department: updates.department ?? current.department,
      hostel: updates.hostel ?? current.hostel,
      initials: deriveInitials(nextName),
      privacy: {
        showDepartment:
          updates.privacy?.showDepartment ?? current.privacy.showDepartment,
        showHostel: updates.privacy?.showHostel ?? current.privacy.showHostel,
        allowHandoverContact:
          updates.privacy?.allowHandoverContact ?? current.privacy.allowHandoverContact,
      },
    });
    if (!updated) throw notFound('User not found.');
    return toAccountProfile(updated);
  }
}
