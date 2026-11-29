import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function PrivacyPage() {
  useSeo('Privacy Policy — AI Finance Tracker', 'AI Finance Tracker privacy policy — how your data is stored, used and protected.', '/privacy', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Privacy Policy', url: '/privacy' },
    ],
  })

  return (
    <div className="min-h-screen" style={{ background: '#060d18' }}>
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-5 py-14">
        <h1 className="text-3xl font-black text-white mb-2">Privacy Policy</h1>
        <p className="text-white/35 text-sm mb-10">Last updated: August 2026</p>

        {[
          {
            title: '1. Information We Collect',
            body: `We collect the following information when you use AI Finance Tracker:\n\n• Account information: name, email address, password (hashed)\n• Financial data: income, expenses, budgets, savings goals you enter\n• Usage data: login times, features used, browser type\n• Analytics data: an anonymous visitor ID, a hashed (one-way) IP address, pages visited, device/browser type, referrer, and interaction events such as registrations, logins, or payment outcomes — used only to understand how the site is used. No financial data, passwords, payment credentials or other sensitive information is ever collected or stored as part of analytics.\n• Google account data (if you sign in with Google): name, email, profile photo`,
          },
          {
            title: '2. How We Use Your Information',
            body: `We use your information to:\n\n• Provide and improve the Service\n• Generate AI-powered financial insights and predictions\n• Send budget alerts and notifications you request\n• Authenticate your account securely\n• Respond to support requests\n\nWe do not sell your personal information, and the financial data you enter — your income, expenses, budgets and savings goals — is never shared with advertisers or used to target ads.\n\nThe Service does display third-party advertising, which involves cookies set by Google and its partners. This is described in full in Section 6 below.`,
          },
          {
            title: '3. Data Storage & Security',
            body: `Your data is stored in encrypted PostgreSQL databases hosted on Supabase (AWS ap-southeast-2 region). We use:\n\n• SSL/TLS encryption for all data in transit\n• Bcrypt hashing for passwords\n• JWT tokens for secure authentication\n• Regular security audits\n\nNo system is 100% secure. Use a strong password and keep it private.`,
          },
          {
            title: '4. Data Sharing',
            body: `We do not sell or trade your personal data. We share data only in these situations:\n\n• Service providers: Supabase (database), Vercel (hosting), Firebase (Google authentication) — each bound by their own privacy policies\n• Advertising partners: Google AdSense and its partners, which serve the advertisements shown on this site and receive technical data such as your IP address, browser type and cookie identifiers (see Section 6)\n• Google Fonts: fonts are loaded from Google's servers, which receive your IP address as part of that request\n• Legal requirements: if required by law or court order\n• Account protection: to investigate fraud or security threats\n\nThe financial records you enter into the Service are never shared with advertising partners.`,
          },
          {
            title: '5. Google Sign-In',
            body: `If you use "Sign in with Google", we receive your name, email, and profile photo from Google via Firebase Authentication. We do not access your Google Drive, Gmail, or any other Google services. Your Google data is governed by Google's Privacy Policy.`,
          },
          {
            title: '6. Cookies, Local Storage and Advertising',
            body: `Our own use of storage is limited. We use browser localStorage to keep you signed in (JWT authentication tokens), to remember preferences such as your theme choice and your cookie consent selection, and to store an anonymous visitor ID used by our own analytics. We do not run Google Analytics, Facebook Pixel, or any third-party analytics tool.\n\nWe do operate a lightweight, privacy-safe analytics system of our own to understand how the site is used. It records the pages you visit, your device and browser type, the referrer, and interaction events such as registrations, logins or payment outcomes. The visitor ID it uses is a random string with no connection to your identity. Your IP address is stored only as a one-way hash, not in raw form, and is never shown to anyone. No financial data, passwords, payment credentials, or other sensitive information is ever collected or stored as part of analytics. This analytics data is visible only to the site owner and is never shared with advertisers.\n\nHowever, this site is supported by advertising, and that advertising uses cookies.\n\nThird-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. Google's use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet. These cookies are set by domains including google.com, doubleclick.net and googlesyndication.com, and the advertising partners may receive technical information such as your IP address, device type, browser and general location.\n\nWe do not control these cookies, and we do not receive the financial or personal data they may collect.`,
          },
          {
            title: '7. Your Advertising Choices',
            body: `You can opt out of personalised advertising at any time:\n\n• Google Ads Settings — turn off ad personalisation across Google's services: https://adssettings.google.com\n• Third-party vendors — opt out of many advertising vendors at once: https://www.aboutads.info/choices\n• Browser settings — you can block or delete cookies through your browser's privacy settings\n• Our consent banner — choose "Essential Only" when the cookie banner appears on your first visit\n• Changing your mind later — select "Cookie Settings" in the footer of any page to reopen the banner and replace your earlier choice at any time\n\nIf you select "Essential Only" in our cookie banner, we stop loading Google's advertising script on this device, so no new advertising cookies are set by us. Cookies already stored in your browser are not removed automatically — you can clear those through your browser settings.\n\nOpting out through Google Ads Settings or aboutads.info does not remove advertising entirely. It means the ads you see will be less relevant to you. Blocking all cookies in your browser may also sign you out of the Service, since your login token is stored in the browser.\n\nWe are based in Pakistan and our audience is primarily Pakistani. If you are visiting from the European Economic Area or the United Kingdom, please select "Essential Only" if you do not wish advertising scripts to load, and use the Google Ads Settings link above to manage personalisation across Google's services.`,
          },
          {
            title: '8. Your Rights',
            body: `You have the right to:\n\n• Access all data we hold about you\n• Export your financial data (PDF/Excel)\n• Correct inaccurate data via Profile settings\n• Delete your account and all associated data\n• Withdraw consent at any time\n\nContact jutthamid148@gmail.com to exercise these rights.`,
          },
          {
            title: '9. Data Retention',
            body: `We retain your data as long as your account is active. When you delete your account, your personal data is permanently deleted within 30 days. Aggregated, anonymized data may be retained for analytics.`,
          },
          {
            title: '10. Children\'s Privacy',
            body: `AI Finance Tracker is not intended for users under 13 years of age. We do not knowingly collect data from children. If you believe a child has provided us data, contact us immediately.`,
          },
          {
            title: '11. Changes to Privacy Policy',
            body: `We may update this Privacy Policy periodically. We will notify you of significant changes via email or in-app notification. Continued use after changes constitutes acceptance.`,
          },
          {
            title: '12. Contact Us',
            body: `For privacy concerns or data requests:\n\nEmail: jutthamid148@gmail.com\nAI Finance Tracker`,
          },
        ].map((section, i) => (
          <div key={i} className="mb-7">
            <h2 className="font-bold text-white text-base mb-2">{section.title}</h2>
            <p className="text-white/50 text-sm leading-relaxed whitespace-pre-line">
              {/* Opt-out links must be clickable — as plain text inside the
                  advertising disclosure they would be useless to the reader. */}
              {section.body.split(/(https?:\/\/[^\s]+)/g).map((part, k) =>
                /^https?:\/\//.test(part) ? (
                  <a key={k} href={part} target="_blank" rel="noopener noreferrer"
                    className="text-[#4ADE80] hover:underline break-all">{part}</a>
                ) : part,
              )}
            </p>
          </div>
        ))}
      </main>

      <SiteFooter />
    </div>
  )
}
