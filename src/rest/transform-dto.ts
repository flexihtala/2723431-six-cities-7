import {ClassConstructor, plainToInstance} from 'class-transformer';

export function transformDto<T>(dto: ClassConstructor<T>, value: unknown): T {
  return plainToInstance(dto, value, {excludeExtraneousValues: true, exposeUnsetFields: false});
}
