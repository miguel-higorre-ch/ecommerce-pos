import { useEffect } from 'react'

export function useSeoMetadata(title: string, description: string) {
  useEffect(() => {
    document.title = title
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.setAttribute('content', description)
    document
      .querySelector<HTMLMetaElement>('meta[property="og:title"]')
      ?.setAttribute('content', title)
    document
      .querySelector<HTMLMetaElement>('meta[property="og:description"]')
      ?.setAttribute('content', description)
  }, [title, description])
}
