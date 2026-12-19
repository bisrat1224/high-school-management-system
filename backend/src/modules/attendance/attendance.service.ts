import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Attendance } from './attendance.entity.js';

/**
 * Manages class attendance records and summaries (US-05).
 */
@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
  ) {}

  findByClassAndDate(
    classId: string,
    date: string | Date,
  ): Promise<Attendance[]> {
    const targetDate = typeof date === 'string' ? new Date(date) : date;
    return this.attendanceRepo.find({
      where: { classId, date: targetDate },
      relations: { student: true },
    });
  }

  findByStudent(studentId: string): Promise<Attendance[]> {
    return this.attendanceRepo.find({
      where: { studentId },
      order: { date: 'DESC' },
    });
  }
}
