const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function requestObject(request) {
  return request.body && typeof request.body === 'object' && !Array.isArray(request.body)
}

export function validateRegistration(request, response, next) {
  if (!requestObject(request)) {
    return response.status(400).json({ message: 'Request body must be a JSON object.' })
  }

  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  const details = []

  if (name.length < 2 || name.length > 60) {
    details.push('Name must be between 2 and 60 characters.')
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    details.push('Enter a valid email address.')
  }
  if (Array.from(password).length < 15 || Buffer.byteLength(password, 'utf8') > 72) {
    details.push('Password must be at least 15 characters and no more than 72 bytes.')
  }

  if (details.length) {
    return response.status(400).json({ message: 'Please check your registration details.', details })
  }

  request.body = { name, email, password }
  next()
}

export function validateLogin(request, response, next) {
  if (!requestObject(request)) {
    return response.status(400).json({ message: 'Request body must be a JSON object.' })
  }

  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''

  if (email.length > 254 || !emailPattern.test(email) || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
    return response.status(400).json({ message: 'Enter a valid email address and password.' })
  }

  request.body = { email, password }
  next()
}
