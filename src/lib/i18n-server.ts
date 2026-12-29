import { cookies } from 'next/headers'
import { LANG_COOKIE, normalizeLang, type Lang } from './i18n'

export async function getServerLang(): Promise<Lang> {
  const cookieStore = await cookies()
  return normalizeLang(cookieStore.get(LANG_COOKIE)?.value)
}
