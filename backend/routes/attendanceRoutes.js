import express from "express";
import {
  markAttendance,
  getAttendance,
  getStudentsByYear,
  scanAttendance,
  getTodayAttendance
} from "../controllers/attendanceController.js";

import upload from "../middleware/upload.js"; // 🔥 correct one

const router = express.Router();

router.post("/mark", markAttendance);
router.get("/", getAttendance);
router.get("/students", getStudentsByYear);

/* 🔥 FIXED */
router.post("/scan", upload.single("image"), scanAttendance);

router.get("/today", getTodayAttendance);

export default router;