// printFoldersOnly.js
import fs from "fs";
import path from "path";

/**
 * Recursively print only folders in a tree structure
 * @param {string} dirPath - starting directory
 * @param {string} prefix - internal formatting (no need to pass manually)
 */
function printFoldersOnly(dirPath, prefix = "") {
  const items = fs.readdirSync(dirPath, { withFileTypes: true });

  // Filter and sort to keep directories first
  const dirs = items
    .filter((item) => item.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  dirs.forEach((dir, index) => {
    const isLast = index === dirs.length - 1;
    const pointer = isLast ? "└── " : "├── ";
    console.log(prefix + pointer + dir.name);

    const fullPath = path.join(dirPath, dir.name);
    const newPrefix = prefix + (isLast ? "    " : "│   ");
    printFoldersOnly(fullPath, newPrefix);
  });
}

/**
 * Usage:
 *   node printFoldersOnly.js .
 *   node printFoldersOnly.js ./backend
 *   node printFoldersOnly.js ./blockchain
 */
const args = process.argv.slice(2);
const targetDir = args[0] || ".";
console.log(`📁 Folder structure of: ${path.resolve(targetDir)}\n`);
printFoldersOnly(targetDir);
