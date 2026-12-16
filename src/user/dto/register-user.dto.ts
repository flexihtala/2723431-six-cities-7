import {Expose} from 'class-transformer';
import {UserType} from '../../types/user.type.js';

export class RegisterUserDto {
  @Expose()
  public name!: string;

  @Expose()
  public email!: string;

  @Expose()
  public password!: string;

  @Expose()
  public avatar?: string;

  @Expose()
  public type!: UserType;
}
