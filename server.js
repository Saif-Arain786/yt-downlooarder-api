const express = require("express");
const ytdl = require("@distube/ytdl-core");
const cors = require("cors");

const app = express();

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json()); // Add this to parse JSON bodies

app.post("/download", async (req, res) => {
  try {
    const { url, quality = "720p", format } = req.body; // Extract from JSON body

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ error: "Invalid YouTube URL" });
    }

    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title
      .replace(/[^a-zA-Z0-9\s]/g, "")
      .trim()
      .replace(/\s/g, "_");

    const progressiveFormats = info.formats.filter(
      (f) => f.hasVideo && f.hasAudio && (!format || f.container === format)
    );

    if (progressiveFormats.length === 0) {
      return res.status(404).json({
        error: "No progressive formats available for this video in the requested format.",
      });
    }

    let selectedFormat;

    if (quality === "highest") {
      selectedFormat = progressiveFormats.sort((a, b) => b.itag - a.itag)[0];
    } else {
      selectedFormat = progressiveFormats.find((f) => f.qualityLabel === quality);
    }

    if (!selectedFormat) {
      selectedFormat = progressiveFormats.sort((a, b) => b.itag - a.itag)[0];
    }

    const filename = `${title}.${selectedFormat.container}`;

    res.header("Content-Disposition", `attachment; filename="${filename}"`);
    res.header("Content-Type", `video/${selectedFormat.container}`);

    ytdl(url, { format: selectedFormat })
      .on("error", (err) => {
        console.error("YTDL Stream error:", err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to get video stream." });
        }
      })
      .pipe(res);
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({ error: "Failed to process request." });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ YTDownloader Pro backend running at http://localhost:${PORT}`);
});