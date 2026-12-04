import type { DatabaseSync } from 'node:sqlite';
import type { UserRole, VerificationStatus } from '../constants/domain.js';
import type {
  AccountProfile,
  PublicOwnerProfile,
  StudentPrivacy,
  UserEntity,
} from '../models/types.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  college: string;
  department: string;
  hostel: string;
  swaps_count: number;
  role: UserRole;
  verification_status: VerificationStatus;
  suspension_reason: string | null;
  avatar_url: string | null;
  initials: string;
  show_department: number;
  show_hostel: number;
  allow_handover_contact: number;
  created_at: string;
  updated_at: string;
}

export function mapRowToUserEntity(row: UserRow): UserEntity {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    college: row.college,
    department: row.department,
    hostel: row.hostel,
    swapsCount: row.swaps_count,
    role: row.role,
    verificationStatus: row.verification_status,
    ...(row.suspension_reason ? { suspensionReason: row.suspension_reason } : {}),
    ...(row.avatar_url ? { avatarUrl: row.avatar_url } : {}),
    initials: row.initials,
    privacy: {
      showDepartment: row.show_department === 1,
      showHostel: row.show_hostel === 1,
      allowHandoverContact: row.allow_handover_contact === 1,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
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
  constructor(private readonly db: DatabaseSync) {}

  findById(id: string): UserEntity | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
    return row ? mapRowToUserEntity(row) : null;
  }

  findByEmail(email: string): UserEntity | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as UserRow | undefined;
    return row ? mapRowToUserEntity(row) : null;
  }

  findAllStudents(search?: string): UserEntity[] {
    const q = search?.trim().toLowerCase();
    const rows = q
      ? (this.db
          .prepare(
            `SELECT * FROM users WHERE role = 'student'
             AND (LOWER(name) LIKE ? OR LOWER(department) LIKE ? OR LOWER(verification_status) LIKE ?)
             ORDER BY created_at DESC`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`) as unknown as UserRow[])
      : (this.db
          .prepare(`SELECT * FROM users WHERE role = 'student' ORDER BY created_at DESC`)
          .all() as unknown as UserRow[]);
    return rows.map(mapRowToUserEntity);
  }

  findByIds(ids: string[]): Map<string, UserEntity> {
    const map = new Map<string, UserEntity>();
    if (ids.length === 0) return map;
    const unique = Array.from(new Set(ids));
    const placeholders = unique.map(() => '?').join(',');
    const rows = this.db
      .prepare(`SELECT * FROM users WHERE id IN (${placeholders})`)
      .all(...unique) as unknown as UserRow[];
    for (const row of rows) {
      map.set(row.id, mapRowToUserEntity(row));
    }
    return map;
  }

  create(input: {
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
  }): UserEntity {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO users (
          id, name, email, password_hash, college, department, hostel, swaps_count,
          role, verification_status, suspension_reason, avatar_url, initials,
          show_department, show_hostel, allow_handover_contact, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?, 1, 1, 1, ?, ?)`
      )
      .run(
        input.id,
        input.name,
        input.email.trim().toLowerCase(),
        input.passwordHash,
        input.college,
        input.department,
        input.hostel,
        input.role,
        input.verificationStatus,
        input.initials,
        now,
        now
      );
    return this.findById(input.id)!;
  }

  updateProfile(
    id: string,
    updates: {
      name: string;
      department: string;
      hostel: string;
      initials: string;
      privacy: StudentPrivacy;
    }
  ): UserEntity | null {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE users SET
          name = ?, department = ?, hostel = ?, initials = ?,
          show_department = ?, show_hostel = ?, allow_handover_contact = ?,
          updated_at = ?
         WHERE id = ?`
      )
      .run(
        updates.name,
        updates.department,
        updates.hostel,
        updates.initials,
        updates.privacy.showDepartment ? 1 : 0,
        updates.privacy.showHostel ? 1 : 0,
        updates.privacy.allowHandoverContact ? 1 : 0,
        now,
        id
      );
    return this.findById(id);
  }

  updatePasswordHash(id: string, passwordHash: string): void {
    this.db
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(passwordHash, new Date().toISOString(), id);
  }

  updateVerificationStatus(
    id: string,
    status: VerificationStatus,
    suspensionReason: string | null = null
  ): UserEntity | null {
    this.db
      .prepare(
        `UPDATE users SET verification_status = ?, suspension_reason = ?, updated_at = ? WHERE id = ?`
      )
      .run(status, suspensionReason, new Date().toISOString(), id);
    return this.findById(id);
  }

  incrementSwapsCount(userId: string): void {
    this.db
      .prepare('UPDATE users SET swaps_count = swaps_count + 1, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), userId);
  }

  getStudentCounts(): { total: number; verified: number } {
    const row = this.db
      .prepare(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN verification_status = 'Verified' THEN 1 ELSE 0 END) AS verified
         FROM users WHERE role = 'student'`
      )
      .get() as { total: number; verified: number | null };
    return { total: row.total || 0, verified: row.verified || 0 };
  }
}
