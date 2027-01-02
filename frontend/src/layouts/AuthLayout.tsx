import { Outlet, useLocation } from 'react-router-dom'
import { AuthFlowText3d } from '@/components/auth/AuthFlowText3d'
import { KitErpBrandMark } from '@/components/KitErpBrandMark'
import { useDocumentSeo, adminPageTitle } from '@/lib/documentSeo'

export default function AuthLayout() {
  const { pathname } = useLocation()
  const authPath = pathname.replace(/\/+$/, '') || '/'
  const pageLabel =
    authPath === '/login' ? 'Login'
      : authPath === '/forgot-password' ? 'Forgot Password'
        : authPath === '/register' ? 'Register'
          : 'Sign In'

  useDocumentSeo({
    title: adminPageTitle(pageLabel),
    description: 'Sign in to the KIT ERP admin console.',
    noindex: true,
  })
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 auth-flow-auth-shell">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h1 className="flex justify-center">
          <KitErpBrandMark variant="wordmark" tone="light" className="h-10 w-auto" />
        </h1>
        <p className="mt-2 text-center text-sm text-gray-600">
          <AuthFlowText3d
            text="Business Management Platform"
            playOnMount
            lineDelay={0.14}
            wordStagger={0.055}
          />
        </p>
      </div>
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
