import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Student"
  },

  studentName: String,

  year: Number,

  /* ✅ DATE */
  date: {
    type: String,
    required: true
  },

  /* ✅ NEW SESSION FIELD */
  session: {
    type: String,
    enum: ["morning", "evening"],
    required: true
  },

  /* ❌ REMOVE time (not needed) */

  /* ✅ STATUS FIX */
  status: {
    type: String,
    enum: ["Present", "Absent"],
    default: "Absent"
  },

  room: String,
  hostel: String

}, { timestamps: true });

/* ✅ OPTIONAL (BEST PRACTICE) */
attendanceSchema.index(
  { date: 1, session: 1, studentName: 1, year: 1 },
  { unique: true }
);

export default mongoose.model("Attendance", attendanceSchema);