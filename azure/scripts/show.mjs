// Prepares the request and prints the answers for check.sh.
import { readFileSync } from "node:fs";

const mode = process.argv[2];
const answer = () => {
  const text = readFileSync(0, "utf8");
  try {
    return JSON.parse(text);
  } catch {
    console.error(`Unexpected answer: ${text.slice(0, 300) || "(empty)"}`);
    process.exit(1);
  }
};

if (mode === "plan-request") {
  const file = new URL("../../power-platform/dataverse/standard-tasks.json", import.meta.url);
  const standardTasks = JSON.parse(readFileSync(file, "utf8"));
  const start = new Date(Date.now() + 28 * 86_400_000).toISOString().slice(0, 10);
  console.log(
    JSON.stringify({ jobTitle: "Digital Merchandiser", department: "E-commerce", location: "Chicago", startDate: start, standardTasks }),
  );
} else if (mode === "letter") {
  const { status, details, message, error } = answer();
  if (error) throw new Error(error.message);
  console.log(`Result: ${status}. ${message}`);
  console.table(details);
} else {
  const { suggestions, tasks, error } = answer();
  if (error) throw new Error(error.message);
  console.log(`Suggested Tasks: ${suggestions}`);
  console.table(tasks.map(({ source, title, owner, dueDate }) => ({ source, title, owner, dueDate })));
}
