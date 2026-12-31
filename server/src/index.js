
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import app from './app.js'
import { connectDatabase } from './config/database.js'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const port = Number(process.env.PORT) || 4000

await connectDatabase()

const httpServer = createServer(app)

const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  },
})

io.on('connection', (socket) => {
  console.log('A client connected:', socket.id)

  socket.on('disconnect', () => {
    console.log('A client disconnected:', socket.id)
  })
})

httpServer.listen(port, () => {
  console.log('CodeRoom API listening on port ' + port)
})
