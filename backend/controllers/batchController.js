import Batch from '../models/Batch.js';
import { addStepToBatch, getBatchFromBlockchain } from '../utils/blockchain.js';

// 🔹 Get all batches
export const getAllBatches = async (req, res) => {
  try {
    const batches = await Batch.find();
    res.json(batches);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// 🔹 Process batch
export const processBatch = async (req, res) => {
  const { batchId, processorId, processorName, stage } = req.body;
  try {
    const batch = await Batch.findOne({ batchId });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    // Verify batch exists on blockchain
    try {
      await getBatchFromBlockchain(batchId);
    } catch (err) {
      if (err.message.includes('Batch does not exist')) {
        return res.status(400).json({ 
          message: 'Batch not found on blockchain. Please ensure the batch is registered first.',
          code: 'BLOCKCHAIN_NOT_FOUND'
        });
      }
      throw err;
    }

    batch.status = stage;
    await batch.save();

    // Add step to blockchain with verification
    const blockchainResult = await addStepToBatch(
      batchId, 
      `Processed: ${stage}`,
      true // status
    );

    // Update batch with blockchain info
    if (!batch.processingSteps) {
      batch.processingSteps = [];
    }

    batch.processingSteps.push({
      step: stage,
      status: 'completed',
      verifiedBy: processorId,
      verifiedAt: new Date(),
      blockchainTx: blockchainResult.transactionHash,
      blockNumber: blockchainResult.blockNumber,
      timestamp: blockchainResult.timestamp
    });

    await batch.save();

    res.json({ 
      message: 'Batch processed',
      blockchainTx: blockchainResult.transactionHash,
      processingStep: batch.processingSteps[batch.processingSteps.length - 1]
    });
  } catch (err) {
    console.error('Error processing batch:', err);
    res.status(500).json({ 
      message: err.message,
      code: err.code || 'INTERNAL_ERROR'
    });
  }
};

// 🔹 Send for testing
export const sendForTesting = async (req, res) => {
  const { batchId, stage } = req.body;
  try {
    const batch = await Batch.findOne({ batchId });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    batch.status = stage;
    await batch.save();

    res.json({ message: 'Batch sent for testing' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
