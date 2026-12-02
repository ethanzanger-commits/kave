import NextAuth from "next-auth";
import LinkedIn from "next-auth/providers/linkedin";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/db";
import { sendMail, fromAddress } from "@/lib/mail";
import { copy } from "@/lib/emails";
import { users, accounts, verificationTokens } from "@/schema";
import { track } from "@/lib/track";

const EmailProvider = {
  id: "nodemailer",
  name: "Email",
  type: "email",
  maxAge: 24 * 60 * 60,
  from: fromAddress(),
  async sendVerificationRequest({ identifier, url }) {
    const safe = `${new URL(url).origin}/login/confirm?u=${encodeURIComponent(url)}`;
    const ok = await sendMail(identifier, ...copy("signin", { url: safe }));
    if (!ok) throw new Error("Email failed");
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    verificationTokensTable: verificationTokens,
  }),
  trustHost: true,
  session: { strategy: "jwt" },
  providers: [
    ...(process.env.AUTH_LINKEDIN_ID
      ? [LinkedIn({ allowDangerousEmailAccountLinking: true })]
      : []),
    ...(process.env.AUTH_GOOGLE_ID
      ? [Google({ allowDangerousEmailAccountLinking: true })]
      : []),
    EmailProvider,
  ],
  pages: {
    signIn: "/login",
    verifyRequest: "/login/check",
    error: "/login",
  },
  events: {
    async createUser({ user }) {
      await track(user.id, "signup_completed");
    },
  },
  callbacks: {
    jwt({ token }) {
      delete token.picture;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub;
      return session;
    },
  },
});