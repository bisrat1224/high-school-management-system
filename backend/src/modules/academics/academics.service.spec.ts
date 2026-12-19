import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Student } from '../students/student.entity.js';
import { AcademicsService } from './academics.service.js';
import type { Class } from './class.entity.js';
import type { Enrollment } from './enrollment.entity.js';
import type { Section } from './section.entity.js';

describe('AcademicsService', () => {
  let classRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let sectionRepo: {
    find: ReturnType<typeof vi.fn>;
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let enrollmentRepo: {
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let studentRepo: { findOne: ReturnType<typeof vi.fn> };
  let service: AcademicsService;

  beforeEach(() => {
    classRepo = {
      find: vi.fn(),
      findOne: vi.fn(() => Promise.resolve({ id: 'c1' })),
      create: vi.fn((d: Partial<Class>) => ({ id: 'c1', ...d })),
      save: vi.fn((e: Class) => Promise.resolve(e)),
    };
    sectionRepo = {
      find: vi.fn(),
      findOne: vi.fn(() => Promise.resolve({ id: 's1', classId: 'c1' })),
      create: vi.fn((d: Partial<Section>) => ({ id: 's1', ...d })),
      save: vi.fn((e: Section) => Promise.resolve(e)),
    };
    enrollmentRepo = {
      find: vi.fn(() => Promise.resolve([])),
      create: vi.fn((d: Partial<Enrollment>) => ({ id: 'e1', ...d })),
      save: vi.fn((e: Enrollment) => Promise.resolve(e)),
    };
    studentRepo = { findOne: vi.fn(() => Promise.resolve({ id: 'st1' })) };

    service = new AcademicsService(
      classRepo as unknown as Repository<Class>,
      sectionRepo as unknown as Repository<Section>,
      enrollmentRepo as unknown as Repository<Enrollment>,
      studentRepo as unknown as Repository<Student>,
    );
  });

  it('maps duplicate class creation to ConflictException', async () => {
    const err = Object.assign(new Error('duplicate'), { code: '23505' });
    classRepo.save.mockRejectedValue(
      new QueryFailedError('INSERT INTO classes', [], err),
    );

    await expect(
      service.createClass({
        name: 'Grade 9',
        gradeLevel: 9,
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects enrollment when student is missing', async () => {
    studentRepo.findOne.mockResolvedValue(null);

    await expect(
      service.createEnrollment({
        studentId: 'missing',
        classId: 'c1',
        sectionId: 's1',
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects enrollment when section belongs to another class', async () => {
    sectionRepo.findOne.mockResolvedValue({ id: 's1', classId: 'other' });

    await expect(
      service.createEnrollment({
        studentId: 'st1',
        classId: 'c1',
        sectionId: 's1',
        academicYear: '2026/2027',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('queries active class roster sorted by section and studentId', async () => {
    await service.getClassRoster('c1', 's1');

    expect(enrollmentRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { classId: 'c1', sectionId: 's1', status: 'active' },
      }),
    );
  });
});
