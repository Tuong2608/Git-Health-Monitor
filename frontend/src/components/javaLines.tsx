import { useMemo } from 'react'
import type { ReactNode } from 'react'

// Lightweight Java token colouring. All source text stays in React text nodes.
const words = new Set(('abstract assert boolean break byte case catch char class const continue default do ' +
  'double else enum extends final finally float for if implements import instanceof int interface long ' +
  'native new package private protected public record return sealed short static strictfp super switch ' +
  'synchronized this throw throws transient try var void volatile while yield null true false').split(' '))

type Mode = 'normal' | 'comment' | 'block'
const tokens = /\/\/.*|\/\*|\*\/|"""|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|@[\w.]+|[A-Za-z_$][\w$]*|\b\d+(?:\.\d+)?[fFdDlL]?\b/g

function colorLines(lines: string[], first: number, last: number) {
  let mode: Mode = 'normal'
  const result: ReactNode[][] = []
  for (let n = 0; n < last; n++) {
    const line = lines[n]
    if (line.length > 8192) {
      if (n >= first) result.push([line])
      continue
    }
    const parts: ReactNode[] = []
    let offset = 0
    const emit = (end: number, kind?: string) => {
      if (n >= first && end > offset) {
        const part = line.slice(offset, end)
        parts.push(kind ? <span key={offset} className={`syntax-${kind}`}>{part}</span> : part)
      }
      offset = end
    }
    while (offset < line.length) {
      if (mode !== 'normal') {
        const closing = mode === 'comment' ? '*/' : '"""'
        const at = line.indexOf(closing, offset)
        emit(at < 0 ? line.length : at + closing.length, mode === 'comment' ? 'comment' : 'literal')
        if (at >= 0) mode = 'normal'
        continue
      }
      tokens.lastIndex = offset
      const token = tokens.exec(line)
      if (!token) {
        emit(line.length)
        break
      }
      emit(token.index)
      const word = token[0]
      let kind: string | undefined
      if (word === '/*') { mode = 'comment'; kind = 'comment' }
      else if (word === '"""') { mode = 'block'; kind = 'literal' }
      else if (word.startsWith('//')) kind = 'comment'
      else if (/^['"\d]/.test(word)) kind = 'literal'
      else if (words.has(word)) kind = 'keyword'
      else if (/^[A-Z@]/.test(word)) kind = 'type'
      else if (line[tokens.lastIndex] === '(') kind = 'method'
      emit(tokens.lastIndex, kind)
    }
    if (n >= first) result.push(parts)
  }
  return result
}

export function useJavaLines(lines: string[], first: number, last: number) {
  return useMemo(() => colorLines(lines, first, last), [lines, first, last])
}
