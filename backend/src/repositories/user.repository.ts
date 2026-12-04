import type { UserRole, VerificationStatus } from '../constants/domain.js';
import type { DbModels, UserDoc } from '../models/mongoose.js';
import type {
  AccountProfile,
  PublicOwnerProfile,
  StudentPrivacy,
  UserEntity,
} from '../models/types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function mapDocToUserEntity(doc: UserDoc): UserEntity {
  return {
    id: doc._id,
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    college: doc.college,
    department: doc.department,
    hostel: doc.hostel,
    swapsCount: doc.swapsCount,
    role: doc.role,
    verificationStatus: doc.verificationStatus,
    ...(doc.suspensionReason ? { suspensionReason: doc.suspensionReason } : {}),
    ...(doc.avatarUrl ? { avatarUrl: doc.avatarUrl } : {}),
    initials: doc.initials,
    privacy: {
      showDepartment: doc.showDepartment,
      showHostel: doc.showHostel,
      allowHandoverContact: doc.allowHandoverContact,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function toAccountProfile(user: UserEntity): AccountProfile {
  const { passwordHash: _ph, createdAt: _ca, updatedAt: _ua, ...profile } = user;
  return profile;
}

export function toPublicOwnerProfile(user: AccountProfile): PublicOwnerProfile {
  return {
    id: user.id,
    name: user.name,
    college: user.college,
    department: user.privacy.showDepartment ? user.department : '',
    hostel: user.privacy.showHostel ? user.hostel : '',
    swapsCount: user.swapsCount,
    role: user.role,
    verificationStatus: user.verificationStatus,
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    initials: user.initials,
    privacy: user.privacy,
  };
}

export class UserRepository {
  constructor(private readonly models: DbModels) {}

  async findById(id: string): Promise<UserEntity | null> {
    const doc = await this.models.User.findById(id).lean();
    return doc ? mapDocToUserEntity(doc) : null;
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    const doc = await this.models.User.findOne({
      email: email.trim().toLowerCase(),
    }).lean();
    return doc ? mapDocToUserEntity(doc) : null;
  }

  async findAllStudents(search?: string): Promise<UserEntity[]> {
    const q = search?.trim();
    const filter: Record<string, unknown> = { role: 'student' };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { department: rx }, { verificationStatus: rx }];
    }
    const docs = await this.models.User.find(filter)
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(mapDocToUserEntity);
  }

  async findByIds(ids: string[]): Promise<Map<string, UserEntity>> {
    const map = new Map<string, UserEntity>();
    if (ids.length === 0) return map;
    const unique = Array.from(new Set(ids));
    const docs = await this.models.User.find({ _id: { $in: unique } }).lean();
    for (const doc of docs) {
      map.set(doc._id, mapDocToUserEntity(doc));
    }
    return map;
  }

  async create(input: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    college: string;
    department: string;
    hostel: string;
    role: UserRole;
    verificationStatus: VerificationStatus;
    initials: string;
  }): Promise<UserEntity> {
    const now = new Date().toISOString();
    const doc = await this.models.User.create({
      _id: input.id,
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      college: input.college,
      department: input.department,
      hostel: input.hostel,
      swapsCount: 0,
      role: input.role,
      verificationStatus: input.verificationStatus,
      suspensionReason: null,
      avatarUrl: null,
      initials: input.initials,
      showDepartment: true,
      showHostel: true,
      allowHandoverContact: true,
      createdAt: now,
      updatedAt: now,
    });
    return mapDocToUserEntity(doc.toObject());
  }

  async updateProfile(
    id: string,
    updates: {
      name: string;
      department: string;
      hostel: string;
      initials: string;
      privacy: StudentPrivacy;
    }
  ): Promise<UserEntity | null> {
    const doc = await this.models.User.findByIdAndUpdate(
      id,
      {
        $set: {
          name: updates.name,
          department: updates.department,
          hostel: updates.hostel,
          initials: updates.initials,
          showDepartment: updates.privacy.showDepartment,
          showHostel: updates.privacy.showHostel,
          allowHandoverContact: updates.privacy.allowHandoverContact,
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDocToUserEntity(doc) : null;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.models.User.updateOne(
      { _id: id },
      { $set: { passwordHash, updatedAt: new Date().toISOString() } }
    );
  }

  async updateVerificationStatus(
    id: string,
    status: VerificationStatus,
    suspensionReason: string | null = null
  ): Promise<UserEntity | null> {
    const doc = await this.models.User.findByIdAndUpdate(
      id,
      {
        $set: {
          verificationStatus: status,
          suspensionReason,
          updatedAt: new Date().toISOString(),
        },
      },
      { returnDocument: 'after' }
    ).lean();
    return doc ? mapDocToUserEntity(doc) : null;
  }

  async incrementSwapsCount(userId: string): Promise<void> {
    await this.models.User.updateOne(
      { _id: userId },
      { $inc: { swapsCount: 1 }, $set: { updatedAt: new Date().toISOString() } }
    );
  }

  async getStudentCounts(): Promise<{ total: number; verified: number }> {
    const [total, verified] = await Promise.all([
      this.models.User.countDocuments({ role: 'student' }),
      this.models.User.countDocuments({
        role: 'student',
        verificationStatus: 'Verified',
      }),
    ]);
    return { total, verified };
  }
}
