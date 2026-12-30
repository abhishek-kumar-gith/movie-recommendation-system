export function withTmdbImageSize(imageUrl, preferredSize) {
  if (typeof imageUrl !== 'string' || !/^https:\/\//i.test(imageUrl)) {
    return imageUrl ?? null;
  }

  try {
    const url = new URL(imageUrl);
    if (url.hostname !== 'image.tmdb.org') return imageUrl;
    const sizeIndex = url.pathname.indexOf('/t/p/');
    if (sizeIndex < 0) return imageUrl;

    const prefix = url.pathname.slice(0, sizeIndex + 5);
    const imagePath = url.pathname.slice(sizeIndex + 5);
    if (!/^(?:w\d+|original)\//.test(imagePath)) return imageUrl;

    url.pathname = `${prefix}${preferredSize}/${imagePath.replace(/^(?:w\d+|original)\//, '')}`;
    return url.href;
  } catch {
    return imageUrl;
  }
}
