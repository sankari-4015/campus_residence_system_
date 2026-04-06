import { useState, useEffect, useRef } from "react";
import "../../styles/WardenPages.css";
import WardenSidebar from "../../components/WardenSidebar";

function Attendance() {
  const [year, setYear] = useState("all");
  const [date, setDate] = useState("");
  const [attendanceData, setAttendanceData] = useState({});
  const [showView, setShowView] = useState(false);
  const [students, setStudents] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const today = new Date().toISOString().split("T")[0];
  const isToday = date === today;

  const [session, setSession] = useState("morning");

  const videoRef = useRef();

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setDate(today);

    const hour = new Date().getHours();
    setSession(hour < 12 ? "morning" : "evening");
  }, []);

  /* ================= FETCH STUDENTS ================= */
  const fetchStudents = async () => {
    try {
      const res = await fetch(
        `http://localhost:5000/api/attendance/students?year=${year}`
      );
      const data = await res.json();
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [year]);

  /* ================= FETCH ATTENDANCE ================= */
  const fetchAttendance = async () => {
    try {
      if (!date || !students.length) return;

      const res = await fetch(
        `http://localhost:5000/api/attendance?date=${date}&year=${year}`
      );

      const data = await res.json();

      const mapped = {};

      students.forEach((student) => {
        const morning = data.find(
          (item) =>
            item.studentName === student.studentName &&
            item.session === "morning"
        );

        const evening = data.find(
          (item) =>
            item.studentName === student.studentName &&
            item.session === "evening"
        );

        mapped[student._id] = {
          morning: morning ? morning.status : "Absent",
          evening: evening ? evening.status : "Absent"
        };
      });

      setAttendanceData(mapped);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [date, year, students]);

  /* ================= FACE SCAN ================= */
  const startScan = async () => {
    try {
      setScanning(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: true
      });

      videoRef.current.srcObject = stream;

      videoRef.current.onloadedmetadata = () => {
        videoRef.current.play();

        setTimeout(async () => {
          try {
            const canvas = document.createElement("canvas");
            const video = videoRef.current;

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0);

            const blob = await (await fetch(canvas.toDataURL())).blob();

            const formData = new FormData();
            formData.append("image", blob, "scan.jpg");
            formData.append("date", date);
            formData.append("session", session);

            const res = await fetch(
              "http://localhost:5000/api/attendance/scan",
              {
                method: "POST",
                body: formData
              }
            );

            const data = await res.json();

            stream.getTracks().forEach((t) => t.stop());
            setScanning(false);

            if (!data.success) {
              alert(data.message || "Face not matched");
              return;
            }

            const matchedStudent = students.find(
              (s) => s.studentName === data.name
            );

            if (matchedStudent) {
              setAttendanceData((prev) => ({
                ...prev,
                [matchedStudent._id]: {
                  ...prev[matchedStudent._id],
                  [session]: "Present"
                }
              }));
            }

            alert(`✅ ${data.name} Attendance Marked`);
          } catch (err) {
            console.error(err);
            setScanning(false);
          }
        }, 3000);
      };
    } catch (err) {
      console.error(err);
      setScanning(false);
    }
  };

  const stopScan = () => {
    const stream = videoRef.current?.srcObject;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setScanning(false);
  };

  const handleSubmit = async () => {
    const payload = students.map((s) => ({
      name: s.studentName,
      year: s.college.yearOfStudy,
      room: s?.hostel?.room || "",
      hostel: s?.hostel?.block || "",
      status:
        session === "morning"
          ? attendanceData[s._id]?.morning
          : attendanceData[s._id]?.evening
    }));

    await fetch("http://localhost:5000/api/attendance/mark", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ date, session, attendance: payload })
    });

    alert("✅ Attendance Submitted");
    setEditMode(false);
  };

  return (
    <div className="warden-layout">
      <WardenSidebar />

      <div className="warden-page attendance-page">
        <div className="page-header">
          <h1>Attendance Management</h1>
          <p className="breadcrumb">Dashboard / Attendance</p>

          <h3>
            {session === "morning"
              ? "🌅 Morning Attendance"
              : "🌙 Evening Attendance"}
          </h3>
        </div>

        <div style={{ textAlign: "right", marginBottom: "20px" }}>
          <button
            className="action-btn"
            onClick={() => setShowView(!showView)}
          >
            {showView ? "Mark Attendance" : "View Attendance"}
          </button>

          <button
            className="action-btn"
            onClick={startScan}
            disabled={!isToday}
          >
            Scan Attendance
          </button>

          {showView && isToday && (
            <button
              className="action-btn"
              onClick={() => setEditMode(true)}
            >
              Edit
            </button>
          )}
        </div>

        {scanning && (
          <div style={{ position: "relative", display: "inline-block" }}>
            <video ref={videoRef} autoPlay className="camera-preview"></video>

            <button
              onClick={stopScan}
              style={{
                position: "absolute",
                top: "10px",
                right: "10px",
                background: "white",
                border: "none",
                borderRadius: "50%",
                width: "30px",
                height: "30px",
                cursor: "pointer"
              }}
            >
              ✖
            </button>
          </div>
        )}

        <div className="attendance-controls">
          <div>
            <label>Select Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="year-buttons">
            <button onClick={() => setYear("all")}>All Years</button>
            <button onClick={() => setYear("1")}>First Year</button>
            <button onClick={() => setYear("2")}>Second Year</button>
            <button onClick={() => setYear("3")}>Third Year</button>
            <button onClick={() => setYear("4")}>Fourth Year</button>
          </div>
        </div>

        <div className="table-card">
          <table className="warden-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Year</th>
                <th>Room No</th>
                <th>Morning</th>
                <th>Evening</th>
              </tr>
            </thead>

            <tbody>
              {students.length === 0 ? (
                <tr>
                  <td colSpan="5">No students found</td>
                </tr>
              ) : (
                students.map((student) => {
                  const record = attendanceData[student._id] || {
                    morning: "Absent",
                    evening: "Absent"
                  };

                  return (
                    <tr key={student._id}>
                      <td>{student.studentName}</td>
                      <td>{student?.college?.yearOfStudy} Year</td>
                      <td>{student?.hostel?.room || "-"}</td>
                      <td>{record.morning}</td>
                      <td>{record.evening}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!showView && isToday && (
          <button className="action-btn" onClick={handleSubmit}>
            Submit Attendance
          </button>
        )}
      </div>
    </div>
  );
}

export default Attendance;