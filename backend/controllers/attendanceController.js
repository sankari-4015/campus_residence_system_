import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";
import * as faceapi from "face-api.js";
import canvas from "canvas";
import path from "path";

const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

let modelsLoaded = false;

/* ================= SESSION FUNCTION ================= */
const getSession = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "morning" : "evening";
};

/* ================= LOAD MODELS ================= */
const loadModels = async () => {
  if (modelsLoaded) return;

  await faceapi.nets.ssdMobilenetv1.loadFromDisk("models");
  await faceapi.nets.faceRecognitionNet.loadFromDisk("models");
  await faceapi.nets.faceLandmark68Net.loadFromDisk("models");

  modelsLoaded = true;
};

/* ================= AUTO CREATE DAILY ================= */
const createDailyAttendance = async (date, session) => {
  const students = await Student.find({
    status: "approved",
    vacated: false
  });

  for (let s of students) {
    const exists = await Attendance.findOne({
      date,
      session,
      studentName: s.studentName,
      year: Number(s.college.yearOfStudy)
    });

    if (!exists) {
      await Attendance.create({
        date,
        session,
        year: Number(s.college.yearOfStudy),
        studentName: s.studentName,
        room: s?.hostel?.room || "",
        hostel: s?.hostel?.block || "",
        status: "Absent"
      });
    }
  }
};

/* ================= 12-HOUR EXPIRY ================= */
const markExpiredAttendance = async () => {
  const now = new Date();
  const allPresent = await Attendance.find({ status: "Present" });

  for (let record of allPresent) {
    const updatedAt = new Date(record.updatedAt);
    const diff = now - updatedAt;

    if (diff > 12 * 60 * 60 * 1000) {
      record.status = "Absent";
      await record.save();
    }
  }
};

setInterval(markExpiredAttendance, 60 * 60 * 1000);

/* ================= MARK ATTENDANCE ================= */
export const markAttendance = async (req, res) => {
  try {
    const { date, session, attendance } = req.body;

    const today = new Date().toISOString().split("T")[0];

    // ❌ block past & future
    if (date !== today) {
      return res.status(400).json({
        message: "❌ Only today attendance allowed"
      });
    }

    for (let item of attendance) {
      await Attendance.findOneAndUpdate(
        {
          date,
          session,
          studentName: item.name,
          year: Number(item.year) // ✅ FIX
        },
        {
          $set: {
            status: item.status,
            room: item.room,
            hostel: item.hostel
          }
        },
        { upsert: true }
      );
    }

    res.json({ message: "✅ Saved" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error" });
  }
};

/* ================= GET ATTENDANCE ================= */
export const getAttendance = async (req, res) => {
  try {
    const { date, year } = req.query;

    let query = { date };

    if (year && year !== "all") {
      query.year = year;
    }

    const records = await Attendance.find(query);

    res.json(records);

  } catch (err) {
    res.status(500).json({ message: "Error fetching attendance" });
  }
};

/* ================= GET STUDENTS ================= */
export const getStudentsByYear = async (req, res) => {
  try {
    const { year } = req.query;

    let query = {
      status: "approved",
      vacated: false
    };

    if (year && year !== "all") {
      query["college.yearOfStudy"] = year;
    }

    const students = await Student.find(query);
    res.json(students);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching students" });
  }
};

/* ================= FACE SCAN ================= */
export const scanAttendance = async (req, res) => {
  try {
    const { date, session } = req.body;

    const today = new Date().toISOString().split("T")[0];

    // ❌ allow only today
    if (date !== today) {
      return res.json({
        success: false,
        message: "❌ Scan allowed only for today"
      });
    }

    await createDailyAttendance(date, session);

    if (!req.file) return res.json({ success: false });

    await loadModels();

    const img1 = await canvas.loadImage(
      path.join("uploads", req.file.filename)
    );

    const det1 = await faceapi
      .detectSingleFace(img1)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!det1) return res.json({ success: false });

    const students = await Student.find({ status: "approved" });

    let bestMatch = null;
    let bestSimilarity = 0;

    for (let s of students) {
      if (!s.photo) continue;

      const img2 = await canvas.loadImage(
        path.join("uploads", s.photo)
      );

      const det2 = await faceapi
        .detectSingleFace(img2)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!det2) continue;

      const distance = faceapi.euclideanDistance(
        det1.descriptor,
        det2.descriptor
      );

      const similarity = (1 - distance) * 100;

      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestMatch = s;
      }
    }

    if (bestMatch && bestSimilarity > 50) {

      await Attendance.findOneAndUpdate(
        {
          date,
          session,
          studentName: bestMatch.studentName,
          year: Number(bestMatch.college.yearOfStudy)
        },
        { $set: { status: "Present" } },
        { upsert: true } // ✅ FIX
      );

      return res.json({
        success: true,
        name: bestMatch.studentName
      });
    }

    res.json({ success: false });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }
};

/* ================= TODAY ================= */
export const getTodayAttendance = async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const session = getSession();

    await createDailyAttendance(today, session);

    const data = await Attendance.find({ date: today, session });
    res.json(data);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error" });
  }
};