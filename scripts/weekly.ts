import { localDatabase } from "../lib/official/database";
import { weekly } from "../lib/weekly/worker";
const db = localDatabase();
weekly(db, 6)
  .then((summary) => {
    console.log(summary);
    if (summary.authIssues) process.exitCode = 1;
  })
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
