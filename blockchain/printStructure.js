// printStructure.js
import fs from "fs";
import path from "path";

/**
 * Recursively print the directory structure of a given path.
 * @param {string} dirPath - starting directory
 * @param {string} prefix - internal use for tree formatting
 */
function printDirStructure(dirPath, prefix = "") {
  const items = fs.readdirSync(dirPath, { withFileTypes: true });

  // Sort directories first
  items.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });

  items.forEach((item, index) => {
    const isLast = index === items.length - 1;
    const pointer = isLast ? "└── " : "├── ";
    console.log(prefix + pointer + item.name);

    const fullPath = path.join(dirPath, item.name);
    if (item.isDirectory()) {
      const newPrefix = prefix + (isLast ? "    " : "│   ");
      printDirStructure(fullPath, newPrefix);
    }
  });
}

/**
 * Example usage:
 *   node printStructure.js ./backend
 *   node printStructure.js ./blockchain
 *   node printStructure.js .
 */
const args = process.argv.slice(2);
const targetDir = args[0] || ".";
console.log(`📂 Directory structure of: ${path.resolve(targetDir)}\n`);
printDirStructure(targetDir);
