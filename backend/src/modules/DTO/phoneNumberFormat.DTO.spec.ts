import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { PhoneNumberFormatDTO } from './phoneNumberFormat.DTO.js';

describe('PhoneNumberFormatDTO', () => {
  it('normalizes local 09 and 07 numbers to +251 format and passes validation', async () => {
    const ethioTelecom = plainToInstance(PhoneNumberFormatDTO, {
      phoneNumber: ' 0911 23-45-67 ',
    });
    const safaricom = plainToInstance(PhoneNumberFormatDTO, {
      phoneNumber: '(0712) 345 678',
    });

    expect(ethioTelecom.phoneNumber).toBe('+251911234567');
    expect(safaricom.phoneNumber).toBe('+251712345678');

    expect(await validate(ethioTelecom)).toHaveLength(0);
    expect(await validate(safaricom)).toHaveLength(0);
  });

  it('accepts formatted +251 numbers and strips separators', async () => {
    const dto = plainToInstance(PhoneNumberFormatDTO, {
      phoneNumber: '+251 911-234-567',
    });

    expect(dto.phoneNumber).toBe('+251911234567');
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects invalid phone numbers', async () => {
    const dto = plainToInstance(PhoneNumberFormatDTO, {
      phoneNumber: '12345',
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.property).toBe('phoneNumber');
  });
});
