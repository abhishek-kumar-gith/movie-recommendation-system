import mongoose from 'mongoose';

const preferencesSchema = new mongoose.Schema(
  {
    favoriteGenres: {
      type: [String],
      default: [],
      validate: {
        validator: (values) => new Set(values.map((value) => value.toLowerCase())).size === values.length,
        message: 'Favorite genres must be unique.',
      },
    },
    preferredLanguages: {
      type: [String],
      default: [],
      validate: {
        validator: (values) => new Set(values.map((value) => value.toLowerCase())).size === values.length,
        message: 'Preferred languages must be unique.',
      },
    },
    minimumRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: 'users',
    timestamps: true,
  },
);

const User = mongoose.model('User', userSchema);

export default User;
