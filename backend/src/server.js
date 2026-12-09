require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const { initBlockchain } = require("./services/blockchainService");

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();

  try {
    initBlockchain();
  } catch (err) {
    console.warn(
      "Blockchain not initialized:",
      err.message,
      "\n(Deploy the contract first with `npm run deploy:local` from the repo root.)"
    );
  }

  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

start();
