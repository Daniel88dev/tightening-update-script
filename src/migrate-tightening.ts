import { pool } from "./config";
import { PoolClient } from "pg";
import * as fs from "fs";
import * as path from "path";

interface MigrationConfig {
  sourceModelId: number;
  targetModelId: number;
}

interface TighteningConnection {
  id: number;
  aps_id: number | null;
  no_aps_id: number | null;
  model_id: number;
  end_item_id: number | null;
  end_item_qty: number | null;
  torque_min: number | null;
  torque_max: number | null;
  pre_tightening: boolean;
  system: string | null;
  tightening_target: number | null;
  updated_by: number | null;
  tightening_job_name: string | null;
  untighten: boolean;
  tightening_note: string | null;
}

interface ApsRecord {
  id: number;
  aps_no: string;
  aps_name?: string;
}

interface EndItemMapping {
  sourceEndItemId: number;
  targetEndItemId: number;
}

interface MissingApsRecord {
  apsNo: string;
  apsId: number;
  apsName: string;
  connectionId: number;
}

interface MissingEndItem {
  endItemId: number;
  partNumber: string;
  partName: string;
  connectionId: number;
}

interface MigrationStats {
  endItemsCreated: number;
  apsRecordsCreated: number;
  noApsRecordsCreated: number;
  missingApsRecords: MissingApsRecord[];
  missingEndItems: MissingEndItem[];
  endItemsSkipped: number;
}

class Logger {
  private logFile: fs.WriteStream;
  private logPath: string;

  constructor(sourceModelId: number, targetModelId: number) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    this.logPath = path.join(
      process.cwd(),
      `migration-log-${sourceModelId}-to-${targetModelId}-${timestamp}.txt`
    );
    this.logFile = fs.createWriteStream(this.logPath, { flags: "a" });

    console.log(`Log file created: ${this.logPath}\n`);
  }

  log(message: string): void {
    console.log(message);
    this.logFile.write(message + "\n");
  }

  warn(message: string): void {
    console.warn(message);
    this.logFile.write("[WARN] " + message + "\n");
  }

  error(message: string): void {
    console.error(message);
    this.logFile.write("[ERROR] " + message + "\n");
  }

  close(): void {
    this.logFile.end();
  }

  getLogPath(): string {
    return this.logPath;
  }
}

/**
 * Migrates tightening connection records from source model to target model
 */
export async function migrateTighteningConnections(
  config: MigrationConfig
): Promise<string> {
  const logger = new Logger(config.sourceModelId, config.targetModelId);
  const client = await pool.connect();

  const stats: MigrationStats = {
    endItemsCreated: 0,
    apsRecordsCreated: 0,
    noApsRecordsCreated: 0,
    missingApsRecords: [],
    missingEndItems: [],
    endItemsSkipped: 0,
  };

  try {
    await client.query("BEGIN");

    logger.log(
      `Starting migration from model ${config.sourceModelId} to model ${config.targetModelId}`
    );
    logger.log("=".repeat(70));

    // Step 0: Migrate end_item_list records first (required for foreign keys)
    logger.log("\n[STEP 0] Migrating end_item_list records...");
    stats.endItemsCreated = await migrateEndItems(
      client,
      config,
      logger,
      stats
    );
    logger.log(
      `Created ${stats.endItemsCreated} end items (skipped ${stats.endItemsSkipped} already existing)`
    );

    // Step 1: Migrate APS-based tightening connections
    logger.log("\n[STEP 1] Migrating APS-based tightening connections...");
    stats.apsRecordsCreated = await migrateApsTighteningConnections(
      client,
      config,
      logger,
      stats
    );
    logger.log(
      `Created ${stats.apsRecordsCreated} APS-based tightening connections`
    );

    // Step 2: Migrate non-APS tightening connections
    logger.log("\n[STEP 2] Migrating non-APS tightening connections...");
    stats.noApsRecordsCreated = await migrateNoApsTighteningConnections(
      client,
      config,
      logger,
      stats
    );
    logger.log(
      `Created ${stats.noApsRecordsCreated} non-APS tightening connections`
    );

    await client.query("COMMIT");
    logger.log("\n" + "=".repeat(70));
    logger.log("Migration completed successfully");

    // Print summary
    printSummary(logger, stats);

    return logger.getLogPath();
  } catch (error) {
    await client.query("ROLLBACK");
    logger.error("Migration failed, rolling back: " + error);
    throw error;
  } finally {
    client.release();
    logger.close();
  }
}

/**
 * Prints migration summary
 */
function printSummary(logger: Logger, stats: MigrationStats): void {
  logger.log("\n" + "=".repeat(70));
  logger.log("MIGRATION SUMMARY");
  logger.log("=".repeat(70));
  logger.log(`Total end items created: ${stats.endItemsCreated}`);
  logger.log(
    `Total end items skipped (already exist): ${stats.endItemsSkipped}`
  );
  logger.log(`Total APS-based records created: ${stats.apsRecordsCreated}`);
  logger.log(`Total non-APS records created: ${stats.noApsRecordsCreated}`);
  logger.log(
    `Total tightening connections created: ${
      stats.apsRecordsCreated + stats.noApsRecordsCreated
    }`
  );
  logger.log(`Missing APS records: ${stats.missingApsRecords.length}`);
  logger.log(`Missing end items: ${stats.missingEndItems.length}`);

  if (stats.missingApsRecords.length > 0) {
    logger.log("\n" + "-".repeat(70));
    logger.log("MISSING APS RECORDS (not found in target model):");
    logger.log("-".repeat(70));
    logger.log("APS No\t\t| APS ID\t| APS Name\t\t\t| Connection ID");
    logger.log("-".repeat(70));

    for (const missing of stats.missingApsRecords) {
      logger.log(
        `${missing.apsNo}\t| ${missing.apsId}\t| ${missing.apsName}\t| ${missing.connectionId}`
      );
    }
  }

  if (stats.missingEndItems.length > 0) {
    logger.log("\n" + "-".repeat(70));
    logger.log("MISSING END ITEMS (not found in target model):");
    logger.log("-".repeat(70));
    logger.log("End Item ID\t| Part Number\t| Part Name\t\t\t| Connection ID");
    logger.log("-".repeat(70));

    for (const missing of stats.missingEndItems) {
      logger.log(
        `${missing.endItemId}\t| ${missing.partNumber}\t| ${missing.partName}\t| ${missing.connectionId}`
      );
    }
  }

  logger.log("\n" + "=".repeat(70));
}

/**
 * Migrates APS-based tightening connections
 */
async function migrateApsTighteningConnections(
  client: PoolClient,
  config: MigrationConfig,
  logger: Logger,
  stats: MigrationStats
): Promise<number> {
  // Get all tightening connections for source model that have aps_id
  const sourceConnections = await client.query<TighteningConnection>(
    `SELECT * FROM tightening_connection
     WHERE model_id = $1 AND aps_id IS NOT NULL`,
    [config.sourceModelId]
  );

  logger.log(
    `Found ${sourceConnections.rows.length} APS-based tightening connections to migrate`
  );

  let recordsCreated = 0;

  for (const connection of sourceConnections.rows) {
    // Get the aps_no from the source aps_id
    const sourceAps = await client.query<ApsRecord>(
      `SELECT id, aps_no, aps_name FROM aps_records WHERE id = $1`,
      [connection.aps_id]
    );

    if (sourceAps.rows.length === 0) {
      logger.warn(
        `APS record ${connection.aps_id} not found, skipping connection ${connection.id}`
      );
      continue;
    }

    const apsNo = sourceAps.rows[0].aps_no;
    const apsName = sourceAps.rows[0].aps_name || "N/A";

    // Find matching APS record in target model with same aps_no
    const targetAps = await client.query<ApsRecord>(
      `SELECT id FROM aps_records
       WHERE aps_no = $1 AND model_id = $2`,
      [apsNo, config.targetModelId]
    );

    if (targetAps.rows.length === 0) {
      logger.warn(
        `No matching APS record found for aps_no ${apsNo} in target model ${config.targetModelId}, skipping connection ${connection.id}`
      );

      // Track missing APS record
      stats.missingApsRecords.push({
        apsNo,
        apsId: sourceAps.rows[0].id,
        apsName,
        connectionId: connection.id,
      });
      continue;
    }

    const targetApsId = targetAps.rows[0].id;

    // Map end_item_id if it exists
    let targetEndItemId = connection.end_item_id;
    if (connection.end_item_id) {
      const mappedEndItem = await mapEndItem(
        client,
        connection.end_item_id,
        config,
        logger,
        stats,
        connection.id
      );
      if (mappedEndItem) {
        targetEndItemId = mappedEndItem;
      } else {
        logger.warn(
          `Could not map end_item_id ${connection.end_item_id} for connection ${connection.id}, using original value`
        );
      }
    }

    // Create new tightening connection with target model and aps_id
    await client.query(
      `INSERT INTO tightening_connection (
        aps_id, no_aps_id, model_id, end_item_id, end_item_qty,
        torque_min, torque_max, pre_tightening, system, tightening_target,
        updated_by, tightening_job_name, untighten, tightening_note
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        targetApsId,
        connection.no_aps_id,
        config.targetModelId,
        targetEndItemId,
        connection.end_item_qty,
        connection.torque_min,
        connection.torque_max,
        connection.pre_tightening,
        connection.system,
        connection.tightening_target,
        connection.updated_by,
        connection.tightening_job_name,
        connection.untighten,
        connection.tightening_note,
      ]
    );

    recordsCreated++;
  }

  return recordsCreated;
}

/**
 * Migrates non-APS tightening connections
 */
async function migrateNoApsTighteningConnections(
  client: PoolClient,
  config: MigrationConfig,
  logger: Logger,
  stats: MigrationStats
): Promise<number> {
  // Get all tightening connections for source model that don't have aps_id
  const sourceConnections = await client.query<TighteningConnection>(
    `SELECT * FROM tightening_connection
     WHERE model_id = $1 AND aps_id IS NULL`,
    [config.sourceModelId]
  );

  logger.log(
    `Found ${sourceConnections.rows.length} non-APS tightening connections to migrate`
  );

  let recordsCreated = 0;

  for (const connection of sourceConnections.rows) {
    // Map end_item_id if it exists
    let targetEndItemId = connection.end_item_id;
    if (connection.end_item_id) {
      const mappedEndItem = await mapEndItem(
        client,
        connection.end_item_id,
        config,
        logger,
        stats,
        connection.id
      );
      if (mappedEndItem) {
        targetEndItemId = mappedEndItem;
      } else {
        logger.warn(
          `Could not map end_item_id ${connection.end_item_id} for connection ${connection.id}, using original value`
        );
      }
    }

    // Create new tightening connection with target model
    await client.query(
      `INSERT INTO tightening_connection (
        aps_id, no_aps_id, model_id, end_item_id, end_item_qty,
        torque_min, torque_max, pre_tightening, system, tightening_target,
        updated_by, tightening_job_name, untighten, tightening_note
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        connection.aps_id,
        connection.no_aps_id,
        config.targetModelId,
        targetEndItemId,
        connection.end_item_qty,
        connection.torque_min,
        connection.torque_max,
        connection.pre_tightening,
        connection.system,
        connection.tightening_target,
        connection.updated_by,
        connection.tightening_job_name,
        connection.untighten,
        connection.tightening_note,
      ]
    );

    recordsCreated++;
  }

  return recordsCreated;
}

/**
 * Migrates end_item_list records from source to target model
 */
async function migrateEndItems(
  client: PoolClient,
  config: MigrationConfig,
  logger: Logger,
  stats: MigrationStats
): Promise<number> {
  // Get all tightening parts from source model
  const sourceEndItems = await client.query(
    `SELECT * FROM end_item_list
     WHERE model_id = $1`,
    [config.sourceModelId]
  );

  logger.log(
    `Found ${sourceEndItems.rows.length} tightening end items to migrate`
  );

  let recordsCreated = 0;

  for (const endItem of sourceEndItems.rows) {
    // Check if end item already exists in target model (by part_number)

    // Map upg_id if it exists
    let targetUpgId = endItem.upg_id;
    if (endItem.upg_id) {
      // Get source UPG
      const sourceUpg = await client.query(
        `SELECT upg_no FROM upg_list WHERE id = $1`,
        [endItem.upg_id]
      );

      if (sourceUpg.rows.length > 0) {
        // Find matching UPG in target model
        const targetUpg = await client.query(
          `SELECT id FROM upg_list
           WHERE upg_no = $1 AND model_id = $2`,
          [sourceUpg.rows[0].upg_no, config.targetModelId]
        );

        if (targetUpg.rows.length > 0) {
          targetUpgId = targetUpg.rows[0].id;
        } else {
          logger.warn(
            `Could not find UPG ${sourceUpg.rows[0].upg_no} in target model for end item ${endItem.part_number}`
          );
          targetUpgId = null;
        }
      }
    }

    // Create end item in target model
    await client.query(
      `INSERT INTO end_item_list (
        model_id, part_number, part_name, upg_id, tightening_part,
        item_option, item_note, total_qty, system, keep_open, install_drawing, updated_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        config.targetModelId,
        endItem.part_number,
        endItem.part_name,
        targetUpgId,
        endItem.tightening_part,
        endItem.item_option,
        endItem.item_note,
        endItem.total_qty,
        endItem.system,
        endItem.keep_open,
        endItem.install_drawing,
        endItem.updated_by,
      ]
    );

    logger.log(
      `Created end item: ${endItem.part_number} - ${endItem.part_name}`
    );
    recordsCreated++;
  }

  return recordsCreated;
}

/**
 * Maps end_item from source model to target model based on part_number
 */
async function mapEndItem(
  client: PoolClient,
  sourceEndItemId: number,
  config: MigrationConfig,
  logger: Logger,
  stats: MigrationStats,
  connectionId: number
): Promise<number | null> {
  // Get source end item
  const sourceEndItem = await client.query(
    `SELECT part_number, part_name FROM end_item_list WHERE id = $1`,
    [sourceEndItemId]
  );

  if (sourceEndItem.rows.length === 0) {
    return null;
  }

  const partNumber = sourceEndItem.rows[0].part_number;
  const partName = sourceEndItem.rows[0].part_name;

  // Find matching end item in target model with same part_number
  const targetEndItem = await client.query(
    `SELECT id FROM end_item_list
     WHERE part_number = $1 AND model_id = $2`,
    [partNumber, config.targetModelId]
  );

  if (targetEndItem.rows.length === 0) {
    // Track missing end item
    stats.missingEndItems.push({
      endItemId: sourceEndItemId,
      partNumber,
      partName,
      connectionId,
    });
    return null;
  }

  return targetEndItem.rows[0].id;
}
