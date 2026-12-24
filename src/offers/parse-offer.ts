import {validateSync} from 'class-validator';
import {transformDto} from '../rest/transform-dto.js';
import {Amenity, City, HousingType, OfferImages, OfferInput} from '../types/offer.type.js';
import {UserType} from '../types/user.type.js';
import {RegisterUserDto} from '../user/dto/register-user.dto.js';
import {OfferBodyDto} from './dto/offer-body.dto.js';

export function parseOffer(line: string): OfferInput {
  const fields = line.split('\t');
  if (fields.length !== 21 || fields.some((field, index) => index !== 16 && field.trim() === '')) {
    throw new Error('Строка TSV должна содержать 21 поле; пустым может быть только аватар');
  }
  const [title, description, date, city, previewImage, images, premium, favorite, rating,
    housingType, rooms, guests, price, amenities, authorName, authorEmail, authorAvatar,
    authorPassword, authorType, latitude, longitude] = fields;

  if (![premium, favorite].every((value) => value === 'true' || value === 'false')) {
    throw new Error('Флаги в TSV должны иметь значение true или false');
  }
  const parsedRating = Number(rating.replace(',', '.'));
  if (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5 ||
    Math.abs(parsedRating * 10 - Math.round(parsedRating * 10)) > 1e-10) {
    throw new Error('Рейтинг в TSV должен быть числом от 1 до 5 с одним знаком после запятой');
  }

  const offer: OfferInput = {
    title,
    description,
    publicationDate: new Date(date),
    city: city as City,
    previewImage,
    images: images.split(';') as OfferImages,
    isPremium: premium === 'true',
    isFavorite: favorite === 'true',
    rating: parsedRating,
    housingType: housingType as HousingType,
    rooms: Number(rooms),
    guests: Number(guests),
    price: Number(price),
    amenities: amenities.split(';') as Amenity[],
    author: {
      name: authorName,
      email: authorEmail,
      ...(authorAvatar ? {avatar: authorAvatar} : {}),
      password: authorPassword,
      type: authorType as UserType,
    },
    coordinates: {
      latitude: Number(latitude),
      longitude: Number(longitude),
    },
  };

  const errors = [
    ...validateSync(transformDto(OfferBodyDto, offer)),
    ...validateSync(transformDto(RegisterUserDto, offer.author))
  ];
  if (errors.length) {
    throw new Error(`Некорректные данные TSV: ${errors.map((error) => error.property).join(', ')}`);
  }
  return offer;
}
