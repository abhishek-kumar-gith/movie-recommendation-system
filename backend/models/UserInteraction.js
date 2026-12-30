import mongoose from 'mongoose';

const userInteractionSchema = new mongoose.Schema(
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
    action: {
      type: String,
      enum: ['like', 'dislike', null],
      default: null,
    },
    viewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'user_interactions',
    timestamps: true,
  },
);

userInteractionSchema.index({ userId: 1, movieId: 1 }, { unique: true });
userInteractionSchema.index({ userId: 1, action: 1, updatedAt: -1 });
userInteractionSchema.index({ userId: 1, viewedAt: -1 });

const UserInteraction = mongoose.model('UserInteraction', userInteractionSchema);

export default UserInteraction;
