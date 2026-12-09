import { NextResponse } from 'next/server';
import { getOrCreateSessionUserId } from '@/lib/auth/session';

export async function GET() {
  const { userId, cookieToSet } = await getOrCreateSessionUserId();
  const res = NextResponse.json({ success: true, userId });

  if (cookieToSet) {
    res.cookies.set(cookieToSet.name, cookieToSet.value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: cookieToSet.maxAge,
    });
  }

  return res;
}
