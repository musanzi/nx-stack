const MAX_MEGABYTES = 5;

export const AVATAR_UPLOAD_POLICY = {
  contentTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxBytes: MAX_MEGABYTES * 1024 * 1024,
  tooLargeMessage: `Image trop volumineuse (${MAX_MEGABYTES} Mo maximum).`,
  unsupportedTypeMessage: 'Format non pris en charge. Choisissez une image JPEG, PNG ou WebP.'
};
