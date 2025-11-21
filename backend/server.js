// backend/server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import batchRoutes from './routes/batches.js';
import processorRoutes from './routes/processor.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

// Initialize services
(async () => {
  try {
    // Connect to MongoDB
    await connectDB();
    console.log('📦 MongoDB Connected');
    
    // Initialize and start blockchain sync service
    const { BlockchainSyncService } = await import('./services/blockchainSync.js');
    await BlockchainSyncService.getInstance().syncAllBatches();
    console.log('⛓️ Initial blockchain sync complete');
  } catch (err) {
    console.error('❌ Startup error:', err);
    process.exit(1);
  }
})();

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/batches', batchRoutes);
app.use('/api/processor', processorRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
