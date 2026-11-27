import express from 'express'
import helmet from 'helmet'
import path from 'node:path'
import authRouter from './routes/auth.routes.js'
import notesRouter from './routes/notes.routes.js'

const app = express()

app.disable('x-powered-by')
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)
app.use(helmet())
app.use(express.json({ limit: '100kb' }))
app.use('/api/auth', authRouter)
app.use('/api/notes', notesRouter)

if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(import.meta.dirname, '../dist')
  app.use(express.static(distPath))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/')) return next()
    return response.sendFile(path.join(distPath, 'index.html'))
  })
}

app.use((request, response, next) => {
  if (request.path.startsWith('/api/')) return response.status(404).json({ error: 'Not found.' })
  return next()
})

app.use((error, request, response, next) => {
  console.error(error)
  if (response.headersSent) return next(error)
  return response.status(error.status || 500).json({
    error: error.status ? error.message : 'Something went wrong. Please try again.',
  })
})

export default app
