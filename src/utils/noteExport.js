const unsafeFilenameCharacters = new Set(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])

export function sanitizeNoteFilename(title) {
  const safeTitle = Array.from(String(title ?? '').trim())
    .filter((character) => {
      const codePoint = character.codePointAt(0)
      return !unsafeFilenameCharacters.has(character) &&
        codePoint >= 32 &&
        !(codePoint >= 127 && codePoint <= 159) &&
        !(codePoint >= 0x202a && codePoint <= 0x202e) &&
        !(codePoint >= 0x2066 && codePoint <= 0x2069)
    })
    .slice(0, 80)
    .join('')
    .trim()
    .replace(/[. ]+$/u, '')
  return safeTitle || 'note'
}

export function createMarkdownNote({ title, content, tags }) {
  const noteTitle = typeof title === 'string' ? title.trim() : ''
  const markdown = [`# ${noteTitle || 'Untitled note'}`, content ?? '']
  if (tags?.length) {
    markdown.push(`Tags\n${tags.map((tag) => `- ${tag}`).join('\n')}`)
  }
  return markdown.join('\n\n')
}
