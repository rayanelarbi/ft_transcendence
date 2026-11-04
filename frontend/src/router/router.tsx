import { createBrowserRouter, redirect, type LoaderFunctionArgs } from "react-router";
import Login from '../pages/login.tsx'
import Register from '../pages/register.tsx'
import ForgotPassword from "../pages/forgotPassword.tsx";
import HomePage from '../pages/homePage.tsx'
import UnauthorizedPage from '../pages/UnauthorizedPage.tsx'
import Chat from '../pages/chat.tsx'
import Friends from "../pages/friends.tsx";
import Planner from "../pages/planner.tsx";
import Profile from "../pages/profile.tsx";
import Settings from "../pages/settings.tsx";
import AppLayout from "../components/AppLayout.tsx";
import { getCurrentUser, UserApiError } from "../services/userApi.ts";

// Pages under AppLayout need a session. Other errors (backend down...) are left to the pages to display.
async function requireAuth({ request }: LoaderFunctionArgs) {
	try {
		await getCurrentUser(request.signal);
	} catch (error) {
		if (error instanceof UserApiError && error.status === 401)
			throw redirect('/login');
	}
	return null;
}

export const router = createBrowserRouter([
	{
		path: '/register',
		element: <Register/>
	},

	{
		path: '/login',
		element: <Login/>
	},

	{
		path: '/forgot-password',
		element: <ForgotPassword/>
	},


	{
		element: <AppLayout/>,
		loader: requireAuth,
		hydrateFallbackElement: (
			<div className="flex min-h-dvh items-center justify-center bg-base-100">
				<span className="loading loading-spinner loading-lg text-primary" />
			</div>
		),
		children: [
			{
				path: '/',
				element: <HomePage/>
			},

			{
				path: '/chat',
				element: <Chat/>
			},

			{
				path: '/friends',
				element: <Friends/>
			},

			{
				path: '/planner',
				element: <Planner/>
			},

			{
				path: '/profile',
				element: <Profile/>
			},

			{
				path: '/settings',
				element: <Settings/>
			},
		]
	},



	{
		path: '/401',
		element: <UnauthorizedPage/>
	}
])
