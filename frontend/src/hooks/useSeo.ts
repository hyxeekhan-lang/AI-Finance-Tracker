import { useEffect } from 'react'

/** Sets the per-route title, description, canonical URL, optional noindex, and Open Graph meta for public pages. */
export default function useSeo(
  title: string,
  description?: string,
  path?: string,
  noindex?: boolean,
  options?: {
    ogType?: 'website' | 'article'
    ogImage?: string
    articleAuthor?: string
    articlePublishedTime?: string
    articleModifiedTime?: string
    articleSection?: string
    articleTags?: string[]
    breadcrumbs?: Array<{ name: string; url: string }>
  }
) {
  useEffect(() => {
    document.title = title
    if (description) {
      let m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null
      if (!m) {
        m = document.createElement('meta')
        m.name = 'description'
        document.head.appendChild(m)
      }
      m.content = description
    }
    let c = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!c) {
      c = document.createElement('link')
      c.rel = 'canonical'
      document.head.appendChild(c)
    }
    c.href = 'https://aifinancepk.site' + (path ?? window.location.pathname)

    // Handle noindex meta tag
    let robotsMeta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null
    if (noindex) {
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta')
        robotsMeta.name = 'robots'
        document.head.appendChild(robotsMeta)
      }
      robotsMeta.content = 'noindex, follow'
    } else if (robotsMeta) {
      // Remove noindex if previously set by another page
      robotsMeta.remove()
    }

    // Handle Open Graph meta tags
    const ogType = options?.ogType ?? 'website'
    const ogImage = options?.ogImage ?? 'https://aifinancepk.site/og-image.png'
    const ogUrl = 'https://aifinancepk.site' + (path ?? window.location.pathname)

    // og:title
    let ogTitleMeta = document.querySelector('meta[property="og:title"]') as HTMLMetaElement | null
    if (!ogTitleMeta) {
      ogTitleMeta = document.createElement('meta')
      ogTitleMeta.setAttribute('property', 'og:title')
      document.head.appendChild(ogTitleMeta)
    }
    ogTitleMeta.content = title

    // og:description
    if (description) {
      let ogDescMeta = document.querySelector('meta[property="og:description"]') as HTMLMetaElement | null
      if (!ogDescMeta) {
        ogDescMeta = document.createElement('meta')
        ogDescMeta.setAttribute('property', 'og:description')
        document.head.appendChild(ogDescMeta)
      }
      ogDescMeta.content = description
    }

    // og:url
    let ogUrlMeta = document.querySelector('meta[property="og:url"]') as HTMLMetaElement | null
    if (!ogUrlMeta) {
      ogUrlMeta = document.createElement('meta')
      ogUrlMeta.setAttribute('property', 'og:url')
      document.head.appendChild(ogUrlMeta)
    }
    ogUrlMeta.content = ogUrl

    // og:type
    let ogTypeMeta = document.querySelector('meta[property="og:type"]') as HTMLMetaElement | null
    if (!ogTypeMeta) {
      ogTypeMeta = document.createElement('meta')
      ogTypeMeta.setAttribute('property', 'og:type')
      document.head.appendChild(ogTypeMeta)
    }
    ogTypeMeta.content = ogType

    // og:image
    let ogImageMeta = document.querySelector('meta[property="og:image"]') as HTMLMetaElement | null
    if (!ogImageMeta) {
      ogImageMeta = document.createElement('meta')
      ogImageMeta.setAttribute('property', 'og:image')
      document.head.appendChild(ogImageMeta)
    }
    ogImageMeta.content = ogImage

    // og:site_name
    let ogSiteNameMeta = document.querySelector('meta[property="og:site_name"]') as HTMLMetaElement | null
    if (!ogSiteNameMeta) {
      ogSiteNameMeta = document.createElement('meta')
      ogSiteNameMeta.setAttribute('property', 'og:site_name')
      document.head.appendChild(ogSiteNameMeta)
    }
    ogSiteNameMeta.content = 'AI Finance Tracker'

    // og:locale
    let ogLocaleMeta = document.querySelector('meta[property="og:locale"]') as HTMLMetaElement | null
    if (!ogLocaleMeta) {
      ogLocaleMeta = document.createElement('meta')
      ogLocaleMeta.setAttribute('property', 'og:locale')
      document.head.appendChild(ogLocaleMeta)
    }
    ogLocaleMeta.content = 'en_PK'

    // Twitter Card
    let twitterCardMeta = document.querySelector('meta[name="twitter:card"]') as HTMLMetaElement | null
    if (!twitterCardMeta) {
      twitterCardMeta = document.createElement('meta')
      twitterCardMeta.name = 'twitter:card'
      document.head.appendChild(twitterCardMeta)
    }
    twitterCardMeta.content = 'summary_large_image'

    let twitterTitleMeta = document.querySelector('meta[name="twitter:title"]') as HTMLMetaElement | null
    if (!twitterTitleMeta) {
      twitterTitleMeta = document.createElement('meta')
      twitterTitleMeta.name = 'twitter:title'
      document.head.appendChild(twitterTitleMeta)
    }
    twitterTitleMeta.content = title

    let twitterDescMeta = document.querySelector('meta[name="twitter:description"]') as HTMLMetaElement | null
    if (!twitterDescMeta) {
      twitterDescMeta = document.createElement('meta')
      twitterDescMeta.name = 'twitter:description'
      document.head.appendChild(twitterDescMeta)
    }
    if (description) {
      twitterDescMeta.content = description
    }

    let twitterImageMeta = document.querySelector('meta[name="twitter:image"]') as HTMLMetaElement | null
    if (!twitterImageMeta) {
      twitterImageMeta = document.createElement('meta')
      twitterImageMeta.name = 'twitter:image'
      document.head.appendChild(twitterImageMeta)
    }
    twitterImageMeta.content = ogImage

    // Article-specific meta tags (for blog posts)
    if (ogType === 'article') {
      // article:author
      if (options?.articleAuthor) {
        let articleAuthorMeta = document.querySelector('meta[property="article:author"]') as HTMLMetaElement | null
        if (!articleAuthorMeta) {
          articleAuthorMeta = document.createElement('meta')
          articleAuthorMeta.setAttribute('property', 'article:author')
          document.head.appendChild(articleAuthorMeta)
        }
        articleAuthorMeta.content = options.articleAuthor
      }

      // article:published_time
      if (options?.articlePublishedTime) {
        let articlePublishedMeta = document.querySelector('meta[property="article:published_time"]') as HTMLMetaElement | null
        if (!articlePublishedMeta) {
          articlePublishedMeta = document.createElement('meta')
          articlePublishedMeta.setAttribute('property', 'article:published_time')
          document.head.appendChild(articlePublishedMeta)
        }
        articlePublishedMeta.content = options.articlePublishedTime
      }

      // article:modified_time
      if (options?.articleModifiedTime) {
        let articleModifiedMeta = document.querySelector('meta[property="article:modified_time"]') as HTMLMetaElement | null
        if (!articleModifiedMeta) {
          articleModifiedMeta = document.createElement('meta')
          articleModifiedMeta.setAttribute('property', 'article:modified_time')
          document.head.appendChild(articleModifiedMeta)
        }
        articleModifiedMeta.content = options.articleModifiedTime
      }

      // article:section
      if (options?.articleSection) {
        let articleSectionMeta = document.querySelector('meta[property="article:section"]') as HTMLMetaElement | null
        if (!articleSectionMeta) {
          articleSectionMeta = document.createElement('meta')
          articleSectionMeta.setAttribute('property', 'article:section')
          document.head.appendChild(articleSectionMeta)
        }
        articleSectionMeta.content = options.articleSection
      }

      // article:tag (multiple)
      if (options?.articleTags && options.articleTags.length > 0) {
        // Remove existing article:tag metas
        document.querySelectorAll('meta[property="article:tag"]').forEach(el => el.remove())
        options.articleTags.forEach(tag => {
          const tagMeta = document.createElement('meta')
          tagMeta.setAttribute('property', 'article:tag')
          tagMeta.content = tag
          document.head.appendChild(tagMeta)
        })
      }
    }

    // BreadcrumbList structured data
    if (options?.breadcrumbs && options.breadcrumbs.length > 0) {
      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: options.breadcrumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: crumb.url.startsWith('http') ? crumb.url : `https://aifinancepk.site${crumb.url}`,
        })),
      }

      // Remove existing breadcrumb schema
      const existingBreadcrumb = document.querySelector('script[type="application/ld+json"][data-breadcrumb]')
      if (existingBreadcrumb) {
        existingBreadcrumb.remove()
      }

      const script = document.createElement('script')
      script.type = 'application/ld+json'
      script.setAttribute('data-breadcrumb', 'true')
      script.textContent = JSON.stringify(breadcrumbSchema)
      document.head.appendChild(script)
    }
  }, [title, description, path, noindex, options])
}
