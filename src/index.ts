import { pool, testConnection } from "./config";
import { migrateTighteningConnections } from "./migrate-tightening";

async function main() {
  // Test the database connection
  const connected = await testConnection();

  if (!connected) {
    console.error("Failed to connect to database");
    process.exit(1);
  }

  try {
    // Get target model ID from command line argument, default to 8 for source
    const sourceModelId = parseInt(process.argv[2]) || 6;
    const targetModelId = parseInt(process.argv[3]) || 10;

    if (!targetModelId) {
      console.error("Usage: npm run dev <source_model_id> <target_model_id>");
      console.error("Example: npm run dev 8 9");
      console.error("\nDefault source model is 8 (PDe PE 2)");
      process.exit(1);
    }

    console.log(`\n=== Tightening Connection Migration ===`);
    console.log(`Source Model ID: ${sourceModelId}`);
    console.log(`Target Model ID: ${targetModelId}`);
    console.log(`=====================================\n`);

    // Run the migration
    const logFilePath = await migrateTighteningConnections({
      sourceModelId,
      targetModelId,
    });

    console.log("\n✓ Migration completed successfully!");
    console.log(`\nLog file saved to: ${logFilePath}`);
  } catch (error) {
    console.error("\n✗ Migration failed:", error);
    process.exit(1);
  } finally {
    // Close the pool when done
    await pool.end();
  }
}

main();
