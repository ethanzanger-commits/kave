import NextAuth from "next-auth";
import LinkedIn from "next-auth/providers/linkedin";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/db";
import { sendMail, fromAddress } from "@/lib/mail";
import { copy } from "@/lib/emails";
import { users, accounts, verificationTokens } from "@/schema";
import { track } from "@/lib/track";
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, { usersTable: users, accountsTable: accounts, verificationTokensTable: verificationTokens }),
  trustHost: true,
  session: { strategy: "jwt" },
  providers: [...(process.env.AUTH_LINKEDIN_ID ? [LinkedIn({ allowDangerousEmailAccountLinking: true })] : []), ...(process.env.AUTH_GOOGLE_ID ? [Google({ allowDangerousEmailAccountLinking: true })] : []), Nodemailer({ server: { host: "localhost" }, from: fromAddress(), sendVerificationRequest: async ({ identifier, url }) => {
    // The email links to /login/confirm, which needs one tap. Mail scanners (Outlook, corporate filters) open links
    // automatically, and would otherwise burn the one-time sign-in token before the person gets to it.
    const safe = `${new URL(url).origin}/login/confirm?u=${encodeURIComponent(url)}`;
    const ok = await sendMail(identifier, ...copy("signin", { url: safe }));
    if (!ok) throw new Error("Email failed");
  } })],
  pages: { signIn: "/login", verifyRequest: "/login/check", error: "/login" },
  events: { async createUser({ user }) { await track(user.id, "signup_completed"); } },
  callbacks: { jwt({ token }) { delete token.picture; return token; }, session({ session, token }) { session.user.id = token.sub; return session; } },
});
