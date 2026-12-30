import mongoose from 'mongoose'

export const PROGRAMMING_LANGUAGES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'Go',
  'Rust',
  'SQL',
]

const roomSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    unique: true,
  },
  roomName: {
    type: String,
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 80,
  },
  creatorName: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 60,
  },
  participants: {
    type: [String],
    default: [],
    validate: {
      validator: (participants) => participants.every((name) => name.length <= 60),
      message: 'Participant names must be 60 characters or fewer.',
    },
  },
  programmingLanguage: {
    type: String,
    enum: PROGRAMMING_LANGUAGES,
    default: 'JavaScript',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['active', 'completed'],
    default: 'active',
  },
}, { versionKey: false })

const Room = mongoose.model('Room', roomSchema)

export default Room
