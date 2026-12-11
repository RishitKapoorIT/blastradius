import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      maxlength: 500,
      default: '',
      trim: true,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
    },
    tier: {
      type: String,
      enum: ['critical', 'standard', 'low'],
      required: true,
    },
    dependsOn: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
  },
  {
    timestamps: true,
  }
);

serviceSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Service = mongoose.model('Service', serviceSchema);
