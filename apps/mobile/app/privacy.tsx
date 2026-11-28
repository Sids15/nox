import { CONTACT, LegalPage } from "../components/legal/legal-page";

/** Nox's Privacy Policy: what's collected, why, who processes it, and your choices. */
export default function PrivacyScreen() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="29 November 2026"
      intro="Nox is a personal planner for your tasks, ideas, notes and links. This page explains what Nox keeps, why, and who helps run it. In short: your things are yours, they're used only to run Nox for you, and nothing is sold or used for advertising."
      sections={[
        {
          heading: "What Nox keeps",
          body: [
            "• Your account: your email address, an optional display name, and your sign-in method (password, or Google sign-in).",
            "• What you put in Nox: tasks, notes, ideas, links, spaces, files you attach (pictures, voice notes, sketches), focus sessions and your settings.",
            "• If you turn them on: your Google Calendar connection, push reminder devices, and your private Email to Nox address.",
            "Nox doesn't use advertising, analytics or tracking tools, and doesn't sell or rent your data to anyone.",
          ],
        },
        {
          heading: "How it's used",
          body: [
            "Only to run Nox for you: to store and sync your things across your devices, send the reminders you ask for, and run the features you choose. Nox staff don't read your content, except when you ask for help with a specific problem, or when the law requires it.",
          ],
        },
        {
          heading: "Nox AI",
          body: [
            "AI features are optional and can be switched off for your whole account in Settings. When you use one — planning your day, the brain dump, note help, Ask Nox — only what that feature needs is sent to the AI model (Google's Gemini), and only at the moment you tap it. When you plan with Google Calendar connected, only the times of your events are sent, never their titles. The model provider processes it to answer and doesn't use it to identify you.",
          ],
        },
        {
          heading: "Google Calendar",
          body: [
            "If you connect Google Calendar, Nox asks for one permission: to view and edit events on your calendars. Nox uses it only to put your timed tasks on your calendar, keep them in step when either side changes, and show your other events as busy time on the Tasks calendar.",
            "Your other events are fetched when you look at the calendar and aren't stored by Nox. The sign-in token is stored encrypted and only Nox's server can use it. You can disconnect any time in Settings, which revokes Nox's access.",
            "Nox's use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.",
          ],
        },
        {
          heading: "Sharing",
          body: [
            "Nothing you make is visible to anyone else unless you share it:",
            "• A view-only link shows the text of one note, idea or space to anyone who has the link, until you stop sharing it.",
            "• A shared space shows its tasks, notes, ideas and links — and the names and emails of the people in it — to the people you invite.",
          ],
        },
        {
          heading: "Who helps run Nox",
          body: [
            "• Supabase — stores your data and runs sign-in and Nox's server functions.",
            "• Vercel — hosts the Nox website.",
            "• Google — Gemini (AI features, when used), Google Calendar (when connected) and Google sign-in (when used).",
            "• Cloudflare — receives email sent to your Email to Nox address.",
            "• Expo, and your browser's push service — deliver reminders. They carry counts like “3 tasks today”, never your task names.",
            "• Sentry — receives crash reports so bugs can be fixed, without your personal details.",
            "Each processes data only to provide its service to Nox.",
          ],
        },
        {
          heading: "Keeping it safe",
          body: [
            "Data is sent over encrypted connections and protected so that each account can only reach its own things (and the spaces it's been invited to). Google sign-in tokens are encrypted at rest. No system is perfectly secure, but security is treated as a core part of Nox.",
          ],
        },
        {
          heading: "Your choices",
          body: [
            "• Change or delete anything in Nox at any time.",
            "• Switch off Nox AI, reminders, Google Calendar or Email to Nox in Settings.",
            "• Delete your account in Settings → Account. This removes your account and your data from Nox; backups age out within 30 days.",
            `• Ask for a copy of your data, or anything else about your privacy, at ${CONTACT}.`,
          ],
        },
        {
          heading: "Children",
          body: ["Nox isn't meant for children under 13, and doesn't knowingly collect their data."],
        },
        {
          heading: "Changes",
          body: ["If this policy changes in a way that matters, Nox will say so in the app before the change applies. The date at the top shows the latest version."],
        },
      ]}
    />
  );
}
