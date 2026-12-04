import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { AxiosError } from 'axios'

import { formatLoginError, useLogin } from '@/hooks/useAuth'
import { AuthFlowText3d } from '@/components/auth/AuthFlowText3d'
import { cn, focusRingClassName } from '@/lib/utils'

/** Align with backend auth_service._PHONE_RE */
const PHONE_RE = /^\+?\d{7,15}$/

const schema = z.object({
  login: z
    .string()
    .min(3, 'Enter email or phone')
    .superRefine((val, ctx) => {
      const trimmed = val.trim()
      if (!trimmed) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter email or phone' })
        return
      }
      const compactPhone = trimmed.replace(/\s/g, '')
      const emailOk = z.string().email().safeParse(trimmed).success
      const phoneOk = PHONE_RE.test(compactPhone)
      if (!emailOk && !phoneOk) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'Enter a valid email or phone number (7–15 digits; spaces OK; optional +country code)',
        })
      }
    }),
  password: z.string().min(1, 'Password is required'),
})

type FormData = z.infer<typeof schema>

export default function Login() {
  const loginMutation = useLogin()
  const [showPw, setShowPw] = useState(false)
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const onSubmit = (data: FormData) => {
    loginMutation.mutate(data)
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <Label htmlFor="login">
          <AuthFlowText3d display="inline" text="Email or phone number" mode="line" playOnMount lineDelay={0.28} />
        </Label>
        <Input
          id="login"
          type="text"
          inputMode="text"
          autoComplete="username"
          placeholder="you@company.com or +91 98765 43210"
          {...register('login')}
          className="mt-1"
        />
        {errors.login && (
          <p className="mt-1 text-sm text-red-500">{errors.login.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="password">
          <AuthFlowText3d display="inline" text="Password" mode="line" playOnMount lineDelay={0.36} />
        </Label>
        <div className="group relative mt-1">
          <Input
            id="password"
            type={showPw ? 'text' : 'password'}
            autoComplete="current-password"
            {...register('password')}
            className="pr-10"
          />
          <button
            type="button"
            tabIndex={-1}
            onMouseEnter={() => setShowPw(true)}
            onMouseLeave={() => setShowPw(false)}
            onFocus={() => setShowPw(true)}
            onBlur={() => setShowPw(false)}
            className={cn(
              'absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-opacity',
              'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100',
              'hover:bg-muted hover:text-foreground',
            )}
            aria-label={showPw ? 'Hide password' : 'Show password'}
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
        )}
      </div>

      <div className="flex justify-end">
        <Link
          to="/forgot-password"
          className={cn('text-sm font-medium text-primary hover:underline rounded-sm', focusRingClassName)}
        >
          <AuthFlowText3d display="inline" text="Forgot password?" mode="line" playOnMount lineDelay={0.44} />
        </Link>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={loginMutation.isPending}
      >
        {loginMutation.isPending && (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        )}
        {loginMutation.isPending ? (
          'Signing in…'
        ) : (
          <AuthFlowText3d display="inline" text="Sign in" mode="line" playOnMount lineDelay={0.5} />
        )}
      </Button>

      {loginMutation.isError && (
        <p className="text-center text-sm text-red-600" role="alert">
          {loginMutation.error &&
          typeof loginMutation.error === 'object' &&
          'response' in loginMutation.error
            ? formatLoginError(loginMutation.error as AxiosError<{ detail?: unknown }>)
            : 'Sign-in failed. Check email or phone and password, and that the API is running on port 8000.'}
        </p>
      )}
    </form>
  )
}
