import { describe, expect, it } from 'vitest';
import { RoleIdPrefix } from '../config/role-id-prefix.enum.js';
import { Role } from '../config/roles.enum.js';
import {
  generateRoleId,
  getRoleIdPrefix,
  ROLE_ID_REGEX,
} from './role-id.util.js';

describe('role-id.util', () => {
  it('formats teacher and student role IDs as PREFIX-INITIALS-YY', () => {
    expect(
      generateRoleId({
        role: Role.TEACHER,
        firstName: 'lema',
        fathersName: 'eshetu',
        grandFathersname: 'abebe',
        yearJoined: 1998,
      }),
    ).toBe('TR-LEA-98');

    expect(
      generateRoleId({
        role: Role.STUDENT,
        firstName: 'Ibrahim',
        fathersName: 'Kebede',
        grandFathersname: 'Robel',
        yearJoined: 2012,
      }),
    ).toBe('ST-IKR-12');
  });

  it('zero-pads single-digit years and accepts Date values', () => {
    expect(
      generateRoleId({
        role: Role.SCHOOL_ADMINISTRATOR,
        firstName: 'Selam',
        fathersName: 'Tadesse',
        grandFathersname: 'Mulu',
        yearJoined: new Date('2005-09-12T00:00:00Z'),
      }),
    ).toBe('AD-STM-05');
  });

  it('maps every role to its expected prefix', () => {
    expect(getRoleIdPrefix(Role.STUDENT)).toBe(RoleIdPrefix.STUDENT);
    expect(getRoleIdPrefix(Role.CLASS_REPRESENTATIVE)).toBe(
      RoleIdPrefix.STUDENT,
    );
    expect(getRoleIdPrefix(Role.TEACHER)).toBe(RoleIdPrefix.TEACHER);
    expect(getRoleIdPrefix(Role.SCHOOL_ADMINISTRATOR)).toBe(
      RoleIdPrefix.SCHOOL_ADMINISTRATOR,
    );
    expect(getRoleIdPrefix(Role.OFFICE_CLERK)).toBe(RoleIdPrefix.OFFICE_CLERK);
    expect(getRoleIdPrefix(Role.GUIDANCE_COUNSELOR)).toBe(
      RoleIdPrefix.GUIDANCE_COUNSELOR,
    );
    expect(getRoleIdPrefix(Role.GUARDIAN)).toBe(RoleIdPrefix.GUARDIAN);
  });

  it('validates generated role IDs with ROLE_ID_REGEX', () => {
    expect(ROLE_ID_REGEX.test('TR-LEA-98')).toBe(true);
    expect(ROLE_ID_REGEX.test('ST-IKR-12')).toBe(true);
    expect(ROLE_ID_REGEX.test('OC-ABG-19')).toBe(true);
    expect(ROLE_ID_REGEX.test('XX-ABC-12')).toBe(false);
    expect(ROLE_ID_REGEX.test('ST-AB-12')).toBe(false);
  });

  it('throws on blank names or invalid years', () => {
    expect(() =>
      generateRoleId({
        role: Role.STUDENT,
        firstName: '   ',
        fathersName: 'Kebede',
        grandFathersname: 'Robel',
        yearJoined: 2012,
      }),
    ).toThrow();

    expect(() =>
      generateRoleId({
        role: Role.TEACHER,
        firstName: 'Lema',
        fathersName: 'Eshetu',
        grandFathersname: 'Abebe',
        yearJoined: -1,
      }),
    ).toThrow();
  });
});
