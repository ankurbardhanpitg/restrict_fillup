import { readFileSync } from "fs";
import path from "path";

const USERS_FILE = path.join(process.cwd(), "data", "users.json");

/**
 * Load users from data/users.json on every call.
 * Passwords are plain text for this demo only.
 */
export function loadUsers() {
  const raw = readFileSync(USERS_FILE, "utf-8");
  return JSON.parse(raw);
}
