import { CONTACT, LegalPage } from "../components/legal/legal-page";

/**
 * How to delete a Nox account — a public page (no sign-in), as Google Play asks apps to offer outside
 * the app too.
 */
export default function DeleteAccountScreen() {
  return (
    <LegalPage
      title="Delete your Nox account"
      updated="29 November 2026"
      intro="You can delete your Nox account and everything in it at any time. Here's how, and what happens."
      sections={[
        {
          heading: "In the app (quickest)",
          body: [
            "• Open Nox on your phone, computer or at nox-app.in and sign in.",
            "• Go to Settings → Account → Delete my account, and confirm.",
            "Want a copy first? Settings → Account → Export everything.",
          ],
        },
        {
          heading: "Without the app",
          body: [
            `Email ${CONTACT} from the email address you sign in with, with the subject “Delete my account”. We'll confirm it's you, then delete the account within 7 days and tell you when it's done.`,
          ],
        },
        {
          heading: "What's deleted",
          body: [
            "• Your account and sign-in details.",
            "• Everything you made: tasks, notes, ideas, links, spaces, files you attached, focus sessions, templates and settings.",
            "• Your connections: Google Calendar, reminder devices, your Email to Nox address and any share links.",
            "If you made things in someone else's shared space, those are deleted too. Spaces you own are deleted along with everything in them.",
          ],
        },
        {
          heading: "What's kept, and for how long",
          body: [
            "Nothing is kept for use. Copies can remain in encrypted backups for up to 30 days before they're overwritten, and security logs for up to a year where the law requires it. Neither is used for anything else.",
          ],
        },
      ]}
    />
  );
}
