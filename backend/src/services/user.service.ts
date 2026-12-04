import type { AccountProfile } from '../models/types.js';
import { toAccountProfile, type UserRepository } from '../repositories/user.repository.js';
import { notFound } from '../utils/errors.js';
import { deriveInitials } from '../utils/time.js';
import type { UpdateProfileBody } from '../validators/user.validator.js';

export class UserService {
  constructor(private readonly userRepo: UserRepository) {}

  getMe(userId: string): AccountProfile {
    const user = this.userRepo.findById(userId);
    if (!user) throw notFound('User not found.');
    return toAccountProfile(user);
  }

  updateMe(userId: string, updates: UpdateProfileBody): AccountProfile {
    const current = this.userRepo.findById(userId);
    if (!current) throw notFound('User not found.');

    const nextName = updates.name ?? current.name;
    const updated = this.userRepo.updateProfile(userId, {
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
