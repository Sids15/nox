import { CONTACT, GRIEVANCE, LegalPage } from "../components/legal/legal-page";

/** Nox's Terms of Service, in plain language. */
export default function TermsScreen() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="29 November 2026"
      intro="These terms apply when you use Nox — the apps and the website at nox-app.in. By using Nox you agree to them. They're written to be read; if anything's unclear, ask."
      sections={[
        {
          heading: "Your account",
          body: [
            "You need an account to use Nox. You must be 18 or older. Keep your sign-in details safe; you're responsible for what happens in your account.",
          ],
        },
        {
          heading: "Your content",
          body: [
            "What you put in Nox stays yours. You give Nox only the permission it needs to store it, sync it to your devices, and run the features you use — like sending a note to the AI when you tap a Nox AI button, or showing a space to the people you've shared it with.",
            "You're responsible for what you put in Nox and what you share with others, and for having the right to do so.",
          ],
        },
        {
          heading: "Acceptable use",
          body: [
            "Don't use Nox to break the law, to harm or harass others, to share content you don't have the right to share, to send spam (including through share links or Email to Nox), or to try to get into accounts or systems that aren't yours. Don't try to overload, reverse-engineer or get around Nox's limits and protections.",
            "Accounts that break these rules may be suspended or closed.",
          ],
        },
        {
          heading: "Nox AI",
          body: [
            "AI features can be wrong. Check what they suggest before relying on it — especially plans, dates and anything important. There are daily limits on how much AI you can use.",
          ],
        },
        {
          heading: "Other services",
          body: [
            "Some features connect to services Nox doesn't run, like Google Calendar. Your use of those is also covered by their own terms.",
          ],
        },
        {
          heading: "Changes to Nox",
          body: [
            "Nox is improving all the time, so features may change, be added or be removed. Nox may also introduce paid plans; you'll always be told before you're asked to pay for anything.",
          ],
        },
        {
          heading: "Ending",
          body: [
            "You can stop using Nox and delete your account at any time in Settings → Account. Nox may suspend or close an account that breaks these terms, and will try to tell you first where that's reasonable.",
          ],
        },
        {
          heading: "No warranty",
          body: [
            "Nox is provided as it is and as available. Care goes into keeping it reliable, but it can't be promised to be error-free or always available — keep your own copies of anything critical.",
          ],
        },
        {
          heading: "Liability",
          body: [
            "To the extent the law allows, Nox isn't liable for indirect or consequential losses, or for lost data, profits or opportunities, arising from using or being unable to use Nox. Nothing in these terms limits rights you have under the law that can't be limited.",
          ],
        },
        {
          heading: "Reporting a problem",
          body: [
            `To report content in a shared page or space, an AI answer, or anyone misusing Nox, use the Report link where it appears or write to ${CONTACT}. Complaints about how your personal data is handled go to our Grievance Officer at ${GRIEVANCE}; see the Privacy Policy.`,
          ],
        },
        {
          heading: "Law",
          body: ["These terms are governed by the laws of India. Nothing in them takes away rights you have under the laws of the place you live."],
        },
        {
          heading: "Changes to these terms",
          body: [
            `If these terms change in a way that matters, Nox will say so in the app before the change applies. Continuing to use Nox afterwards means you accept the new terms. Questions: ${CONTACT}.`,
          ],
        },
      ]}
    />
  );
}
