import 'server-only';
import nodemailer from 'nodemailer';

export const mailReady = () => Boolean(process.env.MAIL_USER && process.env.MAIL_PASS);

// Gmail by default. MAIL_HOST and MAIL_PORT switch to any other provider later.
export async function sendMail(to: string, subject: string, text: string) {
  const port = Number(process.env.MAIL_PORT ?? 465);
  const t = nodemailer.createTransport({
    host: process.env.MAIL_HOST ?? 'smtp.gmail.com', port, secure: port === 465,
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS?.replace(/\s/g, '') },
    connectionTimeout: 10000, socketTimeout: 15000,
  });
  await t.sendMail({ from: { name: 'Menukar', address: process.env.MAIL_USER! }, to, subject, text });
}

// Never built from the request's Host header: a faked one could send
// someone's reset link to another website.
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL;
  const host = process.env.VERCEL_ENV === 'production'
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
  if (host) return `https://${host}`;
  return process.env.NODE_ENV === 'production' ? 'https://menukar.vercel.app' : 'http://localhost:3000';
}
