import { Transform, type TransformFnParams } from 'class-transformer';
import { IsPhoneNumber } from 'class-validator';

function normalizeEthiopianPhoneNumber(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const cleaned = value.trim().replace(/[\s()-]/g, '');
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }

  return cleaned;
}

export class PhoneNumberFormatDTO {
  @Transform(({ value }: TransformFnParams) =>
    normalizeEthiopianPhoneNumber(value),
  )
  @IsPhoneNumber('ET')
  phoneNumber: string;
}
