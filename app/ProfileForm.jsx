"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveProfile, savePhoto } from "./actions";
import { AVAIL } from "@/lib/avail";
import { CITIES } from "@/lib/cities";
const draft = (d) => [d.headline && `${d.headline}${d.company ? " at " + d.company : ""}.`, d.skills.length > 0 && `Into ${d.skills.slice(0, 3).join(", ")}.`,
  `Always up for a good coffee${d.city ? " in " + d.city : ""} and a better conversation.`].filter(Boolean).join(" ");
export default function ProfileForm({ initial, image }) {
  const [photo, setPhoto] = useState(image || "");
  const router = useRouter();
  const [d, setD] = useState({ about: "", lookingFor: "", canHelp: "", workingOn: "", weekly: true, city: "", headline: "", company: "", industry: "", neighborhood: "", linkedinUrl: "", ageOk: false, ...initial,
    skills: initial.skills || [], availability: initial.availability || [], experience: initial.experience || [], education: initial.education || [] });
  const [msg, setMsg] = useState("");
  const editing = !!initial.ageOk; // existing members edit everything on one page
  const [step, setStep] = useState(editing ? 0 : 1);
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value });
  const drop = (k, i) => setD({ ...d, [k]: d[k].filter((_, n) => n !== i) });
  async function onFile(e) {
    const f = e.target.files[0]; if (!f) return;
    setMsg("Reading your CV…");
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/import", { method: "POST", body: fd });
    if (!r.ok) return setMsg("Couldn't read that file. Use a PDF, Word CV or the LinkedIn data ZIP.");
    const j = await r.json();
    setD({ ...d, name: /\S+\s+\S+/.test(d.name || "") ? d.name : (j.name || d.name || ""), about: j.about || d.about, headline: j.headline || d.headline, industry: j.industry || d.industry, company: j.company || d.company,
      skills: j.skills?.length ? j.skills : d.skills, experience: j.experience?.length ? j.experience : d.experience, education: j.education?.length ? j.education : d.education });
    setMsg("Done! We filled in what we could find. Review it below: nothing is saved until you press Save profile.");
  }
  async function onPhoto(e) {
    const f = e.target.files[0]; if (!f) return;
    try {
      const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
      const m = Math.min(img.width, img.height);
      let size = 480, url = "";
      // The server accepts up to 80,000 characters: shrink quality, then size, until it fits.
      for (const [sz, q] of [[480, 0.82], [480, 0.7], [400, 0.7], [320, 0.7], [256, 0.7], [192, 0.7]]) {
        size = sz; const c = document.createElement("canvas"); c.width = c.height = sz;
        c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, sz, sz);
        url = c.toDataURL("image/jpeg", q); if (url.length <= 78000) break;
      }
      await savePhoto(url); setPhoto(url); setMsg("Photo saved.");
    } catch { setMsg("Couldn't save that photo. Try a different image."); }
  }
  function locate() {
    if (!navigator.geolocation) return setMsg("Location isn't available in this browser.");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const j = await (await fetch(`/api/geo?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`)).json();
      if (j.place) { setD((x) => ({ ...x, city: j.place })); setMsg("City set to " + j.place + ". Only your city is saved, never your location."); }
      else setMsg("Couldn't match your city. Pick it from the list.");
    }, () => setMsg("Location blocked. Pick your city from the list."), { timeout: 10000 });
  }
  async function save(e) { e.preventDefault(); if (step === 1) { if (!need1.length) setStep(2); return; } setMsg("Saving…"); try { const r = await saveProfile(d); if (r?.first) router.push("/welcome"); else setMsg("Saved ✓ Your profile is up to date."); } catch { setMsg("Couldn't save. Check the fields above and try again."); } }
  const need1 = [!/\S+\s+\S+/.test(d.name || "") && "first and last name", !photo && "profile photo", !d.city && "city", !d.headline?.trim() && "headline"].filter(Boolean);
  const need = [!/\S+\s+\S+/.test(d.name || "") && "first and last name", !photo && "profile photo", !d.city && "city", !d.headline?.trim() && "headline", !d.about?.trim() && "about me", d.skills.length === 0 && "at least one skill", !d.ageOk && "18+ confirmation"].filter(Boolean);
  const L = (label, k, ph, required) => <label>{label}{required && <> <span className="req" aria-hidden="true">*</span></>}<input value={d[k] || ""} onChange={set(k)} placeholder={ph} required={!!required} /></label>;
  const pos = [d.headline, d.company].filter(Boolean).join(" at ");
  const Hint = ({ children }) => <p className="hint">{children}</p>;
  const Check = ({ checked, onChange, children }) => <label className="check"><input type="checkbox" checked={checked} onChange={onChange} /><span>{children}</span></label>;
  return (
    <form onSubmit={save}>
      {!editing && <>
        <div className="steps-bar" aria-hidden="true"><div className="on"><i /><span>1. The basics</span></div><div className={step === 2 ? "on" : ""}><i /><span>2. About you</span></div></div>
        <p className="stepnote"><b>Step {step} of 2.</b> {step === 1 ? "Four things, about a minute." : "This is what makes your introductions good. Optional fields can wait."}</p></>}
      {step !== 2 && <>
        <p className="hint"><span className="req">*</span> Required</p>
        {L("Your name (first and last)", "name", "e.g. Dana Cohen", true)}
        <div className="photo-pick">
          <div className={"frame" + (photo ? " has" : "")}>{photo ? <img src={photo} alt="Your photo" width="96" height="96" /> : <span>No photo yet</span>}</div>
          <div className="copy"><b>Profile photo <span className="req" aria-hidden="true">*</span></b><p>Members say yes far more often to someone they can see. A clear, front-facing photo works best.</p>
            <span className="file-btn">{photo ? "Change photo" : "Add a photo"}<input type="file" accept="image/*" onChange={onPhoto} aria-label="Upload profile photo" /></span></div>
        </div>
        <label>City <span className="req" aria-hidden="true">*</span><select value={d.city || ""} onChange={set("city")} required><option value="">Choose your city</option>{CITIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <button type="button" className="sm" style={{ marginTop: ".5rem" }} onClick={locate}>Use my location</button>
        {L("Headline", "headline", "What you do, in a line", true)}
        <Hint>Shown on your card in Discover, for example "Product designer at Wix".</Hint>
        <details className="import"><summary>Have a CV? Fill this in from it (optional)</summary>
          <label className="drop">Drop your CV here<br /><small>PDF, Word, or your LinkedIn data ZIP. You review everything before it's saved.</small>
            <input type="file" accept=".zip,.pdf,.docx" onChange={onFile} /></label></details>
      </>}
      {step === 1 && <div className="sticky bleed">
        {msg && <p role="status" style={{ margin: "0 0 .5rem" }}><b>{msg}</b></p>}
        {need1.length > 0 && <p className="hint" style={{ margin: "0 0 .5rem" }}>Still needed: {need1.join(", ")}</p>}
        <button type="button" className="primary" disabled={need1.length > 0} onClick={() => { setStep(2); setMsg(""); window.scrollTo({ top: 0 }); }}>Continue</button>
      </div>}
      {step !== 1 && <>
        {!editing && <button type="button" className="sm" onClick={() => setStep(1)} style={{ marginBottom: ".6rem" }}>Back</button>}
        {editing && <p className="hint"><span className="req">*</span> Required</p>}
        <div className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
          <h2>About you</h2>
          <label>About me <span className="req" aria-hidden="true">*</span><textarea maxLength={600} value={d.about || ""} onChange={set("about")} placeholder="A few friendly, professional lines about you" /></label>
          <button type="button" className="sm" style={{ marginTop: ".5rem" }} onClick={() => { setD({ ...d, about: draft(d) }); setMsg("We drafted a bio from your details. Edit it so it sounds like you."); }}>Suggest a bio</button>
          <label>Skills <span className="req" aria-hidden="true">*</span></label>
          <p>{d.skills.map((sk, i) => <span className="chip" key={sk + i}>{sk} <button type="button" aria-label={"Remove " + sk} onClick={() => drop("skills", i)}>×</button></span>)}</p>
          <input placeholder="Add a skill, press Enter" aria-label="Add a skill" enterKeyHint="done" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const v = e.target.value.trim(); if (v && !d.skills.includes(v)) setD({ ...d, skills: [...d.skills, v] }); e.target.value = ""; } }} />
          <Hint>Skills are the strongest signal we use to find people you'd click with.</Hint>
        </div>
        <div className="form-section">
          <h2>What makes a good introduction</h2><p className="hint">Optional, but this is what we match on.</p>
          <label>What I'm working on<textarea rows={2} maxLength={200} value={d.workingOn || ""} onChange={set("workingOn")} placeholder="A project, a launch, a problem you're chewing on" /></label>
          <label>What I can help with<textarea rows={2} maxLength={160} value={d.canHelp || ""} onChange={set("canHelp")} placeholder="Ad budgets, partnership deals, hiring in Tel Aviv" /></label>
          <label>What I'd like to learn<textarea rows={2} maxLength={160} value={d.lookingFor || ""} onChange={set("lookingFor")} placeholder="How others run growth, intros to fintech marketers" /></label>
          <Hint>We match what you can help with against what others want to learn, and the other way round.</Hint>
        </div>
        <div className="form-section">
          <h2>Work details</h2><p className="hint">Optional.</p>
          <div className="field-row">{L("Company", "company")}{L("Industry", "industry")}</div>
          {L("LinkedIn URL", "linkedinUrl", "https://www.linkedin.com/in/you")}
          {d.experience.length > 0 && <fieldset><legend>Experience</legend>
            {d.experience.map((x, i) => <p key={i}>{x.title} at {x.company} <button type="button" onClick={() => drop("experience", i)}>Remove</button></p>)}</fieldset>}
          {d.education.length > 0 && <fieldset><legend>Education</legend>
            {d.education.map((x, i) => <p key={i}>{x.degree} {x.school} <button type="button" onClick={() => drop("education", i)}>Remove</button></p>)}</fieldset>}
        </div>
        <div className="form-section">
          <h2>When can you grab coffee?</h2>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="hint" style={{ padding: 0 }}>When two people are free at the same time, we tell them.</legend>
            {AVAIL.map(([k, l]) => <Check key={k} checked={d.availability.includes(k)} onChange={(e) => setD({ ...d, availability: e.target.checked ? [...d.availability, k] : d.availability.filter((x) => x !== k) })}>{l}</Check>)}</fieldset>
        </div>
        <div className="form-section">
          <h2>Privacy and emails</h2>
          <Check checked={!!d.showOnHome} onChange={(e) => setD({ ...d, showOnHome: e.target.checked })}>Show my photo, first name and headline on the Kave homepage (optional)</Check>
          <Check checked={d.weekly !== false} onChange={(e) => setD({ ...d, weekly: e.target.checked })}>Email me a weekly coffee pick</Check>
          <Check checked={!!d.ageOk} onChange={(e) => setD({ ...d, ageOk: e.target.checked })}>I'm 18 or older and agree to the <a href="/terms">Terms</a> <span className="req" aria-hidden="true">*</span></Check>
        </div>
        <section className="preview" aria-label="Profile preview">
          <h2>How others will see you</h2>
          <div className="who">{photo ? <img src={photo} alt="" width="72" height="72" /> : <div className="avatar">{(d.name || "?")[0]}</div>}
            <div><h3 style={{ margin: 0 }}>{d.name || "Your name"}</h3><p className="role" style={{ margin: 0 }}>{pos || "Your headline"}{d.city ? ", " + d.city : ""}</p></div></div>
          {d.about && <p>{d.about}</p>}
          {d.skills.length > 0 && <p className="chips">{d.skills.slice(0, 6).map((sk) => <span className="chip" key={sk}>{sk}</span>)}</p>}
          {(d.workingOn || d.canHelp || d.lookingFor) && <dl className="prompts">{[["What I'm working on", d.workingOn], ["What I can help with", d.canHelp], ["What I'd like to learn", d.lookingFor]].filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </section>
        <div className="sticky bleed">
          {msg && <p role="status" style={{ margin: "0 0 .5rem" }}><b>{msg}</b></p>}
          {need.length > 0 && <p className="hint" style={{ margin: "0 0 .5rem" }}>Still needed: {need.join(", ")}</p>}
          <button className="primary" disabled={need.length > 0}>{editing ? "Save profile" : "Save and find my first introductions"}</button>
        </div>
      </>}
    </form>
  );
}
