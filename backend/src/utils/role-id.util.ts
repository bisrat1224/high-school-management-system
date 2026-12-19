import { RoleIdPrefix } from '../config/role-id-prefix.enum.js';
import { Role } from '../config/roles.enum.js';

const ROLE_TO_PREFIX: Record<Role, RoleIdPrefix> = {
  [Role.STUDENT]: RoleIdPrefix.STUDENT,
  [Role.CLASS_REPRESENTATIVE]: RoleIdPrefix.STUDENT,
  [Role.TEACHER]: RoleIdPrefix.TEACHER,
  [Role.SCHOOL_ADMINISTRATOR]: RoleIdPrefix.SCHOOL_ADMINISTRATOR,
  [Role.OFFICE_CLERK]: RoleIdPrefix.OFFICE_CLERK,
  [Role.GUIDANCE_COUNSELOR]: RoleIdPrefix.GUIDANCE_COUNSELOR,
  [Role.GUARDIAN]: RoleIdPrefix.GUARDIAN,
};

export const ROLE_ID_REGEX = /^(ST|TR|AD|OC|GC|GD)-\p{L}{3}-\d{2}$/u;

export interface GenerateRoleIdInput {
  role: Role;
  firstName: string;
  fathersName: string;
  grandFathersname: string;
  yearJoined: number | Date;
}

export function getRoleIdPrefix(role: Role): RoleIdPrefix {
  return ROLE_TO_PREFIX[role];
}

function firstLetterUpper(name: string, fieldName: string): string {
  const firstChar = Array.from(name.trim())[0];
  if (!firstChar) {
    throw new Error(`${fieldName} is required to generate a role ID`);
  }
  return firstChar.toLocaleUpperCase();
}

function formatYearSuffix(yearJoined: number | Date): string {
  const year =
    yearJoined instanceof Date ? yearJoined.getUTCFullYear() : yearJoined;
  if (!Number.isInteger(year) || year < 0) {
    throw new Error('yearJoined must be a valid non-negative integer year');
  }
  return String(year % 100).padStart(2, '0');
}

export function generateRoleId(input: GenerateRoleIdInput): string {
  const prefix = getRoleIdPrefix(input.role);
  const initials =
    firstLetterUpper(input.firstName, 'firstName') +
    firstLetterUpper(input.fathersName, 'fathersName') +
    firstLetterUpper(input.grandFathersname, 'grandFathersname');
  const yearSuffix = formatYearSuffix(input.yearJoined);

  return `${prefix}-${initials}-${yearSuffix}`;
}
