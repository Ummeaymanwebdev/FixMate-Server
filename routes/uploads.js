import { Router } from "express";
import { verifyToken } from "../middleware/auth.js";

const r = Router();
// ImgBB upload: the API key stays on the server. Body: { image: "<base64>" }

r.post("/imgbb", verifyToken, async (req, res) => {
  if (!process.env.IMGBB_API_KEY) {
    return res.status(503).json({
      message: "ImgBB key is missing on the server",
    });
  }

  const image = req.body?.image;

  if (!image || typeof image !== "string") {
    return res.status(400).json({ message: "No image" });
  }

  try {
    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`,
      {
        method: "POST",
        body: new URLSearchParams({ image }),
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.success) {
      return res.status(502).json({
        message: "Image upload failed",
      });
    }

    return res.json({ url: data.data.url });
  } catch {
    return res.status(502).json({
      message: "Image upload service is unavailable",
    });
  }
});

export default r;
