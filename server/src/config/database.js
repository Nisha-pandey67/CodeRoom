import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim()

  if (!uri) {
    console.warn('MongoDB is not configured. Set MONGODB_URI to enable room storage.')
    return false
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
    console.info('Connected to MongoDB.')
    return true
  } catch (error) {
    // Avoid printing the connection string: Atlas URIs can contain credentials.
    console.error('MongoDB connection failed (' + error.name + '). Check MONGODB_URI and network access.')
    return false
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1
}
