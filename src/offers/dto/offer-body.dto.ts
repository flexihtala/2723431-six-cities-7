import {ArrayNotEmpty, ArrayUnique, ArrayMinSize, ArrayMaxSize, IsArray, IsBoolean, IsDate, IsDefined, IsObject, IsIn, IsInt, IsLatitude, IsLongitude, IsMongoId, ValidateIf, IsNumber, IsString, IsUrl, Length, Max, Min, ValidateNested} from 'class-validator';
import {Expose, Type} from 'class-transformer';
import {Amenity, City, HousingType, OfferImages} from '../../types/offer.type.js';

export class CoordinatesDto {
  @Expose()
  @IsNumber()
  @IsLatitude()
  public latitude!: number;

  @Expose()
  @IsNumber()
  @IsLongitude()
  public longitude!: number;
}

export class OfferBodyDto {
  @Expose()
  @ValidateIf((_object, value) => value !== undefined)
  @IsMongoId()
  public author?: string;

  @Expose()
  @IsString()
  @Length(10, 100)
  public title!: string;

  @Expose()
  @IsString()
  @Length(20, 1024)
  public description!: string;

  @Expose()
  @Type(() => Date)
  @IsDate()
  public publicationDate!: Date;

  @Expose()
  @IsIn(['Paris', 'Cologne', 'Brussels', 'Amsterdam', 'Hamburg', 'Dusseldorf'])
  public city!: City;

  @Expose()
  @IsUrl()
  public previewImage!: string;

  @Expose()
  @IsArray()
  @ArrayMinSize(6)
  @ArrayMaxSize(6)
  @IsUrl({}, {each: true})
  public images!: OfferImages;

  @Expose()
  @IsBoolean()
  public isPremium!: boolean;

  @Expose()
  @IsIn(['apartment', 'house', 'room', 'hotel'])
  public housingType!: HousingType;

  @Expose()
  @IsInt()
  @Min(1)
  @Max(8)
  public rooms!: number;

  @Expose()
  @IsInt()
  @Min(1)
  @Max(10)
  public guests!: number;

  @Expose()
  @IsInt()
  @Min(100)
  @Max(100000)
  public price!: number;

  @Expose()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(['Breakfast', 'Air conditioning', 'Laptop friendly workspace', 'Baby seat', 'Washer', 'Towels', 'Fridge'], {each: true})
  public amenities!: Amenity[];

  @Expose()
  @Type(() => CoordinatesDto)
  @IsDefined()
  @IsObject()
  @ValidateNested()
  public coordinates!: CoordinatesDto;
}
