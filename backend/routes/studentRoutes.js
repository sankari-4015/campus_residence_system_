import express from "express";
import * as studentController from "../controllers/studentController.js";
import upload from "../middleware/upload.js";
import Student from "../models/Student.js"; // 🔥 ADD THIS

const router = express.Router();

// ================= REGISTER =================
router.post(
  "/register",
  upload.any(),
  studentController.registerStudent
);

// ================= VIEW =================
router.get("/new", studentController.getNewStudents);
router.get("/approved", studentController.getApprovedStudents);
router.get("/old", studentController.getOldStudents);

// 🔥 EXISTING (ID BASED)
router.get("/:id", studentController.getStudentById);

// ================= 🔥 ADD THIS (IMPORTANT) =================
router.get("/regno/:regNo", async (req, res) => {
  try {
    const student = await Student.findOne({
      registerNumber: req.params.regNo
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found"
      });
    }

    res.json(student);

  } catch (err) {
    console.error("REGNO ERROR:", err);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
});

// ================= ACTIONS =================
router.put("/accept/:id", studentController.acceptStudent);
router.put("/reject/:id", studentController.rejectStudent);
router.put("/promote-year", studentController.promoteYear);
router.put("/update/:id", upload.any(), studentController.updateStudent);

export default router;