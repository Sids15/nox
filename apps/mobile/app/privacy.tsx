import { CONTACT, GRIEVANCE, LegalPage } from "../components/legal/legal-page";

/**
 * Nox's Privacy Policy — written as the notice India's Digital Personal Data Protection Act, 2023 and
 * Rules, 2025 ask for (itemised data and purposes, consent and withdrawal, rights including
 * nomination, grievance redressal, the Data Protection Board), and to cover what the App Store and
 * Google Play require of a privacy policy.
 */
export default function PrivacyScreen() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="12 December 2026"
      intro="Nox is a personal planner for your tasks, ideas, notes and links. This notice explains what personal data Nox processes, why, who helps, how long it's kept, and your rights — under India's Digital Personal Data Protection Act, 2023 and its Rules, and wherever else you use Nox. In short: your things are yours, they're used only to run Nox for you, and nothing is sold or used for advertising."
      sections={[
        {
          heading: "Who's responsible",
          body: [
            `Nox (nox-app.in) is the Data Fiduciary for your personal data: it decides why and how it's processed. Write to ${CONTACT} with any question about this notice.`,
          ],
        },
        {
          heading: "What Nox processes, and why",
          body: [
            "• Account data — your email address, optional display name, sign-in method (password, Apple or Google), and the date you agreed to these terms. Why: to create your account, sign you in, keep it secure, and keep a record of your consent.",
            "• Your content — tasks, notes, ideas, links, spaces, files you attach (pictures, voice notes, sketches), focus sessions, templates and settings. Why: to store it and sync it across your devices, and to run the features you use.",
            "• Optional features, only if you turn them on — your Google Calendar connection, devices for reminders, your Email to Nox address, share links and shared spaces. Why: to run that feature for you.",
            "• Technical data — basic security and error logs kept by our hosting providers. Why: to fix problems and keep Nox secure.",
            "Nox doesn't use advertising, analytics or tracking tools, doesn't build profiles of you, and doesn't sell or rent your data to anyone.",
          ],
        },
        {
          heading: "Your consent",
          body: [
            "Nox processes your personal data on the basis of your consent, given when you create your account (by ticking the box) and, for optional features, when you turn each one on. You can withdraw consent as easily as you gave it:",
            "• Switch off Nox AI, reminders, Google Calendar, Email to Nox or a share link in Settings, which stops that processing.",
            "• Delete your account in Settings → Account, which withdraws all consent and erases your data.",
            "Withdrawing doesn't affect processing done before it. Some features can't work without the data they need.",
          ],
        },
        {
          heading: "Speaking to Nox",
          body: [
            "When you tap a mic to dictate (Talk to Nox, the brain dump, a task or a note), your words are turned into text by your device's own speech recognition — Apple's on iPhone, iPad and Safari, Google's on Android and Chrome. Where your phone can do it on the device, Nox asks it to, and the audio never leaves the phone; otherwise that service transcribes it under its own privacy terms. Nox receives only the text, and never records or keeps the audio. If you use Siri (\"Add to Nox\"), Siri turns your words into text under Apple's privacy terms and hands Nox only the text. Voice notes you choose to record are different: they're saved with the note.",
          ],
        },
        {
          heading: "Nox AI",
          body: [
            "AI features are optional. Before the first one sends anything, Nox asks your permission; you can switch Nox AI off any time in Settings, which withdraws it. When you use a feature — planning your day, the brain dump, note help, Ask Nox, reading a screenshot — only what that feature needs is sent to the AI model (Google's Gemini), and only at the moment you tap it. A screenshot or photo you choose to read is sent as a picture, shrunk first; Nox doesn't keep it, only the tasks you choose to add. During the beta, Nox uses Gemini's free service, under which Google may use what's sent to improve its products and people at Google may review it, so don't use AI features on anything private or sensitive; Nox will move to Gemini's paid service, where that doesn't happen, before it leaves beta. Notes from a shared space that you ask about are sent the same way, so ask only about what your teammates would be happy for an AI to read. Nothing from Google Calendar is ever sent to the AI: Nox fits your plan around your events on your own device. Your account details are never sent.",
          ],
        },
        {
          heading: "Google Calendar",
          body: [
            "If you connect Google Calendar, Nox asks for one permission: to view and edit events on your calendars. Nox uses it only to put your timed tasks on your calendar, keep them in step when either side changes, and show your other events as busy time. Your other events are fetched when you look at the calendar and aren't stored. So a change made on either side can be traced and put back, Nox keeps a short history of what sync changed on your tasks and Nox's events (old and new title and time) for 30 days. The sign-in token is stored encrypted and only Nox's server can use it. Disconnecting in Settings revokes Nox's access and deletes the token, the links between your tasks and events, and the sync history.",
            "Google Calendar data is never sold, never used for advertising, never shared with anyone except the service providers that host Nox (Supabase), never sent to an AI model, and never used to train one. No person at Nox reads it, except with your permission, for security, or where the law requires.",
            "Nox's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
          ],
        },
        {
          heading: "Sharing",
          body: [
            "Nothing you make is visible to anyone else unless you share it:",
            "• A view-only link shows the text of one note, idea or space to anyone who has the link, until you stop sharing it.",
            "• A shared space shows its tasks, notes, ideas and links — and the names and email addresses of the people in it — to the people you invite.",
          ],
        },
        {
          heading: "Who helps run Nox (Data Processors)",
          body: [
            "• Supabase — stores your data and runs sign-in and Nox's server functions.",
            "• Vercel — hosts the Nox website.",
            "• Google — Gemini (AI, when you use it), Google Calendar (when connected), Google sign-in (when used).",
            "• Apple — Sign in with Apple (when used).",
            "• Cloudflare — receives email sent to your Email to Nox address.",
            "• Expo, and your browser's push service — deliver notifications: a task reminder shows that task's name and time, and the daily summaries carry only counts like “3 tasks today”.",
            "Each processes data only on Nox's instructions, to provide its service, under a contract that requires it to protect the data.",
          ],
        },
        {
          heading: "Where your data is stored",
          body: [
            "Nox's service providers may store and process data on servers outside India. Transfers happen only to countries the Government of India hasn't restricted, and are protected as described here.",
          ],
        },
        {
          heading: "How long it's kept",
          body: [
            "Your data is kept while your account exists, so Nox can work for you. Things you delete are removed (some are first kept as deleted, so the deletion reaches your other devices). When you delete your account, everything is erased; copies in encrypted backups are overwritten within 30 days. Security logs are kept for one year, as the DPDP Rules require, and used only for security.",
          ],
        },
        {
          heading: "Keeping it safe",
          body: [
            "Data travels over encrypted connections and is protected so each account can reach only its own things (and the spaces it's been invited to). Sign-in tokens for Google Calendar are encrypted at rest. Access is restricted and logged. If a personal data breach affects you, Nox will tell you and the Data Protection Board of India without delay, as the law requires, with what happened and what you can do.",
          ],
        },
        {
          heading: "Your rights",
          body: [
            "• Access — a summary of your personal data and what's done with it, and who it's shared with. Settings → Account → Export everything gives you a full copy any time.",
            "• Correction and erasure — change or delete anything in Nox; correct your name or email in Settings → Account; delete your account there too.",
            `• Nomination — you can name someone to exercise these rights for you if you die or can't act. Email ${GRIEVANCE} with their name and contact details.`,
            `• Grievances — if you have a complaint, write to our Grievance Officer at ${GRIEVANCE}. We'll acknowledge it promptly and resolve it within 90 days at the latest.`,
            "• Complaint to the Board — if you're not satisfied with our response, you can complain to the Data Protection Board of India.",
            `To use any right, write from the email you sign in with to ${GRIEVANCE}. We'll respond without asking you to justify why.`,
          ],
        },
        {
          heading: "Children",
          body: [
            "Nox is for people aged 18 and over. Nox doesn't knowingly process the personal data of anyone under 18; if you believe a child has made an account, tell us and we'll delete it.",
          ],
        },
        {
          heading: "Language",
          body: [
            `This notice is in English. To read it in another language listed in the Eighth Schedule to the Constitution of India, write to ${CONTACT}.`,
          ],
        },
        {
          heading: "Changes",
          body: [
            "If this notice changes in a way that matters, Nox will tell you in the app before the change applies, and ask for your consent again where the law requires. The date at the top shows the current version.",
          ],
        },
      ]}
    />
  );
}
