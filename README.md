# Tightening Connection Migration Script

This script migrates tightening connection records from one model to another in the PostgreSQL database.

## Features

- Migrates APS-based tightening connections (matches by `aps_no`)
- Migrates non-APS tightening connections
- Maps end items between models (matches by `part_number`)
- Transaction-based (rolls back on error)
- Comprehensive logging to timestamped `.txt` file
- Summary report with missing APS records and end items

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure database credentials in `.env`:
```
DB_USER=your_user
DB_HOST=localhost
DB_NAME=ots_next
DB_PASSWORD=your_password
DB_PORT=5432
```

3. Build the project:
```bash
npm run build
```

## Usage

```bash
npm start <source_model_id> <target_model_id>
```

**Example:**
```bash
# Migrate from model 6 to model 10
npm start 6 10
```

Or build and run in one command:
```bash
npm run dev 6 10
```

## What Gets Migrated

### APS-based Connections
- Finds all `tightening_connection` records for source model with `aps_id`
- Matches APS record in target model by `aps_no`
- Maps `end_item_id` to target model by `part_number`
- Creates new connection with all data preserved

### Non-APS Connections
- Finds all `tightening_connection` records for source model with `aps_id IS NULL`
- Maps `end_item_id` to target model by `part_number`
- Creates new connection with all data preserved

### Preserved Data
- `end_item_qty`
- `torque_min` / `torque_max`
- `pre_tightening`
- `system`
- `tightening_target`
- `updated_by`
- `tightening_job_name`
- `untighten`
- `tightening_note`

## Output

The script creates a timestamped log file:
```
migration-log-<source_id>-to-<target_id>-<timestamp>.txt
```

### Log Contents
- All console output
- Warnings for missing records
- Summary with statistics
- **Missing APS Records table** - APS records not found in target model
- **Missing End Items table** - End items not found in target model

### Summary Example
```
======================================================================
MIGRATION SUMMARY
======================================================================
Total APS-based records created: 45
Total non-APS records created: 12
Total records created: 57
Missing APS records: 3
Missing end items: 2

----------------------------------------------------------------------
MISSING APS RECORDS (not found in target model):
----------------------------------------------------------------------
APS No		| APS ID	| APS Name			| Connection ID
----------------------------------------------------------------------
APS-123		| 45		| Example APS		| 789
...

----------------------------------------------------------------------
MISSING END ITEMS (not found in target model):
----------------------------------------------------------------------
End Item ID	| Part Number	| Part Name			| Connection ID
----------------------------------------------------------------------
123		| P-12345	| Example Part		| 790
...
======================================================================
```

## Important Notes

- The script uses database transactions - all changes are rolled back if any error occurs
- Missing APS records and end items are tracked and reported but do not stop the migration
- The log file can be searched to find which specific records were not migrated
- Always review the summary report after migration to identify any missing mappings