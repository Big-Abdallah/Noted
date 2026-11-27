export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

export function readEmail(value) {
  const email = normalizeEmail(value)
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null
  }
  return email
}

export function safeUser(user) {
  const result = { id: String(user._id), email: user.email, name: user.name || '' }
  if (typeof user.passwordHash === 'string' || typeof user.passwordSalt === 'string') {
    result.hasPassword = true
  } else if (Object.hasOwn(user, 'passwordHash') || Object.hasOwn(user, 'passwordSalt')) {
    result.hasPassword = false
  }
  return result
}

export function validateName(name) {
  return typeof name === 'string' &&
    name.trim().length >= 3 &&
    name.trim().length <= 60
}

export function validateRegistrationFields(name, age, phone) {
  if (!validateName(name)) return false
  if (age !== undefined && age !== null && age !== '') {
    if (typeof age !== 'number' || !Number.isInteger(age) || age < 18 || age > 120) {
      return false
    }
  }
  if (phone !== undefined && phone !== null && phone !== '') {
    if (typeof phone !== 'string' || !/^[0-9]{10,15}$/.test(phone)) {
      return false
    }
  }
  return true
}

export function validateNote(title, content) {
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 140) {
    return 'Title must be between 1 and 140 characters.'
  }
  if (typeof content !== 'string' || content.length > 20_000) {
    return 'Note content must be 20,000 characters or fewer.'
  }
  return null
}

export function validateNoteSettings(pinned, color) {
  if (pinned !== undefined && typeof pinned !== 'boolean') return 'Invalid note settings.'
  if (color !== undefined && !['default', 'sage', 'sand', 'mist', 'lilac'].includes(color)) {
    return 'Invalid note settings.'
  }
  return null
}

export function normalizeNoteTags(value) {
  if (!Array.isArray(value)) {
    return { tags: null, error: 'Tags must be provided as a list.' }
  }
  if (value.length > 10) {
    return { tags: null, error: 'A note can have no more than 10 tags.' }
  }

  const tags = []
  for (const valueTag of value) {
    if (typeof valueTag !== 'string') {
      return { tags: null, error: 'Each tag must be text.' }
    }

    const tag = valueTag.trim().toLowerCase().replace(/\s+/g, ' ')
    if (tag.length < 1 || tag.length > 24) {
      return { tags: null, error: 'Each tag must be between 1 and 24 characters.' }
    }
    if (tags.includes(tag)) {
      return { tags: null, error: 'Tags must not contain duplicates.' }
    }
    tags.push(tag)
  }

  return { tags, error: null }
}
