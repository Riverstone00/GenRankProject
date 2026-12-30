import { localDatabase } from "../lib/official/database";
import { openRounds } from "../lib/weekly/open";
const db = localDatabase();
db.begin(openRounds)
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
