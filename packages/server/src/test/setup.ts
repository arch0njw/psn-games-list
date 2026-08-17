import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Isolates DbService's persisted JSON files (including auth.json) from the
// repo's real /data directory during test runs.
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'psn-server-test-'));
