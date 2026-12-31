import { asyncHandler } from '../middleware/asyncHandler.js'
import { PROGRAMMING_LANGUAGES } from '../models/Room.js'
import { executeCode } from '../services/codeExecutionService.js'

export const runCode = asyncHandler(async (request, response) => {
  const { language, code, stdin = '' } = request.body || {}

  if (!PROGRAMMING_LANGUAGES.includes(language)) {
    return response.status(400).json({
      message: 'Unsupported programming language.',
    })
  }

  if (typeof code !== 'string' || !code.trim()) {
    return response.status(400).json({
      message: 'Please enter some code before running.',
    })
  }

  if (code.length > 50000) {
    return response.status(413).json({
      message: 'Code cannot exceed 50 KB.',
    })
  }

  if (typeof stdin !== 'string' || stdin.length > 10000) {
    return response.status(400).json({
      message: 'Input must be text and cannot exceed 10 KB.',
    })
  }

  const result = await executeCode({ language, code, stdin })

  response.json({
    success: true,
    compile: result.compile || null,
    run: result.run || null,
  })
})