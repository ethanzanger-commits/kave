import NextAuth from "next-auth";
import LinkedIn from "next-auth/providers/linkedin";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { asc, eq, sql } from "drizzle-orm";
import { client, db } from "@/db";
import { cleanEmail } from "@/lib/mail";
import { users, accounts } from "@/schema";
import { track } from "@/lib/track";
import { createEmailOtpStore, verifyEmailCode } from "@/lib/emailOtp";

const otpStore = createEmailOtpStore(client);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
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
    Credentials({
      id: "email-otp",
      name: "Email code",
      credentials: {
        email: { label: "Email", type: "email" },
        code: { label: "Verification code", type: "text" },
      },
      async authorize(credentials) {
        const email = cleanEmail(credentials?.email);
        const secret = process.env.AUTH_SECRET;
        if (!email || !secret) return null;
        const valid = await verifyEmailCode({
          email,
          code: credentials?.code,
          secret,
          store: otpStore,
        });
        if (!valid) return null;

        let [user] = await db.select().from(users)
          .where(sql`lower(${users.email}) = ${email}`)
          .orderBy(asc(users.createdAt))
          .limit(1);
        if (!user) {
          const [created] = await db.insert(users)
            .values({ email, emailVerified: new Date() })
            .onConflictDoNothing({ target: users.email })
            .returning();
          if (created) await track(created.id, "signup_completed");
          [user] = created
            ? [created]
            : await db.select().from(users)
              .where(sql`lower(${users.email}) = ${email}`)
              .orderBy(asc(users.createdAt))
              .limit(1);
        } else if (!user.emailVerified) {
          [user] = await db.update(users)
            .set({ emailVerified: new Date() })
            .where(eq(users.id, user.id))
            .returning();
        }
        return user ? { id: user.id, email: user.email, name: user.name, image: user.image } : null;
      },
    }),
  ],
  pages: {
    signIn: "/login",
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