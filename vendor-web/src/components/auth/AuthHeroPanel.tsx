import { KitErpBrandMark } from '@/components/KitErpBrandMark'
import { AuthFlowText3d } from '@/components/auth/AuthFlowText3d'
import { AuthScene3d } from '@/components/auth/AuthScene3d'

/** Deep shade of the theme primary, so every color theme keeps readable white text. */
const PANEL_BACKGROUND =
  'radial-gradient(60% 50% at 50% 68%, hsl(var(--primary) / 0.28), transparent), linear-gradient(160deg, color-mix(in srgb, hsl(var(--primary)) 40%, #04201c) 0%, color-mix(in srgb, hsl(var(--primary)) 12%, #04201c) 72%)'

/** Desktop-only brand panel beside the login / forgot-password forms. */
export function AuthHeroPanel({ homeHref }: { homeHref: string }) {
  return (
    <div
      className="hidden overflow-hidden px-12 pb-6 pt-10 text-white lg:flex lg:h-screen lg:w-1/2 lg:shrink-0 lg:flex-col xl:px-16 xl:pt-12"
      style={{ background: PANEL_BACKGROUND }}
    >
      <a
        href={homeHref}
        className="inline-flex shrink-0 self-start rounded-md transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        <KitErpBrandMark variant="wordmark" tone="dark" className="h-8 w-auto" />
      </a>

      <div className="auth-flow-hero-panel mt-[clamp(1.5rem,6vh,4.5rem)] shrink-0">
        <h1 className="max-w-xl text-4xl font-bold leading-[1.1] tracking-tight [text-wrap:balance] min-[1440px]:text-5xl min-[1440px]:leading-[1.1]">
          <AuthFlowText3d text="Run your whole business from one place" playOnMount lineDelay={0.1} />
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-white/80 xl:text-lg">
          Sales, stock, accounts, people and your website, together in the KIT ERP Central Application.
        </p>
      </div>

      {/* Takes the leftover height; the scene scales itself to fit whatever is left. */}
      <AuthScene3d className="pointer-events-none relative mt-4 min-h-0 flex-1 select-none" />
    </div>
  )
}
