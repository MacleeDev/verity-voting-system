const mongoose = require("mongoose");

/// The official student roster, imported by the admin. Registrations are
/// verified against it by matching the on-chain registration-number hash.
const studentSchema = new mongoose.Schema(
  {
    regNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    regNumberHash: { type: String, required: true, unique: true, lowercase: true },
    fullName: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Student", studentSchema);
