import AnimatedSearchBar from './AnimatedSearchBar.jsx';

export default function SearchBar({ value, onChange, onSubmit, placeholder }) {
  return (
    <AnimatedSearchBar
      value={value}
      onChange={onChange}
      onSubmit={onSubmit}
      placeholder={placeholder ?? 'Search by movie title...'}
      compact
    />
  );
}
