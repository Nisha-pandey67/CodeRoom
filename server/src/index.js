import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import app from './app.js'
import { connectDatabase } from './config/database.js'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const port = Number(process.env.PORT) || 4000
await connectDatabase()

app.listen(port, () => {
  console.log('CodeRoom API listening on port ' + port)
})
