import app from "./app";
import { env } from "./config/env";
import { connectDatabase } from "./infrastructure/database";

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    app.listen(env.PORT, () => {
      console.log(
        `SecureTrack server running in ${env.NODE_ENV} mode on port ${env.PORT}`
      );
    });
  } catch (error) {
    console.error("Failed to start SecureTrack:", error);
    process.exit(1);
  }
}

startServer();