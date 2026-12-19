import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { Subcity } from '../../../config/location.enum.js';
import { Role } from '../../../config/roles.enum.js';
import { Sex } from '../../../config/sex.enum.js';
import { RegisterUserDTO } from './register-user.dto.js';

function basePayload(overrides: Record<string, unknown> = {}) {
  return {
    username: '  selam.tadesse  ',
    password: 'Password1!',
    firstName: 'Selam',
    fathersName: 'Tadesse',
    grandFathersname: 'Bekele',
    role: Role.STUDENT,
    DOB: '2009-05-10',
    sex: Sex.F,
    phoneNumber: '0911 22 33 44',
    subcity: Subcity.BOLE,
    woreda: 3,
    ...overrides,
  };
}

describe('RegisterUserDTO', () => {
  it('accepts a valid payload, trims username, and normalizes Ethiopian phone number', async () => {
    const dto = plainToInstance(RegisterUserDTO, basePayload());
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.username).toBe('selam.tadesse');
    expect(dto.phoneNumber).toBe('+251911223344');
  });

  it('allows spaces when all required character classes are present', async () => {
    const dto = plainToInstance(
      RegisterUserDTO,
      basePayload({ password: 'My Pass 1!' }),
    );
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.password).toBe('My Pass 1!');
  });

  it('rejects passwords failing length or complexity requirements', async () => {
    const invalidPasswords = [
      'Aa1!xyz', // too short (7 chars)
      'PASSWORD1!', // missing lowercase
      'password1!', // missing uppercase
      'Password!!', // missing number
      'Password12', // missing special character
      'My Pass 12', // space does not count as special character
    ];

    for (const password of invalidPasswords) {
      const dto = plainToInstance(RegisterUserDTO, basePayload({ password }));
      const errors = await validate(dto);
      expect(errors.length, `expected "${password}" to fail`).toBeGreaterThan(
        0,
      );
    }
  });
});
