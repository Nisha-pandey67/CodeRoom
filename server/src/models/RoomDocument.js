import mongoose from 'mongoose'

const roomDocumentSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
  },
  state: {
    type: Buffer,
    required: true,
  },
  revision: {
    type: Number,
    required: true,
    min: 1,
  },
}, { timestamps: true, versionKey: false })

const RoomDocument = mongoose.model('RoomDocument', roomDocumentSchema)

export default RoomDocument
