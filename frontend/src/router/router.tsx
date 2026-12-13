import { createBrowserRouter, replace } from 'react-router'
import Login from '../pages/login.tsx'
import Register from '../pages/register.tsx'
import ForgotPassword from '../pages/forgotPassword.tsx'
import ResetPassword from '../pages/resetPassword.tsx'
import CheckEmail from '../pages/checkEmail.tsx'
import VerifyEmail from '../pages/verifyEmail.tsx'
import ConfirmEmail from '../pages/confirmEmail.tsx'
import SetPassword from '../pages/setPassword.tsx'
import Legal from '../pages/legal.tsx'
import HomePage from '../pages/homePage.tsx'
import UnauthorizedPage from '../pages/UnauthorizedPage.tsx'
import NotFoundPage from '../pages/NotFoundPage.tsx'
import Chat from '../pages/chat.tsx'
import Friends from '../pages/friends.tsx'
import Planner from '../pages/planner.tsx'
import SchedulePage from '../pages/schedule.tsx'
import Profile from '../pages/profile.tsx'
import PublicProfile from '../pages/publicProfile.tsx'
import Settings from '../pages/settings.tsx'
import Analytics from '../pages/analytics.tsx'
import Admin from '../pages/admin.tsx'
import AppLayout from '../components/AppLayout.tsx'
import { getSignedInUser, notifyRoleChanged } from '../services/userApi.ts'

// Pages under AppLayout need a session. Other errors (backend down...) are left to the pages to display.
// An account created through 42 must choose a password first (/set-password).
async function requireAuth() {
  try {
    const user = await getSignedInUser()
    if (!user) return replace('/login')
    if (!user.hasPassword) return replace('/set-password')
  } catch {
    // Backend unreachable: the page shows its own error
  }
  return null
}

// /admin: only for the ADMIN role. The backend checks it too, on every /admin route.
// The session and password checks are done by requireAuth on the parent route.
async function requireAdmin() {
  try {
    const user = await getSignedInUser()
    if (!user) return replace('/login')
    if (user.role !== 'ADMIN') {
      // The header may still show the Admin link from before the role changed
      notifyRoleChanged()
      return replace('/')
    }
  } catch {
    return replace('/')
  }
  return null
}

// /set-password is only for a signed-in account that has no password yet
// accounts with password are redirected to homepage.
async function requireAccountWithoutPassword() {
  try {
    const user = await getSignedInUser()
    if (!user) return replace('/login')
    if (user.hasPassword) return replace('/')
    return null
  } catch {
    return replace('/')
  }
}

export const router = createBrowserRouter([
  {
    path: '/register',
    element: <Register />,
  },

  {
    path: '/login',
    element: <Login />,
  },

  {
    path: '/forgot-password',
    element: <ForgotPassword />,
  },

  {
    path: '/reset-password',
    element: <ResetPassword />,
  },

  {
    path: '/check-email',
    element: <CheckEmail />,
  },

  {
    path: '/verify-email',
    element: <VerifyEmail />,
  },

  // Link sent to the new address of an email change: works signed in or not
  {
    path: '/confirm-email',
    element: <ConfirmEmail />,
  },

  {
    path: '/privacy',
    element: <Legal kind="privacy" />,
  },

  {
    path: '/terms',
    element: <Legal kind="terms" />,
  },

  // Signed in through 42, but no password yet
  {
    path: '/set-password',
    element: <SetPassword />,
    loader: requireAccountWithoutPassword,
    hydrateFallbackElement: (
      <div className="flex min-h-dvh items-center justify-center bg-base-100">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    ),
  },

  {
    element: <AppLayout />,
    loader: requireAuth,
    hydrateFallbackElement: (
      <div className="flex min-h-dvh items-center justify-center bg-base-100">
        <span className="loading loading-spinner loading-lg text-primary" />
      </div>
    ),
    children: [
      {
        path: '/',
        element: <HomePage />,
      },

      {
        path: '/chat',
        element: <Chat />,
      },

      {
        path: '/chat/:conversationId',
        element: <Chat />,
      },

      {
        path: '/friends',
        element: <Friends />,
      },

      {
        path: '/planner',
        element: <Planner />,
      },

      {
        path: '/schedule',
        element: <SchedulePage />,
      },

      {
        path: '/schedule/:scheduleId',
        element: <SchedulePage />,
      },

      {
        path: '/profile',
        element: <Profile />,
      },

      {
        path: '/users/:userId',
        element: <PublicProfile />,
      },

      {
        path: '/analytics',
        element: <Analytics />,
      },

      {
        path: '/settings',
        element: <Settings />,
      },

      {
        path: '/admin',
        element: <Admin />,
        loader: requireAdmin,
      },
    ],
  },

  {
    path: '/401',
    element: <UnauthorizedPage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
