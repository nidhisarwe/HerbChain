import Batch from '../models/Batch.js';
import { registerBatchOnBlockchain, getBatchFromBlockchain } from './blockchain.js';

export const syncBatchesToBlockchain = async () => {
    try {
        console.log('🔄 Starting MongoDB to Blockchain sync...');
        
        // Get all batches from MongoDB
        const batches = await Batch.find({}).populate('processingSteps.verifiedBy');
        console.log(`📦 Found ${batches.length} batches in MongoDB`);
        
        let syncedCount = 0;
        let failedCount = 0;
        let stepsAdded = 0;
        let stepsFailed = 0;

        for (const batch of batches) {
            try {
                let batchNeedsSync = false;
                
                // Check if batch exists on blockchain
                try {
                    await getBatchFromBlockchain(batch.batchId);
                    console.log(`✅ Batch ${batch.batchId} exists on blockchain`);
                } catch (err) {
                    if (err.message.includes('Batch does not exist')) {
                        batchNeedsSync = true;
                        console.log(`🆕 Need to register batch ${batch.batchId} on blockchain...`);
                    } else {
                        throw err;
                    }
                }

                // Register batch if needed
                if (batchNeedsSync) {
                    console.log(`📝 Registering batch ${batch.batchId} on blockchain...`);
                    const tx = await registerBatchOnBlockchain({
                        batchId: batch.batchId,
                        name: batch.name,
                        origin: batch.origin,
                        harvestDate: batch.harvestDate,
                        imageHash: batch.imageHash || '',
                        location: batch.location || ''
                    });

                    batch.blockchainTx = tx;
                    batch.blockchainStatus = 'success';
                    await batch.save();
                    console.log(`✅ Batch registered: ${tx}`);
                    syncedCount++;

                    // Small delay to allow transaction to be mined
                    await new Promise(resolve => setTimeout(resolve, 2000));
                }

                // Sync processing steps
                if (batch.processingSteps && batch.processingSteps.length > 0) {
                    console.log(`🔄 Syncing ${batch.processingSteps.length} steps for batch ${batch.batchId}...`);
                    
                    for (const step of batch.processingSteps) {
                        if (!step.blockchainTx || step.blockchainStatus === 'failed') {
                            try {
                                // Construct step name with processor info if available
                                const stepName = step.verifiedBy ? 
                                    `${step.verifiedBy.role || 'processor'}: ${step.step}` : 
                                    step.step;

                                console.log(`📝 Adding step "${stepName}"...`);
                                const stepResult = await addStepToBatch(batch.batchId, stepName, true);
                                
                                step.blockchainTx = stepResult.transactionHash;
                                step.blockchainStatus = 'success';
                                step.blockNumber = stepResult.blockNumber;
                                console.log(`✅ Step added: ${stepResult.transactionHash}`);
                                stepsAdded++;

                                // Small delay between steps
                                await new Promise(resolve => setTimeout(resolve, 1000));
                            } catch (stepErr) {
                                console.error(`❌ Failed to add step "${step.step}":`, stepErr);
                                step.blockchainStatus = 'failed';
                                stepsFailed++;
                            }
                        }
                    }
                    await batch.save();
                }

            } catch (err) {
                console.error(`❌ Failed to sync batch ${batch.batchId}:`, err);
                batch.blockchainStatus = 'failed';
                await batch.save();
                failedCount++;
            }
        }

        console.log(`
🔄 Blockchain Sync Complete:
✅ Batches synced: ${syncedCount}
❌ Batches failed: ${failedCount}
✳️ Processing steps added: ${stepsAdded}
❌ Steps failed: ${stepsFailed}
⏭️ Batches skipped: ${batches.length - syncedCount - failedCount}
        `);

    } catch (err) {
        console.error('❌ Sync failed:', err);
        throw err;
    }
};