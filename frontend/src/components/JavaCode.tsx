import { useMemo } from 'react'
import { useJavaLines } from './javaLines'

export function CodeExcerpt({ start, content }: { start: number; content: string }) {
  const lines = useMemo(() => content.split('\n'), [content])
  const colored = useJavaLines(lines, 0, lines.length)
  return (
    <pre tabIndex={0} className="code-preview">{colored.map((line, i) =>
      <span key={i}><i aria-hidden="true">{start + i}</i><code>{line}</code>{'\n'}</span>)}</pre>
  )
}
