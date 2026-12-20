# Code0 Development Log

## Entry 1: Incident model
- **Date/time:** 20 Dec 2026, 14:24
- **What I asked Code0:** Create a Mongoose `Incident` model in `server/src/models/Incident.js` (CommonJS) with title (required, trimmed, max 120), description, type (enum: incident, near-miss), severity (enum: low, medium, high, critical), status (enum: Open, Investigating, Closed, default Open), location, reportedBy (ObjectId ref User), timestamps and short validation messages.
- **What it produced:** `server/src/models/Incident.js` with the requested fields, validation messages, defaults, the `User` reference and timestamps.
- **What I verified / changed myself:**
  - Read the file against my spec: enum values and capitalisation, `ref: 'User'`, `timestamps: true`, `module.exports`.
  - Ran my own check: valid input passed, `"  Test  "` was trimmed to `"Test"`, status defaulted to `Open`, and invalid `type`, `severity` and `status` values were rejected.
  - Noticed a Mongoose deprecation warning for `validateSync()`, so I will use async `validate()` in the Jest tests.
  - No changes to the generated file were needed.
- **Outcome:** The model works as specified and is committed (`feat(server): add Incident model`).
