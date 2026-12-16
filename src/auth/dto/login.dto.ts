import {IsEmail, IsString, Length} from 'class-validator';
import {Expose} from 'class-transformer';

export class LoginDto {
  @Expose()
  @IsEmail()
  public email!: string;

  @Expose()
  @IsString()
  @Length(6, 12)
  public password!: string;
}
