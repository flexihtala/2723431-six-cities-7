import {Expose} from 'class-transformer';
import {IsInt, IsMongoId, ValidateIf, IsString, Length, Max, Min} from 'class-validator';

export class CommentBodyDto {
  @Expose()
  @IsString()
  @Length(5, 1024)
  public text!: string;

  @Expose()
  @IsInt()
  @Min(1)
  @Max(5)
  public rating!: number;

  @Expose()
  @ValidateIf((_object, value) => value !== undefined)
  @IsMongoId()
  public author?: string;
}
