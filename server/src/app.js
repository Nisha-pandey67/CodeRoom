import express from 'express'
import mongoose from 'mongoose'
import authRoutes from './routes/authRoutes.js'
import roomRoutes from './routes/roomRoutes.js'
import codeExecutionRoutes from './routes/codeExecutionRoutes.js'
import { errorHandler } from './middleware/errorHandler.js'

const app = express()
app.use(express.json())

app.get('/api/health', (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1
  response.json({
    status: databaseConnected ? 'ok' : 'degraded',
    service: 'coderoom-api',
    database: databaseConnected ? 'connected' : 'disconnected',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/rooms', roomRoutes)
app.use('/api/execute', codeExecutionRoutes)
app.use(errorHandler)

export default app
