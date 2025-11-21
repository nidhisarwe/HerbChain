import Batch from '../models/Batch.js';
import { registerBatchOnBlockchain, getBatchFromBlockchain, addStepToBatch, checkConnection } from '../utils/blockchain.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export class BlockchainSyncService {
    static instance;

    static getInstance() {
        if (!BlockchainSyncService.instance) {
            BlockchainSyncService.instance = new BlockchainSyncService();
        }
        return BlockchainSyncService.instance;
    }

    constructor() {
        this.syncQueue = [];
        this.isSyncing = false;
        this.initializePeriodicSync();
    }

    async initializePeriodicSync() {
        // Run initial sync
        await this.syncAllBatches();

        // Set up periodic sync every 5 minutes
        setInterval(() => {
            this.syncAllBatches();
        }, 5 * 60 * 1000);
    }

    async syncBatch(batch) {
        if (!batch || !batch.batchId) {
            console.error('❌ Invalid batch data:', batch);
            return false;
        }

        console.log(`🔄 Starting sync for batch ${batch.batchId}`);
        
        try {
            // Check blockchain connection first
            const connected = await checkConnection();
            if (!connected) {
                throw new Error('Not connected to blockchain network');
            }

            // Try to get batch from blockchain, catching the specific "does not exist" error
            try {
                const exists = await getBatchFromBlockchain(batch.batchId);
                if (exists) {
                    console.log(`ℹ️ Batch ${batch.batchId} already exists on blockchain`);
                    return true;
                }
            } catch (err) {
                // If the error is not "Batch does not exist", rethrow it
                if (!err.message.includes("Batch does not exist")) {
                    console.error(`❌ Unexpected error checking batch existence:`, err);
                    throw err;
                }
                console.log(`ℹ️ Batch ${batch.batchId} not found on blockchain, will register`);
            }

            // If we get here, either the batch doesn't exist or we caught the expected error
            console.log(`🔄 Registering batch ${batch.batchId} on blockchain...`);
            
            // Prepare registration data
            const registrationData = {
                batchId: batch.batchId,
                name: batch.herbName || batch.name || '', // Handle both herbName and name fields
                origin: batch.origin || '',
                harvestDate: batch.harvestDate instanceof Date ? 
                    batch.harvestDate.toISOString().split('T')[0] : // Format as YYYY-MM-DD
                    typeof batch.harvestDate === 'string' ? 
                        batch.harvestDate : 
                        new Date().toISOString().split('T')[0], // Fallback to today
                imageHash: batch.imageHash || batch.image || '', // Handle both imageHash and image fields
                location: batch.location || batch.gpsLocation || '' // Handle both location and gpsLocation fields
            };
            
            console.log('🔄 Registration data prepared:', registrationData);
            
            const txHash = await registerBatchOnBlockchain(registrationData);
            
            // Update MongoDB with blockchain status
            await Batch.findOneAndUpdate(
                { batchId: batch.batchId },
                { 
                    blockchainTx: txHash,
                    blockchainStatus: 'verified',
                    updatedAt: new Date()
                }
            );
            
            console.log(`✅ Batch ${batch.batchId} registered on blockchain`);
            return true;
        } catch (error) {
            console.error(`❌ Failed to sync batch ${batch.batchId}:`, error);
            
            // Update MongoDB with failure status
            await Batch.findOneAndUpdate(
                { batchId: batch.batchId },
                { 
                    blockchainStatus: 'failed',
                    blockchainError: error.message,
                    updatedAt: new Date()
                }
            );
            
            return false;
        }
    }

    async syncAllBatches() {
        if (this.isSyncing) {
            console.log('🔄 Sync already in progress, skipping...');
            return;
        }

        try {
            this.isSyncing = true;
            console.log('🔄 Starting full blockchain sync...');

            const batches = await Batch.find({})
                .populate('processingSteps.verifiedBy');

            let synced = 0;
            let failed = 0;

            for (const batch of batches) {
                try {
                    const success = await this.syncBatch(batch);
                    if (success) synced++; else failed++;
                } catch (err) {
                    console.error(`❌ Error syncing batch ${batch.batchId}:`, err);
                    failed++;
                }
            }

            console.log(`
🔄 Sync Complete:
✅ Successfully synced: ${synced}
❌ Failed: ${failed}
📊 Total batches: ${batches.length}
            `);

        } catch (err) {
            console.error('❌ Full sync failed:', err);
        } finally {
            this.isSyncing = false;
        }
    }

    // Call this when registering a new batch
    async addToSyncQueue(batch) {
        this.syncQueue.push(batch);
        this.processSyncQueue();
    }

    async processSyncQueue() {
        if (this.isSyncing || this.syncQueue.length === 0) return;

        try {
            this.isSyncing = true;
            while (this.syncQueue.length > 0) {
                const batch = this.syncQueue.shift();
                await this.syncBatch(batch);
            }
        } catch (err) {
            console.error('❌ Queue processing error:', err);
        } finally {
            this.isSyncing = false;
        }
    }
}