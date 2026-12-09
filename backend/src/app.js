const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const voterRoutes = require("./routes/voterRoutes");
const electionRoutes = require("./routes/electionRoutes");
const studentRoutes = require("./routes/studentRoutes");

const app = express();

// Only the frontend may call the API from a browser. Comma-separate several.
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Non-browser clients (curl, server-to-server) send no Origin header.
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    allowedHeaders: ["Content-Type", "x-admin-address", "x-admin-signature", "x-admin-timestamp"],
  })
);
app.use(express.json({ limit: "2mb" })); // room for a large student roster CSV

// Generous overall limit; the results page polls every few seconds.
app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
  })
);

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use("/api/voters", voterRoutes);
app.use("/api/election", electionRoutes);
app.use("/api/students", studentRoutes);

// Fallback 404
app.use((req, res) => res.status(404).json({ error: "Not found" }));

// Malformed JSON and other unexpected errors: answer in JSON, never leak a stack.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
