import {HydratedDocument} from 'mongoose';
import {DocumentService} from '../database/document-service.interface.js';
import {CreateUserDto} from './dto/create-user.dto.js';
import {UserEntity} from './user.entity.js';

export type UserDocument = HydratedDocument<UserEntity>;

export interface UserService extends DocumentService<UserDocument> {
  findByEmail(email: string): Promise<UserDocument | null>;
  create(dto: CreateUserDto): Promise<UserDocument>;
  verifyCredentials(email: string, password: string): Promise<UserDocument | null>;
  updateAvatar(id: string, avatar: string): Promise<UserDocument | null>;
}
