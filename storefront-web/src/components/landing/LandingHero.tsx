import { Link } from 'react-router-dom'
import { LandingFlowText3d } from '@/components/landing/LandingFlowText3d'
import { usePublicSaasPlans } from '@/components/landing/usePublicSaasPlans'
import { VENDOR_SIGNUP_PATH } from '@/lib/vendorSignupPaths'

export function LandingHero() {
  const { fromPriceLabel } = usePublicSaasPlans()
  return (
    <section id="stores" className="relative kiterp-hero overflow-x-hidden pt-8 pb-6 sm:pt-14 sm:pb-8">
      <div className="kiterp-hero-atmosphere" aria-hidden>
        <span className="kiterp-hero-blob kiterp-hero-blob--a" />
        <span className="kiterp-hero-blob kiterp-hero-blob--b" />
        <span className="kiterp-hero-blob kiterp-hero-blob--c" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <h1 className="font-kiterp-script text-[2.05rem] sm:text-5xl lg:text-[3.25rem] leading-[1.12] text-[#1e3d34]">
          <LandingFlowText3d text="Run your business, team, and website on" wordStagger={0.055} />
          <LandingFlowText3d
            text="one KIT ERP platform."
            mode="line"
            highlight
            lineDelay={0.28}
            className="text-[#64C3A0]"
          />
        </h1>

        <p className="kiterp-hero-sub">
          <LandingFlowText3d display="inline" text="One login —" wordStagger={0.07} />
          {' '}
          <span className="kiterp-hero-sub-em">
            <LandingFlowText3d display="inline" text="affordable" mode="line" lineDelay={0.12} />
            <svg className="kiterp-hero-sub-em-line" viewBox="0 0 100 8" aria-hidden>
              <path
                className="kiterp-hero-sub-em-path"
                d="M2 5.5c15-3 30-4 50-2.5 15 1.5 30 2 46 0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                pathLength={1}
              />
            </svg>
          </span>
          <LandingFlowText3d
            display="inline"
            text=", scalable, ROI-driven, and built for everyday teams."
            lineDelay={0.2}
          />
        </p>

        <div className="kiterp-hero-cta">
          <div className="kiterp-hero-cta-cluster">
            <div className="kiterp-hero-cta-actions">
              <a href={VENDOR_SIGNUP_PATH} className="kiterp-btn-primary px-7 py-3 text-base sm:text-lg">
                <LandingFlowText3d display="inline" text="Get started" mode="line" wordStagger={0} lineDelay={0.45} />
              </a>
              <Link
                to="/contact"
                className="kiterp-btn-secondary px-7 py-3 text-base sm:text-lg"
              >
                <LandingFlowText3d display="inline" text="Talk to us" mode="line" lineDelay={0.52} />
              </Link>
            </div>

            <svg className="kiterp-hero-price-arrow" viewBox="0 0 112 64" fill="none" aria-hidden>
              <path
                className="kiterp-hero-price-arrow-curve"
                d="M8 7 C38 10 67 28 91 49"
                pathLength={1}
              />
              <path
                className="kiterp-hero-price-arrow-head"
                d="M81.5 47 L91 49 L87 39.5"
              />
            </svg>

            <div
              className="kiterp-hero-price-annotation"
              aria-label={`Plans from ${fromPriceLabel} per month`}
            >
              <p className="kiterp-hero-price-note-copy">
                <LandingFlowText3d
                  text={`From ${fromPriceLabel} / month`}
                  className="kiterp-hero-price-note-line"
                  lineDelay={1.12}
                />
                <LandingFlowText3d
                  text="Starter · Growth · Pro"
                  className="kiterp-hero-price-note-scope"
                  lineDelay={1.22}
                  wordStagger={0.08}
                />
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}