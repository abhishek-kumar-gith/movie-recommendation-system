import mongoose from 'mongoose';

const watchlistEntrySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    movieId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
  },
  {
    collection: 'watchlists',
    timestamps: true,
  },
);

watchlistEntrySchema.index({ userId: 1, movieId: 1 }, { unique: true });
watchlistEntrySchema.index({ userId: 1, createdAt: -1 });

const WatchlistEntry = mongoose.model('WatchlistEntry', watchlistEntrySchema);

export default WatchlistEntry;
