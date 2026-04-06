import multer from "multer";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },

  filename: (req, file, cb) => {
    const ext = file.originalname.split(".").pop();
    const regNo = req.body?.regNo;

    if (regNo) {
      cb(null, regNo + "." + ext); // ✅ correct
    } else {
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, unique + "." + ext); // ✅ fallback (no undefined)
    }
  }
});

const upload = multer({ storage });

export default upload;