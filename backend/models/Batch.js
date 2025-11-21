// // backend/models/Batch.js
// import mongoose from 'mongoose';

// const batchSchema = new mongoose.Schema({
//   batchId: { type: String, unique: true, required: true },
//   name: { type: String, required: true },
//   origin: String,
//   harvestDate: Date,
//   notes: String,
//   fileName: String,
//   registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
//   processingSteps: [
//     {
//       step: String,
//       status: String,
//       verifiedAt: Date,
//       verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
//     }
//   ],
//   blockchainTx: String
// }, { timestamps: true });

// export default mongoose.model('Batch', batchSchema);


// backend/models/Batch.js
import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema({
  batchId: { 
    type: String, 
    unique: true, 
    required: true,
    index: true 
  },
  name: { 
    type: String, 
    required: true 
  },
  origin: String,
  harvestDate: Date,
  notes: String,
  fileName: String, // Image/document filename
  registeredBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: true 
  },
  processingSteps: [
    {
      step: String,
      status: String,
      verifiedAt: Date,
      verifiedBy: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User' 
      },
      blockchainTx: String // Transaction hash for this step
    }
  ],
  blockchainTx: { 
    type: String,
    default: 'pending' 
  }, // Main registration transaction hash
  blockchainVerified: {
    type: Boolean,
    default: false
  }
}, { 
  timestamps: true 
});

// Index for faster queries
batchSchema.index({ registeredBy: 1, createdAt: -1 });

export default mongoose.model('Batch', batchSchema);