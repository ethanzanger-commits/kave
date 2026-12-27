"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveProfile, savePhoto } from "./actions";
import { AVAIL } from "@/lib/avail";
import { CITIES } from "@/lib/cities";
const MAX_SOURCE_BYTES = 20_000_000;
const MAX_SOURCE_PIXELS = 25_000_000;
const MAX_PHOTO_BYTES = 700_000;
const MIN_RECOMMENDED_SIZE = 600;
const base64Bytes = (dataUrl) => {
  const encoded = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return Math.floor(encoded.length * 3 / 4) - (encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0);
};
const draft = (d) => [d.headline && `${d.headline}${d.company ? " at " + d.company : ""}.`, d.skills.length > 0 && `Into ${d.skills.slice(0, 3).join(", ")}.`,
  `Always up for a good coffee${d.city ? " in " + d.city : ""} and a better conversation.`].filter(Boolean).join(" ");
export default function ProfileForm({ initial, image }) {
  const [photo, setPhoto] = useState(image || "");
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [photoQuality, setPhotoQuality] = useState(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const router = useRouter();
  const [d, setD] = useState({ about: "", lookingFor: "", canHelp: "", workingOn: "", weekly: true, city: "", headline: "", company: "", industry: "", neighborhood: "", linkedinUrl: "", ageOk: false, ...initial,
    skills: initial.skills || [], availability: initial.availability || [], experience: initial.experience || [], education: initial.education || [], travelAreasText: (initial.travelAreas || []).join(", ") });
  const [msg, setMsg] = useState("");
  const editing = !!initial.ageOk; // existing members edit everything on one page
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
    e.target.value = "";
    try {
      if (f.size > MAX_SOURCE_BYTES) throw new Error("That image file is too large. Choose one under 20 MB.");
      setMsg("Reading your photo…");
      const objectUrl = URL.createObjectURL(f);
      const img = new Image();
      img.src = objectUrl;
      try { await img.decode(); } finally { URL.revokeObjectURL(objectUrl); }
      const width = img.naturalWidth, height = img.naturalHeight;
      if (width * height > MAX_SOURCE_PIXELS || Math.max(width, height) > 10000) {
        throw new Error("That image has excessive dimensions. Choose a smaller image.");
      }
      const m = Math.min(width, height);
      const target = Math.min(1000, m);
      const sizes = [target];
      for (let size = target - 100; size >= 200; size -= 100) sizes.push(size);
      let url = "", outputSize = target;
      for (const size of sizes) {
        const c = document.createElement("canvas"); c.width = c.height = size;
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Photo preview is unavailable in this browser.");
        ctx.drawImage(img, (width - m) / 2, (height - m) / 2, m, m, 0, 0, size, size);
        for (const quality of [0.88, 0.8, 0.72, 0.64]) {
          url = c.toDataURL("image/jpeg", quality);
          if (!url.startsWith("data:image/jpeg;base64,")) throw new Error("This browser couldn't prepare the photo as a JPEG.");
          if (base64Bytes(url) <= MAX_PHOTO_BYTES) break;
        }
        if (base64Bytes(url) <= MAX_PHOTO_BYTES) { outputSize = size; break; }
      }
      if (!url || base64Bytes(url) > MAX_PHOTO_BYTES) throw new Error("Couldn't prepare that photo within the upload limit. Try a smaller image.");
      setPendingPhoto(url);
      setPhotoQuality({ width, height, crop: outputSize });
      setMsg("Review the photo preview, then save it or cancel.");
    } catch (err) {
      setMsg(err?.message || "Couldn't read that photo. Try a different image.");
    }
  }
  async function commitPhoto() {
    if (!pendingPhoto || savingPhoto) return;
    setSavingPhoto(true);
    setMsg("Saving photo…");
    try {
      await savePhoto(pendingPhoto);
      setPhoto(pendingPhoto);
      setPendingPhoto(null);
      setMsg("Photo saved.");
    } catch (err) {
      setMsg(err?.message || "Couldn't save that photo. Try again.");
    } finally {
      setSavingPhoto(false);
    }
  }
  function locate() {
    if (!navigator.geolocation) return setMsg("Location isn't available in this browser.");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const j = await (await fetch(`/api/geo?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`)).json();
      if (j.place) { setD((x) => ({ ...x, city: j.place })); setMsg("City set to " + j.place + ". Only your city is saved, never your location."); }
      else setMsg("Couldn't match your city. Pick it from the list.");
    }, () => setMsg("Location blocked. Pick your city from the list."), { timeout: 10000 });
  }
  async function save(e) { e.preventDefault(); if (need.length) return; setMsg("Saving…"); try { const r = await saveProfile(d); if (r?.first) router.push("/welcome"); else setMsg("Saved. Your profile is up to date."); } catch (err) { setMsg(/photo|city|headline|18|name/i.test(err?.message || "") ? err.message : "Couldn't save. Check the fields above and try again."); } }
  const need = [!/\S+\s+\S+/.test(d.name || "") && "first and last name", !photo && !pendingPhoto && "profile photo", pendingPhoto && "save or cancel photo preview", !d.city && "city", !d.headline?.trim() && "headline", !d.ageOk && "18+ confirmation"].filter(Boolean);
  const L = (label, k, ph, required) => <label>{label}{required && <> <span className="req" aria-hidden="true">*</span></>}<input value={d[k] || ""} onChange={set(k)} placeholder={ph} required={!!required} /></label>;
  const pos = [d.headline, d.company].filter(Boolean).join(" at ");
  const Hint = ({ children }) => <p className="hint">{children}</p>;
  const Check = ({ checked, onChange, children }) => <label className="check"><input type="checkbox" checked={checked} onChange={onChange} /><span>{children}</span></label>;
  return (
    <form onSubmit={save}>
      {!editing && <p className="stepnote"><b>Four things, one minute.</b> The rest can wait.</p>}
      {<>
        <p className="hint"><span className="req">*</span> Required</p>
        {L("Your name (first and last)", "name", "e.g. Dana Cohen", true)}
        <div className="photo-pick">
          <div className={"frame" + (pendingPhoto || photo ? " has" : "")}>{pendingPhoto || photo ? <img src={pendingPhoto || photo} alt={pendingPhoto ? "Preview of your new profile photo" : "Your photo"} width="96" height="96" /> : <span>No photo yet</span>}</div>
          <div className="copy"><b>Profile photo <span className="req" aria-hidden="true">*</span></b><p>Members say yes far more often to someone they can see. A clear, front-facing photo works best.</p>
            <span className="file-btn">{photo ? "Change photo" : "Add a photo"}<input type="file" accept="image/*" onChange={onPhoto} aria-label="Upload profile photo" /></span></div>
        </div>
        {pendingPhoto && <div className="photo-review">
          <p role="status">Preview: {photoQuality?.crop}×{photoQuality?.crop} px from a {photoQuality?.width}×{photoQuality?.height} px source. {photoQuality?.crop < MIN_RECOMMENDED_SIZE ? "This photo may look soft at profile size, but you can still use it." : "This is the crop others will see."}</p>
          <div className="actions">
            <button type="button" className="primary sm" onClick={commitPhoto} disabled={savingPhoto}>{savingPhoto ? "Saving…" : "Save photo"}</button>
            <button type="button" className="sm" onClick={() => { setPendingPhoto(null); setPhotoQuality(null); setMsg("Photo preview canceled."); }} disabled={savingPhoto}>Cancel</button>
          </div>
        </div>}
        <label>City <span className="req" aria-hidden="true">*</span><select value={d.city || ""} onChange={set("city")} required><option value="">Choose your city</option>{CITIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
        <button type="button" className="sm" style={{ marginTop: ".5rem" }} onClick={locate}>Use my location</button>
        {L("Headline", "headline", "What you do, in a line", true)}
        <Hint>Shown on your card in Discover, for example "Product designer at Wix".</Hint>
        <details className="import"><summary>Have a CV? Fill this in from it (optional)</summary>
          <label className="drop">Drop your CV here<br /><small>PDF, Word, or your LinkedIn data ZIP. You review everything before it's saved.</small>
            <input type="file" accept=".zip,.pdf,.docx" onChange={onFile} /></label></details>
      </>}
      {!editing && <>
        <Check checked={!!d.ageOk} onChange={(e) => setD({ ...d, ageOk: e.target.checked })}>I'm 18 or older and agree to the <a href="/terms">Terms</a> <span className="req" aria-hidden="true">*</span></Check>
        <div className="sticky bleed">
          {msg && <p role="status" style={{ margin: "0 0 .5rem" }}><b>{msg}</b></p>}
          {need.length > 0 && <p className="hint" style={{ margin: "0 0 .5rem" }}>Needed: {need.join(", ")}</p>}
          <button className="primary" disabled={need.length > 0}>Continue</button>
        </div></>}
      {editing && <>
        {editing && <p className="hint"><span className="req">*</span> Required</p>}
        <div className="form-section" style={{ borderTop: 0, marginTop: 0 }}>
          <h2>About you</h2><p className="hint">Optional.</p>
          <label>About me<textarea maxLength={600} value={d.about || ""} onChange={set("about")} placeholder="A few friendly, professional lines about you" /></label>
          <button type="button" className="sm" style={{ marginTop: ".5rem" }} onClick={() => { setD({ ...d, about: draft(d) }); setMsg("We drafted a bio from your details. Edit it so it sounds like you."); }}>Suggest a bio</button>
          <label>Skills</label>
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
          <div className="field-row">{L("Company", "company")}{L("Industry", "industry")}</div>\n          <label>City where you work<select value={d.workCity || ""} onChange={set("workCity")}><option value="">Not specified</option>{CITIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>\n          <label>Where you are happy to meet<input value={d.travelAreasText || ""} onChange={set("travelAreasText")} placeholder="e.g. Jerusalem, Tel Aviv-Yafo, Beit Shemesh" /></label>\n          <Hint>Separate cities with commas. Use the city names in the list above. This helps us suggest people you can realistically meet.</Hint>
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
        </div>
        <section className="preview" aria-label="Profile preview">
          <h2>How others will see you</h2>
          <div className="who">{pendingPhoto || photo ? <img src={pendingPhoto || photo} alt="" width="72" height="72" /> : <div className="avatar">{(d.name || "?")[0]}</div>}
            <div><h3 style={{ margin: 0 }}>{d.name || "Your name"}</h3><p className="role" style={{ margin: 0 }}>{pos || "Your headline"}{d.city ? ", " + d.city : ""}</p></div></div>
          {d.about && <p>{d.about}</p>}
          {d.skills.length > 0 && <p className="chips">{d.skills.slice(0, 6).map((sk) => <span className="chip" key={sk}>{sk}</span>)}</p>}
          {(d.workingOn || d.canHelp || d.lookingFor) && <dl className="prompts">{[["What I'm working on", d.workingOn], ["What I can help with", d.canHelp], ["What I'd like to learn", d.lookingFor]].filter((r) => r[1]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </section>
        <div className="sticky bleed">
          {msg && <p role="status" style={{ margin: "0 0 .5rem" }}><b>{msg}</b></p>}
          {need.length > 0 && <p className="hint" style={{ margin: "0 0 .5rem" }}>Needed: {need.join(", ")}</p>}
          <button className="primary" disabled={need.length > 0}>Save profile</button>
        </div>
      </>}
    </form>
  );
}
