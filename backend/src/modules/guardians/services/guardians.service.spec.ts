import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuardianRelationship } from '../../../config/guardian-relationship.enum.js';
import { Role } from '../../../config/roles.enum.js';
import type { Student } from '../../students/student.entity.js';
import type { Guardian } from '../guardian.entity.js';
import type { StudentGuardian } from '../student-guardian.entity.js';
import { GuardiansService } from './guardians.service.js';

describe('GuardiansService', () => {
  let guardianRepo: { findOne: ReturnType<typeof vi.fn> };
  let linkRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let studentRepo: { findOne: ReturnType<typeof vi.fn> };
  let service: GuardiansService;

  beforeEach(() => {
    guardianRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'g1', userId: 'gu1' })) };
    linkRepo = {
      find: vi.fn(() => Promise.resolve([])),
      findOne: vi.fn(),
      create: vi.fn((d: Partial<StudentGuardian>) => ({ id: 'l1', ...d })),
      save: vi.fn((e: StudentGuardian) => Promise.resolve(e)),
    };
    studentRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'st1' })) };

    service = new GuardiansService(
      guardianRepo as unknown as Repository<Guardian>,
      linkRepo as unknown as Repository<StudentGuardian>,
      studentRepo as unknown as Repository<Student>,
    );
  });

  it('creates an unverified link with notifications enabled by default', async () => {
    const result = await service.linkGuardian({
      studentId: 'st1',
      guardianId: 'g1',
      relationship: GuardianRelationship.MOTHER,
    });

    expect(result.isVerified).toBe(false);
    expect(result.notificationsEnabled).toBe(true);
  });

  it('maps duplicate link unique violation to ConflictException', async () => {
    const err = Object.assign(new Error('duplicate'), { code: '23505' });
    linkRepo.save.mockRejectedValue(
      new QueryFailedError('INSERT INTO student_guardians', [], err),
    );

    await expect(
      service.linkGuardian({
        studentId: 'st1',
        guardianId: 'g1',
        relationship: GuardianRelationship.FATHER,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('marks link verified with verifier user ID and timestamp', async () => {
    linkRepo.findOne.mockResolvedValue({
      id: 'l1',
      isVerified: false,
      verifiedAt: null,
      verifiedByUserId: null,
    });

    const result = await service.verifyLink('l1', {
      id: 'admin-1',
      isActive: true,
      role: Role.SCHOOL_ADMINISTRATOR,
    });

    expect(result.isVerified).toBe(true);
    expect(result.verifiedByUserId).toBe('admin-1');
    expect(result.verifiedAt).toBeInstanceOf(Date);
  });

  it('allows owning guardian to toggle notifications and blocks other guardians', async () => {
    linkRepo.findOne.mockResolvedValue({
      id: 'l1',
      notificationsEnabled: true,
      guardian: { id: 'g1', userId: 'gu1' },
    });

    await expect(
      service.updateNotificationPreference('l1', false, {
        id: 'gu1',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).resolves.toMatchObject({ notificationsEnabled: false });

    await expect(
      service.updateNotificationPreference('l1', true, {
        id: 'other-guardian',
        isActive: true,
        role: Role.GUARDIAN,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('throws NotFoundException when verifying a missing link', async () => {
    linkRepo.findOne.mockResolvedValue(null);

    await expect(
      service.verifyLink('missing', {
        id: 'admin-1',
        isActive: true,
        role: Role.SCHOOL_ADMINISTRATOR,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
