import {Expose} from 'class-transformer';

export class LoginDto {
  @Expose()
  public email!: string;

  @Expose()
  public password!: string;
}
