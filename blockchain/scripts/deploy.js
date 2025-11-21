// // blockchain/scripts/deploy.js
// import hre from "hardhat";
// import fs from 'fs';
// import path from 'path';

// async function main() {
//   console.log("🚀 Deploying HerbChain contract...");

//   // Get the contract factory
//   const HerbChain = await hre.ethers.getContractFactory("HerbChain");
  
//   // Deploy contract
//   const herbChain = await HerbChain.deploy();
//   await herbChain.waitForDeployment();

//   const address = await herbChain.getAddress();
//   console.log("✅ HerbChain deployed to:", address);

//   // Update environment variables
//   const envUpdates = {
//     BLOCKCHAIN_CONTRACT_ADDRESS: address,
//     BLOCKCHAIN_RPC_URL: 'http://127.0.0.1:8545'
//   };

//   // Update or create .env file
//   Object.entries(envUpdates).forEach(([key, value]) => {
//     if (envContent.includes(`${key}=`)) {
//       envContent = envContent.replace(
//         new RegExp(`${key}=.*`), 
//         `${key}=${value}`
//       );
//     } else {
//       envContent += `\n${key}=${value}`;
//     }
//   });

//   // Update .env file
//   const envPath = path.join(process.cwd(), '..', 'backend', '.env');
//   let envContent = '';
  
//   try {
//     envContent = fs.readFileSync(envPath, 'utf8');
//   } catch (err) {
//     console.log('No existing .env file, creating new one');
//   }

//   // Replace or add HERBCHAIN_ADDRESS
//   if (envContent.includes('HERBCHAIN_ADDRESS=')) {
//     envContent = envContent.replace(/HERBCHAIN_ADDRESS=.*/, `HERBCHAIN_ADDRESS=${address}`);
//   } else {
//     envContent += `\nHERBCHAIN_ADDRESS=${address}`;
//   }

//   fs.writeFileSync(envPath, envContent);
//   console.log("✅ Updated backend .env with new contract address");

//   // If not on localhost, verify on Etherscan
//   if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
//     console.log("\n⏳ Waiting for block confirmations...");
//     await herbChain.deploymentTransaction().wait(6);
    
//     console.log("\n🔍 Verifying contract on Etherscan...");
//     try {
//       await hre.run("verify:verify", {
//         address: address,
//         constructorArguments: [],
//       });
//       console.log("✅ Contract verified on Etherscan");
//     } catch (error) {
//       console.log("❌ Verification failed:", error.message);
//     }
//   }
// }

// main().catch((error) => {
//   console.error("❌ Deployment failed:", error);
//   process.exitCode = 1;
// });


// // // blockchain/scripts/deploy.js
// // const hre = require("hardhat");

// // async function main() {
// //   console.log("🚀 Deploying HerbChain contract...");

// //   // Get the contract factory
// //   const HerbChain = await hre.ethers.getContractFactory("HerbChain");
  
// //   // Deploy the contract
// //   const herbChain = await HerbChain.deploy();
  
// //   // Wait for deployment to finish
// //   await herbChain.waitForDeployment();
  
// //   const address = await herbChain.getAddress();
  
// //   console.log("✅ HerbChain deployed to:", address);
// //   console.log("\n📝 Add this to your .env file:");
// //   console.log(`HERBCHAIN_ADDRESS=${address}`);
  
// //   // Verify on Etherscan (optional - only if deploying to testnet/mainnet)
// //   if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
// //     console.log("\n⏳ Waiting for block confirmations...");
// //     await herbChain.deploymentTransaction().wait(6);
    
// //     console.log("\n🔍 Verifying contract on Etherscan...");
// //     try {
// //       await hre.run("verify:verify", {
// //         address: address,
// //         constructorArguments: [],
// //       });
// //       console.log("✅ Contract verified on Etherscan");
// //     } catch (error) {
// //       console.log("❌ Verification failed:", error.message);
// //     }
// //   }
// // }

// // main()
// //   .then(() => process.exit(0))
// //   .catch((error) => {
// //     console.error("❌ Deployment failed:", error);
// //     process.exit(1);
// //   });

// blockchain/scripts/deploy.js
import hre from "hardhat";
import fs from 'fs';
import path from 'path';

async function updateEnvFile(address) {
  // Update .env file
  const envPath = path.join(process.cwd(), '..', 'backend', '.env');
  let envContent = '';
  
  try {
    // Try to read existing .env file
    envContent = fs.readFileSync(envPath, 'utf8');
  } catch (err) {
    console.log('No existing .env file, creating new one');
  }

  // Environment variables to update
  const updates = {
    'BLOCKCHAIN_CONTRACT_ADDRESS': address,
    'RPC_URL': 'http://127.0.0.1:8545'
  };

  // Update each environment variable
  Object.entries(updates).forEach(([key, value]) => {
    const regex = new RegExp(`${key}=.*`, 'g');
    if (envContent.includes(`${key}=`)) {
      envContent = envContent.replace(regex, `${key}=${value}`);
    } else {
      envContent += `\n${key}=${value}`;
    }
  });

  // Write back to .env file
  fs.writeFileSync(envPath, envContent.trim() + '\n');
  console.log('✅ Updated backend .env with new contract address');
}

async function main() {
  console.log("🚀 Deploying HerbChain contract...");

  // Get the contract factory
  const HerbChain = await hre.ethers.getContractFactory("HerbChain");
  
  // Deploy contract
  const herbChain = await HerbChain.deploy();
  await herbChain.waitForDeployment();

  const address = await herbChain.getAddress();
  console.log("✅ HerbChain deployed to:", address);

  // Update environment files
  await updateEnvFile(address);

  // If not on localhost, verify on Etherscan
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\n⏳ Waiting for block confirmations...");
    await herbChain.deploymentTransaction().wait(6);
    
    console.log("\n🔍 Verifying contract on Etherscan...");
    try {
      await hre.run("verify:verify", {
        address: address,
        constructorArguments: [],
      });
      console.log("✅ Contract verified on Etherscan");
    } catch (error) {
      console.log("❌ Verification failed:", error.message);
    }
  }
}

main().catch((error) => {
  console.error("❌ Deployment failed:", error);
  process.exitCode = 1;
});