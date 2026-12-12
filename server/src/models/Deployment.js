import mongoose from 'mongoose';

const impactServiceSnapshotSchema = new mongoose.Schema(
  {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    tier: {
      type: String,
      enum: ['critical', 'standard', 'low'],
      required: true,
    },
  },
  { _id: false }
);

const deploymentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    version: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      maxlength: 500,
      default: '',
      trim: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    peerReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    peerReviewedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    deployedAt: {
      type: Date,
      default: null,
    },
    rolledBackAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['peer_review', 'pending', 'approved', 'rejected', 'deployed', 'rolled_back'],
      required: true,
    },
    impact: {
      direct: {
        type: [impactServiceSnapshotSchema],
        default: [],
      },
      indirect: {
        type: [impactServiceSnapshotSchema],
        default: [],
      },
      score: {
        type: Number,
        required: true,
      },
      level: {
        type: String,
        enum: ['low', 'medium', 'high'],
        required: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

deploymentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Deployment = mongoose.model('Deployment', deploymentSchema);
