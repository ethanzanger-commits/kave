export const SHARE_LINK_TOKEN = "__KAVE_REFERRAL_LINK__";

const COPY = {
  profile: (l) => `I've joined Kave, a community that gets professionals across Israel out for coffee with people they wouldn't otherwise meet.\n\nIf that sounds good, here's my link: ${l}`,
  booked: (l) => `Another good conversation coming up. I've got a coffee booked with someone I met through Kave.\n\nIf you'd like to meet someone new over coffee, here's my link: ${l}`,
  coffee: (l) => `I met someone through Kave this week, a person I wouldn't have crossed paths with otherwise. It was a good conversation.\n\nIf you'd like a few of those, here's my link: ${l}`,
  milestone: (l, n) => `${n} ${n === 1 ? "coffee" : "coffees"} through Kave so far, each one with someone I wouldn't have met otherwise.\n\nIf you'd like to join in, here's my link: ${l}`,
  invite: (l) => `I'm meeting people over coffee through Kave, a community for professionals in Israel. It shows you why two people should meet, then you pick a café and go.\n\nHere's my link if you'd like to try it: ${l}`,
};

const WA = (l) => `Hey, I'm on Kave, a community that gets professionals across Israel out for coffee. I thought you'd like it: ${l}`;

export function referralLink(origin, code, channel, moment) {
  const url = new URL(`/s/${encodeURIComponent(code)}`, origin);
  url.searchParams.set("src", channel);
  url.searchParams.set("m", moment);
  return url.toString();
}

export function shareDraft(moment, link, n = 0) {
  return (COPY[moment] || COPY.invite)(link, n);
}

export function replaceReferralLink(draft, link) {
  return draft.split(SHARE_LINK_TOKEN).join(link);
}

export function linkedinShareUrl(text) {
  const url = new URL("https://www.linkedin.com/feed/");
  url.searchParams.set("shareActive", "true");
  url.searchParams.set("text", text);
  return url.toString();
}

export function whatsappShareUrl(link) {
  const url = new URL("https://wa.me/");
  url.searchParams.set("text", WA(link));
  return url.toString();
}
