// import { config as dotenvConfig } from "dotenv";
// import { HardhatUserConfig } from "hardhat/config";
// import "@nomicfoundation/hardhat-toolbox";

// dotenvConfig();

// const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL || "";
// const PRIVATE_KEY = process.env.PRIVATE_KEY || "";

// const config = {
//   solidity: "0.8.19",
//   networks: {
//     sepolia: {
//       url: SEPOLIA_RPC_URL,
//       accounts: [PRIVATE_KEY],
//     },
//   },
//   paths: {
//     artifacts: "./artifacts",
//     sources: "./contracts",
//     cache: "./cache",
//     tests: "./test",
//   },
// };

// export default config;

// require("@nomicfoundation/hardhat-toolbox");
// require("dotenv").config({ path: "../backend/.env" });

// module.exports = {
//   solidity: "0.8.19",
//   networks: {
//     sepolia: {
//       url: process.env.SEPOLIA_RPC_URL,
//       accounts: [process.env.PRIVATE_KEY]
//     },
//     localhost: {
//       url: "http://127.0.0.1:8545"
//     }
//   }
// };

import "@nomicfoundation/hardhat-toolbox";
import { config as dotenvConfig } from "dotenv";
import { resolve } from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from backend/.env
dotenvConfig({ path: resolve(__dirname, "../backend/.env") });

/** @type import('hardhat/config').HardhatUserConfig */
const config = {
  solidity: "0.8.19",
  networks: {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
      accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : []
    },
    localhost: {
      url: "http://127.0.0.1:8545"
    }
  }
};

export default config;

