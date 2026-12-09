import assert from "node:assert/strict";
import {
  linkedinShareUrl,
  referralLink,
  replaceReferralLink,
  SHARE_LINK_TOKEN,
  shareDraft,
  whatsappShareUrl,
} from "../lib/shareLinks.js";

const origin = "https://kave.example";
const code = "ab".repeat(16);
const inviteUrl = referralLink(origin, code, "linkedin", "invite");
const draft = shareDraft("invite", SHARE_LINK_TOKEN);
const visibleDraft = replaceReferralLink(draft, inviteUrl);

assert.equal(inviteUrl, `https://kave.example/s/${code}?src=linkedin&m=invite`);
assert.ok(visibleDraft.includes(inviteUrl));
assert.ok(!visibleDraft.includes(SHARE_LINK_TOKEN));
assert.ok(!visibleDraft.includes("{link}"));

const linkedin = new URL(linkedinShareUrl(visibleDraft));
assert.equal(linkedin.origin, "https://www.linkedin.com");
assert.equal(linkedin.searchParams.get("text"), visibleDraft);

const whatsappUrl = referralLink(origin, code, "whatsapp", "invite");
const whatsapp = new URL(whatsappShareUrl(whatsappUrl));
assert.equal(whatsapp.origin, "https://wa.me");
assert.ok(whatsapp.searchParams.get("text").includes(whatsappUrl));

const nativeDraft = replaceReferralLink(draft, referralLink(origin, code, "native", "invite"));
assert.ok(nativeDraft.includes(`src=native`));

console.log("PASS share URLs use actual member referral links without placeholders");
