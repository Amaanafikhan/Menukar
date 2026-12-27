import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import LoginForm from './form';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ new?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return { title: (await searchParams).new ? 'Create account | Menukar' : 'Sign in | Menukar' };
}

export default async function Login({ searchParams }: Props) {
  if (await currentUser()) redirect('/dashboard');
  const mode = (await searchParams).new ? 'new' : 'back';
  return <LoginForm key={mode} mode={mode} />;
}
