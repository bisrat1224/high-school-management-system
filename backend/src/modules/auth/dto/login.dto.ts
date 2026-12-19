import { Transform, type TransformFnParams } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Request body DTO for password sign-in endpoints.
 * Password complexity is intentionally not validated here so accounts created
 * under older password rules can still authenticate.
 */
export class LoginDTO {
  @Transform(({ value }: TransformFnParams) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
