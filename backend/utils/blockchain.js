// backend/utils/blockchain.js
import { ethers } from 'ethers';
import HerbChainJSON from '../../blockchain/artifacts/contracts/HerbChain.sol/HerbChain.json' assert { type: 'json' };
import dotenv from 'dotenv';
dotenv.config();

/**
 * Configuration
 */
const RPC_URL = process.env.SEPOLIA_RPC_URL || process.env.RPC_URL || 'http://127.0.0.1:8545';
const PRIVATE_KEY = process.env.PRIVATE_KEY || null;
const CONTRACT_ADDRESS = process.env.HERBCHAIN_ADDRESS || process.env.HASHSTORAGE_ADDRESS;

if (!CONTRACT_ADDRESS) {
  throw new Error('HERBCHAIN_ADDRESS or HASHSTORAGE_ADDRESS not set in .env');
}

/**
 * Provider & Signer
 */
const provider = new ethers.JsonRpcProvider(RPC_URL);

let signer = null;
if (PRIVATE_KEY) {
  // Ensure wallet has provider so both call & send work
  signer = new ethers.Wallet(PRIVATE_KEY, provider);
} else {
  // When using a local Hardhat node with unlocked accounts, provider.getSigner(0) works
  try {
    signer = provider.getSigner(0);
  } catch (e) {
    // If this fails, we will operate in read-only mode unless caller provides a signer
    signer = null;
    console.warn('No PRIVATE_KEY and provider.getSigner(0) unavailable — write operations will fail until a signer is provided.');
  }
}

/**
 * Contract instances:
 * - herbChainRead: always uses provider (safe for view/call)
 * - herbChainWritable: uses signer (required for transactions) OR null if no signer available
 */
const herbChainRead = new ethers.Contract(CONTRACT_ADDRESS, HerbChainJSON.abi, provider);
const herbChainWritable = signer ? new ethers.Contract(CONTRACT_ADDRESS, HerbChainJSON.abi, signer) : null;

/**
 * Utility: canonicalize batch data (deterministic order) and compute keccak256 hash
 * Useful for integrity checks and migration mapping.
 */
function canonicalizeBatch(batch) {
  const obj = {
    batchId: batch.batchId ?? '',
    name: batch.name ?? '',
    origin: batch.origin ?? '',
    harvestDate:
      typeof batch.harvestDate === 'number'
        ? new Date(batch.harvestDate).toISOString().split('T')[0]
        : typeof batch.harvestDate === 'object' && batch.harvestDate instanceof Date
        ? batch.harvestDate.toISOString().split('T')[0]
        : batch.harvestDate ?? '',
    imageHash: batch.imageHash ?? '',
    location: batch.location ?? ''
  };
  // Return JSON string in the fixed order above
  return JSON.stringify(obj);
}

function computeBatchHash(batch) {
  const txt = canonicalizeBatch(batch);
  return ethers.keccak256(ethers.toUtf8Bytes(txt)); // returns 0x...
}

/**
 * Ensure signer has funds. If signer has zero balance and provider.getSigner(0) is available, switch to it.
 * This helps local dev where the configured PRIVATE_KEY might not be funded.
 */
const ensureFundedSigner = async () => {
  try {
    if (!signer) {
      // try switching to provider signer (for local hardhat)
      try {
        const fallback = provider.getSigner(0);
        const addr = await fallback.getAddress();
        const bal = await provider.getBalance(addr);
        if (bal > 0n) {
          signer = fallback;
          console.warn(`Switched to provider.getSigner(0) (${addr}) because no explicit PRIVATE_KEY was configured.`);
        }
      } catch (e) {
        // nothing to do
      }
      return;
    }

    // get signer address (works for Wallet & provider.getSigner)
    let signerAddress;
    try {
      signerAddress = signer.address || (await signer.getAddress());
    } catch (e) {
      signerAddress = null;
    }

    if (signerAddress) {
      const balance = await provider.getBalance(signerAddress);
      if (balance === 0n) {
        console.warn(`Signer ${signerAddress} has zero balance; attempting to switch to provider.getSigner(0)`);
        try {
          const fallback = provider.getSigner(0);
          const addr = await fallback.getAddress();
          const bal = await provider.getBalance(addr);
          if (bal > 0n) {
            signer = fallback;
            console.warn(`Switched signer to unlocked provider account ${addr}`);
          } else {
            console.warn('Provider account 0 also has zero balance.');
          }
        } catch (err) {
          console.warn('Failed to switch to provider.getSigner(0):', err?.message ?? err);
        }
      }
    } else {
      // signer exists but address not resolvable — attempt provider signer
      try {
        const fallback = provider.getSigner(0);
        const addr = await fallback.getAddress();
        signer = fallback;
        console.warn(`Switched signer to provider.getSigner(0) (${addr})`);
      } catch (e) {
        console.warn('No usable signer available.');
      }
    }
  } catch (err) {
    console.error('Error in ensureFundedSigner:', err);
  }
};

/**
 * 5️⃣ registerBatchOnBlockchain
 * Uses write contract. Throws if writable contract not available.
 */
export const registerBatchOnBlockchain = async (batchData) => {
  if (!herbChainWritable) {
    throw new Error('No writable contract available. Set PRIVATE_KEY (funded) or run a node with unlocked accounts.');
  }

  try {
    const { batchId, name, origin, harvestDate, imageHash = '', location = '' } = batchData;

    const formattedHarvestDate =
      typeof harvestDate === 'object'
        ? harvestDate.toISOString().split('T')[0]
        : typeof harvestDate === 'number'
        ? new Date(harvestDate).toISOString().split('T')[0]
        : harvestDate;

    console.log(`📝 Registering batch ${batchId} on blockchain:`, { batchId, name, origin, harvestDate: formattedHarvestDate });

    await ensureFundedSigner();

    const tx = await herbChainWritable.registerHerb(batchId, name, origin, formattedHarvestDate, imageHash || '', location || '');
    console.log(`✅ Transaction sent: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`✅ Transaction confirmed in block ${receipt.blockNumber}`);

    return tx.hash;
  } catch (err) {
    const short = err?.error?.message || err?.message || String(err);
    if (short && /enough funds|balance is: 0/i.test(short)) {
      console.error('❌ Error registering batch on blockchain: signer has insufficient funds.');
      console.error('Suggestion: fund the configured PRIVATE_KEY or use a funded unlocked account.');
    } else {
      console.error('❌ Error registering batch on blockchain:', err);
    }
    throw err;
  }
};

/**
 * 6️⃣ addStepToBatch
 * - Uses read contract to confirm existence
 * - Uses write contract to add step
 * - Verifies addition via read contract
 */
export const addStepToBatch = async (batchId, stepName, status = true) => {
  if (!herbChainWritable) {
    throw new Error('No writable contract available to add step. Set PRIVATE_KEY or use unlocked node.');
  }

  try {
    // Verify batch exists (read)
    try {
      await herbChainRead.getBatch(batchId);
    } catch (err) {
      // Solidity revert might produce many shapes of error; check for 'Batch does not exist' text
      const reason = err?.reason ?? err?.message ?? '';
      if (String(reason).includes('Batch does not exist')) {
        console.error(`❌ Batch ${batchId} not found on blockchain`);
        throw new Error(`Batch ${batchId} not found on blockchain. Please register it first.`);
      }
      throw err;
    }

    console.log(`🚀 [Blockchain] Adding step "${stepName}" to batch ${batchId}...`);

    const tx = await herbChainWritable.addVerificationStep(batchId, stepName, status);
    console.log(`📨 TX sent: ${tx.hash}`);

    const receipt = await tx.wait();
    console.log(`✅ TX confirmed in block ${receipt.blockNumber}`);

    // Verify the step was added using read contract
    const latestBatch = await herbChainRead.getBatch(batchId);
    const stepsCount = Number(latestBatch[8]);
    const lastIndex = Math.max(0, stepsCount - 1);
    const step = await herbChainRead.getVerificationStep(batchId, lastIndex);

    if (!step || step[0] !== stepName) {
      throw new Error('Step verification failed - step not found on chain after addition');
    }

    const block = await provider.getBlock(receipt.blockNumber);
    return {
      transactionHash: tx.hash,
      blockNumber: receipt.blockNumber,
      timestamp: block ? Number(block.timestamp) : null,
      verifiedBy: step[1],
      status: step[2]
    };
  } catch (err) {
    console.error('❌ Blockchain error (addStepToBatch):', err?.reason ?? err?.message ?? err);
    throw err;
  }
};

/**
 * 7️⃣ getBatchFromBlockchain
 * Uses read-only contract
 */
export const getBatchFromBlockchain = async (batchId) => {
  try {
    const batch = await herbChainRead.getBatch(batchId);

    return {
      batchId: batch[0],
      name: batch[1],
      origin: batch[2],
      harvestDate: batch[3],
      imageHash: batch[4],
      location: batch[5],
      producer: batch[6],
      registeredAt: Number(batch[7]),
      stepsCount: Number(batch[8])
    };
  } catch (err) {
    // bubble up to caller with helpful message
    console.error('❌ Error fetching batch from blockchain:', err?.reason ?? err?.message ?? err);
    throw err;
  }
};

/**
 * 8️⃣ getStepsOfBatch
 * Use read-only contract for all step reads (avoid signer-runner call issues)
 */
export const getStepsOfBatch = async (batchId) => {
  try {
    // Check if batch exists
    let batch;
    try {
      batch = await herbChainRead.getBatch(batchId);
    } catch (err) {
      console.log(`Batch ${batchId} not found on blockchain`);
      return [];
    }

    const stepsCount = Number(batch[8]);
    const steps = [];

    for (let i = 0; i < stepsCount; i++) {
      try {
        const step = await herbChainRead.getVerificationStep(batchId, i);
        steps.push({
          stepName: step[0],
          verifiedBy: step[1],
          status: step[2],
          timestamp: Number(step[3])
        });
      } catch (err) {
        console.error(`Error fetching step ${i} for batch ${batchId}:`, err?.message ?? err);
        // continue to next step
        continue;
      }
    }

    return steps;
  } catch (err) {
    console.error('❌ Error fetching steps from blockchain:', err?.message ?? err);
    return [];
  }
};

/**
 * 9️⃣ getAllBatchIds
 */
export const getAllBatchIds = async () => {
  try {
    const batchIds = await herbChainRead.getAllBatchIds();
    return batchIds;
  } catch (err) {
    console.error('❌ Error fetching all batch IDs:', err?.message ?? err);
    throw err;
  }
};

/**
 * 🔟 checkConnection
 */
export const checkConnection = async () => {
  try {
    const network = await provider.getNetwork();
    console.log(`✅ Connected to network: ${network.name} (chainId: ${network.chainId})`);
    return true;
  } catch (err) {
    console.error('❌ Blockchain connection error:', err?.message ?? err);
    return false;
  }
};

/**
 * Exports — prefer named exports; also export default for backward compatibility
 */
export {
  provider,
  signer,
  herbChainRead,
  herbChainWritable,
  CONTRACT_ADDRESS as contractAddress,
  canonicalizeBatch,
  computeBatchHash,
  ensureFundedSigner
};

export default herbChainRead;
