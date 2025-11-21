import express from 'express';
import { getAllBatches, processBatch, sendForTesting } from '../controllers/batchController.js';

const router = express.Router();

router.get('/all', getAllBatches);
router.post('/process', processBatch);
router.post('/sendForTesting', sendForTesting);

export default router;
