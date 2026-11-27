import mongoose from 'mongoose'
import app from './app.js'
import { mailConfigured, mongoDatabase, mongoUri, port } from './config.js'
import { purgeExpiredNotes } from './utils/purgeNotes.js'

try {
  await mongoose.connect(mongoUri, { dbName: mongoDatabase })
  console.log(`Connected to MongoDB database "${mongoDatabase}".`)
  try {
    const purgedCount = await purgeExpiredNotes()
    if (purgedCount) console.log(`Permanently deleted ${purgedCount} expired note(s).`)
  } catch (error) {
    console.error('Initial expired-note cleanup failed; hourly cleanup will retry.', error)
  }

  const purgeTimer = setInterval(() => {
    void purgeExpiredNotes()
      .then((count) => {
        if (count) console.log(`Permanently deleted ${count} expired note(s).`)
      })
      .catch((error) => console.error('Scheduled expired-note cleanup failed.', error))
  }, 60 * 60 * 1000)
  purgeTimer.unref()

  app.listen(port, () => {
    console.log(`Noted API is running on http://localhost:${port}`)
    if (!mailConfigured) console.warn('Email is not configured; registration and code resend will fail until SMTP settings are added.')
  })
} catch (error) {
  console.error('Could not connect to MongoDB. Check MONGODB_URI and ensure the server is running.', error)
  process.exitCode = 1
}
