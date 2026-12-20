const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: 'Title is required',
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: 'Description is required',
      trim: true,
    },
    type: {
      type: String,
      enum: ['incident', 'near-miss'],
      required: 'Type is required',
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: 'Severity is required',
    },
    status: {
      type: String,
      enum: ['Open', 'Investigating', 'Closed'],
      default: 'Open',
    },
    location: {
      type: String,
      required: 'Location is required',
      trim: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: 'Reporter is required',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Incident', incidentSchema);
