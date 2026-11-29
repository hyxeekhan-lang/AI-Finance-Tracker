import { AlertTriangle } from 'lucide-react'
import useSeo from '../hooks/useSeo'
import { openConsentBanner } from '../services/consent'
import SiteFooter from '../components/layout/SiteFooter'
import SiteHeader from '../components/layout/SiteHeader'

export default function DisclaimerPage() {
  useSeo('Disclaimer — AI Finance Tracker', 'AI Finance Tracker disclaimer — this tool is for information only and is not professional financial advice.', '/disclaimer', false, {
    ogType: 'website',
    ogImage: 'https://aifinancepk.site/og-image.png',
    breadcrumbs: [
      { name: 'Home', url: '/' },
      { name: 'Disclaimer', url: '/disclaimer' },
    ],
  })

  return (
    <div className="min-h-screen" style={{ background: '#060d18' }}>
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-5 py-14">
        <h1 className="text-3xl font-black text-white mb-2">Disclaimer</h1>
        <p className="text-white/35 text-sm mb-8">Last updated: July 2026</p>

        <div className="flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-4 mb-10">
          <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
          <p className="text-white/60 text-sm leading-relaxed">
            AI Finance Tracker is an informational tool only. Nothing on this website constitutes
            financial, investment, tax, legal, or religious advice. Always consult a qualified
            professional before making any financial decision.
          </p>
        </div>

        {[
          {
            title: '1. No Financial Advice',
            body: `AI Finance Tracker ("the Service") is a personal finance tracking and budgeting tool provided for general informational and educational purposes only. Nothing contained on this website — including dashboards, reports, charts, insights, calculators, blog articles, or notifications — should be interpreted as financial, investment, tax, accounting, legal, or religious advice.\n\nWe are not licensed financial advisors, investment consultants, tax practitioners, or Shariah scholars. Using the Service does not create any advisor-client, fiduciary, or professional relationship between you and AI Finance Tracker.`,
          },
          {
            title: '2. AI-Generated Insights and Predictions',
            body: `The Service uses artificial intelligence to generate spending insights, category suggestions, forecasts, and savings recommendations. These outputs are produced by automated statistical models and may be incomplete, outdated, or factually incorrect.\n\nAI models can and do produce errors ("hallucinations"). Predictions about future income, expenses, or savings are estimates based on your historical data and are not guarantees of future outcomes. Never rely solely on an AI-generated insight when making a financial decision. Always verify against your actual bank and account statements.`,
          },
          {
            title: '3. Accuracy of Your Data',
            body: `The Service calculates results based entirely on the information you enter or import. We do not connect to your bank accounts and cannot verify whether your entries are accurate, complete, or up to date.\n\nIncorrect, missing, or duplicated entries will produce incorrect balances, budgets, reports, and insights. You are solely responsible for reviewing and maintaining the accuracy of your own records.`,
          },
          {
            title: '4. Zakat Calculator',
            body: `The Zakat calculator is provided as a convenience for rough estimation only. It applies commonly used nisab thresholds and the standard 2.5% rate to the values you enter.\n\nZakat rulings differ across schools of thought (madhahib) and depend on your individual circumstances, the nature of your assets and liabilities, and current gold and silver prices. The Service is not a substitute for guidance from a qualified Islamic scholar or mufti. Please verify your Zakat obligation with a competent religious authority before paying.`,
          },
          {
            title: '5. Loan, Interest and Committee (BC) Calculators',
            body: `Loan, instalment, interest, and committee (ROSCA / BC) calculators produce approximate figures using simplified formulas. They do not account for bank processing fees, late payment penalties, insurance, taxes, changing markup rates, or the specific terms of your actual agreement.\n\nActual amounts payable will be determined by your lender or committee organiser. Always refer to your signed contract or official schedule. The inclusion of an interest calculator is a neutral utility and is not an endorsement of any particular financial product.`,
          },
          {
            title: '6. Currency Conversion Rates',
            body: `Exchange rates shown in the Service are obtained from third-party data providers, may be delayed, and are indicative only. They are not the rates at which any bank, exchange company, or money transfer service will transact with you. Do not use these rates for settlement, invoicing, or accounting purposes.`,
          },
          {
            title: '7. Receipt Scanning (OCR)',
            body: `The receipt scanning feature uses automated text recognition to extract amounts, dates, and merchant names from uploaded images. Recognition accuracy depends on image quality, lighting, print clarity, and receipt format, and errors are common.\n\nAlways review and correct scanned values before saving them. We are not responsible for financial records that are inaccurate due to unverified OCR output.`,
          },
          {
            title: '8. Not a Bank or Financial Institution',
            body: `AI Finance Tracker is a software product. We are not a bank, non-banking finance company, payment service provider, brokerage, insurer, or investment platform, and we are not licensed or regulated by the State Bank of Pakistan (SBP), the Securities and Exchange Commission of Pakistan (SECP), or any equivalent authority in any jurisdiction.\n\nWe do not hold, transfer, invest, or manage your money. All amounts displayed in the Service are records you have entered, not actual account balances.`,
          },
          {
            title: '9. Third-Party Services and External Links',
            body: `The Service relies on third-party infrastructure and APIs for hosting, authentication, AI processing, and market data. We do not control these providers and are not responsible for their availability, accuracy, or practices.\n\nOur website and blog may link to external sites. Such links are provided for convenience only and do not constitute an endorsement. We have no control over, and accept no responsibility for, the content or reliability of any third-party website.`,
          },
          {
            title: '10. No Guarantee of Results',
            body: `We make no representation or warranty that using the Service will improve your financial position, reduce your expenses, increase your savings, or help you achieve any particular goal. Individual results depend on your own circumstances, decisions, and discipline. Past patterns in your data do not guarantee future results.`,
          },
          {
            title: '11. Availability and Data Loss',
            body: `The Service is provided on an "as is" and "as available" basis without warranties of any kind, express or implied. We do not guarantee uninterrupted access, and features may be modified, suspended, or discontinued at any time.\n\nWhile we take reasonable measures to protect your data, we cannot guarantee against loss, corruption, or unauthorised access. You are strongly encouraged to export and keep your own backups of important financial records.`,
          },
          {
            title: '12. Limitation of Liability',
            body: `To the fullest extent permitted by applicable law, AI Finance Tracker, its owner, and its contributors shall not be liable for any direct, indirect, incidental, consequential, or punitive damages — including financial loss, lost profits, missed payments, tax penalties, incorrect Zakat payments, or loss of data — arising out of or in connection with your use of, or reliance on, the Service or any content within it.\n\nYour use of the Service is entirely at your own risk. This section should be read together with the limitation of liability clause in our Terms of Service.`,
          },
          {
            title: '13. Changes to This Disclaimer',
            body: `We may update this Disclaimer from time to time to reflect changes in the Service, our practices, or applicable law. The "Last updated" date at the top of this page indicates when it was last revised. Your continued use of the Service after any change constitutes acceptance of the revised Disclaimer.`,
          },
          {
            title: '14. Contact',
            body: `If you have any questions about this Disclaimer, please contact us at:\n\njutthamid148@gmail.com\n\nAI Finance Tracker\nhttps://aifinancepk.site`,
          },
        ].map((section, i) => (
          <div key={i} className="mb-7">
            <h2 className="font-bold text-white text-base mb-2">{section.title}</h2>
            <p className="text-white/50 text-sm leading-relaxed whitespace-pre-line">{section.body}</p>
          </div>
        ))}
      </main>

      <SiteFooter />
    </div>
  )
}
