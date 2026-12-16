import {Expose, Type} from 'class-transformer';
import {Amenity, City, HousingType, OfferImages} from '../../types/offer.type.js';

export class CoordinatesDto {
  @Expose()
  public latitude!: number;

  @Expose()
  public longitude!: number;
}

export class OfferBodyDto {
  @Expose()
  public title!: string;

  @Expose()
  public description!: string;

  @Expose()
  @Type(() => Date)
  public publicationDate!: Date;

  @Expose()
  public city!: City;

  @Expose()
  public previewImage!: string;

  @Expose()
  public images!: OfferImages;

  @Expose()
  public isPremium!: boolean;

  @Expose()
  public housingType!: HousingType;

  @Expose()
  public rooms!: number;

  @Expose()
  public guests!: number;

  @Expose()
  public price!: number;

  @Expose()
  public amenities!: Amenity[];

  @Expose()
  @Type(() => CoordinatesDto)
  public coordinates!: CoordinatesDto;
}
