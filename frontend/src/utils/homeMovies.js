export function selectFeaturedMovies(user, personalizedMovies, topMovies) {
  return user ? personalizedMovies : topMovies;
}
