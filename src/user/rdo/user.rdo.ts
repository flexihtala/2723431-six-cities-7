import {Expose} from 'class-transformer';
import {transformDto} from '../../rest/transform-dto.js';
import {UserType} from '../../types/user.type.js';
import {UserDocument} from '../user-service.interface.js';

export class UserRdo {
  @Expose()
  public id!: string;

  @Expose()
  public name!: string;

  @Expose()
  public email!: string;

  @Expose()
  public avatar!: string;

  @Expose()
  public type!: UserType;
}

export function toUserRdo(user: UserDocument): UserRdo {
  return transformDto(UserRdo, {...user.toObject(), id: user.id, avatar: user.avatar ?? '/images/avatar.svg'});
}
