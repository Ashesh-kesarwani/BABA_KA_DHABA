import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PUBLIC_PATHS = new Set([
  '/',
  '/features',
  '/outlets',
  '/marketplace',
  '/hardware',
  '/blog',
  '/partners',
  '/careers',
  '/pricing',
  '/about',
  '/contact',
  '/book-demo',
  '/help',
  '/interactions',
  '/privacy',
  '/terms',
])

function isPublicPath(pathname: string) {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return (
    PUBLIC_PATHS.has(normalized) ||
    normalized === '/login' ||
    normalized.startsWith('/login/') ||
    normalized === '/feedback' ||
    normalized.startsWith('/order/')
  )
}

export async function updateSession(request: NextRequest) {
  // Skip Supabase auth round-trip on public marketing, QR menu, and login pages.
  if (isPublicPath(request.nextUrl.pathname)) {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    return NextResponse.redirect(loginUrl)
  }
  return response
}
