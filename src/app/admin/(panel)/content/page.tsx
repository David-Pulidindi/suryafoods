import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { RowsEditor } from "@/components/admin/RowsEditor";
import { saveContentAction } from "../../content-actions";

export const metadata = { title: "Content" };

export default async function ContentPage() {
  await requirePermission("content");
  const s = await getSettings();
  return (
    <div className="max-w-3xl">
      <h1 className="t-h2">Website content</h1>
      <p className="mb-8 mt-2 text-muted">Change the words and pictures visitors see. Saving updates the website straight away.</p>

      <ActionForm action={saveContentAction}>
        <Card title="Announcement bar" id="ann">
          <p className="hint mb-3">A thin bar at the very top of every page. Good for festival offers or delivery news.</p>
          <label className="mb-4 flex items-center gap-3"><input type="checkbox" name="announcementEnabled" defaultChecked={s.announcement.enabled} className="size-4 accent-[var(--color-garden)]" /><span className="font-semibold">Show the announcement</span></label>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <div><label htmlFor="announcementText" className="label">Text</label><input id="announcementText" name="announcementText" defaultValue={s.announcement.text} maxLength={160} className="field" /></div>
            <div><label htmlFor="announcementHref" className="label">Link <span className="hint font-normal">(optional)</span></label><input id="announcementHref" name="announcementHref" defaultValue={s.announcement.href} placeholder="/store" className="field" /></div>
          </div>
        </Card>

        <Card title="Home page top section" id="hero">
          <div className="grid gap-4">
            <div><label htmlFor="heroHeadline" className="label">Headline</label><input id="heroHeadline" name="heroHeadline" defaultValue={s.hero.headline} maxLength={120} required className="field" /><p className="hint mt-1">Shorter is better. Around 6 to 10 words reads best.</p></div>
            <div><label htmlFor="heroSubhead" className="label">Intro</label><textarea id="heroSubhead" name="heroSubhead" defaultValue={s.hero.subhead} maxLength={300} className="field" style={{ minHeight: "5rem" }} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="heroPrimary" className="label">Main button</label><input id="heroPrimary" name="heroPrimary" defaultValue={s.hero.primaryLabel} maxLength={30} required className="field" /></div>
              <div><label htmlFor="heroSecondary" className="label">Second button</label><input id="heroSecondary" name="heroSecondary" defaultValue={s.hero.secondaryLabel} maxLength={30} required className="field" /></div>
            </div>
          </div>
        </Card>

        <Card title="Our story" id="story">
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_3fr]">
              <div><label htmlFor="storySince" className="label">Since (year)</label><input id="storySince" name="storySince" type="number" defaultValue={s.story.since} className="field" /></div>
              <div><label htmlFor="storyHeadline" className="label">Headline</label><input id="storyHeadline" name="storyHeadline" defaultValue={s.story.headline} className="field" /></div>
            </div>
            <div><label htmlFor="storyParagraphs" className="label">Story</label><textarea id="storyParagraphs" name="storyParagraphs" defaultValue={s.story.paragraphs.join("\n\n")} className="field" style={{ minHeight: "10rem" }} /><p className="hint mt-1">Leave a blank line between paragraphs.</p></div>
          </div>
        </Card>

        <Card title="Founder" id="founder">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="founderName" className="label">Name</label><input id="founderName" name="founderName" defaultValue={s.founder.name} className="field" /></div>
            <div><label htmlFor="founderRole" className="label">Role</label><input id="founderRole" name="founderRole" defaultValue={s.founder.role} className="field" /></div>
            <div className="sm:col-span-2">
              <ImageUploader name="founderPhoto" max={1} withAlt={false} label="Photo (optional)" initial={s.founder.photo ? [{ src: s.founder.photo, alt: s.founder.name }] : []} help="Only add a photo you have permission to use. Without one, the logo is shown." />
            </div>
          </div>
        </Card>

        <Card title="Where the tea comes from" id="src">
          <RowsEditor name="sourcing" addLabel="Add a place" cols={[{ key: "place", label: "Place" }, { key: "region", label: "Region" }]} initial={s.sourcing} />
        </Card>

        <Card title="Towns we serve" id="areas">
          <label htmlFor="servedAreas" className="label">One town per line</label>
          <textarea id="servedAreas" name="servedAreas" defaultValue={s.servedAreas.join("\n")} className="field" style={{ minHeight: "6rem" }} />
        </Card>

        <Card title="Questions and answers (FAQ)" id="faq">
          <RowsEditor name="faqs" addLabel="Add a question" cols={[{ key: "q", label: "Question" }, { key: "a", label: "Answer", textarea: true }]} initial={s.faqs} />
        </Card>
      </ActionForm>
    </div>
  );
}
