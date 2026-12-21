const mongoose = require('mongoose')

const TrackedproductsSchema = mongoose.Schema({
    uid:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
        required:true
    },
    pid:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Product',
        required:true
    },
    tprice:{
        type:Number,
        required:true
    },
    lastNotifiedPrice:{
        type:Number,
        default:null
    },
    website:{
        type:String,
        required:true
    },
    isActive:{
        type:Boolean,
        default:true
    }
})

// one user can track a product only once
TrackedproductsSchema.index({ uid: 1, pid: 1 }, { unique: true });

module.exports = mongoose.model("Trackedproduct",TrackedproductsSchema);