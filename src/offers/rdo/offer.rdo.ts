import {Expose, Type} from 'class-transformer';
import {transformDto} from '../../rest/transform-dto.js';
import {Amenity, City, HousingType, OfferImages} from '../../types/offer.type.js';
import {toUserRdo, UserRdo} from '../../user/rdo/user.rdo.js';
import {UserDocument} from '../../user/user-service.interface.js';
import {CoordinatesDto} from '../dto/offer-body.dto.js';
import {OfferDocument} from '../offer-service.interface.js';

export class OfferSummaryRdo {
  @Expose()
  public id!: string;

  @Expose()
  public price!: number;

  @Expose()
  public title!: string;

  @Expose()
  public housingType!: HousingType;

  @Expose()
  public isFavorite!: boolean;

  @Expose()
  public publicationDate!: Date;

  @Expose()
  public city!: City;

  @Expose()
  public previewImage!: string;

  @Expose()
  public isPremium!: boolean;

  @Expose()
  public rating!: number;

  @Expose()
  public commentCount!: number;
}

export class OfferRdo extends OfferSummaryRdo {
  @Expose()
  public description!: string;

  @Expose()
  public images!: OfferImages;

  @Expose()
  public rooms!: number;

  @Expose()
  public guests!: number;

  @Expose()
  public amenities!: Amenity[];

  @Expose()
  @Type(() => UserRdo)
  public author!: UserRdo;

  @Expose()
  @Type(() => CoordinatesDto)
  public coordinates!: CoordinatesDto;
}

export function toOfferSummaryRdo(offer: OfferDocument, isFavorite = false): OfferSummaryRdo {
  return transformDto(OfferSummaryRdo, {...offer.toObject(), id: offer.id, isFavorite});
}

export function toOfferRdo(offer: OfferDocument, author: UserDocument, isFavorite = false): OfferRdo {
  return transformDto(OfferRdo, {...offer.toObject(), id: offer.id, isFavorite, author: toUserRdo(author)});
}
