// // backend/routes/batches.js
// import express from 'express';
// import Batch from '../models/Batch.js';
// import { authMiddleware } from '../middleware/authMiddleware.js';
// const router = express.Router();

// // Get all batches
// router.get('/all', authMiddleware, async (req, res) => {
//   try {
//     const batches = await Batch.find({}).populate('registeredBy', 'name email').populate('processingSteps.verifiedBy', 'name');
//     res.json(batches);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// });

// // Register a new batch (for producer)
// // Register a new batch (for producer)
// router.post('/register', authMiddleware, async (req, res) => {
//   const { name, origin, harvestDate, notes, fileName } = req.body;
//   try {
//     const batchId = `BATCH-${Date.now()}`;
//     const batch = await Batch.create({
//       batchId,
//       name,
//       origin,
//       harvestDate,
//       notes,
//       fileName,
//       registeredBy: req.user.id
//     });

//     // Simulated blockchain transaction
//     const blockchainTx = `TX-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
//     batch.blockchainTx = blockchainTx;
//     await batch.save();

//     res.json(batch);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// });

// // router.post('/register', authMiddleware, async (req, res) => {
// //   const { name, origin, harvestDate, notes, fileName } = req.body;
// //   try {
// //     const batchId = `BATCH-${Date.now()}`;
// //     const batch = await Batch.create({ batchId, name, origin, harvestDate, notes, fileName, registeredBy: req.user.id });
// //     res.json(batch);
// //   } catch (err) {
// //     res.status(500).json({ message: err.message });
// //   }
// // });


// // Processor verify batch
// router.put('/verify/:batchId', authMiddleware, async (req, res) => {
//   const { batchId } = req.params;
//   const { step, status } = req.body;

//   try {
//     const batch = await Batch.findOne({ batchId });
//     if (!batch) return res.status(404).json({ message: 'Batch not found' });

//     batch.processingSteps.push({ step, status, verifiedAt: new Date(), verifiedBy: req.user.id });
//     await batch.save();

//     // TODO: push update to blockchain
//     res.json({ success: true });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// });

// export default router;


// backend/routes/batches.js
import express from 'express';
import Batch from '../models/Batch.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { registerBatchOnBlockchain, getBatchFromBlockchain } from '../utils/blockchain.js';

const router = express.Router();


// Get all batches, with optional status filter (for analyst dashboard)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status } = req.query;
    let query = {};
    if (status) {
      // For status=pending or status=tested, filter by processingSteps or status field if present
      if (status === 'pending') {
        query['$or'] = [
          { 'processingSteps.status': { $ne: 'tested' } },
          { processingSteps: { $size: 0 } },
        ];
      } else {
        query['processingSteps.status'] = status;
      }
    }
    const batches = await Batch.find(query)
      .populate('registeredBy', 'name email')
      .populate('processingSteps.verifiedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ batches });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

import { BlockchainSyncService } from '../services/blockchainSync.js';

// Register a new batch (MongoDB + Blockchain)
router.post('/register', authMiddleware, async (req, res) => {
  const { name, origin, harvestDate, notes, fileName } = req.body;
  
  try {
    // 1️⃣ Generate batch ID
    const batchId = `BATCH-${Date.now()}`;
    
    // 2️⃣ Save to MongoDB first
    const batch = await Batch.create({
      batchId,
      name,
      origin,
      harvestDate,
      notes,
      fileName,
      registeredBy: req.user.id,
      blockchainTx: 'pending', // Mark as pending
      blockchainStatus: 'pending'
    });

    console.log(`✅ Batch ${batchId} saved to MongoDB`);

    // 3️⃣ Add to blockchain sync queue
    const syncService = BlockchainSyncService.getInstance();
    syncService.addToSyncQueue(batch);

    // 4️⃣ Return the batch with populated data
    const populatedBatch = await Batch.findById(batch._id)
      .populate('registeredBy', 'name email');
    
    res.json(populatedBatch);
  } catch (err) {
    console.error('❌ Error creating batch:', err);
    res.status(500).json({ message: err.message });
  }
});

// Processor verify batch
router.put('/verify/:batchId', authMiddleware, async (req, res) => {
  const { batchId } = req.params;
  const { step, status } = req.body;

  try {
    const batch = await Batch.findOne({ batchId });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });

    // Add step to MongoDB
    batch.processingSteps.push({
      step,
      status,
      verifiedAt: new Date(),
      verifiedBy: req.user.id
    });
    await batch.save();

    // Add step to blockchain (optional - can be done async)
    try {
      const { addStepToBatch } = await import('../utils/blockchain.js');
      const txHash = await addStepToBatch(batchId, step, status === 'verified');
      console.log(`✅ Step added to blockchain: ${txHash}`);
    } catch (blockchainError) {
      console.error('❌ Blockchain step addition failed:', blockchainError);
    }

    res.json({ success: true, batch });
  } catch (err) {
    console.error('❌ Error verifying batch:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get batch details (MongoDB + Blockchain verification)
router.get('/:batchId', authMiddleware, async (req, res) => {
  const { batchId } = req.params;
  
  try {
    // Get from MongoDB
    const batch = await Batch.findOne({ batchId })
      .populate('registeredBy', 'name email')
      .populate('processingSteps.verifiedBy', 'name');
    
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // Optionally verify with blockchain
    try {
      const blockchainData = await getBatchFromBlockchain(batchId);
      return res.json({
        ...batch.toObject(),
        blockchainVerified: true,
        blockchainData
      });
    } catch (blockchainError) {
      console.warn('⚠️ Could not fetch from blockchain:', blockchainError.message);
      return res.json({
        ...batch.toObject(),
        blockchainVerified: false
      });
    }
  } catch (err) {
    console.error('❌ Error fetching batch:', err);
    res.status(500).json({ message: err.message });
  }
});

export default router;