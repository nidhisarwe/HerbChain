// // // // backend/routes/processor.js
// // // import express from 'express';
// // // import { addStepToBatch, getStepsOfBatch } from '../utils/blockchain.js';
// // // import Batch from '../models/Batch.js';

// // // const router = express.Router();

// // // // Fetch all batches (metadata from MongoDB)
// // // router.get('/batches', async (req, res) => {
// // //   try {
// // //     const batches = await Batch.find().sort({ registeredAt: -1 });
// // //     res.json(batches);
// // //   } catch (err) {
// // //     console.error(err);
// // //     res.status(500).json({ error: 'Server error fetching batches' });
// // //   }
// // // });

// // // // Add a step to a batch (Processor action)
// // // router.post('/batches/:batchId/steps', async (req, res) => {
// // //   try {
// // //     const { batchId } = req.params;
// // //     const { step } = req.body;

// // //     // Add step on blockchain
// // //     const txHash = await addStepToBatch(batchId, step);

// // //     // Optionally, store step locally in MongoDB
// // //     // const batch = await Batch.findOne({ batchId });
// // //     // batch.steps.push({ step, txHash });
// // //     // await batch.save();

// // //     res.json({ message: 'Step added to blockchain', txHash });
// // //   } catch (err) {
// // //     console.error(err);
// // //     res.status(500).json({ error: 'Server error adding step' });
// // //   }
// // // });

// // // // Fetch steps of a batch
// // // router.get('/batches/:batchId/steps', async (req, res) => {
// // //   try {
// // //     const { batchId } = req.params;
// // //     const steps = await getStepsOfBatch(batchId);
// // //     res.json({ batchId, steps });
// // //   } catch (err) {
// // //     console.error(err);
// // //     res.status(500).json({ error: 'Server error fetching steps' });
// // //   }
// // // });

// // // export default router;


// // // backend/routes/processor.js
// // import express from 'express';
// // import { addStepToBatch, getStepsOfBatch } from '../utils/blockchain.js';
// // import Batch from '../models/Batch.js';
// // import { authMiddleware } from '../middleware/authMiddleware.js';

// // const router = express.Router();

// // // Fetch all batches from MongoDB
// // router.get('/batches', authMiddleware, async (req, res) => {
// //   try {
// //     const batches = await Batch.find().sort({ createdAt: -1 });
// //     res.json(batches);
// //   } catch (err) {
// //     console.error(err);
// //     res.status(500).json({ error: 'Server error fetching batches' });
// //   }
// // });

// // // Add step to batch (Blockchain)
// // router.post('/batches/:batchId/steps', authMiddleware, async (req, res) => {
// //   try {
// //     const { batchId } = req.params;
// //     const { step } = req.body;
// //     const txHash = await addStepToBatch(batchId, step);

// //     // Optionally, update MongoDB batch with blockchain tx
// //     const batch = await Batch.findOne({ batchId });
// //     if (batch) {
// //       batch.processingSteps.push({ step, status: 'verified', verifiedAt: new Date(), verifiedBy: req.user.id, blockchainTx: txHash });
// //       await batch.save();
// //     }

// //     res.json({ message: 'Step added to blockchain', txHash });
// //   } catch (err) {
// //     console.error(err);
// //     res.status(500).json({ error: 'Server error adding step' });
// //   }
// // });

// // // Fetch steps of a batch (Blockchain)
// // router.get('/batches/:batchId/steps', authMiddleware, async (req, res) => {
// //   try {
// //     const { batchId } = req.params;
// //     const steps = await getStepsOfBatch(batchId);
// //     res.json({ batchId, steps });
// //   } catch (err) {
// //     console.error(err);
// //     res.status(500).json({ error: 'Server error fetching steps' });
// //   }
// // });

// // export default router;

// // backend/routes/processor.js
// import express from 'express';
// import { addStepToBatch, getStepsOfBatch } from '../utils/blockchain.js';
// import Batch from '../models/Batch.js';
// import { authMiddleware } from '../middleware/authMiddleware.js';

// const router = express.Router();

// // Fetch all batches from MongoDB
// router.get('/batches', authMiddleware, async (req, res) => {
//   try {
//     const batches = await Batch.find()
//       .populate('registeredBy', 'name email')
//       .sort({ createdAt: -1 });
//     res.json(batches);
//   } catch (err) {
//     console.error('❌ Error fetching batches:', err);
//     res.status(500).json({ error: 'Server error fetching batches' });
//   }
// });

// // Add step to batch (MongoDB + Blockchain)
// router.post('/batches/:batchId/steps', authMiddleware, async (req, res) => {
//   try {
//     const { batchId } = req.params;
//     const { step, status = 'verified' } = req.body;

//     if (!step) {
//       return res.status(400).json({ error: 'Step name is required' });
//     }

//     // 1️⃣ Find batch in MongoDB
//     const batch = await Batch.findOne({ batchId });
//     if (!batch) {
//       return res.status(404).json({ error: 'Batch not found' });
//     }

//     // 2️⃣ Add step to blockchain first
//     let blockchainTx = null;
//     try {
//       blockchainTx = await addStepToBatch(batchId, step, status === 'verified');
//       console.log(`✅ Step added to blockchain: ${blockchainTx}`);
//     } catch (blockchainError) {
//       console.error('❌ Blockchain step addition failed:', blockchainError);
//       return res.status(500).json({ 
//         error: 'Failed to add step to blockchain',
//         details: blockchainError.message 
//       });
//     }

//     // 3️⃣ Update MongoDB with step info
//     batch.processingSteps.push({
//       step,
//       status,
//       verifiedAt: new Date(),
//       verifiedBy: req.user.id,
//       blockchainTx
//     });
//     await batch.save();

//     console.log(`✅ Step "${step}" added to batch ${batchId}`);

//     res.json({ 
//       message: 'Step added to blockchain and database',
//       txHash: blockchainTx,
//       batch
//     });
//   } catch (err) {
//     console.error('❌ Error adding step:', err);
//     res.status(500).json({ error: 'Server error adding step' });
//   }
// });

// // Fetch steps of a batch from blockchain
// router.get('/batches/:batchId/steps', authMiddleware, async (req, res) => {
//   try {
//     const { batchId } = req.params;

//     // Get steps from blockchain
//     const blockchainSteps = await getStepsOfBatch(batchId);

//     // Optionally get steps from MongoDB for comparison
//     const batch = await Batch.findOne({ batchId })
//       .populate('processingSteps.verifiedBy', 'name email');

//     res.json({ 
//       batchId,
//       blockchainSteps,
//       mongoSteps: batch?.processingSteps || [],
//       source: 'blockchain'
//     });
//   } catch (err) {
//     console.error('❌ Error fetching steps:', err);
//     res.status(500).json({ error: 'Server error fetching steps' });
//   }
// });

// // Get single batch details
// router.get('/batches/:batchId', authMiddleware, async (req, res) => {
//   try {
//     const { batchId } = req.params;

//     const batch = await Batch.findOne({ batchId })
//       .populate('registeredBy', 'name email')
//       .populate('processingSteps.verifiedBy', 'name email');

//     if (!batch) {
//       return res.status(404).json({ error: 'Batch not found' });
//     }

//     res.json(batch);
//   } catch (err) {
//     console.error('❌ Error fetching batch:', err);
//     res.status(500).json({ error: 'Server error fetching batch' });
//   }
// });

// export default router;

// backend/routes/processor.js
import express from 'express';
import { addStepToBatch, getStepsOfBatch } from '../utils/blockchain.js';
import Batch from '../models/Batch.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// ✅ Get processing history (batches that have been processed)
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const batches = await Batch.find({
      'processingSteps.0': { $exists: true } // Has at least one processing step
    })
      .populate('registeredBy', 'name email role')
      .populate('processingSteps.verifiedBy', 'name email role')
      .sort({ updatedAt: -1 });

    res.json(batches);
  } catch (err) {
    console.error('❌ Error fetching processing history:', err);
    res.status(500).json({ error: 'Server error fetching processing history' });
  }
});

// ✅ Fetch all batches eligible for processing (i.e., registered by producer)
router.get('/batches', authMiddleware, async (req, res) => {
  try {
    const batches = await Batch.find()
      .populate('registeredBy', 'name email role')
      .sort({ createdAt: -1 });

    // Optionally filter out batches already processed
    const unprocessed = batches.filter(
      b => !b.processingSteps.some(s => s.step.toLowerCase().includes('processing'))
    );

    res.json(unprocessed);
  } catch (err) {
    console.error('❌ Error fetching batches for processor:', err);
    res.status(500).json({ error: 'Server error fetching batches for processor' });
  }
});

// ✅ Add a processing step (MongoDB + Blockchain)
router.post('/batches/:batchId/steps', authMiddleware, async (req, res) => {
  try {
    const { batchId } = req.params;
    const { step, status = 'verified' } = req.body;

    if (!step) {
      return res.status(400).json({ error: 'Step name is required' });
    }

    const batch = await Batch.findOne({ batchId });
    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }

    // 🧠 Add processor identity (optional)
    const actorRole = req.user.role || 'processor';

    // 1️⃣ Add step to blockchain
    let blockchainTx = null;
    try {
      blockchainTx = await addStepToBatch(batchId, `${actorRole}: ${step}`, status === 'verified');
      console.log(`✅ Blockchain TX for step "${step}": ${blockchainTx}`);
    } catch (blockchainError) {
      console.error('❌ Blockchain TX failed:', blockchainError);
      return res.status(500).json({
        error: 'Failed to add step to blockchain',
        details: blockchainError.message,
      });
    }

    // 2️⃣ Save step to MongoDB
    batch.processingSteps.push({
      step: `${actorRole}: ${step}`,
      status,
      verifiedAt: new Date(),
      verifiedBy: req.user.id,
      blockchainTx,
    });
    await batch.save();

    res.json({
      success: true,
      message: 'Processing step added successfully',
      txHash: blockchainTx,
      batch,
    });
  } catch (err) {
    console.error('❌ Error adding processor step:', err);
    res.status(500).json({ error: 'Server error adding processing step' });
  }
});

// ✅ Fetch steps of a specific batch (MongoDB + Blockchain)
router.get('/batches/:batchId/steps', authMiddleware, async (req, res) => {
  try {
    const { batchId } = req.params;
    // Get steps from MongoDB first
    const batch = await Batch.findOne({ batchId })
      .populate('processingSteps.verifiedBy', 'name email role');

    // Try to get steps from blockchain, but don't fail if unavailable
    let blockchainSteps = [];
    try {
      blockchainSteps = await getStepsOfBatch(batchId);
    } catch (err) {
      console.log('Blockchain steps not available:', err.message);
    }

    res.json({
      batchId,
      blockchainSteps,
      mongoSteps: batch?.processingSteps || [],
      source: blockchainSteps.length ? 'both' : 'mongodb'
    });
  } catch (err) {
    console.error('❌ Error fetching steps:', err);
    res.status(500).json({ error: 'Server error fetching steps' });
  }
});

// ✅ Get a single batch by ID (with details)
router.get('/batches/:batchId', authMiddleware, async (req, res) => {
  try {
    const { batchId } = req.params;

    const batch = await Batch.findOne({ batchId })
      .populate('registeredBy', 'name email role')
      .populate('processingSteps.verifiedBy', 'name email role');

    if (!batch) {
      return res.status(404).json({ error: 'Batch not found' });
    }

    res.json(batch);
  } catch (err) {
    console.error('❌ Error fetching batch details:', err);
    res.status(500).json({ error: 'Server error fetching batch details' });
  }
});

export default router;
