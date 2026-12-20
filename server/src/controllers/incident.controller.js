const mongoose = require('mongoose');
const Incident = require('../models/Incident');

const incidentFields = [
  'title',
  'description',
  'type',
  'severity',
  'status',
  'location',
];

const createIncident = async (req, res, next) => {
  try {
    const incident = await Incident.create({
      title: req.body.title,
      description: req.body.description,
      type: req.body.type,
      severity: req.body.severity,
      status: req.body.status,
      location: req.body.location,
      reportedBy: req.user.id,
    });
    await incident.populate('reportedBy', 'name');
    res.status(201).json(incident);
  } catch (error) {
    next(error);
  }
};

const listIncidents = async (req, res, next) => {
  try {
    const { severity, status, type, q } = req.query;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    const filter = {};

    if (severity) filter.severity = severity;
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (q) {
      const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const search = new RegExp(escapedQuery, 'i');
      filter.$or = [
        { title: search },
        { description: search },
        { location: search },
      ];
    }

    const [data, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('reportedBy', 'name'),
      Incident.countDocuments(filter),
    ]);

    res.json({
      data,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
};

const getIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id).populate(
      'reportedBy',
      'name'
    );
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    res.json(incident);
  } catch (error) {
    next(error);
  }
};

const updateIncident = async (req, res, next) => {
  try {
    const updates = {};
    for (const field of incidentFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updates[field] = req.body[field];
      }
    }
    const incident = await Incident.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('reportedBy', 'name');
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    res.json(incident);
  } catch (error) {
    next(error);
  }
};

const deleteIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ message: 'Incident not found' });
    if (incident.reportedBy.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Only the reporter can delete this incident' });
    }
    await incident.deleteOne();
    res.json({ message: 'Incident deleted' });
  } catch (error) {
    next(error);
  }
};

const validateObjectId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  next();
};

module.exports = {
  createIncident,
  listIncidents,
  getIncident,
  updateIncident,
  deleteIncident,
  validateObjectId,
};
