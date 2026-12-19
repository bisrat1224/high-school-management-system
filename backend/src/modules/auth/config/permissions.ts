import { Role } from '../../../config/roles.enum.js';

/**
 * Granular permission codes derived from Group_5_SRS.pdf (Section 3.4.2.3, Table 3.1).
 * Format: "<resource>:<action>".
 */
export const Permission = {
  // User and access management (US-01)
  USERS_CREATE: 'users:create',
  USERS_UPDATE: 'users:update',
  USERS_DEACTIVATE: 'users:deactivate',
  ROLES_ASSIGN: 'roles:assign',

  // Student and academic structure (US-03)
  STUDENTS_CREATE: 'students:create',
  STUDENTS_UPDATE: 'students:update',
  STUDENTS_SEARCH: 'students:search',
  STUDENTS_VIEW_OWN: 'students:view_own',
  STUDENTS_VIEW_CHILD: 'students:view_child',
  CLASSES_MANAGE: 'classes:manage',
  ENROLLMENTS_MANAGE: 'enrollments:manage',

  // Attendance (US-05)
  ATTENDANCE_RECORD: 'attendance:record',
  ATTENDANCE_CORRECT: 'attendance:correct',
  ATTENDANCE_VIEW_SUMMARY: 'attendance:view_summary',
  ATTENDANCE_VIEW_OWN: 'attendance:view_own',
  ATTENDANCE_VIEW_CHILD: 'attendance:view_child',

  // Notifications (US-06)
  NOTIFICATIONS_VIEW: 'notifications:view',
} as const;

export type PermissionCode = (typeof Permission)[keyof typeof Permission];

/**
 * Routine permissions per role per Group_5_SRS.pdf (Table 3.1 & BR02).
 * Note: Record-level scoping (e.g., teacher -> assigned classes only,
 * student -> own records, guardian -> verified children only) is enforced
 * in the respective service/scope checks per NFR-9.5.
 */
export const ROLE_PERMISSIONS: Record<Role, PermissionCode[]> = {
  [Role.SCHOOL_ADMINISTRATOR]: [
    Permission.USERS_CREATE,
    Permission.USERS_UPDATE,
    Permission.USERS_DEACTIVATE,
    Permission.ROLES_ASSIGN,
    Permission.STUDENTS_CREATE,
    Permission.STUDENTS_UPDATE,
    Permission.STUDENTS_SEARCH,
    Permission.CLASSES_MANAGE,
    Permission.ENROLLMENTS_MANAGE,
    Permission.ATTENDANCE_VIEW_SUMMARY,
    Permission.NOTIFICATIONS_VIEW,
  ],
  [Role.OFFICE_CLERK]: [
    Permission.STUDENTS_CREATE,
    Permission.STUDENTS_UPDATE,
    Permission.STUDENTS_SEARCH,
    Permission.ENROLLMENTS_MANAGE,
    Permission.ATTENDANCE_VIEW_SUMMARY,
  ],
  [Role.TEACHER]: [
    Permission.STUDENTS_SEARCH,
    Permission.ATTENDANCE_RECORD,
    Permission.ATTENDANCE_CORRECT,
    Permission.ATTENDANCE_VIEW_SUMMARY,
  ],
  [Role.GUIDANCE_COUNSELOR]: [
    Permission.STUDENTS_SEARCH,
    Permission.ATTENDANCE_VIEW_SUMMARY,
  ],
  [Role.CLASS_REPRESENTATIVE]: [
    Permission.STUDENTS_VIEW_OWN,
    Permission.ATTENDANCE_VIEW_OWN,
  ],
  [Role.STUDENT]: [
    Permission.STUDENTS_VIEW_OWN,
    Permission.ATTENDANCE_VIEW_OWN,
  ],
  [Role.GUARDIAN]: [
    Permission.STUDENTS_VIEW_CHILD,
    Permission.ATTENDANCE_VIEW_CHILD,
    Permission.NOTIFICATIONS_VIEW,
  ],
};
